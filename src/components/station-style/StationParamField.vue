<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { computed } from 'vue'
import { VlAlert, VlBadge, VlIconButton, VlInput, VlPopover, VlSegmentedControl, VlSelect, VlSlider, VlSwitch } from '@mizauka/valance-ui-vue'
import type { JsonObject, StationControls } from '@railability/editor-sdk'
import type { useStationAppearance } from '@/composables/useStationAppearance'
import type { StationParamDef } from '@/core/stationStyleTypes'
import { updateColor } from '@/core/colorLibrary'
import { t } from '@/core/i18n'
import ColorLibrary from '../ColorLibrary.vue'

const props = defineProps<{ appearance: ReturnType<typeof useStationAppearance>; def: StationParamDef; control?: StationControls[string]; busy: boolean; developer?: boolean }>()
const { stationReadOnly, selectedStations, stats, editableKeys, resettable, mixedParamKeys,
  paramInputDrafts, paramErrors, variantModeOptions, pendingParamPatch,
  startStationDrag, overrideCounts, resetStationStyleParam, setStationStyleParam, paramStep,
  setStationNumberParam, setStationColorParam, colorParamHex } = props.appearance
const variant = computed(() => props.appearance.adaptiveVariants.value.find(v => v.id === props.control?.variant))
const disabled = computed(() => stationReadOnly.value || !editableKeys.value.includes(props.def.key))
const value = computed(() => {
  const k = props.def.key
  if (Object.hasOwn(pendingParamPatch.value, k)) return pendingParamPatch.value[k]
  return Object.hasOwn(stats.value, k) ? stats.value[k]?.value : undefined
})
const sliderBounds = computed(() => {
  if (props.def.type !== 'number') return { min: 0, max: 100, val: 0 }
  const rawMin = props.def.min != null ? Number(props.def.min) : undefined
  const rawMax = props.def.max != null ? Number(props.def.max) : undefined
  const min = rawMin !== undefined && Number.isFinite(rawMin)
    ? rawMin
    : (rawMax !== undefined && Number.isFinite(rawMax) ? Math.min(0, rawMax) : 0)
  const max = rawMax !== undefined && Number.isFinite(rawMax)
    ? Math.max(min, rawMax)
    : Math.max(100, min)
  const candidate = Number(value.value ?? props.def.default ?? min)
  const val = Number.isFinite(candidate) ? Math.max(min, Math.min(max, candidate)) : min
  return { min, max, val }
})
const labelText = computed(() => props.def.label || (props.developer ? props.def.key
  : t('参数 {0}', props.appearance.adaptiveParams.value.findIndex(d => d.key === props.def.key) + 1)))
const isOverridden = computed(() => overrideCounts.value.has(props.def.key))
const isBoolSingle = computed(() => props.def.type === 'bool' && !mixedParamKeys.value.has(props.def.key))
const choiceOptions = computed(() =>
  ((props.def.options as (string | JsonObject)[] | undefined) ?? []).map(o =>
    typeof o === 'string' ? { value: o, label: o } : { value: String(o.value), label: String(o.label || o.value) },
  ),
)
const tooltip = computed(() => {
  const parts: string[] = []
  if (props.def.description) parts.push(props.def.description)
  if (props.developer && props.def.type !== 'unsupported' && selectedStations.value.length === 1) {
    const defVal = props.control?.defaultValue ?? props.def.default
    const effVal = props.def.type === 'bool' ? value.value : props.control?.effective ?? value.value
    const unit = props.def.unit ? ` ${props.def.unit}` : ''
    parts.push(`${t('样式默认值')} ${defVal} · ${t('生效值')} ${effVal}${unit}${variant.value ? ` · ${variant.value.title || variant.value.id}` : ''}`)
  }
  return parts.join('\n') || undefined
})
</script>

<template>
  <div class="style-param-item" :class="{ 'is-overridden': isOverridden }" :title="tooltip">
    <!-- Compact Number Parameter: Label + Status + Inline Input on one row, full-width Slider below -->
    <div
      v-if="def.type === 'number'"
      class="style-slider-field"
      @pointerdown.capture="($event.target as Element).closest('.compact-slider') && startStationDrag($event)">
      <div class="style-param-head">
        <div class="style-param-title-group">
          <span class="style-field-label">{{ labelText }}</span>
          <VlBadge v-if="mixedParamKeys.has(def.key)" tone="warning" size="xs">{{ t('混合') }}</VlBadge>
          <VlBadge v-if="isOverridden && selectedStations.length > 1" tone="info" size="xs">
            {{ t('已覆盖 {0} 站', overrideCounts.get(def.key)!) }}
          </VlBadge>
        </div>
        <div class="style-param-head-right">
          <VlIconButton v-if="isOverridden" size="xs" icon="reset" surface="transparent"
            :disabled="busy || !resettable.includes(def.key)" :title="t('恢复继承')" :aria-label="t('恢复继承')"
            @click="resetStationStyleParam(def.key)" />
          <VlInput
            class="style-compact-number"
            :model-value="paramInputDrafts[def.key] ?? (mixedParamKeys.has(def.key) ? '' : String(value ?? def.default ?? 0))"
            :placeholder="t('混合')"
            :aria-label="labelText"
            inputmode="decimal"
            :error="paramErrors[def.key]"
            :disabled="disabled"
            @update:model-value="setStationNumberParam(def, $event)">
            <template v-if="def.unit" #suffix>
              <span class="style-input-unit">{{ def.unit }}</span>
            </template>
          </VlInput>
        </div>
      </div>
      <VlSlider class="compact-slider"
        :model-value="sliderBounds.val"
        :min="sliderBounds.min" :max="sliderBounds.max" :step="paramStep(def)"
        :show-value="false"
        :aria-label="labelText + ' · ' + t('滑杆')"
        :disabled="disabled"
        @update:model-value="setStationNumberParam(def, Number($event), true)" />
    </div>

    <!-- All other parameter types -->
    <template v-else>
      <div class="style-param-head">
        <div class="style-param-title-group">
          <VlSwitch
            v-if="isBoolSingle"
            :model-value="Boolean(value ?? def.default)"
            :label="labelText"
            :disabled="disabled"
            @update:model-value="setStationStyleParam(def.key, Boolean($event), true)" />
          <span v-else class="style-field-label">{{ labelText }}</span>
          <VlBadge v-if="mixedParamKeys.has(def.key)" tone="warning" size="xs">{{ t('混合') }}</VlBadge>
          <VlBadge v-if="isOverridden && selectedStations.length > 1" tone="info" size="xs">
            {{ t('已覆盖 {0} 站', overrideCounts.get(def.key)!) }}
          </VlBadge>
        </div>
        <div v-if="isOverridden" class="style-param-head-right">
          <VlIconButton size="xs" icon="reset" surface="transparent"
            :disabled="busy || !resettable.includes(def.key)" :title="t('恢复继承')" :aria-label="t('恢复继承')"
            @click="resetStationStyleParam(def.key)" />
        </div>
      </div>

      <div v-if="def.type === 'color'" class="style-color-inline">
        <label class="style-swatch-trigger" :style="{ '--swatch-bg': colorParamHex(def) }" :title="labelText + ' · ' + t('取色')">
          <input type="color" :disabled="disabled"
            :value="colorParamHex(def)"
            :aria-label="labelText + ' · ' + t('取色')"
            @input="setStationColorParam(def, ($event.target as HTMLInputElement).value, true)"
            @change="setStationColorParam(def, ($event.target as HTMLInputElement).value, true, true); updateColor(($event.target as HTMLInputElement).value)" />
        </label>
        <VlInput
          :placeholder="t('混合')"
          :model-value="paramInputDrafts[def.key] ?? (mixedParamKeys.has(def.key) ? '' : String(value ?? def.default ?? '#111111'))"
          :error="paramErrors[def.key]"
          :aria-label="labelText"
          :disabled="disabled"
          @update:model-value="setStationColorParam(def, String($event))" />
        <VlPopover placement="bottom-end" width="248px">
          <template #trigger="{ open }">
            <VlIconButton size="sm" icon="palette"
              :active="open" :aria-pressed="open"
              :disabled="disabled" :title="t('选择颜色')" :aria-label="labelText + ' · ' + t('选择颜色')" />
          </template>
          <template #default="{ close }">
            <ColorLibrary inline :value="colorParamHex(def)" :disabled="disabled"
              @pick="setStationColorParam(def, $event, true, true); updateColor($event); close()" />
          </template>
        </VlPopover>
      </div>

      <VlSegmentedControl v-segment-accessibility
        v-else-if="def.type === 'bool' && mixedParamKeys.has(def.key)"
        size="sm"
        full-width
        surface="activity"
        model-value=""
        :disabled="disabled"
        :aria-label="labelText"
        :options="variantModeOptions.slice(1)"
        @update:model-value="setStationStyleParam(def.key, $event === 'on', true)" />

      <VlSelect
        v-else-if="def.type === 'choice'"
        :placeholder="t('混合')"
        :model-value="mixedParamKeys.has(def.key) ? '' : String(value ?? def.default ?? '')"
        :aria-label="labelText"
        :disabled="disabled"
        :options="choiceOptions"
        @update:model-value="setStationStyleParam(def.key, String($event), true)" />

      <VlInput
        v-else-if="def.type === 'text'"
        :placeholder="t('混合')"
        :model-value="mixedParamKeys.has(def.key) ? '' : String(value ?? def.default ?? '')"
        :aria-label="labelText"
        :disabled="disabled"
        @update:model-value="setStationStyleParam(def.key, String($event))" />

      <VlAlert v-else-if="def.type === 'unsupported'" tone="warning">{{ labelText }} · {{ t('暂不支持此参数，已保留原值') }}</VlAlert>
    </template>

    <!-- Only show warnings or developer diagnostics below, never noisy default/effective chatter -->
    <div v-if="stats[def.key]?.lockedOverrides || (disabled && !stationReadOnly && def.type !== 'unsupported') || developer" class="style-param-meta">
      <small v-if="stats[def.key]?.lockedOverrides" class="is-warning">{{ t('锁定覆盖 {0} 项', stats[def.key].lockedOverrides) }}</small>
      <small v-if="disabled && !stationReadOnly && def.type !== 'unsupported'" class="is-warning">{{ t('部分条件不满足，无法统一修改') }}</small>
      <small v-if="developer">{{ t('参数键') }} · {{ def.key }}<template v-if="def.semanticId"> · {{ t('语义标识') }} · {{ def.semanticId }}</template></small>
      <small v-if="developer && def.visibleWhen != null">{{ t('显示条件') }} · {{ def.visibleWhen }}</small>
      <small v-if="developer && def.enabledWhen != null">{{ t('启用条件') }} · {{ def.enabledWhen }}</small>
      <small v-if="developer && def.type !== 'unsupported' && selectedStations.length === 1">
        {{ t('样式默认值') }} {{ control?.defaultValue ?? def.default }} · {{ t('生效值') }}
        {{ def.type === 'bool' ? value : control?.effective ?? value }}<template v-if="def.unit"> {{ def.unit }}</template>
      </small>
    </div>
  </div>
</template>
