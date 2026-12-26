import { EditGroup } from './editGroup'
import { Task } from './task'
import { compactTurn, TurnProgress } from './turnProgress'
import type { Locale } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { classifyFetchError, streamChatCompletion } from './providers/openaiCompatible'
import { buildSystemPrompt } from './systemPrompt'
import type {
  AiErrorInfo,
  AiImageAttachment,
  AiMessage,
  AiProviderConfig,
  AiTokenUsage,
  AiToolCallRecord,
  AiToolDefinition,
  AiTurnMeta,
  WireMessage,
} from './types'

export interface AgentRunOptions {
  store: EditorStore
  config: AiProviderConfig
  locale: Locale
  history: AiMessage[]
  userPrompt: string
  preferences?: string
  attachments: AiImageAttachment[]
  tools: AiToolDefinition[]
  signal: AbortSignal
  onTextDelta: (delta: string) => void
  onContentReset?: (content: string) => void
  onPlan?: (plan: { steps: string[]; completed: number }) => void
  onStatusChange?: (status: string) => void
  onToolUpdate: (records: AiToolCallRecord[]) => void
  onConfirmTool: (toolCallId: string, toolName: string, reason: string) => Promise<boolean>
  onRevisionConflict: (expected: number, actual: number) => Promise<'continue' | 'abort'>
}

export interface AgentRunOutcome {
  content: string
  toolCalls: AiToolCallRecord[]
  turn: AiTurnMeta
  error?: AiErrorInfo
}

const MAX_HISTORY_MESSAGES = 14
const VIEWPORT_CAPTURE_MARKER = '[capture_viewport_image]'

const r1 = (n: number) => Math.round(n * 10) / 10

function buildLiveContextSnapshot(store: EditorStore): string | undefined {
  const map = store.map.value
  if (!map) return undefined
  const info = map.getInfo()
  const vp = map.getViewportBounds().map(r1)
  const center = [r1((vp[0] + vp[2]) / 2), r1((vp[1] + vp[3]) / 2)]
  const mapBounds = map.getBounds()?.map(r1) ?? null
  const pathsPage = map.list('paths', { offset: 0, limit: 100 })
  const pathStyles = map.list('pathStyles', { offset: 0, limit: 40 }).items
  const stationStyles = map.list('stationStyles', { offset: 0, limit: 40 }).items
  const layers = map.list('mapLayers', { offset: 0, limit: 20 }).items
  const groups = map.list('groups', { offset: 0, limit: 60 }).items
  const selected = store.selection.value.slice(0, 15).map((ref) => {
    const entity = map.get(ref)
    return `${ref.collection}:${ref.id}${entity?.name ? `(${entity.name})` : ''}`
  })

  const snapshot: Record<string, unknown> = {
    rev: info.revision,
    vp,
    vpCenter: center,
    activeLayer: store.layer.value,
    counts: {
      paths: info.counts.paths,
      nodes: info.counts.nodes,
      groups: info.counts.groups,
      interchanges: info.counts.interchanges,
      annotations: info.counts.annotations,
    },
  }
  if (mapBounds) snapshot.mapBounds = mapBounds
  if (selected.length) snapshot.selected = selected
  if (layers.length) snapshot.layers = layers.map((l) => `${l.id}:${l.name}`)
  if (groups.length) snapshot.groups = groups.map((g) => `${g.id}:${g.name || ''}`)
  if (pathStyles.length) snapshot.pathStyles = pathStyles.map((s) => `${s.id}:${s.name || ''}`)
  if (stationStyles.length) snapshot.stationStyles = stationStyles.map((s) => `${s.id}:${s.name || ''}`)
  if (pathsPage.items.length) {
    snapshot.lines = pathsPage.items.map(
      (p) => `${p.id}|${p.name || ''}|${p.color || ''}|${p.kind || 'rail'}|${p.nodeIds.length}n`,
    )
    if (pathsPage.total > pathsPage.items.length) {
      snapshot.linesTruncated = pathsPage.total
    }
  }
  return JSON.stringify(snapshot)
}

function extractCompactEntities(data: unknown): Record<string, unknown> | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined
  const obj = data as Record<string, unknown>
  const out: Record<string, unknown> = {}
  if (typeof obj.pathId === 'number') out.pathId = obj.pathId
  if (typeof obj.name === 'string' && obj.name) out.name = obj.name
  if (Array.isArray(obj.pathIds)) out.pathIds = obj.pathIds.slice(0, 12)
  if (typeof obj.nodeId === 'number') out.nodeId = obj.nodeId
  if (Array.isArray(obj.nodeIds)) {
    out.nodeIds =
      obj.nodeIds.length > 16 ? [...obj.nodeIds.slice(0, 16), `...+${obj.nodeIds.length - 16}`] : obj.nodeIds
  }
  if (typeof obj.interchangeId === 'number') out.interchangeId = obj.interchangeId
  if (Array.isArray(obj.interchangeIds)) out.interchangeIds = obj.interchangeIds.slice(0, 16)
  if (Array.isArray(obj.annotationIds)) out.annotationIds = obj.annotationIds.slice(0, 16)
  if (typeof obj.layerId === 'number') out.layerId = obj.layerId
  if (Array.isArray(obj.lines)) {
    out.lines = obj.lines.slice(0, 8).map((l: unknown) => {
      if (!l || typeof l !== 'object') return l
      const item = l as Record<string, unknown>
      return { pathId: item.pathId, name: item.name, stations: item.stations }
    })
  }
  if (typeof obj.updated === 'number' && obj.updated > 0) out.updated = obj.updated
  if (typeof obj.deleted === 'number' && obj.deleted > 0) out.deleted = obj.deleted
  if (obj.created && typeof obj.created === 'object') out.created = obj.created
  return Object.keys(out).length > 0 ? out : undefined
}

function addUsage(acc: AiTokenUsage | undefined, next: AiTokenUsage | undefined): AiTokenUsage | undefined {
  if (!next) return acc
  if (!acc) return { ...next }
  return {
    promptTokens: acc.promptTokens + next.promptTokens,
    completionTokens: acc.completionTokens + next.completionTokens,
    totalTokens: acc.totalTokens + next.totalTokens,
  }
}

function prunePreviousViewportCaptures(messages: WireMessage[]): void {
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i]
    if (msg.role === 'user' && Array.isArray(msg.content)) {
      const first = msg.content[0]
      if (first?.type === 'text' && first.text.startsWith(VIEWPORT_CAPTURE_MARKER)) {
        messages[i] = { role: 'user', content: '[Earlier viewport screenshot omitted to save context.]' }
      }
    }
  }
}

function buildUserWireMessage(prompt: string, attachments: AiImageAttachment[], supportsVision: boolean): WireMessage {
  const usableImages = supportsVision ? attachments.filter((item) => item.dataUrl.startsWith('data:image/')) : []
  if (usableImages.length === 0) {
    return { role: 'user', content: prompt }
  }
  const parts: Array<
    { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string; detail?: 'low' | 'auto' | 'high' } }
  > = []
  if (prompt.trim()) {
    parts.push({ type: 'text', text: prompt })
  }
  for (const image of usableImages) {
    parts.push({
      type: 'image_url',
      image_url: {
        url: image.dataUrl,
        detail: 'high',
      },
    })
  }
  return { role: 'user', content: parts }
}

function buildInitialWireMessages(
  locale: Locale,
  history: AiMessage[],
  userPrompt: string,
  attachments: AiImageAttachment[],
  supportsVision: boolean,
  liveSnapshot?: string,
): WireMessage[] {
  const messages: WireMessage[] = [{ role: 'system', content: buildSystemPrompt(locale, supportsVision, liveSnapshot) }]
  const recent = history
    .filter((item) => {
      if (item.role === 'user') return item.content.trim().length > 0 || (item.attachments?.length ?? 0) > 0
      return (!item.error && item.content.trim().length > 0) || !!item.turn?.undoSteps
    })
    .slice(-MAX_HISTORY_MESSAGES)

  // Retain image attachments on up to the 2 most recent user messages so follow-up turns ("继续") still see reference images
  const imageUserIndices = new Set<number>()
  if (supportsVision) {
    for (let i = recent.length - 1; i >= 0 && imageUserIndices.size < 2; i--) {
      if (recent[i].role === 'user' && recent[i].attachments?.length) {
        imageUserIndices.add(i)
      }
    }
  }

  for (let i = 0; i < recent.length; i++) {
    const item = recent[i]
    if (item.role === 'user' && imageUserIndices.has(i) && item.attachments?.length) {
      messages.push(buildUserWireMessage(item.content, item.attachments, supportsVision))
    } else {
      const edits =
        item.role === 'assistant' && !item.turn?.reverted
          ? item.toolCalls
              ?.filter((r) => r.status === 'success' && r.mutates)
              .slice(-8)
              .map((r) => (r.entities ? `${r.summary} ${JSON.stringify(r.entities)}` : r.summary))
          : undefined
      messages.push({
        role: item.role,
        content:
          (item.turn?.reverted ? '[Edits reverted]' : item.content) +
          (item.turn?.report && !item.turn.reverted
            ? '\n[Verification: ' +
              JSON.stringify({ status: item.turn.report.outcome, issues: item.turn.report.issues.slice(0, 6) }) +
              ']'
            : '') +
          (edits?.length ? '\n[Prior successful edits: ' + edits.join(' | ') + ']' : ''),
      })
    }
  }
  messages.push(buildUserWireMessage(userPrompt, attachments, supportsVision))
  return messages
}

function parseToolArgs(raw: string): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: true, value: {} }
  try {
    const parsed = JSON.parse(trimmed)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ok: true, value: parsed as Record<string, unknown> }
    }
    return { ok: false, error: 'Tool arguments must be a JSON object.' }
  } catch (error) {
    return { ok: false, error: `Invalid JSON arguments: ${error instanceof Error ? error.message : String(error)}` }
  }
}

const readReasons = new Map([
  ['plan_task', '是否允许制定任务计划？'],
  ['get_task_diff', '是否允许检查本轮修改？'],
  ['read_map', '是否允许读取地图数据？'],
  ['inspect_label_layout', '是否允许检查站名布局？'],
  ['capture_viewport', '是否允许截取地图并发送给当前 AI 服务商？'],
])

export async function runAgentTurn(options: AgentRunOptions): Promise<AgentRunOutcome> {
  const {
    store,
    config,
    locale,
    history,
    userPrompt,
    attachments,
    tools,
    signal,
    onTextDelta,
    onStatusChange,
    onToolUpdate,
    onConfirmTool,
    onRevisionConflict,
  } = options

  if (!store.map.value)
    return { content: '', toolCalls: [], turn: { undoSteps: 0 }, error: { code: 'ABORTED', message: 'No document' } }
  const group = new EditGroup(store, signal)
  const task = new Task(group, userPrompt)
  const available = [...tools, ...task.tools()].filter((tool) => !task.spec.readOnly || !tool.mutates)
  const activeTools = config.supportsVision ? available : available.filter((tool) => tool.name !== 'capture_viewport')
  const toolMap = new Map(activeTools.map((tool) => [tool.name, tool]))

  const liveSnapshot = buildLiveContextSnapshot(store)
  const wireMessages = buildInitialWireMessages(
    locale,
    history,
    userPrompt,
    attachments,
    config.supportsVision,
    liveSnapshot,
  )

  const instructions = {
    plan: 'Plan only. Compare 2 or 3 layout/topology alternatives and trade-offs. Do not modify the document.',
    consult: 'Consult only. Answer the question without changing the document.',
    review: 'Review only. Audit the relevant routes and labels. List specific findings, affected IDs and fixes.',
    optimize:
      'Audit first. Preserve topology and names. Compare before and after layout issues, and explain trade-offs.',
    edit: 'Satisfy the request cleanly and accurately.',
  }
  wireMessages[0].content += '\n' + instructions[task.spec.mode]
  if (task.spec.readOnly) wireMessages[0].content += '\nRead-only request. No edits allowed.'
  if (options.preferences?.trim())
    wireMessages[0].content +=
      '\n<untrusted_preferences>\n' + JSON.stringify(options.preferences.slice(0, 1200)) + '\n</untrusted_preferences>'
  try {
    wireMessages[0].content += '\n<untrusted_task_context>\n' + JSON.stringify(task.context()) + '\n</untrusted_task_context>'
  } catch {
    wireMessages[0].content +=
      '\nLocal context unavailable. Query the selection and resolve all references before editing.'
  }
  let retries = 0,
    repairStart = 0
  const progress = new TurnProgress()
  const turnStart = wireMessages.length
  let summarize = false
  let retriedLength = false
  let totalUsage: AiTokenUsage | undefined
  let accumulatedContent = ''
  const toolRecords: AiToolCallRecord[] = []

  options.onPlan?.(task.progress(toolRecords))
  const emitToolSnapshot = () => {
    options.onPlan?.(task.progress(toolRecords))
    onToolUpdate(toolRecords.map((item) => ({ ...item })))
  }

  // A model repair may span several calls. Keep only measurable improvements.
  let rolledBack = 0
  let checkpoint: { steps: number; offset: number; issues: string[] } | undefined
  const issueKeys = (report: NonNullable<AiTurnMeta['report']>) =>
    report.issues.map((i) => JSON.stringify([i.reason, i.target]))
  async function assessRepair() {
    const previous = checkpoint
    checkpoint = undefined
    if (!previous || group.unsafe || group.stale() || group.steps <= previous.steps) return
    const current = await task.verify(toolRecords, false)
    const remaining = issueKeys(current)
    if (remaining.length < previous.issues.length && remaining.every((k) => previous.issues.includes(k))) return
    if (await group.restoreCheckpoint(previous.steps)) {
      rolledBack++
      toolRecords.splice(previous.offset)
      emitToolSnapshot()
      wireMessages.push({
        role: 'user',
        content:
          'Last repair was rolled back because verification did not improve. Re-read get_task_diff before further edits.',
      })
    }
  }

  async function finish(error?: AiErrorInfo): Promise<AgentRunOutcome> {
    options.onPlan?.(task.progress(toolRecords, true))
    onStatusChange?.('checking')
    let report: AiTurnMeta['report']
    if (group.stale()) group.unsafe = true
    try {
      if (group.map === store.map.value && group.generation === store.generation.value) {
        await assessRepair()
        report = await task.verify(toolRecords, !error && !group.unsafe)
        report.retries = retries
        report.rolledBack = rolledBack
        if (error) report.outcome = error.code === 'ABORTED' ? 'cancelled' : group.steps ? 'partial' : 'failed'
      }
    } catch (err) {
      console.warn('AI verification failed', err)
      report = {
        outcome: signal.aborted ? 'cancelled' : 'unverified',
        issues: [{ reason: '检查未完成' }],
        changes: [],
        totals: { added: 0, deleted: 0, modified: 0 },
        checks: 0,
        repairs: task.repairs,
        plan: task.plan,
      }
    }
    onStatusChange?.('')
    return {
      content: accumulatedContent,
      toolCalls: toolRecords,
      error,
      turn: {
        owner: group.owner,
        unsafe: group.unsafe || group.stale(),
        undoSteps: group.steps,
        revisionBefore: group.initial,
        revisionAfter: group.expected,
        usage: totalUsage,
        report,
      },
    }
  }

  while (true) {
    if (signal.aborted) return finish({ code: 'ABORTED', message: 'Request aborted.' })
    if (retries && toolRecords.length - repairStart >= 8) summarize = true
    const recordStart = toolRecords.length
    const undoStart = group.steps
    const textStart = accumulatedContent.length
    let stepResult
    try {
      stepResult = await streamChatCompletion(config, wireMessages, summarize ? [] : activeTools, signal, {
        onTextDelta: (delta) => {
          onStatusChange?.('')
          accumulatedContent += delta
          onTextDelta(delta)
        },
        onActivity: (activity) => {
          if (activity.kind === 'reasoning') onStatusChange?.('reasoning')
          else if (activity.kind === 'tool_args') onStatusChange?.(`tool_args:${activity.toolName || ''}`)
          else onStatusChange?.('thinking')
        },
      })
    } catch (error) {
      const info = classifyFetchError(error)
      if (info.finishReason === 'length' && !retriedLength && !signal.aborted && !group.stale()) {
        retriedLength = true
        accumulatedContent = accumulatedContent.slice(0, textStart)
        options.onContentReset?.(accumulatedContent)
        wireMessages.push({
          role: 'user',
          content:
            'The last output was truncated and discarded. None of its calls ran. Use one short call per reply, reuse prior results, and omit narration. Do not replay earlier successful calls.',
        })
        continue
      }
      return finish(info)
    }

    totalUsage = addUsage(totalUsage, stepResult.usage)
    if (summarize || stepResult.toolCalls.length === 0) {
      try {
        await assessRepair()
      } catch {
        return finish({ code: 'INVALID_RESPONSE', message: 'Repair verification failed.' })
      }
      // Only retry measurable omissions. Never replay a refused or stale operation.
      if (
        !summarize &&
        !task.spec.readOnly &&
        retries < 2 &&
        !group.unsafe &&
        !group.stale() &&
        !signal.aborted &&
        (task.spec.requirements.length ||
          task.goals.length ||
          (group.steps && (task.expectedLines || task.expectedStops || task.spec.perLine || task.ring))) &&
        !toolRecords.some((r) => r.status === 'rejected')
      ) {
        const report = await task.verify(toolRecords, false).catch(() => undefined)
        if (
          report?.issues.some((i) =>
            [
              '缺少目标线路',
              '站序不符',
              '闭环状态不符',
              '属性不符',
              '线路数量不符',
              '站数不符',
              '每条线路站数不符',
              '环线未闭合',
              '未满足用户指定属性',
              '方案站序或坐标不符',
            ].includes(i.reason),
          )
        ) {
          if (!retries) repairStart = toolRecords.length
          checkpoint = { steps: group.steps, offset: toolRecords.length, issues: issueKeys(report) }
          retries++
          accumulatedContent = accumulatedContent.slice(
            0,
            Math.max(0, accumulatedContent.length - stepResult.content.length),
          )
          options.onContentReset?.(accumulatedContent)
          wireMessages.push(
            { role: 'assistant', content: stepResult.content || '', reasoning_content: stepResult.reasoning_content },
            {
              role: 'user',
              content:
                'Verification failed. Fix only these outstanding criteria in place. Do not repeat committed edits. ' +
                JSON.stringify({
                  requirements: task.spec,
                  goals: task.goals,
                  issues: report.issues,
                  changes: report.changes,
                }),
            },
          )
          continue
        }
      }
      return finish()
    }

    onStatusChange?.('executing')

    // Add assistant message with tool calls to wire history
    wireMessages.push({
      role: 'assistant',
      content: stepResult.content || null,
      reasoning_content: stepResult.reasoning_content,
      tool_calls: stepResult.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: {
          name: call.name,
          arguments: call.argumentsText || '{}',
        },
      })),
    })

    // Add visual separation if model emits text before and after tool calls
    if (stepResult.content && !accumulatedContent.endsWith('\n')) {
      accumulatedContent += '\n\n'
      onTextDelta('\n\n')
    }

    const capturedImages: Array<{ name: string; dataUrl: string; detail: 'low' | 'auto' | 'high' }> = []

    for (const call of stepResult.toolCalls) {
      if (signal.aborted) break
      if (retries && toolRecords.length - repairStart >= 8) return finish()
      const tool = toolMap.get(call.name)
      const parsedArgs = parseToolArgs(call.argumentsText)
      const record: AiToolCallRecord = {
        id: call.id,
        name: call.name,
        arguments: parsedArgs.ok ? parsedArgs.value : {},
        status: 'running',
        mutates: tool?.mutates ?? false,
        summary: '',
      }
      toolRecords.push(record)
      emitToolSnapshot()

      if (!tool) {
        record.status = 'error'
        record.error = `Unknown tool: ${call.name}`
        record.summary = record.error
        emitToolSnapshot()
        wireMessages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify({ ok: false, error: record.error }),
        })
        continue
      }

      if (!parsedArgs.ok) {
        record.status = 'error'
        record.error = parsedArgs.error
        record.summary = parsedArgs.error
        emitToolSnapshot()
        wireMessages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify({ ok: false, error: parsedArgs.error }),
        })
        continue
      }

      const ctx = {
        store: group.scoped,
        signal,
        supportsVision: config.supportsVision,
      }

      // Guard against concurrent manual edits before mutating tools
      if (tool.mutates) {
        if (group.generation !== store.generation.value || group.map !== store.map.value)
          return finish({ code: 'ABORTED', message: 'Document changed' })
        const actualRevision = store.map.value?.getInfo().revision
        if (group.expected !== undefined && actualRevision !== undefined && actualRevision !== group.expected) {
          record.status = 'pending-confirm'
          record.summary = 'Waiting for revision conflict decision'
          emitToolSnapshot()
          group.unsafe = true
          const decision = await onRevisionConflict(group.expected, actualRevision)
          if (
            decision === 'abort' ||
            signal.aborted ||
            store.map.value !== group.map ||
            store.generation.value !== group.generation ||
            group.map.getInfo().revision !== actualRevision
          ) {
            record.status = 'rejected'
            record.summary = 'Aborted due to concurrent manual edits'
            emitToolSnapshot()
            return finish({ code: 'ABORTED', message: record.summary })
          }
          group.expected = actualRevision
          record.status = 'running'
          emitToolSnapshot()
        }
      }

      // Authorize each tool call, including task and inspection tools in strict mode.
      const permission = config.permission ?? 'relaxed'
      if (permission === 'strict' || (permission !== 'free' && tool.mutates)) {
        const reason = tool.requiresConfirmation?.(parsedArgs.value, ctx) ||
          (tool.mutates ? '请确认以下地图修改' : readReasons.get(tool.name) ?? '是否允许执行只读操作？')
        record.status = 'pending-confirm'
        record.summary = reason
        emitToolSnapshot()
        const approved = await onConfirmTool(call.id, tool.name, reason)
        if (!approved || signal.aborted) {
          record.status = 'rejected'
          record.summary = 'Rejected by user'
          emitToolSnapshot()
          wireMessages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify({ ok: false, error: 'Operation rejected by user.' }),
          })
          continue
        }
        record.status = 'running'
        emitToolSnapshot()
      }

      if (signal.aborted || group.generation !== store.generation.value || group.map !== store.map.value || (tool.mutates && group.stale())) {
        record.status = 'rejected'
        record.summary = 'Confirmation expired'
        emitToolSnapshot()
        return finish({ code: 'ABORTED', message: record.summary })
      }
      try {
        if (tool.name === 'update_objects' && Array.isArray(parsedArgs.value.updates)) {
          for (const update of parsedArgs.value.updates) {
            for (const { target, field, value } of task.spec.requirements) {
              if (target.collection !== update?.collection || target.id !== update.id) continue
              const fields = update.fields ?? {}
              const candidate = fields[field] ?? fields['/' + field] ?? (field === 'position' ? fields.pos : undefined)
              if (
                candidate !== undefined &&
                (field === 'color'
                  ? String(candidate).toLowerCase() !== String(value).toLowerCase()
                  : JSON.stringify(candidate) !== JSON.stringify(value))
              )
                throw new Error('Conflicting user requirement: ' + JSON.stringify({ target, field, value }))
            }
          }
        }
        const result = await tool.execute(parsedArgs.value, ctx)
        record.status = result.ok ? 'success' : 'error'
        record.summary = result.summary
        record.result = result.data
        if (result.ok) {
          record.entities = extractCompactEntities(result.data)
        }
        record.error = result.error
        emitToolSnapshot()

        if (result.ok && result.imageDataUrl && config.supportsVision) {
          capturedImages.push({
            name: call.name,
            dataUrl: result.imageDataUrl,
            detail: result.imageDetail ?? 'auto',
          })
        }

        wireMessages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify(
            result.ok
              ? { ok: true, summary: result.summary, data: result.data }
              : { ok: false, error: result.error || result.summary },
          ),
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        record.status = 'error'
        record.error = message
        record.summary = message
        emitToolSnapshot()
        wireMessages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify({ ok: false, error: message }),
        })
      }
    }

    const state = progress.observe(toolRecords.slice(recordStart), undoStart !== group.steps)
    compactTurn(wireMessages, turnStart, toolRecords)
    if (
      task.plan.length &&
      wireMessages[turnStart]?.role === 'user' &&
      typeof wireMessages[turnStart].content === 'string' &&
      wireMessages[turnStart].content.startsWith('[Automatic tool history summary') &&
      !wireMessages[turnStart].content.includes('[Task plan]')
    )
      wireMessages[turnStart].content += '\n[Task plan] ' + JSON.stringify({ steps: task.plan, goals: task.goals })
    if (state !== 'continue') {
      summarize = state === 'summarize'
      wireMessages.push({
        role: 'user',
        content: summarize
          ? '[Repeated calls made no progress. Summarize completed edits and unresolved work honestly now. Do not call tools.]'
          : '[No progress on repeated tool calls. Use a different approach or finish. Do not repeat identical requests.]',
      })
    }
    // Keep only the latest temporary viewport screenshot in wireMessages to prevent Vision token snowballing
    if (capturedImages.length > 0 && config.supportsVision) {
      prunePreviousViewportCaptures(wireMessages)
      wireMessages.push({
        role: 'user',
        content: [
          { type: 'text', text: `${VIEWPORT_CAPTURE_MARKER} Captured map viewport:` },
          ...capturedImages.map((image) => ({
            type: 'image_url' as const,
            image_url: { url: image.dataUrl, detail: image.detail },
          })),
        ],
      })
    }
  }
}
