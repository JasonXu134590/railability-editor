<script setup lang="ts">
import { computed, ref } from 'vue'
import { VlBadge, VlButton, VlEmptyState, VlIconButton, VlPanel } from '@mizauka/valance-ui-vue'
import type { JsonObject } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { layerSummary, layerTitle, renderLayerThumbSvg } from './styleThumb'

const props = defineProps<{
  layers: JsonObject[]
  activeIndex: number
  hiddenIndices: ReadonlySet<number>
  defaultColor: string
  canRemove: boolean
}>()

const emit = defineEmits<{
  'update:activeIndex': [index: number]
  toggleHidden: [index: number]
  add: []
  duplicate: []
  remove: []
  reorder: [from: number, to: number]
}>()

const dragIndex = ref<number>()
const dragOverIndex = ref<number>()

const layerMeta = computed(() =>
  props.layers.map((item, index) => ({
    thumb: renderLayerThumbSvg(item, props.defaultColor, 'l' + index),
    title: layerTitle(index),
    summary: layerSummary(item),
  })),
)

function dropOn(to: number) {
  if (dragIndex.value !== undefined) emit('reorder', dragIndex.value, to)
  dragIndex.value = undefined
  dragOverIndex.value = undefined
}
</script>

<template>
  <VlPanel class="style-layer-panel" :title="t('样式图层')" :badge="String(layers.length)" badge-tone="neutral" scrollable :padded="false">
    <template #header-right>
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
    </template>

    <div class="style-layer-list-wrap">
      <VlEmptyState v-if="!layers.length" compact :title="t('暂无图层')" />
      <ul v-else class="style-layer-list" :aria-label="t('样式图层')">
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
                <span class="outline-label">{{ layerMeta[index]?.title }}</span>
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
    </div>

    <template #footer>
      <div class="style-layer-footer-stack">
        <slot name="footer-extra" />
        <VlButton size="sm" variant="outline" icon="plus" block @click="emit('add')">{{ t('添加图层') }}</VlButton>
      </div>
    </template>
  </VlPanel>
</template>
