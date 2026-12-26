<script setup lang="ts">
import { styleText } from '@/core/styleText'
import { useStationAppearance } from '@/composables/useStationAppearance'
import { defaultStyleChange, stationEditPlan, stationSwitchPlan } from '@/core/stationEditPlan'
import { stationSelection, switchStationStyle } from '@/core/stationStyleSdk'
import type { StationStyleOption } from '@/core/stationStyleTypes'
import StationTrial from './station-style/StationTrial.vue'
import StationAppearancePanel from './station-style/StationAppearancePanel.vue'
import StationStylePicker from './station-style/StationStylePicker.vue'
import ColorLibrary from './ColorLibrary.vue'
import { updateColor } from '@/core/colorLibrary'
import { computed, defineAsyncComponent, onBeforeUnmount, shallowRef, ref, watch } from 'vue'
import { VlAccordion, VlAlert, VlBadge, VlButton, VlCard, VlDropdown, VlEmptyState, VlIconButton, VlInput, VlPagination, VlPanel, VlScrollArea, VlSelect, VlSlider, VlSwitch } from '@mizauka/valance-ui-vue'
import EditorTextarea from './EditorTextarea.vue'
import type { Annotation, Collection, Command, EditorField, EditorInspector, JsonObject, JsonValue, MapNode, MapPath, ObjectRef, PathOverride, PresentationField, RailMap, StationImpact, StyleReference } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { objectKey } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { collectionLabels, connectionTypeOptions, drawingGeometryOptions, lineColorPresets, objectLabel, options, stackingActions, terrainColorPresets, toolHints, toolItems } from '@/core/labels'
import InspectorField from './InspectorField.vue'
import PathSections from './PathSections.vue'
import BuiltinIconLibrary from './BuiltinIconLibrary.vue'
import ProjectIconLibrary from './ProjectIconLibrary.vue'
import { renderStationStyleThumbSvg } from './style-editor/styleThumb'

const StationResources = defineAsyncComponent(() => import('./station-style/StationResources.vue'))
const MIXED_STYLE = '__mixed__' as const
type StyleChoice = StyleReference | 'inherit' | -1 | typeof MIXED_STYLE

const { store, visible, embedded, closable } = defineProps<{ store: EditorStore; visible: boolean; embedded?: boolean; closable?: boolean }>()
const emit = defineEmits<{ action: [action: string] }>()
const { map, info, primary, selection, layer, layers, busy, tool, lineKind, geometry, color, lineStyle, stationStyle, corner, shape, filled, connectionType, developer } = store
const scalePercent = ref('100')
const moveX = ref('0')
const moveY = ref('0')
const transformError = ref('')
const adjustingPath = computed(() => pathSelected.value && store.adjustPath.value === primary.value?.id && !readOnly.value)

async function applyPathScale() {
  const target = primary.value
  const percent = Number(scalePercent.value)
  if (!target || !Number.isFinite(percent) || percent < 1 || percent > 10000) {
    transformError.value = t('请输入有效数值')
    return
  }
  transformError.value = ''
  if (await store.editTool({ op: 'scale', targets: [target], factor: percent / 100 })) scalePercent.value = '100'
}

async function applyPathMove() {
  const target = primary.value
  const dx = Number(moveX.value)
  const dy = Number(moveY.value)
  if (!target || !Number.isFinite(dx) || !Number.isFinite(dy)) {
    transformError.value = t('请输入有效数值')
    return
  }
  transformError.value = ''
  if (await store.editTool({ op: 'movePath', id: target.id, delta: [dx, dy] })) {
    moveX.value = '0'
    moveY.value = '0'
  }
}
const { locale } = useEditorI18n()
const search = ref('')
const propertySearch = ref<InstanceType<typeof VlInput>>()
const propertyScroll = ref<InstanceType<typeof VlScrollArea>>()
const labelPlacementOpen = ref(false)
const openGroups = ref<Record<string, boolean>>({})
const fineTypography = ref<Record<string, boolean>>({})
const fineField = (field: EditorField) => /^\/(labelLayout|stationLabelOverrides)\/(main|secondary)\/(rotation|scaleX|scaleY|glyphAdvance|trimLines|lineHeight|lineShift)(\/|$)/.test(field.path)
const raw = ref(false)
const showRaw = computed(() => developer.value && raw.value)
let rawRevision: number | undefined
const rawError = ref('')
const rawText = ref('')
const creation = computed(() => !['select', 'pan', 'box', 'brush'].includes(tool.value))
const activeToolLabel = computed(() => toolItems.find(item => item.id === tool.value)?.label ?? '')
const object = store.primaryObject

const appearance = useStationAppearance(store, () => visible)
const { clusterScope, completeSelection, multiStationSelection, primaryStationNode,
    primaryNodeStyleCtx, stationLabelLocked, localStyleParams, stationSelectionKey,
    flushStationStyleParams } = appearance

const selectedKindLabel = computed(() => {
  const target = primary.value
  const item = object.value
  if (!target || !item) return ''
  if (target.collection === 'nodes') return item.station === true ? t('车站') : t('控制点')
  if (target.collection === 'paths') {
    const kind = item.kind
    return t(kind === 'terrain' ? '地形' : kind === 'road' ? '道路' : kind === 'segment' ? '普通线段' : '线路')
  }
  if (target.collection === 'annotations') {
    if (item.basemap === true) return t('底图')
    if (item.kind === 'note') return t('注释')
    if (item.image) return t('图片')
    if (item.iconId != null) return t('图标')
    if (item.kind === 'badge') return t('线路标识')
    return t('文字')
  }
  return t(collectionLabels[target.collection])
})
const image = computed(() => primary.value?.collection === 'annotations' ? (object.value as Annotation | null)?.image : undefined)
const aspectLocked = store.imageAspectLocked
const picked = store.pickedInterval
const readOnly = computed(() => {
  if (picked.value) return store.isLocked({ collection: 'paths', id: picked.value.interval.pathId })
  if (primary.value?.collection === 'icons' && object.value?.builtin === true) return true
  return !!info.value && !!primary.value && store.isLocked(primary.value)
})
const stackable = computed(() => visible && !!info.value && store.hasStackableSelection.value)
const ownLock = computed(() => object.value?.locked === true || (object.value?.basemap === true && object.value.locked !== false))
const editableSelection = computed(() => visible && !!info.value && store.hasEditableSelection.value)
const mapSettings = computed(() => selection.value.length === 0 && !picked.value)
const pathSelected = computed(() => primary.value?.collection === 'paths')
const section = computed(() => primary.value?.collection === 'pathOverrides' ? object.value as PathOverride | null : null)
const intervalTitle = computed(() => {
  const span = picked.value?.interval
  if (!span) return t('节点区间')
  return [span.startNodeId, span.endNodeId].map(id => {
    const node = map.value?.get({ collection: 'nodes', id })
    return node ? objectLabel(node, 'nodes') : '#' + id
  }).join(' → ')
})
const sectionPath = computed(() => {
  if (pathSelected.value) return object.value as MapPath | null
  const id = section.value?.pathId ?? picked.value?.interval.pathId
  return id === undefined ? null : map.value?.get({ collection: 'paths', id })
})
const sectionsOpen = ref(false)
const stationPlacementError = ref('')
const positions = [
  ['nw', '左上', -1, -1], ['n', '上方', 0, -1], ['ne', '右上', 1, -1],
  ['w', '左侧', -1, 0], ['center', '居中', 0, 0], ['e', '右侧', 1, 0],
  ['sw', '左下', -1, 1], ['s', '下方', 0, 1], ['se', '右下', 1, 1],
] as const
const station = computed(() => primary.value?.collection === 'nodes' && object.value?.station === true
  ? object.value as MapNode : null)
const clusterInfo = computed(() => {
  void info.value
  const instance = map.value
  const target = primary.value
  if (!visible || !instance || !target || selection.value.length !== 1 || creation.value) return
  const buildMembers = (nodeIds: number[]) => nodeIds
    .map(id => {
      const node = instance.get({ collection: 'nodes', id })
      if (!node) return null
      const lines = [...new Set(instance.connectedPaths(id))]
        .map(pathId => instance.get({ collection: 'paths', id: pathId }))
        .filter((path): path is MapPath => !!path && (!path.kind || path.kind === 'rail'))
      const label = lines.length
        ? lines.map(line => objectLabel(line, 'paths')).join(' / ')
        : objectLabel(node, 'nodes')
      return {
        id,
        label,
        color: lines[0]?.color,
        locked: store.isLocked({ collection: 'nodes', id }),
      }
    })
    .filter((m): m is { id: number; label: string; color: string | undefined; locked: boolean } => m !== null)
  if (target.collection === 'interchanges' && object.value?.connectionType === 4) {
    const link = instance.get({ collection: 'interchanges', id: target.id })
    if (!link) return
    return { kind: 'explicit' as const, linkId: target.id, members: buildMembers(link.nodeIds) }
  }
  const node = station.value
  if (!node) return
  const state = instance.inspect({ op: 'stationCluster', id: node.id })
  if (!state.links.length) return
  const linkId = state.links[0]
  const link = instance.get({ collection: 'interchanges', id: linkId })
  if (!link || link.connectionType !== 4) return
  return { kind: 'member' as const, linkId, members: buildMembers(link.nodeIds) }
})

async function removeClusterMember(linkId: number, memberId: number) {
  if (busy.value) return
  const target = { collection: 'interchanges', id: linkId } as const
  if (store.isLocked(target) || store.isLocked({ collection: 'nodes', id: memberId })) return
  await store.perform(async instance => {
    const link = instance.get(target)
    if (!link || link.connectionType !== 4) return
    const nodeIds = link.nodeIds.filter(id => id !== memberId)
    const commands: Command[] = [
      nodeIds.length < 2
        ? { op: 'remove', target }
        : { op: 'put', collection: 'interchanges', value: { ...link, nodeIds } },
    ]
    const node = instance.get({ collection: 'nodes', id: memberId })
    if (node) commands.push({ op: 'put', collection: 'nodes', value: { ...node, separateCluster: true } })
    await instance.edit(commands)
  })
}

const isExplicitCluster = computed(() =>
  primary.value?.collection === 'interchanges' && object.value?.connectionType === 4,
)

const clusterAction = computed(() => {
  void info.value
  const instance = map.value
  const target = primary.value
  if (!visible || !instance || !target || selection.value.length !== 1 || creation.value) return
  if (target.collection === 'interchanges' && object.value?.connectionType === 4) {
    const link = instance.get({ collection: 'interchanges', id: target.id })
    if (link) return { label: '解散站簇', members: link.nodeIds, links: [target.id], separate: true, dissolve: true }
  }
  const node = station.value
  if (!node) return
  if (node.separateCluster === true) return { label: '允许自动成簇', members: [node.id], links: [], separate: false }
  const state = instance.inspect({ op: 'stationCluster', id: node.id })
  if (state.clustered || state.links.length) {
    return { label: '脱离站簇', members: [node.id], links: state.links, separate: true }
  }
})
const clusterLocked = computed(() => {
  const action = clusterAction.value
  return !action || action.links.some(id => store.isLocked({ collection: 'interchanges', id })) ||
    action.members.some(id => store.isLocked({ collection: 'nodes', id }))
})
async function changeCluster() {
  const action = clusterAction.value
  if (!action || clusterLocked.value) return
  const changed = await store.perform(async instance => {
    const commands: Command[] = []
    const removed = new Set(action.members)
    for (const id of action.links) {
      const target = { collection: 'interchanges', id } as const
      const link = instance.get(target)
      if (!link || link.connectionType !== 4 || store.isLocked(target)) return
      const nodeIds = link.nodeIds.filter(member => !removed.has(member))
      commands.push(nodeIds.length < 2 ? { op: 'remove', target }
        : { op: 'put', collection: 'interchanges', value: { ...link, nodeIds } })
    }
    // Keep close neighbours from immediately recreating the cluster after removal.
    for (const id of action.members) {
      const target = { collection: 'nodes', id } as const
      const node = instance.get(target)
      if (!node || store.isLocked(target)) return
      // A transfer hub can be shared by two independently drawn connections.
      if (action.dissolve && instance.inspect({ op: 'stationCluster', id }).links.some(link => link !== action.links[0])) continue
      commands.push({ op: 'put', collection: 'nodes', value: { ...node, separateCluster: action.separate } })
    }
    return instance.edit(commands)
  })
  if (changed && primary.value?.collection === 'interchanges') store.select([])
}
const stationLines = computed(() => {
  if (!visible) return []
  const instance = map.value
  const node = station.value
  if (!instance || !node || creation.value || search.value) return []
  return [...new Set(instance.connectedPaths(node.id))].flatMap(id => {
    const target = { collection: 'paths', id } as const
    const path = instance.get(target)
    if (!path || (path.kind && path.kind !== 'rail')) return []
    return [{ target, label: objectLabel(path, 'paths'), color: path.color,
      canDetach: !['circle', 'ellipse'].includes(path.geometry?.kind ?? '') && !store.isLocked(target) }]
  })
})

async function detachStation(line: ObjectRef<'paths'>) {
  const node = station.value
  if (!node || readOnly.value) return
  await store.perform(instance => instance.detachPathNode(line.id, node.id))
}

const placement = computed(() => {
  const item = station.value
  if (!item || (item.labelLayout && item.labelLayout.alignToStation !== true)) return
  const anchor = Array.isArray(item.anchor) ? item.anchor
    : Array.isArray(item.labelOffset) ? item.labelOffset.map(value => Math.abs(value) < 1e-4 ? 0 : Math.sign(value))
    : item.labelLayout ? [0, 0] : undefined
  return positions.find(([, , x, y]) => anchor?.[0] === x && anchor[1] === y)?.[0]
})

const stationPlacementCustom = computed(() => {
  const item = station.value
  return Boolean(item && (item.labelOffset != null || item.anchor != null || item.labelLayout?.alignToStation === true))
})

function selectSection(target: ObjectRef) {
  store.select([target])
  store.propertiesOpen.value = true
}

async function placeStationLabel(value: string) {
  const result = await change('/labelPlacement', value)
  stationPlacementError.value = result ?? ''
}

const canSplit = computed(() => pathSelected.value && Array.isArray(object.value?.nodeIds) && object.value.nodeIds.length > 2)
const canMerge = computed(() => selection.value.length === 2 && selection.value.every(target => target.collection === 'paths' && !store.isLocked(target)))
const pathOptions = computed(() => {
  const instance = map.value
  if (!visible || !instance || store.loading.value || (!creation.value && !stylePanelOpen.value)) return []
  void store.generation.value
  void store.styleCatalogVersion.value
  const catalog = store.creationCatalog.value
  const pathChoices: { value: StyleReference | -1; label: string }[] = [
    { value: -1, label: t('跟随默认') },
    ...(catalog?.lines ?? []).map(([key, label]) => ({ value: `builtin:${key}` as const, label })),
  ]
  for (let offset = 0; ; ) {
    const page = instance.list('pathStyles', { offset, limit: 200 })
    for (const item of page.items) pathChoices.push({ value: item.id, label: objectLabel(item, 'pathStyles') })
    offset += page.items.length
    if (offset >= page.total || !page.items.length) break
  }
  return pathChoices
})
const stationOptions = computed<StationStyleOption[]>(() => {
  const catalog = store.creationCatalog.value
  return [
    { value: -1, label: t('跟随默认'), kind: 'default' },
    ...(catalog?.stations ?? []).map(([key, label]) => ({ value: `builtin:${key}` as const, label, kind: 'builtin' as const })),
  ]
})
const drawingPreview = computed(() => {
  if (!visible || !map.value || tool.value !== 'line' || lineKind.value === 'terrain') return undefined
  const svg = map.value.inspect({
    op: 'drawingStylePreview', line: store.drawingLineStyle.value, station: store.drawingStationStyle.value,
    color: color.value, includeStation: lineKind.value === 'rail', locale: locale.value,
  })
  return 'data:image/svg+xml,' + encodeURIComponent(svg
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    .replace('var(--style-preview-bg, var(--surface-subtle))', 'transparent'))
})
const geometryFields = computed(() => visible && tool.value === 'line'
  ? map.value?.inspect({ op: 'drawingGeometryFields', geometry: store.drawingGeometry.value, locale: locale.value }) ?? []
  : [])
const shapeFields = computed<EditorField[]>(() => [
  { path: 'width', title: t('宽度'), value: store.shapeWidth.value, min: 1, max: 100000, percent: false },
  { path: 'height', title: t('高度'), value: store.shapeHeight.value, min: 1, max: 100000, percent: false },
  { path: 'opacity', title: t('不透明度'), value: store.shapeOpacity.value, min: 0, max: 1, percent: true },
].map(field => ({ ...field, kind: 'number', options: [], note: '', readonly: false })))
const stylePanelOpen = ref(false)
const stationStyleOpen = ref(false)
const stationBatch = ref<StyleReference | -1>()
type SwitchPlan = ReturnType<typeof stationSwitchPlan>
const candidate = shallowRef<{ value: StyleReference | -1; cluster: boolean; initial?: SwitchPlan }>()
watch([stationSelectionKey, stationStyleOpen], () => { candidate.value = undefined })
async function chooseStationStyle(value: StyleChoice, cluster: boolean) {
  if (value === MIXED_STYLE || value === 'inherit') return
  const key = stationSelectionKey.value
  if (!await flushStationStyleParams() || stationSelectionKey.value !== key || !map.value) return
  const ids = switchTargets.value.map(r => r.id)
  if (!ids.length) return
  const plan = stationSwitchPlan(map.value, ids, value === -1 ? null : value, cluster, 'restore')
  if (plan.losses || plan.missing) { candidate.value = { value, cluster, initial: plan }; return }
  candidate.value = undefined
  await store.perform(plan.commit)
}
const switchTargets = computed(() => completeSelection.value.filter(row => !row.locked).map(row => row.ref))
async function applyCandidate(plan: SwitchPlan) {
  const choice = candidate.value
  const revBefore = info.value?.revision
  if (!choice || !await flushStationStyleParams() || choice !== candidate.value) return
  const activePlan = info.value?.revision !== revBefore && map.value
    ? stationSwitchPlan(map.value, switchTargets.value.map(r => r.id), choice.value === -1 ? null : choice.value, choice.cluster, 'restore')
    : plan
  const done = await store.perform(activePlan.commit)
  if (done !== undefined && candidate.value === choice) candidate.value = undefined
}
const pendingDefault = shallowRef<{ plan: ReturnType<typeof stationEditPlan>; impact: StationImpact; label: string }>()
async function reviewDefault(instance: RailMap, commands: Command[], impact: StationImpact | undefined,
  value: StyleReference | -1, cluster = false) {
  pendingDefault.value = undefined
  const plan = stationEditPlan(instance, commands, cluster)
  if (impact && (impact.incompatible || impact.removedVariants)) {
    const label = (typeof value === 'number' && value !== -1
      ? styleText(instance.get({ collection: 'stationStyles', id: value }), 'name')
      : stationOptions.value.find(item => item.value === value)?.label) || t('继承样式')
    pendingDefault.value = { plan, impact, label }
    return
  }
  await plan.commit(instance)
}
async function confirmDefault() {
  const pending = pendingDefault.value
  if (pending && await store.perform(pending.plan.commit)) pendingDefault.value = undefined
}
async function setLineStationDefault(value: StyleReference | -1) {
  const id = sectionPath.value?.id
  if (id === undefined) return
  if (!await flushStationStyleParams()) return
  await store.perform(async instance => {
    const path = instance.get({ collection: 'paths', id })
    if (!path || path.locked) return
    const plan = instance.inspect({ op: 'stationReferencePlan', path: id, target: value === -1 ? null : value })
    if (plan.missing) throw new Error(t('找不到目标样式，已保留原配置'))
    await reviewDefault(instance, plan.commands, plan.impact, value)
  })
}
const stationBatchMessage = ref('')
const styleField = computed(() => {
  if (picked.value || pathSelected.value || section.value) return 'styleId'
  if (station.value || multiStationSelection.value || primary.value?.collection === 'interchanges') return 'stationStyleId'
})

function sharedStationFieldValue(field: 'stationStyleId' | 'clusterStyleId'): StyleReference | -1 | typeof MIXED_STYLE {
  if (!multiStationSelection.value || !map.value) {
    return (object.value?.[field] as StyleReference | undefined) ?? -1
  }
  const values = completeSelection.value.map(({ node }) => (node[field] as StyleReference | undefined) ?? -1)
  const first = values[0]
  return values.every(v => v === first) ? first : MIXED_STYLE
}

const currentStationStyleValue = computed<StyleChoice>(() => {
  if (styleField.value === 'stationStyleId') {
    if (station.value || multiStationSelection.value) return sharedStationFieldValue('stationStyleId')
    if (primary.value?.collection === 'interchanges' && switchTargets.value.length > 0) {
      return sharedStationFieldValue(isExplicitCluster.value ? 'clusterStyleId' : 'stationStyleId')
    }
  }
  return (object.value?.[styleField.value ?? 'styleId'] as StyleReference | 'inherit' | undefined) ?? -1
})

const currentClusterStyleValue = computed<StyleReference | -1 | typeof MIXED_STYLE>(() =>
  sharedStationFieldValue('clusterStyleId'),
)

const objectStyleOptions = computed(() => {
  const items = pathOptions.value
  if (section.value || picked.value) return [
    { value: -1, label: t('跟随整线') }, ...items.slice(1), { value: 0, label: t('普通实线') },
  ]
  return typeof object.value?.parentId === 'number'
    ? [...items, { value: 'inherit', label: t('跟随父线路') }] : items
})

function stationStyleThumb(styleRef: StyleChoice | undefined): string | null {
  const instance = map.value
  if (!instance || styleRef === undefined || styleRef === MIXED_STYLE || styleRef === 'inherit') return null
  const version = `${store.generation.value}:${store.styleCatalogVersion.value}`
  return renderStationStyleThumbSvg(instance, styleRef === -1 ? undefined : styleRef, color.value || '#3674D5', locale.value, version)
}
const iconPreview = computed(() => {
  const target = primary.value
  if (!visible || !map.value || !object.value) return null
  const id = target?.collection === 'icons' ? target.id : object.value.iconId
  return typeof id === 'number' ? map.value.inspect({ op: 'iconPreview', id }) : null
})
const mediaPreviewTick = ref(0)
const mediaPreviewSrc = computed(() => {
  void mediaPreviewTick.value
  void info.value?.revision
  const target = primary.value
  if (!visible || !map.value || target?.collection !== 'annotations' || !object.value?.image) return null
  return map.value.editorMediaImage(target.id)?.src || null
})
let mediaPreviewRetries = 0
watch([() => visible, primary, () => info.value?.revision], () => { mediaPreviewRetries = 0 })
watch([() => visible, primary, () => info.value?.revision, mediaPreviewSrc], ([open, target, , src], _, onCleanup) => {
  if (!open || mediaPreviewRetries >= 10 || target?.collection !== 'annotations' || !object.value?.image || src) return
  const timer = setTimeout(() => {
    mediaPreviewRetries += 1
    mediaPreviewTick.value += 1
  }, 150)
  onCleanup(() => clearTimeout(timer))
})

async function setShapeField(path: string, value: JsonValue) {
  if (typeof value !== 'number') return t('请输入有效数值')
  if (path === 'width') store.shapeWidth.value = value
  if (path === 'height') store.shapeHeight.value = value
  if (path === 'opacity') store.shapeOpacity.value = value
}

async function setDefaultStyle(field: 'defaultLineStyleId' | 'defaultStationStyleId' | 'defaultClusterStyleId', value: StyleReference | -1) {
  await store.perform(async instance => {
    const { commands, impact, cluster } = defaultStyleChange(instance, field, value)
    await reviewDefault(instance, commands, impact, value, cluster)
  })
  store.invalidateStyleCatalog()
}

async function assignStyle(value: StyleChoice) {
  if (value === MIXED_STYLE) return
  const field = styleField.value
  const target = primary.value
  const interval = picked.value?.interval
  const batch = multiStationSelection.value ? switchTargets.value : null
  if (!field || (readOnly.value && !multiStationSelection.value)) return
  if (!await flushStationStyleParams()) return
  const result = await store.perform(async instance => {
    if (interval) {
      if (value === -1 || value === 'inherit') return
      const id = instance.getInfo().nextId
      await instance.edit([{ op: 'put', collection: 'pathOverrides', value: {
        ...interval, id, name: t('节点区间'), styleId: value,
      } }])
      return { collection: 'pathOverrides' as const, id }
    }
    if (field === 'stationStyleId' && (batch || target?.collection === 'nodes' || (target?.collection === 'interchanges' && switchTargets.value.length))) {
      const ids = batch?.map(r => r.id) ?? (target?.collection === 'nodes' ? [target.id] : switchTargets.value.map(r => r.id))
      const asCluster = !batch && target?.collection === 'interchanges' && isExplicitCluster.value
      await switchStationStyle(instance, ids, value === -1 || value === 'inherit' ? null : value, asCluster)
      return
    }
    if (!target) return
    const item = instance.get(target) as JsonObject | null
    if (!item) return
    const next = { ...item }
    if (value === -1) delete next[field]
    else next[field] = value
    await instance.edit([{ op: 'put', collection: target.collection, value: next } as Command])
  })
  if (result) { const open = store.propertiesOpen.value; store.select([result]); store.propertiesOpen.value = open }
}

async function applyStationBatch(value: StyleReference | -1) {
  if (!sectionPath.value || !map.value || readOnly.value || busy.value) return
  if (!await flushStationStyleParams() || !sectionPath.value || !map.value || readOnly.value) return
  const rows = stationSelection(map.value, sectionPath.value.nodeIds.map(id => ({ collection: 'nodes' as const, id })))
  const ids = rows.filter(r => !r.locked).map(r => r.ref.id)
  if (!ids.length) return
  const plan = stationSwitchPlan(map.value, ids, value === -1 ? null : value, false, 'restore')
  if (plan.missing) {
    store.setError(t('找不到目标样式，已保留原配置'))
    return
  }
  stationBatchMessage.value = ''
  const count = await store.perform(plan.commit)
  if (count !== undefined) {
    stationBatchMessage.value = count ? t('已更新 {0} 个车站', count) : t('沿途车站已使用该样式')
    stationBatch.value = undefined
  }
}

async function copyAnnotationIcon() {
  const target = primary.value
  const sourceId = object.value?.iconId
  if (!target || target.collection !== 'annotations' || typeof sourceId !== 'number' || readOnly.value) return
  const result = await store.perform(async instance => {
    const source = instance.get({ collection: 'icons', id: sourceId })
    const annotation = instance.get(target)
    if (!source || !annotation) return
    const icon: JsonObject & { id: number } = { ...source, id: instance.getInfo().nextId, name: t('{0} 副本', objectLabel(source, 'icons')) }
    delete icon.builtin
    delete icon.locked
    await instance.edit([
      { op: 'put', collection: 'icons', value: icon },
      { op: 'put', collection: 'annotations', value: { ...annotation, iconId: icon.id } } as Command,
    ])
    return icon.id
  })
  if (result !== undefined) {
    const open = store.propertiesOpen.value
    store.select([{ collection: 'icons', id: result }])
    store.propertiesOpen.value = open
  }
}
function chooseIcon(id: number | string) {
  store.placeLibraryIcon(id)
  if (store.placementIcon.value === id) emit('action', 'focus-placement')
}
const cornerDraft = ref(corner.value === undefined ? '' : String(corner.value))
const cornerError = ref('')
watch([corner, store.generation], () => {
  cornerDraft.value = corner.value === undefined ? '' : String(corner.value)
  cornerError.value = ''
})
function prepareCorner() {
  const raw = cornerDraft.value.trim()
  const value = Number(raw)
  if (raw && (!Number.isFinite(value) || value < 0 || value > 1000)) {
    cornerError.value = t('请输入 0–1000 的圆角半径')
    return
  }
  cornerError.value = ''
  corner.value = raw ? value : undefined
}
const selectionKey = computed(() => {
  const span = picked.value?.interval
  if (span) return [span.pathId, span.startVertexId ?? span.startNodeId, span.endVertexId ?? span.endNodeId].join(':')
  const targets = selection.value
  if (targets.length <= 32) return targets.map(objectKey).join(',')
  return `${targets.length}:${objectKey(targets[0])}:${objectKey(targets[targets.length >> 1])}:${objectKey(targets[targets.length - 1])}`
})
watch([selectionKey, info, stylePanelOpen], () => { pendingDefault.value = undefined })
watch(selectionKey, () => { stationBatch.value = undefined; stationBatchMessage.value = '' })
const inspector = computed<{ generation: number; key: string; schema: EditorInspector | null } | undefined>(previous => {
  const generation = store.generation.value
  const key = selectionKey.value
  // Keep fields mounted, including invalid drafts, while the same object's
  // panel is closed. Refresh values when it next becomes visible.
  if (!visible || creation.value) return previous?.generation === generation && previous.key === key ? previous : undefined
  if (selection.value.length > 1) return
  const instance = map.value
  if (!instance || !info.value) return
  const schema = picked.value
    ? instance.inspect({ op: 'intervalInspector', span: picked.value.interval, locale: locale.value })
    : instance.inspect({ op: 'inspector', target: primary.value, locale: locale.value })
  return { generation, key, schema }
})
const batch = shallowRef<{ fields: EditorField[]; targets: ObjectRef[] }>({ fields: [], targets: [] })
const shapes = [['rectangle', '矩形'], ['rounded', '圆角矩形'], ['circle', '圆'], ['ellipse', '椭圆'], ['triangle', '三角形'], ['diamond', '菱形'], ['hexagon', '六边形'], ['arrow', '箭头']] as const
const linkedFields = computed(() => {
  const target = primary.value
  const item = object.value
  if (!target || !item) return []
  const collection = target.collection
  const links: { key: string; label: string; source: Collection }[] = []
  if (['nodes', 'paths', 'annotations', 'interchanges'].includes(collection)) {
    links.push({ key: 'mapLayerId', label: '地图图层', source: 'mapLayers' }, { key: 'groupId', label: '所属分组', source: 'groups' })
  }
  if (collection === 'annotations' && !item.image && !item.iconId && item.kind !== 'note') links.push({ key: 'targetId', label: '关联线路', source: 'paths' })
  return links
})
const linkedField = ref('')
const linkPage = ref(0)
watch(linkedField, () => { linkPage.value = 0 })
const link = computed(() => linkedFields.value.find(item => item.key === linkedField.value))
const linkItems = computed(() => visible && info.value && link.value && map.value?.list(link.value.source, { limit: 50, offset: linkPage.value * 50 }))
const linkOptions = computed(() => {
  const currentLink = link.value
  const catalog = store.creationCatalog.value
  const builtins = currentLink?.source === 'pathStyles' ? (catalog?.lines ?? [])
    : currentLink?.source === 'stationStyles' ? (catalog?.stations ?? []) : []
  return [
    { value: -1 as StyleReference | -1, label: t('跟随默认') },
    ...builtins.map(([key, label]) => ({ value: `builtin:${key}` as StyleReference, label })),
    ...(linkItems.value && currentLink ? linkItems.value.items.map(item => ({
      value: item.id as StyleReference | -1, label: objectLabel(item, currentLink.source),
      disabled: (currentLink.source === 'mapLayers' && (item.visible === false || item.locked)) || (currentLink.source === 'groups' && item.locked),
    })) : []),
  ]
})

async function updateLink(value: StyleReference | -1) {
  const target = primary.value
  const source = link.value
  if (!target || !source || readOnly.value) return
  await store.perform(instance => {
    if (source.key === 'mapLayerId') return instance.moveToLayer([target], typeof value === 'number' ? Math.max(0, value) : 0)
    const item = instance.get(target)
    if (!item) throw new Error(t('对象已不存在'))
    if (value === -1) delete item[source.key]
    else item[source.key] = value
    return instance.edit([{ op: 'put', collection: target.collection, value: item } as Command])
  })
}

const batchFields = new Set(['/opacity', '/mapLayerId', '/groupId', '/visible', '/labelOrientation', '/labelHaloOpacity',
  '/labelColor', '/stationNameSize', '/stationSecondaryNameSize', '/rotation', '/textOrientation'])

watch([selectionKey, store.generation], () => {
  openGroups.value = {}
  fineTypography.value = {}
  stationStyleOpen.value = false
  stylePanelOpen.value = primary.value?.collection === 'interchanges' && object.value?.connectionType === 4
  raw.value = false
  rawError.value = ''
  linkedField.value = ''
  sectionsOpen.value = false
  stationPlacementError.value = ''
  transformError.value = ''
  scalePercent.value = '100'
  moveX.value = '0'
  moveY.value = '0'
  groupAddLine.value = undefined
})
watch(search, () => {
  const viewport = propertyScroll.value?.getViewport()
  if (viewport) viewport.scrollTop = 0
})
const batchTargets = computed(() => {
  if (!visible || selection.value.length < 2 || !info.value) return []
  return map.value?.inspect({ op: 'batchInspectorTargets', targets: selection.value }) ?? []
})
watch([batchTargets, locale], () => {
  if (!visible) return
  const instance = map.value
  const targets = selection.value
  if (!instance || !batchTargets.value.length) { batch.value = { fields: [], targets: [] }; return }
  const schemas = batchTargets.value.map(target => instance.inspect({ op: 'inspector', target, locale: locale.value }))
  const fields = schemas[0]?.groups.flatMap(group => group.fields).filter(field =>
    batchFields.has(field.path) && schemas.every(schema => schema?.groups.some(group => group.fields.some(item => item.path === field.path && item.kind === field.kind))),
  ) ?? []
  batch.value = { fields, targets }
}, { immediate: true })

const groupSelected = computed(() => primary.value?.collection === 'groups' ? object.value : null)
const groupLines = computed(() => {
  const instance = map.value
  const grp = groupSelected.value
  if (!visible || !info.value || !instance || !grp) return { members: [] as MapPath[], available: [] as MapPath[] }
  const all = instance.list('paths', { offset: 0, limit: 500 }).items
  const members: MapPath[] = []
  const available: MapPath[] = []
  for (const path of all) {
    if (path.groupId === grp.id) members.push(path)
    else if (!path.kind || path.kind === 'rail') available.push(path)
  }
  return { members, available }
})
const groupAddLine = ref<number>()
async function setPathGroup(pathId: number, groupId: number | null) {
  await store.perform(instance => instance.edit([
    { op: 'set', target: { collection: 'paths', id: pathId }, field: '/groupId', value: groupId === null ? '' : String(groupId) },
  ]))
  groupAddLine.value = undefined
}
async function toggleNodeStation() {
  if (!primary.value || primary.value.collection !== 'nodes' || readOnly.value) return
  await store.toggleNodeStation(primary.value)
}
const canEditInlineText = computed(() => {
  const target = primary.value
  const item = object.value
  if (!target || !item || readOnly.value) return false
  if (target.collection === 'nodes') return item.station === true
  if (target.collection === 'annotations') return !item.image && item.iconId == null
  return false
})

const hasVisibilityField = computed(() =>
  (inspector.value?.schema?.groups ?? []).some(group => group.fields.some(field => field.path === '/visible')),
)
const isHidden = computed(() => object.value?.visible === false)
async function toggleVisible() {
  if (!primary.value || readOnly.value || busy.value) return
  await change('/visible', isHidden.value)
}

const groups = computed(() => {
  if (batch.value.targets.length) {
    const fields = batch.value.fields.filter(field => field.path !== '/locked' && (developer.value || field.path !== '/layer'))
    return fields.length ? [{ title: t('共同属性'), fields }] : []
  }
  const sections = (inspector.value?.schema?.groups ?? [])
    .filter(item => item.fields.length && !item.fields.every(field => field.path === '/locked' || field.path === '/visible' || field.path.startsWith('/numbering/skip/')))
    .map(item => ({
      ...item,
      fields: item.fields.filter(field => !field.path.startsWith('/numbering/skip/') && (developer.value || field.path !== '/layer')),
    }))
    .filter(item => item.fields.length)
  if (!primary.value) return sections
  const priority = ['/name', '/secondaryName', '/text', '/secondaryText', '/color', '/labelColor', '/geometry/kind', '/position/0']
  const tagged = sections.map(section => {
    const idx = priority.findIndex(path => section.fields.some(field => field.path === path))
    return { section, rank: idx < 0 ? priority.length : idx }
  })
  tagged.sort((a, b) => a.rank - b.rank)
  return tagged.map(entry => entry.section)
})

const searchTokens = computed(() => search.value.normalize('NFKC').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean))
const matchingFields = computed(() => {
  const tokens = searchTokens.value
  if (!tokens.length) return null
  const matched = new Set<string>()
  for (const group of groups.value) {
    const groupText = group.title.normalize('NFKC').toLocaleLowerCase()
    for (const field of group.fields) {
      const text = `${groupText} ${field.title} ${field.note ?? ''}`.normalize('NFKC').toLocaleLowerCase()
      if (tokens.every(token => text.includes(token))) matched.add(field.path)
    }
  }
  return matched
})
const stationPositionMatches = computed(() => {
  if (!station.value) return false
  const tokens = searchTokens.value
  if (!tokens.length) return true
  const text = t('站名位置').normalize('NFKC').toLocaleLowerCase()
  return tokens.every(token => text.includes(token))
})
const searchMatchCount = computed(() => {
  if (!matchingFields.value) return 0
  return matchingFields.value.size + (stationPositionMatches.value ? 1 : 0)
})

const commonGroupFields = new Set(['/name', '/numbering/enabled', '/numbering/prefix', '/connectionType'])
function groupOpen(group: { title: string; fields: EditorField[] }, index: number) {
  if (matchingFields.value) return true
  if (group.title in openGroups.value) return openGroups.value[group.title]
  if (station.value) {
    return group.fields.some(field => field.path === '/name' || field.path.startsWith('/numbering/'))
  }
  return index < (mapSettings.value ? 2 : 1)
    || group.fields.some(field => commonGroupFields.has(field.path) || field.path.startsWith('/numbering/'))
    || ((pathSelected.value || !!section.value || !!picked.value) && group.fields.some(field => field.path === '/color'))
}

function keepSearchGroupOpen(event: MouseEvent) {
  if (!matchingFields.value || !(event.target instanceof Element)) return
  const header = event.target.closest('.vl-accordion-head')
  if (header?.parentElement === event.currentTarget) event.stopPropagation()
}

const liveFields: Partial<Record<Collection, readonly PresentationField[]>> = {
  paths: ['/color', '/opacity', '/width'],
  annotations: ['/color', '/opacity'],
  nodes: ['/labelColor', '/labelScale', '/labelHaloOpacity'],
}
const textFields = computed(() => {
  const target = primary.value
  const item = object.value
  if (!target || !item) return
  const { collection, id } = target
  const isStation = collection === 'nodes' && item.station === true
  const isLabel = collection === 'annotations' && item.kind !== 'note' && !item.image && item.iconId == null
  if ((collection !== 'nodes' && collection !== 'annotations') || (!isStation && !isLabel)) return
  const fields = inspector.value?.schema?.groups.flatMap(group => group.fields)
  const main = fields?.find(field => field.path === (isStation ? '/name' : '/text'))
  const secondary = fields?.find(field => field.path === (isStation ? '/secondaryName' : '/secondaryText'))
  if (main) return { target: { collection, id }, main, secondary }
})
let previewedTextField: string | undefined
let previewedOffsetField: string | undefined
let painted: { map: RailMap; field: string } | undefined
const labelOffsetPathPattern = /^\/(?:(?:labelLayout|stationLabelOverrides)\/(?:main|secondary)\/offset|labelOffset)\/[01]$/

function preview(field?: EditorField, value?: JsonValue) {
  const instance = map.value
  if (value === undefined) {
    if (previewedTextField && (!field || previewedTextField === field.path)) {
      previewedTextField = undefined
      store.propertyTextPreview.value = undefined
    }
    if (previewedOffsetField && (!field || previewedOffsetField === field.path)) {
      previewedOffsetField = undefined
      store.propertyLabelOffsetPreview.value = undefined
    }
    if (!painted || (field && painted.field !== field.path)) return
    const previous = painted.map
    painted = undefined
    if (instance === previous && !store.isolatedView.value) void previous.setOverrides([]).catch(store.setError)
    return
  }
  const target = primary.value
  if (!instance || !target || !field || busy.value || readOnly.value) return
  const text = textFields.value
  if (text && typeof value === 'string' && (field.path === text.main.path || field.path === text.secondary?.path)) {
    if (value === field.value) { preview(field); return }
    previewedTextField = field.path
    store.propertyTextPreview.value = {
      target: text.target,
      text: field.path === text.main.path ? value : String(text.main.value ?? ''),
      secondaryText: field.path === text.secondary?.path ? value : String(text.secondary?.value ?? ''),
    }
    return
  }
  if (target.collection === 'nodes' && typeof value === 'number' && labelOffsetPathPattern.test(field.path)) {
    if (value === field.value) { preview(field); return }
    previewedOffsetField = field.path
    store.propertyLabelOffsetPreview.value = {
      target: { collection: 'nodes', id: target.id },
      path: field.path,
      value,
    }
    return
  }
  if (store.isolatedView.value) return
  const path = field.path as PresentationField
  if (!liveFields[target.collection]?.includes(path)) return
  painted = { map: instance, field: path }
  void instance.setOverrides([{ target, fields: { [path]: value } }]).catch(store.setError)
}
watch([selectionKey, store.editing, () => visible, tool], () => preview())
watch(store.generation, () => { painted = undefined; previewedTextField = undefined; previewedOffsetField = undefined })
onBeforeUnmount(() => preview())

async function change(path: string, value: JsonValue) {
  const targets = [...selection.value]
  if (busy.value) return t('请等待当前操作完成')
  if (picked.value) {
    if (readOnly.value) return t('线路已锁定')
    const result = await store.editPickedInterval(path, value)
    return result ? undefined : store.error.value || t('无法保存此属性')
  }
  let opposite: { field: string; value: number } | undefined
  if (image.value && aspectLocked.value && typeof value === 'number' && (path === '/image/width' || path === '/image/height')) {
    const { width = 100, height = 100 } = image.value
    const isWidth = path === '/image/width'
    const scaled = isWidth ? value / width * height : value / height * width
    if (!Number.isFinite(scaled) || scaled < 0.1 || scaled > 100000) return t('等比尺寸超出范围')
    opposite = { field: isWidth ? '/image/height' : '/image/width', value: scaled }
  }
  const result = await store.perform(async instance => {
    if (!targets.length) {
      await instance.editWithTool({ op: 'settings', field: path, value, locale: locale.value })
    } else {
      const editable = targets.length > 1 ? targets.filter(target => !store.isLocked(target)) : targets
      if (!editable.length) return false
      await instance.edit(editable.flatMap<Command>(target => [
        { op: 'set', target, field: path, value },
        ...(opposite ? [{ op: 'set' as const, target, ...opposite }] : []),
      ]))
    }
    return true
  })
  return result ? undefined : store.error.value || t('无法保存此属性')
}

function openRaw() {
  if (raw.value) { raw.value = false; return }
  rawRevision = info.value?.revision
  rawError.value = ''
  rawText.value = JSON.stringify(object.value ?? map.value?.getRoot('settings') ?? {}, null, 2)
  raw.value = true
}

async function saveRaw() {
  if (!showRaw.value || readOnly.value) return
  const target = primary.value
  try {
    const value = JSON.parse(rawText.value) as JsonObject
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(t('请输入有效的 JSON 对象'))
    const result = await store.perform(async instance => {
      if (!showRaw.value || instance.getInfo().revision !== rawRevision) throw new Error(t('项目已更改，请重新检查样式修改'))
      if (target) {
        if (value.id !== target.id) throw new Error(t('不能修改对象编号'))
        await instance.edit([{ op: 'put', collection: target.collection, value } as Command])
      } else await instance.edit([{ op: 'root', root: 'settings', value }])
      return true
    })
    if (result) rawRevision = map.value?.getInfo().revision
    if (result && target && (target.collection === 'pathStyles' || target.collection === 'stationStyles')) {
      store.invalidateStyleCatalog()
    }
    rawError.value = result ? '' : store.error.value
  } catch (reason) { rawError.value = String(reason instanceof Error ? reason.message : reason) }
}
</script>

<template>
  <VlPanel hide-header :scrollable="false" class="editor-panel inspector-panel" :aria-label="t('属性')">
    <template #toolbar>
    <header v-if="!embedded" class="panel-heading">
      <strong>{{ creation ? t('创建设置') : object && primary ? objectLabel(object, primary.collection) : selection.length > 1 ? t('所选对象') + ' · ' + selection.length : picked ? intervalTitle : t('地图设置') }}</strong>
      <VlBadge v-if="creation && activeToolLabel" tone="primary" size="xs" class="inspector-kind-badge">{{ t(activeToolLabel) }}</VlBadge>
      <VlBadge v-else-if="!creation && selectedKindLabel" tone="neutral" size="xs" class="inspector-kind-badge">{{ selectedKindLabel }}</VlBadge>
      <slot name="layout" />
      <VlButton v-if="!creation && !picked && developer && selection.length <= 1" size="xs" :active="raw" @click="openRaw">JSON</VlButton>
      <VlIconButton v-if="closable" icon="close" size="sm" surface="transparent" :title="t('关闭')" :aria-label="t('关闭')" @click="store.propertiesOpen.value = false" />
    </header>
    <div v-if="!creation && !showRaw" class="panel-controls">
      <VlInput ref="propertySearch" v-model="search" clearable prefix-icon="search" :placeholder="t('搜索属性')" :aria-label="t('搜索属性')"
        @keydown.esc.stop="search && ((search = ''), propertySearch?.focus())" />
      <small v-if="matchingFields && searchMatchCount > 0" class="inline-hint" role="status">{{ t('找到 {0} 项属性', searchMatchCount) }}</small>
    </div>
    </template>
    <VlScrollArea v-if="creation" class="panel-scroll">
    <div class="panel-body-content field-stack">
      <p class="creation-hint" role="note">{{ t(toolHints[tool]) }}</p>
      <VlSelect v-model="layer" :label="t('地图图层')" :disabled="tool === 'line' && store.drawingCount.value > 0" :options="layers.length ? layers.map(item => ({ value: item.id, label: item.name, disabled: item.locked || item.visible === false })) : [{ value: 0, label: t('默认图层') }]" />
      <template v-if="tool === 'line'">
        <VlSelect v-model="lineKind" :label="t('线路类型')" :disabled="store.drawingCount.value > 0" :options="options([['rail', '客运线路'], ['road', '道路'], ['segment', '普通线段'], ['terrain', '地形']])" />
        <VlSelect :model-value="geometry" :label="t('走线')" :options="options(drawingGeometryOptions)" @update:model-value="store.setDrawingGeometry" />
        <VlSelect v-if="lineKind !== 'terrain'" :model-value="lineStyle ?? -1" :label="t('线路样式')" :options="pathOptions"
          @update:model-value="lineStyle = $event === -1 ? undefined : $event as StyleReference" />
        <img v-if="drawingPreview" class="drawing-style-preview" :src="drawingPreview" :alt="t('绘线样式预览')" width="220" height="62">
        <VlInput v-model="cornerDraft" :label="t('圆角半径')" :placeholder="t('跟随默认')" :error="cornerError"
          inputmode="decimal" @change="prepareCorner" @keydown.enter.prevent="prepareCorner" />
        <InspectorField v-for="field in geometryFields" :key="field.path" :field="field"
          :commit="async value => { store.setDrawingGeometryParameter(field.path, value); return undefined }"
          :preview="value => store.setDrawingGeometryParameter(field.path, value, true)" />
        <VlSwitch v-if="lineKind === 'terrain'" v-model="filled" :label="t('填充区域')" />
      </template>
      <template v-if="tool === 'shape'">
        <div class="shape-picker-wrap">
          <span class="flat-label">{{ t('形状') }}</span>
          <div class="shape-picker-grid" role="radiogroup" :aria-label="t('形状')">
            <VlButton v-for="[id, label] in shapes" :key="id" variant="outline" class="shape-choice"
              role="radio" :aria-checked="shape === id" :active="shape === id"
              :title="t(label)" @click="shape = id">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
                <rect v-if="id === 'rectangle'" x="4" y="6" width="16" height="12" />
                <rect v-else-if="id === 'rounded'" x="4" y="6" width="16" height="12" rx="3" />
                <circle v-else-if="id === 'circle'" cx="12" cy="12" r="7" />
                <ellipse v-else-if="id === 'ellipse'" cx="12" cy="12" rx="8" ry="5.5" />
                <polygon v-else-if="id === 'triangle'" points="12,5 20,19 4,19" />
                <polygon v-else-if="id === 'diamond'" points="12,4 20,12 12,20 4,12" />
                <polygon v-else-if="id === 'hexagon'" points="7,5 17,5 21,12 17,19 7,19 3,12" />
                <polygon v-else points="4,9 13,9 13,5 20,12 13,19 13,15 4,15" />
              </svg>
              <span>{{ t(label) }}</span>
            </VlButton>
          </div>
        </div>
        <VlSwitch v-model="filled" :label="t('填充区域')" />
        <InspectorField v-for="field in shapeFields" :key="field.path" :field="field"
          :commit="value => setShapeField(field.path, value)" />
      </template>
      <StationStylePicker
        v-if="tool === 'station' || (tool === 'line' && lineKind === 'rail')"
        :store="store"
        :label="t('车站样式')"
        :model-value="stationStyle ?? -1"
        :options="stationOptions"
        @update:model-value="stationStyle = $event === -1 ? undefined : $event" />
      <template v-if="tool === 'connect'">
        <VlSelect :model-value="connectionType" :label="t('换乘类型')" :options="options(connectionTypeOptions)"
          @update:model-value="connectionType = Number($event) as 0 | 1 | 2 | 3 | 4" />
      </template>
      <template v-if="tool === 'line' || tool === 'shape'">
        <label class="editor-color">{{ t('颜色') }}<input v-model="color" type="color" @change="updateColor(color)" :aria-label="t('颜色')"></label>
        <div v-if="tool === 'line' && lineKind === 'terrain'" class="terrain-presets" role="group" :aria-label="t('地形配色')">
          <VlButton v-for="[, label, preset] in terrainColorPresets" :key="preset" variant="outline" size="sm" class="terrain-chip"
            :active="color === preset" :aria-pressed="color === preset" @click="color = preset; updateColor(preset)">
            <span class="line-color-dot" :style="{ backgroundColor: preset }"></span><span>{{ t(label) }}</span>
          </VlButton>
        </div>
        <div v-else class="color-presets" role="group" :aria-label="t('线路色预设')">
          <VlButton v-for="preset in lineColorPresets" :key="preset" variant="outline" size="xs" class="color-preset-btn"
            :style="{ '--swatch-color': preset }" :active="color === preset" :aria-label="preset" :aria-pressed="color === preset"
            :title="preset" @click="color = preset; updateColor(preset)" />
        </div>
        <ColorLibrary :value="color" @pick="color = $event; updateColor($event)" />
      </template>
      <div v-if="tool === 'media'" class="field-stack">
        <BuiltinIconLibrary :store="store" @place="chooseIcon" />
        <ProjectIconLibrary :store="store" @place="chooseIcon" />
        <VlButton variant="primary" :disabled="busy" @click="emit('action', 'add-media')">{{ t('导入图片 / SVG') }}</VlButton>
        <VlButton :disabled="busy" @click="emit('action', 'add-basemap')">{{ t('添加底图') }}</VlButton>
        <VlButton variant="outline" :disabled="busy" @click="emit('action', 'import-styles')">{{ t('导入图标包') }}</VlButton>
        <span class="empty-text">{{ t('也可直接点击画布任意位置放置图片或 SVG 图标') }}</span>
      </div>
    </div>
    </VlScrollArea>
    <VlScrollArea v-else-if="showRaw" class="panel-scroll">
    <div class="panel-body-content field-stack">
      <EditorTextarea v-model="rawText" :error="rawError" label="JSON" :rows="16" :readonly="readOnly" />
      <VlButton variant="primary" :disabled="busy || readOnly" @click="saveRaw">{{ t('应用') }}</VlButton>
    </div>
    </VlScrollArea>
    <VlScrollArea v-else ref="propertyScroll" class="panel-scroll">
    <div class="panel-body-content field-stack">
      <template v-if="!mapSettings && !picked && !matchingFields">
        <div v-if="primary || canMerge || stackable" class="button-row object-actions" role="group" :aria-label="t('对象操作')">
          <VlButton v-if="primary && ['paths', 'nodes', 'annotations', 'interchanges', 'pathOverrides'].includes(primary.collection)" size="sm" icon="rail-locate" :disabled="busy" @click="store.locate(primary)">{{ t('定位') }}</VlButton>
          <VlButton v-if="primary && ['paths', 'pathOverrides'].includes(primary.collection)" size="sm" icon="palette" variant="secondary" :disabled="busy || readOnly" @click="store.styleTarget.value = primary; store.panel.value = 'styles'">{{ t('样式') }}</VlButton>
          <VlButton v-if="canEditInlineText && primary" size="sm" icon="edit" :disabled="busy" @click="store.editInline(primary)">{{ t(primary.collection === 'nodes' ? '编辑站名' : '编辑文字') }}</VlButton>
          <VlButton v-if="canMerge" size="sm" variant="secondary" :disabled="busy" @click="emit('action', 'merge-lines')">{{ t('合并线路') }}</VlButton>
          <VlButton v-if="pathSelected" size="sm" :variant="adjustingPath ? 'secondary' : 'neutral'" :disabled="busy || readOnly" :active="adjustingPath"
            @click="store.setTool('select'); store.adjustPath.value = adjustingPath ? undefined : primary?.id">{{ t('调整') }}</VlButton>
          <VlButton v-if="primary && !section && (primary.collection !== 'icons' || ownLock)" size="sm" :icon="ownLock ? 'rail-unlock' : 'rail-lock'" :disabled="busy || (readOnly && !ownLock)"
            @click="store.setLocked(primary, !ownLock)">{{ t(ownLock ? '解锁' : '锁定') }}</VlButton>
          <VlButton v-if="primary && !section && hasVisibilityField" size="sm" :icon="isHidden ? 'eye' : 'eye-off'" :disabled="busy || readOnly"
            @click="toggleVisible">{{ t(isHidden ? '显示' : '隐藏') }}</VlButton>
          <VlDropdown v-if="stackable" :items="stackingActions.map(([id, label]) => ({ id, label: t(label), disabled: busy }))" @select="item => emit('action', item.id)">
            <template #trigger="{ open }"><VlButton size="sm" aria-haspopup="menu" :aria-expanded="open" :disabled="busy">{{ t('叠放顺序') }}</VlButton></template>
          </VlDropdown>
          <VlButton v-if="pathSelected" size="sm" :disabled="busy || readOnly" @click="emit('action', 'number-line')">{{ t('整线编号') }}</VlButton>
          <VlButton v-if="pathSelected" size="sm" :disabled="busy || readOnly" @click="emit('action', 'add-line-badge')">{{ t('添加线路标识') }}</VlButton>
          <VlButton v-if="pathSelected" size="sm" :disabled="busy || readOnly || !canSplit" @click="emit('action', 'split-line')">{{ t('拆分线路') }}</VlButton>
          <VlButton v-if="pathSelected && developer" size="sm" :disabled="busy || readOnly" @click="emit('action', 'reverse-line')">{{ t('反转线路') }}</VlButton>
          <VlButton v-if="clusterAction" size="sm" :disabled="busy || readOnly || clusterLocked" @click="changeCluster">{{ t(clusterAction.label) }}</VlButton>
          <VlButton v-if="primary?.collection === 'nodes'" size="sm" :disabled="busy || readOnly" @click="toggleNodeStation">{{ t(object?.station ? '转为控制点' : '转为车站') }}</VlButton>
          <VlButton v-if="primary?.collection === 'nodes'" size="sm" :disabled="busy || readOnly" @click="store.turnNode(primary)">{{ t('转向') }}</VlButton>
          <VlButton size="sm" :disabled="busy || !editableSelection" @click="emit('action', 'duplicate')">{{ t('创建副本') }}</VlButton>
          <VlButton size="sm" variant="danger" icon="trash" :disabled="busy || !editableSelection" @click="emit('action', 'delete')">{{ t('删除') }}</VlButton>
        </div>
      </template>
      <VlAlert v-if="primary?.collection === 'icons' && object?.builtin === true" tone="info">{{ t('内置图标为只读资源') }}</VlAlert>
      <VlAlert v-else-if="readOnly && primary && !ownLock" tone="warning">{{ t('随所属对象锁定') }}</VlAlert>
      <VlAlert v-else-if="readOnly && object?.basemap === true" tone="info">{{ t('底图已锁定（仍可调整不透明度）') }}</VlAlert>
      <StationResources v-if="primary?.collection === 'stationStyles' && selection.length === 1" :key="primary.id" :store="store" :reference="primary.id" />
      <VlAccordion v-if="!search && (station || multiStationSelection)" v-model="stationStyleOpen" class="panel-section" bordered
        :title="t(multiStationSelection ? '车站样式（批量 {0} 站）' : '样式', completeSelection.length)">
        <div v-if="stationStyleOpen" class="panel-section-body field-stack">
          <StationStylePicker
            :store="store"
            :label="t('车站样式')"
            :model-value="candidate && !candidate.cluster ? candidate.value : (currentStationStyleValue === 'inherit' ? -1 : currentStationStyleValue)"
            :preview-reference="candidate && !candidate.cluster ? candidate.value : currentStationStyleValue === -1 ? (primaryNodeStyleCtx?.markerRef ?? -1) : (currentStationStyleValue === '__mixed__' || currentStationStyleValue === 'inherit' ? undefined : currentStationStyleValue)"
            :options="stationOptions"
            :disabled="busy || (!multiStationSelection && readOnly) || (multiStationSelection && !editableSelection)"
            @update:model-value="chooseStationStyle($event, false)" />
          <StationStylePicker
            :store="store"
            :label="t('换乘组合样式')"
            :model-value="candidate?.cluster ? candidate.value : currentClusterStyleValue"
            :preview-reference="candidate?.cluster ? candidate.value : currentClusterStyleValue === -1 ? (primaryNodeStyleCtx?.clusterRef ?? -1) : (currentClusterStyleValue === '__mixed__' ? undefined : currentClusterStyleValue)"
            :options="stationOptions"
            :disabled="busy || (!multiStationSelection && readOnly) || (multiStationSelection && !editableSelection)"
            @update:model-value="chooseStationStyle($event, true)" />
          <StationResources v-if="station && completeSelection.length === 1 && primaryNodeStyleCtx && (clusterScope ? primaryNodeStyleCtx.clusterRef : primaryNodeStyleCtx.markerRef)"
            :key="stationSelectionKey" :store="store" :node="primaryStationNode" :params="localStyleParams" :cluster="clusterScope"
            :reference="(clusterScope ? primaryNodeStyleCtx.clusterRef : primaryNodeStyleCtx.markerRef)!" />
          <StationTrial :developer="developer" v-if="candidate && map" :key="String(candidate.value) + candidate.cluster" :instance="map" :rows="completeSelection" :choice="candidate"
            :busy="busy" :fallback="stationStyleThumb(candidate.value)" @apply="applyCandidate" @cancel="candidate = undefined" />
        </div>
      </VlAccordion>
      <StationAppearancePanel :store="store" :appearance="appearance" />
      <VlAccordion v-if="clusterInfo && !search" :key="selectionKey + ':cluster-members'" :default-open="clusterInfo.kind === 'explicit'"
        class="panel-section" bordered :title="t('站簇成员')" :count="clusterInfo.members.length">
        <div class="panel-section-body field-stack">
          <ul class="outline-list">
            <li v-for="member in clusterInfo.members" :key="member.id" class="outline-row">
              <VlButton size="sm" shape="rect" class="outline-name" :active="primary?.collection === 'nodes' && primary.id === member.id"
                @click="selectSection({ collection: 'nodes', id: member.id })">
                <span class="line-color-bar" :style="{ backgroundColor: member.color ?? '#64748b' }"></span>
                <span class="outline-label">{{ member.label }}</span>
              </VlButton>
              <VlButton size="xs" :disabled="busy || readOnly || member.locked"
                @click="removeClusterMember(clusterInfo.linkId, member.id)">{{ t('移出') }}</VlButton>
            </li>
          </ul>
          <VlButton v-if="clusterInfo.kind === 'member'" size="sm" variant="secondary"
            @click="selectSection({ collection: 'interchanges', id: clusterInfo.linkId })">{{ t('选中站簇') }}</VlButton>
        </div>
      </VlAccordion>
      <VlAccordion v-if="groupSelected && !search" default-open class="panel-section" bordered :title="t('组内线路')" :count="groupLines.members.length">
        <div class="panel-section-body field-stack">
          <ul v-if="groupLines.members.length" class="outline-list">
            <li v-for="line in groupLines.members" :key="line.id" class="outline-row">
              <VlButton size="sm" shape="rect" class="outline-name" @click="selectSection({ collection: 'paths', id: line.id })">
                <span class="line-color-bar" :style="{ backgroundColor: line.color ?? '#64748b' }"></span>
                <span class="outline-label">{{ objectLabel(line, 'paths') }}</span>
              </VlButton>
              <VlButton size="xs" :disabled="busy || readOnly" @click="setPathGroup(line.id, null)">{{ t('移出') }}</VlButton>
            </li>
          </ul>
          <VlEmptyState v-else compact :title="t('暂无线路')" />
          <div v-if="groupLines.available.length && !readOnly" class="group-add-row">
            <VlSelect v-model="groupAddLine" :aria-label="t('添加线路到分组')" :options="groupLines.available.map(line => ({ value: line.id, label: objectLabel(line, 'paths') }))" />
            <VlButton size="sm" :disabled="busy || groupAddLine === undefined" @click="groupAddLine !== undefined && setPathGroup(groupAddLine, groupSelected.id)">{{ t('添加') }}</VlButton>
          </div>
        </div>
      </VlAccordion>
      <div v-if="(iconPreview || mediaPreviewSrc) && !search" class="icon-resource-details">
        <span v-if="iconPreview" class="icon-resource-preview" v-html="iconPreview"></span>
        <span v-else-if="mediaPreviewSrc" class="icon-resource-preview is-media"><img :src="mediaPreviewSrc" alt=""></span>
        <div v-if="primary?.collection === 'icons'" class="button-row">
          <VlButton size="sm" variant="primary" icon="plus" :disabled="busy || !!store.drawingCount.value"
            @click="chooseIcon(primary.id)">{{ t('放置图标') }}</VlButton>
          <VlButton v-if="object?.builtin !== true" size="sm" :disabled="busy || readOnly"
            @click="emit('action', 'replace-svg-icon')">{{ t('替换 SVG') }}</VlButton>
        </div>
        <VlButton v-else-if="primary?.collection === 'annotations' && iconPreview" size="sm" :disabled="busy || readOnly"
          @click="copyAnnotationIcon">{{ t('复制为自定义图标') }}</VlButton>
        <small v-else-if="image?.width && image?.height" class="inline-hint">{{ Math.round(image.width) }} × {{ Math.round(image.height) }}</small>
      </div>
      <VlAccordion v-if="!search && (mapSettings || (styleField && !station && !multiStationSelection))" v-model="stylePanelOpen" class="panel-section" bordered
        :title="t(mapSettings ? '默认绘图样式' : '样式')">
        <div v-if="stylePanelOpen" class="panel-section-body field-stack">
          <template v-if="mapSettings">
            <VlSelect :label="t('默认线路样式')" :model-value="store.projectSettings.value?.defaultLineStyleId as StyleReference ?? -1"
              :options="pathOptions" :disabled="busy" @update:model-value="setDefaultStyle('defaultLineStyleId', $event as StyleReference | -1)" />
            <StationStylePicker
              :store="store"
              :label="t('默认车站样式')"
              :model-value="(store.projectSettings.value?.defaultStationStyleId as StyleReference | undefined) ?? -1"
              :options="stationOptions"
              :disabled="busy"
              @update:model-value="setDefaultStyle('defaultStationStyleId', $event)" />
            <StationStylePicker
              :store="store"
              :label="t('默认换乘组合样式')"
              :model-value="(store.projectSettings.value?.defaultClusterStyleId as StyleReference | undefined) ?? -1"
              :options="stationOptions"
              :disabled="busy"
              @update:model-value="setDefaultStyle('defaultClusterStyleId', $event)" />
          </template>
          <template v-else-if="styleField">
            <StationStylePicker
              v-if="styleField === 'stationStyleId'"
              :store="store"
              :label="t(isExplicitCluster ? '换乘组合样式' : '车站样式')"
              :model-value="currentStationStyleValue === 'inherit' ? -1 : currentStationStyleValue"
              :options="stationOptions"
              :disabled="busy || readOnly"
              @update:model-value="assignStyle($event)" />
            <VlSelect v-else :label="t('线路样式')"
              :model-value="currentStationStyleValue"
              :options="objectStyleOptions"
              :disabled="busy || readOnly"
              @update:model-value="assignStyle($event as StyleChoice)" />
            <template v-if="pathSelected && sectionPath && (!sectionPath.kind || sectionPath.kind === 'rail')">
              <StationStylePicker
                :store="store"
                :label="t('线路默认车站样式')"
                :model-value="(sectionPath.defaultStationStyleId as StyleReference | undefined) ?? -1"
                :options="stationOptions"
                :disabled="busy || readOnly"
                @update:model-value="setLineStationDefault($event)" />
              <StationStylePicker
                :store="store"
                :label="t('沿线站点样式')"
                :model-value="stationBatch"
                :placeholder="t('选择要批量应用的样式')"
                :options="stationOptions"
                :disabled="busy || readOnly"
                @update:model-value="applyStationBatch($event)" />
              <small v-if="stationBatchMessage" role="status">{{ stationBatchMessage }}</small>
            </template>
          </template>
          <VlAlert v-if="pendingDefault" tone="warning">
            <strong>{{ pendingDefault.plan.cluster ? t('换乘组合') : t('站点符号') }} · {{ pendingDefault.label }}</strong>
            <div>{{ t('涉及 {0} 站，其中已锁定 {1} 站', pendingDefault.impact.stations, pendingDefault.impact.locked) }}</div>
            <div>{{ t('未沿用 {0} 项参数和 {1} 项变体', pendingDefault.impact.incompatible, pendingDefault.impact.removedVariants) }}</div>
            <VlButton size="sm" :disabled="busy" @click="confirmDefault">{{ t('应用') }}</VlButton>
            <VlButton size="sm" variant="ghost" @click="pendingDefault = undefined">{{ t('取消') }}</VlButton>
          </VlAlert>
        </div>
      </VlAccordion>
      <VlCard v-if="adjustingPath" :title="t('路径变换')" accent-side="left" accent-tone="secondary" bordered padding="sm" :aria-label="t('路径变换')">
        <div class="field-stack">
          <div class="inspector-field-row with-slider">
            <VlInput v-model="scalePercent" :label="t('缩放比例（%）')" inputmode="decimal" @keydown.enter.prevent="applyPathScale" />
            <VlSlider class="compact-slider" :min="10" :max="400" :model-value="Number(scalePercent) || 100"
              :label="t('缩放比例（%）')" :show-value="false" @update:model-value="scalePercent = String($event)" />
          </div>
          <VlButton size="sm" :disabled="busy" @click="applyPathScale">{{ t('应用缩放') }}</VlButton>
          <div class="worksheet-row">
            <VlInput v-model="moveX" :label="t('水平移动')" inputmode="decimal" @keydown.enter.prevent="applyPathMove" />
            <VlInput v-model="moveY" :label="t('垂直移动')" inputmode="decimal" @keydown.enter.prevent="applyPathMove" />
          </div>
          <div class="button-row">
            <VlButton size="sm" :disabled="busy" @click="applyPathMove">{{ t('应用移动') }}</VlButton>
            <VlButton size="sm" variant="primary" @click="store.adjustPath.value = undefined">{{ t('完成变换') }}</VlButton>
          </div>
          <VlAlert v-if="transformError" tone="danger" role="alert">{{ transformError }}</VlAlert>
        </div>
      </VlCard>
      <VlButton v-if="(section || picked) && sectionPath" size="sm" @click="selectSection({ collection: 'paths', id: sectionPath.id })">
        {{ t('选择区间所属整线') }}
      </VlButton>
      <VlAccordion v-if="stationLines.length && !matchingFields" :key="selectionKey + ':station-lines'" class="panel-section" bordered
        :title="t('所属线路')" :count="stationLines.length">
        <ul class="panel-section-body outline-list">
          <li v-for="line in stationLines" :key="line.target.id" class="outline-row">
            <VlButton size="sm" shape="rect" class="outline-name" :title="line.label" @click="selectSection(line.target)">
              <span class="line-color-bar" :style="{ backgroundColor: line.color ?? '#64748b' }"></span>
              <span class="outline-label">{{ line.label }}</span>
            </VlButton>
            <VlButton size="sm" :disabled="busy || readOnly || !line.canDetach"
              :aria-label="t('从 {0} 脱离', line.label)" @click="detachStation(line.target)">{{ t('脱离') }}</VlButton>
          </li>
        </ul>
      </VlAccordion>
      <VlAccordion v-if="!picked && sectionPath && sectionPath.nodeIds.length > 1 && !['circle', 'ellipse'].includes(sectionPath.geometry?.kind ?? '') && !search"
        :key="selectionKey + ':sections'" v-model="sectionsOpen" class="panel-section" bordered :title="t('线路区间')">
        <div v-if="sectionsOpen" class="panel-section-body">
          <PathSections :store="store" :path="sectionPath" :selected="section ?? undefined"
            :readonly="readOnly" @select="selectSection" />
        </div>
      </VlAccordion>
      <VlAccordion v-if="stationPositionMatches"
        :key="selectionKey + ':label-placement'" :model-value="!!search || labelPlacementOpen" @update:model-value="labelPlacementOpen = $event" class="panel-section" bordered :title="t('站名位置')">
        <div class="panel-section-body">
          <div class="station-position-grid" role="group" :aria-label="t('站名方位')">
            <VlButton v-for="[id, label] in positions" :key="id" size="sm"
              :active="placement === id" :aria-pressed="placement === id" :disabled="busy || readOnly || stationLabelLocked"
              @click="placeStationLabel(id)">{{ t(label) }}</VlButton>
          </div>
          <VlButton size="sm" variant="secondary"
            :disabled="busy || readOnly || stationLabelLocked || !stationPlacementCustom"
            @click="placeStationLabel('default')">{{ t('恢复默认') }}</VlButton>
          <VlAlert v-if="stationPlacementError" tone="danger" role="alert">{{ stationPlacementError }}</VlAlert>
        </div>
      </VlAccordion>
      <VlAccordion v-if="mapSettings && !search" class="panel-section" bordered :title="t('底图')">
        <div class="panel-section-body button-row">
          <VlButton size="sm" variant="primary" :disabled="busy" @click="emit('action', 'add-basemap')">{{ t('添加底图') }}</VlButton>
          <VlButton size="sm" variant="secondary" :disabled="busy" @click="emit('action', 'manage-basemap')">{{ t('管理已有底图') }}</VlButton>
        </div>
      </VlAccordion>
      <VlEmptyState v-if="matchingFields?.size === 0 && !stationPositionMatches" compact
        :title="t('没有匹配的属性')" :cta-label="t('清除搜索')" @action="search = ''; propertySearch?.focus()" />
      <VlAccordion v-for="(item, index) in groups" v-show="!matchingFields || item.fields.some(field => matchingFields?.has(field.path))"
        :key="store.generation.value + ':' + selectionKey + ':' + item.title" :model-value="groupOpen(item, index)"
        class="panel-section" bordered :title="item.title" @update:model-value="openGroups[item.title] = $event"
        @click.capture="keepSearchGroupOpen">
        <div class="panel-section-body">
          <VlSwitch v-if="image && item.fields.some(field => field.path === '/image/width' || field.path === '/image/height')"
            v-model="aspectLocked" :label="t('锁定比例')" :disabled="busy || readOnly" />
          <VlSwitch v-if="!matchingFields && item.fields.some(fineField)" v-model="fineTypography[item.title]" :label="t('高级排版')" />
          <small v-if="item.fields.some(f => f.stationTypography)" class="style-helper-note">{{ t('站名跟随车站样式，单独调整的属性优先生效。') }}</small>
          <InspectorField v-for="field in item.fields" v-show="matchingFields ? matchingFields.has(field.path) : !fineField(field) || fineTypography[item.title]"
            :key="field.path" :field="field"
            :multiline="!!station && (field.path === '/name' || field.path === '/secondaryName')"
            :disabled="busy || (!!picked && readOnly) || (primary?.collection === 'icons' && object?.builtin === true) || (selection.length > 1 && !editableSelection) || (readOnly && !(object?.basemap === true && field.path === '/opacity'))"
            :resettable="!!primary && ['/geometry/corner', '/labelHaloOpacity', '/badge/cornerRadius'].includes(field.path)"
            :force-commit="selection.length > 1"
            :commit="value => change(field.path, value)" :preview="value => preview(field, value)" />
        </div>
      </VlAccordion>
      <VlAccordion v-if="developer && linkedFields.length && !search" class="panel-section" bordered :title="t('关联对象')">
        <div class="panel-section-body">
          <VlSelect v-model="linkedField" :label="t('属性')" :options="linkedFields.map(item => ({ value: item.key, label: t(item.label) }))" />
          <VlSelect v-if="link" :model-value="(object?.[link.key] as StyleReference | undefined) ?? -1" :options="linkOptions" :label="t(link.label)"
            :disabled="readOnly || busy" searchable @update:model-value="updateLink($event as StyleReference | -1)" />
          <VlPagination v-if="linkItems && linkItems.total > 50" :page="linkPage + 1"
            :total-pages="Math.ceil(linkItems.total / 50)" :max-visible="3" @update:page="linkPage = $event - 1" />
        </div>
      </VlAccordion>
    </div>
    </VlScrollArea>
  </VlPanel>
</template>
