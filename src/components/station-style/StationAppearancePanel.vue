<script setup lang="ts">
import { VlAccordion, VlAlert, VlBadge, VlButton } from '@mizauka/valance-ui-vue'
import { computed, ref, watch, shallowRef, onBeforeUnmount } from 'vue'
import type { EditorStore } from '@/core/editorStore'
import type { useStationAppearance } from '@/composables/useStationAppearance'
import { t } from '@/core/i18n'
import StationContextNotices from './StationContextNotices.vue'
import StationParamGroups from './StationParamGroups.vue'
import StationVariantList from './StationVariantList.vue'

const props = defineProps<{ store: EditorStore; appearance: ReturnType<typeof useStationAppearance> }>()
const { map, busy } = props.store
const { stationRows, selectedStations, editableStations, clusterScope, primaryIndex,
    sameStationStyle, stationAdaptiveStyle, adaptiveVariants,
    activeNodeVariantBadges, adaptiveParams, overrideCounts, resettable, impact,
    localStyleParams, resetStationStyleParam, stationSelectionKey } = props.appearance
// Resolve one instance per animation frame for both the controls and scenarios.
const frameParams = shallowRef(localStyleParams.value)
let frame = 0
watch(stationSelectionKey, () => { cancelAnimationFrame(frame); frameParams.value = localStyleParams.value })
watch(localStyleParams, params => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => { frameParams.value = params })
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
const current = computed(() => {
  const row = stationRows.value[primaryIndex.value]
  if (!row || !map.value || selectedStations.value.length !== 1 || !stationAdaptiveStyle.value) return
  return map.value.inspect({ op: 'stationAppearance', node: row.node, cluster: clusterScope.value, params: frameParams.value })
})
const { advanced } = props.appearance
const isInterchangeTarget = computed(() => props.store.primary.value?.collection === 'interchanges')
const open = ref(false)
watch(stationSelectionKey, () => { open.value = false })
const sectionTitle = computed(() =>
  !sameStationStyle.value
    ? t('公共参数')
    : selectedStations.value.length > 1
      ? t('车站样式参数（批量 {0} 站）', selectedStations.value.length)
      : t('车站样式参数'),
)
</script>

<template>
  <StationContextNotices v-if="!isInterchangeTarget" :appearance="appearance" />

  <VlAccordion
    v-if="!isInterchangeTarget && !clusterScope && stationAdaptiveStyle && (stationAdaptiveStyle.label || adaptiveVariants.length || adaptiveParams.length || overrideCounts.size)"
    v-model="open"
    class="panel-section"
    :title="sectionTitle"
    bordered>
    <div v-if="open" class="panel-section-body field-stack">
      <div v-if="overrideCounts.size" class="style-head-controls">
        <VlButton size="xs" variant="ghost" icon="reset"
          :disabled="busy || !resettable.length" @click="resetStationStyleParam()">
          {{ sameStationStyle ? t('重置可编辑参数') : t('重置公共参数') }}
        </VlButton>
      </div>

      <div v-if="activeNodeVariantBadges.length" class="style-chip-row">
        <VlBadge v-for="badge in activeNodeVariantBadges" :key="badge.id" tone="info" size="xs">{{ badge.label }}</VlBadge>
      </div>

      <div v-if="impact.legacy || impact.hidden" class="style-meta-notes">
        <small v-if="impact.legacy">{{ t('沿用旧版共享配置，首次修改后独立保存') }}</small>
        <small v-if="impact.hidden">{{ t('另有 {0} 项非公共或不可编辑参数覆盖', impact.hidden) }}</small>
      </div>

      <VlAlert v-if="editableStations.length !== selectedStations.length" tone="warning">
        {{ t('可编辑 {0} 站，已锁定 {1} 站', editableStations.length, selectedStations.length - editableStations.length) }}
      </VlAlert>

      <StationParamGroups :store="store" :appearance="appearance" :busy="busy"
        :controls="current?.ok ? current.result.controls : undefined" />
      <StationVariantList v-if="advanced" :developer="store.developer.value" :appearance="appearance" :busy="busy" />
    </div>
  </VlAccordion>
</template>
