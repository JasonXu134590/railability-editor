<script setup lang="ts">
import { computed, ref } from 'vue'
import { VlBadge, VlButton, VlCard, VlIconButton } from '@valance-ui/vue'
import type { JsonObject } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { layerSummary, renderLayerThumbSvg } from './styleThumb'

const props = defineProps<{
  layers: JsonObject[]
  activeIndex: number
  hiddenIndices: ReadonlySet<number>
  pathKind: boolean
  defaultColor: string
  busy: boolean
  canRemove: boolean
}>()

const emit = defineEmits<{
  'update:activeIndex': [index: number]
  toggleHidden: [index: number]
  add: []
  addNumber: []
  addSvg: []
  duplicate: []
  remove: []
  reorder: [from: number, to: number]
}>()

const dragIndex = ref<number>()
const dragOverIndex = ref<number>()
const layerMeta = computed(() => props.layers.map((item, index) => ({
  thumb: renderLayerThumbSvg(item, props.pathKind, props.defaultColor, 'l' + index),
  summary: layerSummary(item, props.pathKind),
})))

function dropOn(to: number) {
  if (dragIndex.value !== undefined) emit('reorder', dragIndex.value, to)
  dragIndex.value = undefined
  dragOverIndex.value = undefined
}
</script>

<template>
  <VlCard class="style-section-card" padding="sm" bordered>
    <div class="style-section-head">
      <div class="style-section-title">
        <span>{{ t('样式图层') }}</span>
        <VlBadge tone="neutral" size="xs">{{ layers.length }}</VlBadge>
      </div>
      <div class="style-layer-order-actions">
        <VlIconButton size="xs" icon="arrow-up" :disabled="activeIndex === 0 || !layers.length"
          :aria-label="t('上移')" :title="t('上移')" @click="emit('reorder', activeIndex, activeIndex - 1)" />
        <VlIconButton size="xs" icon="arrow-down" :disabled="activeIndex + 1 >= layers.length"
          :aria-label="t('下移')" :title="t('下移')" @click="emit('reorder', activeIndex, activeIndex + 1)" />
        <VlIconButton size="xs" icon="copy" :disabled="!layers[activeIndex]"
          :aria-label="t('复制图层')" :title="t('复制图层')" @click="emit('duplicate')" />
        <VlIconButton size="xs" icon="trash" tone="danger" :disabled="!layers[activeIndex] || !canRemove"
          :aria-label="t('删除图层')" :title="t('删除图层')" @click="emit('remove')" />
      </div>
    </div>

    <ul v-if="layers.length" class="style-layer-list" :aria-label="t('样式图层')">
      <li v-for="(_, index) in layers" :key="index" class="style-layer-row"
        :class="{
          'is-active': activeIndex === index,
          'is-hidden': hiddenIndices.has(index),
          'is-drop-target': dragOverIndex === index && dragIndex !== index,
        }"
        draggable="true"
        @dragstart="dragIndex = index"
        @dragend="dragIndex = undefined; dragOverIndex = undefined"
        @dragover.prevent="dragOverIndex = index"
        @dragleave="dragOverIndex === index && (dragOverIndex = undefined)"
        @drop.prevent="dropOn(index)">
        <VlButton size="sm" shape="rect" variant="ghost" class="style-layer-select"
          :active="activeIndex === index" :aria-pressed="activeIndex === index"
          :aria-label="t('图层') + ' ' + (index + 1)"
          @click="emit('update:activeIndex', index)">
          <span class="style-layer-thumb" v-html="layerMeta[index]?.thumb"></span>
          <span class="style-layer-info">
            <span class="style-layer-title">
              <span>{{ t('图层') }} {{ index + 1 }}</span>
              <VlBadge v-if="index === 0 && layers.length > 1" tone="primary" size="xs">{{ t('顶层') }}</VlBadge>
            </span>
            <span class="style-layer-meta">{{ layerMeta[index]?.summary }}</span>
          </span>
        </VlButton>
        <VlIconButton size="xs" surface="transparent"
          :icon="hiddenIndices.has(index) ? 'eye-off' : 'eye'"
          :aria-label="t(hiddenIndices.has(index) ? '在预览中显示此图层' : '在预览中隐藏此图层')"
          :title="t(hiddenIndices.has(index) ? '在预览中显示此图层' : '在预览中隐藏此图层')"
          @click.stop="emit('toggleHidden', index)" />
      </li>
    </ul>

    <div class="button-row style-layer-add-row">
      <VlButton size="xs" variant="secondary" icon="plus" @click="emit('add')">{{ t('添加图层') }}</VlButton>
      <VlButton v-if="!pathKind" size="xs" icon="hash" @click="emit('addNumber')">{{ t('编号') }}</VlButton>
      <VlButton v-if="!pathKind" size="xs" icon="upload" :disabled="busy" @click="emit('addSvg')">{{ t('添加 SVG 图层') }}</VlButton>
    </div>
  </VlCard>
</template>
