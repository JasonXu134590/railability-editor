import { community, getCloudPublication, loadCloudSave, saveCloud, saveRemixWork, setCloudLocation, type CloudSave, type CloudWorkInfo, type RemixSource } from './community'
import { stationParamBuffer } from './stationParams'
import { clearStationSelectionCache } from './stationStyleSdk'
import { clearStationThumbCache } from '@/components/style-editor/styleThumb'
import { computed, markRaw, ref, shallowRef, watch } from 'vue'
import { useThemeMode } from '@mizauka/valance-ui-vue'
import { RailMap, type Bounds, type Command, type DocumentInfo, type DrawingInsertion, type EditorEdit, type EditorQueryResults, type EditorWorkerResults, type JsonObject, type JsonValue, type LoadStage, type ObjectRef, type PathGeometry, type PickedInterval, type Point, type Source, type StyleReference, type View } from '@railability/editor-sdk'
import { t, useEditorI18n } from './i18n'
import { editorViewOptions, loadCanvasPreferences, saveCanvasPreferences } from './canvasPreferences'
import { drawingGeometries, type DrawingGeometryChoice } from './labels'
import { isNativeFile, writeLocalDocument, type ConflictChoice, type LocalDocument, type LocalHandle } from './localDocument'
import {
  clearRecoverySnapshot, DEV_KEY, downloadBlob,
  loadAutosaveSettings, loadDeveloperMode, listRecoverySnapshots, loadSnapSettings,
  loadWorkspaceMode, sanitizeFilename, saveAutosaveSettings,
  saveDeveloperMode, saveRecoverySnapshot, saveSnapSettings, saveWorkspaceMode,
  type RecoveryRecord,
} from './storage'

export type Tool = 'select' | 'pan' | 'box' | 'line' | 'shape' | 'station' | 'node' | 'text' | 'connect' | 'media' | 'brush'
export type Panel = 'content' | 'layers' | 'styles' | 'toolbox' | 'ai'
export interface ViewBookmark extends JsonObject {
  name: string
  x: number
  y: number
  zoom: number
  projection?: '2d' | '2.5d'
  rotation?: number
  pitch?: number
  elevation?: number
}
interface InlineDraft {
  note?: boolean
  target: ObjectRef
  field: string
  value: string
  initialValue: string
  secondaryField?: string
  secondaryValue?: string
  initialSecondaryValue?: string
}

export interface TextPreview {
  target: ObjectRef<'nodes' | 'annotations'>
  text: string
  secondaryText: string
}

export interface LabelOffsetPreview {
  target: ObjectRef<'nodes'>
  path: string
  value: number
}

export const sameObject = (a?: ObjectRef | null, b?: ObjectRef | null) => a?.collection === b?.collection && a?.id === b?.id
export const objectKey = (target: ObjectRef) => target.collection + ':' + target.id
const newBackupId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-')

export function createEditorStore() {
  const map = shallowRef<RailMap | null>(null)
  const info = shallowRef<DocumentInfo | null>(null)
  const view = shallowRef<View>({ x: 0, y: 0, zoom: 1 })
  const zoom = shallowRef(1)
  const overlayDiagnostics = { milliseconds: null as number | null }
  let navigatingCount = 0
  const navigatingListeners = new Set<(active: boolean) => void>()
  function setNavigating(active: boolean) {
    const before = navigatingCount > 0
    navigatingCount = Math.max(0, navigatingCount + (active ? 1 : -1))
    const after = navigatingCount > 0
    if (before !== after) navigatingListeners.forEach(fn => fn(after))
  }
  function onNavigating(fn: (active: boolean) => void) {
    navigatingListeners.add(fn)
    return () => { navigatingListeners.delete(fn) }
  }
  let interacting = false
  function setInteracting(active: boolean) { interacting = active }
  function isInteracting() { return interacting }
  let lastCursorReadout = ''
  const cursorListeners = new Set<(text: string) => void>()
  function setCursorReadout(text: string) {
    if (text === lastCursorReadout) return
    lastCursorReadout = text
    cursorListeners.forEach(fn => fn(text))
  }
  function onCursorReadout(fn: (text: string) => void) {
    cursorListeners.add(fn)
    fn(lastCursorReadout)
    return () => { cursorListeners.delete(fn) }
  }
  const autosaveStatus = ref('')
  const commitInline = shallowRef<(() => void) | undefined>()
  const selection = shallowRef<ObjectRef[]>([])
  const selectionKeys = computed(() => new Set(selection.value.map(objectKey)))
  const region = shallowRef<Bounds | null>(null)
  const mode = ref(loadWorkspaceMode())
  const tool = ref<Tool>('select')
  const panel = ref<Panel | null>(window.innerWidth > 960 && loadWorkspaceMode() === 'edit' ? 'content' : null)
  const propertiesOpen = ref(false)
  const snap = shallowRef(loadSnapSettings())
  const developerPreference = ref(loadDeveloperMode())
  const developer = computed({
    get: () => developerPreference.value,
    set(enabled: boolean) {
      developerPreference.value = enabled
      saveDeveloperMode(enabled)
    },
  })
  const canvasPreferences = shallowRef(loadCanvasPreferences())
  const autosave = shallowRef(loadAutosaveSettings())
  const busy = ref(false)
  const saving = ref(false)
  const loading = ref(true)
  const loadStage = ref<LoadStage>()
  const reportLoadStage = (stage: LoadStage) => { loadStage.value = stage }
  const error = ref('')
  const errorCode = ref('')
  const savedRevision = ref<number>()
  const generation = ref(0)
  const layer = ref(0)
  const isolatedLayer = ref<number>()
  const isolatedPath = ref<number>()
  const isolatedView = computed(() => isolatedLayer.value !== undefined || isolatedPath.value !== undefined)
  const boxFilters = ref(15)
  const grid = ref(true)
  const lineKind = ref<'rail' | 'road' | 'segment' | 'terrain'>('rail')
  const lineControlPoint = ref(false)
  const pickedInterval = shallowRef<PickedInterval>()
  const workbenchPreview = shallowRef<EditorWorkerResults['workbenchPreview']>()
  const multiSelect = ref(false)
  const geometry = ref<DrawingGeometryChoice>('inherit')
  const geometryParameters = shallowRef<PathGeometry>({})
  const liveGeometryParameter = shallowRef<{ key: string; value: JsonValue }>()
  const color = ref('#e85d48')
  const lineStyle = ref<StyleReference>()
  const stationStyle = ref<StyleReference>()
  // Numeric style IDs are local to one document; builtin favorites persist across sessions.
  const STATION_FAVORITES_KEY = 'railx.stationStyleFavorites.v1'
  function loadStationFavorites(): Set<StyleReference> {
    try {
      const raw = JSON.parse(localStorage.getItem(STATION_FAVORITES_KEY) ?? '[]')
      if (Array.isArray(raw)) {
        return new Set(raw.filter((v): v is `builtin:${string}` => typeof v === 'string' && v.startsWith('builtin:')))
      }
    } catch { /* ignore */ }
    return new Set()
  }
  function saveStationFavorites(favorites: ReadonlySet<StyleReference>) {
    try {
      const builtins = [...favorites].filter((v): v is `builtin:${string}` => typeof v === 'string' && v.startsWith('builtin:'))
      localStorage.setItem(STATION_FAVORITES_KEY, JSON.stringify(builtins))
    } catch { /* quota */ }
  }
  const stationFavorites = ref<Set<StyleReference>>(loadStationFavorites())
  function toggleStationFavorite(reference: StyleReference, force?: boolean) {
    const next = new Set(stationFavorites.value)
    const enable = force ?? !next.has(reference)
    if (enable) next.add(reference)
    else next.delete(reference)
    stationFavorites.value = next
    saveStationFavorites(next)
  }
  const styleCatalogVersion = ref(0)
  function invalidateStyleCatalog() { styleCatalogVersion.value++ }
  const corner = ref<number>()
  const snapEnabled = ref(true)
  const shape = ref('rectangle')
  const shapeWidth = ref(120)
  const shapeHeight = ref(80)
  const shapeOpacity = ref(1)
  const filled = ref(true)
  const connectionType = ref<0 | 1 | 2 | 3 | 4>(0)
  const connectionStart = ref<number>()
  const brushSource = shallowRef<ObjectRef>()
  const mediaPoint = shallowRef<Point>()
  const placementIcon = ref<number | string>()
  const imageAspectLocked = ref(true)
  const context = shallowRef<{
    point: Point; screen: Point; target: ObjectRef | null; candidates: ObjectRef[];
    interval?: PickedInterval; keyboard?: boolean;
  }>()
  const floating = shallowRef<{ point: Point; target: ObjectRef }>()
  const adjustPath = ref<number>()
  const finishDrawing = shallowRef<() => void>()
  const undoDrawingPoint = shallowRef<() => void>()
  const cancelDrawing = shallowRef<() => void>()
  const drawingCount = ref(0)
  const minimumDrawingPoints = computed(() => lineKind.value === 'terrain' && filled.value ? 3 : 2)
  const drawingLength = ref<number | null>(null)
  const history = shallowRef<{ title: string; revision: number; owner?: string }[]>([])
  const historyIndex = ref(0)
  let historyAction: 'undo' | 'redo' | undefined
  let historyOwner: string | undefined
  let historyLabel = ''
  const styleTarget = shallowRef<ObjectRef>()
  const inline = shallowRef<InlineDraft | null>(null)
  const propertyTextPreview = shallowRef<TextPreview>()
  const propertyLabelOffsetPreview = shallowRef<LabelOffsetPreview>()
  const pendingRecovery = shallowRef<RecoveryRecord | null>(null)
  const linkedName = ref('')
  const { locale } = useEditorI18n()
  const { resolvedTheme } = useThemeMode()
  const screenDark = computed(() => resolvedTheme.value === 'dark')
  const name = computed(() => String(info.value?.metadata.name || t('未命名地图')))
  const bookmarks = computed(() => (info.value?.metadata.viewBookmarks ?? []) as ViewBookmark[])
  const stationHighlight = shallowRef<{cluster: boolean; ids: Set<number>}>()
  const stationParams = stationParamBuffer()
  const dirty = computed(() => !!info.value && (info.value.revision !== savedRevision.value || !!stationParams.draft.value))
  const editing = computed(() => mode.value !== 'browse')
  const primary = computed(() => selection.value.length === 1 ? selection.value[0] : undefined)
  const primaryObject = computed(() => info.value && primary.value ? map.value?.get(primary.value) : null)
  let lastLayersJson = ''
  const layers = computed<EditorQueryResults['layers']>(previous => {
    if (!info.value || !map.value) { lastLayersJson = ''; return [] }
    const next = map.value.inspect({ op: 'layers', locale: locale.value })
    const serialized = JSON.stringify(next)
    if (previous && serialized === lastLayersJson) return previous
    lastLayersJson = serialized
    return next
  })
  let lastSettingsJson = ''
  const projectSettings = computed<JsonObject | undefined>(previous => {
    if (!info.value || !map.value) { lastSettingsJson = ''; return undefined }
    const next = map.value.getRoot('settings')
    const serialized = JSON.stringify(next)
    if (previous && serialized === lastSettingsJson) return previous
    lastSettingsJson = serialized
    return next
  })
  const canvasBackground = computed(() => {
    // Match the SDK's on-screen background outside the canvas.
    if (screenDark.value) return '#273033'
    if (!info.value) return undefined
    const background = projectSettings.value?.background
    return typeof background === 'string' ? background : '#ffffff'
  })
  const pathSelectionMode = computed(() => String(projectSettings.value?.pathSelectionMode ?? 'path'))
  const projectDrawingGeometry = computed(() => {
    const value = projectSettings.value?.defaultPathGeometry
    if (value && typeof value === 'object' && !Array.isArray(value) && drawingGeometries.some(([kind]) => kind === value.kind)) {
      return value as PathGeometry
    }
    return { kind: 'auto' } as const
  })
  const drawingGeometry = computed<PathGeometry>(() => {
    const project = projectDrawingGeometry.value
    const kind = geometry.value === 'inherit' ? project.kind : geometry.value
    const inherited = geometry.value === 'inherit' ? project : {}
    return { ...inherited, ...geometryParameters.value, kind, ...(corner.value !== undefined ? { corner: corner.value } : {}),
      ...(kind === 'auto' ? { independent: true } : {}) }
  })
  const previewDrawingGeometry = computed<PathGeometry>(() => {
    const parameter = liveGeometryParameter.value
    return parameter ? { ...drawingGeometry.value, [parameter.key]: parameter.value } : drawingGeometry.value
  })
  const creationCatalog = computed(() => map.value?.inspect({ op: 'creationCatalog', locale: locale.value }))
  function creationStyle(collection: 'pathStyles' | 'stationStyles', reference: typeof lineStyle, setting: string) {
    return computed(() => {
      void styleCatalogVersion.value
      const fallback = projectSettings.value?.[setting]
      const selected = reference.value
      if (typeof selected === 'string' || selected === 0 ||
          (selected !== undefined && map.value?.get({ collection, id: selected }))) return selected
      if (typeof fallback === 'number' || typeof fallback === 'string' && fallback.startsWith('builtin:')) {
        return fallback as StyleReference
      }
    })
  }
  const drawingLineStyle = creationStyle('pathStyles', lineStyle, 'defaultLineStyleId')
  const drawingStationStyle = creationStyle('stationStyles', stationStyle, 'defaultStationStyleId')

  const activeLayerName = computed(() => layers.value.find(item => item.id === layer.value)?.name ?? t('默认图层'))
  let epoch = 0
  let lifecycle: AbortController | undefined
  let recoveryTimer: ReturnType<typeof setInterval> | undefined
  let recoveryTask: Promise<void> | undefined
  let recoveredRevision: number | undefined
  let linkedFile: LocalDocument | undefined
  let backupId = newBackupId()

  function select(targets: ObjectRef[], bounds: Bounds | null = null) {
    const changed = !!pickedInterval.value || targets.length !== selection.value.length || targets.some((target, i) => !sameObject(target, selection.value[i]))
    pickedInterval.value = undefined
    if (changed) {
      selection.value = targets
      adjustPath.value = undefined
      floating.value = undefined
      if (inline.value && !targets.some(target => sameObject(target, inline.value?.target))) {
        if (commitInline.value) commitInline.value()
        else inline.value = null
      }
    }
    region.value = bounds
  }

  function selectInterval(interval: PickedInterval) {
    select([])
    pickedInterval.value = interval
  }

  function selectionMembers(target: ObjectRef) {
    return map.value?.inspect({ op: 'selectionMembers', target }) ?? [target]
  }

  function toggleSelection(targets: ObjectRef[]) {
    const keys = new Set(targets.map(objectKey))
    const selectedKeys = selectionKeys.value
    if (targets.every(target => selectedKeys.has(objectKey(target)))) {
      select(selection.value.filter(target => !keys.has(objectKey(target))))
    } else {
      select([...selection.value, ...targets.filter(target => !selectedKeys.has(objectKey(target)))])
    }
  }

  async function editPickedInterval(field: string, value: JsonValue) {
    const picked = pickedInterval.value
    if (!picked) return
    const open = propertiesOpen.value
    const result = await editTool({
      op: 'setPickedInterval', span: picked.interval, field, value, name: t('节点区间'),
    })
    if (!result) return
    const [target] = result
    if (target) {
      select([target])
      propertiesOpen.value = open
    }
    return true
  }

  function startInline(target: ObjectRef, field: string, value: string, secondaryField?: string, secondaryValue?: string) {
    inline.value = { target, field, value, initialValue: value, secondaryField, secondaryValue, initialSecondaryValue: secondaryValue }
  }

  function editInline(target: ObjectRef) {
    const instance = map.value
    const item = instance?.get(target)
    if (!instance || !item || isLocked(target)) return false
    if (target.collection === 'nodes' && item.station === true) {
      startInline(target, 'name', String(item.name ?? ''), 'secondaryName', String(item.secondaryName ?? ''))
    } else if (target.collection === 'annotations' && !item.image && item.iconId == null) {
      if (item.kind === 'note') {
        const value = String(item.text ?? '')
        inline.value = { target, field: 'text', note: true, value, initialValue: value }
        return true
      }
      let text = String(item.text ?? '')
      let secondary = String(item.secondaryText ?? '')
      if (typeof item.targetId === 'number' && !text.trim()) {
        const path = instance.get({ collection: 'paths', id: item.targetId })
        text = String(path?.name ?? text)
        if (!secondary.trim()) secondary = String(path?.secondaryName ?? secondary)
      }
      startInline(target, 'text', text, 'secondaryText', secondary)
    } else return false
    return true
  }

  const lockedCache = new Map<string, boolean>()
  let lockedCacheMap: RailMap | null = null
  let lockedCacheRevision: number | undefined

  function isLocked(target: ObjectRef) {
    const instance = map.value
    if (!instance) return true
    const revision = info.value?.revision
    if (instance !== lockedCacheMap || revision !== lockedCacheRevision) {
      lockedCache.clear()
      lockedCacheMap = instance
      lockedCacheRevision = revision
    }
    const key = objectKey(target)
    const cached = lockedCache.get(key)
    if (cached !== undefined) return cached
    const locked = (target.collection === 'icons' && instance.get(target)?.builtin === true)
      || (instance.inspect({ op: 'locked', target }) ?? true)
    lockedCache.set(key, locked)
    return locked
  }

  const hasEditableSelection = computed(() => {
    void info.value?.revision
    return selection.value.some(target => !isLocked(target))
  })
  const hasStackableSelection = computed(() => {
    void info.value?.revision
    return selection.value.some(target => ['paths', 'nodes', 'annotations', 'interchanges'].includes(target.collection) && !isLocked(target))
  })

  function setLocked(target: ObjectRef, locked: boolean) {
    return perform(instance => instance.edit([{ op: 'set', target, field: '/locked', value: locked }]))
  }

  function turnNode(target: ObjectRef) {
    if (target.collection !== 'nodes' || isLocked(target)) return
    return perform(async instance => {
      const node = instance.get({ collection: 'nodes', id: target.id })
      if (!node) return
      historyLabel = '转向'
      return instance.edit([{ op: 'set', target, field: '/direction', value: (node.direction ?? 0) === 0 ? 1 : 0 }])
    })
  }

  function connectStations(nodeIds: number[], kind = connectionType.value) {
    return perform(async instance => {
      const link = { nodeIds, mapLayerId: layer.value, connectionType: kind }
      const commands: Command[] = []
      for (const id of nodeIds) {
        const target = { collection: 'nodes', id } as const
        const node = instance.get(target)
        if (!node?.station || isLocked(target)) {
          setError(t('此节点已锁定，请先在属性中解锁'))
          return
        }
        if (kind === 4 && node.separateCluster === true) {
          commands.push({ op: 'put', collection: 'nodes', value: { ...node, separateCluster: false } })
        }
      }
      if (!commands.length) return instance.create('interchanges', link)
      // Explicitly reconnecting an independent station must restore it in the same undo step.
      const id = instance.getInfo().nextId
      commands.push({ op: 'put', collection: 'interchanges', value: { ...link, id } })
      await instance.edit(commands)
      return { id }
    })
  }

  function toggleNodeStation(target: ObjectRef) {
    if (target.collection !== 'nodes' || isLocked(target)) return
    return perform(async instance => {
      const node = instance.get({ collection: 'nodes', id: target.id })
      if (!node) return
      const nextStation = node.station !== true
      historyLabel = nextStation ? '转为车站' : '转为控制点'
      const next = {
        ...node,
        station: nextStation,
        ...(nextStation && node.name === undefined ? { name: '', secondaryName: '' } : {}),
      }
      return instance.edit([{ op: 'put', collection: 'nodes', value: next }])
    })
  }

  function placeNode(point: Point, station: boolean, insertion?: DrawingInsertion | null, layerId = layer.value) {
    const rawStyle = stationStyle.value
    const validStyle = typeof rawStyle === 'number' && rawStyle !== 0 && !map.value?.get({ collection: 'stationStyles', id: rawStyle })
      ? undefined
      : rawStyle
    if (insertion) {
      return editTool({
        op: 'insertPathVertex', path: insertion.path, after: insertion.after,
        point: insertion.point, direction: insertion.direction, station, styleId: validStyle,
      }).then(result => result?.[0])
    }
    return perform(async instance => {
      const node = await instance.create('nodes', {
        position: [...point], station, mapLayerId: layerId,
        direction: 0, ...(station ? { name: '', secondaryName: '', stationStyleId: validStyle } : {}),
      })
      return { collection: 'nodes' as const, id: node.id }
    })
  }

  function usePlacementNode(id: number, station: boolean) {
    return perform(async instance => {
      const target = { collection: 'nodes' as const, id }
      const item = instance.get(target)
      if (!item) return
      if (isLocked(target)) { setError(t('此节点已锁定，请先在属性中解锁')); return }
      if (station && item.station !== true) {
        await instance.edit([{ op: 'put', collection: 'nodes', value: { ...item, station: true } }])
      }
      return target
    })
  }

  async function nudgeSelection(targets: ObjectRef[], [dx, dy]: Point) {
    const target = targets.length === 1 ? targets[0] : undefined
    const bounds = region.value
    const shift: Point = [dx, dy]
    if (!dx && !dy) return
    if (target?.collection === 'nodes' || target?.collection === 'annotations') {
      await perform(async instance => {
        const item = instance.get(target)
        if (!Array.isArray(item?.position) || isLocked(target) || item.basemap === true) return
        const [x, y] = item.position
        if (typeof x !== 'number' || typeof y !== 'number') return
        await instance.edit([
          { op: 'set', target, field: '/position/0', value: x + dx },
          { op: 'set', target, field: '/position/1', value: y + dy },
        ])
      })
    } else if (target?.collection === 'paths') {
      if (isLocked(target)) return
      await editTool({ op: 'movePath', id: target.id, delta: shift })
    } else if (targets.length > 1) {
      targets = targets.filter(item => !isLocked(item))
      if (!targets.length) return
      const result = await editTool({ op: 'transform', targets, center: [0, 0], degrees: 0, delta: shift })
      if (result && bounds && region.value === bounds) region.value = map.value?.inspect({ op: 'selectionBounds', targets }) ?? null
    }
  }

  function fitMap() {
    const instance = map.value
    if (!instance) return
    const bounds = instance.getBounds()
    if (!bounds) { instance.fit(); return }
    const width = instance.element.clientWidth
    const height = instance.element.clientHeight
    const padding = Math.min(56, Math.max(18, Math.round(width * 0.065)), Math.round(height / 4))
    instance.fitBounds(bounds, padding)
  }

  function fitSelection() {
    const instance = map.value
    if (!instance) return
    let bounds = instance.inspect({ op: 'selectionBounds', targets: selection.value, includeLabels: true }) ?? region.value
    if (pickedInterval.value) {
      for (const run of pickedInterval.value.outline) {
        for (const [x, y] of run) {
          bounds = bounds ? [Math.min(bounds[0], x), Math.min(bounds[1], y), Math.max(bounds[2], x), Math.max(bounds[3], y)] : [x, y, x, y]
        }
      }
    }
    if (!bounds) return
    const [left, top, right, bottom] = bounds
    const padX = Math.max(0, (100 - (right - left)) / 2)
    const padY = Math.max(0, (100 - (bottom - top)) / 2)
    const gutter = Math.min(72, instance.element.clientWidth / 6, instance.element.clientHeight / 6)
    instance.fitBounds([left - padX, top - padY, right + padX, bottom + padY], gutter)
  }

  async function rotateSelection(degrees: number, targets = selection.value) {
    const instance = map.value
    if (!instance || busy.value) return
    const bounds = instance.inspect({ op: 'selectionBounds', targets }) ?? region.value
    if (!bounds) return
    const center: Point = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2]
    const result = await editTool({ op: 'transform', targets, center, degrees, delta: [0, 0] })
    if (result) region.value = null
    return result
  }

  function locate(target: ObjectRef, navigateOnly = false) {
    const instance = map.value
    if (!instance) return
    const object = instance.get(target)
    if (!object) return
    let point = Array.isArray(object.position) ? object.position as [number, number] : undefined
    if (target.collection === 'paths') point = [...instance.pointOnPath(target.id, 0.5)]
    if (target.collection === 'pathOverrides') {
      const bounds = instance.inspect({ op: 'selectionBounds', targets: [target] })
      if (bounds) point = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2]
    }
    if (!point && Array.isArray(object.nodeIds)) {
      const id = object.nodeIds[0]
      if (typeof id === 'number') point = instance.get({ collection: 'nodes', id })?.position
    }
    if (point) instance.setCenter(point, Math.max(instance.getView().zoom, 0.65))
    if (editing.value && !navigateOnly) {
      select([target])
      if (object.kind === 'note') editInline(target)
    }
  }

  function isolateLine(id?: number) {
    if (drawingCount.value) return
    return perform(async instance => {
      await instance.setOverrides(id === undefined ? [] : [
        { target: { collection: 'paths', id }, fields: { '/isolateLine': true } },
      ])
      isolatedPath.value = id
      isolatedLayer.value = undefined
      await instance.clearRoute()
      if (id !== undefined) {
        setTool('select')
        select([{ collection: 'paths', id }])
      }
    }, id === undefined)
  }

  function selectLineStations(id: number) {
    if (drawingCount.value) return
    const stations = map.value?.inspect({ op: 'lineStations', id })
    if (!stations?.length) return
    setTool('select')
    select(stations)
  }

  async function addLineBadge(id: number, anchor?: Point) {
    const line = { collection: 'paths', id } as const
    const badge = await perform(async instance => {
      const path = instance.get(line)
      if (!path || isLocked(line)) return
      const layer = path.mapLayerId ?? 0
      const owner = instance.get({ collection: 'mapLayers', id: layer })
      if (owner?.visible === false || owner?.locked) throw new Error(t('请先显示并解锁目标图层'))
      const node = path.nodeIds.length === 1 ? instance.get({ collection: 'nodes', id: path.nodeIds[0] }) : null
      const position = anchor ?? node?.position ?? instance.pointOnPath(id, .5)
      return instance.create('annotations', { kind: 'lineBadge', targetId: id, mapLayerId: layer, position: [...position] })
    })
    if (badge) {
      setTool('select')
      select([{ collection: 'annotations', id: badge.id }])
    }
  }

  let pendingSelectionAfterChange: ObjectRef[] | undefined

  function editTool(edit: EditorEdit, file?: Blob) {
    return perform(async instance => {
      historyLabel = edit.op
      if (edit.op === 'mergeNodes') {
        pendingSelectionAfterChange = [{ collection: 'nodes', id: edit.target }]
      }
      try {
        return await instance.editWithTool(edit, file)
      } finally {
        pendingSelectionAfterChange = undefined
      }
    })
  }

  async function deleteSelected() {
    const instance = map.value
    const revision = info.value?.revision
    const document = generation.value
    const targets = selection.value.filter(target => !isLocked(target))
    if (!instance || !targets.length) return
    for (const { collection, id } of targets) {
      if (collection !== 'stationStyles') continue
      const settings = instance.getRoot('settings')
      if (settings.defaultStationStyleId === id || settings.defaultClusterStyleId === id ||
          instance.inspect({ op: 'styleReferences', station: true, id }).length) {
        setError(new Error(t('样式仍在使用，请先替换引用')))
        return
      }
    }
    const result = await editTool({ op: 'deleteSelection', targets })
    if (!result || map.value !== instance || generation.value !== document || info.value?.revision === revision) return
    region.value = null
  }

  function setDrawingGeometry(value: DrawingGeometryChoice) {
    if (geometry.value !== value) geometryParameters.value = {}
    liveGeometryParameter.value = undefined
    geometry.value = value
    if (value === 'inherit') corner.value = undefined
  }

  function setDrawingGeometryParameter(path: string, value?: JsonValue, preview = false) {
    const key = path.slice('/geometry/'.length)
    if (preview) liveGeometryParameter.value = value === undefined ? undefined : { key, value }
    else if (value !== undefined) geometryParameters.value = { ...geometryParameters.value, [key]: value }
  }

  function setTool(next: Tool) {
    if (!editing.value || loading.value) return
    placementIcon.value = undefined
    tool.value = next
  }

  function placeLibraryIcon(id: number | string) {
    if (!editing.value || loading.value || busy.value || drawingCount.value) return
    if (typeof id === 'number') select([{ collection: 'icons', id }])
    setTool('media')
    placementIcon.value = id
  }

  function setError(reason: unknown) {
    if (reason instanceof Error && (reason.name === 'AbortError' || ('code' in reason && reason.code === 'ABORTED'))) return
    errorCode.value = reason && typeof reason === 'object' && 'code' in reason ? String(reason.code) : ''
    error.value = reason instanceof Error ? reason.message : String(reason)
  }

  const showGrid = computed(() => editing.value && grid.value)
  const useNativePan = computed(() => !editing.value || tool.value === 'pan')
  watch(mode, value => { document.documentElement.dataset.workspaceMode = value }, { immediate: true, flush: 'sync' })
  watch([map, editing, showGrid, screenDark], ([instance, notes, grid, dark]) => {
    instance?.setEditorView(notes, grid, dark)
  }, { flush: 'sync' })
  // Canvas gestures update the SDK's pan state while the surface is bound.
  watch([map, useNativePan], ([instance, pan]) => {
    instance?.setInteraction({ pan, zoom: true, keyboard: true, viewAngle: true })
  }, { flush: 'sync' })
  watch(canvasPreferences, saveCanvasPreferences)
  let lastRenderOptionsKey = ''
  let lastViewOptionsKey = ''
  let lastOptionsMap: RailMap | null = null
  watch([map, developer, canvasPreferences], ([instance, enabled, preferences]) => {
    if (!enabled || !preferences.detailed) overlayDiagnostics.milliseconds = null
    if (!instance) { lastOptionsMap = null; lastRenderOptionsKey = ''; lastViewOptionsKey = ''; return }
    const sameMap = instance === lastOptionsMap
    lastOptionsMap = instance
    const renderOptions = {
      level: enabled && preferences.mode !== 'auto' ? Number(preferences.mode) as 0 | 1 | 2 : undefined,
      pixelRatio: preferences.rasterScale === 'auto' ? undefined
        : preferences.rasterScale === 'native' ? 'native' as const : Number(preferences.rasterScale),
      wheelSensitivity: preferences.wheelSensitivity,
      wheelInverted: preferences.wheelInverted,
    }
    const renderKey = JSON.stringify(renderOptions)
    if (!sameMap || renderKey !== lastRenderOptionsKey) {
      lastRenderOptionsKey = renderKey
      instance.setEditorRenderOptions(renderOptions)
    }
    const viewOpts = editorViewOptions(preferences, enabled)
    const viewKey = JSON.stringify(viewOpts)
    if (!sameMap || viewKey !== lastViewOptionsKey) {
      lastViewOptionsKey = viewKey
      instance.setEditorViewOptions(viewOpts)
    }
  }, { flush: 'sync' })
  watch(() => canvasPreferences.value.historyLimit, limit => {
    const dropped = Math.max(0, historyIndex.value - limit)
    history.value = history.value.slice(dropped, historyIndex.value + limit)
    historyIndex.value -= dropped
    if (map.value) info.value = map.value.getInfo()
  })
  watch(mode, next => {
    saveWorkspaceMode(next)
    if (next === 'browse' && (isolatedPath.value !== undefined || isolatedLayer.value !== undefined)) {
      isolatedPath.value = undefined
      isolatedLayer.value = undefined
      void map.value?.setOverrides([])
    }
  })
  watch(snap, saveSnapSettings)
  watch(autosave, settings => {
    saveAutosaveSettings(settings)
    scheduleRecovery()
  })

  function scheduleRecovery() {
    clearInterval(recoveryTimer)
    if (autosave.value.enabled) recoveryTimer = setInterval(() => { void recoverLater() }, autosave.value.intervalSeconds * 1000)
  }

  async function recoverLater() {
    const instance = map.value
    if (!instance || busy.value || saving.value || isInteracting() || !dirty.value || recoveredRevision === info.value?.revision || recoveryTask) return
    const loadGeneration = generation.value
    const link = linkedFile
    const settings = autosave.value
    const id = backupId
    recoveryTask = (async () => {
      const result = await instance.save()
      const current = () => map.value === instance && loadGeneration === generation.value && autosave.value === settings
      if (!current() || !dirty.value || result.revision === savedRevision.value) return
      if (link) {
        const writable = () => current() && linkedFile === link && !saving.value && autosave.value.enabled
        const saved = await writeLocalDocument(link, result.blob, writable).catch(() => undefined)
        if (saved && saved !== 'copy' && current() && linkedFile === link) {
          linkedFile = saved
          linkedName.value = saved.handle.name
          savedRevision.value = result.revision
        autosaveStatus.value = community ? t('已保存到社区') : ''
          if (info.value?.revision === result.revision) await clearRecoverySnapshot(id).catch(() => {})
          return
        }
        if (current() && linkedFile === link && !saving.value) {
          autosaveStatus.value = t('无法写回原文件，修改将保存到本地备份')
        }
      }
      if (!current() || !dirty.value) return
      await saveRecoverySnapshot(id, name.value, result.blob)
      if (current()) recoveredRevision = result.revision
    })().catch(setError)
    try { await recoveryTask } finally { recoveryTask = undefined }
  }

  async function acceptRecovery(rec = pendingRecovery.value) {
    const instance = map.value
    if (!rec || !instance) return
    return perform(async current => {
      loading.value = true
      try {
        await current.load(rec.blob, { sourceName: rec.name, onStage: reportLoadStage })
        resetDocument()
        backupId = rec.id
        recoveredRevision = info.value?.revision
        savedRevision.value = undefined
        pendingRecovery.value = null
        return true
      } finally { loadStage.value = undefined; loading.value = false }
    }, true)
  }

  async function discardRecovery() {
    const id = pendingRecovery.value?.id
    pendingRecovery.value = null
    if (id) await clearRecoverySnapshot(id).catch(setError)
  }

  let operationDone: Promise<void> | undefined
  async function flushStationParams() {
    const document = generation.value
    while (operationDone && stationParams.draft.value) await operationDone
    if (generation.value !== document) return false
    return stationParams.draft.value ? perform(async () => true, true) : true
  }
  let performing = false
  let busyTimer: ReturnType<typeof setTimeout> | undefined

  async function perform<T>(run: (instance: RailMap) => Promise<T>, allowBrowse = false, onFailure = setError): Promise<T | undefined> {
    const instance = map.value
    if (!instance || performing || busy.value || (loading.value || (!allowBrowse && !editing.value))) return
    performing = true
    let finish!: () => void
    operationDone = new Promise<void>(resolve => { finish = resolve })
    error.value = ''
    errorCode.value = ''
    busyTimer = setTimeout(() => { if (performing) busy.value = true }, 80)
    try {
      if (stationParams.draft.value) {
        try {
          await stationParams.commit(instance)
        } catch (reason) {
          stationParams.clear()
          throw reason
        }
      }
      if (instance === map.value) return await run(instance)
    } catch (reason) { onFailure(reason) }
    finally {
      clearTimeout(busyTimer)
      busyTimer = undefined
      performing = false
      operationDone = undefined
      finish()
      if (busy.value) busy.value = false
      historyLabel = ''
    }
  }

  let cloudTarget: CloudSave | undefined
  const cloudSave = ref<CloudSave | undefined>()
  const cloudSavedRevision = ref<number | undefined>()
  const cloudPublication = ref<CloudWorkInfo | null>(null)
  const remixSource = ref<RemixSource | null>(null)
  async function refreshCloudPublication(target = cloudSave.value) {
    if (!community || !target) {
      cloudPublication.value = null
      return null
    }
    try {
      const res = await getCloudPublication(target.id)
      if (cloudSave.value?.id === target.id) {
        cloudPublication.value = res
      }
      return res
    } catch {
      return cloudPublication.value
    }
  }
  function resetDocument(target?: CloudSave, remix?: RemixSource) {
    cloudTarget = target
    cloudSave.value = target
    cloudSavedRevision.value = undefined
    cloudPublication.value = null
    remixSource.value = remix ?? null
    if (community && target) {
      setCloudLocation(target)
      void refreshCloudPublication(target)
    } else if (community && !remix) {
      setCloudLocation(undefined)
    }
    stationParams.clear()
    clearStationSelectionCache(map.value ?? undefined)
    clearStationThumbCache()
    lockedCache.clear()
    lockedCacheMap = null
    lockedCacheRevision = undefined
    generation.value++
    autosaveStatus.value = ''
    isolatedLayer.value = undefined
    isolatedPath.value = undefined
    brushSource.value = undefined
    lineStyle.value = undefined
    stationStyle.value = undefined
    const nextFavorites = new Set<StyleReference>()
    for (const key of stationFavorites.value) if (typeof key === 'string') nextFavorites.add(key)
    stationFavorites.value = nextFavorites
    invalidateStyleCatalog()
    placementIcon.value = undefined
    setDrawingGeometry('inherit')
    geometryParameters.value = {}
    corner.value = undefined
    layer.value = Number(projectSettings.value?.activeMapLayer ?? 0)
    select([])
    multiSelect.value = false
    inline.value = null
    propertyTextPreview.value = undefined
    propertyLabelOffsetPreview.value = undefined
    tool.value = 'select'
    propertiesOpen.value = false
    history.value = []
    historyIndex.value = 0
    savedRevision.value = info.value?.revision
    recoveredRevision = undefined
    linkedFile = undefined
    linkedName.value = ''
    backupId = newBackupId()
    fitMap()
    if (map.value) {
      const next = map.value.getView()
      view.value = next
      zoom.value = next.zoom
    }
  }

  async function loadDocument(source: Source, allowNewerBuild = false, handle?: LocalHandle, recovered = false) {
    return perform(async instance => {
      loading.value = true
      try {
        const link = handle && source instanceof File && await isNativeFile(source)
          ? { handle, stamp: source.lastModified, bytes: source } : undefined
        await instance.load(source, { fit: false, allowNewerBuild, onStage: reportLoadStage })
        resetDocument()
        linkedFile = community ? undefined : link
        linkedName.value = linkedFile?.handle.name ?? ''
        if (recovered) savedRevision.value = undefined
        return true
      } finally { loadStage.value = undefined; loading.value = false }
    }, true)
  }

  const open = (source: Source, allowNewerBuild?: boolean, handle?: LocalHandle) => loadDocument(source, allowNewerBuild, handle)

  function restoreDamagedFile(file: File, end: number, allowNewerBuild = false) {
    const prefix = new File([file.slice(0, end)], file.name, { type: file.type })
    return loadDocument(prefix, allowNewerBuild, undefined, true)
  }

  async function newProject() {
    await perform(async instance => {
      const project = instance.inspect({ op: 'newProject' })
      await instance.loadProject({ ...project, settings: { ...project.settings, background: '#F9FAFC' } })
      resetDocument()
    })
  }

  async function save(options: { copy?: boolean; remixTitle?: string; handle?: LocalHandle; conflict?: (name: string) => Promise<ConflictChoice> } = {}) {
    const instance = map.value
    if (!instance || busy.value || loading.value || saving.value) return
    const loadGeneration = generation.value
    const current = () => map.value === instance && loadGeneration === generation.value
    saving.value = true
    try {
      if (stationParams.draft.value && !await flushStationParams()) return
      if (!current()) return
      const filename = sanitizeFilename(options.remixTitle?.trim() || name.value, 'railx')
      const id = backupId
      await recoveryTask
      if (!current()) return
      const before = await options.handle?.getFile()
      const link = before && options.handle ? { handle: options.handle, stamp: before.lastModified, bytes: before } : linkedFile
      const result = await instance.save({ compact: community || options.copy })
      if (!current()) return
      if (community && !options.copy) {
        error.value = ''
        const target = remixSource.value && !cloudTarget
          ? await saveRemixWork(remixSource.value.id, options.remixTitle?.trim() || name.value, result.blob)
          : await saveCloud(cloudTarget, filename, result.blob)
        if (!current()) return
        cloudTarget = target
        cloudSave.value = target
        remixSource.value = null
        cloudSavedRevision.value = result.revision
        setCloudLocation(target)
        void refreshCloudPublication(target)
      } else if (link && !options.copy) {
        const saved = await writeLocalDocument(link, result.blob, current, options.conflict)
        if (saved === 'copy') { downloadBlob(result.blob, filename); return }
        if (!saved || !current()) return
        linkedFile = saved
        linkedName.value = saved.handle.name
      } else downloadBlob(result.blob, filename)
      if (!options.copy) {
        savedRevision.value = result.revision
        autosaveStatus.value = ''
        if (info.value?.revision === result.revision) await clearRecoverySnapshot(id).catch(() => {})
      }
    } catch (reason) { setError(reason) }
    finally { saving.value = false }
  }

  async function renameDocument(nextName: string) {
    const value = nextName.trim()
    if (!value || value === name.value) return
    await perform(instance => instance.edit([{ op: 'root', root: 'metadata', value: { ...instance.getInfo().metadata, name: value } }]))
  }

  function editBookmarks(label: string, change: (list: ViewBookmark[]) => ViewBookmark[]) {
    return perform(instance => {
      historyLabel = label
      const metadata = instance.getInfo().metadata
      const list = (metadata.viewBookmarks ?? []) as ViewBookmark[]
      return instance.edit([{ op: 'root', root: 'metadata', value: { ...metadata, viewBookmarks: change(list) } }])
    })
  }

  async function mount(host: HTMLElement) {
    const request = ++epoch
    lifecycle?.abort()
    lifecycle = new AbortController()
    const { signal } = lifecycle
    window.addEventListener('storage', event => {
      if (event.key === DEV_KEY || event.key === null) developerPreference.value = loadDeveloperMode()
    }, { signal })
    try {
      const instance = markRaw(await RailMap.create(host, {
        editable: true, historyLimit: canvasPreferences.value.historyLimit, background: true, prepareFileThreshold: 256 * 1024,
        locale: locale.value, controls: false, attribution: false, signal,
      }))
      if (request !== epoch) { instance.destroy(); return }
      map.value = instance
      instance.on('stylechange', invalidateStyleCatalog)
      instance.on('load', next => {
        info.value = next
        invalidateStyleCatalog()
        const currentView = instance.getView()
        view.value = currentView
        zoom.value = currentView.zoom
      })
      instance.on('viewchange', next => {
        if (view.value.zoom !== next.zoom || view.value.x !== next.x || view.value.y !== next.y) {
          view.value = next
          if (zoom.value !== next.zoom) zoom.value = next.zoom
        }
      })
      instance.on('change', next => {
        if (pickedInterval.value) { pickedInterval.value = undefined; floating.value = undefined }
        if (floating.value && !instance.get(floating.value.target)) {
          floating.value = undefined
        }
        if (pendingSelectionAfterChange) {
          const nextSelection = pendingSelectionAfterChange
          pendingSelectionAfterChange = undefined
          const existing = instance.inspect({ op: 'existingTargets', targets: nextSelection })
          select(existing, region.value)
        } else if (selection.value.length) {
          const existing = instance.inspect({ op: 'existingTargets', targets: selection.value })
          if (existing.length !== selection.value.length) select(existing, region.value)
        }
        if (isolatedPath.value !== undefined && !instance.get({ collection: 'paths', id: isolatedPath.value })) {
          isolatedPath.value = undefined
          void instance.setOverrides([])
        }
        const prevCounts = info.value?.counts
        info.value = next
        if (historyAction === 'undo' || historyAction === 'redo' ||
            prevCounts?.pathStyles !== next.counts?.pathStyles ||
            prevCounts?.stationStyles !== next.counts?.stationStyles) {
          invalidateStyleCatalog()
        }
        if (historyAction === 'undo') historyIndex.value = Math.max(0, historyIndex.value - 1)
        else if (historyAction === 'redo') {
          const restored = Math.min(history.value.length, historyIndex.value + 1)
          const dropped = Math.max(0, restored - canvasPreferences.value.historyLimit)
          if (dropped) history.value = history.value.slice(dropped)
          historyIndex.value = restored - dropped
        }
        else {
          history.value = [...history.value.slice(0, historyIndex.value), {
            title: historyLabel || tool.value, revision: next.revision, owner: historyOwner,
          }].slice(-canvasPreferences.value.historyLimit)
          historyIndex.value = history.value.length
        }
      })
      const cloud = community ? await loadCloudSave(signal) : undefined
      if (request !== epoch) return
      if (community && !cloud) {
        const project = instance.inspect({ op: 'newProject' })
        await instance.loadProject({ ...project, settings: { ...project.settings, background: '#F9FAFC' } })
      } else {
        await instance.load(cloud?.blob ?? new URL('default.railx', document.baseURI), { fit: false, signal, onStage: reportLoadStage })
      }
      if (request !== epoch) return
      resetDocument(cloud?.target, cloud?.remix)
      const recovery = await listRecoverySnapshots().then(records => records[0] ?? null, () => null)
      if (request !== epoch) return
      if (recovery && !community) {
        pendingRecovery.value = recovery
      }
      scheduleRecovery()
      const backupOnLeave = () => { if (autosave.value.enabled && !linkedFile) void recoverLater() }
      document.addEventListener('visibilitychange', () => { if (document.hidden) backupOnLeave() }, { signal })
      window.addEventListener('pagehide', backupOnLeave, { signal })
      window.addEventListener('storage', event => {
        if (event.key === 'railx.autosave') autosave.value = loadAutosaveSettings()
      }, { signal })
    } catch (reason) { if (request === epoch) setError(reason) }
    finally { if (request === epoch) { loadStage.value = undefined; loading.value = false } }
  }

  function destroy() {
    epoch++
    lifecycle?.abort()
    clearInterval(recoveryTimer)
    map.value?.destroy()
    map.value = null
  }

  const undo = () => perform(async instance => {
    inline.value = null
    historyAction = 'undo'
    try { await instance.undo() } finally { historyAction = undefined }
  })
  const redo = () => perform(async instance => {
    inline.value = null
    historyAction = 'redo'
    try { await instance.redo() } finally { historyAction = undefined }
  })
  // Only tag writes inside the serialized callback. A pending inspector draft
  // is committed by perform before this boundary and belongs to the user.
  function performGroup<T>(owner: string, revision: number, run: (instance: RailMap) => Promise<T>) {
    return perform(async instance => {
      if (instance.getInfo().revision !== revision) throw new Error('Stale edit group')
      historyOwner = owner
      try { return await run(instance) } finally { historyOwner = undefined }
    }, false, reason => {
      // Tool failures belong to the AI conversation. Never hide errors from manual edits.
      if (developer.value) setError(reason)
      throw reason
    })
  }

  function ownsSteps(owner: string, steps: number) {
    const end = historyIndex.value
    return steps > 0 && end >= steps &&
      history.value.slice(end - steps, end).every(entry => entry.owner === owner)
  }

  async function undoWithinGroup(instance: RailMap, owner: string) {
    if (!ownsSteps(owner, 1)) throw new Error('History changed')
    historyAction = 'undo'
    try { return await instance.undo() } finally { historyAction = undefined }
  }

  const rollbackSteps = (steps: number, owner: string, revision: number) => perform(async instance => {
    if (instance.getInfo().revision !== revision || !ownsSteps(owner, steps)) return 0
    inline.value = null
    const grouped = instance as RailMap & {
      undoGroup?: (steps: number, revision: number, check: () => boolean) => Promise<number>
    }
    if (grouped.undoGroup) {
      historyAction = 'undo'
      try { return await grouped.undoGroup(steps, revision, () => ownsSteps(owner, steps)) }
      finally { historyAction = undefined }
    }
    // Published SDK 0.6.2 lacks queue-level grouping.
    let undone = 0
    while (undone < steps && instance.getInfo().canUndo && ownsSteps(owner, steps - undone)) {
      await undoWithinGroup(instance, owner)
      undone++
    }
    return undone
  }, false, reason => { if (developer.value) setError(reason) })

  return {
    map, info, view, zoom, overlayDiagnostics, canvasPreferences, selection, selectionKeys, region, mode, tool, panel, propertiesOpen, snap, bookmarks, developer, autosave, autosaveStatus,
    setNavigating, onNavigating, setInteracting, isInteracting, setCursorReadout, onCursorReadout, commitInline,
    pickedInterval, workbenchPreview, multiSelect, pathSelectionMode, selectInterval, selectionMembers, toggleSelection, editPickedInterval,
    busy, saving, loading, loadStage, error, errorCode, generation, name, dirty, editing, primary, primaryObject, layers, activeLayerName, layer, isolatedLayer, isolatedPath, isolatedView, boxFilters,
    grid, screenDark, canvasBackground, inline, propertyTextPreview, propertyLabelOffsetPreview, lineKind, lineControlPoint, geometry, drawingGeometry, previewDrawingGeometry, setDrawingGeometry, setDrawingGeometryParameter, color, lineStyle, stationStyle, stationFavorites, toggleStationFavorite, styleCatalogVersion, invalidateStyleCatalog, drawingLineStyle, drawingStationStyle, creationCatalog, projectSettings, corner, snapEnabled, shape, shapeWidth, shapeHeight, shapeOpacity, filled, connectionType, connectionStart, brushSource, mediaPoint, placementIcon, placeLibraryIcon, imageAspectLocked, context, floating, adjustPath, finishDrawing, undoDrawingPoint, cancelDrawing,
    drawingCount, minimumDrawingPoints, drawingLength, history, historyIndex, styleTarget, pendingRecovery, linkedName, cloudSave, cloudSavedRevision, cloudPublication, remixSource, refreshCloudPublication,
    select, editInline, isLocked, hasEditableSelection, hasStackableSelection, setLocked, turnNode, toggleNodeStation, placeNode, usePlacementNode, nudgeSelection, fitMap, fitSelection, rotateSelection, locate, isolateLine, selectLineStations, addLineBadge, editTool, deleteSelected, setTool, setError, renameDocument, editBookmarks,
    acceptRecovery, discardRecovery, restoreDamagedFile, stationHighlight, stationParams, flushStationParams, perform, connectStations, mount, destroy, open, newProject, save, undo, redo, performGroup, ownsSteps, undoWithinGroup, rollbackSteps,
  }
}

export type EditorStore = ReturnType<typeof createEditorStore>
