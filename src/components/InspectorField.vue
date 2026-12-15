<script setup lang="ts">
import ColorLibrary from './ColorLibrary.vue'
import EditorTextarea from './EditorTextarea.vue'
import { updateColor } from '@/core/colorLibrary'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VlAlert, VlButton, VlInput, VlSelect, VlSlider, VlSwitch } from '@valance-ui/vue'
import type { EditorField, JsonValue } from '@railability/editor-sdk'
import { t } from '@/core/i18n'

const { field, disabled, resettable, forceCommit, multiline, commit, preview } = defineProps<{
  field: EditorField; disabled?: boolean; resettable?: boolean; forceCommit?: boolean; multiline?: boolean
  commit: (value: JsonValue) => Promise<string | undefined>; preview?: (value?: JsonValue) => void
}>()
const factor = computed(() => field.percent ? 100 : 1)
const display = () => field.kind === 'number' && field.value != null ? String(Number((Number(field.value) * factor.value).toFixed(8))) : String(field.value ?? '')
const draft = ref(display())
const error = ref('')
const min = computed(() => field.min === null ? undefined : field.min * factor.value)
const max = computed(() => field.max === null ? undefined : field.max * factor.value)
const labelOffsetField = computed(() => /^\/(?:(?:labelLayout|stationLabelOverrides)\/(?:main|secondary)\/offset|labelOffset)\/[01]$/.test(field.path))
const slider = computed(() => field.kind === 'number' && (
  labelOffsetField.value || (min.value !== undefined && max.value !== undefined && max.value - min.value <= 2000 && !field.path.startsWith('/position/'))
))
const sliderMin = computed(() => {
  if (!labelOffsetField.value) return min.value!
  const current = Number(draft.value)
  return Number.isFinite(current) && current < -200 ? Math.max(min.value ?? -10000, Math.floor(current)) : -200
})
const sliderMax = computed(() => {
  if (!labelOffsetField.value) return max.value!
  const current = Number(draft.value)
  return Number.isFinite(current) && current > 200 ? Math.min(max.value ?? 10000, Math.ceil(current)) : 200
})
const choice = computed(() => field.options.map(([value, label]) => ({ value, label })))
const pending = ref(false)
const previewText = computed(() => ['/name', '/secondaryName', '/text', '/secondaryText'].includes(field.path))
const color = computed(() => !multiline && field.kind === 'text' && (/color|fill|stroke|background/i.test(field.path) || /^#[0-9a-f]{3,8}$/i.test(String(field.value))))
const swatch = computed(() => {
  const raw = draft.value.trim()
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(raw)) return raw.slice(0, 7)
  if (/^#[0-9a-f]{3,4}$/i.test(raw)) return '#' + [...raw.slice(1, 4)].map(value => value + value).join('')
  return '#000000'
})
let frame = 0
let previewing = false
function clearPreview() {
  cancelAnimationFrame(frame)
  frame = 0
  if (previewing) { previewing = false; preview?.() }
}
function previewValue(value: JsonValue) {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    frame = 0
    previewing = true
    preview?.(value)
  })
}
function updateDraft(value: string) {
  draft.value = value
  if (preview && !disabled && !field.readonly) {
    if (previewText.value) {
      previewing = true
      preview(value)
    } else if (labelOffsetField.value && value.trim()) {
      const number = Number(value)
      if (Number.isFinite(number) && number >= (min.value ?? -Infinity) && number <= (max.value ?? Infinity)) {
        previewValue(number / factor.value)
      }
    }
  }
}
function resize(value: number) {
  draft.value = String(value)
  previewValue(value / factor.value)
}
function colorPicked(event: Event) {
  draft.value = (event.target as HTMLInputElement).value
  previewValue(draft.value)
}
onBeforeUnmount(clearPreview)
watch(() => field.value, () => { if (!error.value) draft.value = display() })

async function save(raw: JsonValue) {
  if (disabled || field.readonly || pending.value) return
  clearPreview()
  let value = raw
  if (color.value && typeof raw === 'string') {
    value = raw.trim()
    if (value && value !== field.value && !/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) {
      error.value = t('请输入有效的 Hex 颜色')
      return
    }
  }
  if (field.kind === 'number' && raw !== null) {
    const number = Number(raw)
    if (typeof raw !== 'string' || !raw.trim() || !Number.isFinite(number) || number < (min.value ?? -Infinity) || number > (max.value ?? Infinity)) {
      error.value = t('请输入有效数值')
      return
    }
    value = number / factor.value
  }
  if (!forceCommit && value === field.value) { error.value = ''; draft.value = display(); return }
  pending.value = true
  try {
    error.value = await commit(value) ?? ''
    if (!error.value) {
      draft.value = display()
      if (color.value) updateColor(value)
    }
  }
  finally { pending.value = false }
}

function saveOnShortcut(event: KeyboardEvent) {
  if (!multiline || event.isComposing || !(event.ctrlKey || event.metaKey)) return
  event.preventDefault()
  void save(draft.value)
}

function escape() {
  clearPreview()
  draft.value = display()
  error.value = ''
}
</script>

<template>
  <div class="inspector-field" :title="field.note || undefined">
    <VlSwitch v-if="field.kind === 'toggle'" :model-value="field.value === true" :label="field.title"
      :disabled="field.readonly || disabled || pending" @update:model-value="save" />
    <VlSelect v-else-if="field.kind === 'choice'" :model-value="String(field.value ?? '')" :options="choice"
      :label="field.title" :error="error" :disabled="field.readonly || disabled || pending" @update:model-value="save" />
    <template v-else>
      <EditorTextarea v-if="multiline || field.path === '/text' || field.path === '/secondaryText'" :model-value="draft" :label="field.title"
        :error="error" :disabled="field.readonly || disabled || pending" :rows="2"
        @update:model-value="updateDraft" @change="save(draft)" @keydown.enter="saveOnShortcut" @keydown.esc.stop="escape" />
      <div v-else class="inspector-field-row" :class="{ 'with-slider': slider }">
        <VlInput :model-value="draft" :label="field.title" :error="error" :placeholder="color ? '#RRGGBB' : undefined"
          :inputmode="field.kind === 'number' ? 'decimal' : undefined" :disabled="field.readonly || disabled || pending"
          @update:model-value="updateDraft" @change="save(draft)" @keydown.enter="event => { if (!event.isComposing) { event.preventDefault(); void save(draft) } }" @keydown.esc.stop="escape" />
        <label v-if="color" class="style-swatch-trigger inspector-color-swatch" :style="{ '--swatch-bg': swatch }" :title="field.title + ' · ' + t('取色')">
          <input type="color" :value="swatch" :disabled="field.readonly || disabled || pending"
            :aria-label="field.title + ' · ' + t('取色')" @input="colorPicked" @change="save(draft)" @pointercancel="clearPreview">
        </label>
        <VlSlider v-else-if="slider" class="compact-slider" :label="field.title + ' · ' + t('滑杆')" :show-value="false"
          :min="sliderMin" :max="sliderMax" :model-value="Number.isFinite(Number(draft)) ? Number(draft) : sliderMin"
          :step="(sliderMax - sliderMin) <= 5 ? 0.01 : 1" :disabled="field.readonly || disabled || pending"
          @update:model-value="resize" @change="save(draft)" @pointercancel="clearPreview" />
      </div>
      <ColorLibrary v-if="color" :value="draft" :disabled="field.readonly || disabled || pending" @pick="save" />
    </template>
    <VlButton v-if="field.stationTypography === 'override'" size="xs" variant="ghost" icon="reset"
      :aria-label="field.title + ' · ' + t('恢复继承')" :disabled="field.readonly || disabled || pending" @click="save(null)">{{ t('恢复继承') }}</VlButton>
    <VlButton v-else-if="resettable" size="xs" :disabled="field.readonly || disabled || pending" @click="save(null)">{{ t('跟随默认') }}</VlButton>
    <VlAlert v-if="error && field.kind === 'toggle'" tone="danger" role="alert">{{ error }}</VlAlert>
  </div>
</template>
