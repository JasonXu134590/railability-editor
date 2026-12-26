<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { computed } from 'vue'
import { VlIconButton, VlInput, VlPopover, VlSegmentedControl, VlSelect } from '@mizauka/valance-ui-vue'
import ColorLibrary from '@/components/ColorLibrary.vue'
import { updateColor } from '@/core/colorLibrary'
import { t } from '@/core/i18n'

export interface ColorModeOption {
  value: string
  label: string
}

const props = withDefaults(defineProps<{
  label: string
  mode?: string
  color: string
  fallback?: string
  modeOptions?: ColorModeOption[]
  showColorWhen?: string
  disabled?: boolean
}>(), {
  mode: 'custom',
  fallback: '#252525',
  modeOptions: () => [],
  showColorWhen: 'custom',
})

const emit = defineEmits<{
  'update:mode': [mode: string]
  'update:color': [color: string, typing?: boolean]
}>()

const hasModes = computed(() => props.modeOptions.length > 0)
const useSegmented = computed(() => props.modeOptions.length > 0 && props.modeOptions.length <= 3)
const showPicker = computed(() => !hasModes.value || props.mode === props.showColorWhen)
const hexColor = computed(() => /^#[0-9a-fA-F]{6}$/.test(props.color) ? props.color : props.fallback)

function onPick(hex: string, close?: () => void) {
  emit('update:color', hex, false)
  updateColor(hex)
  close?.()
}
</script>

<template>
  <div class="style-color-field">
    <template v-if="hasModes">
      <div v-if="useSegmented" class="style-field-group">
        <span class="style-field-label">{{ label }}</span>
        <VlSegmentedControl v-segment-accessibility
          :model-value="mode"
          size="sm"
          full-width
          surface="activity"
          :aria-label="label + ' · ' + t('颜色来源')"
          :options="modeOptions"
          @update:model-value="emit('update:mode', String($event))" />
      </div>
      <div v-else class="style-color-field-row">
        <span class="style-field-label">{{ label }}</span>
        <VlSelect
          class="style-color-mode-select"
          :model-value="mode"
          :aria-label="label + ' · ' + t('颜色来源')"
          :options="modeOptions"
          @update:model-value="emit('update:mode', String($event))" />
      </div>
    </template>
    <span v-else class="style-field-label">{{ label }}</span>

    <div v-if="showPicker" class="style-color-inline">
      <label class="style-swatch-trigger" :style="{ '--swatch-bg': hexColor }" :title="label + ' · ' + t('取色')">
        <input
          type="color"
          :value="hexColor"
          :aria-label="label + ' · ' + t('取色')"
          :disabled="disabled"
          @input="emit('update:color', ($event.target as HTMLInputElement).value, true)"
          @change="updateColor(($event.target as HTMLInputElement).value)" />
      </label>
      <VlInput
        :model-value="color"
        :aria-label="label"
        :placeholder="fallback"
        :disabled="disabled"
        @update:model-value="emit('update:color', String($event), true)"
        @change="updateColor(color || fallback)" />
      <VlPopover placement="bottom-end" width="248px">
        <template #trigger="{ open }">
          <VlIconButton
            size="sm"
            icon="palette"
            :active="open"
            :aria-pressed="open"
            :disabled="disabled"
            :title="t('选择颜色')"
            :aria-label="label + ' · ' + t('选择颜色')" />
        </template>
        <template #default="{ close }">
          <ColorLibrary inline :value="color || fallback" :disabled="disabled" @pick="onPick($event, close)" />
        </template>
      </VlPopover>
    </div>
  </div>
</template>
