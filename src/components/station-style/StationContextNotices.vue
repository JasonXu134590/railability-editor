<script setup lang="ts">
import { VlAlert } from '@mizauka/valance-ui-vue'
import { computed } from 'vue'
import type { useStationAppearance } from '@/composables/useStationAppearance'
import { t } from '@/core/i18n'

const props = defineProps<{ appearance: ReturnType<typeof useStationAppearance> }>()
const { stationRows, selectedStations, clusterScope, markerCount, clusterCount, bothScopes, completeSelection,
  allSelectedAreStations, stationLabelLocked } = props.appearance
const conflict = computed(() => !clusterScope.value && stationRows.value.some(r => r.context?.markerSource === 'conflict'))
const partial = computed(() => allSelectedAreStations.value && stationRows.value.length < completeSelection.value.length)
const showScopeCounts = computed(() => allSelectedAreStations.value && selectedStations.value.length > 1 && bothScopes.value)
const visible = computed(() => stationLabelLocked.value || showScopeCounts.value || conflict.value || partial.value)
</script>

<template>
  <div v-if="visible" class="station-context-stack">
    <VlAlert v-if="stationLabelLocked" tone="info">{{ t('站名位置已由自适应样式锁定（仍可编辑站名，不可拖动）') }}</VlAlert>
    <VlAlert v-if="partial" tone="warning">{{ t('参数仅应用到适用的 {0} 站', stationRows.length) }}</VlAlert>
    <VlAlert v-if="conflict" tone="warning">{{ t('线路默认样式冲突，使用项目默认值') }}</VlAlert>
    <div v-if="showScopeCounts" class="station-meta-caption">
      <span>{{ t('站点符号 {0} 站 · 换乘组合 {1} 站', markerCount, clusterCount) }}</span>
    </div>
  </div>
</template>
