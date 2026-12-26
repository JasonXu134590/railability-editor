<script setup lang="ts">
import BuiltinIconLibrary from './BuiltinIconLibrary.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { VlButton, VlEmptyState, VlIcon, VlIconButton, VlInput, VlPagination, VlPanel, VlSelect, VlSheet, type IconName } from '@mizauka/valance-ui-vue'
import type { Collection, EditorQueryResults, Entity, JsonObject, ObjectRef } from '@railability/editor-sdk'
import { objectKey, type EditorStore } from '@/core/editorStore'
import { objectLabel } from '@/core/labels'
import { useModalFocus } from '@/core/modalFocus'
import { useConfirmation } from '@/core/confirmation'
import { t } from '@/core/i18n'

const { store, visible, mobile, revealSelection } = defineProps<{
  store: EditorStore; visible: boolean; mobile?: boolean; revealSelection?: boolean
}>()
const emit = defineEmits<{ close: []; action: [action: string]; 'focus-map': [] }>()
const { map, info, layers, selection, busy } = store
const categories: { label: string; collection: Collection; kind?: string }[] = [
  { label: '线路', collection: 'paths', kind: 'rail' },
  { label: '车站', collection: 'nodes', kind: 'stations' },
  { label: '文字', collection: 'annotations', kind: 'text' },
  { label: '线路标识', collection: 'annotations', kind: 'badges' },
  { label: '图片', collection: 'annotations', kind: 'images' },
  { label: '地形', collection: 'paths', kind: 'terrain' },
  { label: '线段', collection: 'paths', kind: 'auxiliary' },
  { label: '节点', collection: 'nodes', kind: 'nodes' },
  { label: '分组', collection: 'groups' },
  { label: '线路样式', collection: 'pathStyles' },
  { label: '区间样式', collection: 'pathOverrides' },
  { label: '车站样式', collection: 'stationStyles' },
  { label: '换乘', collection: 'interchanges' },
  { label: '图标', collection: 'icons' },
]
const category = ref(0)
const primaryCategories = categories.slice(0, 3)
const collection = computed(() => categories[category.value].collection)
type OutlineRow = EditorQueryResults['outlineRows'][number]
const query = ref('')
const searchInput = ref<InstanceType<typeof VlInput>>()
const searchText = computed(() => query.value.trim())
const appliedSearch = ref('')
const filtering = computed(() => searchText.value !== appliedSearch.value)
const layerFilter = ref(-1)
const groupFilter = ref(-1)
const page = ref(0)
const multi = store.multiSelect
const addingGroup = ref(false)
const draftName = ref('')
const pageSize = 45
const nodePageSize = 25
const expandedLine = ref<number>()
const nodePage = ref(0)
const outline = ref<HTMLUListElement>()
const body = ref<HTMLElement>()
const canvasKind = computed(() => ['paths', 'nodes', 'annotations', 'interchanges'].includes(collection.value))
watch([searchText, () => visible, store.generation], ([text, open, generation], previous, cleanup) => {
  const counts = info.value?.counts
  const size = counts ? Object.values(counts).reduce((total, count) => total + count, 0) : 0
  if (!text || !open || size <= 5000 || previous[2] !== generation) {
    appliedSearch.value = text
    return
  }
  // A query scans and counts matches across every category. Coalesce typing
  // on large maps while keeping category, layer and group changes immediate.
  const timer = setTimeout(() => { appliedSearch.value = text }, 120)
  cleanup(() => clearTimeout(timer))
})
const filters = computed(() => ({
  text: appliedSearch.value,
  layer: layerFilter.value < 0 ? undefined : layerFilter.value,
  group: groupFilter.value < 0 ? undefined : groupFilter.value,
}))
const hasFilters = computed(() => !!searchText.value || (canvasKind.value && (layerFilter.value >= 0 || groupFilter.value >= 0)))

function clearFilters() {
  query.value = ''
  if (canvasKind.value) {
    layerFilter.value = -1
    groupFilter.value = -1
  }
  searchInput.value?.focus()
}

watch([searchText, category], () => {
  const viewport = body.value?.closest('.vl-csa-viewport')
  if (viewport) viewport.scrollTop = 0
})
const scope = computed(() => ({
  collection: collection.value,
  kind: categories[category.value].kind,
  ...(canvasKind.value ? filters.value : { text: appliedSearch.value }),
}))
const outlineRevision = ref<number | undefined>(info.value?.revision)
watch([() => info.value?.revision, () => visible, store.generation], ([revision, open, generation], previous, cleanup) => {
  if (!open) return
  const counts = info.value?.counts
  const size = counts ? Object.values(counts).reduce((total, n) => total + n, 0) : 0
  if (size <= 2000 || !previous || previous[1] !== open || previous[2] !== generation) {
    outlineRevision.value = revision
    return
  }
  const timer = setTimeout(() => { outlineRevision.value = revision }, 120)
  cleanup(() => clearTimeout(timer))
}, { immediate: true })
const counts = computed(() => {
  const revision = outlineRevision.value
  return visible && revision !== undefined && map.value
    ? map.value.inspect({ op: 'outlineCounts', ...filters.value }) : {}
})
const count = (entry: typeof categories[number]) => counts.value[entry.kind ? entry.collection + ':' + entry.kind : entry.collection] ?? 0
const results = computed(() => {
  void outlineRevision.value
  return map.value && count(categories[category.value]) > page.value * pageSize ? map.value.inspect({
    op: 'outlineRows', ...scope.value, limit: pageSize, offset: page.value * pageSize,
  }) : []
})
const mediaThumbTick = ref(0)
const rowItems = computed(() => {
  void mediaThumbTick.value
  const col = collection.value
  const kind = categories[category.value].kind
  const instance = map.value
  const canToggleLock = col !== 'icons'
  return results.value.map(item => {
    const ref: ObjectRef = { collection: col, id: item.id }
    const entity = (col === 'icons' || (col === 'annotations' && kind === 'images'))
      ? (instance?.get(ref) ?? item) : item
    const directLock = canToggleLock && directlyLocked(entity)
    const baseSub = itemSubtitle(item, entity)
    const lockNote = !canToggleLock ? '' : directLock ? t('已锁定') : item.effectivelyLocked ? t('随所属对象锁定') : ''
    const canToggleVisibility = ['paths', 'nodes', 'annotations', 'interchanges', 'groups'].includes(col)
    const hidden = canToggleVisibility && (item.visible !== undefined ? item.visible === false : entity.visible === false)
    const statusNote = [hidden ? t('已隐藏') : '', lockNote].filter(Boolean).join(' · ')
    const subtitle = [baseSub, statusNote].filter(Boolean).join(' · ')
    let iconPreview: string | null = null
    let mediaThumbSrc: string | null = null
    let showMediaFallback = false
    let label = objectLabel(entity, col)
    if (col === 'icons') {
      iconPreview = instance?.inspect({ op: 'iconPreview', id: item.id }) ?? null
    } else if (col === 'annotations' && kind === 'images') {
      if (typeof entity.iconId === 'number') {
        iconPreview = instance?.inspect({ op: 'iconPreview', id: entity.iconId }) ?? null
        if (!entity.name && !entity.text && !entity.secondaryName) {
          const iconEntity = instance?.get({ collection: 'icons', id: entity.iconId })
          if (iconEntity) label = objectLabel(iconEntity, 'icons')
        }
      } else if (entity.image) {
        mediaThumbSrc = instance?.editorMediaImage(item.id)?.src || null
        showMediaFallback = !mediaThumbSrc
      }
    }
    return {
      item,
      ref,
      key: objectKey(ref),
      label,
      subtitle,
      directLock,
      canToggleLock,
      hidden,
      canToggleVisibility,
      iconPreview,
      mediaThumbSrc,
      showMediaFallback,
    }
  })
})
let mediaThumbRetries = 0
watch([() => visible, results, outlineRevision], () => { mediaThumbRetries = 0 })
watch([() => visible, rowItems], ([open, rows], _, onCleanup) => {
  if (!open || mediaThumbRetries >= 10 || !rows.some(row => row.showMediaFallback)) return
  const timer = setTimeout(() => {
    mediaThumbRetries += 1
    mediaThumbTick.value += 1
  }, 150)
  onCleanup(() => clearTimeout(timer))
})
const lastClickedKey = ref<string>()
const rowMenuKey = ref<string>()
const rowMenu = computed(() => rowMenuKey.value ? rowItems.value.find(row => row.key === rowMenuKey.value) : undefined)
const rowSheetOpen = computed(() => !!rowMenu.value && !!revealSelection)
const rowSheet = ref<HTMLElement>()
useModalFocus(() => rowSheetOpen.value, rowSheet)
watch(() => revealSelection, reveal => { if (!reveal) rowMenuKey.value = undefined })
const footerAction = computed(() => {
  const entry = categories[category.value]
  if (entry.collection === 'paths') {
    const kind = entry.kind === 'terrain' ? 'terrain' : entry.kind === 'auxiliary' ? 'segment' : 'rail'
    const label = kind === 'terrain' ? '绘制地形' : kind === 'segment' ? '绘制线段' : '绘制线路'
    return { label, run: () => { store.lineKind.value = kind; emit('action', 'tool:line') } }
  }
  if (entry.collection === 'nodes' && entry.kind === 'stations') return { label: '添加车站', run: () => emit('action', 'tool:station') }
  if (entry.collection === 'nodes') return { label: '添加节点', run: () => emit('action', 'tool:node') }
  if (entry.collection === 'annotations' && entry.kind === 'text') return { label: '添加文字', run: () => emit('action', 'tool:text') }
  if (entry.collection === 'annotations' && entry.kind === 'images') return { label: '导入图片', run: () => emit('action', 'add-media') }
  if (entry.collection === 'interchanges') return { label: '添加换乘', run: () => emit('action', 'tool:connect') }
  if (entry.collection === 'groups') return { label: '新建分组', run: startAddingGroup }
  if (entry.collection === 'icons') return { label: '创建新图标', run: () => emit('action', 'add-svg-icon') }
  if (entry.collection === 'pathStyles' || entry.collection === 'stationStyles') return { label: '样式管理', run: () => { store.panel.value = 'styles' } }
})
const secondaryCategories = computed(() => categories.slice(primaryCategories.length).map((entry, index) => ({
  value: index + primaryCategories.length, label: t(entry.label), badge: String(count(entry)),
})))
const selectedKeys = store.selectionKeys
const groupPage = ref(1)
const groupSearch = ref('')
const groupCount = computed(() => info.value?.counts.groups ?? 0)
const groups = computed(() => visible && canvasKind.value && groupCount.value && outlineRevision.value !== undefined && map.value
  ? map.value.list('groups', { text: groupSearch.value, offset: (groupPage.value - 1) * 100, limit: 100 })
  : { items: [] as Entity[], total: 0 })
const groupPages = computed(() => Math.max(1, Math.ceil(groups.value.total / 100)))
const groupOptions = computed(() => {
  const items = groups.value.items
  const current = groupFilter.value > 0 && !items.some(item => item.id === groupFilter.value)
    ? map.value?.get({ collection: 'groups', id: groupFilter.value }) : null
  return [
    { value: -1, label: t('全部分组') }, { value: 0, label: t('未分组') },
    ...(current ? [current, ...items] : items).map(item => ({ value: item.id, label: objectLabel(item, 'groups') })),
  ]
})
watch(groupSearch, () => { groupPage.value = 1 }, { flush: 'sync' })
watch(groupPages, count => { if (visible) groupPage.value = Math.min(groupPage.value, count) })
watch(store.generation, () => {
  groupFilter.value = -1
  layerFilter.value = -1
  groupPage.value = 1
  groupSearch.value = ''
})
watch([layers, info], () => {
  if (layerFilter.value >= 0 && !layers.value.some(item => item.id === layerFilter.value)) {
    layerFilter.value = -1
  }
  if (groupFilter.value > 0 && !map.value?.get({ collection: 'groups', id: groupFilter.value })) {
    groupFilter.value = -1
  }
})
function searchKeys(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Enter') {
    event.preventDefault()
    jumpToFirstMatch()
  } else if (event.key === 'Escape' && query.value) {
    event.stopPropagation()
    query.value = ''
    searchInput.value?.focus()
  }
}
const total = computed(() => count(categories[category.value]))
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

function rowActions(row: typeof rowItems.value[number]): { id: string; label: string; icon: IconName; disabled: boolean }[] {
  const { item, canToggleVisibility, canToggleLock, directLock, hidden } = row
  return [
    ...(canToggleVisibility ? [{
      id: 'visibility', label: t(hidden ? '显示' : '隐藏'),
      icon: hidden ? 'eye-off' : 'eye', disabled: busy.value || item.effectivelyLocked,
    }] : []),
    ...(canToggleLock ? [{
      id: 'lock', label: t(directLock ? '解锁' : '锁定'), icon: item.effectivelyLocked ? 'rail-lock' : 'rail-unlock',
      disabled: busy.value || (item.effectivelyLocked && !directLock),
    }] : []),
  ]
}
function runRowAction(id: string) {
  const row = rowMenu.value
  if (!row) return
  rowMenuKey.value = undefined
  if (id === 'lock') void toggleLock(row.ref, row.item)
  else void toggleVisibility(row.ref)
}
const expandedNodeCount = computed(() => {
  if (collection.value !== 'paths' || expandedLine.value === undefined) return 0
  return results.value.find(item => item.id === expandedLine.value)?.nodeCount ?? 0
})
const lineNodePageCount = computed(() => Math.max(1, Math.ceil(expandedNodeCount.value / nodePageSize)))
const lineNodes = computed(() => expandedNodeCount.value && info.value && map.value && expandedLine.value !== undefined
  ? map.value.inspect({ op: 'lineNodes', id: expandedLine.value, offset: nodePage.value * nodePageSize, limit: nodePageSize }) : [])
watch([category, appliedSearch, layerFilter, groupFilter, store.generation], () => { page.value = 0 }, { flush: 'sync' })
watch([category, page, appliedSearch, layerFilter, groupFilter, store.generation], () => { lastClickedKey.value = undefined })
watch(totalPages, value => { if (visible) page.value = Math.min(page.value, value - 1) })
watch(lineNodePageCount, pages => { nodePage.value = Math.min(nodePage.value, pages - 1) })
watch(store.generation, () => { addingGroup.value = false; draftName.value = ''; expandedLine.value = undefined; nodePage.value = 0 })
watch(() => revealSelection, (reveal, _, onCleanup) => {
  if (!reveal || !selection.value.length) return
  const frame = requestAnimationFrame(() => {
    const row = outline.value?.querySelector('.outline-row:has(> .outline-name.is-active)')
    const viewport = row?.closest<HTMLElement>('.vl-csa-viewport')
    if (!row || !viewport) return
    const item = row.getBoundingClientRect()
    const view = viewport.getBoundingClientRect()
    if (item.bottom > view.bottom) viewport.scrollTop += Math.ceil(item.bottom - view.bottom)
    else if (item.top < view.top) viewport.scrollTop += Math.floor(item.top - view.top)
  })
  onCleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post' })

async function toggleLine(id: number, event: MouseEvent) {
  const row = (event.currentTarget as HTMLElement).closest('li')
  expandedLine.value = expandedLine.value === id ? undefined : id
  nodePage.value = 0
  if (expandedLine.value !== id) return
  await nextTick()
  const firstNodes = row?.querySelectorAll('.line-outline ol > li')
  if (firstNodes?.length) firstNodes[Math.min(2, firstNodes.length - 1)].scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function locate(target: ObjectRef) {
  store.locate(target)
  emit('focus-map')
}

function jumpToFirstMatch() {
  if (filtering.value) appliedSearch.value = searchText.value
  const first = rowItems.value[0]
  if (!first) return
  choose(first.ref, false)
  locate(first.ref)
}

function placeIcon(id: number | string) {
  store.placeLibraryIcon(id)
  if (store.placementIcon.value === id) emit('action', 'focus-placement')
}

function chooseRow(index: number, event: MouseEvent) {
  const entry = rowItems.value[index]
  if (!entry) return
  const anchor = event.shiftKey && lastClickedKey.value
    ? rowItems.value.findIndex(row => row.key === lastClickedKey.value) : -1
  if (anchor !== -1) {
    if (!store.drawingCount.value) store.setTool('select')
    const start = Math.min(anchor, index)
    const end = Math.max(anchor, index)
    const rangeTargets = rowItems.value.slice(start, end + 1).flatMap(row => store.selectionMembers(row.ref))
    const merged = new Map(selection.value.map(item => [objectKey(item), item]))
    for (const target of rangeTargets) merged.set(objectKey(target), target)
    store.select([...merged.values()])
    return
  }
  lastClickedKey.value = entry.key
  choose(entry.ref, event.ctrlKey || event.metaKey)
}

async function toggleVisibility(target: ObjectRef) {
  await store.perform(async instance => {
    const item = instance.get(target)
    if (item) await instance.patch(target, { visible: item.visible === false })
  })
}

function choose(target: ObjectRef, additive = false) {
  if (!store.drawingCount.value) store.setTool('select')
  const targets = store.selectionMembers(target)
  if (additive || multi.value) store.toggleSelection(targets)
  else store.select(targets)
}

function selectResults() {
  if (!total.value || filtering.value || store.drawingCount.value || !map.value) return
  store.setTool('select')
  const query = scope.value
  store.select(map.value.inspect({ op: 'outlineTargets', ...query }).map(id => ({ collection: query.collection, id })))
}

const stationUsage = computed(() => visible && collection.value === 'stationStyles' && outlineRevision.value !== undefined
  ? map.value?.inspect({ op: 'stationStyleUsage' }) : undefined)
function itemSubtitle(item: OutlineRow, entity: Entity = item): string {
  if (collection.value === 'stationStyles') {
    const count = stationUsage.value?.[item.id] ?? 0
    const settings = store.projectSettings.value
    const isDefault = settings?.defaultStationStyleId === item.id || settings?.defaultClusterStyleId === item.id
    return [isDefault ? t('项目默认') : '', count ? t('引用 {0}', count) : isDefault ? '' : t('未使用')].filter(Boolean).join(' · ')
  }
  if (collection.value === 'paths') {
    const kind = item.kind === 'terrain' ? '地形' : item.kind === 'road' ? '道路' : item.kind === 'segment' ? '普通线段' : '线路'
    const nodes = item.nodeCount
    return nodes ? `${t(kind)} · ${nodes} ${t('个节点')}` : t(kind)
  }
  if (collection.value === 'nodes') {
    return String(item.secondaryName || (item.station ? t('车站') : t('节点')))
  }
  if (collection.value === 'annotations') {
    const secondary = String(entity.secondaryText || '')
    if (categories[category.value].kind === 'images') {
      const kindTag = entity.basemap === true ? t('底图') : entity.iconId != null ? t('图标') : entity.image ? t('图片') : ''
      return [kindTag, secondary].filter(Boolean).join(' · ')
    }
    return secondary
  }
  if (collection.value === 'icons') {
    if (entity.builtin === true) return t('内置')
    const pkg = entity.stylePackage as JsonObject | undefined
    if (pkg && typeof pkg === 'object') {
      const label = typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.trim()
        : typeof pkg.packageName === 'string' && pkg.packageName.trim() ? pkg.packageName.trim() : ''
      if (label) return label
    }
    return t('自定义')
  }
  return ''
}

async function toggleLock(target: ObjectRef, item: Entity) {
  const locked = directlyLocked(item)
  await store.setLocked(target, !locked)
}

function directlyLocked(item: Entity) {
  return item.locked === true || (item.basemap === true && item.locked !== false)
}

function startAddingGroup() {
  addingGroup.value = true
  draftName.value = ''
}

const confirm = useConfirmation()

async function pruneUnusedStationStyles() {
  const instance = map.value
  if (!instance || busy.value) return
  const allItems: Entity[] = []
  let offset = 0
  for (;;) {
    const batch = instance.list('stationStyles', { limit: 200, offset })
    allItems.push(...batch.items)
    offset += batch.items.length
    if (!batch.items.length || offset >= batch.total) break
  }
  const settings = instance.getRoot('settings')
  const unused = allItems.filter(item =>
    !item.locked &&
    settings.defaultStationStyleId !== item.id &&
    settings.defaultClusterStyleId !== item.id &&
    instance.inspect({ op: 'styleReferences', station: true, id: item.id }).length === 0,
  )
  if (!unused.length) return
  const ok = await confirm({
    title: t('清理未使用的车站样式？'),
    description: t('将删除 {0} 个未被引用的车站样式（支持撤销）', unused.length),
    accept: t('清理'),
    danger: true,
  })
  if (!ok) return
  await store.perform(cur => cur.edit(unused.map(item => ({ op: 'remove' as const, target: { collection: 'stationStyles', id: item.id } }))))
  store.invalidateStyleCatalog()
}

async function addGroup() {
  const name = draftName.value.trim()
  if (!name || !addingGroup.value) return
  const item = await store.perform(instance => instance.create('groups', { name }))
  if (item) {
    addingGroup.value = false
    draftName.value = ''
  }
}
</script>

<template>
  <VlPanel hide-header class="editor-panel content-panel" :aria-label="t('内容')">
    <template #toolbar>
      <header class="panel-heading">
        <strong>{{ t('内容') }}</strong>
        <slot name="layout" />
        <VlIconButton icon="close" size="sm" surface="transparent" :title="t('关闭')" :aria-label="t('关闭')" @click="emit('close')" />
      </header>
      <div class="panel-controls content-categories">
        <VlInput ref="searchInput" v-model="query" :aria-label="t('搜索对象')" :placeholder="t('查找对象')" prefix-icon="search" clearable
          @keydown="searchKeys" />
        <VlSelect class="cat-secondary-picker" :model-value="category >= primaryCategories.length ? category : undefined"
          :options="secondaryCategories" :aria-label="t('更多类别')" :placeholder="t('更多')"
          @update:model-value="category = Number($event)" />
        <div class="cat-primary-grid" :aria-label="t('类别')" role="group">
          <VlButton v-for="(entry, index) in primaryCategories" :key="entry.label" variant="outline" class="cat-pill"
            :active="category === index" :title="t(entry.label)" :aria-pressed="category === index"
            @click="category = index"><span>{{ t(entry.label) }}</span><b>{{ count(entry) }}</b></VlButton>
        </div>
      </div>
    </template>
    <div ref="body" class="panel-body-content field-stack">
      <BuiltinIconLibrary v-if="collection === 'icons'" :store="store" @place="placeIcon" />
      <div v-if="canvasKind && (layers.length > 1 || groupCount)" class="outline-filters">
        <VlSelect v-if="layers.length > 1" v-model="layerFilter" :aria-label="t('按地图图层筛选')"
          :options="[{ value: -1, label: t('全部图层') }, ...layers.map(item => ({ value: item.id, label: item.name }))]" />
        <VlInput v-if="groupCount > 100 || groupSearch" v-model="groupSearch" :label="t('搜索分组')" clearable />
        <VlSelect v-if="groupCount" v-model="groupFilter" :aria-label="t('按分组筛选')" :options="groupOptions" />
        <VlPagination v-if="groupPages > 1" v-model:page="groupPage" :total-pages="groupPages" :max-visible="3" />
      </div>
      <div class="outline-result-toolbar">
        <div class="outline-header">
          <span>{{ collection === 'paths' && categories[category].kind === 'rail' ? t('线路与沿途车站') : t(categories[category].label) }}</span>
          <b role="status">{{ filtering ? t('正在搜索…') : total + ' ' + t('项') }}</b>
        </div>
        <div class="button-row">
          <VlButton v-if="hasFilters" size="xs" variant="ghost" @click="clearFilters">{{ t('清除筛选') }}</VlButton>
          <VlButton size="xs" :active="multi" :aria-pressed="multi" @click="multi = !multi">{{ t('多选') }}</VlButton>
          <VlButton v-if="total && canvasKind" size="xs" :disabled="busy || filtering"
            :title="t('选择全部匹配结果，包含未显示的结果')" @click="selectResults">{{ t('选择结果') }}</VlButton>
          <VlButton v-if="collection === 'stationStyles' && total" size="xs" variant="ghost" icon="trash" :disabled="busy"
            @click="pruneUnusedStationStyles">{{ t('清理未使用') }}</VlButton>
          <VlButton v-if="selection.length" size="xs" @click="store.select([])">{{ t('清除选择') }}</VlButton>
        </div>
      </div>
      <form v-if="addingGroup && collection === 'groups'" class="inline-add-row" @submit.prevent="addGroup">
        <VlInput v-model="draftName" :aria-label="t('分组名称')" :placeholder="t('分组名称')" maxlength="60" autofocus />
        <div class="button-row">
          <VlButton size="sm" type="submit" :disabled="busy || !draftName.trim()">{{ t('添加') }}</VlButton>
          <VlButton size="sm" @click="addingGroup = false">{{ t('取消') }}</VlButton>
        </div>
      </form>
        <ul v-if="rowItems.length" ref="outline" class="outline-list object-results" :inert="filtering" :aria-busy="filtering">
          <li v-for="(row, rowIndex) in rowItems" :key="row.key">
            <div class="outline-row" :class="{ 'is-hidden': row.hidden }">
              <VlButton v-if="collection === 'paths' && row.item.nodeCount" size="sm" class="outline-expand"
                :icon="expandedLine === row.item.id ? 'chevron-down' : 'chevron-right'" :aria-expanded="expandedLine === row.item.id"
                :aria-label="t('沿线车站与节点') + ' · ' + row.label" @click="toggleLine(row.item.id, $event)" />
              <VlButton shape="rect" size="sm" :active="selectedKeys.has(row.key)" :aria-pressed="selectedKeys.has(row.key)" :title="row.label"
                :aria-label="row.label" :aria-description="row.subtitle || undefined"
                class="outline-name" @click="chooseRow(rowIndex, $event)"
                @dblclick="locate(row.ref)">
                <span v-if="collection === 'paths'" class="line-color-bar" :style="{ backgroundColor: String(row.item.color || '#64748b') }"></span>
                <span v-else-if="row.iconPreview" class="outline-thumb" aria-hidden="true" v-html="row.iconPreview"></span>
                <span v-else-if="row.mediaThumbSrc" class="outline-thumb is-media" aria-hidden="true"><img :src="row.mediaThumbSrc" alt=""></span>
                <span v-else-if="row.showMediaFallback" class="outline-thumb is-fallback" aria-hidden="true"><VlIcon name="rail-media" :size="14" /></span>
                <span class="outline-name-body">
                  <span class="outline-label">{{ row.label }}</span>
                  <small v-if="row.subtitle" class="outline-meta">{{ row.subtitle }}</small>
                </span>
              </VlButton>
              <VlIconButton v-if="!mobile && row.canToggleVisibility" size="sm" morph-on-hover
                :icon="row.hidden ? 'eye-off' : 'eye'" :title="t(row.hidden ? '显示' : '隐藏')" :aria-label="t(row.hidden ? '显示' : '隐藏')"
                :active="row.hidden" :aria-pressed="row.hidden"
                :disabled="busy || row.item.effectivelyLocked" @click="toggleVisibility(row.ref)" />
              <VlIconButton v-if="collection === 'icons'" size="sm" icon="plus" :title="t('放置图标')" :aria-label="t('放置图标')"
                :disabled="busy || !!store.drawingCount.value" @click="placeIcon(row.item.id)" />
              <VlIconButton v-else size="sm" morph-on-hover icon="rail-locate" :title="t('定位')" :aria-label="t('定位')"
                @click="locate(row.ref)" />
              <VlIconButton v-if="mobile && rowActions(row).length" class="outline-more" icon="more-horizontal" size="sm" surface="transparent" :title="t('更多操作')"
                :aria-label="t('更多操作') + ' · ' + row.label" aria-haspopup="dialog" :aria-expanded="rowMenuKey === row.key"
                @click="rowMenuKey = row.key" />
              <VlIconButton v-else-if="!mobile && row.canToggleLock" size="sm" morph-on-hover :icon="row.item.effectivelyLocked ? 'rail-lock' : 'rail-unlock'"
                :title="t(row.directLock ? '解锁' : '锁定')" :aria-label="t(row.directLock ? '解锁' : '锁定')"
                :active="row.item.effectivelyLocked" :aria-pressed="row.item.effectivelyLocked"
                :disabled="busy || (row.item.effectivelyLocked && !row.directLock)"
                @click="toggleLock(row.ref, row.item)" />
            </div>
            <div v-if="collection === 'paths' && expandedLine === row.item.id && expandedNodeCount" class="line-outline">
              <ol class="outline-list" :aria-label="t('沿线车站与节点')" :start="nodePage * nodePageSize + 1">
                <li v-for="(node, index) in lineNodes" :key="index" class="outline-row">
                  <span class="line-node-index">{{ nodePage * nodePageSize + index + 1 }}</span>
                  <VlButton shape="rect" size="sm" class="line-node-name" :active="selectedKeys.has(objectKey({ collection: 'nodes', id: node.id }))" :title="objectLabel(node, 'nodes')"
                    :icon="node.station ? 'rail-station' : 'rail-node'" @click="choose({ collection: 'nodes', id: node.id }, $event.ctrlKey || $event.metaKey || $event.shiftKey)">
                    {{ objectLabel(node, 'nodes') }}
                  </VlButton>
                  <VlIconButton size="sm" icon="rail-locate" :title="t('定位')" :aria-label="t('定位') + ' · ' + objectLabel(node, 'nodes')"
                    @click="locate({ collection: 'nodes', id: node.id })" />
                </li>
              </ol>
              <VlPagination v-if="lineNodePageCount > 1" :page="nodePage + 1" :total-pages="lineNodePageCount"
                :max-visible="3" @update:page="nodePage = $event - 1" />
            </div>
          </li>
        </ul>
        <VlEmptyState v-else-if="!filtering" compact :title="t(hasFilters ? '没有匹配对象' : '暂无对象')"
          :cta-label="hasFilters ? t('清除筛选') : undefined" @action="clearFilters" />
        <VlPagination v-if="totalPages > 1" :page="page + 1" :total-pages="totalPages" :inert="filtering"
          :max-visible="3" @update:page="page = $event - 1" />
    </div>
    <template v-if="footerAction" #footer>
      <footer class="panel-footer">
        <VlButton block variant="primary" icon="plus" :disabled="busy || !info || (collection === 'icons' && store.drawingCount.value > 0)"
          @click="footerAction?.run()">{{ t(footerAction.label) }}</VlButton>
      </footer>
    </template>
  </VlPanel>
  <VlSheet v-if="mobile" :open="rowSheetOpen" :title="rowMenu?.label" placement="bottom"
    :expandable="false" @close="rowMenuKey = undefined">
    <div v-if="rowMenu" ref="rowSheet" class="field-stack content-row-actions" tabindex="-1">
      <VlButton v-for="item in rowActions(rowMenu)" :key="item.id" block :icon="item.icon" :disabled="item.disabled"
        @click="runRowAction(item.id)">{{ item.label }}</VlButton>
    </div>
  </VlSheet>
</template>
