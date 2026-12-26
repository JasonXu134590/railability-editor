<script setup lang="ts">
import { computed } from 'vue'
import { VlAccordion, VlBadge, VlButton, VlCard, VlIcon } from '@mizauka/valance-ui-vue'
import type { EditorStore } from '@/core/editorStore'
import type { TaskReport } from '@/ai/types'
import { t } from '@/core/i18n'
import AiPlanList from './AiPlanList.vue'

const props = defineProps<{
  developer: boolean
  store: EditorStore
  report: TaskReport
  stale: boolean
  canContinue: boolean
}>()

const emit = defineEmits<{
  continueOptimize: []
}>()

const outcomeLabel: Record<TaskReport['outcome'], string> = {
  verified: '已通过所列检查',
  partial: '部分完成',
  failed: '检查未通过',
  cancelled: '已停止',
  unverified: '尚未验证',
}

const changeLabel: Record<'added' | 'modified' | 'deleted', string> = {
  added: '新增',
  modified: '修改',
  deleted: '删除',
}

const outcomeTone = computed<'neutral' | 'primary' | 'success' | 'warning' | 'danger'>(() => {
  const outcome = props.report.outcome
  if (outcome === 'verified') return 'success'
  if (outcome === 'partial') return 'warning'
  if (outcome === 'failed') return 'danger'
  return 'neutral'
})

const accentTone = computed<'primary' | 'secondary' | 'danger' | 'success' | 'neutral'>(() => {
  const outcome = props.report.outcome
  if (outcome === 'verified') return 'success'
  if (outcome === 'failed') return 'danger'
  if (outcome === 'partial') return 'primary'
  return 'neutral'
})

const repairCount = computed(() => props.report.repairs + (props.report.retries ?? 0))

const totalChanges = computed(() => Object.values(props.report.totals).reduce((sum, count) => sum + count, 0))

const changeSummary = computed(() => {
  const { addedMapObjects: added, totals } = props.report
  const parts: string[] = []
  if (added?.lines) parts.push(t('{0} 条线路', added.lines))
  if (added?.stations) parts.push(t('{0} 个车站', added.stations))
  const other = totals.added - (added?.lines ?? 0) - (added?.stations ?? 0)
  if (other > 0) parts.push(t('{0} 个对象', other))
  const changes = parts.length ? [t('新增') + ' ' + parts.join(' · ')] : []
  if (totals.modified) changes.push(t('修改') + ' ' + t('{0} 个对象', totals.modified))
  if (totals.deleted) changes.push(t('删除') + ' ' + t('{0} 个对象', totals.deleted))
  return changes.join(' · ')
})

const passedCategoryCount = computed(() => (props.report.categories ?? []).filter((item) => item.passed).length)

function changeTone(kind: 'added' | 'modified' | 'deleted'): 'success' | 'primary' | 'danger' {
  if (kind === 'added') return 'success'
  if (kind === 'modified') return 'primary'
  return 'danger'
}
</script>

<template>
  <VlCard
    surface="base"
    bordered
    accent-side="left"
    :accent-tone="accentTone"
    padding="sm"
    class="ai-report-card"
    data-testid="ai-report"
  >
    <template #header>
      <div class="ai-report-head">
        <VlBadge :tone="outcomeTone" size="xs" dot>
          {{ t(outcomeLabel[report.outcome]) }}
        </VlBadge>
        <span v-if="developer" class="ai-report-meta">{{ report.checks }} {{ t('项检查') }}</span>
      </div>
    </template>
    <template v-if="developer && repairCount > 0" #extra>
      <VlBadge tone="neutral" size="xs"> {{ t('自动修复尝试') }} × {{ repairCount }} </VlBadge>
    </template>

    <div class="ai-report-body">
      <div v-if="!developer && changeSummary">{{ changeSummary }}</div>
      <div v-if="developer && report.rolledBack" class="ai-report-note">
        {{ t('已撤销未改善结果的修复') }} × {{ report.rolledBack }}
      </div>
      <div v-if="developer && report.quality" class="ai-report-note">
        <template v-if="report.quality.aestheticScore !== undefined">
          {{ t('制图评分') }} {{ report.quality.aestheticScore }}/100 ({{ report.quality.aestheticGrade }}) ·
        </template>
        {{ t('检查线路') }} {{ report.quality.paths }} · {{ t('站名冲突') }} {{ report.quality.labels }} ·
        <template v-if="report.quality.bends !== undefined">
          {{ t('转弯次数') }} {{ report.quality.bends }} ·
        </template>
        <template v-if="report.quality.stationCollisions">
          {{ t('线路穿过无关车站') }} {{ report.quality.stationCollisions }} ·
        </template>
        <template v-if="report.quality.overlaps">
          {{ t('轨道重叠') }} {{ report.quality.overlaps }} ·
        </template>
        <template v-if="report.quality.crossings">
          {{ t('非换乘交叉') }} {{ report.quality.crossings }} ·
        </template>
        {{ t('线路折返') }} {{ report.quality.reversals }} · {{ t('间距与比例提醒') }} {{ report.quality.spacing }}
      </div>
      <div v-if="report.quality?.unbalanced" class="ai-report-note">{{ t('线网偏向一侧，可调整长支线和留白') }}</div>
      <div v-if="report.quality?.missingKeys" class="ai-report-note">
        {{ t('未找到对应线路标识') }} · {{ report.quality.missingKeys }}
      </div>
      <div v-if="report.quality?.reviewTitle" class="ai-report-note">{{ t('请核对图题中的线路编号') }}</div>
      <div v-if="report.issues.length" class="ai-issue-list">
        <div v-for="(issue, idx) in report.issues" :key="idx" class="ai-issue-row">
          <VlIcon name="alert-circle" :size="14" class="ai-tone-warning" />
          <span class="ai-issue-text">{{ t(issue.reason) }}</span>
          <VlButton
            v-if="issue.target && !stale"
            size="xs"
            variant="outline"
            icon="rail-locate"
            @click="store.locate({ collection: issue.target.collection, id: issue.target.id })"
          >
            {{ t('定位') }}<template v-if="developer"> #{{ issue.target.id }}</template>
          </VlButton>
        </div>
      </div>

      <VlAccordion
        v-if="developer && report.plan.length"
        :title="t('任务计划')"
        :count="report.plan.length"
        icon="list"
        bordered
        surface="surface"
        class="ai-report-accordion"
      >
        <AiPlanList :steps="report.plan" :completed="report.plan.length" />
      </VlAccordion>

      <VlAccordion
        v-if="developer && report.categories?.length"
        :title="t('检查范围')"
        :count="`${passedCategoryCount}/${report.categories.length}`"
        icon="check-circle"
        bordered
        surface="surface"
        class="ai-report-accordion"
      >
        <div class="ai-check-list">
          <div
            v-for="check in report.categories"
            :key="check.reason"
            class="ai-check-row"
            :class="{ 'is-warn': !check.passed }"
          >
            <VlIcon
              :name="check.passed ? 'check-circle' : 'warning'"
              :size="13"
              :class="check.passed ? 'ai-tone-success' : 'ai-tone-warning'"
            />
            <span class="ai-check-name">{{ t(check.reason) }}</span>
            <VlBadge :tone="check.passed ? 'success' : 'warning'" size="xs">
              {{ t(check.passed ? '未发现' : '已发现') }}
            </VlBadge>
          </div>
        </div>
      </VlAccordion>

      <VlAccordion
        v-if="developer && report.changes.length"
        :title="t('变更明细')"
        :count="totalChanges"
        icon="layers"
        bordered
        surface="surface"
        class="ai-report-accordion"
      >
        <template #header-right>
          <div class="ai-change-summary">
            <VlBadge v-for="(count, kind) in report.totals" :key="kind" :tone="changeTone(kind)" size="xs">
              {{ t(changeLabel[kind]) }} {{ count }}
            </VlBadge>
          </div>
        </template>
        <div v-if="totalChanges > report.changes.length" class="ai-report-note">
          {{ t('仅显示前 100 项') }}
        </div>
        <div class="ai-change-list">
          <div v-for="change in report.changes" :key="`${change.collection}-${change.id}`" class="ai-change-row">
            <VlBadge :tone="changeTone(change.kind)" size="xs">{{ t(changeLabel[change.kind]) }}</VlBadge>
            <span class="ai-change-target">{{ change.name || change.collection }} #{{ change.id }}</span>
            <VlButton
              v-if="change.kind !== 'deleted' && !stale"
              size="xs"
              variant="outline"
              @click="store.locate({ collection: change.collection, id: change.id })"
            >
              {{ t('定位') }}
            </VlButton>
          </div>
        </div>
      </VlAccordion>
    </div>

    <template v-if="canContinue" #footer>
      <div class="ai-report-actions">
        <VlButton size="xs" variant="outline" icon="sparkles" @click="emit('continueOptimize')">
          {{ t('继续优化') }}
        </VlButton>
      </div>
    </template>
  </VlCard>
</template>
