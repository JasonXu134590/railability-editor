<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { VlAccordion, VlAlert, VlBadge, VlButton, VlEmptyState, VlIcon, VlIconButton, VlInput, VlPagination, VlPanel, VlSelect, VlSlider, VlSwitch } from '@valance-ui/vue'
import EditorTextarea from './EditorTextarea.vue'
import type { EditorEdit, EditorWorkerResults, JsonObject, MapPath, ObjectRef, PathGeometry, PathOverride, WorkbenchEdit } from '@railability/editor-sdk'
import { useConfirmation } from '@/core/confirmation'
import type { EditorStore } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { drawingGeometries, objectLabel, options } from '@/core/labels'
import ToolboxChoices from './ToolboxChoices.vue'
import ToolboxSection from './ToolboxSection.vue'
import { ToolboxWorkerClient, type ToolboxResponse } from '@/core/toolboxWorker'

const { store, visible = true } = defineProps<{ store: EditorStore; visible?: boolean }>()
const emit = defineEmits<{ close: []; 'focus-map': [] }>()
const confirm = useConfirmation()
const { locale } = useEditorI18n()
const { map, info, generation, selection, busy, primary, history, historyIndex, workbenchPreview } = store

const definitions = [
  ['align', '对齐与分布', '对象与站名', 'list', '对齐、分布或等距整理所选对象'],
  ['labels', '站名排版', '对象与站名', 'rail-text', '批量调整站名偏移、排列与字号'],
  ['replace', '查找替换', '对象与站名', 'search', '查找并批量替换主、副文本'],
  ['names', '地名生成', '对象与站名', 'compass', '生成地名列表或为所选车站命名'],
  ['pinyin', '站名拼音', '对象与站名', 'tag', '为所选车站生成拼音副站名'],
  ['worksheet', '站序工作表', '线路与区间', 'doc', '按站序快速编辑整线主副站名'],
  ['spacing', '等距整理', '线路与区间', 'sliders', '沿线路或区间等距排列车站'],
  ['geometry', '区间走线', '线路与区间', 'rail-line', '批量调整区间走线方式与圆角'],
  ['mileage', '里程与票价', '线路与区间', 'rail-locate', '设置区间里程与票价计算规则'],
  ['routes', '路线查询', '查询与检查', 'rail-connect', '按起终点、途经与分组查询路线'],
  ['audit', '项目检查', '查询与检查', 'alert-circle', '检查命名、连接、引用与里程问题'],
  ['history', '撤销历史', '查询与检查', 'rail-undo', '查看编辑记录并快速撤销或重做'],
] as const
const toolGroups = ['对象与站名', '线路与区间', '查询与检查'] as const
type Tool = typeof definitions[number][0]
const lineTools = ['worksheet', 'spacing', 'geometry'] as const
type LineTool = typeof lineTools[number]
type PreviewTool = LineTool | 'align' | 'labels'
const active = ref<Tool>()
const toolSearch = ref('')
const toolSearchInput = ref<InstanceType<typeof VlInput>>()
const shownGroups = computed(() => {
  const query = toolSearch.value.trim().toLocaleLowerCase(locale.value)
  return toolGroups.map(group => ({
    group,
    items: definitions.filter(([, label, section, , description]) => section === group &&
      (!query || [label, section, description].some(text => t(text).toLocaleLowerCase(locale.value).includes(query)))),
  })).filter(group => group.items.length)
})
const title = computed(() => t(definitions.find(([key]) => key === active.value)?.[1] ?? '工具箱'))
const nativeTools = ['names', 'pinyin', 'mileage', 'routes'] as const
type NativeTool = typeof nativeTools[number]
const native = computed<NativeTool | undefined>(() => nativeTools.find(tool => tool === active.value))
const align = ref('left')
const layout = ref('horizontal')
const x = ref('0')
const y = ref('0')
const find = ref('')
const replacement = ref('')
const scope = ref('all')
const searchSide = ref('both')
const exact = ref(false)
const resultPage = ref(0)
const line = ref<number>()
const linePage = ref(0)
const lineSearch = ref('')
watch(lineSearch, () => { linePage.value = 0 }, { flush: 'sync' })
const start = ref('1')
const end = ref('')
const fixed = ref('')
const geometry = shallowRef<PathGeometry>({ kind: 'auto' })
const geometryNumbers = reactive<Record<string, string>>({})
const geometryKind = computed({
  get: () => geometry.value.kind ?? 'auto',
  set: (kind: PathGeometry['kind']) => {
    if (kind === geometry.value.kind) return
    setGeometry({ kind })
  },
})
const corners = ref('')
type WorksheetNames = [string, string]
type WorksheetDraft = { before: WorksheetNames; after: WorksheetNames }
const worksheet = reactive<Record<number, Record<number, WorksheetDraft>>>({})
const worksheetPage = ref(0)
const worksheetChangedCount = ref(0)
const localError = reactive<Partial<Record<Tool, string>>>({})
const pendingEdit = shallowRef<WorkbenchEdit>()
const replacePreview = shallowRef<{ revision: number; key: string; rows: EditorWorkerResults['replace'] }>()
const auditResult = shallowRef<{ revision: number; rows: EditorWorkerResults['audit'] }>()
const queryController = shallowRef<AbortController>()
const queryTool = ref<Tool>()
const lineList = computed(() => visible && lineTools.some(key => key === active.value) && info.value && map.value ? map.value.inspect({
  op: 'outline', collection: 'paths', kind: 'rail', text: lineSearch.value.trim(), limit: 80, offset: linePage.value * 80,
}) : null)
const currentLine = computed(() => visible && info.value && line.value !== undefined ? map.value?.get({ collection: 'paths', id: line.value }) : null)
const range = computed(() => {
  const first = Number(start.value) - 1
  const last = Number(end.value) - 1
  const count = currentLine.value?.nodeIds.length ?? 0
  if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && first >= 0 && last >= first && last < count) {
    return { start: first, end: last }
  }
})
const fullRange = computed(() => range.value?.start === 0 && range.value.end + 1 === currentLine.value?.nodeIds.length)
const worksheetIds = computed(() => active.value === 'worksheet' && range.value && currentLine.value
  ? [...new Set(currentLine.value.nodeIds.slice(range.value.start, range.value.end + 1))] : [])
const worksheetScope = computed(() => new Set(worksheetIds.value))
watch(worksheetScope, scope => {
  let count = 0
  for (const id of Object.keys(worksheet[line.value ?? -1] ?? {})) {
    if (scope.has(Number(id))) count++
  }
  worksheetChangedCount.value = count
}, { flush: 'sync' })
const lineOptions = computed(() => {
  const items = lineList.value?.items ?? []
  const chosen = currentLine.value
  const lines = chosen && !items.some(item => item.id === chosen.id) ? [chosen, ...items] : items
  return lines.map(item => ({ value: item.id, label: objectLabel(item, 'paths') }))
})
const currentNodes = computed(() => {
  const instance = map.value
  return worksheetIds.value.slice(worksheetPage.value * 35, (worksheetPage.value + 1) * 35)
    .map(id => ({ id, node: instance?.get({ collection: 'nodes', id }) }))
})
const status = reactive<Record<NativeTool, { running: boolean; error: string }>>({
  names: { running: false, error: '' }, pinyin: { running: false, error: '' },
  mileage: { running: false, error: '' }, routes: { running: false, error: '' },
})
const inputs = reactive<Record<NativeTool, Record<string, string>>>({
  names: { theme: '城市', language: '中英文', count: '12', 'name-length': 'any', 'name-avoid': 'yes' },
  pinyin: { mode: 'readable' }, mileage: {}, routes: { 'route-metric': 'balanced', 'route-group-mode': 'all', 'route-groups': '[]' },
})
const output = shallowRef<Partial<Record<NativeTool, { value: ToolboxResponse; revision: number }>>>({})
let idleWorker: ToolboxWorkerClient | undefined
let idleTimer: ReturnType<typeof setTimeout> | undefined
function releaseIdleWorker() {
  clearTimeout(idleTimer)
  idleWorker?.destroy()
  idleWorker = undefined
}

const jobs = new Map<NativeTool, { client: ToolboxWorkerClient; controller: AbortController; selectionBound: boolean }>()
let networkData: { revision: number; generation: number; tool: string; locale: string; data: EditorWorkerResults['toolData'] } | undefined
let routeFormRevision: number | undefined
const sectionRows = computed(() => native.value ? output.value[native.value]?.value.sections ?? [] : [])
const generatedNames = computed(() => output.value.names?.value.nameItems)
const copyStatus = ref('')
const manualCopy = ref(false)
const copyArea = ref<HTMLElement>()
watch(generatedNames, () => { copyStatus.value = ''; manualCopy.value = false })
async function copyNames() {
  const names = generatedNames.value
  if (!names?.length) return
  try {
    await navigator.clipboard.writeText(names.join('\n'))
    if (generatedNames.value === names) copyStatus.value = t('已复制全部地名')
  } catch {
    if (generatedNames.value !== names) return
    manualCopy.value = true
    copyStatus.value = t('请长按或按 Ctrl/⌘+C 复制已选地名')
    await nextTick()
    const text = copyArea.value?.querySelector('textarea')
    text?.focus()
    text?.select()
  }
}
const routeExtraIds = new Set(['route-via', 'route-avoid', 'route-avoid-sections', 'route-avoid-lines'])
const nativeFields = computed(() => {
  const target = native.value
  if (!target || !['mileage', 'routes'].includes(target)) return []
  const fields = output.value[target]?.value.fields ?? []
  if (target === 'mileage') {
    const isCustomCurrency = inputs.mileage.currency === 'custom'
    return fields.filter(field => field.id !== 'currency-custom' || isCustomCurrency)
  }
  return fields
})
const primaryNativeFields = computed(() => native.value === 'routes'
  ? nativeFields.value.filter(field => !routeExtraIds.has(field.id))
  : nativeFields.value)
const routeExtraFields = computed(() => native.value === 'routes'
  ? nativeFields.value.filter(field => routeExtraIds.has(field.id))
  : [])
const mileageDirty = ref(false)
defineExpose({ openTool, setRouteEndpoint, mileageDirty })
let lastMileageLine = ''
const auditFilter = ref<'all' | 'unnamed' | 'duplicate' | 'reference' | 'connection' | 'mileage'>('all')
const auditFilterMatchers: Record<Exclude<typeof auditFilter.value, 'all'>, RegExp> = {
  unnamed: /未命名|[无無]名|名称なし|unnamed|blank|empty/i,
  duplicate: /重[复複覆]|duplicate/i,
  reference: /引用|不存在|缺失|[样樣]式|参照|スタイル|欠落|reference|missing|style/i,
  connection: /连接|連線|連接|孤立|换乘|轉乘|端[点點]|節點|节点|接続|乗換|ノード|connect|orphan|interchange|node/i,
  mileage: /里程|票[价價]|距[离離]|キロ|運賃|mileage|fare|distance/i,
}
const stations = computed(() => {
  const instance = map.value
  if (!visible || !['labels', 'names', 'pinyin'].includes(active.value ?? '') || !instance || !info.value) return []
  return selection.value.flatMap(target => {
    if (target.collection !== 'nodes') return []
    const item = instance.get({ collection: 'nodes', id: target.id })
    return item?.station && !store.isLocked(target) ? [item] : []
  })
})

const selectedInterval = computed(() => {
  const target = primary.value
  return store.pickedInterval.value?.interval ??
    (target?.collection === 'pathOverrides' ? map.value?.get({ collection: 'pathOverrides', id: target.id }) : undefined)
})
function intervalEndpoints(path: MapPath, interval: PathOverride) {
  const { nodeIds, vertexIds } = path
  const from = interval.startVertexId === undefined
    ? nodeIds.indexOf(interval.startNodeId) : vertexIds?.indexOf(interval.startVertexId) ?? -1
  const to = interval.endVertexId === undefined
    ? nodeIds.indexOf(interval.endNodeId) : vertexIds?.indexOf(interval.endVertexId) ?? -1
  if (from >= 0 && to >= 0) return { from, to, wraps: from >= to && nodeIds[0] === nodeIds.at(-1) }
}

const labelStations = computed<ObjectRef<'nodes'>[]>(() => {
  if (!visible) return []
  if (stations.value.length) return stations.value.map(({ id }) => ({ collection: 'nodes', id }))
  const instance = map.value
  if (!instance || !info.value) return []
  const target = primary.value
  const interval = selectedInterval.value
  if (!interval) {
    return target?.collection === 'paths'
      ? instance.inspect({ op: 'lineStations', id: target.id }).filter(station => !store.isLocked(station))
      : []
  }
  const path = instance.get({ collection: 'paths', id: interval.pathId })
  if (!path) return []
  const endpoints = intervalEndpoints(path, interval)
  if (!endpoints) return []
  const { from, to, wraps } = endpoints
  const { nodeIds } = path
  const ids = wraps ? [...nodeIds.slice(from), ...nodeIds.slice(0, to + 1)]
    : nodeIds.slice(Math.min(from, to), Math.max(from, to) + 1)
  return [...new Set(ids)].flatMap(id => {
    const station = { collection: 'nodes', id } as const
    return instance.get(station)?.station && !store.isLocked(station) ? [station] : []
  })
})

watch([selection, store.pickedInterval, () => inputs.pinyin.mode], () => {
  stop('pinyin')
  status.pinyin.error = ''
  if (output.value.pinyin) output.value = { ...output.value, pinyin: undefined }
})
watch([selection, store.pickedInterval], () => {
  if (jobs.get('names')?.selectionBound) stop('names')
})
function clearWorkbenchPreview() {
  workbenchPreview.value = undefined
  pendingEdit.value = undefined
  if (queryTool.value && !['replace', 'audit'].includes(queryTool.value)) queryController.value?.abort()
}
watch([active, align, layout, x, y, selection, store.pickedInterval, line, start, end, fixed, geometry, corners,
  locale, generation, store.panel, store.editing, () => info.value?.revision], clearWorkbenchPreview, { flush: 'sync' })

function setWholeLine() {
  start.value = '1'
  end.value = String(currentLine.value?.nodeIds.length ?? '')
}

function syncCanvasScope(tool: LineTool) {
  const interval = selectedInterval.value
  const target = primary.value
  const id = interval?.pathId ?? (target?.collection === 'paths' ? target.id : undefined)
  if (id === undefined) {
    if (line.value === undefined && lineList.value?.total === 1) line.value = lineList.value.items[0]?.id
    return
  }
  line.value = id
  localError[tool] = ''
  const path = currentLine.value
  const endpoints = interval && path && intervalEndpoints(path, interval)
  if (!endpoints) { setWholeLine(); return }
  const { from, to, wraps } = endpoints
  if (wraps) {
    start.value = end.value = ''
    localError[tool] = t('所选区间跨越闭合点，请调整起终点或分段编辑')
    return
  }
  start.value = String(Math.min(from, to) + 1)
  end.value = String(Math.max(from, to) + 1)
}

async function guardMileageLeave(discard = true): Promise<boolean> {
  if (active.value !== 'mileage' || !mileageDirty.value) return true
  const ok = await confirm({
    title: t('放弃未保存的里程修改？'),
    description: t('当前线路里程有未保存修改，确定离开并放弃修改？'),
    accept: t('放弃修改'),
  })
  if (ok && discard) mileageDirty.value = false
  return ok
}

async function leaveTool() {
  if (!await guardMileageLeave()) return
  active.value = undefined
}

async function closePanel() {
  if (!await guardMileageLeave()) return
  emit('close')
}

async function switchTool(tool: Tool) {
  if (tool === active.value) return
  if (!await guardMileageLeave()) return
  openTool(tool)
}

async function jumpHistory(targetIndex: number) {
  if (busy.value) return
  const targetStep = targetIndex + 1
  let current = historyIndex.value
  while (current > targetStep) {
    await store.undo()
    if (historyIndex.value === current) break
    current = historyIndex.value
  }
  while (current < targetStep) {
    await store.redo()
    if (historyIndex.value === current) break
    current = historyIndex.value
  }
}

function openTool(tool: Tool) {
  active.value = tool
  if (lineTools.some(key => key === tool)) {
    syncCanvasScope(tool as LineTool)
    if (tool === 'geometry') loadGeometry()
  }
}

function loadGeometry() {
  if (line.value === undefined || !range.value || range.value.start === range.value.end) return
  const existing = map.value?.inspect({ op: 'effectiveGeometry', id: line.value, edge: range.value.start })
  setGeometry((existing && drawingGeometries.some(([kind]) => kind === existing.kind)) ? existing : { kind: 'auto' })
  corners.value = existing?.corner === undefined ? '' : String(existing.corner)
}

function setGeometry(value: PathGeometry) {
  for (const key of Object.keys(geometryNumbers)) delete geometryNumbers[key]
  for (const [key, number] of Object.entries(value)) if (typeof number === 'number') geometryNumbers[key] = String(number)
  geometry.value = value
}

watch(active, tool => {
  resultPage.value = 0
  if (!visible) return
  if (tool === 'routes' && routeFormRevision !== info.value?.revision && !status.routes.running) void runNative('routes', 'form')
  if (tool === 'mileage' && !output.value.mileage && !status.mileage.running && map.value) void runNative('mileage', 'lines')
})
watch(() => info.value?.revision, (revision, _, cleanup) => {
  if (networkData && networkData.revision !== revision) networkData = undefined
  if (visible && active.value === 'routes' && routeFormRevision !== revision && !status.routes.running) {
    const timer = setTimeout(() => {
      if (visible && active.value === 'routes' && routeFormRevision !== info.value?.revision && !status.routes.running) {
        void runNative('routes', 'form')
      }
    }, 250)
    cleanup(() => clearTimeout(timer))
  }
})
watch(() => visible, open => {
  if (!open) {
    networkData = undefined
    return
  }
  if (active.value === 'routes' && routeFormRevision !== info.value?.revision && !status.routes.running) void runNative('routes', 'form')
  if (active.value === 'mileage' && !output.value.mileage && !status.mileage.running && map.value) void runNative('mileage', 'lines')
})
watch(locale, () => {
  routeFormRevision = undefined
  if (visible && active.value === 'routes' && !status.routes.running) void runNative('routes', 'form')
})
watch([primary, store.pickedInterval], () => {
  if (store.panel.value === 'toolbox' && lineTools.some(key => key === active.value)) {
    syncCanvasScope(active.value as LineTool)
    if (active.value === 'geometry') loadGeometry()
  }
})
watch(line, setWholeLine, { flush: 'sync' })
watch([start, end, line], () => { worksheetPage.value = 0 })
watch(line, () => {
  if (active.value === 'geometry') loadGeometry()
})
const labelsValid = computed(() => {
  const needsX = ['offset', 'alternate', 'main-size', 'secondary-size'].includes(layout.value)
  const needsY = ['offset', 'alternate'].includes(layout.value)
  if (needsX && (!x.value.trim() || !Number.isFinite(Number(x.value)))) return false
  if (needsY && (!y.value.trim() || !Number.isFinite(Number(y.value)))) return false
  return true
})
function previewLabels() {
  const needsX = ['offset', 'alternate', 'main-size', 'secondary-size'].includes(layout.value)
  const needsY = ['offset', 'alternate'].includes(layout.value)
  void query('labels', {
    op: 'labelLayout', targets: labelStations.value, mode: layout.value,
    x: needsX ? Number(x.value) : 0, y: needsY ? Number(y.value) : 0,
  })
}
watch(generation, () => {
  stopAll()
  routeFormRevision = undefined
  replacePreview.value = undefined
  auditResult.value = undefined
  output.value = {}
  inputs.mileage = {}
  mileageDirty.value = false
  lastMileageLine = ''
  inputs.routes = { 'route-metric': 'balanced', 'route-group-mode': 'all', 'route-groups': '[]' }
  line.value = undefined
  lineSearch.value = ''
  linePage.value = 0
  worksheetPage.value = 0
  for (const key of Object.keys(worksheet)) delete worksheet[Number(key)]
  worksheetChangedCount.value = 0
  for (const target of Object.keys(localError) as Tool[]) delete localError[target]
  if (visible && active.value === 'routes') void runNative('routes', 'form')
  if (visible && active.value === 'mileage') void runNative('mileage', 'lines')
})
onBeforeUnmount(() => { clearWorkbenchPreview(); stopAll() })

function stop(tool: NativeTool) {
  const job = jobs.get(tool)
  jobs.delete(tool)
  job?.controller.abort()
  job?.client.destroy()
  status[tool].running = false
}

function setRouteEndpoint(side: 'start' | 'end', id: number) {
  inputs.routes[`route-${side}`] = String(id)
}
function stopAll() {
  releaseIdleWorker()
  networkData = undefined
  for (const tool of nativeTools) stop(tool)
  queryController.value?.abort()
  queryController.value = undefined
  queryTool.value = undefined
}

async function runNative(tool: NativeTool, action: string, preserveError = false) {
  const instance = map.value
  if (!instance || !info.value || status[tool].running) return
  const revision = info.value.revision
  const document = generation.value
  const language = locale.value
  const controller = new AbortController()
  const client = idleWorker ?? new ToolboxWorkerClient(instance.resourceUrl('pkg/railability.js').href)
  clearTimeout(idleTimer)
  idleWorker = undefined
  const job = { client, controller, selectionBound: action === 'apply-selection' }
  jobs.set(tool, job)
  status[tool].running = true
  if (!preserveError) status[tool].error = ''
  const settings = { ...inputs[tool] }
  const naming = tool === 'names' || tool === 'pinyin'
  const selected = naming ? labelStations.value : []
  const current = () => jobs.get(tool) === job && generation.value === document && info.value?.revision === revision
    && (!naming || JSON.stringify(inputs[tool]) === JSON.stringify(settings))
  try {
    let payload: Record<string, unknown> = { ...settings }
    let requestContext: EditorWorkerResults['toolData'] | undefined
    if (tool === 'names') {
      if (settings['name-avoid'] !== 'no') payload.existingNames = instance.inspect({ op: 'existingStationNames' })
      if (action === 'apply-selection') payload.count = String(selected.length)
    } else if (tool === 'pinyin') {
      payload.stations = selected.map(target => {
        const station = instance.get(target)
        return { id: target.id, name: station?.name, secondaryName: station?.secondaryName }
      })
    } else {
      const name = tool
      const cached = networkData
      const context = cached && cached.revision === revision && cached.generation === document && cached.tool === name && cached.locale === language
        ? cached.data
        : await instance.inspectInWorker({ op: 'toolData', tool: name, locale: language }, controller.signal)
      if (!current()) {
        if (tool === 'routes' && action !== 'form' && jobs.get(tool) === job) {
          status.routes.error = t('地图已变化，请重新运行')
        }
        return
      }
      networkData = { revision, generation: document, tool: name, locale: language, data: context }
      requestContext = context
      if (tool === 'routes' && (context.missing > 0 || !context.sections) && settings['route-metric'] === 'mileage') {
        if (action !== 'form') throw new Error(t('实际里程不可用') + ' · ' + context.missing + ' / ' + context.sections)
        settings['route-metric'] = 'balanced'
        payload['route-metric'] = 'balanced'
        inputs.routes['route-metric'] = 'balanced'
      }
    }
    if (action === 'form') payload = { ...payload, 'route-start': '', 'route-end': '' }
    const result = await client.run(tool === 'names' ? 'placeNames' : tool, {
      action: action === 'form' ? 'route' : action, inputs: payload,
      state: output.value[tool]?.value.state ?? {},
    }, language, requestContext)
    if (!current()) {
      if (jobs.get(tool) === job && (tool !== 'routes' || action !== 'form')) {
        status[tool].error = t(naming && info.value?.revision === revision
          ? '参数已变化，请重新运行' : '地图已变化，请重新运行')
      }
      return
    }
    if (result.fields) for (const field of result.fields) {
      if (action !== 'form' || !(field.id in inputs[tool])) inputs[tool][field.id] = field.value
    }
    if (tool === 'mileage' && action === 'fill-empty' && result.inputs) {
      mileageDirty.value ||= Object.entries(result.inputs).some(([key, value]) => key.startsWith('distance-') && !!value && value !== settings[key])
    }
    if (result.inputs) Object.assign(inputs[tool], result.inputs)
    if (tool === 'routes' && result.fields && language === locale.value) routeFormRevision = revision
    if (action === 'form' && output.value.routes) {
      output.value = { ...output.value, routes: { value: { ...output.value.routes.value, fields: result.fields }, revision: output.value.routes.revision } }
    } else {
      output.value = { ...output.value, [tool]: { value: result, revision } }
    }
    if (tool === 'names' && action === 'apply-selection' && result.names) {
      await renameStations(selected.map(item => item.id), result.names, settings.language)
    }
    if (tool === 'mileage' && (action === 'lines' || action === 'edit')) {
      lastMileageLine = inputs.mileage.line ?? ''
      mileageDirty.value = false
    }
    if (tool === 'mileage' && action === 'save' && result.data) {
      const saved = await store.perform(instance => {
        const previous = instance.getRoot('toolbox') || {}
        delete previous.routes
        return instance.edit([{ op: 'root', root: 'toolbox', value: { ...previous, mileage: result.data as JsonObject } }])
      })
      if (saved) mileageDirty.value = false
    }
    if (tool === 'routes' && result.preview && action !== 'form' && current()) await showRoute()
  } catch (reason) {
    if (jobs.get(tool) === job) status[tool].error = reason instanceof Error ? reason.message : String(reason)
  } finally {
    if (jobs.get(tool) === job) {
      jobs.delete(tool)
      status[tool].running = false
      releaseIdleWorker()
      idleWorker = client
      idleTimer = setTimeout(releaseIdleWorker, 30_000)
      if (tool === 'routes' && visible && active.value === 'routes' && generation.value === document &&
        (info.value?.revision !== revision || language !== locale.value) && routeFormRevision !== info.value?.revision) {
        void runNative('routes', 'form', action !== 'form')
      }
    }
  }
}

async function runNativeAction(tool: NativeTool, action: string) {
  if (tool === 'mileage' && action === 'lines' && !await guardMileageLeave(false)) return
  await runNative(tool, action)
}

async function renameStations(ids: number[], names: [string, string][], language: string) {
  if (!ids.length || ids.length !== names.length) return
  await store.perform(instance => instance.edit(ids.flatMap((id, i) => {
    const target: ObjectRef = { collection: 'nodes', id }
    const [main, secondary] = names[i]
    return [
      ...(language === '仅副站名' || language === '仅英文' ? [] : [{ op: 'set' as const, target, field: '/name', value: main }]),
      ...(language === '仅中文' ? [] : [{ op: 'set' as const, target, field: '/secondaryName', value: secondary }]),
    ]
  })))
}

async function showRoute() {
  const result = output.value.routes
  const instance = map.value
  if (!result?.value.preview || !instance || result.revision !== info.value?.revision) return
  try { await instance.showRoute({ preview: result.value.preview, revision: result.revision }, { fit: true }) }
  catch (reason) { status.routes.error = String(reason) }
}

const replaceOptions = computed(() => ({ find: find.value, replacement: replacement.value, exact: exact.value, scope: scope.value, side: searchSide.value, locale: locale.value }))
const previewCurrent = computed(() => replacePreview.value?.revision === info.value?.revision && replacePreview.value?.key === JSON.stringify(replaceOptions.value))
async function query(tool: PreviewTool | 'replace' | 'audit', edit?: WorkbenchEdit) {
  const instance = map.value
  if (!instance || !info.value || queryController.value) return
  const controller = new AbortController()
  const revision = info.value.revision
  const document = generation.value
  const params = replaceOptions.value
  queryController.value = controller
  queryTool.value = tool
  localError[tool] = ''
  try {
    if (edit) {
      const preview = await instance.inspectInWorker({ op: 'workbenchPreview', edit, locale: locale.value }, controller.signal)
      if (!controller.signal.aborted && document === generation.value && revision === info.value?.revision) {
        pendingEdit.value = edit
        workbenchPreview.value = preview
      }
    } else if (tool === 'replace') {
      const rows = await instance.inspectInWorker({ op: 'replace', ...params }, controller.signal)
      if (!controller.signal.aborted && document === generation.value && revision === info.value.revision) replacePreview.value = { revision, rows, key: JSON.stringify(params) }
    } else if (tool === 'audit') {
      const rows = await instance.inspectInWorker({ op: 'audit', locale: locale.value }, controller.signal)
      if (!controller.signal.aborted && document === generation.value && revision === info.value.revision) auditResult.value = { rows, revision }
    }
    resultPage.value = 0
  } catch (reason) { if (!controller.signal.aborted) localError[tool] = reason instanceof Error ? reason.message : String(reason) }
  finally {
    if (queryController.value === controller) { queryController.value = undefined; queryTool.value = undefined }
  }
}

async function apply(tool: Tool, edit: EditorEdit) {
  const result = await store.editTool(edit)
  localError[tool] = result ? '' : store.error.value
  return !!result
}

async function applyWorkbench() {
  const tool = active.value
  const edit = pendingEdit.value
  if (!tool || !edit || !workbenchPreview.value?.count) return
  if (!await apply(tool, edit)) return
  clearWorkbenchPreview()
  if (edit.op === 'worksheet') for (const [id] of edit.rows) setWorksheetDraft(edit.id, id)
}

const geometryFields = computed(() => {
  switch (geometryKind.value) {
    case 'quadratic':
      return [['along', '沿线位置'], ['normal', '曲线弯曲度']]
    case 'cubic':
      return [['startAngle', '起点角度'], ['endAngle', '终点角度'], ['startLength', '起点控制柄比例'], ['endLength', '终点控制柄比例']]
    case 'intersectingRays':
      return [['startAngle', '起点角度'], ['endAngle', '终点角度'], ['offsetStart', '起点偏移'], ['offsetEnd', '终点偏移']]
    case 'diagonal': case 'orthogonal': case 'rotatedOrthogonal':
      return [['offsetStart', '起点偏移'], ['offsetEnd', '终点偏移'], ...(geometryKind.value === 'rotatedOrthogonal' ? [['rotation', '旋转角度']] : [])]
    default:
      return []
  }
})
watch([geometryNumbers, fixed, start, end, corners], () => {
  clearWorkbenchPreview()
  if (active.value) localError[active.value] = ''
}, { flush: 'sync' })

function collectWorksheetEdits(lineId: number) {
  const rows: [number, string, string][] = []
  const baseline: typeof rows = []
  const scope = worksheetScope.value
  for (const [key, draft] of Object.entries(worksheet[lineId] ?? {})) {
    const id = Number(key)
    if (scope.has(id)) {
      rows.push([id, ...draft.after])
      baseline.push([id, ...draft.before])
    }
  }
  return { rows, baseline }
}
function previewLine(tool: LineTool, cornersOnly = false) {
  const id = line.value
  if (id === undefined) return
  const section = range.value
  if (!section || (tool !== 'worksheet' && section.start === section.end)) {
    localError[tool] = t('请选择有效的起止节点')
    return
  }
  if (tool === 'worksheet') {
    void query(tool, { op: 'worksheet', id, ...collectWorksheetEdits(id) })
    return
  }
  if (tool === 'spacing') {
    const fixedIds = fixed.value.split(/[\s,，]+/).filter(Boolean).map(Number)
    if (fixedIds.some(id => !Number.isSafeInteger(id) || id < 0)) { localError.spacing = t('请输入有效数值'); return }
    void query(tool, { op: 'distribute', id, ...section, fixed: fixedIds })
    return
  }
  const radius = corners.value.trim() ? Number(corners.value) : undefined
  if (radius !== undefined && (radius < 0 || !Number.isFinite(radius))) { localError.geometry = t('请输入有效数值'); return }
  if (cornersOnly) {
    if (radius !== undefined) void query(tool, { op: 'corners', id, ...section, radius })
    return
  }
  const draft: PathGeometry = { ...geometry.value, corner: radius }
  for (const [key] of geometryFields.value) {
    const value = geometryNumbers[key]?.trim()
    if (!value) delete draft[key]
    else if (Number.isFinite(Number(value))) draft[key] = Number(value)
    else { localError.geometry = t('请输入有效数值'); return }
  }
  void query(tool, { op: 'geometry', id, ...section, geometry: draft })
}

function worksheetValue(id: number, side: 0 | 1, fallback: string) {
  const draft = line.value === undefined ? undefined : worksheet[line.value]?.[id]
  return draft && draft.before[side] !== draft.after[side] ? draft.after[side] : fallback
}
function worksheetDraft(existing: WorksheetDraft | undefined, live: WorksheetNames) {
  const before: WorksheetNames = [...live]
  const after: WorksheetNames = [...live]
  if (existing) for (const side of [0, 1] as const) {
    if (existing.before[side] !== existing.after[side]) {
      before[side] = existing.before[side]
      after[side] = existing.after[side]
    }
  }
  return { before, after }
}
function setWorksheetDraft(lineId: number, id: number, draft?: WorksheetDraft) {
  const drafts = worksheet[lineId]
  const hadDraft = drafts?.[id] !== undefined
  const changed = !!draft && (draft.before[0] !== draft.after[0] || draft.before[1] !== draft.after[1])
  if (changed) (worksheet[lineId] ??= {})[id] = draft
  else if (hadDraft) delete drafts[id]
  if (hadDraft !== changed && lineId === line.value && worksheetScope.value.has(id)) {
    worksheetChangedCount.value += changed ? 1 : -1
  }
}
function updateWorksheet(id: number, side: 0 | 1, value: string, live: WorksheetNames) {
  if (line.value === undefined || busy.value) return
  const draft = worksheetDraft(worksheet[line.value]?.[id], live)
  draft.after[side] = value
  setWorksheetDraft(line.value, id, draft)
  clearWorkbenchPreview()
  localError.worksheet = ''
}
function pasteWorksheet(event: ClipboardEvent, index: number, side: number) {
  const text = event.clipboardData?.getData('text/plain')
  const ids = worksheetIds.value
  if (line.value === undefined || busy.value || !text || !/[\t\r\n]/.test(text)) return
  event.preventDefault()
  const rows = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map(row => row.split('\t'))
  const edits = new Map<number, WorksheetDraft>()
  let cursor = worksheetPage.value * 35 + index
  for (const cells of rows) {
    if (cells.length > 2 - side) {
      localError.worksheet = t('主站名列最多粘贴两列，副站名列只能粘贴一列')
      return
    }
    if (cells.some(cell => [...cell].length > 4096)) {
      localError.worksheet = t('站名过长')
      return
    }
    let node
    while (cursor < ids.length && !node?.station) node = map.value?.get({ collection: 'nodes', id: ids[cursor++] })
    if (!node?.station) {
      localError.worksheet = t('粘贴行数超出工作表范围')
      return
    }
    const existing = edits.get(node.id) ?? worksheet[line.value]?.[node.id]
    const draft = worksheetDraft(existing, [node.name || '', node.secondaryName || ''])
    cells.forEach((cell, offset) => { draft.after[side + offset] = cell })
    edits.set(node.id, draft)
  }
  for (const [id, draft] of edits) setWorksheetDraft(line.value, id, draft)
  clearWorkbenchPreview()
  localError.worksheet = ''
}

function reloadWorksheet() {
  if (line.value === undefined) return
  const drafts = worksheet[line.value]
  if (drafts) for (const id of Object.keys(drafts).map(Number)) if (worksheetScope.value.has(id)) setWorksheetDraft(line.value, id)
  clearWorkbenchPreview()
  localError.worksheet = ''
}

async function advanceWorksheet(event: KeyboardEvent, index: number, side: number) {
  if (event.isComposing) return
  event.preventDefault()
  const parent = (event.target as HTMLElement).closest('[data-worksheet-node]')?.parentElement
  const ids = worksheetIds.value
  if (!parent) return
  const step = event.shiftKey ? -1 : 1
  for (let i = worksheetPage.value * 35 + index + step; i >= 0 && i < ids.length; i += step) {
    if (!map.value?.get({ collection: 'nodes', id: ids[i] })?.station) continue
    worksheetPage.value = Math.floor(i / 35)
    await nextTick()
    parent.querySelectorAll('[data-worksheet-node]')[i % 35]?.querySelectorAll('input')[side]?.focus()
    return
  }
}
const tableResult = computed(() => {
  if (active.value === 'replace') return replacePreview.value?.rows
  const rows = auditResult.value?.rows
  if (!rows) return undefined
  if (auditFilter.value === 'all') return rows
  const pattern = auditFilterMatchers[auditFilter.value]
  return rows.filter(row => pattern.test(`${row.name} ${row.reason}`))
})
async function onNativeSelectChange(toolName: NativeTool, fieldId: string, nextValue: string) {
  if (toolName === 'mileage' && fieldId === 'line') {
    if (mileageDirty.value && lastMileageLine && lastMileageLine !== nextValue) {
      const ok = await confirm({
        title: t('放弃未保存的里程修改？'),
        description: t('当前线路里程有未保存修改，确定更换线路并放弃修改？'),
        accept: t('更换线路'),
      })
      if (!ok) {
        inputs.mileage.line = lastMileageLine
        return
      }
    }
    mileageDirty.value = false
    lastMileageLine = nextValue
    void runNative('mileage', 'edit')
  } else if (toolName === 'mileage') {
    mileageDirty.value = true
  }
}
const operationLabels: Record<string, string> = {
  lines: '读取线路', edit: '编辑里程', save: '保存里程与票价', 'fill-empty': '填充空白区间',
  'next-page': '下一页', 'previous-page': '上一页', calculate: '计算票价', route: '查询路线', swap: '交换起终点',
}
</script>

<template>
  <VlPanel hide-header class="editor-panel toolbox-panel" :aria-label="t('工具箱')">
    <template #toolbar>
      <header class="panel-heading">
        <VlButton v-if="active" size="xs" icon="arrow-left" @click="leaveTool">{{ t('返回') }}</VlButton>
        <strong>{{ title }}</strong>
        <VlIconButton icon="close" size="sm" surface="transparent" :title="t('关闭')" :aria-label="t('关闭')" @click="closePanel" />
      </header>
      <div class="panel-controls">
        <VlSelect v-if="active" :model-value="active" :aria-label="t('切换工具')"
          :options="definitions.map(([id, label]) => ({ value: id, label: t(label) }))"
          @update:model-value="value => value && switchTool(value as Tool)" />
        <VlInput v-else ref="toolSearchInput" v-model="toolSearch" prefix-icon="search" clearable
          :aria-label="t('搜索工具')" :placeholder="t('搜索工具')" />
      </div>
    </template>
    <div class="panel-body-content">
      <Transition :name="active ? 'vl-slide-fade-h-next' : 'vl-slide-fade-h-prev'" mode="out-in">
      <div :key="active || 'home'" class="field-stack">
      <template v-if="!active">
        <section v-for="{ group, items } in shownGroups" :key="group" class="toolbox-group">
          <h3 class="toolbox-group-title">{{ t(group) }}</h3>
          <div class="toolbox-group-grid">
            <VlButton v-for="[id, label, , icon, desc] in items" :key="id"
              variant="outline" shape="rect" block class="toolbox-card" :aria-label="t(label)" @click="openTool(id)">
              <VlIcon :name="icon" :size="17" class="toolbox-card-icon" />
              <span class="toolbox-card-text">
                <strong>{{ t(label) }}<em v-if="(id in status && status[id as NativeTool].running) || queryTool === id"> · {{ t('运行中') }}</em></strong>
                <small>{{ t(desc) }}</small>
              </span>
            </VlButton>
          </div>
        </section>
        <VlEmptyState v-if="!shownGroups.length" compact :title="t('没有匹配的工具')"
          :cta-label="t('清除搜索')" @action="toolSearch = ''; toolSearchInput?.focus()" />
      </template>
      <template v-else-if="active === 'align'">
        <div><VlBadge tone="neutral">{{ t('所选对象') }} · {{ selection.length }}</VlBadge></div>
        <VlSelect v-model="align" :label="t('对齐方式')" :options="options([['left', '左对齐'], ['right', '右对齐'], ['top', '上对齐'], ['bottom', '下对齐'], ['center-x', '水平居中'], ['center-y', '垂直居中'], ['space-x', '水平等距'], ['space-y', '垂直等距']])" />
        <small v-if="selection.length < 2" class="empty-text">{{ t('请先在画布中选择至少 2 个对象') }}</small>
        <VlButton v-if="!workbenchPreview" :disabled="selection.length < 2 || busy || !!queryController"
          @click="query('align', { op: 'align', targets: selection, mode: align })">{{ t('预览对齐') }}</VlButton>
      </template>
      <template v-else-if="active === 'labels'">
        <div><VlBadge tone="neutral">{{ t('所选车站') }} · {{ labelStations.length }}</VlBadge></div>
        <VlSelect v-model="layout" :label="t('排版方式')" :options="options([['horizontal', '横向'], ['vertical', '逐字竖排'], ['offset', '统一偏移'], ['alternate', '交错偏移'], ['main-size', '主站名字号'], ['secondary-size', '副站名字号']])" />
        <VlInput v-if="['offset', 'alternate', 'main-size', 'secondary-size'].includes(layout)" v-model="x" :label="t(layout.endsWith('-size') ? '字号' : '水平偏移')" inputmode="decimal" />
        <VlInput v-if="['offset', 'alternate'].includes(layout)" v-model="y" :label="t('垂直偏移')" inputmode="decimal" />
        <small v-if="!labelStations.length" class="empty-text">{{ t('请先选择车站、线路或区间') }}</small>
        <VlButton v-if="!workbenchPreview" :disabled="!labelStations.length || busy || !!queryController || !labelsValid"
          @click="previewLabels">{{ t('预览站名排版') }}</VlButton>
      </template>
      <template v-else-if="active === 'replace' || active === 'audit'">
        <template v-if="active === 'replace'">
          <VlInput v-model="find" :label="t('查找')" />
          <VlInput v-model="replacement" :label="t('替换为')" />
          <VlSelect v-model="scope" :label="t('范围')" :options="options([['all', '全部'], ['nodes', '车站'], ['paths', '线路'], ['annotations', '文字']])" />
          <VlSelect v-model="searchSide" :label="t('文本字段')" :options="options([['both', '主副文本'], ['primary', '主文本'], ['secondary', '副文本']])" />
          <VlSwitch v-model="exact" :label="t('完全匹配')" />
          <div class="button-row">
            <VlButton :disabled="!find || !!queryController" @click="query('replace')">{{ t('预览替换') }}</VlButton>
            <VlButton variant="primary" :disabled="busy || !previewCurrent || !replacePreview?.rows.length" @click="apply('replace', { op: 'replace', ...replaceOptions })">{{ t('应用替换') }}</VlButton>
          </div>
        </template>
        <template v-else>
          <VlButton :disabled="!!queryController" @click="auditFilter = 'all'; query('audit')">{{ t('检查项目') }}</VlButton>
          <VlSelect v-if="auditResult?.rows.length" v-model="auditFilter" :label="t('检查分类')"
            :options="options([['all', '全部'], ['unnamed', '未命名'], ['duplicate', '重复项'], ['reference', '引用问题'], ['connection', '连接问题'], ['mileage', '里程与票价']])"
            @update:model-value="resultPage = 0" />
        </template>
        <VlButton v-if="queryTool === active" @click="queryController?.abort()">{{ t('停止') }}</VlButton>
        <template v-if="tableResult">
          <span>{{ t('结果') }} · {{ tableResult.length }}</span>
          <div v-for="(item, i) in tableResult.slice(resultPage * 35, resultPage * 35 + 35)" :key="i" class="tool-result-row">
            <template v-if="'before' in item"><span>{{ item.before }}</span><span aria-hidden="true">→</span><strong>{{ item.after || t('（空）') }}</strong></template>
            <template v-else><strong>{{ item.name }}</strong><span>{{ item.reason }}</span></template>
            <VlButton size="xs" @click="store.locate(item.target)">{{ t('定位') }}</VlButton>
          </div>
          <VlPagination v-if="tableResult.length > 35" :page="resultPage + 1" :total-pages="Math.ceil(tableResult.length / 35)"
            :max-visible="3" @update:page="resultPage = $event - 1" />
        </template>
      </template>
      <template v-else-if="native">
        <template v-if="native === 'names'">
          <VlSelect v-model="inputs.names.theme" :label="t('地名风格')" :options="options([['城市', '城市'], ['自然', '自然'], ['古风', '古风']])" />
          <VlSelect v-model="inputs.names.language" :label="t('语言')" :options="options([['中英文', '中英文'], ['仅中文', '仅中文'], ['仅英文', '仅英文']])" />
          <VlSelect v-model="inputs.names['name-length']" :label="t('中文字数')" :options="options([['any', '不限'], ['2', '2'], ['3', '3'], ['4', '4']])" />
          <VlInput v-model="inputs.names.count" :label="t('生成数量')" type="number" min="1" max="100" />
          <VlAccordion class="panel-section" bordered :title="t('前缀与后缀')">
            <div class="panel-section-body">
              <VlInput v-for="[key, label] in [['name-prefix', '中文前缀'], ['name-suffix', '中文后缀'], ['name-en-prefix', '英文前缀'], ['name-en-suffix', '英文后缀']]" :key="key"
                v-model="inputs.names[key]" :label="t(label)" maxlength="20" />
              <VlSwitch :model-value="inputs.names['name-avoid'] === 'yes'" :label="t('避开已有名称')" @update:model-value="inputs.names['name-avoid'] = $event ? 'yes' : 'no'" />
            </div>
          </VlAccordion>
          <div class="button-row">
            <VlButton variant="secondary" :disabled="status.names.running" @click="runNative('names', 'generate')">{{ t('生成地名') }}</VlButton>
            <VlButton variant="primary" :disabled="!labelStations.length || status.names.running || busy" @click="runNative('names', 'apply-selection')">{{ t('为所选车站命名') }} · {{ labelStations.length }}</VlButton>
          </div>
        </template>
        <template v-else-if="native === 'pinyin'">
          <VlSelect v-model="inputs.pinyin.mode" :label="t('拼音模式')" :options="options([['readable', '可读拼音'], ['literal', '全大写拼音']])" />
          <div class="button-row">
            <VlButton variant="secondary" :disabled="!labelStations.length || status.pinyin.running" @click="runNative('pinyin', 'preview-pinyin')">{{ t('预览') }} · {{ labelStations.length }}</VlButton>
            <VlButton variant="primary" :disabled="busy || status.pinyin.running || !output.pinyin?.value.naming?.ids.length || output.pinyin?.revision !== info?.revision"
              @click="output.pinyin?.value.naming && renameStations(output.pinyin.value.naming.ids, output.pinyin.value.naming.names, '仅副站名')">{{ t('应用副站名') }}</VlButton>
          </div>
        </template>
        <template v-else>
          <div v-for="field in primaryNativeFields" :key="field.id" class="field-stack">
            <VlSelect v-if="field.kind === 'select'" v-model="inputs[native][field.id]" :label="t(field.label)" :hint="t(field.note ?? '')"
              :options="(field.options || []).map(item => ({ ...item, label: t(item.label), disabled: field.disabledOptions?.includes(item.value) }))"
              @update:model-value="onNativeSelectChange(native, field.id, String($event ?? ''))" />
            <EditorTextarea v-else-if="field.kind === 'textarea'" v-model="inputs[native][field.id]" :label="t(field.label)" :hint="t(field.note ?? '')" :rows="2"
              @update:model-value="native === 'mileage' && (mileageDirty = true)" />
            <ToolboxChoices v-else-if="field.kind === 'multiple'" v-model="inputs[native][field.id]" :field="field" />
            <VlInput v-else v-model="inputs[native][field.id]" :label="t(field.label)" :hint="t(field.note ?? '')" :min="field.min" :max="field.max"
              :inputmode="field.kind === 'number' ? 'decimal' : undefined"
              @update:model-value="native === 'mileage' && (mileageDirty = true)" />
            <VlSlider v-if="field.slider" class="compact-slider" :label="t(field.label) + ' · ' + t('滑杆')" :show-value="false" :min="field.slider.min"
              :max="Math.max(field.slider.max, Number(inputs[native][field.id]) || 0)" :step="field.slider.step"
              :model-value="Number(inputs[native][field.id]) || field.slider.min"
              @update:model-value="inputs[native][field.id] = String($event); native === 'mileage' && (mileageDirty = true)" />
          </div>
          <VlAccordion v-if="routeExtraFields.length" class="panel-section" bordered :title="t('途经与避开')">
            <div class="panel-section-body field-stack">
              <div v-for="field in routeExtraFields" :key="field.id" class="field-stack">
                <EditorTextarea v-if="field.kind === 'textarea'" v-model="inputs[native][field.id]" :label="t(field.label)" :hint="t(field.note ?? '')" :rows="2" />
                <ToolboxChoices v-else-if="field.kind === 'multiple'" v-model="inputs[native][field.id]" :field="field" />
                <VlInput v-else v-model="inputs[native][field.id]" :label="t(field.label)" :hint="t(field.note ?? '')" />
              </div>
            </div>
          </VlAccordion>
          <div class="button-row">
            <VlButton v-for="action in output[native]?.value.actions || (native === 'routes' ? ['route', 'swap'] : ['lines', 'edit'])"
              :key="action" size="sm" :disabled="status[native].running || (action === 'save' && busy)"
              @click="runNativeAction(native, action)">{{ t(operationLabels[action] || action) }}</VlButton>
            <VlButton v-if="native === 'routes' && output.routes?.value.preview" size="sm"
              :disabled="output.routes.revision !== info?.revision" @click="showRoute">{{ t('显示路线') }}</VlButton>
            <VlButton v-if="native === 'routes' && output.routes?.value.preview" size="sm" @click="map?.clearRoute()">{{ t('清除路线') }}</VlButton>
          </div>
        </template>
        <small v-if="(native === 'names' || native === 'pinyin') && !labelStations.length">{{ t('请先选择车站、线路或区间') }}</small>
        <VlButton v-if="status[native].running" @click="stop(native)">{{ t('停止') }}</VlButton>
        <VlAlert v-if="status[native].error" tone="danger" role="alert">{{ status[native].error }}</VlAlert>
        <template v-if="output[native]">
          <div v-if="native === 'names' && generatedNames?.length" ref="copyArea" class="field-stack">
            <VlButton size="sm" @click="copyNames">{{ t('复制全部地名') }}</VlButton>
            <span v-if="copyStatus" role="status">{{ copyStatus }}</span>
            <EditorTextarea v-if="manualCopy" :model-value="generatedNames.join('\n')" :label="t('生成的地名')" readonly />
            <ul v-else class="name-results"><li v-for="(item, index) in generatedNames" :key="index">{{ item }}</li></ul>
          </div>
          <p v-else-if="output[native]?.value.text" class="tool-output">{{ output[native]?.value.text }}</p>
          <ToolboxSection v-for="(section, index) in sectionRows" :key="index" :section="section"
            :current="output[native]?.revision === info?.revision" @locate="id => { store.locate({ collection: 'nodes', id }); emit('focus-map') }" />
        </template>
      </template>
      <template v-else-if="active === 'worksheet' || active === 'spacing' || active === 'geometry'">
        <VlInput v-if="lineSearch || (lineList?.total ?? 0) > 1" v-model="lineSearch" :label="t('搜索线路')" clearable />
        <VlSelect v-model="line" :label="t('线路')" :options="lineOptions" />
        <VlPagination v-if="lineList && lineList.total > 80" :page="linePage + 1" :total-pages="Math.ceil(lineList.total / 80)"
          :max-visible="3" @update:page="linePage = $event - 1" />
        <template v-if="currentLine">
          <div class="worksheet-row">
            <VlInput v-model="start" :label="t('起始节点序号')" type="number" min="1" :max="currentLine.nodeIds.length" />
            <VlInput v-model="end" :label="t('结束节点序号')" type="number" min="1" :max="currentLine.nodeIds.length" />
          </div>
          <VlButton v-if="!fullRange" size="sm" @click="setWholeLine">{{ t('整条线路') }}</VlButton>
        </template>
        <template v-if="active === 'worksheet'">
          <div v-for="({ id, node }, index) in currentNodes" :key="index" class="worksheet-row" data-worksheet-node>
            <template v-if="node?.station">
              <VlInput @paste="pasteWorksheet($event, index, 0)" @keydown.enter="advanceWorksheet($event, index, 0)"
                :model-value="worksheetValue(id, 0, node.name || '')" :label="t('主站名')" :disabled="busy"
                @update:model-value="updateWorksheet(id, 0, $event, [node?.name || '', node?.secondaryName || ''])" />
              <VlInput @paste="pasteWorksheet($event, index, 1)" @keydown.enter="advanceWorksheet($event, index, 1)"
                :model-value="worksheetValue(id, 1, node.secondaryName || '')" :label="t('副站名')" :disabled="busy"
                @update:model-value="updateWorksheet(id, 1, $event, [node?.name || '', node?.secondaryName || ''])" />
            </template>
            <span v-else>{{ t('节点') }} #{{ id }}</span>
          </div>
          <VlPagination v-if="worksheetIds.length > 35" :page="worksheetPage + 1"
            :total-pages="Math.ceil(worksheetIds.length / 35)" :max-visible="3" @update:page="worksheetPage = $event - 1" />
          <div v-if="worksheetChangedCount" class="button-row">
            <VlBadge tone="primary" size="xs">{{ t('已修改 {0} 站', worksheetChangedCount) }}</VlBadge>
            <VlButton size="sm" :disabled="busy" @click="reloadWorksheet">{{ t('重新读取当前范围的站名') }}</VlButton>
          </div>
        </template>
        <VlInput v-else-if="active === 'spacing'" v-model="fixed" :label="t('固定车站编号')" :placeholder="t('可选，输入节点 ID（逗号分隔）')" />
        <template v-else>
          <VlButton size="sm" :disabled="!range || range.start === range.end" @click="loadGeometry">{{ t('读取区间当前走线') }}</VlButton>
          <VlSelect v-model="geometryKind" :label="t('走线')" :options="options(drawingGeometries)" />
          <VlInput v-for="[key, label] in geometryFields" :key="key" v-model="geometryNumbers[key]" :label="t(label)" inputmode="decimal" />
          <VlSwitch v-if="geometryKind === 'quadratic' || geometryKind === 'cubic'" :model-value="!!geometry.followDirections"
            :label="t('跟随节点转向')" @update:model-value="geometry = { ...geometry, followDirections: $event }" />
          <VlSwitch v-if="['diagonal', 'orthogonal', 'rotatedOrthogonal', 'intersectingRays'].includes(geometryKind)" :model-value="!!geometry.reverse"
            :label="t('反转弯折方向')" @update:model-value="geometry = { ...geometry, reverse: $event }" />
          <VlInput v-model="corners" :label="t('圆角半径')" type="number" min="0" />
          <VlButton size="sm" :disabled="!range || range.start === range.end || busy || !!queryController || !corners.trim()"
            @click="previewLine('geometry', true)">{{ t('仅批量修改圆角') }}</VlButton>
        </template>
        <VlButton v-if="!workbenchPreview" :disabled="busy || !!queryController || !range ||
          (active === 'worksheet' ? !worksheetChangedCount : range.start === range.end)" @click="previewLine(active)">
          {{ t(active === 'worksheet' ? '预览工作表修改' : active === 'spacing' ? '预览沿线等距分布' : '预览') }}
        </VlButton>
      </template>
      <template v-else-if="active === 'history'">
        <div class="button-row">
          <VlButton :disabled="busy || !info?.canUndo" @click="store.undo">{{ t('撤销') }}</VlButton>
          <VlButton :disabled="busy || !info?.canRedo" @click="store.redo">{{ t('重做') }}</VlButton>
        </div>
        <ol v-if="history.length" class="history-list">
          <li v-for="(entry, index) in history" :key="entry.revision" :class="{ inactive: index >= historyIndex }">
            <VlButton size="xs" shape="rect" variant="ghost" block :disabled="busy"
              :active="index === historyIndex - 1" @click="jumpHistory(index)">
              {{ t(definitions.find(item => item[0] === entry.title)?.[1] ?? ({ select: '编辑属性', station: '添加车站', moveStationLabel: '移动站名', line: '绘制线路', node: '添加节点', shape: '形状', text: '添加文字', media: '图标 / 图片', settings: '地图设置', deleteSelection: '删除所选对象' } as Record<string, string>)[entry.title] ?? '编辑地图') }}
            </VlButton>
          </li>
        </ol>
        <VlEmptyState v-else compact :title="t('暂无历史记录')" />
      </template>
      <template v-if="workbenchPreview">
        <span role="status">{{ t('预览') }} · {{ workbenchPreview.count }}</span>
        <small v-for="note in workbenchPreview.notes" :key="note">{{ note }}</small>
        <div class="button-row">
          <VlButton variant="primary" :disabled="!workbenchPreview.count || busy || !!queryController" @click="applyWorkbench">{{ t('应用修改') }}</VlButton>
          <VlButton :disabled="busy" @click="clearWorkbenchPreview">{{ t('取消预览') }}</VlButton>
        </div>
        <div v-for="row in workbenchPreview.names.slice(resultPage * 35, resultPage * 35 + 35)" :key="row.id" class="tool-result-row">
          <span>{{ row.before.filter(Boolean).join(' / ') || t('（空）') }}</span><span aria-hidden="true">→</span>
          <strong>{{ row.after.filter(Boolean).join(' / ') || t('（空）') }}</strong>
        </div>
        <VlPagination v-if="workbenchPreview.names.length > 35" :page="resultPage + 1"
          :total-pages="Math.ceil(workbenchPreview.names.length / 35)" :max-visible="3" @update:page="resultPage = $event - 1" />
      </template>
      <VlAlert v-if="active && localError[active]" tone="danger" role="alert">{{ localError[active] }}</VlAlert>
      </div>
      </Transition>
    </div>
  </VlPanel>
</template>
