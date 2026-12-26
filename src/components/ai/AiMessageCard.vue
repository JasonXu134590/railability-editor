<script setup lang="ts">
import AiErrorNotice from './AiErrorNotice.vue'
import { actionLabel } from './actionLabel'
import ChangePreview from './ChangePreview.vue'
import { computed } from 'vue'
import {
  VlAccordion,
  VlAlert,
  VlBadge,
  VlButton,
  VlCard,
  VlIcon,
  VlProgress,
} from '@mizauka/valance-ui-vue'
import type { EditorStore } from '@/core/editorStore'
import { exportMarkdownPdf } from '@/ai/exportPdf'
import { renderAiMarkdown } from '@/ai/markdown'
import type { AiMessage, AiToolCallRecord } from '@/ai/types'
import { t } from '@/core/i18n'
import AiPlanList from './AiPlanList.vue'
import AiTurnReport from './AiTurnReport.vue'

const props = defineProps<{
  canChoose: boolean
  store: EditorStore
  message: AiMessage
  isLatest: boolean
  running: boolean
  developer: boolean
  livePlan?: { steps: string[]; completed: number }
  revertStale: boolean
  canRevert: boolean
  canRetry: boolean
}>()

const emit = defineEmits<{
  retry: []
  configure: []
  choose: [lines: unknown]
  revert: []
  continueOptimize: []
}>()

function candidateScores(value: unknown) {
  return (value as { candidateScores?: unknown } | undefined)?.candidateScores
}

function actionStatus(status: AiToolCallRecord['status']) {
  switch (status) {
    case 'running': return t('执行中…')
    case 'pending-confirm': return t('待确认')
    case 'success': return t('已完成')
    case 'error': return t('失败')
    case 'rejected': return t('未执行')
  }
}

function toolBadgeTone(status: string): 'neutral' | 'primary' | 'success' | 'warning' | 'danger' {
  if (status === 'success') return 'success'
  if (status === 'error') return 'danger'
  if (status === 'pending-confirm' || status === 'rejected') return 'warning'
  return 'primary'
}

const planSteps = computed(() => props.livePlan?.steps ?? [])
const planCompleted = computed(() => Math.min(props.livePlan?.completed ?? 0, planSteps.value.length))

const toolCalls = computed(() => props.message.toolCalls ?? [])
const succeededToolCount = computed(() => toolCalls.value.filter((call) => call.status === 'success').length)

const showReport = computed(() => {
  const turn = props.message.turn
  if (!turn?.report || turn.reverted) return false
  return Boolean(turn.undoSteps || turn.report.issues.length || turn.report.plan.length)
})

const canContinueOptimize = computed(
  () =>
    showReport.value &&
    props.message.turn?.report?.outcome === 'partial' &&
    !props.running &&
    !props.revertStale &&
    props.isLatest,
)

const canExportPdf = computed(
  () => props.message.role === 'assistant' && !props.message.streaming && Boolean(props.message.content.trim()),
)

const showFooter = computed(
  () =>
    props.message.role === 'assistant' &&
    !props.message.streaming &&
    (canExportPdf.value ||
      (props.message.turn?.undoSteps ?? 0) > 0 ||
      (props.developer && Boolean(props.message.turn?.usage))),
)

const renderedMarkdown = computed(() =>
  props.message.role === 'assistant' && props.message.content ? renderAiMarkdown(props.message.content) : '',
)

const thinkingLabel = computed(() => {
  const status = props.message.statusText ?? ''
  const current = toolCalls.value.at(-1)
  if (current?.status === 'pending-confirm') return t('等待你的确认')
  if (status === 'checking') return t('正在检查绘制结果…')
  if (status === 'executing') {
    if (props.developer) return t('正在执行工具…')
    return current?.status === 'running' ? t('正在{0}…', actionLabel(current)) : t('正在处理地图…')
  }
  if (status.startsWith('tool_args:')) {
    if (!props.developer) return t('正在规划下一步…')
    const name = status.slice('tool_args:'.length)
    return t('正在生成工具参数') + (name ? ' (' + name + ')' : '') + '…'
  }
  return props.developer && status === 'reasoning' ? t('正在深度推理…') : t('正在思考…')
})
</script>

<template>
  <VlCard
    :surface="message.role === 'user' ? 'elevated' : 'surface'"
    bordered
    :accent-side="message.role === 'user' ? 'left' : 'none'"
    :accent-tone="message.role === 'user' ? 'primary' : 'neutral'"
    padding="sm"
    class="ai-message-card"
    :class="`is-${message.role}`"
    :data-testid="`ai-msg-${message.role}`"
  >
    <div class="ai-message-stack">
      <div v-if="message.attachments?.length" class="ai-msg-attachments">
        <img v-for="att in message.attachments" :key="att.id" :src="att.dataUrl" :alt="att.name" class="ai-msg-thumb" />
      </div>

      <VlCard
        v-if="message.streaming && planSteps.length"
        surface="base"
        bordered
        padding="none"
        class="ai-live-plan-card"
      >
        <div class="ai-plan-header">
          <span class="ai-card-title">
            <VlIcon name="list" :size="13" />
            <span>{{ t('任务计划') }}</span>
          </span>
          <VlBadge tone="neutral" size="xs"> {{ planCompleted }} / {{ planSteps.length }} </VlBadge>
        </div>
        <AiPlanList :steps="planSteps" :completed="planCompleted" />
      </VlCard>

      <template
        v-for="proposal of toolCalls.filter((c) => c.name === 'preview_network' && c.status === 'success')"
        :key="proposal.id"
      >
        <strong>{{ proposal.summary }}</strong>
        <ChangePreview :store="store" :call="proposal" />
        <VlButton
          size="sm"
          variant="outline"
          :disabled="!canChoose"
          @click="emit('choose', proposal.arguments.lines)"
          >{{ t('将方案填入输入框') }}</VlButton
        >
      </template>
      <VlAccordion
        v-if="toolCalls.length"
        :title="developer ? t('已执行工具') : t('操作记录')"
        :count="`${succeededToolCount}/${toolCalls.length}`"
        icon="terminal"
        bordered
        surface="elevated"
        class="ai-tool-group"
      >
        <ul v-if="!developer" class="ai-tool-list ai-action-list">
          <li v-for="call in toolCalls" :key="call.id">
            <span>{{ actionLabel(call) }}</span>
            <VlBadge :tone="toolBadgeTone(call.status)" size="xs" :dot="call.status === 'running'">
              {{ actionStatus(call.status) }}
            </VlBadge>
          </li>
        </ul>
        <div v-else class="ai-tool-list">
          <VlAccordion
            v-for="call in toolCalls"
            :key="call.id"
            bordered
            surface="transparent"
            :title="call.summary || (call.status === 'running' ? t('执行中…') : call.name)"
            class="ai-tool-accordion"
          >
            <template #header-right>
              <VlBadge :tone="toolBadgeTone(call.status)" size="xs" :dot="call.status === 'running'">
                {{ call.name }}
              </VlBadge>
            </template>
            <div class="ai-tool-detail">
              <pre v-if="candidateScores(call.result)" class="ai-tool-args">{{
                JSON.stringify(candidateScores(call.result))
              }}</pre>
              <pre class="ai-tool-args">{{ JSON.stringify(call.arguments, null, 2) }}</pre>
            </div>
          </VlAccordion>
        </div>
      </VlAccordion>

      <VlAlert
        v-if="developer && message.turn?.report && !message.turn.reverted && message.turn.report.issues.length && message.content"
        tone="warning"
      >
        {{ t('地图检查发现问题，请查看下方结果。') }}
      </VlAlert>

      <div v-if="renderedMarkdown" class="ai-msg-body ai-msg-markdown" v-html="renderedMarkdown" />
      <div v-else-if="message.content" class="ai-msg-body">{{ message.content }}</div>

      <VlCard
        v-if="message.streaming"
        surface="base"
        bordered
        accent-side="left"
        accent-tone="primary"
        padding="none"
        class="ai-thinking-card is-thinking"
        data-testid="ai-live-status"
      >
        <div class="ai-thinking-row">
          <VlProgress variant="morph" :ring-size="16" indeterminate />
          <Transition name="ai-status-fade" mode="out-in">
            <span :key="thinkingLabel" class="ai-thinking-text">{{ thinkingLabel }}</span>
          </Transition>
        </div>
      </VlCard>

      <AiErrorNotice
        v-if="message.error"
        :error="message.error"
        :developer="developer"
        :can-retry="canRetry"
        :can-configure="isLatest && !running && !['ABORTED', 'UNDO_FAILED'].includes(message.error.code)"
        data-testid="ai-error-alert"
        @retry="emit('retry')"
        @configure="emit('configure')"
      />

      <AiTurnReport
        :developer="developer"
        v-if="showReport && message.turn?.report"
        :store="store"
        :report="message.turn.report"
        :stale="revertStale"
        :can-continue="canContinueOptimize"
        @continue-optimize="emit('continueOptimize')"
      />
    </div>

    <template v-if="showFooter" #footer>
      <div class="ai-turn-footer">
        <VlBadge v-if="developer && message.turn?.usage" tone="neutral" size="xs">
          {{ message.turn.usage.totalTokens }} tok
        </VlBadge>
        <VlButton
          v-if="canExportPdf"
          size="xs"
          variant="outline"
          icon="download"
          data-testid="ai-export-pdf"
          @click="exportMarkdownPdf(message.content, store.name.value)"
        >
          {{ t('导出 PDF') }}
        </VlButton>
        <VlButton
          v-if="(message.turn?.undoSteps ?? 0) > 0"
          size="xs"
          variant="outline"
          icon="rail-undo"
          :disabled="!canRevert"
          :title="!message.turn?.reverted && revertStale ? t('画布已有后续修改，无法安全撤销此轮') : undefined"
          data-testid="ai-revert-turn"
          @click="emit('revert')"
        >
          {{ message.turn?.reverted ? t('已撤销本轮修改') : revertStale ? t('画布已变更') : t('撤销本轮修改') }}
        </VlButton>
      </div>
    </template>
  </VlCard>
</template>
