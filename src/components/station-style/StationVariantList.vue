<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { VlBadge, VlDivider, VlSegmentedControl } from '@mizauka/valance-ui-vue'
import { computed } from 'vue'
import type { useStationAppearance } from '@/composables/useStationAppearance'
import { t } from '@/core/i18n'

const props = defineProps<{ appearance: ReturnType<typeof useStationAppearance>; busy: boolean; developer: boolean }>()
const { variantLabel, adaptiveVariants, mixedVariantIds, variantModeOptions, variantOverrideMode, stationReadOnly, setStationStyleVariant } = props.appearance
// Batch editing only offers settings every selected station agrees on.
const editable = computed(() => adaptiveVariants.value.filter(v => !mixedVariantIds.value.has(v.id)))
const differing = computed(() => adaptiveVariants.value.length - editable.value.length)
</script>

<template>
  <template v-if="adaptiveVariants.length">
    <VlDivider />
    <div class="style-param-group">
      <div v-for="v in editable" :key="v.id" class="style-variant-item">
        <div class="style-param-title-group"><span class="style-field-label">{{ variantLabel(v.id) }}</span></div>
        <div v-if="developer" class="style-param-meta">
          <small>{{ v.id }} · {{ t('优先级') }} {{ v.priority ?? 0 }}</small>
        </div>
        <VlSegmentedControl v-segment-accessibility size="sm" full-width surface="activity" :model-value="variantOverrideMode(v.id)"
          :aria-label="(variantLabel(v.id)) + ' · ' + t('变体状态')" :options="variantModeOptions"
          :disabled="busy || stationReadOnly"
          @update:model-value="setStationStyleVariant(v.id, $event as 'auto' | 'on' | 'off')" />
      </div>
      <VlBadge v-if="differing" tone="warning" size="xs">{{ t('{0} 项变体在所选车站间不一致，已隐藏', differing) }}</VlBadge>
    </div>
  </template>
</template>
