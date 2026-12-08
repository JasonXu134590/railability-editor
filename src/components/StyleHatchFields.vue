<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlButton, VlInput, VlSelect } from '@valance-ui/vue'
import ColorLibrary from './ColorLibrary.vue'
import { updateColor } from '@/core/colorLibrary'
import type { JsonObject, JsonValue } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { options } from '@/core/labels'
import { changeHatchMode, hatchFields, hatchMode, hatchNumber, type HatchMode } from '@/core/styleHatch'

const { hatch } = defineProps<{ hatch?: JsonObject }>()
const emit = defineEmits<{ change: [value: JsonObject | undefined, field?: string] }>()
const custom = ref(false)
let keepCustom = false
const mode = computed(() => custom.value && hatch ? 'custom' : hatchMode(hatch))
const angles = computed(() => Array.isArray(hatch?.angles) ? hatch.angles : [])
const modes = [['none', '无'], ['stripe', '单向斜纹'], ['crosshatch', '交叉网纹'],
  ['grid', '正交网格'], ['custom', '自定义图案']] as const

watch(() => hatch, value => {
  if (keepCustom) { keepCustom = false; return }
  if (!value || custom.value) custom.value = false
})

function changeMode(value: HatchMode) {
  const next = changeHatchMode(hatch, value)
  custom.value = value === 'custom'
  keepCustom = value === 'custom' && next !== hatch
  emit('change', next)
}

function update(field: string, value: JsonValue, group = field) {
  if (!hatch) return
  keepCustom = custom.value
  emit('change', { ...hatch, [field]: value }, group)
}

function setAngle(index: number, value: string) {
  update('angles', angles.value.map((angle, i) => i === index ? value : angle), 'angle/' + index)
}

function removeAngle(index: number) {
  if (!hatch) return
  keepCustom = custom.value
  emit('change', { ...hatch, angles: angles.value.filter((_, i) => i !== index) })
}

function addAngle() {
  if (!hatch) return
  keepCustom = custom.value
  emit('change', { ...hatch, angles: [...angles.value, 0] })
}
</script>

<template>
  <div class="field-stack">
    <VlSelect :model-value="mode" :label="t('图案')" :options="options(modes)"
      @update:model-value="changeMode($event as HatchMode)" />
    <template v-if="hatch">
      <div class="style-layer-fields">
        <VlInput v-for="[key, label, min, max] in hatchFields" :key="key" :label="t(label)"
          :model-value="String(hatch[key] ?? '')" inputmode="decimal"
          :error="hatchNumber(hatch[key], min, max) === undefined ? t('请输入有效数值') : undefined"
          @update:model-value="update(key, $event)" />
      </div>
      <div class="style-color-row">
        <VlInput :model-value="String(hatch.color ?? '#333333')" :label="t('图案颜色')" placeholder="#333333"
          @update:model-value="update('color', $event)" @change="updateColor(String(hatch.color || '#333333'))" />
        <input type="color" :value="/^#[0-9a-fA-F]{6}$/.test(String(hatch.color || '')) ? String(hatch.color) : '#333333'" :aria-label="t('图案颜色')"
          @input="update('color', ($event.target as HTMLInputElement).value)" @change="updateColor(($event.target as HTMLInputElement).value)">
      </div>
      <ColorLibrary :value="String(hatch.color || '#333333')" @pick="update('color', $event); updateColor($event)" />
      <div v-for="(angle, index) in angles" :key="index" class="group-add-row">
        <VlInput :label="t('图案角度') + ' ' + (index + 1)" :model-value="String(angle)" inputmode="decimal"
          :error="hatchNumber(angle, -180, 180) === undefined ? t('请输入有效数值') : undefined"
          @update:model-value="setAngle(index, $event)" />
        <VlButton size="sm" :disabled="angles.length <= 1" :aria-label="t('删除角度') + ' ' + (index + 1)"
          @click="removeAngle(index)">{{ t('删除') }}</VlButton>
      </div>
      <VlButton size="sm" :disabled="angles.length >= 8"
        @click="addAngle">{{ t('添加角度') }}</VlButton>
    </template>
  </div>
</template>
