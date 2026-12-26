import type { AiErrorInfo, AiProviderConfig, AiTokenUsage, AiToolCall, AiToolDefinition, WireMessage } from '../types'
import { modelPolicy } from './modelPolicy'
import { isAllowedBaseUrl } from '../storage'

export interface StreamTurnResult {
  reasoning_content?: string
  content: string
  toolCalls: AiToolCall[]
  finishReason?: string
  usage?: AiTokenUsage
}

export interface StreamTurnCallbacks {
  connectionTest?: boolean
  onTextDelta?: (delta: string) => void
  onActivity?: (activity: { kind: 'thinking' | 'reasoning' | 'tool_args'; toolName?: string }) => void
}

const STREAM_IDLE_TIMEOUT_MS = 60_000
const INITIAL_RESPONSE_TIMEOUT_MS = 90_000
const MAX_STREAM_CHARS = 2 * 1024 * 1024

export class AiProviderError extends Error {
  readonly info: AiErrorInfo
  constructor(info: AiErrorInfo) {
    super(info.message)
    this.name = 'AiProviderError'
    this.info = info
  }
}

export function resolveChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) throw new AiProviderError({ code: 'CONFIG_MISSING', message: 'Base URL is empty.' })
  if (!isAllowedBaseUrl(trimmed)) {
    throw new AiProviderError({
      code: 'CONFIG_MISSING',
      message: 'Base URL must use HTTPS (HTTP is only allowed for localhost).',
    })
  }
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  return `${trimmed}/chat/completions`
}

function buildHeaders(config: AiProviderConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`
  }
  return headers
}

export function classifyFetchError(error: unknown, isNetworkStage = false): AiErrorInfo {
  if (error instanceof AiProviderError) return error.info
  if (error instanceof DOMException && error.name === 'AbortError') {
    return { code: 'ABORTED', message: 'Request aborted.' }
  }
  const message = error instanceof Error ? error.message : String(error)
  if ((isNetworkStage && error instanceof TypeError) || /failed to fetch|networkerror|load failed|cors/i.test(message)) {
    return {
      code: 'CORS_OR_NETWORK',
      message: message || 'Network or CORS error',
    }
  }
  return { code: 'HTTP_ERROR', message }
}

async function parseErrorResponse(response: Response): Promise<AiErrorInfo> {
  let detail = `${response.status} ${response.statusText}`.trim()
  try {
    const text = await response.text()
    if (text) {
      try {
        const json = JSON.parse(text) as { error?: { message?: string }; message?: string }
        detail = json.error?.message || json.message || text.slice(0, 300)
      } catch {
        detail = text.slice(0, 300)
      }
    }
  } catch {
    // ignore body read error
  }
  if (response.status === 401 || response.status === 403) {
    return { code: 'AUTH', status: response.status, message: detail }
  }
  if (response.status === 429) {
    return { code: 'RATE_LIMIT', status: response.status, message: detail }
  }
  return { code: 'HTTP_ERROR', status: response.status, message: detail }
}

interface RawToolCallDelta {
  index?: number
  id?: string
  function?: {
    name?: string
    arguments?: string
  }
}

interface RawChatChunk {
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
  }
  choices?: Array<{
    delta?: {
      content?: string | null
      reasoning_content?: string | null
      tool_calls?: RawToolCallDelta[]
    }
    message?: {
      reasoning_content?: string | null
      content?: string | null
      tool_calls?: Array<{
        id?: string
        function?: { name?: string; arguments?: string }
      }>
    }
    finish_reason?: string | null
  }>
}

function parseUsage(raw?: RawChatChunk['usage']): AiTokenUsage | undefined {
  if (!raw) return undefined
  const promptTokens = Number(raw.prompt_tokens) || 0
  const completionTokens = Number(raw.completion_tokens) || 0
  const totalTokens = Number(raw.total_tokens) || promptTokens + completionTokens
  if (totalTokens <= 0) return undefined
  return { promptTokens, completionTokens, totalTokens }
}

function invalid(message: string): never {
  throw new AiProviderError({ code: 'INVALID_RESPONSE', message })
}

function validateCompletion(result: StreamTurnResult, complete: boolean) {
  if (result.finishReason === 'length')
    throw new AiProviderError({
      code: 'INVALID_RESPONSE',
      message: 'Incomplete model response (length). No tools dispatched.',
      finishReason: 'length',
    })
  if (!complete || (result.finishReason && !['stop', 'tool_calls', 'function_call'].includes(result.finishReason)))
    invalid('Incomplete model response (' + (result.finishReason || 'unexpected EOF') + '). No tools dispatched.')
  if (!result.toolCalls.length && (!result.content || result.finishReason === 'tool_calls'))
    invalid('Missing assistant content or tool calls.')
  if (new Set(result.toolCalls.map((c) => c.id)).size !== result.toolCalls.length) invalid('Duplicate tool call.')
  for (const call of result.toolCalls) {
    if (!call.name) invalid('Incomplete tool call.')
    if (!call.argumentsText.trim()) {
      call.argumentsText = '{}'
      continue
    }
    try {
      const args = JSON.parse(call.argumentsText)
      if (!args || typeof args !== 'object' || Array.isArray(args)) invalid('Invalid tool arguments.')
    } catch {
      invalid('Invalid tool arguments.')
    }
  }
  return result
}

export async function streamChatCompletion(
  config: AiProviderConfig,
  messages: WireMessage[],
  tools: AiToolDefinition[],
  signal: AbortSignal,
  callbacks: StreamTurnCallbacks = {},
): Promise<StreamTurnResult> {
  const url = resolveChatCompletionsUrl(config.baseUrl)
  const { params, replayReasoning } = modelPolicy(config, callbacks.connectionTest)
  const payload: Record<string, unknown> = {
    model: config.model.trim(),
    messages,
    stream: true,
    ...params,
  }
  if (tools.length > 0) {
    payload.tools = tools.map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }))
    payload.tool_choice = 'auto'
  }

  const requestAbort = new AbortController()
  const started = Date.now()
  let timedOut = false
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  const armTimeout = (ms: number) => {
    if (timeoutId !== undefined) clearTimeout(timeoutId)
    timeoutId = setTimeout(() => {
      timedOut = true
      requestAbort.abort()
    }, callbacks.connectionTest ? Math.min(ms, Math.max(0, 60_000 - (Date.now() - started))) : ms)
  }
  const clearWatchdog = () => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId)
      timeoutId = undefined
    }
  }
  const onParentAbort = () => requestAbort.abort()
  if (signal.aborted) {
    throw new AiProviderError({ code: 'ABORTED', message: 'Request aborted.' })
  }
  signal.addEventListener('abort', onParentAbort, { once: true })

  let response: Response
  try {
    callbacks.onActivity?.({ kind: 'thinking' })
    armTimeout(INITIAL_RESPONSE_TIMEOUT_MS)
    response = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify(payload),
      signal: requestAbort.signal,
    })
  } catch (error) {
    clearWatchdog()
    signal.removeEventListener('abort', onParentAbort)
    if (timedOut) {
      throw new AiProviderError({ code: 'TIMEOUT', message: 'Request timed out waiting for model response.' })
    }
    throw new AiProviderError(classifyFetchError(error, true))
  }

  if (!response.ok) {
    let errorInfo: AiErrorInfo
    try {
      errorInfo = await parseErrorResponse(response)
    } catch (error) {
      if (timedOut) {
        throw new AiProviderError({ code: 'TIMEOUT', message: 'Request timed out reading error response.' })
      }
      throw new AiProviderError(classifyFetchError(error, false))
    } finally {
      clearWatchdog()
      signal.removeEventListener('abort', onParentAbort)
    }
    throw new AiProviderError(errorInfo)
  }

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      const json = (await response.json()) as RawChatChunk
      const choice = json.choices?.[0]
      const content = choice?.message?.content ?? ''
      if (content) callbacks.onTextDelta?.(content)
      const toolCalls: AiToolCall[] = (choice?.message?.tool_calls ?? []).map((call, idx) => ({
        id: call.id || `call_${idx}`,
        name: call.function?.name || '',
        argumentsText: call.function?.arguments ?? '',
      }))
      return validateCompletion(
        {
          content,
          toolCalls,
          reasoning_content: replayReasoning ? choice?.message?.reasoning_content ?? undefined : undefined,
          finishReason: choice?.finish_reason ?? undefined,
          usage: parseUsage(json.usage),
        },
        true,
      )
    } catch (error) {
      if (timedOut) throw new AiProviderError({ code: 'TIMEOUT', message: 'Response timed out.' })
      throw error
    } finally {
      clearWatchdog()
      signal.removeEventListener('abort', onParentAbort)
    }
  }

  if (!response.body) {
    clearWatchdog()
    signal.removeEventListener('abort', onParentAbort)
    throw new AiProviderError({ code: 'INVALID_RESPONSE', message: 'Empty response body.' })
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let doneMarker = false
  let buffer = ''
  let content = ''
  let reasoning_content = ''
  let totalStreamChars = 0
  let finishReason: string | undefined
  let usage: AiTokenUsage | undefined
  const toolAccumulator = new Map<number, AiToolCall>()

  const processEventLine = (rawLine: string) => {
    const line = rawLine.trim()
    if (!line || line.startsWith(':') || !line.startsWith('data:')) return
    const data = line.slice(5).trim()
    if (!data) return
    if (data === '[DONE]') {
      doneMarker = true
      return
    }
    if (doneMarker) invalid('Unexpected data after completion.')
    let parsed: RawChatChunk
    try {
      parsed = JSON.parse(data) as RawChatChunk
    } catch {
      invalid('Corrupt response stream.')
    }
    if (!parsed || typeof parsed !== 'object' || 'error' in parsed) invalid('Provider returned a stream error.')
    const nextUsage = parseUsage(parsed.usage)
    if (nextUsage) usage = nextUsage
    const choice = parsed.choices?.[0]
    if (!choice) return
    if (choice.finish_reason) finishReason = choice.finish_reason
    const delta = choice.delta
    if (!delta) return
    // SSE keep-alive comments and empty frames do not indicate model progress.
    if (delta.content || delta.reasoning_content || delta.tool_calls?.length) armTimeout(STREAM_IDLE_TIMEOUT_MS)
    if (typeof delta.reasoning_content === 'string' && delta.reasoning_content.length > 0) {
      totalStreamChars += delta.reasoning_content.length
      if (totalStreamChars > MAX_STREAM_CHARS) invalid('Provider response exceeded size limit.')
      if (replayReasoning) reasoning_content += delta.reasoning_content
      callbacks.onActivity?.({ kind: 'reasoning' })
    }
    if (typeof delta.content === 'string' && delta.content.length > 0) {
      totalStreamChars += delta.content.length
      if (totalStreamChars > MAX_STREAM_CHARS) invalid('Provider response exceeded size limit.')
      content += delta.content
      callbacks.onTextDelta?.(delta.content)
    }
    if (Array.isArray(delta.tool_calls)) {
      for (let i = 0; i < delta.tool_calls.length; i++) {
        const part = delta.tool_calls[i]
        let index: number
        if (typeof part.index === 'number') {
          index = part.index
        } else {
          let matched: number | undefined
          if (part.id) {
            for (const [key, entry] of toolAccumulator) {
              if (entry.id === part.id) {
                matched = key
                break
              }
            }
          }
          if (matched !== undefined) {
            index = matched
          } else {
            const occupied = toolAccumulator.get(i)
            index = occupied && part.id && occupied.id !== part.id ? toolAccumulator.size : i
          }
        }
        const existing = toolAccumulator.get(index) ?? {
          id: part.id || `call_${index}`,
          name: '',
          argumentsText: '',
        }
        if (part.id) existing.id = part.id
        if (part.function?.name) {
          totalStreamChars += part.function.name.length
          if (totalStreamChars > MAX_STREAM_CHARS) invalid('Provider response exceeded size limit.')
          existing.name += part.function.name
        }
        if (part.function?.arguments) {
          totalStreamChars += part.function.arguments.length
          if (totalStreamChars > MAX_STREAM_CHARS) invalid('Provider response exceeded size limit.')
          existing.argumentsText += part.function.arguments
        }
        toolAccumulator.set(index, existing)
        callbacks.onActivity?.({ kind: 'tool_args', toolName: existing.name || undefined })
      }
    }
  }

  try {
    armTimeout(STREAM_IDLE_TIMEOUT_MS)
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      if (buffer.length > MAX_STREAM_CHARS) invalid('Provider stream buffer exceeded size limit.')
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() ?? ''
      for (const line of lines) processEventLine(line)
      if (doneMarker) {
        await reader.cancel().catch(() => {})
        break
      }
    }
    if (!doneMarker) {
      buffer += decoder.decode()
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) processEventLine(line)
      }
    }
  } catch (error) {
    requestAbort.abort()
    await reader.cancel().catch(() => {})
    if (timedOut) {
      throw new AiProviderError({ code: 'TIMEOUT', message: 'Stream exceeded the response or inactivity limit.' })
    }
    throw new AiProviderError(classifyFetchError(error, false))
  } finally {
    clearWatchdog()
    signal.removeEventListener('abort', onParentAbort)
    reader.releaseLock()
  }

  const toolCalls = Array.from(toolAccumulator.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, call]) => call)

  return validateCompletion({ content, toolCalls, finishReason, usage, reasoning_content: reasoning_content || undefined }, doneMarker || !!finishReason)
}

export async function testProviderConnection(
  config: AiProviderConfig,
  signal?: AbortSignal,
): Promise<{ ok: true; reply: string } | { ok: false; error: AiErrorInfo }> {
  try {
    const result = await streamChatCompletion(
      config,
      [{ role: 'user', content: 'Reply with OK.' }],
      [],
      signal ?? new AbortController().signal,
      { connectionTest: true },
    )
    return { ok: true, reply: result.content.trim() || 'OK' }
  } catch (error) {
    return { ok: false, error: classifyFetchError(error) }
  }
}
