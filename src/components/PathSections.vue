<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlAlert, VlButton, VlPagination, VlSelect } from '@mizauka/valance-ui-vue'
import type { MapPath, ObjectRef, PathOverride } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'
import { objectLabel } from '@/core/labels'

const { store, path, selected, readonly } = defineProps<{
  store: EditorStore; path: MapPath; selected?: PathOverride; readonly: boolean
}>()
const emit = defineEmits<{ select: [target: ObjectRef] }>()
const { map, info, busy } = store
const page = ref(1)
const endpointPage = ref(1)
const pageSize = 12
const endpointsPerPage = 50
const start = ref<number>()
const end = ref<number>()
const editing = ref(false)
const error = ref('')
let draftRevision: number | undefined
const sections = computed(() => !selected && info.value ? map.value?.inspect({
  op: 'pathSections', path: path.id, offset: (page.value - 1) * pageSize, limit: pageSize,
}) : undefined)
const pages = computed(() => Math.max(1, Math.ceil((sections.value?.total || 0) / pageSize)))
const endpointPages = computed(() => Math.max(1, Math.ceil(path.nodeIds.length / endpointsPerPage)))
watch(pages, count => { page.value = Math.min(page.value, count) })
watch(endpointPages, count => { endpointPage.value = Math.min(endpointPage.value, count) })

const endpointIndexes = computed(() => {
  const vertices = new Map(path.vertexIds?.map((id, index) => [id, index]))
  const nodes = new Map<number, number>()
  path.nodeIds.forEach((id, index) => { if (!nodes.has(id)) nodes.set(id, index) })
  return { nodes, vertices }
})
function endpointIndex(span: PathOverride, from: boolean) {
  const { nodes, vertices } = endpointIndexes.value
  const vertex = from ? span.startVertexId : span.endVertexId
  const node = from ? span.startNodeId : span.endNodeId
  return (vertex !== undefined ? vertices.get(vertex) : undefined) ?? nodes.get(node) ?? -1
}

function endpointLabel(index: number) {
  const id = path.nodeIds[index]
  if (id === undefined) return '—'
  const node = map.value?.get({ collection: 'nodes', id })
  return (index + 1) + ' · ' + (node ? objectLabel(node, 'nodes') : '#' + id)
}

const endpointOptions = computed(() => {
  if (!editing.value) return []
  const offset = (endpointPage.value - 1) * endpointsPerPage
  const indexes = new Set(path.nodeIds.slice(offset, offset + endpointsPerPage).map((_, index) => offset + index))
  if (start.value !== undefined && start.value >= 0) indexes.add(start.value)
  if (end.value !== undefined && end.value >= 0) indexes.add(end.value)
  return [...indexes].sort((a, b) => a - b).map(value => ({ value, label: endpointLabel(value) }))
})
const sectionRows = computed(() => (sections.value?.items ?? []).map(span => ({
  id: span.id,
  label: endpointLabel(endpointIndex(span, true)) + ' → ' + endpointLabel(endpointIndex(span, false)),
})))

function begin() {
  draftRevision = info.value?.revision
  if (selected) {
    const from = endpointIndex(selected, true)
    const to = endpointIndex(selected, false)
    start.value = from >= 0 ? from : undefined
    end.value = to >= 0 ? to : undefined
  } else {
    let last = path.nodeIds.length - 1
    while (last > 0 && path.nodeIds[last] === path.nodeIds[0]) last--
    start.value = last > 0 ? 0 : undefined
    end.value = last > 0 ? last : undefined
  }
  endpointPage.value = 1
  error.value = ''
  editing.value = true
}

async function save() {
  const from = start.value
  const to = end.value
  if (from === undefined || to === undefined || readonly || busy.value) return
  const generation = store.generation.value
  const result = await store.perform(async instance => {
    const current = instance.get({ collection: 'paths', id: path.id })
    if (!current || instance.getInfo().revision !== draftRevision) {
      throw new Error(t('地图已变化，请重新运行'))
    }
    const startNodeId = current.nodeIds[from]
    const endNodeId = current.nodeIds[to]
    if (from === to || startNodeId === undefined || endNodeId === undefined ||
      (from === current.nodeIds.length - 1 && to === 0 && startNodeId === endNodeId)) {
      throw new Error(t('请选择有效的起止节点'))
    }
    const previous = selected && instance.get({ collection: 'pathOverrides', id: selected.id })
    if (selected && !previous) throw new Error(t('对象已不存在'))
    const id = previous?.id ?? instance.getInfo().nextId
    await instance.edit([{ op: 'put', collection: 'pathOverrides', value: {
      ...previous, id, name: previous?.name ?? t('线路区间'), pathId: current.id, startNodeId, endNodeId,
      startVertexId: current.vertexIds?.[from], endVertexId: current.vertexIds?.[to],
    } }])
    return { collection: 'pathOverrides' as const, id }
  })
  if (generation !== store.generation.value) return
  if (result) {
    editing.value = false
    emit('select', result)
  } else error.value = store.error.value
}
</script>

<template>
  <div class="field-stack">
    <template v-if="!selected">
      <VlButton v-for="section in sectionRows" :key="section.id" size="sm"
        @click="emit('select', { collection: 'pathOverrides', id: section.id })">{{ section.label }}</VlButton>
      <VlPagination v-if="pages > 1" v-model:page="page" :total-pages="pages" :max-visible="3" />
    </template>
    <VlButton v-if="!editing" size="sm" :disabled="readonly || busy" @click="begin">
      {{ t(selected ? '调整区间起止点' : '新增区间') }}
    </VlButton>
    <template v-else>
      <VlSelect v-model="start" :options="endpointOptions" :label="t('区间起点')" :disabled="readonly || busy" searchable />
      <VlSelect v-model="end" :options="endpointOptions" :label="t('区间终点')" :disabled="readonly || busy" searchable />
      <VlPagination v-if="endpointPages > 1" v-model:page="endpointPage" :total-pages="endpointPages" :max-visible="3" />
      <div class="button-row">
        <VlButton size="sm" variant="primary" :disabled="readonly || busy || start === undefined || end === undefined || start === end"
          @click="save">{{ t('应用') }}</VlButton>
        <VlButton size="sm" :disabled="busy" @click="editing = false">{{ t('取消') }}</VlButton>
      </div>
      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    </template>
  </div>
</template>
