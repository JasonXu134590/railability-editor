<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlButton, VlInput, VlSlider } from '@mizauka/valance-ui-vue'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const id = computed(() => store.primary.value?.collection === 'annotations' ? store.primary.value.id : undefined)
const data = computed(() => {
  if (!store.info.value || id.value === undefined || !store.map.value || !store.editing.value) return
  const target = { collection: 'annotations' as const, id: id.value }
  const item = store.map.value.get(target)
  if (item?.basemap !== true || !item.image?.width || !item.image.height || store.isLocked(target)) return
  const dimensions = store.map.value.inspect({ op: 'basemapSize', id: target.id })
  if (!dimensions) return
  return { target, dimensions, percent: item.image.width / dimensions[0] * 100 }
})
const value = ref('')
watch(data, details => { value.value = details ? String(Number(details.percent.toFixed(2))) : '' }, { immediate: true })

async function setScale(input: number) {
  const entry = data.value
  if (!entry) return
  if (!Number.isFinite(input) || input <= 0 || input > 2000) {
    value.value = String(Number(entry.percent.toFixed(2)))
    return
  }
  const [width, height] = entry.dimensions
  const bounded = (value: number) => Math.max(.1, Math.min(100000, value))
  await store.perform(instance => instance.edit([
    { op: 'set', target: entry.target, field: '/image/width', value: bounded(width * input / 100) },
    { op: 'set', target: entry.target, field: '/image/height', value: bounded(height * input / 100) },
  ]))
}

async function fit() {
  const entry = data.value
  const canvas = store.map.value?.getRoot('canvas')
  if (!entry || !canvas) return
  const [width, height] = entry.dimensions
  const factor = Math.min(Number(canvas.width ?? 1600) / width, Number(canvas.height ?? 1000) / height)
  await setScale(Math.min(2000, 100 * factor))
}
</script>

<template>
  <div v-if="data" class="canvas-controls basemap-scale">
    <VlInput v-model="value" :aria-label="t('底图比例 %')" :title="t('底图比例 %')" inputmode="decimal"
      @change="setScale(Number(value))" @keydown.enter.prevent="setScale(Number(value))">
      <template #suffix>%</template>
    </VlInput>
    <VlSlider class="compact-slider" :min="1" :max="Math.max(400, data.percent)" :label="t('底图比例 %')" :show-value="false"
      :model-value="Number(value) || 1" @update:model-value="value = String($event)" @change="setScale(Number(value))" />
    <VlButton size="sm" @click="setScale(100)">1:1</VlButton>
    <VlButton size="sm" variant="secondary" @click="fit">{{ t('适配画布') }}</VlButton>
  </div>
</template>
