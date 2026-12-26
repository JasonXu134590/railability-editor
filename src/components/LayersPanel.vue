<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { VlAccordion, VlBadge, VlButton, VlEmptyState, VlIconButton, VlInput, VlPanel, VlSelect } from '@mizauka/valance-ui-vue'
import type { Entity, JsonObject, ObjectRef, RailMap } from '@railability/editor-sdk'
import { sameObject, type EditorStore } from '@/core/editorStore'
import { useConfirmation } from '@/core/confirmation'
import { t } from '@/core/i18n'

const { store, visible = true } = defineProps<{ store: EditorStore; visible?: boolean }>()
const emit = defineEmits<{ close: []; action: [action: string] }>()
const confirm = useConfirmation()
const { map, info, layer, layers, selection, busy, isolatedLayer: isolated } = store

const presetName = ref('')
const selectedPreset = ref<number>()
const addingLayer = ref(false)
const draftName = ref('')
const renamingLayer = ref<{ id: number; name: string }>()
const moveTargetLayer = ref<number>()
const dragLayer = ref<number>()
const dragOverLayer = ref<number>()

const movableSelectionCount = computed(() => selection.value.filter(item => item.collection !== 'mapLayers').length)
const presets = computed(() => (info.value?.metadata.displayPresets as JsonObject[] | undefined) ?? [])
const layerCounts = shallowRef(new Map<number, number>())

function countLayers(instance: RailMap, ids: number[]) {
  const raw = instance.inspect({ op: 'layerObjectCounts' })
  const counts = new Map<number, number>()
  for (const id of ids) counts.set(id, raw[String(id)] ?? 0)
  return counts
}

watch([map, () => info.value?.revision, layers, () => visible, store.generation],
  ([instance, revision, currentLayers, open, generation], previous, cleanup) => {
    if (instance !== previous[0] || generation !== previous[4]) layerCounts.value = new Map()
    if (!open || !instance || revision === undefined) return
    const ids = currentLayers.map(layer => layer.id)
    const counts = info.value?.counts
    const size = counts ? Object.values(counts).reduce((total, n) => total + n, 0) : 0
    if (size <= 2000 || !previous || previous[3] !== open || previous[4] !== generation) {
      layerCounts.value = countLayers(instance, ids)
      return
    }
    const timer = setTimeout(() => {
      if (info.value?.revision === revision && store.generation.value === generation) {
        layerCounts.value = countLayers(instance, ids)
      }
    }, 150)
    cleanup(() => clearTimeout(timer))
  }, { immediate: true })

watch(store.generation, () => {
  selectedPreset.value = undefined
  addingLayer.value = false
  draftName.value = ''
  renamingLayer.value = undefined
  moveTargetLayer.value = undefined
})
watch(layers, list => {
  if (isolated.value !== undefined && !list.some(item => item.id === isolated.value)) {
    isolated.value = undefined
    void map.value?.setOverrides([])
  }
  if (moveTargetLayer.value !== undefined && !list.some(item => item.id === moveTargetLayer.value)) {
    moveTargetLayer.value = undefined
  }
  if (renamingLayer.value && !list.some(item => item.id === renamingLayer.value!.id)) {
    renamingLayer.value = undefined
  }
})

watch(selectedPreset, id => {
  if (id === undefined) return
  const matched = presets.value.find(item => Number(item.id) === id)
  if (matched?.name) presetName.value = String(matched.name)
})

function selectLayerRow(id: number) {
  layer.value = id
  const hasCanvasObjects = selection.value.some(item => item.collection !== 'mapLayers')
  if (!hasCanvasObjects) {
    store.setTool('select')
    store.select([{ collection: 'mapLayers', id }])
  }
}

function directlyLocked(item: Entity) {
  return item.locked === true || (item.basemap === true && item.locked !== false)
}

async function toggleLock(target: ObjectRef, item: Entity) {
  await store.setLocked(target, !directlyLocked(item))
}

async function isolate(id: number) {
  if (store.drawingCount.value) return
  const result = await store.perform(async instance => {
    const next = isolated.value === id ? undefined : id
    await instance.setOverrides(next === undefined ? [] : layers.value.map(entry => ({
      target: { collection: 'mapLayers', id: entry.id },
      fields: { '/visible': entry.id === next },
    })))
    isolated.value = next
    store.isolatedPath.value = undefined
    return true
  })
  if (result && isolated.value === id) layer.value = id
}

function startAddingLayer() {
  addingLayer.value = true
  draftName.value = ''
}

async function addLayer() {
  const name = draftName.value.trim()
  if (!name || !addingLayer.value) return
  const item = await store.perform(instance => instance.addLayer(name))
  if (item) {
    if (!store.drawingCount.value) layer.value = item.id
    addingLayer.value = false
    draftName.value = ''
  }
}

async function order(source: number, index: number) {
  await store.perform(instance => instance.reorderLayer(source, Math.max(0, Math.min(layers.value.length - 1, index))))
  dragLayer.value = undefined
  dragOverLayer.value = undefined
}

async function merge(source: number) {
  const target = layer.value
  if (target === source || !await confirm({
    title: t('将此图层合并到当前图层？'),
    description: layers.value.find(item => item.id === source)?.name + ' → ' + store.activeLayerName.value,
    accept: t('合并'),
  })) return
  await store.perform(instance => instance.mergeLayers(source, target))
}

async function removeLayer(id: number) {
  const target: ObjectRef = { collection: 'mapLayers', id }
  if (!await confirm({ title: t('删除所选对象？'), description: map.value?.get(target)?.name, accept: t('删除'), danger: true })) return
  const result = await store.perform(instance => instance.remove(target))
  if (result && layer.value === id) layer.value = 0
  if (result && selection.value.some(item => sameObject(item, target))) {
    store.select(selection.value.filter(item => !sameObject(item, target)))
  }
}

async function saveLayerRename() {
  const draft = renamingLayer.value
  const next = draft?.name.trim()
  if (!draft || !next) return
  if (await store.perform(instance => instance.edit([
    { op: 'set', target: { collection: 'mapLayers', id: draft.id }, field: '/name', value: next },
  ]))) {
    renamingLayer.value = undefined
  }
}

async function moveSelectionToLayer() {
  const targetId = moveTargetLayer.value ?? layer.value
  const targets = selection.value.filter(item => item.collection !== 'mapLayers')
  if (!targets.length) return
  await store.perform(instance => instance.moveToLayer(targets, targetId))
}

async function savePreset(replace = false) {
  const id = selectedPreset.value
  const existingName = id !== undefined ? String(presets.value.find(item => Number(item.id) === id)?.name ?? '') : ''
  const name = presetName.value.trim() || (replace ? existingName : '')
  if (!name || (replace && !await confirm({ title: t('替换所选显示方案？'), description: name, accept: t('替换') }))) return
  if (await store.editTool({ op: 'savePreset', name, replace: replace ? id : undefined })) {
    if (!replace) presetName.value = ''
  }
}

async function renamePreset() {
  const id = selectedPreset.value
  const name = presetName.value.trim()
  if (id === undefined || !name || !info.value) return
  const index = presets.value.findIndex(item => Number(item.id) === id)
  if (index < 0) return
  const nextPresets = presets.value.map((item, i) => i === index ? { ...item, name } : item)
  if (await store.perform(instance => instance.edit([
    { op: 'root', root: 'metadata', value: { ...info.value!.metadata, displayPresets: nextPresets } },
  ]))) {
    presetName.value = ''
  }
}

async function deletePreset() {
  const id = selectedPreset.value
  if (id === undefined || !await confirm({ title: t('删除显示方案？'), description: String(presets.value.find(item => item.id === id)?.name ?? ''), accept: t('删除'), danger: true })) return
  if (await store.editTool({ op: 'deletePreset', id })) selectedPreset.value = undefined
}
</script>

<template>
  <VlPanel hide-header class="editor-panel layers-panel" :aria-label="t('图层与方案')">
    <template #toolbar>
      <header class="panel-heading">
        <strong>{{ t('图层与方案') }}</strong>
        <VlIconButton icon="close" size="sm" surface="transparent" :title="t('关闭')" :aria-label="t('关闭')" @click="emit('close')" />
      </header>
    </template>
    <div class="panel-body-content field-stack">
      <VlAccordion class="panel-section" :title="t('地图图层')" :count="store.activeLayerName.value" bordered default-open>
        <div class="panel-section-body">
          <div class="button-row">
            <VlButton size="sm" @click="startAddingLayer">{{ t('新建图层') }}</VlButton>
            <VlButton size="sm" @click="emit('action', 'manage-basemap')">{{ t('底图管理') }}</VlButton>
            <VlButton size="sm" @click="store.editTool({ op: 'extractLayer', terrain: true })">{{ t('提取地形图层') }}</VlButton>
            <VlButton size="sm" @click="store.editTool({ op: 'extractLayer', terrain: false })">{{ t('提取文字图层') }}</VlButton>
          </div>
          <form v-if="addingLayer" class="inline-add-row" @submit.prevent="addLayer">
            <VlInput v-model="draftName" :aria-label="t('图层名称')" :placeholder="t('图层名称')" maxlength="60" autofocus />
            <div class="button-row">
              <VlButton size="sm" type="submit" :disabled="busy || !draftName.trim()">{{ t('添加') }}</VlButton>
              <VlButton size="sm" @click="addingLayer = false">{{ t('取消') }}</VlButton>
            </div>
          </form>
          <ul class="outline-list">
            <li v-for="(item, index) in layers" :key="item.id" class="layer-row"
              :class="{ 'active-layer': layer === item.id, 'drag-over-layer': dragOverLayer === item.id && dragLayer !== item.id }"
              :draggable="!item.locked" @dragstart="dragLayer = item.id; $event.dataTransfer?.setData('text/plain', String(item.id))"
              @dragend="dragLayer = undefined; dragOverLayer = undefined"
              @dragover.prevent="dragOverLayer = item.id" @dragleave="dragOverLayer === item.id && (dragOverLayer = undefined)"
              @drop.prevent="dragLayer !== undefined && order(dragLayer, index)">
              <div class="outline-row">
                <VlButton size="sm" shape="rect" class="outline-name" :active="layer === item.id" :title="item.name" :disabled="!!store.drawingCount.value"
                  @click="selectLayerRow(item.id)">
                  <span class="outline-label">{{ item.name }}</span>
                  <VlBadge v-if="layerCounts.has(item.id)" tone="neutral" size="xs">{{ layerCounts.get(item.id) }}</VlBadge>
                </VlButton>
                <VlIconButton size="sm" morph-on-hover :icon="item.visible === false ? 'eye-off' : 'eye'" :aria-label="t(item.visible === false ? '显示' : '隐藏')"
                  :title="t(item.visible === false ? '显示' : '隐藏')" :disabled="busy || item.locked"
                  @click="store.perform(instance => instance.patch({ collection: 'mapLayers', id: item.id }, { visible: item.visible === false }))" />
                <VlIconButton size="sm" morph-on-hover :icon="item.locked ? 'rail-lock' : 'rail-unlock'" :title="t(item.locked ? '解锁' : '锁定')"
                  :aria-label="t(item.locked ? '解锁' : '锁定')" :disabled="busy" @click="toggleLock({ collection: 'mapLayers', id: item.id }, item)" />
              </div>
              <div class="button-row">
                <VlButton size="xs" :variant="isolated === item.id ? 'secondary' : 'neutral'" :active="isolated === item.id" :disabled="!!store.drawingCount.value" @click="isolate(item.id)">{{ t(isolated === item.id ? '取消隔离' : '隔离') }}</VlButton>
                <VlButton size="xs" :disabled="busy || item.locked" @click="renamingLayer = { id: item.id, name: item.name }">{{ t('重命名') }}</VlButton>
                <VlIconButton size="xs" icon="arrow-up" :disabled="!index || busy || item.locked" @click="order(item.id, index - 1)" :title="t('上移')" :aria-label="t('上移')" />
                <VlIconButton size="xs" icon="arrow-down" :disabled="index + 1 === layers.length || busy || item.locked" @click="order(item.id, index + 1)" :title="t('下移')" :aria-label="t('下移')" />
                <VlButton size="xs" :disabled="layer === item.id || busy || item.locked || item.id === 0" @click="merge(item.id)">{{ t('合并') }}</VlButton>
                <VlButton size="xs" variant="danger" :disabled="busy || item.locked || item.id === 0" @click="removeLayer(item.id)">{{ t('删除') }}</VlButton>
              </div>
              <form v-if="renamingLayer?.id === item.id" class="inline-add-row" @submit.prevent="saveLayerRename">
                <VlInput v-model="renamingLayer.name" :aria-label="t('图层名称')" maxlength="60" autofocus />
                <div class="button-row">
                  <VlButton size="xs" type="submit" variant="primary" :disabled="busy || !renamingLayer.name.trim()">{{ t('保存') }}</VlButton>
                  <VlButton size="xs" @click="renamingLayer = undefined">{{ t('取消') }}</VlButton>
                </div>
              </form>
            </li>
          </ul>
          <div v-if="movableSelectionCount" class="group-add-row">
            <VlSelect v-if="layers.length > 1" :model-value="moveTargetLayer ?? layer" :aria-label="t('目标图层')"
              :options="layers.map(item => ({ value: item.id, label: item.name }))"
              @update:model-value="moveTargetLayer = Number($event)" />
            <VlButton variant="secondary" size="sm" :disabled="busy"
              @click="moveSelectionToLayer">{{ t(layers.length > 1 && moveTargetLayer !== undefined && moveTargetLayer !== layer ? '移入目标图层' : '移到当前图层') }}（{{ movableSelectionCount }}）</VlButton>
          </div>
        </div>
      </VlAccordion>
      <VlAccordion class="panel-section" :title="t('显示方案')" :count="presets.length || undefined" bordered>
        <div class="panel-section-body">
          <template v-if="presets.length">
            <VlSelect v-model="selectedPreset" :label="t('显示方案')" :options="presets.map(item => ({ value: Number(item.id), label: String(item.name) }))" />
            <div class="button-row">
              <VlButton size="sm" variant="secondary" :disabled="selectedPreset === undefined || busy" @click="store.editTool({ op: 'applyPreset', id: selectedPreset! })">{{ t('应用') }}</VlButton>
              <VlButton size="sm" variant="danger" :disabled="selectedPreset === undefined || busy" @click="deletePreset">{{ t('删除') }}</VlButton>
            </div>
          </template>
          <VlEmptyState v-else compact :title="t('暂无显示方案')" />
          <VlInput v-model="presetName" :label="t('方案名称')" />
          <div class="button-row">
            <VlButton size="sm" :disabled="!presetName.trim() || busy" @click="savePreset()">{{ t('保存当前显示方案') }}</VlButton>
            <VlButton size="sm" :disabled="selectedPreset === undefined || !presetName.trim() || busy" @click="renamePreset">{{ t('重命名') }}</VlButton>
            <VlButton size="sm" :disabled="selectedPreset === undefined || busy" @click="savePreset(true)">{{ t('替换') }}</VlButton>
          </div>
        </div>
      </VlAccordion>
    </div>
  </VlPanel>
</template>
