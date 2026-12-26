<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import {
  VlAccordion, VlAlert, VlBadge, VlButton, VlDivider, VlDropdown, VlEmptyState, VlIcon, VlIconButton, VlInput, VlProgress,
  VlScrollArea, VlSegmentedControl, type DropdownItem,
} from '@mizauka/valance-ui-vue'
import type { ObjectRef, Point } from '@railability/editor-sdk'
import type { EditorStore, ViewBookmark } from '@/core/editorStore'
import { t } from '@/core/i18n'
import { addMedia } from '@/core/media'
import { hasModalDialog } from '@/core/modalFocus'
import { canStackObject, collectionLabels, drawingGeometries, drawingGeometryOptions, drawingGeometrySamples, type DrawingGeometryChoice, objectLabel, stackingActions, toolItems } from '@/core/labels'
import { loadBrowserBookmarks, type SnapSettings } from '@/core/storage'
import InlineEditor from '@/components/InlineEditor.vue'
import ChoiceMenu from '@/components/ChoiceMenu.vue'
import BasemapScale from '@/components/BasemapScale.vue'
import MinimapPanel from '@/components/MinimapPanel.vue'
import { bindCanvas } from './interaction'
import CanvasDiagnostics from './CanvasDiagnostics.vue'

const { store, mobile } = defineProps<{ store: EditorStore; mobile?: boolean }>()
const emit = defineEmits<{ action: [action: string, point?: Point]; 'route-endpoint': [side: 'start' | 'end', id: number] }>()
const {
  map, loading, busy, info, editing, tool, error, snap, grid, boxFilters, bookmarks,
  context, floating, drawingCount, region, selection, drawingLength, snapEnabled, lineKind, lineControlPoint, geometry, connectionStart, brushSource,
} = store
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
const isolatedLabel = computed(() => {
  if (!info.value || !map.value) return ''
  if (store.isolatedPath.value !== undefined) {
    const path = map.value.get({ collection: 'paths', id: store.isolatedPath.value })
    return t('已隔离线路：{0}', path ? objectLabel(path, 'paths') : '#' + store.isolatedPath.value)
  }
  if (store.isolatedLayer.value !== undefined) {
    const layer = store.layers.value.find(item => item.id === store.isolatedLayer.value)
    return t('已隔离图层：{0}', layer?.name ?? '#' + store.isolatedLayer.value)
  }
  return ''
})
const brushSourceLabel = computed(() => {
  const source = brushSource.value
  if (!source || !info.value || !map.value) return ''
  const item = map.value.get(source)
  return item ? objectLabel(item, source.collection) : '#' + source.id
})
const host = ref<HTMLDivElement>()
const overlay = ref<HTMLCanvasElement>()
const pathTools = ref<HTMLElement>()
const canvasMenu = ref<HTMLElement>()
const file = ref<HTMLInputElement>()
const minimapToggle = ref<InstanceType<typeof VlButton>>()
const minimap = ref(loadMinimap())
const viewAngle = ref(false)
const perspective = ref(false)
const bookmarksOpen = ref(false)
const bookmarkName = ref('')
const browserBookmarks = loadBrowserBookmarks()
const bookmarkRename = ref<{ index: number; original: string; name: string }>()
const renameForm = ref<HTMLFormElement>()
const zoomInput = ref<HTMLInputElement>()
const zoomReadout = ref<HTMLOutputElement>()
const draftReadout = ref<HTMLOutputElement>()
const anglePanel = ref<HTMLElement>()
const loadLabels = { reading: '正在读取地图文件…', validating: '正在校验地图文件…', preparing: '正在准备画布…' }
const loadLabel = computed(() => t(store.loadStage.value ? loadLabels[store.loadStage.value] : '正在加载地图…'))
function loadMinimap() {
  try { return localStorage.getItem('railx.minimapOpen') === 'true' } catch { return false }
}
watch(minimap, open => {
  try { localStorage.setItem('railx.minimapOpen', String(open)) } catch { /* Preference storage is optional. */ }
})
const undoTitle = computed(() => {
  const entry = store.history.value[store.historyIndex.value]
  return entry?.title ? `${t('撤销')}：${t(entry.title)} (${mod}+Z)` : `${t('撤销')} (${mod}+Z)`
})
const redoTitle = computed(() => {
  const entry = store.history.value[store.historyIndex.value + 1]
  return entry?.title ? `${t('重做')}：${t(entry.title)} (${mod}+Shift+Z)` : `${t('重做')} (${mod}+Shift+Z)`
})
function closeMinimap(event?: Event) {
  event?.stopPropagation()
  minimap.value = false
  minimapToggle.value?.$el.focus({ preventScroll: true })
}
function deactivatePanel(element: Element) {
  if (element instanceof HTMLElement) element.inert = true
}
const zoomMin = computed(() => Math.log(store.canvasPreferences.value.minZoom))
const maxZoom = computed(() => store.canvasPreferences.value.maxZoom === 'unlimited' ? Infinity : Number(store.canvasPreferences.value.maxZoom))
const zoomMax = computed(() => Math.log(Number.isFinite(maxZoom.value) ? maxZoom.value : 32))
const zoomDragging = ref(false)
let zoomSliderFrame = 0
let pendingSliderZoom: number | undefined
const inOverview = computed(() => editing.value && store.zoom.value < store.canvasPreferences.value.precisionZoom)
const precisionZoomPct = computed(() => Math.round(store.canvasPreferences.value.precisionZoom * 100))
const zoomReadoutTitle = computed(() => inOverview.value
  ? t('概览：拖动仅平移，双击放大；{0}% 以上可精细编辑', precisionZoomPct.value)
  : t('重置为 100%'))
const snaps: [keyof SnapSettings, string, string][] = [
  ['station', '车站', '站簇吸附'], ['node', '节点', '节点吸附'], ['alignment', '对齐', '对齐吸附'],
  ['parallel', '平行', '平行吸附'], ['length', '等长', '长度吸附'], ['grid', '网格', '网格吸附'],
]
const drawingGeometryCaption = computed(() => t(drawingGeometries.find(([id]) => id === store.drawingGeometry.value.kind)?.[1] ?? '自动'))
const drawingGeometryMenuItems = computed(() => drawingGeometryOptions.map(([id, label]) => ({
  id, label: t(label), checked: id === geometry.value, sample: drawingGeometrySamples[id],
})))
const snapMenuItems = computed(() => [
  { id: 'all', label: t('全部吸附'), checked: snapEnabled.value },
  ...snaps.map(([key, , label]) => ({ id: key, label: t(label), checked: snap.value[key] })),
  { id: 'show-grid', label: t('显示网格'), checked: grid.value },
])
const boxFilterMenuItems = computed(() => filters.map(([bit, label]) => ({
  id: String(bit), label: t(label), checked: Boolean(boxFilters.value & bit),
})))
const floatingObject = computed(() => {
  const target = floating.value?.target
  return target && info.value ? map.value?.get(target) : undefined
})
const floatingLocked = computed(() => {
  void info.value?.revision
  return Boolean(floating.value && store.isLocked(floating.value.target))
})
const floatingOwnLock = computed(() => {
  const item = floatingObject.value
  return item?.locked === true || (item?.basemap === true && item.locked !== false)
})
const floatingCanEditText = computed(() => {
  const target = floating.value?.target
  const item = floatingObject.value
  if (!target || !item) return false
  if (target.collection === 'nodes') return item.station === true
  if (target.collection === 'annotations') return !item.image && item.iconId == null
  return false
})
function toggleBoxFilter(id: string) {
  boxFilters.value ^= Number(id)
  const bounds = region.value
  if (bounds && map.value) {
    const targets = map.value.inspect({ op: 'select', bounds, filters: boxFilters.value })
    store.select(targets, bounds)
  }
}
async function toggleFloatingStation() {
  const target = floating.value?.target
  if (!target || target.collection !== 'nodes' || store.isLocked(target)) return
  await store.toggleNodeStation(target)
}
const floatingCanStack = computed(() => !store.pickedInterval.value && !floatingLocked.value && Boolean(floating.value && canStackObject(floating.value.target)))
const stackingMenuItems = computed(() => stackingActions.map(([id, label]) => ({
  id, label: t(label), disabled: busy.value,
})))
const floatingLineMoreItems = computed(() => [
  { id: 'add-line-badge', label: t('添加线路标识'), disabled: busy.value },
  { id: 'number-line', label: t('整线编号') },
  { id: 'split-line', label: t('拆分线路') },
  { id: 'reverse-line', label: t('反转线路') },
  ...stackingMenuItems.value,
])
function focusCanvasSurface() {
  map.value?.element.shadowRoot?.querySelector<HTMLElement>('.surface')?.focus({ preventScroll: true })
}
const selectionMenuItems = computed(() => {
  void info.value
  const list = selection.value
  let pathCount = 0
  let stationCount = 0
  const probeStations = list.length <= 256
  for (const item of list) {
    if (item.collection === 'paths') pathCount++
    else if (probeStations && stationCount < 2 && item.collection === 'nodes' && map.value?.get(item)?.station === true) stationCount++
    if ((!probeStations || stationCount >= 2) && pathCount > 2) break
  }
  const showBar = list.length > 1 || !!region.value
  return [
    ...(!showBar ? [{ id: 'fit-selection', label: t('缩放到所选对象') }] : []),
    ...(list.length ? [{ id: 'export-selection', label: t('导出所选对象') }, { id: 'duplicate', label: t('复制所选内容') }, { id: 'rotate', label: t('旋转所选对象') }] : []),
    ...(list.length > 1 ? [{ id: 'combine', label: t('组合所选对象') }, { id: 'uncombine', label: t('拆分组合') }] : []),
    ...(stationCount >= 2 ? [{ id: 'make-cluster', label: t('合并为站簇') }] : []),
    ...(pathCount === 2 ? [{ id: 'merge-lines', label: t('合并线路') }] : []),
    ...(region.value ? [{ id: 'export-region', label: t('导出框选区域') }] : []),
  ]
})
function startZoomDrag() {
  if (zoomDragging.value) return
  zoomDragging.value = true
  store.setNavigating(true)
  window.addEventListener('pointerup', stopZoomDrag)
  window.addEventListener('pointercancel', stopZoomDrag)
  window.addEventListener('blur', stopZoomDrag)
}
function stopZoomDrag() {
  cancelAnimationFrame(zoomSliderFrame)
  zoomSliderFrame = 0
  const targetZoom = pendingSliderZoom
  pendingSliderZoom = undefined
  if (!zoomDragging.value) {
    if (targetZoom !== undefined) map.value?.setZoom(targetZoom)
    return
  }
  zoomDragging.value = false
  window.removeEventListener('pointerup', stopZoomDrag)
  window.removeEventListener('pointercancel', stopZoomDrag)
  window.removeEventListener('blur', stopZoomDrag)
  if (targetZoom !== undefined) {
    map.value?.setZoom(targetZoom)
  }
  store.setNavigating(false)
  syncZoomSlider()
}
function cancelZoomSlider() {
  pendingSliderZoom = undefined
  stopZoomDrag()
}
watch([loading, map], cancelZoomSlider, { flush: 'sync' })
function onZoomSliderInput(event: Event) {
  pendingSliderZoom = Math.exp((event.target as HTMLInputElement).valueAsNumber)
  if (!zoomSliderFrame) zoomSliderFrame = requestAnimationFrame(() => {
    zoomSliderFrame = 0
    if (pendingSliderZoom === undefined) return
    const targetZoom = pendingSliderZoom
    pendingSliderZoom = undefined
    map.value?.setZoom(targetZoom)
  })
}
function loadSavedViewAngles() {
  const readNumber = (key: string) => {
    const raw = localStorage.getItem(key)
    if (raw === null || raw.trim() === '') return undefined
    const value = Number(raw)
    return Number.isFinite(value) ? value : undefined
  }
  try {
    const proj = localStorage.getItem('railx.projection')
    return {
      projection: proj === '2.5d' ? '2.5d' as const : '2d' as const,
      rotation: readNumber('railx.rotation'),
      pitch: readNumber('railx.pitch'),
      elevation: readNumber('railx.stationElevation'),
    }
  } catch { return { projection: '2d' as const } }
}
function saveViewAngles(instance: NonNullable<typeof map.value>) {
  try {
    localStorage.setItem('railx.projection', instance.getProjection())
    localStorage.setItem('railx.rotation', String(instance.getRotation()))
    localStorage.setItem('railx.pitch', String(instance.getPitch()))
    localStorage.setItem('railx.stationElevation', String(instance.getStationElevation()))
  } catch { /* optional */ }
}
const modeItems = [
  ['select', '选择', 'rail-select', 'V'], ['pan', '拖动视图', 'rail-pan', 'H'], ['box', '框选', 'rail-box-select', ''],
] as const
const modeOptions = computed(() => modeItems
  .map(([value, label, icon, key]) => ({
    value, icon, label: t(value === 'pan' ? '拖动' : label), ariaLabel: t(label),
    title: key ? t(label) + ' (' + key + ')' : t(label),
  })))
const activePlacement = computed(() => toolItems.find(item => item.id === tool.value && item.id !== 'select' && item.id !== 'line'))
const mobileQuickTools = toolItems.filter(item => ['line', 'shape', 'station', 'text'].includes(item.id))
const showMobileQuickTools = computed(() =>
  !!mobile && editing.value && !loading.value && !viewAngle.value && !bookmarksOpen.value &&
  !floating.value && tool.value !== 'line' && tool.value !== 'connect' && tool.value !== 'brush' &&
  !(tool.value === 'select' && store.multiSelect.value),
)
const angleFields = [
  { key: 'rotation', label: '旋转角度', min: -180, max: 180, unit: '°' },
  { key: 'pitch', label: '俯仰角', min: 0, max: 65, unit: '°' },
  { key: 'height', label: '站点高度', min: 0, max: 80, unit: '' },
] as const
type Angle = typeof angleFields[number]['key']
const visibleAngleFields = computed(() => perspective.value ? angleFields.map(field => ({
  ...field, max: field.key === 'pitch' ? maxPitch.value : field.key === 'height' ? maxElevation.value : field.max,
})) : angleFields.slice(0, 1))
const maxPitch = computed(() => store.canvasPreferences.value.extendedView ? 75 : 65)
const maxElevation = computed(() => store.canvasPreferences.value.extendedView ? 120 : 80)
const anglePreviewing = ref(false)
const mouseAnglePreviewing = ref(false)
let angleFrame = 0
let angleSlider: { key: Angle; value: number } | undefined
let syncAnglePanel: (() => void) | undefined
const filters = [[1, '车站'], [2, '节点'], [4, '文字'], [8, '图标 / 图片']] as const
let interaction: ReturnType<typeof bindCanvas> | undefined
let mediaAnchor: Point | undefined

const contextPath = computed(() => {
  const target = context.value?.target
  return target?.collection === 'paths' ? map.value?.get({ collection: 'paths', id: target.id }) : undefined
})
const contextInsertion = computed(() => {
  const path = contextPath.value
  const current = context.value
  if (!path || !current) return
  return map.value?.inspect({ op: 'drawingInsertion', point: current.point, path: path.id, layer: path.mapLayerId ?? 0, manual: true })
})
const contextParentPath = computed(() => {
  const target = context.value?.target
  return context.value?.interval?.interval.pathId ??
    (target?.collection === 'pathOverrides' ? map.value?.get({ collection: 'pathOverrides', id: target.id })?.pathId : undefined)
})
const splitHere = computed(() => {
  const instance = map.value
  const target = context.value?.target
  if (!instance || target?.collection !== 'nodes' || instance.get(target)?.station !== true) return []
  return instance.connectedPaths(target.id).flatMap(id => {
    const path = instance.get({ collection: 'paths', id })
    if (!path || ['terrain', 'segment', 'road'].includes(path.kind ?? '') || store.isLocked({ collection: 'paths', id })) return []
    return path.nodeIds.flatMap((node, index) => node === target.id && index > 0 && index < path.nodeIds.length - 1
      ? [{ id, index, name: objectLabel(path, 'paths') }] : [])
  })
})
const contextUsesSelection = computed(() => {
  const current = context.value
  if (!current || !selection.value.length) return false
  if (current.target) return store.selectionKeys.value.has(`${current.target.collection}:${current.target.id}`)
  if (!region.value) return false
  const [left, top, right, bottom] = region.value
  const [x, y] = current.point
  return x >= left && x <= right && y >= top && y <= bottom
})
const contextChoices = computed(() => {
  const candidates = context.value?.candidates
  const instance = map.value
  if (!instance || !candidates || candidates.length < 2 || drawingCount.value) return []
  const choices = candidates.flatMap((candidate, index) => {
    const item = instance.get(candidate)
    if (!item) return []
    const category = candidate.collection === 'nodes' ? (item.station ? '车站' : '节点') :
      candidate.collection === 'annotations' ? (item.image || item.iconId != null ? '图标 / 图片' : '文字') : collectionLabels[candidate.collection]
    return [{ id: `pick:${index}`, objectId: candidate.id, label: t('选择{0} · {1}', t(category), objectLabel(item, candidate.collection)) }]
  })
  const counts = new Map<string, number>()
  for (const { label } of choices) counts.set(label, (counts.get(label) ?? 0) + 1)
  return choices.map(({ id, label, objectId }) => ({ id, label: (counts.get(label) ?? 0) > 1 ? `${label} #${objectId}` : label }))
})
const lineToolItems = computed(() => [
  { id: 'toolbox:worksheet', label: t('站序工作表'), disabled: busy.value },
  { id: 'toolbox:spacing', label: t('等距整理'), disabled: busy.value },
  { id: 'toolbox:geometry', label: t('区间走线'), disabled: busy.value },
])
const contextItems = computed<DropdownItem[]>(() => {
  if (tool.value === 'line' && drawingCount.value) return [
    { id: 'finish-line', label: t('完成绘线'), disabled: drawingCount.value < store.minimumDrawingPoints.value || busy.value },
    { id: 'cancel-line', label: t('取消绘线'), disabled: busy.value },
  ]
  const target = context.value?.target
  const interval = context.value?.interval
  const locked = target && store.isLocked(target)
  const object = target && map.value?.get(target)
  const ownLock = object?.locked === true || (object?.basemap === true && object.locked !== false)
  const renameStation = target?.collection === 'nodes' && object?.station === true
  const editText = target?.collection === 'annotations' && object && !object.image && object.iconId == null
  const path = contextPath.value
  const insert = !!contextInsertion.value && !locked
  const rail = path && !['terrain', 'road', 'segment'].includes(path.kind ?? 'rail') && !['ellipse', 'circle'].includes(path.geometry?.kind ?? '')
  return [
    ...contextChoices.value,
    ...(contextChoices.value.length ? [{ id: 'pick-divider', label: '', divider: true }] : []),
    ...(store.tool.value === 'select' ? [{ id: 'toggle-multi', label: t(store.multiSelect.value ? '结束多选' : '多选') }] : []),
    ...(contextParentPath.value !== undefined ? [{ id: 'select-parent-path', label: t('选择所属整线') }] : []),
    ...(path || contextParentPath.value !== undefined ? [
      { id: 'add-line-badge', label: t('添加线路标识'), disabled: busy.value || store.isLocked({ collection: 'paths', id: path?.id ?? contextParentPath.value! }) },
      { id: 'select-line-stations', label: t('选择线路车站'), disabled: busy.value },
      ...lineToolItems.value,
      { id: 'isolate-line', label: t('隔离线路'), disabled: busy.value || store.isolatedPath.value === (path?.id ?? contextParentPath.value) },
    ] : []),
    ...(store.isolatedPath.value !== undefined ? [{ id: 'exit-line-isolation', label: t('退出线路隔离'), disabled: busy.value }] : []),
    ...(target || interval || contextUsesSelection.value ? [{ id: 'fit-selection', label: t('缩放到所选对象') }] : []),
    ...(!target && !interval && !contextUsesSelection.value ? [
      { id: 'select-all', label: t('选择全部可见对象') }, { id: 'fit', label: t('显示全图') },
    ] : []),
    ...(contextUsesSelection.value && selection.value.length > 1 ? [{ id: 'toolbox:align', label: t('对齐与分布') }] : []),
    ...(target ? [
      ...(renameStation || editText ? [{ id: 'rename', label: t(renameStation ? '编辑站名' : '编辑文字'), disabled: !!locked }] : []),
      ...(target.collection === 'nodes' ? [{ id: 'turn-node', label: t('转向'), disabled: busy.value || !!locked }] : []),
      ...(renameStation ? [{ id: 'route-start', label: t('设为路线起点') }, { id: 'route-end', label: t('设为路线终点') }] : []),
      ...splitHere.value.map(({ id, index, name }, position) => ({
        id: 'split-here:' + position,
        label: splitHere.value.length === 1 ? t('在此拆分线路') : t('在此拆分线路 · {0} #{1} · 第 {2} 个节点', name, id, index + 1),
        disabled: busy.value,
      })),
      ...(insert && rail ? [{ id: 'insert-station', label: t('在此插入车站') }] : []),
      ...(insert ? [{ id: 'insert-node', label: t('在此插入控制点') }] : []),
      { id: 'properties', label: t('属性') },
      { id: 'copy-objects', label: t('复制对象') },
      { id: 'duplicate-here', label: t('原位复制'), disabled: busy.value },
      ...(canStackObject(target) ? [
        { id: 'stack-divider', label: '', divider: true },
        ...stackingActions.map(([id, label]) => ({ id, label: t(label), disabled: busy.value || !!locked })),
      ] : []),
      { id: 'lock', label: t(locked ? '解锁' : '锁定'), disabled: !!locked && !ownLock },
      { id: 'delete', label: t('删除'), danger: true, disabled: !!locked },
    ] : interval ? [{ id: 'properties', label: t('属性') }] : contextUsesSelection.value && selection.value.length ? [
      { id: 'properties', label: t('属性') },
      { id: 'copy-objects', label: t('复制对象') },
      { id: 'duplicate-here', label: t('原位复制'), disabled: busy.value },
      ...(store.hasStackableSelection.value ? [
        { id: 'stack-divider', label: '', divider: true },
        ...stackingActions.map(([id, label]) => ({ id, label: t(label), disabled: busy.value })),
      ] : []),
      { id: 'delete', label: t('删除'), danger: true, disabled: !canRotate.value },
    ] : []),
    { id: 'paste-objects', label: t('粘贴到此处'), disabled: busy.value || !!drawingCount.value },
    { id: 'paste-in-place', label: t('原位粘贴'), disabled: busy.value },
    { id: 'note', label: t('添加注释') },
  ]
})
const canRotate = computed(() => {
  if (!info.value) return false
  return selection.value.some(target => !store.isLocked(target))
})
const selectionActions = [
  { id: 'fit-selection', label: '缩放到所选对象', short: '缩放到选区', icon: 'rail-fit' },
  { id: 'rotate-left', label: '逆时针旋转 90 度', short: '↶ 90°' },
  { id: 'rotate-right', label: '顺时针旋转 90 度', short: '↷ 90°' },
  { id: 'toolbox:align', label: '对齐与分布', short: '对齐', icon: 'list' },
  { id: 'clear-selection', label: '清空选区', short: '清空选区', icon: 'close' },
] as const

watch(map, (instance, _, cleanup) => {
  interaction?.destroy()
  interaction = undefined
  mouseAnglePreviewing.value = false
  if (instance) {
    const saved = loadSavedViewAngles()
    if (saved.projection === '2.5d') instance.setProjection('2.5d')
    if (saved.rotation !== undefined) instance.setRotation(saved.rotation)
    if (saved.pitch !== undefined && saved.projection === '2.5d') instance.setPitch(Math.max(0, Math.min(maxPitch.value, saved.pitch)))
    if (saved.elevation !== undefined && saved.projection === '2.5d') instance.setStationElevation(Math.max(0, Math.min(maxElevation.value, saved.elevation)))
  }
  perspective.value = instance?.getProjection() === '2.5d'
  if (instance && overlay.value) interaction = bindCanvas(instance, overlay.value, store)
  if (instance) cleanup(instance.on('viewanglepreview', values => {
    const wasPreviewing = mouseAnglePreviewing.value
    mouseAnglePreviewing.value = values !== null
    if (wasPreviewing && values === null) saveViewAngles(instance)
  }))
})
watch(store.mediaPoint, point => {
  if (!point) return
  mediaAnchor = point
  file.value?.click()
})
watch([editing, loading], ([canEdit, isLoading]) => { if (!canEdit || isLoading) closeContext() })
watch(store.generation, () => {
  closeContext()
  bookmarksOpen.value = false
  bookmarkName.value = ''
  bookmarkRename.value = undefined
  perspective.value = map.value?.getProjection() === '2.5d'
})
watch(bookmarks, list => {
  const draft = bookmarkRename.value
  if (draft && JSON.stringify(list[draft.index]) !== draft.original) bookmarkRename.value = undefined
})
function closeContext(restoreFocus = false) {
  if (!context.value) return
  context.value = undefined
  if (restoreFocus) map.value?.element.shadowRoot?.querySelector<HTMLElement>('.surface')?.focus({ preventScroll: true })
}

function contextKey(event: KeyboardEvent) {
  const items = Array.from(canvasMenu.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
  if (!items.length) return
  const active = items.indexOf(document.activeElement as HTMLButtonElement)
  let next: number
  switch (event.key) {
    case 'ArrowDown': next = (active + 1) % items.length; break
    case 'ArrowUp': next = active <= 0 ? items.length - 1 : active - 1; break
    case 'Home': next = 0; break
    case 'End': next = items.length - 1; break
    default: return
  }
  event.preventDefault()
  items[next].focus()
}

watchEffect(cleanup => {
  const entry = context.value
  const menu = canvasMenu.value
  if (!entry || !menu) return
  const { visualViewport } = window
  const position = () => {
    const left = visualViewport?.offsetLeft ?? 0
    const top = visualViewport?.offsetTop ?? 0
    const right = left + (visualViewport?.width ?? window.innerWidth)
    const bottom = top + (visualViewport?.height ?? window.innerHeight)
    menu.style.maxHeight = Math.max(44, bottom - top - 16) + 'px'
    menu.style.overflowY = 'auto'
    const menuWidth = menu.offsetWidth
    const menuHeight = menu.offsetHeight
    menu.style.left = Math.max(left + 8, Math.min(entry.screen[0], right - menuWidth - 8)) + 'px'
    menu.style.top = Math.max(top + 8, Math.min(entry.screen[1], bottom - menuHeight - 8)) + 'px'
  }
  const outside = (event: PointerEvent) => {
    const path = event.composedPath()
    if (path.includes(menu)) return
    closeContext()
    if (event.button === 0 && host.value && path.includes(host.value)) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  const dismissKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    const restoreFocus = Boolean(entry.keyboard || menu.contains(document.activeElement))
    closeContext(restoreFocus)
    event.preventDefault()
    event.stopPropagation()
  }
  position()
  const observer = new ResizeObserver(position)
  observer.observe(menu)
  if (entry.keyboard) menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', dismissKey, true)
  window.addEventListener('blur', closeOnBlur)
  window.addEventListener('resize', position)
  visualViewport?.addEventListener('resize', position)
  visualViewport?.addEventListener('scroll', position)
  cleanup(() => {
    observer.disconnect()
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('keydown', dismissKey, true)
    window.removeEventListener('blur', closeOnBlur)
    window.removeEventListener('resize', position)
    visualViewport?.removeEventListener('resize', position)
    visualViewport?.removeEventListener('scroll', position)
  })
}, { flush: 'post' })

function closeOnBlur() { closeContext() }

// Camera and pointer readouts update outside the Vue render tree.
function syncZoomSlider() {
  const slider = zoomInput.value
  const output = zoomReadout.value
  const currentZoom = store.zoom.value
  const scaled = currentZoom * 100
  const percent = (scaled < 1 ? Number(scaled.toFixed(2)) : Math.round(scaled)) + '%'
  if (slider) {
    if (!Number.isFinite(maxZoom.value) && !zoomDragging.value) {
      slider.max = String(Math.log(Math.max(32, currentZoom * 2)))
    }
    slider.value = String(Math.log(currentZoom))
    slider.setAttribute('aria-valuetext', percent)
  }
  if (output && output.value !== percent) output.value = percent
}
watch([store.zoom, zoomInput, zoomReadout, zoomMin, zoomMax, maxZoom], syncZoomSlider, { flush: 'post' })
watch([drawingLength, draftReadout], ([length, output]) => {
  if (output) output.value = length === null ? '—' : length.toFixed(1)
}, { flush: 'post' })
watchEffect(cleanup => {
  const instance = map.value
  const element = anglePanel.value
  if (!instance || !element) return
  const fields = visibleAngleFields.value.map(({ key, unit }) => ({
    key, unit,
    input: element.querySelector<HTMLInputElement>(`input[data-angle="${key}"]`),
    output: element.querySelector<HTMLOutputElement>(`output[data-angle="${key}"]`),
  }))
  let mousePreview: { rotation: number; pitch: number } | null = null
  let angleTimer: ReturnType<typeof setTimeout> | undefined
  const update = () => {
    const current = { rotation: instance.getRotation(), pitch: instance.getPitch(), height: instance.getStationElevation() }
    for (const { key, unit, input, output } of fields) {
      if (angleSlider?.key === key) continue
      if (!mousePreview && input && input.valueAsNumber !== Math.round(current[key])) input.valueAsNumber = current[key]
      const shown = mousePreview && key !== 'height' ? mousePreview[key] : current[key]
      if (output) showAngleValue(output, shown, unit)
    }
  }
  const scheduleUpdate = () => {
    if (angleTimer) return
    angleTimer = setTimeout(() => { angleTimer = undefined; update() }, 100)
  }
  syncAnglePanel = update
  update()
  const stopView = instance.on('viewchange', scheduleUpdate)
  const stopMousePreview = instance.on('viewanglepreview', values => {
    mousePreview = values
    if (values) update()
    else queueMicrotask(() => { if (syncAnglePanel === update) update() })
  })
  cleanup(() => { clearTimeout(angleTimer); syncAnglePanel = undefined; stopView(); stopMousePreview() })
}, { flush: 'post' })

watch([host, pathTools, map, floating, anglePreviewing, mouseAnglePreviewing, store.adjustPath, store.isolatedLayer, store.isolatedPath,
  () => t('拖动延长'), () => store.canvasPreferences.value.precisionZoom], ([stage, element, instance, entry], _, cleanup) => {
  if (!stage || !element || !instance || !entry) return
  let frame = 0
  let stageWidth = stage.clientWidth
  let stageHeight = stage.clientHeight
  let elWidth = element.offsetWidth
  let elHeight = element.offsetHeight
  let lastLeft = ''
  let lastTop = ''
  let worldBounds = instance.inspect({ op: 'selectionBounds', targets: [entry.target], includeLabels: true })
  const overlapArea = (left: number, top: number, rx0: number, ry0: number, rx1: number, ry1: number) => {
    const ox = Math.max(0, Math.min(left + elWidth, rx1) - Math.max(left, rx0))
    const oy = Math.max(0, Math.min(top + elHeight, ry1) - Math.max(top, ry0))
    return ox * oy
  }
  const update = () => {
    frame = 0
    if (anglePreviewing.value || mouseAnglePreviewing.value) return
    const [px, py] = instance.project(entry.point)
    const handles = interaction?.extensionBounds() ?? []
    const coversHandle = (x: number, y: number) => handles.some(rect => overlapArea(x, y, ...rect) > 0)
    const minLeft = 8
    const maxLeft = Math.max(8, stageWidth - elWidth - 8)
    const minTop = 56
    const maxTop = Math.max(56, stageHeight - elHeight - 60)
    const clampX = (v: number) => Math.max(minLeft, Math.min(maxLeft, v))
    const clampY = (v: number) => Math.max(minTop, Math.min(maxTop, v))
    const pad = 12
    const gap = 12
    let box: [number, number, number, number] | undefined
    if (worldBounds) {
      const [wx0, wy0, wx1, wy1] = worldBounds
      const corners = [
        instance.project([wx0, wy0]),
        instance.project([wx1, wy0]),
        instance.project([wx1, wy1]),
        instance.project([wx0, wy1]),
      ]
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity
      for (const [cx, cy] of corners) {
        if (cx < bx0) bx0 = cx
        if (cy < by0) by0 = cy
        if (cx > bx1) bx1 = cx
        if (cy > by1) by1 = cy
      }
      if (Number.isFinite(bx0) && Number.isFinite(by0)) {
        box = [bx0 - pad, by0 - pad, bx1 + pad, by1 + pad]
      }
    }
    let left = clampX(px - elWidth / 2)
    let top = clampY(py + 28)
    let placed = false
    if (box) {
      const boxW = box[2] - box[0]
      const boxH = box[3] - box[1]
      const anchorX = entry.target.collection === 'paths' && boxW > stageWidth * 0.45 ? px : (box[0] + box[2]) / 2
      const anchorY = entry.target.collection === 'paths' && boxH > stageHeight * 0.45 ? py : (box[1] + box[3]) / 2
      const candidates: [number, number][] = [
        [clampX(anchorX - elWidth / 2), box[3] + gap],
        [clampX(anchorX - elWidth / 2), box[1] - elHeight - gap],
        [box[2] + gap, clampY(anchorY - elHeight / 2)],
        [box[0] - elWidth - gap, clampY(anchorY - elHeight / 2)],
      ]
      for (const [cx, cy] of candidates) {
        if (cx >= minLeft && cx <= maxLeft && cy >= minTop && cy <= maxTop &&
            !coversHandle(cx, cy) && overlapArea(cx, cy, ...box) === 0) {
          left = cx
          top = cy
          placed = true
          break
        }
      }
    }
    if (!placed) {
      const pointGap = 28
      const pointBox: [number, number, number, number] = [px - 20, py - 20, px + 20, py + 20]
      const fallbacks: [number, number][] = [
        [clampX(px - elWidth / 2), clampY(py + pointGap)],
        [clampX(px - elWidth / 2), clampY(py - elHeight - pointGap)],
        [clampX(px + pointGap), clampY(py - elHeight / 2)],
        [clampX(px - elWidth - pointGap), clampY(py - elHeight / 2)],
      ]
      // When both ends are blocked, also try just beyond each handle.
      for (const [x0, y0, x1, y1] of handles) {
        if (x1 < 0 || x0 > stageWidth || y1 < 0 || y0 > stageHeight) continue
        fallbacks.push(
          [clampX(px - elWidth / 2), clampY(y1 + gap)],
          [clampX(px - elWidth / 2), clampY(y0 - elHeight - gap)],
          [clampX(x1 + gap), clampY(py - elHeight / 2)],
          [clampX(x0 - elWidth - gap), clampY(py - elHeight / 2)],
        )
      }
      let leastHandleOverlap = Infinity
      let bestScore = Infinity
      for (const [cx, cy] of fallbacks) {
        let handleOverlap = 0
        for (const rect of handles) handleOverlap += overlapArea(cx, cy, ...rect)
        if (handleOverlap > leastHandleOverlap) continue
        const pointOverlap = overlapArea(cx, cy, pointBox[0], pointBox[1], pointBox[2], pointBox[3])
        const boxOverlap = box ? overlapArea(cx, cy, box[0], box[1], box[2], box[3]) : 0
        const score = pointOverlap * 1000 + boxOverlap
        if (handleOverlap < leastHandleOverlap || score < bestScore) {
          leastHandleOverlap = handleOverlap
          bestScore = score
          left = cx
          top = cy
        }
      }
    }
    const nextLeft = Math.round(left) + 'px'
    const nextTop = Math.round(top) + 'px'
    if (nextLeft !== lastLeft) { lastLeft = nextLeft; element.style.left = nextLeft }
    if (nextTop !== lastTop) { lastTop = nextTop; element.style.top = nextTop }
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
  const measureAndSchedule = () => {
    stageWidth = stage.clientWidth
    stageHeight = stage.clientHeight
    elWidth = element.offsetWidth
    elHeight = element.offsetHeight
    schedule()
  }
  const stop = instance.on('viewchange', schedule)
  const stopRev = watch(() => info.value?.revision, () => {
    if (!instance.get(entry.target)) return
    worldBounds = instance.inspect({ op: 'selectionBounds', targets: [entry.target], includeLabels: true })
    schedule()
  })
  const resize = new ResizeObserver(measureAndSchedule)
  resize.observe(stage)
  resize.observe(element)
  update()
  cleanup(() => { stop(); stopRev(); resize.disconnect(); cancelAnimationFrame(frame) })
}, { flush: 'post' })

async function contextAction(id: string) {
  const current = context.value
  if (!current) return
  const { target, point } = current
  const insertion = contextInsertion.value
  const path = contextPath.value
  const parent = contextParentPath.value
  const useSelection = contextUsesSelection.value
  const split = id.startsWith('split-here:') ? splitHere.value[Number(id.slice(11))] : undefined
  closeContext()
  if (id === 'finish-line') {
    store.finishDrawing.value?.()
  } else if (id === 'cancel-line') {
    store.setTool('select')
  } else if (id === 'select-parent-path' && parent !== undefined) {
    store.setTool('select')
    store.select([{ collection: 'paths', id: parent }])
    floating.value = { point, target: { collection: 'paths', id: parent } }
  } else if (id === 'select-line-stations' || id === 'isolate-line') {
    const line = path?.id ?? parent
    if (line !== undefined) {
      if (id === 'select-line-stations') store.selectLineStations(line)
      else await store.isolateLine(line)
    }
  } else if (id === 'add-line-badge') {
    const line = path?.id ?? parent
    if (line !== undefined) await store.addLineBadge(line, point)
  } else if (id === 'exit-line-isolation') {
    await store.isolateLine()
  } else if (lineToolItems.value.some(item => item.id === id)) {
    const line = path?.id ?? parent
    if (line === undefined) return
    store.setTool('select')
    if (current.interval) store.selectInterval(current.interval)
    else if (target?.collection === 'pathOverrides') store.select([target])
    else store.select([{ collection: 'paths', id: line }])
    emit('action', id)
  } else if ((id === 'route-start' || id === 'route-end') && target?.collection === 'nodes') {
    emit('route-endpoint', id === 'route-start' ? 'start' : 'end', target.id)
  } else if (split) {
    const result = await store.perform(async instance => {
      const id = instance.getInfo().nextId
      await instance.splitPath(split.id, split.index, t('{0}（后段）', split.name))
      return { collection: 'paths' as const, id }
    })
    if (result) {
      store.setTool('select')
      store.select([result])
    }
  } else if (id === 'select-all' || id === 'fit' || id === 'paste-in-place') {
    emit('action', id)
  } else if (id.startsWith('pick:')) {
    const candidate = current.candidates[Number(id.slice(5))]
    if (!candidate) return
    store.setTool('select')
    const targets = store.selectionMembers(candidate)
    if (store.multiSelect.value) { store.toggleSelection(targets); return }
    store.select(targets)
    if (targets.length === 1 && candidate.collection === 'paths') floating.value = { point, target: candidate }
  } else if (id === 'toggle-multi') {
    store.multiSelect.value = !store.multiSelect.value
    if (store.multiSelect.value && target && !useSelection) store.toggleSelection(store.selectionMembers(target))
  } else if (current.interval && (id === 'properties' || id === 'fit-selection')) {
    store.setTool('select')
    store.selectInterval(current.interval)
    if (id === 'properties') store.propertiesOpen.value = true
    else emit('action', id)
  } else if (id === 'fit-selection' || id === 'toolbox:align') {
    if (!useSelection && target) store.select([target])
    emit('action', id)
  } else if (id === 'paste-objects') {
    emit('action', id, point)
  } else if ((id === 'insert-station' || id === 'insert-node') && insertion && path) {
    const station = id === 'insert-station'
    const result = await store.placeNode(point, station, insertion, path.mapLayerId ?? 0)
    if (result) {
      store.setTool('select')
      store.select([result])
      if (station) store.editInline(result)
    }
  } else if (id === 'note') {
    const result = await store.perform(instance => instance.create('annotations', {
      position: [...point], text: '', kind: 'note', mapLayerId: store.layer.value,
    }))
    if (result) {
      const annotation: ObjectRef = { collection: 'annotations', id: result.id }
      store.setTool('select')
      store.select([annotation])
      store.editInline(annotation)
    }
  } else if (target) {
    if (id === 'copy-objects' || id === 'duplicate-here' || id.startsWith('stack-')) {
      if (!useSelection) store.select(store.selectionMembers(target))
      emit('action', id)
      return
    }
    if (id === 'properties' || id === 'delete') {
      if (!useSelection) store.select([target])
      if (id === 'properties') store.propertiesOpen.value = true
      else void store.deleteSelected()
      return
    }
    store.select([target])
    if (id === 'rename') store.editInline(target)
    if (id === 'turn-node') void store.turnNode(target)
    if (id === 'lock') {
      const item = map.value?.get(target)
      if (item) void store.setLocked(target, !(item.locked === true || (item.basemap === true && item.locked !== false)))
    }
  } else if (useSelection && selection.value.length) {
    if (id === 'copy-objects' || id === 'duplicate-here' || id.startsWith('stack-')) emit('action', id)
    else if (id === 'properties') store.propertiesOpen.value = true
    else if (id === 'delete') void store.deleteSelected()
  }
}

function changeProjection() {
  const instance = map.value
  if (!instance) return
  perspective.value = instance.getProjection() === '2d'
  instance.setProjection(perspective.value ? '2.5d' : '2d')
  viewAngle.value = perspective.value
  bookmarksOpen.value = false
  saveViewAngles(instance)
}

function showAngleValue(output: HTMLOutputElement, value: number, unit: string) {
  const text = Number(value.toFixed(1)) + unit
  if (output.value !== text) output.value = text
}

let angleReleaseTimer: ReturnType<typeof setTimeout> | undefined
let angleReleaseCleanup: (() => void) | undefined

function watchAngleRelease() {
  if (angleReleaseCleanup) return
  const release = () => {
    clearTimeout(angleReleaseTimer)
    angleReleaseTimer = setTimeout(() => {
      angleReleaseTimer = undefined
      if (angleSlider) cancelAngleSlider()
    }, 0)
  }
  const onBlur = () => { if (angleSlider) cancelAngleSlider() }
  window.addEventListener('pointerup', release, { capture: true })
  window.addEventListener('pointercancel', release, { capture: true })
  window.addEventListener('blur', onBlur)
  angleReleaseCleanup = () => {
    clearTimeout(angleReleaseTimer)
    angleReleaseTimer = undefined
    window.removeEventListener('pointerup', release, { capture: true })
    window.removeEventListener('pointercancel', release, { capture: true })
    window.removeEventListener('blur', onBlur)
    angleReleaseCleanup = undefined
  }
}

function previewAngle(key: Angle, unit: string, event: Event) {
  const input = event.currentTarget as HTMLInputElement
  angleSlider = { key, value: input.valueAsNumber }
  watchAngleRelease()
  const output = input.parentElement?.querySelector('output')
  if (output) showAngleValue(output, angleSlider.value, unit)
  if (!angleFrame) angleFrame = requestAnimationFrame(() => {
    angleFrame = 0
    const instance = map.value
    const change = angleSlider
    if (!instance || !change) return
    instance.prioritizeEditorInput()
    if (change.key === 'height') {
      instance.setStationElevation(change.value)
    } else {
      instance.previewViewAngles(
        change.key === 'rotation' ? change.value : instance.getRotation(),
        change.key === 'pitch' ? change.value : instance.getPitch(),
      )
      anglePreviewing.value = true
    }
  })
}

function stopAngleSlider() {
  angleReleaseCleanup?.()
  cancelAnimationFrame(angleFrame)
  angleFrame = 0
  angleSlider = undefined
  if (anglePreviewing.value) map.value?.clearViewAnglePreview()
  anglePreviewing.value = false
}

function closeStagePopovers(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || context.value || hasModalDialog()) return
  if (bookmarkRename.value) {
    bookmarkRename.value = undefined
    event.preventDefault()
    event.stopPropagation()
    return
  }
  if (!bookmarksOpen.value && !viewAngle.value) return
  bookmarksOpen.value = false
  viewAngle.value = false
  event.preventDefault()
  event.stopPropagation()
  focusCanvasSurface()
}
watch(() => bookmarksOpen.value || viewAngle.value, (open, _, onCleanup) => {
  if (!open) return
  const onKey = (event: KeyboardEvent) => closeStagePopovers(event)
  window.addEventListener('keydown', onKey, true)
  onCleanup(() => window.removeEventListener('keydown', onKey, true))
})

function commitAngle(key: Angle, event: Event) {
  const value = (event.currentTarget as HTMLInputElement).valueAsNumber
  stopAngleSlider()
  const instance = map.value
  if (!instance) return
  if (key === 'rotation') instance.setRotation(value)
  else if (key === 'pitch') instance.setPitch(value)
  else instance.setStationElevation(value)
  saveViewAngles(instance)
  syncAnglePanel?.()
}

function cancelAngleSlider() {
  stopAngleSlider()
  syncAnglePanel?.()
}
watch([viewAngle, perspective, loading], stopAngleSlider, { flush: 'sync' })

function resetAngles() {
  stopAngleSlider()
  const instance = map.value
  if (!instance) return
  instance.setRotation(0)
  if (perspective.value) {
    instance.setPitch(40)
    instance.setStationElevation(16)
  }
  saveViewAngles(instance)
}

function bookmarkView() {
  const instance = map.value
  if (!instance) return
  const [x, y] = instance.unproject([instance.element.clientWidth / 2, instance.element.clientHeight / 2])
  return {
    x, y, zoom: instance.getView().zoom,
    projection: instance.getProjection(), rotation: instance.getRotation(), pitch: instance.getPitch(),
    elevation: instance.getStationElevation(),
  }
}

async function saveBookmark() {
  const name = bookmarkName.value.trim()
  const current = bookmarkView()
  if (!current || !name || bookmarks.value.length >= 100) return
  if (await store.editBookmarks('保存书签', list => [...list, { ...current, name }])) bookmarkName.value = ''
}

function updateBookmark(index: number) {
  const current = bookmarkView()
  if (current) void store.editBookmarks('更新为当前视图', list => list.map((entry, i) => i === index ? { ...entry, ...current } : entry))
}

async function startBookmarkRename(index: number, entry: ViewBookmark) {
  bookmarkRename.value = { index, original: JSON.stringify(entry), name: entry.name }
  await nextTick()
  renameForm.value?.querySelector('input')?.select()
}

async function renameBookmark() {
  const draft = bookmarkRename.value
  const name = draft?.name.trim()
  if (!draft || !name) return
  if (name === bookmarks.value[draft.index]?.name || await store.editBookmarks('重命名书签', list => list.map((entry, i) =>
    i === draft.index ? { ...entry, name } : entry))) bookmarkRename.value = undefined
}

function deleteBookmark(index: number) {
  void store.editBookmarks('删除书签', list => list.filter((_, i) => i !== index))
}

function showBookmark(entry: Pick<ViewBookmark, 'x' | 'y' | 'zoom' | 'projection' | 'rotation' | 'pitch' | 'elevation'>, screenOffset = false) {
  const instance = map.value
  if (!instance) return
  const projection = entry.projection === '2d' || entry.projection === '2.5d' ? entry.projection : entry.pitch ? '2.5d' : '2d'
  instance.setProjection(projection)
  instance.setRotation(Number.isFinite(entry.rotation) ? entry.rotation! : 0)
  instance.setPitch(Number.isFinite(entry.pitch) ? Math.max(0, Math.min(maxPitch.value, entry.pitch!)) : 0)
  if (Number.isFinite(entry.elevation)) instance.setStationElevation(Math.max(0, Math.min(maxElevation.value, entry.elevation!)))
  if (screenOffset) instance.setView({ x: entry.x, y: entry.y, zoom: Math.max(store.canvasPreferences.value.minZoom, Math.min(maxZoom.value, entry.zoom)) })
  else instance.setCenter([entry.x, entry.y], entry.zoom)
  perspective.value = projection === '2.5d'
  bookmarksOpen.value = false
  viewAngle.value = false
}

function toggleSnap(id: string) {
  if (id === 'all') snapEnabled.value = !snapEnabled.value
  else if (id === 'show-grid') grid.value = !grid.value
  else if (Object.hasOwn(snap.value, id)) snap.value = { ...snap.value, [id]: !snap.value[id as keyof SnapSettings] }
}

function undo() {
  if (tool.value === 'line' && drawingCount.value) store.undoDrawingPoint.value?.()
  else if (info.value?.canUndo) void store.undo()
}

function filePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = input.files?.[0]
  if (picked && mediaAnchor) void addMedia(store, picked, mediaAnchor, false)
  input.value = ''
  mediaAnchor = undefined
}

onMounted(() => { if (host.value) void store.mount(host.value) })
onBeforeUnmount(() => { stopAngleSlider(); cancelZoomSlider(); interaction?.destroy(); interaction = undefined; store.destroy() })
</script>

<template>
  <section class="canvas-stage" :data-tool="editing ? tool : 'browse'" :data-loading="loading" :data-overview="inOverview" :data-angle-preview="anglePreviewing || mouseAnglePreviewing"
    :aria-label="t('线路图')" @keydown.esc="closeStagePopovers">
    <div class="canvas-ctx-wrap" :inert="loading" @pointerdown.capture="bookmarksOpen = false">
      <div ref="host" class="map-host"></div>
    </div>
    <Teleport to="body">
      <Transition name="panel-fade">
        <div v-if="context && editing && !loading" ref="canvasMenu" role="menu" :aria-label="t('画布菜单')"
          class="vl-ctx-menu shape-rect" @keydown="contextKey" @contextmenu.prevent>
          <template v-for="item in contextItems" :key="item.id">
            <VlDivider v-if="item.divider" class="vl-ctx-divider" />
            <VlButton v-else variant="ghost" shape="rect" size="sm" role="menuitem" class="vl-ctx-item"
              :class="{ danger: item.danger }" :disabled="item.disabled" @click="contextAction(item.id)">
              <VlIcon v-if="item.icon" :name="item.icon" :size="13" />
              <span class="vl-ctx-label">{{ item.label }}</span>
              <span v-if="item.shortcut" class="vl-ctx-shortcut">{{ item.shortcut }}</span>
            </VlButton>
          </template>
        </div>
      </Transition>
    </Teleport>
    <canvas ref="overlay" class="editor-overlay-canvas" aria-hidden="true"></canvas>
    <input ref="file" type="file" accept="image/svg+xml,image/png,image/jpeg,image/webp" hidden @change="filePicked">
    <InlineEditor v-show="!loading" :store="store" />
    <div v-if="loading" class="stage-message stage-loading" role="status">
      <span>{{ loadLabel }}</span>
      <VlProgress indeterminate :aria-label="loadLabel" />
    </div>
    <VlAlert v-else-if="error" class="stage-message stage-error-alert" tone="danger" closable @close="error = ''">
      {{ error }}
    </VlAlert>
    <div v-if="map && !loading && (editing || store.developer.value)" class="stage-top-bar">
      <template v-if="editing">
      <div class="stage-edit-controls">
        <div class="canvas-controls history-controls">
          <VlIconButton icon="rail-undo" circular surface="transparent" :title="undoTitle" :aria-label="t('撤销')"
            :disabled="busy || (!drawingCount && !info?.canUndo)" @click="undo(); focusCanvasSurface()" />
          <VlIconButton icon="rail-redo" circular surface="transparent" :title="redoTitle" :aria-label="t('重做')"
            :disabled="busy || !!drawingCount || !info?.canRedo" @click="store.redo(); focusCanvasSurface()" />
        </div>
        <div class="canvas-controls mode-controls">
          <VlSegmentedControl v-segment-accessibility="modeOptions" class="mode-segments" surface="surface" :model-value="tool" :options="modeOptions"
            :aria-label="t('编辑工具')" @update:model-value="value => { store.setTool(value); focusCanvasSurface() }" />
        </div>
      </div>
      <div v-if="tool === 'line' || tool === 'box'" class="stage-tool-options">
        <div v-if="tool === 'line' && lineKind === 'rail'" class="canvas-controls stage-tool-option">
          <VlButton class="line-point-toggle" size="sm" shape="pill" :variant="lineControlPoint ? 'primary' : 'ghost'"
            :icon="lineControlPoint ? 'rail-node' : 'rail-station'" :aria-pressed="lineControlPoint" :aria-label="t('绘线时放置控制点')"
            :title="t('绘线时放置控制点')" @click="lineControlPoint = !lineControlPoint">
            {{ t(lineControlPoint ? '控制点' : '车站') }}
          </VlButton>
        </div>
        <div v-if="tool === 'line'" class="canvas-controls stage-tool-option">
          <ChoiceMenu shape="pill" variant="ghost" caret :label="t('绘线走线')" :caption="drawingGeometryCaption"
            :items="drawingGeometryMenuItems"
            @select="id => store.setDrawingGeometry(id as DrawingGeometryChoice)" />
        </div>
        <div v-if="tool === 'box'" class="canvas-controls stage-tool-option">
          <ChoiceMenu shape="pill" variant="ghost" caret check-role="menuitemcheckbox" :label="t('框选筛选')" :caption="t('框选筛选')"
            :items="boxFilterMenuItems"
            @select="toggleBoxFilter" />
        </div>
      </div>
      <div v-if="!mobile" class="canvas-controls snap-bar">
        <VlButton class="snap-chip snap-bar-label" variant="ghost" shape="pill" size="sm"
          :title="t('切换全部吸附')" :aria-pressed="snapEnabled" :class="{ active: snapEnabled }" @click="toggleSnap('all')">{{ t('吸附') }}</VlButton>
        <VlDivider class="bar-sep" orientation="vertical" />
        <VlButton v-for="[key, label, title] in snaps" :key="key" class="snap-chip" variant="ghost" shape="pill" size="sm"
          :class="{ active: snapEnabled && snap[key] }" :title="t(title)" :aria-label="t(title)"
          :aria-pressed="snap[key]" @click="toggleSnap(key)">{{ t(label) }}</VlButton>
        <VlButton class="snap-chip" icon="grid" variant="ghost" shape="circle" size="sm" :class="{ active: grid }"
          :title="t('显示网格')" :aria-label="t('显示网格')" :aria-pressed="grid" @click="toggleSnap('show-grid')" />
      </div>
      <div class="canvas-controls snap-menu-controls">
        <ChoiceMenu placement="bottom-end" shape="pill" variant="ghost" check-role="menuitemcheckbox" keep-open :active="snapEnabled"
          :caret="!mobile" :label="t('吸附')" :caption="t('吸附')" :items="snapMenuItems" @select="toggleSnap" />
      </div>
      <div v-if="mobile && activePlacement" class="mobile-current-tool" role="status">
        <VlButton size="sm" shape="pill" variant="secondary" icon-right="close"
          :title="t('返回选择')" :aria-label="t(activePlacement.label) + ' · ' + t('返回选择')"
          @click="store.setTool('select')">{{ t(activePlacement.label) }}</VlButton>
      </div>
      <VlDropdown v-if="tool !== 'line' && selection.length === 1 && !region" :items="selectionMenuItems" @select="item => emit('action', item.id)">
        <template #trigger="{ open }"><VlButton size="sm" shape="pill" aria-haspopup="menu" :aria-expanded="open">{{ t('选区') }}</VlButton></template>
      </VlDropdown>
      <div v-if="tool !== 'line' && (selection.length > 1 || region)" class="selection-bar-row">
        <div class="canvas-controls selection-bar" role="group" :aria-label="t('选区操作')">
          <span class="selection-count" :aria-label="t('所选对象') + ' · ' + selection.length">
            <span v-if="!mobile">{{ t('所选对象') }} · </span>{{ selection.length }}
          </span>
          <VlButton v-for="item in selectionActions" :key="item.id" size="sm" variant="ghost" shape="pill"
            :icon="'icon' in item ? item.icon : undefined"
            :aria-label="t(item.label)" :title="t(item.label)"
            :disabled="(item.id.startsWith('rotate-') && (!canRotate || busy)) ||
              (item.id === 'toolbox:align' && selection.length < 2)"
            @click="emit('action', item.id)">
            <template v-if="!mobile || !('icon' in item)" #default>{{ t(item.short) }}</template>
          </VlButton>
          <VlDropdown v-if="store.hasStackableSelection.value" :items="stackingMenuItems" @select="item => emit('action', item.id)">
            <template #trigger="{ open }"><VlButton size="sm" variant="ghost" shape="pill" aria-haspopup="menu" :aria-expanded="open" :disabled="busy">{{ t('叠放顺序') }}</VlButton></template>
          </VlDropdown>
          <VlDropdown v-if="selectionMenuItems.length" :items="selectionMenuItems" @select="item => emit('action', item.id)">
            <template #trigger="{ open }"><VlButton size="sm" variant="ghost" shape="pill" aria-haspopup="menu" :aria-expanded="open">{{ t('选区') }}</VlButton></template>
          </VlDropdown>
        </div>
      </div>
      </template>
      <CanvasDiagnostics v-if="store.developer.value" :store="store" />
    </div>
    <div v-if="map && !loading && editing && isolatedLabel" class="canvas-controls isolation-banner" role="status">
      <VlIcon name="eye" :size="14" />
      <span>{{ isolatedLabel }}</span>
      <VlButton size="xs" variant="secondary" shape="pill" :disabled="busy || !!drawingCount" @click="store.isolateLine()">{{ t('退出隔离') }}</VlButton>
    </div>
    <div v-if="map && !loading && editing && tool === 'line'" class="draft-bar">
      <output ref="draftReadout" class="draft-length" :aria-label="t('线段长度')" v-show="drawingCount > 0">—</output>
      <span v-if="!drawingCount" class="draft-hint" role="status">{{ t(mobile ? '点击画布放置起点' : '点击画布放置起点 · 右键放控制点') }}</span>
      <VlButton size="sm" :shape="mobile ? 'circle' : 'pill'" variant="ghost" :icon="mobile ? 'rail-undo' : undefined" :aria-label="t('退回一点')" :title="t('退回一点')"
        :disabled="!drawingCount || busy" @click="store.undoDrawingPoint.value?.()">{{ mobile ? '' : t('退回一点') }}</VlButton>
      <VlButton size="sm" :shape="mobile ? 'circle' : 'pill'" variant="ghost" :icon="mobile ? 'close' : undefined" :aria-label="t('取消绘线')" :title="t('取消绘线')"
        :disabled="busy" @click="store.setTool('select')">{{ mobile ? '' : t('取消绘线') }}</VlButton>
      <VlButton size="sm" shape="pill" variant="primary" :title="t('完成绘线') + ' (Enter)'"
        :disabled="drawingCount < store.minimumDrawingPoints.value || busy" @click="store.finishDrawing.value?.()">{{ t('完成绘线') }}</VlButton>
    </div>
    <div v-if="map && !loading && editing && tool === 'connect'" class="draft-bar">
      <span role="status">{{ t(connectionStart === undefined ? '点击第一个车站' : '点击第二个车站') }}</span>
      <VlButton size="sm" shape="circle" variant="ghost" icon="close" :aria-label="t('取消换乘')" :title="t('取消换乘')"
        :disabled="busy" @click="store.setTool('select')" />
    </div>
    <div v-if="map && !loading && editing && tool === 'brush'" class="draft-bar">
      <span class="draft-hint" role="status">{{ brushSourceLabel ? t('已吸取：{0} · 点击同类对象应用', brushSourceLabel) : t('点击源对象吸取样式') }}</span>
      <VlButton v-if="brushSourceLabel" size="sm" shape="pill" @click="brushSource = undefined">{{ t('重新吸取') }}</VlButton>
      <VlButton size="sm" shape="circle" variant="ghost" icon="close" :aria-label="t('退出格式刷')" :title="t('退出格式刷')"
        @click="store.setTool('select')" />
    </div>
    <div v-if="map && !loading && editing && tool === 'select' && store.multiSelect.value" class="draft-bar">
      <span role="status">{{ t('多选') }}</span>
      <VlButton size="sm" shape="circle" variant="ghost" icon="close" :aria-label="t('结束多选')" :title="t('结束多选')"
        @click="store.multiSelect.value = false" />
    </div>
    <div v-if="map && showMobileQuickTools" class="canvas-controls mobile-quick-tools" role="toolbar" :aria-label="t('快捷工具')">
      <VlButton v-for="item in mobileQuickTools" :key="item.id" size="sm" shape="pill"
        :variant="tool === item.id ? 'primary' : 'ghost'"
        :icon="item.icon" :active="tool === item.id" :aria-pressed="tool === item.id"
        :disabled="busy" @click="emit('action', tool === item.id ? 'tool:select' : 'tool:' + item.id)">{{ t(item.label) }}</VlButton>
    </div>
    <div v-if="map && !loading" class="stage-bottom-bar" role="group" :aria-label="t('视图')">
      <VlButton icon="rail-fit" shape="circle" size="sm" :title="t('显示全图') + ' (F)'" :aria-label="t('显示全图')" @click="store.fitMap" />
      <VlButton icon="rail-bookmark" shape="circle" size="sm" :variant="bookmarksOpen ? 'secondary' : 'neutral'" :title="t('视图书签')" :aria-label="t('视图书签')" :aria-expanded="bookmarksOpen"
        :active="bookmarksOpen" @click="bookmarksOpen = !bookmarksOpen; viewAngle = false" />
      <VlDivider class="bar-sep" orientation="vertical" />
      <div class="view-zoom">
        <VlButton shape="circle" size="sm" :aria-label="t('缩小')" @click="map.stepZoom(false)">−</VlButton>
        <input ref="zoomInput" type="range" class="zoom-slider" :min="zoomMin" :max="zoomMax" step="any" :aria-label="t('缩放')"
          @pointerdown="startZoomDrag" @pointerup="stopZoomDrag" @pointercancel="stopZoomDrag"
          @change="stopZoomDrag"
          @input="onZoomSliderInput">
        <VlButton shape="circle" size="sm" :aria-label="t('放大')" @click="map.stepZoom(true)">+</VlButton>
        <VlButton class="zoom-readout-btn" variant="ghost" shape="pill" size="sm"
          :title="zoomReadoutTitle" :aria-label="t('缩放比例')" @click="map.setZoom(1)">
          <output ref="zoomReadout" class="zoom-readout"></output>
        </VlButton>
      </div>
      <VlDivider class="bar-sep" orientation="vertical" />
      <VlButton shape="pill" size="sm" :variant="perspective ? 'secondary' : 'neutral'" :active="perspective" :title="t('2.5D 视图')" :aria-label="t('2.5D 视图')" :aria-pressed="perspective" @click="changeProjection">{{ perspective ? '2.5D' : '2D' }}</VlButton>
      <VlButton v-if="!mobile" icon="settings" shape="circle" size="sm" :variant="viewAngle ? 'secondary' : 'neutral'" :active="viewAngle" :title="t('视角')" :aria-label="t('视角')"
        :aria-expanded="viewAngle" @click="viewAngle = !viewAngle; bookmarksOpen = false" />
      <VlButton ref="minimapToggle" icon="rail-minimap" shape="circle" size="sm" :variant="minimap ? 'secondary' : 'neutral'" :title="t('小地图')" :aria-label="t('小地图')" :aria-pressed="minimap" :active="minimap" @click="minimap = !minimap" @keydown.esc="event => { if (minimap) closeMinimap(event) }" />
    </div>
    <Transition name="vl-fade" @before-leave="deactivatePanel">
      <VlScrollArea v-if="bookmarksOpen && !loading" class="bookmark-popover stage-fade"
        :class="{ 'above-draft': editing && (tool === 'line' || tool === 'connect' || tool === 'brush' || (tool === 'select' && store.multiSelect.value)) }"
        role="region" :aria-label="t('视图书签')">
        <div class="bookmark-content">
          <header class="bookmark-heading">
            <strong>{{ t('视图书签') }}</strong>
            <VlBadge tone="neutral" size="xs">{{ bookmarks.length }}</VlBadge>
            <VlIconButton icon="close" size="sm" surface="transparent" :aria-label="t('关闭书签')" :title="t('关闭书签')" @click="bookmarksOpen = false" />
          </header>
          <ul v-if="bookmarks.length" class="outline-list bookmark-list">
            <li v-for="(entry, index) in bookmarks" :key="index" class="bookmark-row">
              <div class="outline-row">
                <VlButton shape="rect" size="sm" class="outline-name" :title="entry.name" @click="showBookmark(entry)">{{ entry.name }}</VlButton>
                <template v-if="editing">
                  <VlIconButton icon="refresh" size="sm" surface="transparent" :disabled="busy" :title="t('更新为当前视图')" :aria-label="t('更新为当前视图')" @click="updateBookmark(index)" />
                  <VlIconButton icon="edit" size="sm" surface="transparent" :disabled="busy" :title="t('重命名书签')" :aria-label="t('重命名书签')" @click="startBookmarkRename(index, entry)" />
                  <VlIconButton icon="trash" size="sm" surface="transparent" tone="danger" :disabled="busy" :title="t('删除书签')" :aria-label="t('删除书签')" @click="deleteBookmark(index)" />
                </template>
              </div>
              <form v-if="editing && bookmarkRename?.index === index" :ref="el => renameForm = el as HTMLFormElement | undefined" class="bookmark-create" @submit.prevent="renameBookmark">
                <VlInput v-model="bookmarkRename.name" :aria-label="t('书签新名称')" maxlength="80" />
                <VlButton type="submit" size="sm" variant="primary" :disabled="busy || !bookmarkRename.name.trim()">{{ t('保存') }}</VlButton>
                <VlButton size="sm" @click="bookmarkRename = undefined">{{ t('取消') }}</VlButton>
              </form>
            </li>
          </ul>
          <VlEmptyState v-else-if="!browserBookmarks.length" compact :title="t('还没有书签')" />
          <VlAccordion v-if="browserBookmarks.length" class="panel-section" bordered :title="t('浏览器书签')" :count="browserBookmarks.length">
            <ul class="panel-section-body outline-list bookmark-list">
              <li v-for="entry in browserBookmarks" :key="entry.id" class="outline-row">
                <VlButton shape="rect" size="sm" class="outline-name" @click="showBookmark(entry, true)">{{ entry.name }}</VlButton>
              </li>
            </ul>
          </VlAccordion>
          <form v-if="editing" class="bookmark-create" @submit.prevent="saveBookmark">
            <VlInput v-model="bookmarkName" :aria-label="t('书签名称')" :placeholder="t('书签名称')" maxlength="80" />
            <VlButton type="submit" size="sm" variant="primary" :disabled="busy || !bookmarkName.trim() || bookmarks.length >= 100">{{ t('保存书签') }}</VlButton>
          </form>
          <VlAlert v-if="editing && bookmarks.length >= 100" tone="danger" role="alert">{{ t('最多保存 100 个视图书签') }}</VlAlert>
        </div>
      </VlScrollArea>
    </Transition>
    <div class="stage-view-tools">
      <VlIconButton v-if="mobile && map && !viewAngle && !bookmarksOpen && !loading" class="mobile-angle-toggle"
        icon="settings" surface="transparent" :title="t('视角')" :aria-label="t('视角')" @click="viewAngle = true" />
      <BasemapScale v-if="!loading" :store="store" />
    </div>
    <MinimapPanel v-if="map && !loading" :open="minimap" :store="store" @close="closeMinimap" @keydown.esc="closeMinimap" />
    <Transition name="vl-fade" @before-leave="deactivatePanel">
      <div v-if="map && viewAngle && !loading" ref="anglePanel" class="angle-controls stage-fade" :class="{ 'above-minimap': minimap }">
        <header class="angle-heading">
          <strong>{{ t('视角') }}</strong>
          <VlIconButton icon="close" size="sm" surface="transparent" :title="t('关闭')" :aria-label="t('关闭')" @click="viewAngle = false" />
        </header>
        <label v-for="field in visibleAngleFields" :key="field.key" class="angle-row">
          <span class="angle-row-head">{{ t(field.label) }}<output :data-angle="field.key"></output></span>
          <input type="range" :data-angle="field.key" :min="field.min" :max="field.max"
            :aria-label="t(field.label)" @input="previewAngle(field.key, field.unit, $event)"
            @change="commitAngle(field.key, $event)" @pointercancel="cancelAngleSlider">
        </label>
        <VlButton size="sm" @click="resetAngles">{{ t('重置视角') }}</VlButton>
      </div>
    </Transition>
    <div v-if="map && !loading && editing && floating && tool === 'select'" ref="pathTools" class="canvas-controls floating-path-tools"
      role="group" :aria-label="t('所选对象菜单')">
      <VlButton size="sm" shape="pill" @click="store.propertiesOpen.value = true">{{ t('属性') }}</VlButton>
      <template v-if="store.pickedInterval.value || floating.target.collection === 'paths'">
        <VlButton v-if="store.pickedInterval.value" size="sm" shape="pill" @click="store.select([{ collection: 'paths', id: floating.target.id }])">{{ t('选择整线') }}</VlButton>
        <VlButton v-if="store.pickedInterval.value" size="sm" shape="pill" @click="store.fitSelection">{{ t('缩放到所选对象') }}</VlButton>
        <VlDropdown :items="lineToolItems" @select="item => emit('action', item.id)">
          <template #trigger="{ open }"><VlButton size="sm" shape="pill" aria-haspopup="menu" :aria-expanded="open">{{ t('线路与区间') }}</VlButton></template>
        </VlDropdown>
        <template v-if="!store.pickedInterval.value && !floatingLocked">
          <VlButton size="sm" shape="pill" :active="store.adjustPath.value === floating.target.id"
            :variant="store.adjustPath.value === floating.target.id ? 'secondary' : 'neutral'"
            @click="store.adjustPath.value = store.adjustPath.value === floating.target.id ? undefined : floating.target.id">{{ t('调整') }}</VlButton>
          <VlDropdown :items="floatingLineMoreItems" @select="item => emit('action', item.id)">
            <template #trigger="{ open }"><VlButton size="sm" shape="pill" aria-haspopup="menu" :aria-expanded="open">{{ t('更多操作') }}</VlButton></template>
          </VlDropdown>
          <VlButton size="sm" shape="pill" variant="danger" :disabled="busy" @click="store.deleteSelected()">{{ t('删除') }}</VlButton>
        </template>
      </template>
      <template v-else-if="floating.target.collection === 'nodes'">
        <VlButton v-if="floatingCanEditText && !floatingLocked" size="sm" shape="pill" @click="store.editInline(floating.target)">{{ t('编辑站名') }}</VlButton>
        <VlButton v-if="!floatingLocked" size="sm" shape="pill" :disabled="busy" @click="toggleFloatingStation">
          {{ t(floatingObject?.station ? '转为控制点' : '转为车站') }}
        </VlButton>
        <VlButton v-if="!floatingLocked" size="sm" shape="pill" :disabled="busy" @click="store.turnNode(floating.target)">{{ t('转向') }}</VlButton>
        <VlButton v-if="!floatingLocked" size="sm" shape="pill" variant="danger" :disabled="busy" @click="store.deleteSelected()">{{ t('删除') }}</VlButton>
      </template>
      <template v-else>
        <VlButton v-if="floatingCanEditText && !floatingLocked" size="sm" shape="pill" @click="store.editInline(floating.target)">{{ t('编辑文字') }}</VlButton>
        <VlButton size="sm" shape="pill" @click="store.fitSelection">{{ t('定位') }}</VlButton>
        <VlButton v-if="!floatingLocked" size="sm" shape="pill" variant="danger" :disabled="busy" @click="store.deleteSelected()">{{ t('删除') }}</VlButton>
      </template>
      <template v-if="floatingCanStack">
        <VlButton size="sm" shape="pill" :disabled="busy" :title="t('上移') + ' (Ctrl / ⌘ + ])'" @click="emit('action', 'stack-up')">{{ t('上移') }}</VlButton>
        <VlButton size="sm" shape="pill" :disabled="busy" :title="t('下移') + ' (Ctrl / ⌘ + [)'" @click="emit('action', 'stack-down')">{{ t('下移') }}</VlButton>
        <VlDropdown v-if="floating.target.collection !== 'paths'" :items="stackingMenuItems" @select="item => emit('action', item.id)">
          <template #trigger="{ open }"><VlButton size="sm" shape="pill" aria-haspopup="menu" :aria-expanded="open" :disabled="busy">{{ t('叠放顺序') }}</VlButton></template>
        </VlDropdown>
      </template>
      <VlButton v-if="!store.pickedInterval.value" size="sm" shape="pill"
        :disabled="busy || (floatingLocked && !floatingOwnLock)"
        @click="store.setLocked(floating.target, !floatingOwnLock)">
        {{ t(floatingLocked ? '解锁' : '锁定') }}
      </VlButton>
    </div>
  </section>
</template>
