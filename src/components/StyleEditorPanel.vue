<script setup lang="ts">
import ColorLibrary from './ColorLibrary.vue'
import EditorTextarea from './EditorTextarea.vue'
import StyleHatchFields from './StyleHatchFields.vue'
import StyleEntryView from './style-editor/StyleEntryView.vue'
import StyleLayerStack from './style-editor/StyleLayerStack.vue'
import StylePreviewCanvas from './style-editor/StylePreviewCanvas.vue'
import { updateColor } from '@/core/colorLibrary'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  VlAccordion, VlAlert, VlBadge, VlButton, VlCard, VlDivider, VlEmptyState, VlIconButton,
  VlInput, VlPagination, VlPanel, VlSegmentedControl, VlSelect, VlSlider, VlSwitch,
} from '@valance-ui/vue'
import EditorDialog from '@/components/EditorDialog.vue'
import type { Collection, Collections, Command, Entity, JsonObject, JsonValue, ObjectRef, Page, StationStyle } from '@railability/editor-sdk'
import { sameObject, type EditorStore } from '@/core/editorStore'
import { useConfirmation } from '@/core/confirmation'
import { t, useEditorI18n } from '@/core/i18n'
import { objectLabel, options } from '@/core/labels'
import { hatchValue, normalizeHatch } from '@/core/styleHatch'

type Kind = 'pathStyles' | 'stationStyles'
type Form = 'normal' | 'interchange' | 'cluster'
interface Draft {
  kind: Kind
  initial: string
  initialValue: JsonObject
  value: JsonObject
  target?: ObjectRef
  field?: string
  id?: number
  scope: 'shared' | 'object' | 'drawing-station'
}

const { store, visible } = defineProps<{ store: EditorStore; visible: boolean }>()
const emit = defineEmits<{ close: []; package: [mode: 'import' | 'export'] }>()

const kind = ref<Kind>('pathStyles')
const appearance = ref<Form>('normal')
const draft = shallowRef<Draft>()
const stationScope = ref('stationStyleId')
const screen = ref<'entry' | 'edit'>('entry')
const selected = ref<number>()
const template = ref('solid')
const page = ref(0)
const layerIndex = ref(0)
const hiddenLayers = ref<Set<number>>(new Set())
const aspectLocked = ref(false)
let lockedRatio: number | undefined
let savedGeoDims: { width: number; height: number } | undefined
const editRefsOpen = ref(false)
const editRefFilter = ref('')
const editRefKind = ref('all')
const editRefPage = ref(1)
const error = ref('')
const svgInput = ref<HTMLInputElement>()
let svgRequest: { entry: Draft; generation: number; form: Form; index: number; replace: boolean } | undefined

const undoDraft = shallowRef<{ value: JsonObject; appearance: Form; layerIndex: number }[]>([])
const redoDraft = shallowRef<{ value: JsonObject; appearance: Form; layerIndex: number }[]>([])
let inputHistoryKey = ''
const librarySearch = ref('')
const pending = shallowRef<() => void>()
let pendingCancel: (() => void) | undefined

const { map, info, busy, styleTarget, generation } = store
const { locale } = useEditorI18n()
const confirm = useConfirmation()

const styles = computed<Page<Collections[Kind]> | null>(previous => {
  if (!visible) return previous ?? null
  return info.value && map.value ? map.value.list(kind.value, {
    limit: 70, offset: page.value * 70, text: librarySearch.value.trim() || undefined,
  }) : null
})

const templates = computed(() => {
  const catalog = store.creationCatalog.value
  return (kind.value === 'pathStyles' ? catalog?.lines : catalog?.stations)?.map(([value, label]) => ({ value, label })) ?? []
})

const dirty = computed(() => !!draft.value && draft.value.value !== draft.value.initialValue)
function hasUnsavedChanges() {
  return !!draft.value && draft.value.value !== draft.value.initialValue && JSON.stringify(draft.value.value) !== draft.value.initial
}
defineExpose({ hasUnsavedChanges })
const targetObject = computed(() => info.value && styleTarget.value ? map.value?.get(styleTarget.value) ?? null : null)
const attachField = (target: ObjectRef) => target.collection === 'paths' || target.collection === 'pathOverrides'
  ? 'styleId' : target.collection === 'nodes' ? stationScope.value : 'stationStyleId'

function put<C extends Collection>(collection: C, value: Collections[C]): Command {
  return { op: 'put', collection, value } as Command
}

const scopeLabel = computed(() => {
  const target = draft.value?.target
  if (draft.value?.scope === 'shared' || !target) return t('共享样式')
  return t(target.collection === 'paths' ? '整线样式' : target.collection === 'pathOverrides' ? '区间样式' : draft.value?.field === 'clusterStyleId' ? '站簇样式' : '所选对象样式')
})

const formLayers = computed<JsonObject[]>(() => {
  const value = draft.value?.value
  if (!value) return []
  if (draft.value?.kind === 'pathStyles' || appearance.value === 'normal') return (value.layers as JsonObject[] | undefined) ?? []
  return ((value[appearance.value] as JsonObject | undefined)?.layers as JsonObject[] | undefined) ?? []
})

const fallbackLayers = computed<JsonObject[] | undefined>(() => draft.value?.value.layers as JsonObject[] | undefined)
const current = computed(() => formLayers.value[layerIndex.value])
const pathKind = computed(() => draft.value?.kind === 'pathStyles')
const defaultLineColor = computed(() => String(targetObject.value?.color || '#e85d48'))
const canRemoveLayer = computed(() => formLayers.value.length > 1 || (!pathKind.value && appearance.value !== 'normal'))

const styleName = computed({
  get: () => String(draft.value?.value.name ?? ''),
  set: value => update('name', value, 'name'),
})

const opacityNumeric = computed(() => {
  const raw = current.value?.opacity
  const n = raw === undefined ? 1 : Number(raw)
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1
})

const opacityPercent = computed(() => Math.round(opacityNumeric.value * 100))

const isCodeShape = computed(() => {
  if (pathKind.value) return false
  const shape = String(current.value?.shape ?? '')
  return shape === 'lineCode' || shape === 'stationNumber' || shape === 'stationCode'
})

const dashPair = computed<[number, number] | null>(() => {
  if (!pathKind.value || !current.value) return null
  const parts = String(current.value.dash ?? '').trim().split(/[ ,]+/).filter(Boolean).map(Number)
  if (parts.length !== 2 || parts.some(v => !Number.isFinite(v) || v < 0)) return null
  return [parts[0], parts[1]]
})

const shapes = [
  ['ellipse', '圆 / 椭圆'], ['roundedRect', '矩形'], ['diamond', '菱形'], ['svg', 'SVG 图标'],
  ['lineCode', '线路标识'], ['stationNumber', '站点编号'], ['stationCode', '车站代码'],
] as const

const capOptions = computed(() => [
  { value: 'inherit', label: t('跟随') },
  { value: 'round', label: t('圆形') },
  { value: 'butt', label: t('平齐') },
  { value: 'square', label: t('方形') },
])

const dashPresets = [
  { label: '实线', value: '' },
  { label: '短虚线', value: '1 1' },
  { label: '长虚线', value: '2 1' },
  { label: '点划线', value: '2 1 0.5 1' },
] as const

const weightOptions = computed(() => {
  const base = [
    ['100', '100 极细'], ['200', '200 纤细'], ['300', '300 细体'], ['400', '400 常规'],
    ['500', '500 中等'], ['600', '600 半粗'], ['700', '700 粗体'], ['800', '800 特粗'], ['900', '900 黑体'],
  ] as const
  const currentWeight = String(current.value?.weight ?? '400')
  const items: { value: string; label: string }[] = base.map(([value, label]) => ({ value, label: t(label) }))
  if (currentWeight && !items.some(item => item.value === currentWeight)) {
    items.push({ value: currentWeight, label: currentWeight })
  }
  return items
})

const orientationOptions = computed(() => [
  { value: 'horizontal', label: t('横向') },
  { value: 'vertical', label: t('竖向') },
])

const alignOptions = computed(() => {
  const vertical = current.value?.textOrientation === 'vertical'
  return vertical
    ? [{ value: 'start', label: t('顶部') }, { value: 'center', label: t('居中') }, { value: 'end', label: t('底部') }]
    : [{ value: 'start', label: t('左对齐') }, { value: 'center', label: t('居中') }, { value: 'end', label: t('右对齐') }]
})

const fontPresets = ['sans-serif', 'serif', 'monospace', 'Arial', 'Microsoft YaHei', 'SimHei', 'PingFang SC', 'Noto Sans CJK SC']

const editRefKindOptions = computed(() => pathKind.value
  ? options([['all', '全部类型'], ['paths', '线路'], ['pathOverrides', '区间样式']])
  : options([['all', '全部类型'], ['nodes', '车站'], ['interchanges', '换乘']]))

const editReferences = computed(() => {
  const id = draft.value?.id
  if (!visible || screen.value !== 'edit' || !editRefsOpen.value || id === undefined || !info.value) return []
  return map.value?.inspect({ op: 'styleReferences', station: !pathKind.value, id }) ?? []
})

const editReferenceLabels = computed(() => {
  const instance = map.value
  const cache = new Map<ObjectRef, string>()
  return {
    targets: editReferences.value,
    label(target: ObjectRef) {
      let text = cache.get(target)
      if (text === undefined) {
        const item = instance?.get(target)
        text = item ? objectLabel(item as Entity, target.collection) : '#' + target.id
        cache.set(target, text)
      }
      return text
    },
  }
})

const editMatchingReferences = computed(() => {
  if (!visible || screen.value !== 'edit') return []
  const search = editRefFilter.value.trim().toLocaleLowerCase()
  const { targets, label } = editReferenceLabels.value
  return targets.filter(target => {
    if (editRefKind.value !== 'all' && target.collection !== editRefKind.value) return false
    if (!search) return true
    return String(target.id) === search || label(target).toLocaleLowerCase().includes(search)
  })
})

const editReferenceRows = computed(() => {
  const { label } = editReferenceLabels.value
  const filtered = editMatchingReferences.value
  return {
    total: filtered.length,
    items: filtered.slice((editRefPage.value - 1) * 20, editRefPage.value * 20).map(target => ({
      target, label: label(target),
    })),
  }
})

type NumericSpec = { field: string; label: string; fallback: number; min?: number; max?: number; step?: number }

function numericFieldsFor(isPath: boolean, shape: string): NumericSpec[] {
  if (isPath) {
    return [
      { field: 'width', label: '线宽', fallback: 1, min: 0.1, max: 5, step: 0.1 },
      { field: 'offset', label: '偏移', fallback: 0, min: -40, max: 40, step: 0.5 },
    ]
  }
  const isText = shape === 'lineCode' || shape === 'stationNumber' || shape === 'stationCode'
  const cluster = appearance.value === 'cluster'
  const fields: NumericSpec[] = [
    { field: 'width', label: cluster ? '横向留白' : '宽度', fallback: 26, min: 1, max: 120, step: 1 },
    { field: 'height', label: cluster ? '纵向留白' : '高度', fallback: 26, min: 1, max: 120, step: 1 },
  ]
  if (shape === 'roundedRect') fields.push({ field: 'radius', label: '圆角半径', fallback: 0, min: 0, max: 60, step: 1 })
  if (shape !== 'svg') fields.push({ field: 'strokeWidth', label: '描边宽度', fallback: 2, min: 0, max: 12, step: 0.5 })
  if (isText) fields.push({ field: 'fontSize', label: '字号', fallback: 12, min: 6, max: 48, step: 1 })
  fields.push(
    { field: 'rotation', label: '旋转角度', fallback: 0, min: -180, max: 180, step: 1 },
    { field: 'x', label: '水平偏移', fallback: 0, min: -40, max: 40, step: 1 },
    { field: 'y', label: '垂直偏移', fallback: 0, min: -40, max: 40, step: 1 },
  )
  return fields
}
const numeric = computed(() => numericFieldsFor(pathKind.value, String(current.value?.shape ?? 'ellipse')))

function numericSliderValue(field: string, fallback: number, min: number, max: number) {
  const n = Number(current.value?.[field] ?? fallback)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}

function captureLockedRatio() {
  if (!aspectLocked.value || !current.value) { lockedRatio = undefined; return }
  const w = Number(current.value.width ?? 26)
  const h = Number(current.value.height ?? 26)
  lockedRatio = Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0 ? w / h : undefined
}
watch([aspectLocked, layerIndex, appearance, () => draft.value?.id, () => draft.value?.kind], captureLockedRatio)

function setDimension(field: string, raw: string | number, typing = false) {
  const num = Number(raw)
  if (!pathKind.value && aspectLocked.value && (field === 'width' || field === 'height') && Number.isFinite(num) && num > 0 && current.value) {
    const other = field === 'width' ? 'height' : 'width'
    if (lockedRatio === undefined) captureLockedRatio()
    if (lockedRatio !== undefined && lockedRatio > 0) {
      const scaled = Math.round((field === 'width' ? num / lockedRatio : num * lockedRatio) * 100) / 100
      updateLayer({ [field]: raw, [other]: scaled }, typing ? field : '')
      return
    }
  }
  setLayer(field, raw, typing)
}

function setDashPart(index: 0 | 1, value: number) {
  const pair = dashPair.value ?? [2, 1]
  const next: [number, number] = [pair[0], pair[1]]
  next[index] = Math.round(value * 10) / 10
  setLayer('dash', `${next[0]} ${next[1]}`, true)
}

function changeShape(nextShape: string) {
  if (!current.value) return
  const prevShape = String(current.value.shape ?? 'ellipse')
  const wasCode = prevShape === 'lineCode' || prevShape === 'stationNumber' || prevShape === 'stationCode'
  const isCode = nextShape === 'lineCode' || nextShape === 'stationNumber' || nextShape === 'stationCode'
  if (!wasCode && isCode) {
    savedGeoDims = { width: Number(current.value.width ?? 26) || 26, height: Number(current.value.height ?? 26) || 26 }
    updateLayer({ shape: nextShape, width: 64, height: 20, fontSize: Number(current.value.fontSize ?? 12) || 12, fill: current.value.fill === '#ffffff' ? '#393332' : (current.value.fill ?? '#393332'), strokeWidth: 0 })
  } else if (wasCode && !isCode && nextShape !== 'svg') {
    const dims = savedGeoDims ?? { width: 26, height: 26 }
    updateLayer({ shape: nextShape, width: dims.width, height: dims.height, strokeWidth: Number(current.value.strokeWidth ?? 0) || 2 })
  } else {
    setLayer('shape', nextShape)
  }
}

function toggleLayerHidden(index: number) {
  const next = new Set(hiddenLayers.value)
  if (next.has(index)) next.delete(index)
  else next.add(index)
  hiddenLayers.value = next
}

watch(generation, () => {
  draft.value = undefined
  clearDraftHistory()
  selected.value = undefined
  pending.value = undefined
  screen.value = 'entry'
})

watch(styleTarget, (target, prev) => {
  if (!target) return
  if (sameObject(target, draft.value?.target)) { screen.value = 'edit'; return }
  navigate(() => {
    kind.value = target.collection === 'paths' || target.collection === 'pathOverrides' ? 'pathStyles' : 'stationStyles'
    selected.value = undefined
    page.value = 0
    const item = targetObject.value
    stationScope.value = 'stationStyleId'
    const reference = item && item[attachField(target)]
    if (typeof reference === 'number') selected.value = reference
    screen.value = 'entry'
    draft.value = undefined
  }, () => {
    styleTarget.value = prev ?? draft.value?.target
  })
})

watch(store.newDrawingStationStyle, () => start('new', 'drawing-station'))
watch(kind, value => { template.value = value === 'pathStyles' ? 'solid' : 'circle' })
watch(librarySearch, () => { page.value = 0 }, { flush: 'sync' })
watch(() => styles.value?.total, total => {
  if (total !== undefined) page.value = Math.min(page.value, Math.max(0, Math.ceil(total / 70) - 1))
})

function navigate(action: () => void, onCancel?: () => void) {
  if (hasUnsavedChanges()) {
    pending.value = action
    pendingCancel = onCancel
  } else {
    action()
  }
}

function cancelPending() {
  const cancel = pendingCancel
  pendingCancel = undefined
  pending.value = undefined
  cancel?.()
}

function acceptPending() {
  const action = pending.value
  pendingCancel = undefined
  pending.value = undefined
  action?.()
}

function switchKind(next: Kind) {
  if (next === kind.value) return
  navigate(() => {
    kind.value = next
    selected.value = undefined
    screen.value = 'entry'
    draft.value = undefined
    page.value = 0
    styleTarget.value = undefined
  })
}

function firstLayer(targetKind: Kind): JsonObject {
  if (targetKind === 'pathStyles') return { colorMode: 'line', width: 1, cap: 'round' }
  return { shape: 'ellipse', width: 26, height: 26, fill: '#ffffff', stroke: '#252525', strokeWidth: 2 }
}

function start(which: 'new' | 'existing' | 'template', scope: Draft['scope'] = 'shared') {
  navigate(() => {
    if (scope === 'drawing-station') kind.value = 'stationStyles'
    let value: JsonObject
    const id = which === 'existing' ? selected.value : undefined
    const existing = id !== undefined && (kind.value === 'stationStyles'
      ? map.value?.inspect({ op: 'stationStyleDraft', id })
      : map.value?.get({ collection: 'pathStyles', id }))
    if (existing) value = structuredClone(existing)
    else {
      const recipe = which === 'template' ? map.value?.inspect({
        op: 'styleRecipe', station: kind.value === 'stationStyles', key: template.value,
      }) : undefined
      value = recipe ? { ...recipe, name: '' } : { name: '', layers: [firstLayer(kind.value)] }
    }
    if (existing && scope === 'object') {
      delete value.id
      delete value.locked
      value.name = String(value.name || t('样式')) + ' · ' + t('副本')
    }
    const target = styleTarget.value
    const field = target ? attachField(target) : undefined
    appearance.value = field === 'clusterStyleId' ? 'cluster' : target?.collection === 'interchanges' ? 'interchange' : 'normal'
    draft.value = { kind: kind.value, value, initial: JSON.stringify(value), initialValue: value, id: scope === 'shared' ? id : undefined, target, field, scope }
    clearDraftHistory()
    hiddenLayers.value = new Set()
    editRefsOpen.value = false
    editRefFilter.value = ''
    editRefKind.value = 'all'
    editRefPage.value = 1
    screen.value = 'edit'
    layerIndex.value = 0
    error.value = ''
  })
}

function clearDraftHistory() {
  undoDraft.value = []
  redoDraft.value = []
  inputHistoryKey = ''
}

function replaceValue(value: JsonObject, input = '') {
  if (!draft.value || draft.value.value === value) return
  if (!input || inputHistoryKey !== input) {
    undoDraft.value = [...undoDraft.value.slice(-99), { value: draft.value.value, appearance: appearance.value, layerIndex: layerIndex.value }]
  }
  redoDraft.value = []
  inputHistoryKey = input
  draft.value = { ...draft.value, value }
}

function stepHistory(direction: 'undo' | 'redo') {
  if (!draft.value) return
  const from = direction === 'undo' ? undoDraft : redoDraft
  const to = direction === 'undo' ? redoDraft : undoDraft
  const entry = from.value.at(-1)
  if (!entry) return
  to.value = [...to.value, { value: draft.value.value, appearance: appearance.value, layerIndex: layerIndex.value }]
  from.value = from.value.slice(0, -1)
  appearance.value = entry.appearance
  draft.value = { ...draft.value, value: entry.value }
  layerIndex.value = Math.min(entry.layerIndex, Math.max(0, formLayers.value.length - 1))
  hiddenLayers.value = new Set()
  inputHistoryKey = ''
  error.value = ''
}

function editKey(event: KeyboardEvent) {
  if (!draft.value || screen.value !== 'edit') return
  const key = event.key.toLowerCase()
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || key === 'y') &&
      !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
    event.preventDefault()
    event.stopPropagation()
    stepHistory(event.shiftKey || key === 'y' ? 'redo' : 'undo')
  }
}

function duplicateLayer() {
  if (!current.value) return
  const copy = structuredClone(current.value)
  const list = [...formLayers.value]
  const at = layerIndex.value
  list.splice(at + 1, 0, copy)
  setLayers(list)
  hiddenLayers.value = new Set([...hiddenLayers.value].map(i => (i > at ? i + 1 : i)))
  layerIndex.value++
}

function addLayer() {
  const layers = formLayers.value
  setLayers([...layers, firstLayer(kind.value)])
  layerIndex.value = layers.length
}

function addNumberLayer() {
  const list = [...formLayers.value, {
    shape: 'stationNumber', width: 22, height: 22, fontSize: 11, weight: 700,
    fillMode: 'custom', fill: '#252525', strokeMode: 'none', strokeWidth: 0,
  }]
  setLayers(list)
  layerIndex.value = list.length - 1
}

function reorder(from: number, to: number) {
  if (to < 0 || to >= formLayers.value.length || from === to) return
  const layers = [...formLayers.value]
  layers.splice(to, 0, layers.splice(from, 1)[0])
  setLayers(layers)
  hiddenLayers.value = new Set([...hiddenLayers.value].map(i => {
    if (i === from) return to
    if (from < to && i > from && i <= to) return i - 1
    if (from > to && i >= to && i < from) return i + 1
    return i
  }))
  layerIndex.value = to
}

async function removeLayer() {
  if (!canRemoveLayer.value) return
  if (!await confirm({ title: t('删除所选样式图层？'), accept: t('删除'), danger: true })) return
  const removed = layerIndex.value
  const layers = formLayers.value.filter((_, i) => i !== removed)
  if (layers.length === 0 && draft.value && appearance.value !== 'normal') {
    const value = { ...draft.value.value }
    delete value[appearance.value]
    replaceValue(value)
    hiddenLayers.value = new Set()
  } else {
    setLayers(layers)
    hiddenLayers.value = new Set([...hiddenLayers.value].filter(i => i !== removed).map(i => (i > removed ? i - 1 : i)))
  }
  layerIndex.value = Math.max(0, removed - 1)
}

async function setAsDefaultStyle() {
  if (selected.value === undefined) return
  const field = kind.value === 'pathStyles' ? 'defaultLineStyleId' : 'defaultStationStyleId'
  const id = selected.value
  await store.perform(async instance => {
    const settings = { ...instance.getRoot('settings'), [field]: id }
    await instance.edit([{ op: 'root', root: 'settings', value: settings }])
  })
}

async function pruneUnusedStyles() {
  const instance = map.value
  if (!instance || !styles.value?.items.length) return
  const station = kind.value === 'stationStyles'
  const unused = styles.value.items.filter(item =>
    !item.locked && instance.inspect({ op: 'styleReferences', station, id: item.id }).length === 0,
  )
  if (!unused.length) return
  const ok = await confirm({
    title: t('清理未使用的样式？'),
    description: t('将删除 {0} 个未被引用的样式（支持撤销）', unused.length),
    accept: t('清理'),
    danger: true,
  })
  if (!ok) return
  await store.perform(cur => cur.edit(unused.map(item => ({ op: 'remove' as const, target: { collection: kind.value, id: item.id } }))))
  if (selected.value !== undefined && unused.some(item => item.id === selected.value)) selected.value = undefined
}

function resetAppearanceVariant() {
  if (!draft.value || pathKind.value || appearance.value === 'normal') return
  const next = { ...draft.value.value }
  delete next[appearance.value]
  replaceValue(next)
  layerIndex.value = 0
}

function update(key: string, value: JsonValue, input = '') {
  if (draft.value) replaceValue({ ...draft.value.value, [key]: value }, input)
}

function setLayers(layers: JsonObject[], input = '') {
  const form = appearance.value
  if (pathKind.value || form === 'normal') update('layers', layers, input)
  else update(form, { ...(draft.value?.value[form] as JsonObject | undefined), layers }, input)
}

function updateLayer(fields: JsonObject, group = '') {
  setLayers(formLayers.value.map((layer, i) => i === layerIndex.value ? { ...layer, ...fields } : layer),
    group ? appearance.value + '/' + layerIndex.value + '/' + group : '')
}

function setLayer(field: string, value: JsonValue, typing = false) {
  updateLayer(field === 'svg' ? { svg: value, assetId: undefined } : { [field]: value }, typing ? field : '')
}

function setHatch(value?: JsonObject, field?: string) {
  updateLayer({ hatch: value }, field && 'hatch/' + field)
}

function chooseSvg(replace: boolean) {
  if (!draft.value || pathKind.value || busy.value || (replace && current.value?.shape !== 'svg')) return
  svgRequest = { entry: draft.value, generation: generation.value, form: appearance.value, index: layerIndex.value, replace }
  svgInput.value?.click()
}

async function importSvg(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const request = svgRequest
  svgRequest = undefined
  if (!file || !request) return
  try {
    if (file.size > 256 * 1024) throw new Error(t('SVG 文件不能超过 256 KiB'))
    const text = await file.text()
    if (generation.value !== request.generation || screen.value !== 'edit' || store.panel.value !== 'styles' || !map.value) return
    if (draft.value !== request.entry || appearance.value !== request.form || layerIndex.value !== request.index) {
      throw new Error(t('编辑内容已变化，请重新上传 SVG'))
    }
    const { svg, width, height } = map.value.inspect({ op: 'stationStyleSvg', svg: text, locale: locale.value })
    if (request.replace) updateLayer({ svg, assetId: undefined })
    else {
      setLayers([{ ...firstLayer('stationStyles'), shape: 'svg', svg, width, height, strokeWidth: 0 }, ...formLayers.value])
      hiddenLayers.value = new Set([...hiddenLayers.value].map(i => i + 1))
      layerIndex.value = 0
    }
    error.value = ''
  } catch (reason) {
    if (generation.value === request.generation && screen.value === 'edit' && store.panel.value === 'styles') {
      error.value = reason instanceof Error ? reason.message : String(reason)
    }
  }
}

function invalidNumber(key: string, input: JsonValue | undefined) {
  if (input === undefined) return false
  const number = Number(input)
  return input === '' || input === null || (typeof input === 'string' && !input.trim()) || !Number.isFinite(number) ||
    (['width', 'height', 'radius', 'strokeWidth', 'opacity', 'fontSize', 'weight'].includes(key) && number < 0) ||
    (key === 'opacity' && number > 1)
}

function validated() {
  const value = structuredClone(draft.value!.value)
  if (!String(value.name ?? '').trim()) throw new Error(t('请输入样式名称'))
  const normal = value.layers as JsonObject[]
  const variants = ['interchange', 'cluster'].flatMap(key => {
    const form = value[key] as JsonObject | undefined
    return (form?.layers as JsonObject[] | undefined) ?? []
  })
  for (const layer of [...normal, ...variants]) {
    const checkFields = [
      ...numericFieldsFor(pathKind.value, String(layer.shape ?? 'ellipse')).map(spec => [spec.field, spec.label] as const),
      ['opacity', '不透明度'] as const,
      ...(!pathKind.value ? [['weight', '字重'] as const] : []),
    ]
    for (const [key, label] of checkFields) {
      const input = layer[key]
      if (input === undefined) continue
      if (invalidNumber(key, input)) {
        throw new Error(t('请输入有效数值') + ' · ' + t(label))
      }
      layer[key] = Number(input)
    }
    const hatch = hatchValue(layer.hatch)
    if (hatch) {
      const normalized = normalizeHatch(hatch)
      if (!normalized) throw new Error(t('请检查线条图案的尺寸、不透明度和角度'))
      layer.hatch = normalized
    }
    if (layer.shape === 'svg') {
      if (typeof layer.assetId === 'string') delete layer.svg
      else {
        const svg = map.value?.inspect({ op: 'stationStyleSvg', svg: String(layer.svg ?? ''), locale: locale.value })
        if (!svg) throw new Error(t('无法读取有效的 SVG 文件'))
        layer.svg = svg.svg
      }
    }
  }
  return value
}

async function save() {
  const entry = draft.value
  if (!entry) return
  try {
    const value = validated()
    const result = await store.perform(async instance => {
      const id = entry.id ?? instance.getInfo().nextId
      const commands: Command[] = [put(entry.kind, { ...value, id } as StationStyle)]
      if (entry.target && entry.field && entry.scope === 'object') {
        const object = instance.get(entry.target)
        if (!object) throw new Error(t('对象已不存在'))
        const next = { ...object, [entry.field]: id }
        if (entry.field === 'stationStyleId' && entry.target.collection === 'nodes') delete next.marker
        commands.push(put(entry.target.collection, next))
      }
      await instance.edit(commands)
      return id
    })
    if (result === undefined) { error.value = store.error.value; return }
    draft.value = undefined
    clearDraftHistory()
    selected.value = result
    error.value = ''
    screen.value = 'entry'
    if (entry.scope === 'drawing-station') {
      store.stationStyle.value = result
      emit('close')
      if (store.tool.value === 'line' || store.tool.value === 'station') store.propertiesOpen.value = true
    }
  } catch (reason) { error.value = reason instanceof Error ? reason.message : String(reason) }
}
</script>

<template>
  <VlPanel hide-header class="editor-panel style-panel" :aria-label="t('样式')" @keydown="editKey" @focusout="inputHistoryKey = ''">
    <template #toolbar>
      <header class="panel-heading">
        <VlButton v-if="screen === 'edit'" size="xs" icon="arrow-left" @click="screen = 'entry'">{{ t('返回') }}</VlButton>
        <div class="style-header-title">
          <strong>{{ t(screen === 'edit' ? scopeLabel : '样式') }}</strong>
          <VlBadge v-if="screen === 'edit' && dirty" tone="warning" size="sm">{{ t('未保存') }}</VlBadge>
        </div>
        <VlIconButton icon="close" size="sm" surface="transparent" :title="t('关闭')" :aria-label="t('关闭')" @click="emit('close')" />
      </header>
    </template>

    <div class="panel-body-content field-stack">
      <VlSegmentedControl v-if="screen === 'entry'" class="style-type-seg" :model-value="kind"
        :options="[{ value: 'pathStyles', label: t('线路样式') }, { value: 'stationStyles', label: t('车站样式') }]"
        full-width surface="activity" :aria-label="t('样式')" @update:model-value="switchKind($event as Kind)" />

      <Transition :name="screen === 'edit' ? 'vl-slide-fade-h-next' : 'vl-slide-fade-h-prev'" mode="out-in">
        <StyleEntryView v-if="screen === 'entry'" key="entry"
          :store="store"
          :visible="visible"
          :kind="kind"
          :styles="styles"
          :templates="templates"
          :selected="selected"
          :template="template"
          :library-search="librarySearch"
          :page="page"
          :station-scope="stationScope"
          :has-draft="!!draft"
          :draft-dirty="dirty"
          :draft-name="styleName"
          :style-target="styleTarget"
          :target-object="targetObject"
          :busy="busy"
          @update:selected="selected = $event"
          @update:template="template = $event"
          @update:library-search="librarySearch = $event"
          @update:page="page = $event"
          @update:station-scope="stationScope = $event"
          @resume-draft="screen = 'edit'"
          @start="(which, scope) => start(which, scope)"
          @set-default="setAsDefaultStyle"
          @prune-unused="pruneUnusedStyles"
          @package="emit('package', $event)" />

        <div v-else-if="draft" key="edit" class="field-stack style-edit-view">
          <div class="style-preview-sticky">
            <StylePreviewCanvas
              :visible="visible && screen === 'edit'"
              :path-kind="pathKind"
              :layers="formLayers"
              :fallback-layers="fallbackLayers"
              :hidden-indices="hiddenLayers"
              :active-index="layerIndex"
              :draw-base="draft.value.noBase !== true"
              :default-line-color="defaultLineColor"
              :canvas-background="store.canvasBackground.value ?? '#ffffff'"
              :map="map"
              :can-undo="undoDraft.length > 0"
              :can-redo="redoDraft.length > 0"
              :has-current="!!current"
              @update:active-index="layerIndex = $event"
              @apply-offsets="updateLayer($event)"
              @undo="stepHistory('undo')"
              @redo="stepHistory('redo')"
              @reset-position="updateLayer(pathKind ? { offset: 0 } : { x: 0, y: 0 })" />
          </div>

          <VlCard class="style-section-card" padding="sm" bordered>
            <VlInput v-model="styleName" :label="t('样式名称')" :placeholder="t('输入样式名称')" />
            <VlSwitch v-if="pathKind" :model-value="draft.value.noBase !== true" :label="t('显示底线')"
              @update:model-value="update('noBase', !$event)" />
            <template v-else>
              <VlSegmentedControl v-model="appearance" size="sm" full-width surface="activity" :aria-label="t('车站样式')"
                :options="[{ value: 'normal', label: t('普通站') }, { value: 'interchange', label: t('换乘站') }, { value: 'cluster', label: t('站簇') }]"
                @update:model-value="layerIndex = 0; hiddenLayers = new Set()" />
              <VlButton v-if="appearance !== 'normal' && formLayers.length" size="xs" variant="ghost" icon="reset"
                @click="resetAppearanceVariant">{{ t('重置为跟随普通站') }}</VlButton>
            </template>
          </VlCard>

          <StyleLayerStack
            :layers="formLayers"
            :active-index="layerIndex"
            :hidden-indices="hiddenLayers"
            :path-kind="pathKind"
            :default-color="defaultLineColor"
            :busy="busy"
            :can-remove="canRemoveLayer"
            @update:active-index="layerIndex = $event"
            @toggle-hidden="toggleLayerHidden"
            @add="addLayer"
            @add-number="addNumberLayer"
            @add-svg="chooseSvg(false)"
            @duplicate="duplicateLayer"
            @remove="removeLayer"
            @reorder="reorder" />
          <input v-if="!pathKind" ref="svgInput" type="file" accept=".svg,image/svg+xml" hidden @change="importSvg">

          <VlEmptyState v-if="!current" compact :title="t('跟随普通站样式')" />
          <template v-else>
            <VlCard class="style-section-card" padding="sm" bordered>
              <div class="style-section-head">
                <span class="style-section-title">{{ t('外观与颜色') }}</span>
                <VlBadge tone="neutral" size="sm">{{ t('图层') }} {{ layerIndex + 1 }}</VlBadge>
              </div>
              <template v-if="pathKind">
                <VlSelect :model-value="String(current.colorMode || 'custom')" :label="t('颜色来源')"
                  :options="options([['line', '线路颜色'], ['background', '背景颜色'], ['custom', '自定义']])"
                  @update:model-value="setLayer('colorMode', $event)" />
                <div v-if="!current.colorMode || current.colorMode === 'custom'" class="style-color-row">
                  <VlInput :model-value="String(current.color ?? '#252525')" :label="t('颜色')" placeholder="#252525"
                    @update:model-value="setLayer('color', $event, true)" @change="updateColor(String(current.color || '#252525'))" />
                  <input :value="/^#[0-9a-fA-F]{6}$/.test(String(current.color || '')) ? String(current.color) : '#252525'" type="color"
                    :aria-label="t('颜色') + ' · ' + t('取色')" @change="updateColor(($event.target as HTMLInputElement).value)"
                    @input="setLayer('color', ($event.target as HTMLInputElement).value)">
                </div>
                <ColorLibrary v-if="!current.colorMode || current.colorMode === 'custom'"
                  :value="String(current.color || '#252525')" @pick="setLayer('color', $event); updateColor($event)" />
                <VlDivider />
                <VlInput :model-value="String(current.dash ?? '')" :label="t('自定义虚线')" placeholder="2 1"
                  @update:model-value="setLayer('dash', $event, true)" />
                <div class="style-dash-presets" role="group" :aria-label="t('常用虚线')">
                  <VlButton v-for="preset in dashPresets" :key="preset.label" size="xs" variant="ghost"
                    :active="String(current.dash ?? '').trim() === preset.value"
                    @click="setLayer('dash', preset.value)">{{ t(preset.label) }}</VlButton>
                </div>
                <div v-if="dashPair" class="style-dash-sliders">
                  <VlSlider :model-value="Math.min(12, dashPair[0])" :min="0.1" :max="12" :step="0.1"
                    :label="t('实段长度') + ' · ' + dashPair[0]" @update:model-value="setDashPart(0, Number($event))" />
                  <VlSlider :model-value="Math.min(12, dashPair[1])" :min="0.1" :max="12" :step="0.1"
                    :label="t('空白间隔') + ' · ' + dashPair[1]" @update:model-value="setDashPart(1, Number($event))" />
                </div>
                <div class="style-field-group">
                  <span class="style-field-label">{{ t('端点') }}</span>
                  <VlSegmentedControl :model-value="String(current.cap || 'round')" size="sm" full-width surface="activity"
                    :aria-label="t('端点')" :options="capOptions" @update:model-value="setLayer('cap', $event)" />
                </div>
              </template>
              <template v-else>
                <VlSelect :model-value="String(current.shape)" :label="t('站点外形')" :options="options(shapes)"
                  @update:model-value="changeShape(String($event))" />
                <template v-if="current.shape === 'svg'">
                  <VlButton size="xs" icon="upload" :disabled="busy" @click="chooseSvg(true)">{{ t('替换 SVG') }}</VlButton>
                  <EditorTextarea label="SVG" :rows="3" :model-value="String(current.svg || '')"
                    @update:model-value="setLayer('svg', $event, true)" />
                </template>
                <template v-else v-for="([key, label, fallback], groupIdx) in ([['fill', isCodeShape ? '文字颜色' : '填充', '#ffffff'], ['stroke', '描边', '#252525']] as const)" :key="key">
                  <VlDivider v-if="groupIdx > 0" />
                  <VlSelect :model-value="String(current[key + 'Mode'] || 'custom')" :label="t(label) + ' · ' + t('颜色来源')"
                    :options="options([['custom', '自定义'], ['line', '线路颜色'], ['split', '线路分色'], ['none', '不绘制']])"
                    @update:model-value="setLayer(key + 'Mode', $event)" />
                  <div v-if="!current[key + 'Mode'] || current[key + 'Mode'] === 'custom'" class="style-color-row">
                    <VlInput :model-value="String(current[key] ?? fallback)" :label="t(label)" :placeholder="fallback"
                      @update:model-value="setLayer(key, $event, true)" @change="updateColor(String(current[key] || fallback))" />
                    <input :value="/^#[0-9a-fA-F]{6}$/.test(String(current[key] || '')) ? String(current[key]) : fallback" type="color"
                      :aria-label="t(label) + ' · ' + t('取色')" @change="updateColor(($event.target as HTMLInputElement).value)"
                      @input="setLayer(key, ($event.target as HTMLInputElement).value)">
                  </div>
                  <ColorLibrary v-if="!current[key + 'Mode'] || current[key + 'Mode'] === 'custom'"
                    :value="String(current[key] || fallback)" @pick="setLayer(key, $event); updateColor($event)" />
                </template>
              </template>
            </VlCard>

            <VlCard v-if="isCodeShape" class="style-section-card" padding="sm" bordered>
              <div class="style-section-head">
                <span class="style-section-title">{{ t('文字排版') }}</span>
              </div>
              <VlInput :model-value="String(current.font ?? '')" :label="t('字体')" :placeholder="t('跟随默认')"
                list="style-font-presets" @update:model-value="setLayer('font', $event, true)" />
              <datalist id="style-font-presets">
                <option v-for="font in fontPresets" :key="font" :value="font" />
              </datalist>
              <VlSelect :model-value="String(current.weight ?? '400')" :label="t('字重')" :options="weightOptions"
                @update:model-value="setLayer('weight', Number($event))" />
              <div class="style-field-group">
                <span class="style-field-label">{{ t('排列方向') }}</span>
                <VlSegmentedControl :model-value="String(current.textOrientation || 'horizontal')" size="sm" full-width surface="activity"
                  :aria-label="t('排列方向')" :options="orientationOptions"
                  @update:model-value="setLayer('textOrientation', $event)" />
              </div>
              <div class="style-field-group">
                <span class="style-field-label">{{ t('文字对齐') }}</span>
                <VlSegmentedControl :model-value="String(current.align || 'center')" size="sm" full-width surface="activity"
                  :aria-label="t('文字对齐')" :options="alignOptions"
                  @update:model-value="setLayer('align', $event)" />
              </div>
            </VlCard>

            <VlCard class="style-section-card" padding="sm" bordered>
              <div class="style-section-head">
                <span class="style-section-title">{{ t('尺寸与位置') }}</span>
                <VlIconButton v-if="!pathKind" size="xs" :icon="aspectLocked ? 'rail-lock' : 'rail-unlock'"
                  :active="aspectLocked" :aria-pressed="aspectLocked"
                  :title="t(aspectLocked ? '解除宽高比锁定' : '锁定宽高比')" :aria-label="t(aspectLocked ? '解除宽高比锁定' : '锁定宽高比')"
                  @click="aspectLocked = !aspectLocked" />
              </div>
              <div class="style-numeric-stack">
                <div v-for="spec in numeric" :key="spec.field" class="style-numeric-row">
                  <VlInput :model-value="String(current[spec.field] ?? spec.fallback)" :label="t(spec.label)" inputmode="decimal"
                    :error="invalidNumber(spec.field, current[spec.field]) ? t('请输入有效数值') : undefined"
                    @update:model-value="setDimension(spec.field, $event, true)" />
                  <VlSlider v-if="spec.min !== undefined && spec.max !== undefined" class="compact-slider"
                    :model-value="numericSliderValue(spec.field, spec.fallback, spec.min, spec.max)"
                    :min="spec.min" :max="spec.max" :step="spec.step ?? 1"
                    :aria-label="t(spec.label) + ' · ' + t('滑杆')"
                    @update:model-value="setDimension(spec.field, Number($event), true)" />
                </div>
              </div>
              <VlDivider />
              <VlSlider :model-value="opacityPercent" :min="0" :max="100" :step="5"
                :label="t('不透明度') + ' · ' + opacityPercent + '%'"
                @update:model-value="setLayer('opacity', Math.round(Number($event)) / 100, true)" />
            </VlCard>

            <VlCard v-if="pathKind" class="style-section-card" padding="sm" bordered>
              <div class="style-section-head">
                <span class="style-section-title">{{ t('线条图案') }}</span>
              </div>
              <StyleHatchFields :key="layerIndex" :hatch="hatchValue(current.hatch)" @change="setHatch" />
            </VlCard>
          </template>

          <VlAccordion v-if="draft.id !== undefined" v-model="editRefsOpen" class="panel-section" bordered
            :title="t('使用此样式的对象')" :count="editRefsOpen ? editReferences.length : undefined">
            <div v-if="editRefsOpen" class="panel-section-body field-stack">
              <div class="style-ref-filters">
                <VlInput v-model="editRefFilter" :aria-label="t('搜索引用对象')" :placeholder="t('搜索引用对象')" prefix-icon="search" clearable />
                <VlSelect v-model="editRefKind" :aria-label="t('按对象类型筛选')" :options="editRefKindOptions" />
              </div>
              <VlEmptyState v-if="!editReferenceRows.items.length" compact :title="t('没有匹配的引用对象')" />
              <ul v-else class="outline-list">
                <li v-for="{ target, label } in editReferenceRows.items" :key="target.collection + target.id" class="outline-row">
                  <VlButton size="sm" shape="rect" class="outline-name" :title="label" @click="store.locate(target, true)">
                    <span class="outline-label">{{ label }}</span>
                  </VlButton>
                </li>
              </ul>
              <VlPagination v-if="editReferenceRows.total > 20" v-model:page="editRefPage"
                :total-pages="Math.ceil(editReferenceRows.total / 20)" :max-visible="3" />
            </div>
          </VlAccordion>

          <VlAlert v-if="error" tone="danger" icon="alert-circle" role="alert">{{ error }}</VlAlert>
        </div>
      </Transition>
    </div>

    <template #footer>
      <footer v-if="screen === 'edit'" class="panel-footer button-row">
        <VlButton size="sm" variant="primary" icon="check" :disabled="busy" @click="save">{{ t('保存样式') }}</VlButton>
        <VlButton size="sm" @click="navigate(() => { draft = undefined; clearDraftHistory(); screen = 'entry' })">{{ t('取消') }}</VlButton>
      </footer>
    </template>

    <EditorDialog :open="!!pending" :title="t('放弃未保存的修改？')" @close="cancelPending">
      <template #footer>
        <VlButton @click="cancelPending">{{ t('继续编辑') }}</VlButton>
        <VlButton variant="danger" @click="acceptPending">{{ t('放弃修改') }}</VlButton>
      </template>
    </EditorDialog>
  </VlPanel>
</template>
