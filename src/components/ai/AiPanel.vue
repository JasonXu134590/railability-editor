<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  VlAlert,
  VlButton,
  VlEmptyState,
  VlIconButton,
  VlPanel,
  VlScrollArea,
  VlTextarea,
} from '@mizauka/valance-ui-vue'
import type { EditorStore } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { downloadBlob, sanitizeFilename } from '@/core/storage'
import { runAgentTurn } from '@/ai/agentLoop'
import {
  clearAiMessages,
  isProviderConfigured,
  loadAiMessages,
  loadAiProviderConfig,
  saveAiMessages,
  saveAiProviderConfig,
} from '@/ai/storage'
import { aiTools } from '@/ai/tools'
import type {
  AiImageAttachment,
  AiMessage,
  AiProviderConfig,
  PendingRevisionConflict,
  PendingToolConfirmation,
} from '@/ai/types'
import AiGuideDialog from './AiGuideDialog.vue'
import AiComposer from './AiComposer.vue'
import AiMessageCard from './AiMessageCard.vue'
import AiSettingsDialog from './AiSettingsDialog.vue'
import ChangePreview from './ChangePreview.vue'

const { store, visible = true } = defineProps<{ store: EditorStore; visible?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { locale } = useEditorI18n()
const config = ref<AiProviderConfig>(loadAiProviderConfig())
const settingsOpen = ref(false)
const guideOpen = ref(false)
const guideKey = 'railx.ai.guideSeen.v1'

function closeGuide() {
  guideOpen.value = false
  try { localStorage.setItem(guideKey, '1') } catch { /* Keep dismissal for this session. */ }
}

const docScope = computed(() => (store.name.value || '').trim() || 'default')
const messages = ref<AiMessage[]>(loadAiMessages(docScope.value))

const draft = ref('')
const showPreferences = ref(false)
const preferences = ref('')
const prefKey = computed(() => 'railx.ai.design.v1:' + docScope.value)
watch(
  prefKey,
  (key) => {
    try {
      preferences.value = localStorage.getItem(key) || ''
    } catch {
      preferences.value = ''
    }
  },
  { immediate: true },
)
function savePreferences(value: string) {
  preferences.value = value.slice(0, 1200)
  try {
    if (preferences.value) localStorage.setItem(prefKey.value, preferences.value)
    else localStorage.removeItem(prefKey.value)
  } catch {
    uploadError.value = t('无法保存项目偏好')
  }
}
function choosePlan(lines: unknown) {
  if (running.value || draft.value.trim()) return
  draft.value = t('按以下方案绘制线路') + ' ' + JSON.stringify(lines)
}
const pendingImages = ref<AiImageAttachment[]>([])
const includeViewport = ref(false)
const running = ref(false)
const livePlan = ref<{ steps: string[]; completed: number }>()
const scrollArea = ref<InstanceType<typeof VlScrollArea>>()
const pendingConfirm = ref<PendingToolConfirmation | null>(null)
const pendingConflict = ref<PendingRevisionConflict | null>(null)
const uploadError = ref('')
let abortController: AbortController | undefined

const configured = computed(() => isProviderConfigured(config.value))
const selectionCount = computed(() => store.selection.value.length)
const canSend = computed(
  () => configured.value && !running.value && (draft.value.trim().length > 0 || pendingImages.value.length > 0),
)

const quickPrompts = computed(() => [
  t('在视口内绘制一条 5 站线路'),
  t('检查当前地图的问题并给出修复建议'),
  t('比较两种换乘布局方案'),
])

const pendingConfirmCalls = computed(
  () => messages.value.at(-1)?.toolCalls?.filter((call) => call.status === 'pending-confirm') ?? [],
)

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

watch(
  () => [store.generation.value, docScope.value] as const,
  ([gen, scope], [prevGen, prevScope]) => {
    if (scope === prevScope && gen === prevGen) return
    if (gen === prevGen) {
      saveAiMessages(messages.value, scope)
      return
    }
    if (running.value) stopRunning()
    livePlan.value = undefined
    showPreferences.value = false
    messages.value = loadAiMessages(scope)
    if (visible) scrollToBottom(true)
  },
)

watch(
  () => visible,
  (open) => {
    if (open) scrollToBottom(true)
  },
)

onMounted(() => {
  try { guideOpen.value = localStorage.getItem(guideKey) !== '1' } catch { guideOpen.value = true }
  if (visible) scrollToBottom(true)
})

watch(
  () => config.value.supportsVision,
  (enabled) => {
    if (!enabled) {
      includeViewport.value = false
      pendingImages.value = []
    }
  },
)

onBeforeUnmount(() => {
  stopRunning()
})

function scrollToBottom(afterLayout = false) {
  const apply = () => {
    const viewport = scrollArea.value?.getViewport()
    if (!viewport) return
    viewport.scrollTop = viewport.scrollHeight
    scrollArea.value?.syncMetrics()
  }
  void nextTick(() => {
    apply()
    if (afterLayout) {
      requestAnimationFrame(apply)
    }
  })
}

function citeSelection() {
  const tokens = store.selection.value.map((ref) => `@${ref.collection}:${ref.id}`).join(' ')
  if (!tokens) return
  draft.value = `${draft.value ? `${draft.value.trimEnd()} ` : ''}${tokens} `
}

function handleSaveConfig(next: AiProviderConfig) {
  config.value = next
  saveAiProviderConfig(next)
}

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

async function resizeImageFile(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image'))
    reader.readAsDataURL(file)
  })
  return new Promise<string>((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const maxSide = 2560
      const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1))
      if (scale >= 1 && file.size <= 4_000_000) {
        resolve(rawUrl)
        return
      }
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(rawUrl)
        return
      }
      // Fill white background so transparent PNG transit maps never turn black
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      // Prefer lossless PNG for sharp text/lines; fall back to high-quality WebP/JPEG only if too large
      const pngUrl = canvas.toDataURL('image/png')
      if (pngUrl.length <= 5_500_000) {
        resolve(pngUrl)
        return
      }
      const webpUrl = canvas.toDataURL('image/webp', 0.92)
      resolve(webpUrl.startsWith('data:image/webp') ? webpUrl : canvas.toDataURL('image/jpeg', 0.92))
    }
    img.onerror = () => reject(new Error('Invalid or unsupported image file'))
    img.src = rawUrl
  })
}

async function addImageFiles(files: FileList | File[]) {
  uploadError.value = ''
  if (!config.value.supportsVision) return
  const maxImages = 4
  for (const file of Array.from(files)) {
    if (pendingImages.value.length >= maxImages) {
      uploadError.value = t('单条消息最多附带 4 张图片。')
      break
    }
    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      uploadError.value = t('仅支持 PNG、JPEG、WebP 或 GIF 图片格式。')
      continue
    }
    try {
      const dataUrl = await resizeImageFile(file)
      pendingImages.value = [
        ...pendingImages.value,
        { id: uid(), name: file.name || 'image.png', dataUrl, source: 'upload' },
      ]
    } catch {
      uploadError.value = t('图片读取失败，请重试。')
    }
  }
}

function onPaste(event: ClipboardEvent) {
  if (!config.value.supportsVision) return
  const items = event.clipboardData?.items
  if (!items) return
  const files: File[] = []
  for (const item of Array.from(items)) {
    if (item.kind === 'file' && ALLOWED_IMAGE_MIME.has(item.type)) {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  if (files.length > 0) {
    event.preventDefault()
    void addImageFiles(files)
  }
}

function removePendingImage(id: string) {
  pendingImages.value = pendingImages.value.filter((item) => item.id !== id)
}

async function captureCurrentViewportAttachment(signal: AbortSignal): Promise<AiImageAttachment | null> {
  const map = store.map.value
  if (!map) return null
  try {
    const bounds = map.getViewportBounds()
    const maxSide = 1600
    const span = Math.max(1, bounds[2] - bounds[0], bounds[3] - bounds[1])
    const scale = Math.max(0.25, Math.min(4, maxSide / span))
    const width = Math.ceil(Math.max(1, bounds[2] - bounds[0]) * scale)
    const height = Math.ceil(Math.max(1, bounds[3] - bounds[1]) * scale)
    const blobToUrl = (blob: Blob) =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(reader.error ?? new Error('Failed to encode screenshot'))
        reader.readAsDataURL(blob)
      })
    let dataUrl: string
    if (Math.max(width, height) <= 8192 && width * height <= 16_777_216) {
      try {
        const png = await map.exportImage(
          { format: 'png', scale, bounds, basemap: false, legend: false, darkPreview: store.screenDark.value },
          signal,
        )
        if (Math.max(width, height) <= maxSide) {
          dataUrl = await blobToUrl(png)
        } else {
          const bitmap = await createImageBitmap(png)
          try {
            const canvas = document.createElement('canvas')
            const ratio = maxSide / Math.max(bitmap.width, bitmap.height)
            canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
            canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
            const ctx = canvas.getContext('2d')
            if (!ctx) throw new Error('Cannot resize viewport capture')
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
            dataUrl = canvas.toDataURL('image/png')
          } finally {
            bitmap.close()
          }
        }
      } catch (err) {
        if (signal.aborted) throw err
        const thumb = await map.renderEditorThumbnail(bounds, 1024, store.screenDark.value, signal)
        dataUrl = await blobToUrl(thumb)
      }
    } else {
      const thumb = await map.renderEditorThumbnail(bounds, 1024, store.screenDark.value, signal)
      dataUrl = await blobToUrl(thumb)
    }
    return { id: uid(), name: t('当前视口截图'), dataUrl, source: 'viewport' }
  } catch {
    return null
  }
}

const retryId = ref('')
async function sendMessage(presetPrompt?: string, retry = false) {
  const previous = retry ? messages.value.at(-2) : undefined
  if (retry && (previous?.role !== 'user' || messages.value.at(-1)?.id !== retryId.value)) return
  const text = (previous?.content ?? presetPrompt ?? draft.value).trim()
  if (!configured.value) {
    settingsOpen.value = true
    return
  }
  if (running.value || (!text && pendingImages.value.length === 0)) return

  uploadError.value = ''
  abortController?.abort()
  abortController = new AbortController()
  const signal = abortController.signal
  const runGen = store.generation.value
  const isCurrentRun = () => store.generation.value === runGen
  livePlan.value = undefined
  running.value = true

  const attachments = previous ? [...(previous.attachments ?? [])] : [...pendingImages.value]
  if (!previous && config.value.supportsVision && includeViewport.value) {
    const shot = await captureCurrentViewportAttachment(signal)
    if (shot) attachments.push(shot)
  }

  if (signal.aborted) {
    running.value = false
    return
  }

  retryId.value = ''
  const priorHistory = previous ? messages.value.slice(0, -2) : [...messages.value]
  const userMessage: AiMessage = previous ?? {
    id: uid(),
    role: 'user',
    content: text || t('请根据附带图片协助绘制线路图。'),
    createdAt: Date.now(),
    attachments: attachments.length ? attachments : undefined,
  }
  const assistantMessage: AiMessage = {
    id: uid(),
    role: 'assistant',
    content: '',
    createdAt: Date.now(),
    toolCalls: [],
    streaming: true,
  }

  messages.value = [...priorHistory, userMessage, assistantMessage]
  if (!previous) {
    if (!presetPrompt) draft.value = ''
    pendingImages.value = []
  }
  scrollToBottom()

  const updateAssistant = (patch: Partial<AiMessage>) => {
    if (!isCurrentRun()) return
    const idx = messages.value.findIndex((item) => item.id === assistantMessage.id)
    if (idx === -1) return
    const next = [...messages.value]
    next[idx] = { ...next[idx], ...patch }
    messages.value = next
  }

  try {
    const outcome = await runAgentTurn({
      store,
      config: config.value,
      locale: locale.value,
      history: priorHistory,
      userPrompt: userMessage.content,
      preferences: preferences.value,
      attachments,
      tools: aiTools,
      signal,
      onTextDelta: (delta) => {
        if (!isCurrentRun()) return
        const current = messages.value.find((item) => item.id === assistantMessage.id)
        updateAssistant({ content: (current?.content ?? '') + delta, statusText: '' })
        scrollToBottom()
      },
      onContentReset: (content) => {
        if (!isCurrentRun()) return
        updateAssistant({ content })
      },
      onStatusChange: (status) => {
        if (!isCurrentRun()) return
        updateAssistant({ statusText: status })
      },
      onPlan: (plan) => {
        if (!isCurrentRun()) return
        livePlan.value = plan
      },
      onToolUpdate: (records) => {
        if (!isCurrentRun()) return
        updateAssistant({ toolCalls: records })
        scrollToBottom()
      },
      onConfirmTool: (toolCallId, toolName, reason) =>
        new Promise<boolean>((resolve) => {
          pendingConfirm.value = { toolCallId, toolName, reason, resolve }
          scrollToBottom()
        }),
      onRevisionConflict: (expectedRevision, actualRevision) =>
        new Promise<'continue' | 'abort'>((resolve) => {
          pendingConflict.value = { expectedRevision, actualRevision, resolve }
          scrollToBottom()
        }),
    })

    if (!isCurrentRun()) return
    if (outcome.error && outcome.error.code !== 'ABORTED' && !outcome.turn?.undoSteps &&
        !outcome.turn?.unsafe && !outcome.toolCalls.some(call => call.mutates) && !signal.aborted) {
      retryId.value = assistantMessage.id
    }
    updateAssistant({
      content: outcome.content,
      toolCalls: outcome.toolCalls,
      turn: outcome.turn,
      error: outcome.error,
      streaming: false,
      statusText: '',
    })
    saveAiMessages(messages.value, docScope.value)
  } catch (error) {
    if (isCurrentRun()) {
      updateAssistant({ streaming: false, statusText: '', error: { code: 'INVALID_RESPONSE', message: String(error) } })
    }
  } finally {
    if (abortController?.signal === signal) {
      pendingConfirm.value = null
      pendingConflict.value = null
      running.value = false
    }
    if (isCurrentRun()) scrollToBottom()
  }
}

function stopRunning() {
  pendingConfirm.value?.resolve(false)
  pendingConflict.value?.resolve('abort')
  abortController?.abort()
}

function resolveConfirm(approved: boolean) {
  const current = pendingConfirm.value
  pendingConfirm.value = null
  current?.resolve(approved)
}

function resolveConflict(choice: 'continue' | 'abort') {
  const current = pendingConflict.value
  pendingConflict.value = null
  current?.resolve(choice)
}

function currentRevision(): number | undefined {
  const reactiveRev = store.info.value?.revision
  return store.map.value?.getInfo().revision ?? reactiveRev
}

function isTurnRevertStale(message: AiMessage): boolean {
  const turn = message.turn
  if (!turn?.owner || turn.unsafe || !store.ownsSteps(turn.owner, turn.undoSteps)) return true
  const revAfter = turn.revisionAfter
  const currentRev = currentRevision()
  return revAfter === undefined || currentRev === undefined || currentRev !== revAfter
}

const reverting = ref(false)

function canRevertTurn(message: AiMessage): boolean {
  const steps = message.turn?.undoSteps ?? 0
  if (steps <= 0 || message.turn?.reverted || running.value || reverting.value) return false
  return !isTurnRevertStale(message)
}

async function revertTurn(message: AiMessage) {
  if (!canRevertTurn(message)) return
  reverting.value = true
  const gen = store.generation.value
  const scope = docScope.value
  const steps = message.turn?.undoSteps ?? 0
  const revertedRevBefore = message.turn?.revisionBefore
  try {
    const undone = await store.rollbackSteps(steps, message.turn!.owner!, message.turn!.revisionAfter!)
    if (store.generation.value !== gen) return
    if (undone !== steps) {
      message.turn!.unsafe = true
      const warning = t('撤销未全部完成，请检查历史记录')
      if (store.developer.value) store.setError(warning)
      message.error = { code: 'UNDO_FAILED', message: warning }
      saveAiMessages(messages.value, scope)
      return
    }
    const newRev = store.map.value?.getInfo().revision
    const msgIdx = messages.value.findIndex((item) => item.id === message.id)
    let prevMutatingIdx = -1
    for (let i = msgIdx - 1; i >= 0; i--) {
      const m = messages.value[i]
      if (m.role === 'assistant' && (m.turn?.undoSteps ?? 0) > 0 && !m.turn?.reverted) {
        prevMutatingIdx = i
        break
      }
    }
    messages.value = messages.value.map((item, idx) => {
      if (item.id === message.id && item.turn) {
        return { ...item, turn: { ...item.turn, reverted: true } }
      }
      if (
        idx === prevMutatingIdx &&
        item.turn &&
        newRev !== undefined &&
        revertedRevBefore !== undefined &&
        item.turn.revisionAfter === revertedRevBefore
      ) {
        return { ...item, turn: { ...item.turn, revisionAfter: newRev } }
      }
      return item
    })
    saveAiMessages(messages.value, docScope.value)
  } finally {
    reverting.value = false
  }
}

function clearConversation() {
  if (running.value) stopRunning()
  messages.value = []
  clearAiMessages(docScope.value)
}

function exportDebugChat() {
  if (!store.developer.value || messages.value.length === 0) return
  const { apiKey: _redacted, ...safeProvider } = config.value
  const mapInfo = store.map.value?.getInfo()
  const payload = {
    schema: 'railability.ai.debug-chat.v1',
    exportedAt: new Date().toISOString(),
    locale: locale.value,
    provider: safeProvider,
    document: {
      name: store.name.value,
      revision: mapInfo?.revision,
      counts: mapInfo?.counts,
    },
    messages: messages.value.map((msg) => ({
      ...msg,
      attachments: msg.attachments?.map((att) => ({
        id: att.id,
        name: att.name,
        source: att.source,
        dataUrlLength: att.dataUrl.length,
      })),
    })),
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const filename = sanitizeFilename(`ai-chat-debug-${stamp}`, 'json')
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), filename)
}
</script>

<template>
  <VlPanel
    hide-header
    :scrollable="false"
    class="editor-panel ai-panel"
    :aria-label="t('AI 助手')"
    data-testid="ai-panel"
  >
    <template #toolbar>
      <header class="panel-heading">
        <strong>{{ t('AI 助手') }}</strong>
        <VlIconButton
          icon="help-circle"
          size="sm"
          surface="transparent"
          :title="t('AI 助手使用指南')"
          :aria-label="t('AI 助手使用指南')"
          data-testid="ai-open-guide"
          @click="guideOpen = true"
        />
        <VlIconButton
          icon="settings"
          size="sm"
          surface="transparent"
          :title="t('AI 源设置')"
          :aria-label="t('AI 源设置')"
          data-testid="ai-open-settings"
          @click="settingsOpen = true"
        />
        <VlIconButton
          v-if="store.developer.value && messages.length > 0"
          icon="download"
          size="sm"
          surface="transparent"
          :title="t('导出调试对话日志')"
          :aria-label="t('导出调试对话日志')"
          data-testid="ai-export-debug"
          @click="exportDebugChat"
        />
        <VlIconButton
          v-if="messages.length > 0"
          icon="trash"
          size="sm"
          surface="transparent"
          :title="t('清空对话')"
          :aria-label="t('清空对话')"
          data-testid="ai-clear-history"
          @click="clearConversation"
        />
        <VlIconButton
          icon="close"
          size="sm"
          surface="transparent"
          :title="t('关闭')"
          :aria-label="t('关闭')"
          @click="emit('close')"
        />
      </header>
    </template>

    <VlScrollArea ref="scrollArea" class="ai-messages-scroll">
      <div class="ai-messages-list">
        <VlEmptyState
          v-if="!configured && messages.length === 0"
          icon="rail-ai"
          cta-icon="settings"
          :title="t('配置你的 AI 源')"
          :description="
            t('支持 OpenAI 兼容接口（OpenAI、DeepSeek、OpenRouter、本地 Ollama 等），配置仅保存在本机浏览器。')
          "
          :cta-label="t('配置 AI 源')"
          @action="settingsOpen = true"
        />

        <div v-else-if="messages.length === 0" class="ai-welcome">
          <VlEmptyState
            compact
            icon="sparkles"
            :title="t('AI 助手')"
            :description="t('直接提问、比较方案，或描述想对地图做的修改。')"
          />
          <div class="ai-quick-prompts">
            <VlButton
              v-for="prompt in quickPrompts"
              :key="prompt"
              variant="outline"
              shape="rect"
              size="sm"
              block
              icon-right="arrow-right"
              class="ai-quick-btn"
              @click="sendMessage(prompt)"
            >
              {{ prompt }}
            </VlButton>
          </div>
        </div>

        <AiMessageCard
          v-for="(msg, idx) in messages"
          :key="msg.id"
          :store="store"
          :message="msg"
          :is-latest="idx === messages.length - 1"
          :running="running"
          :developer="store.developer.value"
          :live-plan="msg.streaming ? livePlan : undefined"
          :revert-stale="isTurnRevertStale(msg)"
          :can-revert="canRevertTurn(msg)"
          :can-retry="msg.id === retryId && msg.turn?.revisionAfter === currentRevision() && !running && idx === messages.length - 1"
          @retry="sendMessage(undefined, true)"
          @configure="settingsOpen = true"
          :can-choose="!draft.trim() && !running"
          @choose="choosePlan"
          @revert="revertTurn(msg)"
          @continue-optimize="sendMessage(t('请仅修复上次检查发现的剩余问题，保留已完成的编辑。'))"
        />

        <VlAlert
          v-if="pendingConfirm"
          tone="warning"
          :title="t('需要确认操作')"
          class="ai-gate-card"
          data-testid="ai-confirm-gate"
        >
          <div class="ai-gate-body">
            <ChangePreview v-for="item in pendingConfirmCalls" :key="item.id" :store="store" :call="item" />
            <p class="ai-gate-desc">{{ t(pendingConfirm.reason) }}</p>
            <div class="ai-gate-actions">
              <VlButton
                size="xs"
                variant="primary"
                data-testid="ai-confirm-approve"
                @click="resolveConfirm(true)"
              >
                {{ t('确认执行') }}
              </VlButton>
              <VlButton
                size="xs"
                variant="outline"
                data-testid="ai-confirm-reject"
                @click="resolveConfirm(false)"
              >
                {{ t('拒绝') }}
              </VlButton>
            </div>
          </div>
        </VlAlert>

        <VlAlert
          v-if="pendingConflict"
          tone="warning"
          :title="t('检测到画布已被手动修改')"
          class="ai-gate-card"
          data-testid="ai-conflict-gate"
        >
          <div class="ai-gate-body">
            <p class="ai-gate-desc">{{ t('AI 推理期间地图发生了变化，是否继续执行写入？') }}</p>
            <div class="ai-gate-actions">
              <VlButton size="xs" variant="primary" @click="resolveConflict('continue')">
                {{ t('继续执行') }}
              </VlButton>
              <VlButton size="xs" variant="outline" @click="resolveConflict('abort')">
                {{ t('中止本轮') }}
              </VlButton>
            </div>
          </div>
        </VlAlert>
      </div>
    </VlScrollArea>

    <template #footer>
      <div v-if="showPreferences" class="ai-design-preferences">
        <VlTextarea
          :model-value="preferences"
          :rows="2"
          :disabled="running"
          :placeholder="t('站距、线宽、命名规则等')"
          @update:model-value="savePreferences"
        />
        <small>{{ t('按项目名保存在本机，随请求发送。清空即可删除。') }}</small>
      </div>
      <AiComposer
        v-model:draft="draft"
        v-model:include-viewport="includeViewport"
        :configured="configured"
        :model-name="config.model"
        :running="running"
        :can-send="canSend"
        :selection-count="selectionCount"
        :supports-vision="config.supportsVision"
        :pending-images="pendingImages"
        :upload-error="uploadError"
        @cite-selection="citeSelection"
        @pick-images="addImageFiles"
        @paste="onPaste"
        @remove-image="removePendingImage"
        @send="sendMessage()"
        @stop="stopRunning"
      >
        <template #preferences>
          <VlButton size="xs" variant="outline" :disabled="running" :aria-expanded="showPreferences" @click="showPreferences = !showPreferences">
            {{ t('项目偏好') }}{{ preferences ? ' •' : '' }}
          </VlButton>
        </template>
      </AiComposer>
    </template>

    <AiGuideDialog :open="guideOpen && visible" :config="config" :developer="store.developer.value"
      @close="closeGuide" @save="handleSaveConfig" />
    <AiSettingsDialog :developer="store.developer.value" v-model:open="settingsOpen" :config="config" @save="handleSaveConfig" />
  </VlPanel>
</template>

<style scoped>
.ai-design-preferences {
  padding: 6px 10px;
  color: var(--text-muted);
}
.ai-panel :deep(.ai-quick-btn),
.ai-panel :deep(.ai-quick-btn span) {
  white-space: normal;
  overflow-wrap: anywhere;
  height: auto;
  min-width: 0;
}
@media (pointer: coarse), (max-width: 600px) {
  .ai-panel :deep(.ai-composer button),
  .ai-panel :deep(.ai-gate-actions button),
  .ai-panel :deep(.ai-quick-btn) {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
