<script setup lang="ts">
import { computed, ref } from 'vue'
import { VlAlert, VlBadge, VlButton, VlCard, VlSelect } from '@mizauka/valance-ui-vue'
import type { MapNode, RailMap, StyleReference } from '@railability/editor-sdk'
import { stationSwitchPlan } from '@/core/stationEditPlan'
import type { stationSelection } from '@/core/stationStyleSdk'
import { t } from '@/core/i18n'

type SwitchPlan = ReturnType<typeof stationSwitchPlan>
type Policy = 'restore' | 'compatible' | 'defaults'
const props = defineProps<{ developer: boolean; instance: RailMap; rows: ReturnType<typeof stationSelection>
  choice: { value: StyleReference | -1; cluster: boolean; initial?: SwitchPlan }; busy: boolean; fallback: string | null; applyLabel?: string }>()
defineEmits<{ apply: [plan: SwitchPlan]; cancel: [] }>()
const policy = ref<Policy>('restore')
const trial = computed(() => {
  const { instance, rows, choice } = props
  const editable = rows.filter(row => !row.locked)
  const plan = policy.value === 'restore' && choice.initial && choice.initial.revision === instance.getInfo().revision
    ? choice.initial : stationSwitchPlan(instance, editable.map(row => row.ref.id),
      choice.value === -1 ? null : choice.value, choice.cluster, policy.value)
  const contexts = new Map(editable.map(row => [row.ref.id, row.context]))
  const examples = new Map<string, { name: string; image: string; count: number }>()
  // Keep rendering bounded. Reserve the first slot of each topology before filling
  // the remaining slots with distinct parameters, variants, colors and labels.
  const limit = 8
  const topologies = new Set<number>()
  const samples = new Set<string>()
  let changed = 0
  const primary: MapNode[] = []
  const extra: MapNode[] = []
  const labels: MapNode[] = []
  for (const command of plan.commands) {
    if (command.op !== 'put' || command.collection !== 'nodes') continue
    changed++
    const node = command.value
    const topology = contexts.get(node.id)?.topology
    const group = topology ? Number(topology.isInterchange) * 2 + Number(topology.isTerminal) : 4
    const first = !topologies.has(group)
    if (!first && extra.length >= limit) continue
    const scope = choice.cluster ? node.clusterAppearance : node
    const key = JSON.stringify([topology, node.stationLabelOverrides, scope && typeof scope === 'object' && !Array.isArray(scope)
      ? [scope.styleParams, scope.styleVariants, scope.styleState] : null])
    if (first) {
      topologies.add(group)
      primary.push(node)
    } else if (!samples.has(key)) extra.push(node)
    else if (labels.length < limit) labels.push(node)
    samples.add(key)
  }
  const selected = [...primary, ...extra, ...labels].slice(0, limit)
  let unavailable = false
  for (const node of selected) {
    const response = instance.inspect({ op: 'stationAppearance', node, cluster: choice.cluster })
    const svg = response.ok ? response.result.preview : response.error === 'missing' ? props.fallback : undefined
    if (!svg) { unavailable = true; continue }
    const existing = examples.get(svg)
    if (existing) { existing.count++; continue }
    examples.set(svg, { name: node.name || t('当前车站'), count: 1,
      image: 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/<svg (?![^>]*xmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg" ')) })
  }
  const totals = { restored: 0, migrated: 0, defaulted: 0, incompatible: 0, removedVariants: 0 }
  const unused = new Set<string>()
  const fields = Object.keys(totals) as (keyof typeof totals)[]
  for (const report of plan.reports ?? []) {
    for (const key of report.unusedKeys) unused.add(key)
    for (const key of fields) totals[key] += report[key]
  }
  return { plan, sampled: selected.length, unused: [...unused], unavailable, examples: [...examples.values()], totals, changed, locked: rows.length - editable.length, missing: plan.missing }
})
</script>

<template>
  <VlCard surface="activity" accent-side="left" accent-tone="primary" bordered padding="sm" class="station-trial-card">
    <div class="field-stack">
      <div class="style-section-head">
        <span class="style-section-title">{{ choice.cluster ? t('换乘组合') : t('站点符号') }}</span>
        <VlBadge tone="neutral" size="xs">{{ t('将修改 {0} 站 · 已锁定 {1} 站', trial.changed, trial.locked) }}</VlBadge>
      </div>

      <VlSelect :label="t('参数迁移')" :model-value="policy" :options="[
        { value: 'restore', label: t('优先恢复历史配置') }, { value: 'compatible', label: t('使用当前兼容参数') },
        { value: 'defaults', label: t('使用样式默认值') }]" @update:model-value="policy = $event as Policy" />

      <VlAlert v-if="trial.missing" tone="warning">{{ t('找不到目标样式，已保留原配置') }}</VlAlert>
      <VlAlert v-else-if="trial.unavailable" tone="warning">{{ t('无可用预览') }}</VlAlert>
      <p v-else-if="!trial.changed" class="style-helper-note">{{ t('当前配置未改变') }}</p>

      <p class="style-helper-note">
        {{ t('恢复 {0} 项 · 迁移 {1} 项 · 默认 {2} 项', trial.totals.restored, trial.totals.migrated, trial.totals.defaulted) }}
      </p>

      <VlAlert v-if="trial.unused.length || trial.totals.incompatible || trial.totals.removedVariants" tone="warning">
        {{ t('未沿用 {0} 项参数和 {1} 项变体', trial.totals.incompatible, trial.totals.removedVariants) }}
        <div v-if="developer && trial.unused.length">{{ trial.unused.join(', ') }}</div>
      </VlAlert>

      <small v-if="trial.sampled < trial.changed">{{ t('抽样预览 {0} / {1} 站', trial.sampled, trial.changed) }}</small>
      <div v-if="trial.examples.length" class="station-trial-grid">
        <div v-for="(example, i) in trial.examples" :key="i" class="station-trial-tile">
          <span class="station-trial-caption">{{ example.name }} · {{ t('共 {0} 站', example.count) }}</span>
          <div class="station-trial-canvas">
            <img class="station-trial" :alt="t('样式预览')" :src="example.image">
          </div>
        </div>
      </div>

      <div class="button-row">
        <VlButton size="xs" variant="primary" :disabled="busy || !trial.changed || trial.missing || !!trial.unavailable" @click="$emit('apply', trial.plan)">
          {{ applyLabel || t('应用') }}
        </VlButton>
        <VlButton size="xs" variant="ghost" @click="$emit('cancel')">{{ t('取消') }}</VlButton>
      </div>
    </div>
  </VlCard>
</template>
