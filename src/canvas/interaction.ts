import type { Bounds, Command, DrawingInsertion, EditorQuery, EditorQueryResults, MediaFrame, ObjectRef, PathGeometry, PickedInterval, Point, RailMap } from '@railability/editor-sdk'
import { watch } from 'vue'
import { useToast } from '@mizauka/valance-ui-vue'
import { objectKey, sameObject, type EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'
import { stationCapability, type StationTarget } from '@/core/stationStyleSdk'
import { hasModalDialog } from '@/core/modalFocus'
import { createOverlayRenderer, markerLabelFont, type OverlayFrame, type OverlayStroke } from './overlayRenderer'
import { mediaCorners, mediaHandles } from './mediaTransform'

interface Vertex { point: Point; ordinary: boolean; id?: number; insertion?: DrawingInsertion; revision?: number; geometry?: PathGeometry; direction?: number }
type Handle = EditorQueryResults['extensionHandles'][number] & {
  nodeRoot?: Point
  edgeOffset?: number
  prevGeometry?: PathGeometry
}
interface Pointer { point: Point; touch: boolean; force: boolean; alt?: boolean; additive?: boolean }
interface SelectedMedia { target: ObjectRef<'annotations'>; frame: MediaFrame }
interface MediaDrag extends SelectedMedia {
  handle: number
  revision?: number
  proportional: boolean
  image?: HTMLImageElement
}
interface Drag {
  start: Point
  startWorld?: Point
  pointer: number
  target: ObjectRef | null
  handle?: Handle
  extensionGeometry?: PathGeometry
  extensionDirection?: 0 | 1
  extensionSnap?: {
    input: Pointer
    point: Point
    view: EditorStore['view']['value']
    settings: EditorStore['snap']['value']
    enabled: boolean
    scale: number
    revision: number | undefined
    result: SnapResult
  }
  extensionPreview?: { key: string; points: Point[]; length: number }
  labelBounds?: Bounds
  filledPath?: boolean
  resize?: boolean
  media?: MediaDrag
  previewTargets?: ObjectRef[]
  original?: Point
  pathAnchorResolved?: boolean
  multi: boolean
  clickOnly?: boolean
  additive?: boolean
  moved: boolean
  committing?: boolean
  line?: 'tap' | 'extend' | 'pan'
  station?: boolean
  anchors?: Point[]
  groupNodes?: number[]
  groupPaths?: number[]
  movable?: ObjectRef[]
  dragSnap?: {
    x: number
    y: number
    force: boolean
    alt: boolean
    touch: boolean
    view: EditorStore['view']['value']
    settings: EditorStore['snap']['value']
    enabled: boolean
    revision: number | undefined
    result: SnapResult
  }
  staged?: boolean
  outline?: OverlayFrame
}

type SnapQuery = Extract<EditorQuery, { op: 'snap' }>
type SnapResult = Omit<EditorQueryResults['snap'], 'target'> & { target?: number }
type SnapInput = Pick<SnapQuery, 'point' | 'anchor' | 'anchors' | 'exclude' | 'excludeNodes' | 'excludePaths' | 'layer' | 'station' | 'newStation' | 'angle' | 'lengthReferences' | 'shape'> & { gridOnly?: boolean }
const snapGuide = ([from, to]: [Point, Point], equalLength = false): OverlayStroke => ({
  points: [from, to], guide: true, width: 1.5, equalLength,
})

const blank = (): OverlayFrame => ({ strokes: [], markers: [] })
const emptyOverlay = blank()
const delta = (a: Point, b: Point): Point => [b[0] - a[0], b[1] - a[1]]
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const rect = (a: Point, b: Point): Bounds => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]
const outlineRect = ([left, top, right, bottom]: Bounds): Point[] => [[left, top], [right, top], [right, bottom], [left, bottom], [left, top]]
const padded = ([left, top, right, bottom]: Bounds, inset: number): Bounds => [left - inset, top - inset, right + inset, bottom + inset]
const translate = (point: Point, by: Point): Point => [point[0] + by[0], point[1] + by[1]]
const positioned = (point: unknown): Point | undefined => Array.isArray(point) && point.length === 2 ? [Number(point[0]), Number(point[1])] : undefined
const vertexDirection = (a: Point, b: Point) => Math.abs(a[0] - b[0]) > 1e-6 && Math.abs(a[1] - b[1]) > 1e-6 ? 1 : 0
const sameGeometry = (a: PathGeometry, b: PathGeometry) => {
  if (a === b) return true
  if (a.kind !== b.kind) return false
  const ka = a as Record<string, unknown>
  const kb = b as Record<string, unknown>
  const keysA = Object.keys(ka)
  if (keysA.length !== Object.keys(kb).length) return false
  for (const key of keysA) {
    if (ka[key] !== kb[key]) return false
  }
  return true
}
const placementTools = new Set(['station', 'node', 'text', 'media', 'shape'])
const overviewBlockedTools = new Set(['line', 'shape', 'station', 'node', 'text', 'media', 'connect', 'brush'])
const snapKindLabels: Record<string, string> = {
  node: '节点吸附', station: '车站吸附', alignment: '对齐吸附',
  parallel: '平行吸附', equalLength: '等长', grid: '网格吸附', angle: '角度吸附',
  extension: '延长线', nameAnchor: '站名吸附', cluster: '换乘站簇', insertion: '插入线路', close: '闭合',
}
function withAlpha(color: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha))
  const hex = color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(1, 3), 16)
    const g = parseInt(hex.slice(3, 5), 16)
    const b = parseInt(hex.slice(5, 7), 16)
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`
  }
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    const r = parseInt(hex[1] + hex[1], 16)
    const g = parseInt(hex[2] + hex[2], 16)
    const b = parseInt(hex[3] + hex[3], 16)
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`
  }
  return `color-mix(in srgb, ${color} ${Math.round(a * 100)}%, transparent)`
}
function brushSubKind(map: RailMap, target: ObjectRef): string {
  if (target.collection !== 'annotations') return target.collection
  const item = map.get(target)
  if (!item) return 'annotations'
  if (item.image) return 'annotations:image'
  if (item.iconId != null) return 'annotations:icon'
  if (item.kind === 'note') return 'annotations:note'
  return 'annotations:text'
}
const nudgeDirections: Record<string, Point> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
}

export function bindCanvas(map: RailMap, canvas: HTMLCanvasElement, store: EditorStore) {
  const surface = map.element.shadowRoot?.querySelector<HTMLElement>('.surface') ?? map.element
  const host = map.element.parentElement ?? map.element
  const toast = useToast()
  const events = new AbortController()
  const { signal } = events
  const touches = new Set<number>()
  let selected = blank()
  let selectionDirty = true
  let handles: Handle[] = []
  const handlePositions = new Map<Handle, { world: Point; screen: Point }>()
  let adjustBounds: Bounds | undefined
  let adjustFilledPath = false
  let selectedMedia: SelectedMedia | undefined
  let placementPreview: { image: HTMLImageElement; size: number } | undefined
  let projectedMediaHandles: Point[] | undefined
  let hoverPoint: Pointer | undefined
  let pendingPointer: PointerEvent | undefined
  let nudge: { keys: Set<string>; targets: ObjectRef[]; offset: Point; staged?: boolean; stagedTargets?: ObjectRef[] } | undefined
  let hoverCache: { pointer: Pointer; target: ObjectRef | null; geometry: OverlayFrame } | undefined
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  let passiveFrame: { frame: OverlayFrame; hover?: OverlayFrame; handle?: Handle } | undefined
  let drag: Drag | undefined
  let gestureToken = 0
  let vertices: Vertex[] = []
  let draftLayer: number | undefined
  let settledLine: Point[] = []
  let draftStations = new Float64Array()
  let liveDraftStations = new Float64Array(36)
  let draftLengthReferences: [Point, Point][] = []
  let draftMarkers: { color: string; kind: string; items: OverlayFrame['markers'] } | undefined
  let draftTip: { vertex: Vertex; points: Point[]; joined?: Point[]; length: number; filled: boolean; revision?: number } | undefined
  let lastLength: number | null = null
  let touchDrawing = false
  let connectionAnchor: Point | undefined
  let connectionCache: { x: number; y: number; touch: boolean; result: ReturnType<typeof connectionStation> } | undefined
  let brushSource: ObjectRef | undefined
  let brushGeometry: OverlayFrame | undefined
  let hold: ReturnType<typeof setTimeout> | undefined
  let suppressLongPressClick = false
  let mouseEdit: number | undefined
  let middle: number | undefined
  let panPointer: number | undefined
  let selectionPan: { pointer: number; start: Point; touch: boolean; moved: boolean; target: ObjectRef | null; keepSelection: boolean; additive?: boolean } | undefined
  let recentVertex: { point: Point; time: number } | undefined
  const outlines = new Map<string, Point[][]>()
  let previewTextTarget: NonNullable<OverlayFrame['textPreview']>['target'] | undefined
  let previewTextFull = false
  let previewLabelOffsetTarget: NonNullable<OverlayFrame['labelOffsetPreview']>['target'] | undefined
  let temporaryPan = false
  let secondary: { id: number; start: Point; moved: boolean } | undefined
  let canvasRect: DOMRect | undefined
  let zoomSettleTimer: ReturnType<typeof setTimeout> | undefined
  let lastViewZoom = map.getView().zoom
  let externalNavigating = false

  const themeColors = {
    accent: '#2563eb',
    warning: '#f59e0b',
    danger: '#e76852',
    surface: '#ffffff',
    text: '#111827',
  }
  function syncInteractionColors() {
    const style = getComputedStyle(document.documentElement)
    themeColors.accent = style.getPropertyValue('--accent-primary').trim() || themeColors.accent
    themeColors.warning = style.getPropertyValue('--accent-warning').trim() || themeColors.warning
    themeColors.danger = style.getPropertyValue('--accent-danger').trim() || themeColors.danger
    themeColors.surface = style.getPropertyValue('--bg-surface').trim() || themeColors.surface
    themeColors.text = style.getPropertyValue('--text-primary').trim() || themeColors.text
  }
  syncInteractionColors()
  const colorObserver = new MutationObserver(() => {
    syncInteractionColors()
    invalidateSelection()
    if (typeof store.placementIcon.value === 'number') preparePlacementPreview()
    overlay.invalidate()
  })
  colorObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette', 'data-accent', 'style'] })

  let surfaceWidth = surface.clientWidth
  let surfaceHeight = surface.clientHeight
  function invalidateCanvasRect() {
    canvasRect = undefined
    const width = surface.clientWidth
    const height = surface.clientHeight
    if (surfaceWidth !== width || surfaceHeight !== height) handlePositions.clear()
    surfaceWidth = width
    surfaceHeight = height
  }
  const rectObserver = new ResizeObserver(invalidateCanvasRect)
  rectObserver.observe(canvas)
  if (surface !== canvas) rectObserver.observe(surface)
  window.addEventListener('resize', invalidateCanvasRect, { signal, passive: true })
  window.addEventListener('scroll', invalidateCanvasRect, { signal, passive: true, capture: true })

  function local(event: MouseEvent): Point {
    const bounds = canvasRect ?? (canvasRect = canvas.getBoundingClientRect())
    return [event.clientX - bounds.left, event.clientY - bounds.top]
  }

  function pointer(event: PointerEvent): Pointer {
    return { point: local(event), touch: event.pointerType === 'touch', force: event.shiftKey, alt: event.altKey, additive: event.shiftKey || event.ctrlKey || event.metaKey || store.multiSelect.value }
  }

  function preparePlacementPreview() {
    placementPreview = undefined
    overlay.invalidate()
    const choice = store.placementIcon.value
    if (choice === undefined) return
    const icon = typeof choice === 'number' ? map.get({ collection: 'icons', id: choice }) : undefined
    if (typeof choice === 'number' && !icon) return
    const markup = typeof choice === 'number' ? map.inspect({ op: 'iconPreview', id: choice })
      : store.creationCatalog.value?.icons.find(item => item.symbol === choice)?.svg
    if (!markup) return
    let source = markup.match(/^<img\b[^>]*\bsrc="([^"]+)"/)?.[1]
    if (!source) {
      const dimensions = markup.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
      if (!dimensions) return
      const [, width, height] = dimensions
      const svg = markup.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" color="${themeColors.text}" `)
      source = 'data:image/svg+xml,' + encodeURIComponent(svg)
    }
    const image = new Image()
    const configuredSize = Number(icon?.width ?? (typeof choice === 'string' ? 32 : 50))
    placementPreview = { image, size: Number.isFinite(configuredSize) ? Math.max(8, configuredSize) : 50 }
    image.addEventListener('load', () => {
      if (placementPreview?.image === image) overlay.invalidate()
    }, { once: true, signal })
    image.src = source
  }

  function hit(point: Point, touch: boolean) {
    return map.inspect({ op: 'hit', point, touch })
  }

  function connectionStation({ point, touch }: Pointer) {
    return map.inspect({ op: 'connectionStation', point, touch })
  }

  function pathOutline(id: number, limit: number) {
    const key = id + ':' + limit
    let outline = outlines.get(key)
    if (!outline) {
      outline = map.inspect({ op: 'pathOutline', id, limit })
      if (outlines.size >= 96) outlines.delete(outlines.keys().next().value!)
      outlines.set(key, outline)
    }
    return outline
  }

  function addNodeOutline(geometry: OverlayFrame, node: EditorQueryResults['nodeOutline'], highlight: boolean, zoom: number) {
    if (!node) return
    geometry.markers.push({ point: node.position, radius: node.station ? 11 : 5, square: !node.station,
      hover: !highlight, worldRadius: node.station ? node.radius : undefined,
    })
    if (node.label) geometry.strokes.push({ points: outlineRect(padded(node.label, 3 / zoom)), dashed: highlight, hover: !highlight, width: 1.5 })
  }

  function objectGeometry(target: ObjectRef, highlight: boolean, limit = 1024): OverlayFrame {
    const geometry = blank()
    const hover = !highlight
    const zoom = store.view.value.zoom
    if (target.collection === 'paths') {
      for (const points of pathOutline(target.id, limit)) {
        geometry.strokes.push({ points, dashed: highlight, hover, width: 2 })
      }
      return geometry
    }
    if (target.collection === 'pathOverrides') {
      for (const points of map.inspect({ op: 'sectionOutline', id: target.id })) {
        geometry.strokes.push({ points, dashed: highlight, hover, width: 3 })
      }
      return geometry
    }
    if (target.collection === 'annotations') {
      const media = map.inspect({ op: 'mediaFrame', id: target.id, includeLocked: true })
      if (media) {
        const corners = mediaCorners(media, 4 / zoom)
        geometry.strokes.push({ points: [...corners, corners[0]], dashed: highlight, hover, width: 1.5 })
        return geometry
      }
      const corners = map.inspect({ op: 'annotationOutline', id: target.id, padding: 4 / zoom })
      if (corners) {
        geometry.strokes.push({ points: [...corners, corners[0]], dashed: highlight, hover, width: 1.5 })
        return geometry
      }
    }
    if (target.collection === 'nodes') {
      addNodeOutline(geometry, map.inspect({ op: 'nodeOutline', id: target.id }), highlight, zoom)
      return geometry
    }
    if (target.collection === 'interchanges') {
      const points = map.inspect({ op: 'interchangeOutline', id: target.id })
      if (points.length) geometry.strokes.push({ points, dashed: highlight, hover, width: 2 })
      return geometry
    }
    const item = map.get(target)
    const point = positioned(item?.position)
    if (point) geometry.markers.push({ point, radius: highlight ? 8 : 6, hover })
    return geometry
  }

  function canHover(input: Pointer, mode: string) {
    return !input.touch && !drag && !temporaryPan && !selectionPan && middle === undefined && !secondary
      && !store.context.value && ['select', 'box', 'brush'].includes(mode)
  }

  function hoverGeometry(target: ObjectRef | null) {
    if (!target || store.selectionKeys.value.has(objectKey(target))) return emptyOverlay
    if (target.collection === 'annotations') {
      const obj = map.inspect({ op: 'pointerObject', target })
      if (obj?.locked !== false && obj?.basemap === true) return emptyOverlay
    }
    return objectGeometry(target, false)
  }

  function clearHoverTimer() {
    clearTimeout(hoverTimer)
    hoverTimer = undefined
  }

  function updateHover(input: Pointer, mode: string) {
    const target = hit(input.point, false)
    const previous = hoverCache && sameObject(hoverCache.target, target) ? hoverCache.geometry : undefined
    if (mode !== 'select' || target?.collection !== 'paths' || store.pathSelectionMode.value === 'path' ||
      store.selectionKeys.value.has(objectKey(target))) {
      clearHoverTimer()
      hoverCache = { pointer: input, target, geometry: previous ?? hoverGeometry(target) }
      return
    }
    hoverCache = { pointer: input, target, geometry: previous ?? hoverGeometry(target) }
    // Bound exact edge picking on long paths while keeping feedback under a moving pointer.
    hoverTimer ??= setTimeout(() => {
      hoverTimer = undefined
      const cached = hoverCache
      if (cached?.target?.collection !== 'paths' || cached.pointer !== hoverPoint || !canHover(cached.pointer, store.tool.value)) return
      const result = map.inspect({ op: 'pathTarget', id: cached.target.id, point: cached.pointer.point })
      if (result && 'interval' in result) {
        const selectedSpan = store.pickedInterval.value?.interval
        const span = result.interval
        if (selectedSpan && selectedSpan.pathId === span.pathId &&
          (selectedSpan.startVertexId ?? selectedSpan.startNodeId) === (span.startVertexId ?? span.startNodeId) &&
          (selectedSpan.endVertexId ?? selectedSpan.endNodeId) === (span.endVertexId ?? span.endNodeId)) cached.geometry = emptyOverlay
        else cached.geometry = { strokes: result.outline.map(points => ({ points, hover: true, width: 3 })), markers: [] }
      } else cached.geometry = hoverGeometry(result?.target ?? cached.target)
      overlay.invalidate()
    }, 50)
  }

  function refreshSelection() {
    if (!selectionDirty) return
    selectionDirty = false
    selected = blank()
    handles = []
    handlePositions.clear()
    if (!drag?.moved) surface.style.removeProperty('cursor')
    adjustBounds = undefined
    adjustFilledPath = false
    selectedMedia = undefined
    projectedMediaHandles = undefined
    hoverCache = undefined
    clearHoverTimer()
    if (store.editing.value) {
      const primary = store.primary.value
      const primaryPath = primary?.collection === 'paths' ? map.inspect({ op: 'pointerObject', target: primary }) : null
      if (primary?.collection === 'annotations') {
        const frame = map.inspect({ op: 'mediaFrame', id: primary.id })
        if (frame) selectedMedia = { target: { collection: 'annotations', id: primary.id }, frame }
      }
      const targets = store.selection.value.slice(0, 1500)
      const ids = targets.filter(target => target.collection === 'nodes').map(target => target.id)
      const nodeOutlines = ids.length ? map.inspect({ op: 'nodeOutlines', ids }) : []
      const zoom = store.view.value.zoom
      let nodeIndex = 0
      for (const target of targets) {
        if (target.collection === 'nodes') {
          const outline = nodeOutlines[nodeIndex++]
          addNodeOutline(selected, outline, true, zoom)
          const scope = store.stationHighlight.value
          if (outline && scope?.ids.has(target.id)) {
            selected.markers.push({ point: outline.position, radius: scope.cluster ? 12 : 7,
              color: themeColors.accent, strokeWidth: 2 })
          }
          continue
        }
        if (sameObject(target, selectedMedia?.target)) continue
        if (store.inline.value?.note && sameObject(target, store.inline.value.target)) continue
        const frame = objectGeometry(target, true, targets.length === 1 ? 2048 : 64)
        selected.strokes.push(...frame.strokes)
        selected.markers.push(...frame.markers)
      }
      const interval = store.pickedInterval.value
      if (interval) {
        for (const points of interval.outline) selected.strokes.push({ points, dashed: true, width: 3 })
        const first = interval.outline[0]?.[0]
        const last = interval.outline.at(-1)?.at(-1)
        if (first) selected.markers.push({ point: first, radius: 6, fill: themeColors.accent, color: themeColors.surface, label: t('起'), labelColor: themeColors.accent })
        if (last) selected.markers.push({ point: last, radius: 6, fill: themeColors.accent, color: themeColors.surface, label: t('终'), labelColor: themeColors.accent })
      }
      if (primaryPath?.locked === false && primary) {
        if (primaryPath?.filled || store.adjustPath.value === primary.id) {
          adjustFilledPath = primaryPath?.filled === true
          let bounds: [number, number, number, number] | undefined
          for (const stroke of selected.strokes) {
            for (const [x, y] of stroke.points) {
              if (!bounds) bounds = [x, y, x, y]
              else {
                bounds[0] = Math.min(bounds[0], x)
                bounds[1] = Math.min(bounds[1], y)
                bounds[2] = Math.max(bounds[2], x)
                bounds[3] = Math.max(bounds[3], y)
              }
            }
          }
          adjustBounds = bounds
        }
      }
      if (primary && ['paths', 'nodes'].includes(primary.collection) && store.adjustPath.value === undefined) {
        const nodeId = primary.collection === 'nodes' ? primary.id : undefined
        const candidates = nodeId === undefined ? [primary.id] : map.connectedPaths(nodeId)
        for (const id of candidates) {
          if (store.isolatedPath.value !== undefined && id !== store.isolatedPath.value) continue
          for (const handle of map.inspect({ op: 'extensionHandles', id, node: nodeId })) {
            const layer = store.layers.value.find(layer => layer.id === handle.layer)
            if (layer?.visible === false || layer?.locked || (store.isolatedLayer.value !== undefined && store.isolatedLayer.value !== handle.layer)) continue
            handles.push(resolveExtensionHandle(handle))
          }
          if (handles.length >= 12) break
        }
      }
    }
  }

  function snap(input: Pointer, { point = map.unproject(input.point), station = false, gridOnly = false, ...options }: Partial<SnapInput> = {}): SnapResult {
    const settings = store.snap.value
    const enabled = store.snapEnabled.value && !input.alt
    const force = input.force && !input.alt && (options.anchor !== undefined || !!options.anchors?.length)
    if (!options.shape && !force && (!enabled || !Object.values(settings).some(Boolean))) return { point, guides: [] }
    const shape = store.tool.value === 'shape'
    const result = map.inspect({
      op: 'snap', ...options, point, station: !gridOnly && enabled && station, snapScale: store.canvasPreferences.value.snapScale,
      touch: input.touch, force, grid: enabled && settings.grid,
      nodes: !gridOnly && enabled && settings.node, stations: !gridOnly && enabled && settings.station,
      alignment: !gridOnly && enabled && settings.alignment,
      parallel: !gridOnly && enabled && settings.parallel && !shape, length: !gridOnly && enabled && settings.length && !shape,
    })
    return { ...result, target: result.target ?? undefined }
  }

  function preservesSnap(insertion: DrawingInsertion, result: SnapResult) {
    const tolerance = result.kind === 'grid' || result.kind === 'equalLength' ? 1e-6 : .5 / store.view.value.zoom
    return !result.kind || distance(insertion.point, result.point) < tolerance
  }

  function lineVertex(input: Pointer, ordinary = store.lineControlPoint.value, preview = false, rawPoint?: Point) {
    const first = vertices[0]
    const last = vertices.at(-1)
    const geometry = preview ? store.previewDrawingGeometry.value : store.drawingGeometry.value
    const closeRadius = (input.touch ? 22 : 12) * store.canvasPreferences.value.snapScale
    if (first && last && vertices.length >= 3 && !input.alt && !input.force && distance(input.point, map.project(first.point)) <= closeRadius) {
      return {
        vertex: {
          point: first.point, ordinary: ordinary || first.ordinary, id: first.id,
          direction: first.direction ?? vertexDirection(last.point, first.point),
          geometry,
        } satisfies Vertex,
        guides: [] as [Point, Point][],
        kind: 'close',
        snapped: true,
        closes: true,
      }
    }
    const free = geometry.kind === 'polyline' && (store.lineKind.value !== 'terrain' || !store.filled.value)
    const layer = draftLayer ?? store.layer.value
    const result = snap(input, { point: rawPoint, anchor: last?.point, angle: !free, layer,
      station: store.lineKind.value === 'rail' && !ordinary,
      lengthReferences: last && store.snapEnabled.value && store.snap.value.length && !input.alt ? draftLengthReferences : undefined })
    let point = result.point
    let insertion: DrawingInsertion | undefined
    const candidateNode = result.target !== undefined ? map.get({ collection: 'nodes', id: result.target }) : null
    const existing = candidateNode
    if (existing?.position) point = existing.position
    else if (!candidateNode && !input.alt && !input.force && store.lineKind.value === 'rail' && store.snapEnabled.value && store.snap.value.node) {
      const candidate = map.inspect({ op: 'drawingInsertion', point, layer })
      if (candidate && preservesSnap(candidate, result)) {
        insertion = candidate
        point = candidate.point
      }
    }
    const closes = !!first && vertices.length >= 3 && distance(first.point, point) < 0.001
    return {
      vertex: { point, ordinary: ordinary || (!!existing && existing.station !== true), id: existing?.id, insertion,
        direction: existing?.direction ?? insertion?.direction ?? (last && vertexDirection(last.point, point)),
        geometry: last && geometry,
      } satisfies Vertex,
      guides: result.guides,
      kind: closes ? 'close' : result.kind,
      snapped: closes || !!result.kind || !!existing || !!insertion,
      closes,
    }
  }

  function linePreview(points: Vertex[], filled = false) {
    if (points.length < 2) return []
    const styleGeometry = points[1].geometry!
    const close = filled && points.length >= 3 && styleGeometry.kind !== 'polyline' && distance(points[0].point, points.at(-1)!.point) > 0.001
    const previewPoints = close ? [...points, { ...points[0], geometry: points.at(-1)!.geometry ?? styleGeometry }] : points
    const directions = previewPoints.map(vertex => vertex.direction ?? vertexDirection(previewPoints[0].point, previewPoints[1].point))
    const mixed = previewPoints.some((vertex, index) => index > 1 && !sameGeometry(vertex.geometry!, styleGeometry))
    return map.inspect({ op: 'pathPreview', points: previewPoints.map(vertex => vertex.point), directions,
      geometry: styleGeometry.kind ?? 'auto', styleGeometry,
      edgeGeometries: mixed ? previewPoints.slice(1).map(vertex => vertex.geometry!) : undefined, filled,
    })
  }

  function stationHeadingDeg(a: Point, b: Point) {
    return ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 360 + 360) % 360
  }

  function curveTangentDeg(points: readonly Point[], target: Point, startIndex = 0): [number | undefined, number] {
    if (points.length < 2) return [undefined, startIndex]
    let bestDist2 = Infinity
    let bestIndex = startIndex
    for (let i = startIndex; i < points.length; i++) {
      const dx = points[i][0] - target[0]
      const dy = points[i][1] - target[1]
      const d2 = dx * dx + dy * dy
      if (d2 < bestDist2) {
        bestDist2 = d2
        bestIndex = i
        if (d2 < 1e-6) break
      }
    }
    if (bestDist2 > 4) return [undefined, startIndex]
    const prev = bestIndex > 0 ? points[bestIndex - 1] : undefined
    const next = bestIndex + 1 < points.length ? points[bestIndex + 1] : undefined
    const hasIn = !!prev && distance(prev, points[bestIndex]) > 1e-4
    const hasOut = !!next && distance(points[bestIndex], next) > 1e-4
    if (hasIn && hasOut) {
      const inRad = Math.atan2(points[bestIndex][1] - prev![1], points[bestIndex][0] - prev![0])
      const outRad = Math.atan2(next![1] - points[bestIndex][1], next![0] - points[bestIndex][0])
      const bx = Math.cos(inRad) + Math.cos(outRad)
      const by = Math.sin(inRad) + Math.sin(outRad)
      if (bx * bx + by * by > 1e-8) return [((Math.atan2(by, bx) * 180 / Math.PI) % 360 + 360) % 360, bestIndex]
      return [stationHeadingDeg(points[bestIndex], next!), bestIndex]
    }
    if (hasOut) return [stationHeadingDeg(points[bestIndex], next!), bestIndex]
    if (hasIn) return [stationHeadingDeg(prev!, points[bestIndex]), bestIndex]
    return [undefined, bestIndex]
  }

  function writeStationRecord(out: Float64Array, at: number, point: Point, prev?: Point, after?: Point, terminal = false, curveAngle?: number) {
    const hasIn = !!prev && distance(prev, point) > 1e-4
    const hasOut = !!after && distance(point, after) > 1e-4
    const inDeg = hasIn ? stationHeadingDeg(prev!, point) : (hasOut ? stationHeadingDeg(point, after!) : 0)
    const outDeg = hasOut ? stationHeadingDeg(point, after!) : inDeg
    let angle = curveAngle ?? outDeg
    if (curveAngle === undefined && hasIn && hasOut) {
      const inRad = inDeg * Math.PI / 180
      const outRad = outDeg * Math.PI / 180
      const bx = Math.cos(inRad) + Math.cos(outRad)
      const by = Math.sin(inRad) + Math.sin(outRad)
      if (bx * bx + by * by > 1e-8) angle = ((Math.atan2(by, bx) * 180 / Math.PI) % 360 + 360) % 360
    }
    out[at] = point[0]
    out[at + 1] = point[1]
    out[at + 2] = angle
    out[at + 3] = inDeg
    out[at + 4] = outDeg
    out[at + 5] = (hasIn ? 1 : 0) | (hasOut ? 2 : 0) | (terminal ? 4 : 0)
  }

  function draftStationRecords(nextVertex?: Vertex, curvePoints?: readonly Point[]) {
    const closesLoop = !!nextVertex && vertices.length >= 2 && distance(vertices[0].point, nextVertex.point) < 0.001
    const totalVertices = vertices.length + (nextVertex && !closesLoop ? 1 : 0)
    const hasNextStation = !!nextVertex && !closesLoop && !nextVertex.ordinary && nextVertex.id === undefined
    const settledCount = draftStations.length / 6
    const count = settledCount + (hasNextStation ? 1 : 0)
    if (!count || !nextVertex) return draftStations
    if (liveDraftStations.length < count * 6) liveDraftStations = new Float64Array(Math.max(count * 6, 36))
    const out = liveDraftStations.subarray(0, count * 6)
    if (settledCount) {
      out.set(draftStations)
      if (closesLoop && !vertices[0].ordinary && vertices[0].id === undefined) {
        const after0 = vertices.length > 1 ? vertices[1].point : undefined
        const prev0 = vertices[vertices.length - 1].point
        const [ang] = curvePoints ? curveTangentDeg(curvePoints, vertices[0].point, 0) : [undefined]
        writeStationRecord(out, 0, vertices[0].point, prev0, after0, false, ang)
      }
      // Only the last settled vertex's outgoing heading/terminal state changes as the tip moves.
      const lastIndex = vertices.length - 1
      const last = vertices[lastIndex]
      if (!last.ordinary && last.id === undefined) {
        const prev = lastIndex > 0 ? vertices[lastIndex - 1].point : undefined
        const searchFrom = curvePoints ? Math.max(0, curvePoints.length - 48) : 0
        const [ang] = curvePoints ? curveTangentDeg(curvePoints, last.point, searchFrom) : [undefined]
        writeStationRecord(out, (settledCount - 1) * 6, last.point, prev, nextVertex.point, !closesLoop && totalVertices >= 2 && lastIndex === 0, ang)
      }
    }
    if (hasNextStation) {
      const prev = vertices.length ? vertices[vertices.length - 1].point : undefined
      const searchFrom = curvePoints ? Math.max(0, curvePoints.length - 16) : 0
      const [ang] = curvePoints ? curveTangentDeg(curvePoints, nextVertex.point, searchFrom) : [undefined]
      writeStationRecord(out, settledCount * 6, nextVertex.point, prev, undefined, totalVertices >= 2, ang)
    }
    return out
  }

  function refreshDraftPath(tip?: NonNullable<typeof draftTip>) {
    draftMarkers = undefined
    draftTip = undefined
    const filled = store.lineKind.value === 'terrain' && store.filled.value && vertices.length > 2
    settledLine = tip?.joined ?? (vertices.length === 2 ? tip?.points : undefined) ?? linePreview(vertices, filled)
    lastLength = tip?.length ?? (vertices.length > 1 ? routeLength(linePreview(vertices.slice(-2))) : null)
    let stationCount = 0
    for (const vertex of vertices) if (!vertex.ordinary && vertex.id === undefined) stationCount++
    draftStations = new Float64Array(stationCount * 6)
    let cursor = 0
    let curveIndex = 0
    for (let i = 0; i < vertices.length; i++) {
      const vertex = vertices[i]
      if (vertex.ordinary || vertex.id !== undefined) continue
      const prev = i > 0 ? vertices[i - 1].point : undefined
      const after = i + 1 < vertices.length ? vertices[i + 1].point : undefined
      const terminal = vertices.length >= 2 && (i === 0 || i === vertices.length - 1)
      const [ang, nextIndex] = curveTangentDeg(settledLine, vertex.point, curveIndex)
      curveIndex = nextIndex
      writeStationRecord(draftStations, cursor, vertex.point, prev, after, terminal, ang)
      cursor += 6
    }
    const recent = vertices.slice(-257)
    draftLengthReferences = recent.slice(1).map((vertex, index) => [recent[index].point, vertex.point])
  }

  function routeLength(points: Point[]) {
    let length = 0
    for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i])
    return length
  }

  function matchingDraftTip(vertex: Vertex, filled: boolean) {
    if (draftTip && draftTip.revision === store.info.value?.revision && draftTip.filled === filled && draftTip.vertex.direction === vertex.direction &&
        draftTip.vertex.point[0] === vertex.point[0] && draftTip.vertex.point[1] === vertex.point[1] &&
        sameGeometry(draftTip.vertex.geometry!, vertex.geometry!)) return draftTip
  }

  function previewDraftTip(last: Vertex, vertex: Vertex, filled: boolean) {
    const cached = matchingDraftTip(vertex, filled)
    if (cached) return cached
    const geometry = vertex.geometry!
    const points = linePreview([last, vertex])
    const joins = last.geometry && sameGeometry(last.geometry, geometry) &&
      (geometry.kind === 'auto' || (geometry.kind === 'polyline' && Number(geometry.corner) > 0))
    const closes = filled && vertices.length >= 3 && distance(vertices[0].point, vertex.point) < 0.001
    const joined = closes ? settledLine : vertices.length > 1 && (filled || joins) ? linePreview([...vertices, vertex], filled) : undefined
    return draftTip = { vertex, points, joined, length: routeLength(points), filled, revision: store.info.value?.revision }
  }

  function draftMarker(vertex: Vertex, color: string, kind: string) {
    const station = kind === 'rail' && !vertex.ordinary
    return { point: vertex.point, radius: station ? 5 : 3, fill: station ? themeColors.surface : color, color }
  }

  function adjustmentFactor(cursor: Point) {
    if (!adjustBounds || !drag) return 1
    const center: Point = [(adjustBounds[0] + adjustBounds[2]) / 2, (adjustBounds[1] + adjustBounds[3]) / 2]
    return Math.max(0.02, distance(center, cursor) / Math.max(distance(center, drag.startWorld!), 0.01))
  }

  function clearLabelOffsetPreview() {
    if (!previewLabelOffsetTarget) return
    previewLabelOffsetTarget = undefined
    map.setEditorDragTarget()
    overlay.invalidate()
  }

  function labelOffsetPreview(): OverlayFrame['labelOffsetPreview'] {
    if (!store.editing.value || store.loading.value || drag || selectionPan || temporaryPan || secondary ||
        middle !== undefined || touches.size || nudge) {
      clearLabelOffsetPreview()
      return
    }
    const preview = store.propertyLabelOffsetPreview.value
    if (!preview) {
      clearLabelOffsetPreview()
      return
    }
    if (!sameObject(previewLabelOffsetTarget, preview.target)) {
      map.setEditorDragTarget(preview.target, true)
      previewLabelOffsetTarget = preview.target
    }
    return preview
  }

  function clearTextPreview() {
    if (!previewTextTarget) return
    previewTextTarget = undefined
    previewTextFull = false
    map.setEditorTextPreviewTarget()
    overlay.invalidate()
  }

  function textPreview(): OverlayFrame['textPreview'] {
    const draft = store.inline.value
    // The note itself becomes a DOM editor. Hide its saved canvas copy once.
    if (draft?.note && draft.target.collection === 'annotations' && store.editing.value &&
        !store.loading.value && !drag?.moved && !nudge) {
      if (!sameObject(previewTextTarget, draft.target)) {
        previewTextFull = false
        previewTextTarget = { collection: 'annotations', id: draft.target.id }
        map.setEditorTextPreviewTarget(previewTextTarget)
      }
      return
    }
    if (!store.editing.value || store.loading.value || drag || selectionPan || temporaryPan || secondary ||
        middle !== undefined || touches.size || nudge) {
      clearTextPreview()
      return
    }
    let preview = store.propertyTextPreview.value
    if (!preview && draft && (draft.value !== draft.initialValue || draft.secondaryValue !== draft.initialSecondaryValue)) {
      const { collection, id } = draft.target
      if (collection === 'nodes' || collection === 'annotations') {
        preview = { target: { collection, id }, text: draft.value, secondaryText: draft.secondaryValue ?? '' }
      }
    }
    if (!preview) {
      clearTextPreview()
      return
    }
    if (!sameObject(previewTextTarget, preview.target)) {
      // The marker may follow the name, so unlocked stations repaint through the unified station preview.
      previewTextFull = preview.target.collection === 'nodes' && stationCapability(map, preview.target.id)?.locked === false
      if (previewTextFull) map.setEditorDragTarget(preview.target, false)
      else map.setEditorTextPreviewTarget(preview.target)
      previewTextTarget = preview.target
    }
    return preview
  }

  function closestAdjustCorner(input: Pointer): number | undefined {
    if (!adjustBounds || store.view.value.zoom < store.canvasPreferences.value.precisionZoom) return
    const corners: Point[] = [
      [adjustBounds[0], adjustBounds[1]], [adjustBounds[2], adjustBounds[1]],
      [adjustBounds[2], adjustBounds[3]], [adjustBounds[0], adjustBounds[3]],
    ]
    const radius = input.touch ? 22 : 9
    for (let i = 0; i < corners.length; i++) {
      if (distance(input.point, map.project(corners[i])) <= radius) return i
    }
    return undefined
  }

  function insertionLabel(insertion: DrawingInsertion, action: string): string {
    const name = insertion.pathName?.trim()
    return name ? `${name} · ${t(action)}` : t(action)
  }

  // The buffer shares the same target snapshot across a drag. Keep the overlay
  // and the core suppression list on exactly the same visible sample.
  let previewTargets: StationTarget[] = []
  function selectPreviewStationTargets(targets: StationTarget[], limit = 24): StationTarget[] {
    if (targets.length <= limit) return targets
    const width = surfaceWidth || surface.clientWidth
    const height = surface.clientHeight
    if (!width || !height) return targets.slice(0, limit)
    const margin = 48
    const visible: StationTarget[] = []
    const rest: StationTarget[] = []
    for (const target of targets) {
      const node = map.get({ collection: 'nodes', id: target.id })
      if (node?.position) {
        const [sx, sy] = map.project(node.position)
        if (sx >= -margin && sx <= width + margin && sy >= -margin && sy <= height + margin) {
          visible.push(target)
          if (visible.length >= limit) return visible
          continue
        }
      }
      if (rest.length < limit) rest.push(target)
    }
    return visible.length < limit ? [...visible, ...rest.slice(0, limit - visible.length)] : visible
  }

  function frame(pointerOnly: boolean): OverlayFrame {
    // Camera, document, and tool changes invalidate the retained overlay.
    // A pointer-only frame can reuse it if hit feedback stays the same.
    if (!pointerOnly) passiveFrame = undefined
    refreshSelection()
    const mode = store.tool.value
    const pointerMoved = pendingPointer !== undefined
    if (pendingPointer) {
      if (drag?.moved || mode === 'line') map.prioritizeEditorInput()
      hoverPoint = pointer(pendingPointer)
      pendingPointer = undefined
    }
    const input = hoverPoint
    const hoveredHandle = input && !drag && mode === 'select' ? closestHandle(input) : undefined
    if (input && pointerMoved && !drag && mode === 'select') {
      const mediaHandle = closestMediaHandle(input)
      const adjustCorner = mediaHandle === undefined && !hoveredHandle ? closestAdjustCorner(input) : undefined
      let cursor = ''
      let title = ''
      if (mediaHandle !== undefined) {
        cursor = mediaHandle === 4 ? 'grab' : mediaHandle % 2 === 0 ? 'nwse-resize' : 'nesw-resize'
        title = mediaHandle === 4 ? t('拖动旋转；按住 Shift 按 15° 对齐') : t('拖动调整尺寸')
      } else if (hoveredHandle) {
        cursor = 'crosshair'
      } else if (adjustCorner !== undefined) {
        cursor = adjustCorner % 2 === 0 ? 'nwse-resize' : 'nesw-resize'
      } else if (adjustBounds && store.view.value.zoom >= store.canvasPreferences.value.precisionZoom) {
        const w = map.unproject(input.point)
        if (w[0] >= adjustBounds[0] && w[0] <= adjustBounds[2] && w[1] >= adjustBounds[1] && w[1] <= adjustBounds[3]) {
          cursor = 'move'
        }
      }
      if (surface.style.cursor !== cursor) surface.style.cursor = cursor
      if (surface.title !== title) surface.title = title
    }
    let cursorSnapKind: string | undefined
    let cursorWorldPoint: Point | undefined
    let cursorCustomReadout: string | undefined
    const batch = store.stationParams.draft.value
    const text = textPreview()
    const previews: { id: number; patch: unknown; name?: string; secondaryName?: string }[] = []
    let previewCluster = false
    if (batch?.map === map && !drag && store.editing.value && !store.loading.value) {
      previewCluster = batch.cluster
      for (const { id, aliases } of previewTargets) {
        previews.push({ id, patch: Object.fromEntries(Object.entries(batch.patch).map(([key, value]) => [aliases?.[key] ?? key, value])) })
      }
    }
    if (text && previewTextFull && !previewCluster) {
      const id = text.target.id
      const names = { name: text.text, secondaryName: text.secondaryText }
      const same = previews.find(item => item.id === id)
      if (same) Object.assign(same, names)
      else previews.push({ id, patch: {}, ...names })
    }
    if (previews.length) return { ...blank(), stationDraft: { nodes: previews, cluster: previewCluster } }
    if (text) return { ...blank(), textPreview: text }
    const labelOffset = labelOffsetPreview()
    if (labelOffset) return { ...blank(), labelOffsetPreview: labelOffset }
    if (input && drag?.moved && drag.labelBounds && drag.target) {
      const labelEdit = stationLabelDrag(drag.target.id, drag, input)
      const w = map.unproject(input.point)
      updateCursorReadout(w, labelEdit.snapNodes || labelEdit.snapAlignment ? 'nameAnchor' : undefined)
      return { strokes: [], markers: [], stationLabel: labelEdit }
    }
    if (input && drag?.moved && drag.handle) {
      return extensionFrame(drag, input)
    }
    if (nudge) {
      const { offset } = nudge
      let nudgeObjects: OverlayFrame['objects']
      if (nudge.stagedTargets?.length) {
        nudgeObjects = { targets: nudge.stagedTargets, offset, scale: 1 }
      } else if (selectedMedia && nudge.targets.some(target => sameObject(target, selectedMedia!.target))) {
        nudgeObjects = { targets: [selectedMedia.target], offset, scale: 1 }
      }
      return {
        strokes: selected.strokes.map(stroke => ({ ...stroke, offset })),
        markers: selected.markers.map(marker => ({ ...marker, point: translate(marker.point, offset) })),
        objects: nudgeObjects,
      }
    }
    const passive = !drag && (mode === 'select' || mode === 'box' || mode === 'brush' || mode === 'pan')
    let hover: OverlayFrame | undefined
    if (input && canHover(input, mode)) {
      if (hoverCache?.pointer !== input) updateHover(input, mode)
      hover = hoverCache?.geometry
    }
    if (passive && passiveFrame && passiveFrame.hover === hover && passiveFrame.handle === hoveredHandle) {
      if (input) updateCursorReadout(map.unproject(input.point))
      return passiveFrame.frame
    }
    const world = input && map.unproject(input.point)
    let strokes = [...selected.strokes]
    let markers = [...selected.markers]
    let box: Bounds | undefined
    let media: OverlayFrame['media']
    let objects: OverlayFrame['objects']
    let station: OverlayFrame['objects']
    let nodeDrag: Point | undefined
    let mediaOffset: Point | undefined
    let pill: OverlayFrame['pill']
    const highlightSnap = (point: Point, snapped: boolean, kind?: string, insertion?: DrawingInsertion, insertionAction?: string) => {
      if (snapped) cursorWorldPoint = point
      if (insertion) {
        cursorSnapKind = 'insertion'
        markers.push({
          point, radius: 9, fill: withAlpha(themeColors.surface, 0.88), color: themeColors.danger, strokeWidth: 2, plus: true,
          label: insertionLabel(insertion, insertionAction ?? '插入线路'),
        })
        return
      }
      if (kind) cursorSnapKind = kind
      if (snapped) {
        const label = kind === 'equalLength' ? t('等长') : kind === 'close' ? t('闭合') : undefined
        markers.push({ point, radius: 9, fill: withAlpha(themeColors.surface, 0.85), color: themeColors.danger, strokeWidth: 2, label })
      }
    }
    const preview = store.workbenchPreview.value
    if (preview) {
      for (const { before, after } of preview.moves.slice(0, 1500)) {
        strokes.push(snapGuide([before, after]))
        markers.push({ point: after, radius: 5, fill: themeColors.surface, color: themeColors.danger })
      }
      for (const points of preview.paths) strokes.push({ points, width: 3, color: themeColors.danger, dashed: true })
      for (const bounds of preview.labels.slice(0, 1500)) {
        strokes.push({ points: outlineRect(bounds), width: 1.5, color: themeColors.danger, dashed: true })
      }
    }
    let length: number | null = null
    let drawing: OverlayFrame['drawing']

    if (input && mode === 'box' && drag?.moved && !drag.multi) box = rect(drag.start, input.point)
    if (!box && store.region.value) {
      strokes.push({ points: outlineRect(store.region.value), dashed: true })
    }
    if (mode === 'line' && (vertices.length || input)) {
      const last = vertices.at(-1)
      const candidate = !store.busy.value && input && (!input.touch || (drag?.line === 'tap' || (drag?.line === 'extend' && drag.moved))) && lineVertex(input, undefined, true, world)
      const next = candidate && (!last || distance(last.point, candidate.vertex.point) > 0.001) ? candidate : undefined
      const kind = store.lineKind.value
      const color = store.color.value
      const filled = kind === 'terrain' && store.filled.value
      const style = kind === 'terrain' ? undefined : store.drawingLineStyle.value
      const stationStyle = kind === 'rail' ? store.drawingStationStyle.value : undefined
      const nativePath = kind !== 'terrain' && (style !== undefined || stationStyle !== undefined)
      const drawingPaths: Point[][] = []
      let draftPoints = settledLine
      if (next) {
        const equalLength = next.kind === 'equalLength'
        strokes.push(...next.guides.map(guide => snapGuide(guide, equalLength)))
        highlightSnap(next.vertex.point, next.snapped || next.guides.length > 0, next.kind, next.vertex.insertion, '交会')
        if (last) {
          const preview = previewDraftTip(last, next.vertex, filled)
          length = preview.length
          if (preview.points.length >= 2 && preview.length > 0.5) {
            const midIdx = Math.floor(preview.points.length / 2)
            const a = preview.points[Math.max(0, midIdx - 1)]
            const b = preview.points[midIdx]
            const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
            pill = { point: mid, text: `${t('图面长度')} ${preview.length.toFixed(1)}` }
          }
          if (preview.joined) draftPoints = preview.joined
          else if (vertices.length === 1) draftPoints = preview.points
          else if (nativePath) drawingPaths.push(preview.points)
          else strokes.push({ points: preview.points, color, width: 3 })
        }
      }
      if (draftPoints.length > 1) {
        if (nativePath) drawingPaths.unshift(draftPoints)
        else strokes.push({ points: draftPoints, color, width: 3,
          fill: filled && vertices.length + Number(!!next) > 2 ? withAlpha(color, 0.18) : undefined })
      }
      const nextStation = stationStyle !== undefined && !!next && !next.vertex.ordinary && next.vertex.id === undefined
      if (drawingPaths.length || stationStyle !== undefined) {
        const activeCurve = drawingPaths.length ? drawingPaths[drawingPaths.length - 1] : draftPoints
        drawing = { paths: drawingPaths, style, color, stationStyle,
          stations: stationStyle !== undefined ? draftStationRecords(next?.vertex, activeCurve) : draftStations,
          stationMeta: true }
      }
      if (length === null) length = lastLength
      if (!draftMarkers || draftMarkers.color !== color || draftMarkers.kind !== kind) {
        draftMarkers = { color, kind, items: vertices.map(vertex => draftMarker(vertex, color, kind)) }
      }
      for (let i = 0; i < draftMarkers.items.length; i++) {
        const vertex = vertices[i]
        if (stationStyle === undefined || vertex.ordinary || vertex.id !== undefined) markers.push(draftMarkers.items[i])
      }
      if (next && !nextStation) markers.push(draftMarker(next.vertex, color, kind))
      if (last && touchDrawing && vertices.length >= 2 && !drag?.moved) markers.push({ point: last.point, radius: 9 })
    }
    if (input && mode === 'shape' && drag?.moved) {
      const start = drag.startWorld!
      const snapped = snap(input, { point: world, shape: { kind: store.shape.value, start } })
      const points = map.inspect({ op: 'shapePreview', shape: store.shape.value, start, end: snapped.point })
      strokes.push(...snapped.guides.map(guide => snapGuide(guide)))
      highlightSnap(snapped.point, !!snapped.kind, snapped.kind)
      if (points.length) strokes.push({ points: [...points, points[0]], color: store.color.value,
        fill: store.filled.value ? withAlpha(store.color.value, 0.18 * store.shapeOpacity.value) : undefined, opacity: store.shapeOpacity.value })
    } else if (input && (!input.touch || drag) && !drag?.moved && placementTools.has(mode) && mode !== 'shape'
      || (input && input.touch && drag?.moved && placementTools.has(mode) && mode !== 'shape')
      || (input && !input.touch && !drag?.moved && mode === 'shape')) {
      const candidate = mode === 'station' || mode === 'node' ? nodePlacement(input, mode === 'station', world) : snap(input, { point: world })
      const insertion = 'insertion' in candidate ? candidate.insertion as DrawingInsertion | undefined : undefined
      strokes.push(...candidate.guides.map(guide => snapGuide(guide)))
      highlightSnap(candidate.point, !!candidate.kind || !!insertion, candidate.kind, insertion, mode === 'station' ? '插入车站' : '插入节点')
      if (mode === 'media' && !store.busy.value && placementPreview?.image.complete && placementPreview.image.naturalWidth) {
        const { image, size } = placementPreview
        const visibleSize = Math.max(size, 16 / store.view.value.zoom)
        const scale = visibleSize / Math.max(image.naturalWidth, image.naturalHeight)
        media = { image, corners: mediaCorners({
          center: candidate.point, width: image.naturalWidth * scale, height: image.naturalHeight * scale,
          rotation: 0, iconSize: size,
        }) }
      }
    }
    if (input && drag?.moved && (mode === 'select' || drag.multi)) {
      if (drag.media) {
        const next = mediaCandidate(drag, input, world)
        if (drag.media.image) media = { image: drag.media.image, corners: mediaCorners(next) }
        else {
          const original = drag.media.frame
          const rotation = (next.rotation - original.rotation) * Math.PI / 180
          const scale = next.width / original.width
          const [x, y] = original.center
          const cosine = Math.cos(rotation) * scale
          const sine = Math.sin(rotation) * scale
          objects = { targets: [drag.media.target], scale, rotation,
            offset: [next.center[0] - x * cosine + y * sine, next.center[1] - x * sine - y * cosine],
          }
        }
        drawMediaFrame(next, strokes, markers, true, drag.media.handle)
        cursorCustomReadout = drag.media.handle === 4
          ? `${t('旋转')} ${next.rotation.toFixed(1)}°`
          : `${next.width.toFixed(1)} × ${next.height.toFixed(1)}`
      } else if (drag.resize && adjustBounds) {
        const [l, top, r, b] = adjustBounds
        const center: Point = [(l + r) / 2, (top + b) / 2]
        const cursorWorld = world!
        const factor = adjustmentFactor(cursorWorld)
        const offset: Point = [center[0] * (1 - factor), center[1] * (1 - factor)]
        strokes = strokes.map(stroke => ({ ...stroke, offset, scale: factor }))
        markers.push({ point: cursorWorld, radius: 4, fill: themeColors.accent, color: themeColors.accent, label: `${Math.round(factor * 100)}%` })
        cursorCustomReadout = `${t('缩放')} ${(factor * 100).toFixed(1)}%`
        if (drag.previewTargets?.length) objects = {
          targets: drag.previewTargets, offset, scale: factor,
        }
      } else if (drag.original && drag.target) {
        const snapped = dragPoint(drag, input, world)
        const move = delta(drag.original, snapped.point)
        if (drag.previewTargets?.length) objects = { targets: drag.previewTargets, offset: move, scale: 1 }
        if (drag.multi) {
          strokes = strokes.map(stroke => ({ ...stroke, offset: move }))
          markers = markers.map(marker => ({ ...marker, point: translate(marker.point, move) }))
          if (selectedMedia && drag.previewTargets?.some(target => sameObject(target, selectedMedia?.target))) mediaOffset = move
        } else if (drag.target.collection === 'paths') {
          markers = []
          strokes = pathOutline(drag.target.id, 2048).map(points => ({ points, offset: move, dashed: true }))
        } else if (drag.target.collection === 'annotations') {
          if (sameObject(drag.target, selectedMedia?.target)) mediaOffset = move
          else strokes = strokes.map(stroke => ({ ...stroke, offset: move }))
        } else {
          if (drag.target.collection === 'nodes') {
            strokes = []
            markers = []
            nodeDrag = snapped.point
            const next = drag.outline ??= objectGeometry(drag.target, true)
            for (const stroke of next.strokes) strokes.push({ ...stroke, offset: move })
            for (const marker of next.markers) markers.push({ ...marker, point: translate(marker.point, move) })
            if (drag.station) {
              station = { targets: [drag.target], offset: move, scale: 1 }
            }
          }
        }
        const equalLength = snapped.kind === 'equalLength'
        strokes.push(...snapped.guides.map(guide => snapGuide(guide, equalLength)))
        highlightSnap(snapped.point, !!snapped.kind, snapped.kind)
      }
    }
    const abovePrecision = store.view.value.zoom >= store.canvasPreferences.value.precisionZoom
    if (selectedMedia && (!drag?.media || !drag.moved)) {
      const media = selectedMedia.frame
      const shown = mediaOffset ? { ...media, center: translate(media.center, mediaOffset) } : media
      drawMediaFrame(shown, strokes, markers, mode === 'select' && abovePrecision && !mediaOffset)
    }
    if (adjustBounds && !drag?.moved && mode === 'select' && abovePrecision) {
      const [l, t, r, b] = adjustBounds
      const points: Point[] = [[l, t], [r, t], [r, b], [l, b]]
      strokes.push({ points: [...points, points[0]], dashed: true, width: 1 })
      markers.push(...points.map(point => ({ point, radius: 4, square: true, fill: themeColors.accent })))
    }
    if (mode === 'select' && !drag && abovePrecision) {
      for (const handle of handles) {
        const point = handlePosition(handle).world
        strokes.push({ points: [handle.root, point], width: 2, color: handle.color })
        markers.push({
          point, radius: 9, fill: handle.color || themeColors.accent, color: themeColors.surface, plus: true,
          label: t('拖动延长'), labelColor: themeColors.text,
        })
      }
    }
    if (brushSource) {
      const brushColor = themeColors.warning
      const geometry = brushGeometry ??= objectGeometry(brushSource, true)
      strokes.push(...geometry.strokes.map(stroke => ({ ...stroke, color: brushColor })))
      markers.push(...geometry.markers.map(marker => ({ ...marker, color: brushColor })))
    }
    if (mode === 'connect') {
      const start = store.connectionStart.value
      const color = themeColors.accent
      const cursor = !temporaryPan && !selectionPan && !store.context.value ? input : undefined
      let endpoint: ReturnType<typeof connectionStation> | undefined
      if (cursor) {
        if (connectionCache && connectionCache.x === cursor.point[0] && connectionCache.y === cursor.point[1] && connectionCache.touch === cursor.touch) {
          endpoint = connectionCache.result
        } else {
          endpoint = connectionStation(cursor)
          connectionCache = { x: cursor.point[0], y: cursor.point[1], touch: cursor.touch, result: endpoint }
        }
      }
      if (start !== undefined) {
        const anchor = connectionAnchor ??= map.inspect({ op: 'nodeOutline', id: start })?.position
        if (anchor) {
          markers.push({ point: anchor, radius: 7, color })
          if (cursor) {
            const end = endpoint?.position ?? world!
            const kind = store.connectionType.value
            strokes.push({ points: [anchor, end], color, width: kind === 1 ? 2 : 3, dashed: kind === 1 || kind === 2 })
            markers.push({ point: end, radius: 7, color })
          }
        }
      } else if (endpoint) {
        markers.push({ point: endpoint.position, radius: 7, color })
      }
    }
    if (hover) {
      strokes.unshift(...hover.strokes)
      markers.unshift(...hover.markers)
    }
    if (cursorCustomReadout) store.setCursorReadout(cursorCustomReadout)
    else if (cursorWorldPoint || world) updateCursorReadout(cursorWorldPoint ?? world!, cursorSnapKind)
    const displayedLength = length === null ? null : Math.round(length * 10) / 10
    if (store.drawingLength.value !== displayedLength) store.drawingLength.value = displayedLength
    const result = { strokes, markers, pill, box, media, objects, station, nodeDrag, drawing }
    passiveFrame = passive ? { frame: result, hover, handle: hoveredHandle } : undefined
    return result
  }

  function updateCursorReadout([x, y]: Point, snapKind?: string) {
    const suffix = snapKind && snapKindLabels[snapKind] ? ' · ' + t(snapKindLabels[snapKind]) : ''
    store.setCursorReadout(`X ${x.toFixed(1)} · Y ${y.toFixed(1)}${suffix}`)
  }

  const debugViewport = () => store.developer.value && store.canvasPreferences.value.debugViewport
  let damageTimer = 0
  const overlay = createOverlayRenderer(canvas, pointerOnly => store.editing.value ? frame(pointerOnly) : emptyOverlay, map, {
    enabled: () => store.developer.value && store.canvasPreferences.value.detailed,
    record: milliseconds => { store.overlayDiagnostics.milliseconds = milliseconds },
    pixelRatio: () => {
      const pref = store.canvasPreferences.value.rasterScale
      if (pref === 'native') return devicePixelRatio || 1
      if (pref === 'auto') return Math.min(devicePixelRatio || 1, 2)
      const num = Number(pref)
      return Number.isFinite(num) && num > 0 ? num : Math.min(devicePixelRatio || 1, 2)
    },
    debug: () => {
      const viewport = debugViewport()
      const damage = !!damageTimer && store.developer.value && store.canvasPreferences.value.debugDamage
      if (viewport || damage) return {
        viewport, damage, cursor: pendingPointer ? local(pendingPointer) : hoverPoint?.point,
        radius: 12 * store.canvasPreferences.value.snapScale,
      }
    },
  })

  function invalidateSelection() {
    selectionDirty = true
    overlay.invalidate()
  }

  function resetDraft() {
    vertices = []
    draftLayer = undefined
    settledLine = []
    draftStations = new Float64Array()
    draftLengthReferences = []
    draftMarkers = undefined
    draftTip = undefined
    lastLength = null
    touchDrawing = false
    recentVertex = undefined
    store.drawingLength.value = null
    store.connectionStart.value = undefined
    connectionAnchor = undefined
    brushSource = undefined
    store.brushSource.value = undefined
    store.drawingCount.value = 0
    overlay.invalidate()
  }

  function addLineVertex(input: Pointer, ordinary = store.lineControlPoint.value) {
    const now = performance.now()
    if (!input.touch && recentVertex && now - recentVertex.time < 500 && distance(recentVertex.point, input.point) < 5) return
    const { vertex, closes } = lineVertex(input, ordinary)
    const last = vertices.at(-1)
    if (last && distance(last.point, vertex.point) < 0.001) return
    if (closes && store.lineKind.value === 'terrain') {
      void finishLine(true, vertex.geometry)
      return
    }
    draftLayer ??= store.layer.value
    const tip = last && matchingDraftTip(vertex, store.lineKind.value === 'terrain' && store.filled.value)
    vertices.push({ ...vertex, revision: store.info.value?.revision })
    refreshDraftPath(tip)
    recentVertex = { point: input.point, time: now }
    store.drawingCount.value = vertices.length
    overlay.invalidate()
  }

  async function finishLine(closed = false, closingGeometry?: PathGeometry) {
    if (store.tool.value !== 'line' || !vertices.length) return
    const minimum = store.minimumDrawingPoints.value
    if (vertices.length < minimum || new Set(vertices.map(vertex => vertex.point.join(','))).size < minimum) {
      store.setError(t(minimum === 3 ? '地形至少需要三个不同的顶点' : '路径至少需要两个不同的点'))
      return
    }
    const draft = [...vertices]
    const kind = store.lineKind.value
    const isFilled = store.filled.value
    const closeLoop = closed || (kind === 'terrain' && isFilled)
    const layer = draftLayer ?? store.layer.value
    const result = await store.perform(async instance => {
      const { nextId, revision } = instance.getInfo()
      let id = nextId
      const commands: Command[] = []
      const nodeIds: number[] = []
      const insertions = new Map<number, { after: number; position: number; id: number }[]>()
      const insertionCells = new Map<string, { point: Point; id: number }[]>()
      const insertionTolerance = 0.001
      const insertionCellSize = 2 * insertionTolerance
      for (let i = 0; i < draft.length; i++) {
        const vertex = draft[i]
        const station = kind === 'rail' && !vertex.ordinary
        const direction = vertex.direction ?? vertexDirection(vertex.point, draft[1].point)
        if (vertex.id !== undefined) {
          const current = vertex.revision !== revision && instance.get({ collection: 'nodes', id: vertex.id })
          if (vertex.revision !== revision && (!current || !current.position || distance(vertex.point, current.position) > 0.001)) {
            throw new Error(t('绘线连接点已变化，请撤回并重新放置该点'))
          }
          nodeIds.push(vertex.id)
          continue
        }
        if (i > 0 && !vertex.insertion && distance(vertex.point, draft[0].point) < 0.001) {
          nodeIds.push(nodeIds[0])
          continue
        }
        let join = vertex.insertion
        if (join && vertex.revision !== revision) {
          const current = instance.inspect({ op: 'drawingInsertion', point: vertex.point, layer })
          if (!current || current.path !== join.path || distance(vertex.point, current.point) > 0.001) {
            throw new Error(t('绘线连接点已变化，请撤回并重新放置该点'))
          }
          join = current
        }
        if (join) {
          const after = join.after
          const x = Math.floor(vertex.point[0] / insertionCellSize)
          const y = Math.floor(vertex.point[1] / insertionCellSize)
          const edge = `${join.path}:${after}`
          let duplicate: number | undefined
          // A matching point may be in a neighboring cell. Reuse the first
          // insertion, even when later insertions fall within the tolerance.
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              for (const item of insertionCells.get(`${edge}:${x + dx}:${y + dy}`) ?? []) {
                if ((duplicate === undefined || item.id < duplicate) && distance(item.point, vertex.point) < insertionTolerance) {
                  duplicate = item.id
                }
              }
            }
          }
          if (duplicate !== undefined) { nodeIds.push(duplicate); continue }
          const cellKey = `${edge}:${x}:${y}`
          const cell = insertionCells.get(cellKey) ?? []
          cell.push({ point: vertex.point, id })
          insertionCells.set(cellKey, cell)
          const items = insertions.get(join.path) ?? []
          items.push({ after, position: join.positionAlongPath, id })
          insertions.set(join.path, items)
        }
        nodeIds.push(id)
        commands.push({ op: 'put', collection: 'nodes', value: {
          id: id++, position: [...vertex.point], mapLayerId: layer, station, direction,
          ...(station ? { name: '', secondaryName: '', stationStyleId: store.stationStyle.value } : {}),
        } })
      }
      if (closeLoop && nodeIds.length >= 3 && nodeIds[0] !== nodeIds.at(-1)) {
        nodeIds.push(nodeIds[0])
      }
      for (const [path, items] of insertions) {
        items.sort((a, b) => b.after - a.after || b.position - a.position)
        for (const { id, after } of items) commands.push({ op: 'insertPathNode', path, node: id, index: after + 1 })
      }
      const pathId = id++
      const base = draft[1].geometry!
      commands.push({ op: 'put', collection: 'paths', value: {
        id: pathId, nodeIds, color: store.color.value, kind, mapLayerId: layer,
        ...(kind !== 'terrain' ? { styleId: store.drawingLineStyle.value } : {}),
        name: t(kind === 'rail' ? '新线路' : '未命名'),
        ...(kind === 'terrain' ? { filled: isFilled } : {}),
        geometry: base,
      } })
      const edgeGeometries = draft.slice(1).map(vertex => vertex.geometry!)
      if (nodeIds.length === draft.length + 1) edgeGeometries.push(closingGeometry ?? base)
      let start = 0
      while (start < edgeGeometries.length) {
        const geometry = edgeGeometries[start]
        let end = start + 1
        while (end < edgeGeometries.length && sameGeometry(geometry, edgeGeometries[end])) end++
        if (!sameGeometry(geometry, base)) commands.push({ op: 'put', collection: 'pathOverrides', value: {
          id: id++, name: t('线路区间'), pathId, geometry, startNodeId: nodeIds[start], endNodeId: nodeIds[end],
          startVertexId: start + 1, endVertexId: end + 1,
        } })
        start = end
      }
      await instance.edit(commands)
      return { collection: 'paths' as const, id: pathId }
    })
    if (result) created(result)
  }

  function created(target: ObjectRef, field?: string) {
    store.setTool('select')
    store.select([target])
    if (field) store.editInline(target)
  }

  async function placeShape(start: Point, end?: Point) {
    const result = await store.editTool({
      op: 'shape', shape: store.shape.value, start, end,
      color: store.color.value, layer: store.layer.value, filled: store.filled.value,
      size: [store.shapeWidth.value, store.shapeHeight.value], opacity: store.shapeOpacity.value,
    })
    if (result?.[0]) created(result[0])
  }

  function manualInsertion(point: Point, station: boolean, path?: number) {
    return map.inspect({ op: 'drawingInsertion', point, layer: store.layer.value, path, station, manual: true })
  }

  function nodePlacement(input: Pointer, station: boolean, point = map.unproject(input.point)): SnapResult & { node?: number; insertion?: DrawingInsertion } {
    const layer = store.layer.value
    const attract = store.snapEnabled.value && store.snap.value.node && !input.alt
    const node = map.inspect({ op: 'placementNode', point: input.point, layer, touch: input.touch, exact: !attract })
    if (node != null) {
      const existing = map.get({ collection: 'nodes', id: node })
      return { node, point: existing?.position ?? point, guides: [], kind: 'node' }
    }
    const result = snap(input, { point, station, layer })
    if (result.target !== undefined) return { ...result, node: result.target }
    if (attract) {
      const insertion = manualInsertion(result.point, station)
      if (insertion && preservesSnap(insertion, result)) {
        return { ...result, point: insertion.point, kind: result.kind ?? 'node', insertion }
      }
    }
    return result
  }

  function selectPoint(target: ObjectRef | null, input: Pointer) {
    if (!target) {
      if (!input.additive) store.select([])
      return
    }
    // Overlapping labels can tie in the SDK hit order. Keep a selected note
    // editable on a plain click without changing drag or multi-select priority.
    const selectedNote = store.primary.value
    if (!input.additive && !store.inline.value && target.collection === 'annotations' &&
        selectedNote?.collection === 'annotations' && !sameObject(selectedNote, target) &&
        map.get(selectedNote)?.kind === 'note' && !store.isLocked(selectedNote) &&
        map.inspect({ op: 'hitCandidates', point: input.point, touch: input.touch })
          .some(candidate => sameObject(candidate, selectedNote))) {
      target = selectedNote
    }
    const targets = store.selectionMembers(target)
    if (input.additive) {
      store.toggleSelection(targets)
      return
    }
    if (targets.length === 1 && target.collection === 'paths' && store.pathSelectionMode.value !== 'path') {
      const picked = map.inspect({ op: 'pathTarget', id: target.id, point: input.point })
      if (picked && 'interval' in picked) {
        store.selectInterval(picked)
        store.floating.value = { point: map.unproject(input.point), target }
        return
      }
      if (picked && 'target' in picked) { store.select([picked.target]); return }
    }
    store.select(targets)
    if (targets.length !== 1) return
    const worldPoint = map.unproject(input.point)
    if (target.collection === 'paths' || target.collection === 'nodes' || target.collection === 'interchanges') {
      store.floating.value = { point: worldPoint, target }
    } else if (target.collection === 'annotations') {
      const item = map.get(target)
      if (item?.kind === 'note') {
        const pos = positioned(item.position)
        // Open inline editor when clicking below the note header bar (36 world units)
        if (!pos || worldPoint[1] >= pos[1] + 36) {
          store.editInline(target)
        } else {
          store.floating.value = { point: worldPoint, target }
        }
      } else {
        store.floating.value = { point: worldPoint, target }
      }
    }
  }

  async function place(input: Pointer) {
    const { point, touch } = input
    const tool = store.tool.value
    const target = tool === 'select' || tool === 'brush' || (tool === 'box' && input.additive) ? hit(point, touch) : null
    if (tool === 'select' || (tool === 'box' && input.additive && target)) {
      selectPoint(target, input)
    } else if (tool === 'line') {
      addLineVertex(input)
    } else if (tool === 'shape') {
      await placeShape(snap(input).point)
    } else if (tool === 'box' && !input.additive) {
      store.select([])
    } else if (tool === 'station' || tool === 'node') {
      const station = tool === 'station'
      const placement = nodePlacement(input, station)
      const result = placement.node !== undefined ? await store.usePlacementNode(placement.node, station)
        : await store.placeNode(placement.point, station, placement.insertion)
      if (result) created(result, station ? 'name' : undefined)
    } else if (tool === 'text') {
      const result = await store.perform(instance => instance.create('annotations', {
        position: [...snap(input).point], mapLayerId: store.layer.value, text: '',
      }))
      if (result) created({ collection: 'annotations', id: result.id }, 'text')
    } else if (tool === 'media') {
      const iconId = store.placementIcon.value
      if (iconId === undefined) {
        store.mediaPoint.value = snap(input).point
      } else if (typeof iconId === 'string') {
        const result = await store.editTool({ op: 'placeBuiltinIcon', symbol: iconId, position: snap(input).point, layer: store.layer.value })
        if (result?.[0]) created(result[0])
      } else {
        const result = await store.perform(async instance => {
          if (!instance.get({ collection: 'icons', id: iconId })) return
          return instance.create('annotations', {
            iconId, position: [...snap(input).point], mapLayerId: store.layer.value,
          })
        })
        if (result) created({ collection: 'annotations', id: result.id })
      }
    } else if (tool === 'connect') {
      const station = connectionStation(input)
      if (!station) return
      const start = store.connectionStart.value
      if (start === undefined) {
        store.connectionStart.value = station.id
        connectionAnchor = station.position
        overlay.invalidate()
      } else if (station.id !== start) {
        const node = map.get({ collection: 'nodes', id: start })
        if (!node?.station || node.visible === false || store.isLocked({ collection: 'nodes', id: start })) {
          resetDraft()
          return
        }
        const existing = map.inspect({ op: 'existingInterchange', from: start, to: station.id })
        if (existing !== null) {
          created({ collection: 'interchanges', id: existing })
          return
        }
        const result = await store.connectStations([start, station.id])
        if (result) created({ collection: 'interchanges', id: result.id })
      }
    } else if (tool === 'brush' && target) {
      if (brushSource && !map.get(brushSource)) {
        brushSource = undefined
        store.brushSource.value = undefined
        brushGeometry = undefined
      }
      const sourceKind = brushSource ? brushSubKind(map, brushSource) : undefined
      const targetKind = brushSubKind(map, target)
      if (!brushSource) {
        toast.info(t('已吸取样式，点击同类对象即可应用'))
        brushSource = target
        store.brushSource.value = target
        brushGeometry = undefined
        store.select([target])
        overlay.invalidate()
      } else if (sourceKind !== targetKind) {
        toast.warning(t('请选择同类型对象应用样式'))
      } else if (sameObject(brushSource, target)) {
        toast.info(t('点击其他同类对象以应用样式'))
      } else if (store.isLocked(target)) {
        toast.warning(t('目标对象已锁定，无法应用样式'))
      } else {
        const result = await store.editTool({ op: 'brush', source: brushSource, target })
        if (result) {
          store.select([target])
          toast.success(t('已应用格式'))
        }
      }
    }
  }

  function resolveExtensionHandle(handle: Handle): Handle {
    const path = map.get({ collection: 'paths', id: handle.path })
    const nodeIds = path?.nodeIds
    if (!nodeIds || nodeIds.length < 2) return handle
    const edge = handle.head ? 0 : nodeIds.length - 2
    const eff = map.inspect({ op: 'effectiveGeometry', id: handle.path, edge })
    const rawOffset = handle.head ? eff?.offsetStart : eff?.offsetEnd
    if (!eff || typeof rawOffset !== 'number' || Math.abs(rawOffset) <= 1e-6) return handle
    const startNode = map.get({ collection: 'nodes', id: nodeIds[edge] })
    const endNode = map.get({ collection: 'nodes', id: nodeIds[edge + 1] })
    if (!startNode?.position || !endNode?.position) return handle
    const fallbackDir = vertexDirection(startNode.position, endNode.position)
    const preview = map.inspect({
      op: 'pathPreview',
      points: [startNode.position, endNode.position],
      directions: [startNode.direction ?? fallbackDir, endNode.direction ?? fallbackDir],
      geometry: eff.kind ?? 'auto',
      styleGeometry: eff,
    })
    const tip = handle.head ? preview[0] : preview[preview.length - 1]
    if (!tip) return handle
    return { ...handle, root: tip, nodeRoot: handle.root, edgeOffset: rawOffset, prevGeometry: eff }
  }

  function resolveExtensionGeometry(
    handle: Handle,
    baseGeometry: PathGeometry,
    point: Point,
    directions: readonly number[],
  ): { geometry: PathGeometry; points: Point[] } {
    const edgeDirs: number[] = handle.head ? [...directions].reverse() : [...directions]
    if (!handle.edgeOffset || !handle.nodeRoot) {
      const points = map.inspect({
        op: 'pathPreview',
        points: handle.head ? [point, handle.root] : [handle.root, point],
        directions: edgeDirs,
        geometry: baseGeometry.kind ?? 'auto',
        styleGeometry: baseGeometry,
      })
      return { geometry: baseGeometry, points }
    }
    const edgePoints = handle.head ? [point, handle.nodeRoot] : [handle.nodeRoot, point]
    const offsetKey = handle.head ? 'offsetEnd' : 'offsetStart'
    const kind = baseGeometry.kind && baseGeometry.kind !== 'auto'
      ? baseGeometry.kind
      : (handle.prevGeometry?.kind ?? 'diagonal')
    const candidates: PathGeometry[] = []
    if (kind === 'diagonal' || kind === 'orthogonal' || kind === 'rotatedOrthogonal') {
      const prevRev = Boolean(handle.prevGeometry?.reverse)
      for (const reverse of [prevRev, !prevRev]) {
        for (const value of [handle.edgeOffset, -handle.edgeOffset]) {
          candidates.push({ ...baseGeometry, kind, reverse, [offsetKey]: value })
        }
      }
    } else {
      for (const value of [handle.edgeOffset, -handle.edgeOffset]) {
        candidates.push({ ...baseGeometry, kind, [offsetKey]: value })
      }
    }
    let bestGeometry = candidates[0]
    let bestPoints: Point[] = []
    let bestError = Infinity
    for (const candidate of candidates) {
      const pts = map.inspect({
        op: 'pathPreview',
        points: edgePoints,
        directions: edgeDirs,
        geometry: candidate.kind ?? 'auto',
        styleGeometry: candidate,
      })
      const shared = handle.head ? pts[pts.length - 1] : pts[0]
      const err = shared ? distance(handle.root, shared) : Infinity
      if (err < bestError) {
        bestError = err
        bestGeometry = candidate
        bestPoints = pts
        if (err < 1e-4) break
      }
    }
    return { geometry: bestGeometry, points: bestPoints }
  }

  async function commitOffsetExtension(
    handle: Handle,
    point: Point,
    ordinary: boolean,
    direction: number,
    geometry: PathGeometry,
    target?: number,
  ): Promise<ObjectRef[] | undefined> {
    return store.perform(async instance => {
      const path = instance.get({ collection: 'paths', id: handle.path })
      const nodeIds = path?.nodeIds
      if (!path || !nodeIds || nodeIds.length < 2) return
      const anchorNode = instance.get({ collection: 'nodes', id: handle.node })
      let nextId = instance.getInfo().nextId
      const commands: Command[] = []
      let nodeId: number
      if (target !== undefined) {
        nodeId = target
      } else {
        nodeId = nextId++
        const isStation = !ordinary && !['road', 'segment'].includes(String(path.kind ?? ''))
        const newNode: Record<string, unknown> = {
          id: nodeId,
          mapLayerId: handle.layer,
          position: [...point],
          direction,
          station: isStation,
        }
        if (isStation) {
          newNode.name = ''
          newNode.secondaryName = ''
          if (anchorNode?.stationStyleId !== undefined) newNode.stationStyleId = anchorNode.stationStyleId
          else if (path.defaultStationStyleId !== undefined) newNode.stationStyleId = path.defaultStationStyleId
          if (anchorNode?.styleParams !== undefined) newNode.styleParams = anchorNode.styleParams
          if (anchorNode?.styleVariants !== undefined) newNode.styleVariants = anchorNode.styleVariants
        }
        commands.push({ op: 'put', collection: 'nodes', value: newNode as never })
      }
      const nextNodeIds = handle.head ? [nodeId, ...nodeIds] : [...nodeIds, nodeId]
      const oldVertexIds = Array.isArray(path.vertexIds) && path.vertexIds.length === nodeIds.length
        ? path.vertexIds as number[] : undefined
      let nextVertexIds: number[] | undefined
      let nextVertexId: number | undefined
      if (oldVertexIds) {
        const currentNext = typeof path.nextVertexId === 'number' ? path.nextVertexId : Math.max(0, ...oldVertexIds) + 1
        const allocated = Math.max(currentNext, Math.max(0, ...oldVertexIds) + 1)
        nextVertexIds = handle.head ? [allocated, ...oldVertexIds] : [...oldVertexIds, allocated]
        nextVertexId = allocated + 1
      }
      const prevA = handle.head ? 0 : nodeIds.length - 2
      const prevB = prevA + 1
      const spans = instance.inspect({ op: 'pathSections', path: handle.path, offset: 0, limit: 200 }).items
      const prevSpan = spans.find(span => {
        if (oldVertexIds && span.startVertexId !== undefined && span.endVertexId !== undefined) {
          return span.startVertexId === oldVertexIds[prevA] && span.endVertexId === oldVertexIds[prevB]
        }
        return span.startNodeId === nodeIds[prevA] && span.endNodeId === nodeIds[prevB]
      })
      const inheritedPaint: Record<string, unknown> = {}
      if (prevSpan) {
        for (const key of ['color', 'width', 'opacity', 'styleId'] as const) {
          if (prevSpan[key] !== undefined && prevSpan[key] !== path[key]) inheritedPaint[key] = prevSpan[key]
        }
      }
      commands.push({
        op: 'put',
        collection: 'paths',
        value: {
          ...path,
          nodeIds: nextNodeIds,
          ...(nextVertexIds ? { vertexIds: nextVertexIds, nextVertexId } : {}),
        },
      })
      const a = handle.head ? 0 : nextNodeIds.length - 2
      const b = a + 1
      commands.push({
        op: 'put',
        collection: 'pathOverrides',
        value: {
          id: nextId++,
          name: t('线路区间'),
          pathId: handle.path,
          startNodeId: nextNodeIds[a],
          endNodeId: nextNodeIds[b],
          ...(nextVertexIds ? { startVertexId: nextVertexIds[a], endVertexId: nextVertexIds[b] } : {}),
          ...inheritedPaint,
          geometry,
        },
      })
      await instance.edit(commands)
      return [{ collection: 'nodes' as const, id: nodeId }]
    })
  }

  function handlePosition(handle: Handle) {
    const cached = handlePositions.get(handle)
    if (cached) return cached
    const root = map.project(handle.root)
    const ahead = map.project(translate(handle.root, handle.tangent))
    const [dx, dy] = delta(root, ahead)
    const length = Math.hypot(dx, dy) || 1
    const [x, y] = root
    const width = surfaceWidth || surface.clientWidth
    const height = surfaceHeight || surface.clientHeight
    const limitX = dx > 0 ? (width - 12 - x) * length / dx : dx < 0 ? (x - 12) * length / -dx : Infinity
    const limitY = dy > 0 ? (height - 12 - y) * length / dy : dy < 0 ? (y - 12) * length / -dy : Infinity
    const limit = Math.min(limitX, limitY)
    const shift = limit < 18 ? -28 : Math.min(limit, 58, Math.max(28, store.view.value.zoom * 160))
    const screen: Point = [x + dx / length * shift, y + dy / length * shift]
    const position = { world: map.unproject(screen), screen }
    handlePositions.set(handle, position)
    return position
  }

  let measuredLabel = ''
  let labelWidth = 0
  function extensionBounds(): Bounds[] {
    if (store.view.value.zoom < store.canvasPreferences.value.precisionZoom) return []
    refreshSelection()
    if (!handles.length) return []
    const label = t('拖动延长')
    if (label !== measuredLabel) {
      const ctx = canvas.getContext('2d')!
      ctx.save()
      ctx.font = markerLabelFont
      labelWidth = Math.ceil(ctx.measureText(label).width)
      ctx.restore()
      measuredLabel = label
    }
    // Allow a 44px touch target and the label drawn above and to its right.
    return handles.map(handle => {
      const [x, y] = handlePosition(handle).screen
      return [x - 22, y - 30, x + 20 + labelWidth, y + 22]
    })
  }

  function extensionCandidate(gesture: Drag, input: Pointer) {
    const handle = gesture.handle!
    const geometry = gesture.extensionGeometry ?? { kind: 'auto' as const }
    const { view, snap: settings, snapEnabled, info } = store
    const scale = store.canvasPreferences.value.snapScale
    const point = map.unproject(input.point)
    let cached = gesture.extensionSnap
    if (!cached || cached.view !== view.value || cached.settings !== settings.value ||
      cached.enabled !== snapEnabled.value || cached.scale !== scale || cached.revision !== info.value?.revision ||
      cached.input.force !== input.force || cached.input.alt !== input.alt || cached.input.touch !== input.touch ||
      cached.point[0] !== point[0] || cached.point[1] !== point[1] ||
      map.getView().zoom !== cached.view.zoom) {
      const result = snap(input, { point, anchor: handle.root, angle: geometry.kind !== 'polyline',
        exclude: handle.node, layer: handle.layer, station: handle.freeEnd, newStation: true })
      cached = gesture.extensionSnap = {
        input, point, view: view.value, settings: settings.value, enabled: snapEnabled.value, scale,
        revision: info.value?.revision, result,
      }
    }
    const { result } = cached
    const target = result.target === undefined ? null : map.get({ collection: 'nodes', id: result.target })
    const endpoint = target?.position ?? result.point
    const direction = gesture.extensionDirection ?? vertexDirection(handle.root, endpoint)
    return {
      point: endpoint, target: target?.id, direction, guides: result.guides, kind: result.kind,
      directions: [handle.direction, target?.direction ?? direction],
      geometry,
    }
  }

  function extensionFrame(gesture: Drag, input: Pointer): OverlayFrame {
    const handle = gesture.handle!
    const candidate = extensionCandidate(gesture, input)
    const { point, geometry, directions } = candidate
    const key = [store.info.value?.revision, ...point, ...directions].join(':')
    let preview = gesture.extensionPreview
    if (preview?.key !== key) {
      const resolved = resolveExtensionGeometry(handle, geometry, point, directions)
      preview = gesture.extensionPreview = { key, points: resolved.points, length: routeLength(resolved.points) }
    }
    // The committed map remains visible underneath the moving endpoint and guides.
    const frame: OverlayFrame = {
      strokes: [
        ...candidate.guides.map(guide => snapGuide(guide, candidate.kind === 'equalLength')),
        { points: preview.points, dashed: true, width: 3 },
      ],
      markers: [{ point, radius: 4, fill: themeColors.surface,
        label: candidate.kind === 'equalLength' ? `${preview.length.toFixed(1)} · ${t('等长')}` : preview.length.toFixed(1) }],
    }
    if (candidate.kind) frame.markers.push({ point, radius: 9, fill: withAlpha(themeColors.surface, 0.85), color: themeColors.danger, strokeWidth: 2 })
    updateCursorReadout(point, candidate.kind ?? 'extension')
    const length = Math.round(preview.length * 10) / 10
    if (store.drawingLength.value !== length) store.drawingLength.value = length
    return frame
  }

  function turnExtension(input?: Pointer): boolean {
    if (!drag?.handle || drag.committing) return false
    const at = input ?? (pendingPointer ? pointer(pendingPointer) : hoverPoint ?? { point: drag.start, force: false, touch: false })
    drag.extensionDirection = extensionCandidate(drag, at).direction === 0 ? 1 : 0
    overlay.invalidate()
    return true
  }

  function dragPoint(gesture: Drag, input: Pointer, cursorWorld = map.unproject(input.point)) {
    const path = !gesture.multi && gesture.target?.collection === 'paths' ? gesture.target.id : undefined
    if (path !== undefined && !gesture.pathAnchorResolved) {
      gesture.pathAnchorResolved = true
      gesture.original = map.inspect({ op: 'pathDragAnchor', id: path, point: gesture.startWorld! }) ?? gesture.original
      gesture.groupPaths = [path]
    }
    const cached = gesture.dragSnap
    const view = store.view.value
    const settings = store.snap.value
    const enabled = store.snapEnabled.value
    const revision = store.info.value?.revision
    if (cached && cached.x === input.point[0] && cached.y === input.point[1] &&
      cached.force === input.force && cached.alt === !!input.alt && cached.touch === input.touch &&
      cached.view === view && cached.settings === settings && cached.enabled === enabled && cached.revision === revision) {
      return cached.result
    }
    const original = gesture.original!
    const shift = delta(gesture.startWorld!, cursorWorld)
    const world = translate(original, shift)
    let result: SnapResult
    if (gesture.multi || path !== undefined) {
      const largeGroup = gesture.multi && ((gesture.groupNodes?.length ?? 0) + (gesture.groupPaths?.length ?? 0) > 512)
      result = snap(input, largeGroup
        ? { point: world, anchor: input.force ? original : undefined, gridOnly: true }
        : { point: world, anchor: input.force ? original : undefined, excludeNodes: gesture.groupNodes, excludePaths: gesture.groupPaths })
    } else {
      const nodeId = gesture.target?.collection === 'nodes' ? gesture.target.id : undefined
      if (nodeId !== undefined && !gesture.anchors) {
        gesture.anchors = map.inspect({ op: 'nodeDragAnchors', id: nodeId })
      }
      const anchor = input.force && !gesture.anchors?.length ? original : undefined
      result = snap(input, { point: world, anchor, anchors: gesture.anchors, exclude: nodeId, station: gesture.station })
    }
    gesture.dragSnap = {
      x: input.point[0], y: input.point[1], force: input.force, alt: !!input.alt, touch: input.touch,
      view, settings, enabled, revision, result,
    }
    return result
  }

  function stationLabelDrag(id: number, gesture: Drag, input: Pointer): NonNullable<OverlayFrame['stationLabel']> {
    const by = delta(gesture.startWorld!, map.unproject(input.point))
    const options = store.snap.value
    const enabled = store.snapEnabled.value && !input.alt
    return { op: 'moveStationLabel', id, delta: by,
      snapNodes: enabled && options.node, snapAlignment: enabled && options.alignment,
      worldPerPixel: 1 / Math.max(store.view.value.zoom, 0.002),
    }
  }

  function drawMediaFrame(frame: MediaFrame, strokes: OverlayStroke[], markers: OverlayFrame['markers'], controls: boolean, active?: number) {
    const zoom = store.view.value.zoom
    if (!controls) {
      const corners = mediaCorners(frame)
      strokes.push({ points: [...corners, corners[0]], dashed: true })
      return
    }
    const [a, b, c, d, rotation] = mediaHandles(frame, zoom)
    strokes.push({ points: [a, b, c, d, a], width: 1.5 }, {
      points: [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rotation], width: 1.5,
    })
    const readout = active === 4 ? frame.rotation.toFixed(1) + '°' : frame.width.toFixed(1) + ' × ' + frame.height.toFixed(1)
    for (const [index, point] of [a, b, c, d, rotation].entries()) {
      markers.push({ point, radius: index === 4 ? 9 : 5, handle: index === 4 ? 'rotation' : 'corner', label: index === active ? readout : undefined })
    }
  }

  function closestMediaHandle(input: Pointer): number | undefined {
    if (!selectedMedia || store.view.value.zoom < store.canvasPreferences.value.precisionZoom || input.alt) return
    projectedMediaHandles ??= mediaHandles(selectedMedia.frame, store.view.value.zoom).map(point => map.project(point))
    let nearest: number | undefined
    let radius = input.touch ? 22 : 10
    for (const [index, point] of projectedMediaHandles.entries()) {
      const d = distance(input.point, point)
      if (d <= radius) { nearest = index; radius = d }
    }
    return nearest
  }

  function mediaCandidate(gesture: Drag, input: Pointer, point = map.unproject(input.point)) {
    const media = gesture.media!
    return map.inspect({
      op: 'mediaTransform', frame: media.frame, handle: media.handle,
      start: gesture.startWorld ?? map.unproject(gesture.start), point,
      proportional: media.proportional, snap: input.force,
    })
  }

  async function transformMedia(gesture: Drag, input: Pointer) {
    const media = gesture.media!
    const { frame, target } = media
    if (!sameObject(target, store.primary.value) || media.revision !== store.info.value?.revision || store.isLocked(target)) return
    const next = mediaCandidate(gesture, input)
    const set = (field: string, value: number): Command => ({ op: 'set', target, field, value })
    const equal = (a: number, b: number) => Math.abs(a - b) < 1e-8
    if (media.handle === 4) {
      if (!equal(frame.rotation, next.rotation)) await store.perform(instance => instance.edit([set('/rotation', next.rotation)]))
      return
    }
    if (equal(frame.width, next.width) && equal(frame.height, next.height)) return
    const dimensions = next.iconSize == null
      ? [set('/image/width', next.width), set('/image/height', next.height)]
      : [set('/iconSize', next.iconSize)]
    await store.perform(instance => instance.edit([
      ...dimensions, set('/position/0', next.center[0]), set('/position/1', next.center[1]),
    ]))
  }

  async function mergeNodeInto(source: number, target: number) {
    const result = await store.editTool({ op: 'mergeNodes', source, target })
    return !!result
  }

  async function endDrag(gesture: Drag, input: Pointer) {
    const token = gestureToken
    if (store.tool.value === 'box' && !gesture.multi) {
      const [x, y, r, b] = rect(gesture.start, input.point)
      if (r - x < 2 || b - y < 2) { store.select([]); return }
      const points: Point[] = [[x, y], [r, y], [r, b], [x, b]].map(point => map.unproject(point as unknown as Point))
      const bounds: Bounds = [
        Math.min(...points.map(point => point[0])), Math.min(...points.map(point => point[1])),
        Math.max(...points.map(point => point[0])), Math.max(...points.map(point => point[1])),
      ]
      const targets = map.inspect({ op: 'select', bounds, filters: store.boxFilters.value })
      if (input.additive) {
        const keys = new Map(store.selection.value.map(target => [target.collection + ':' + target.id, target]))
        for (const target of targets) keys.set(target.collection + ':' + target.id, target)
        store.select([...keys.values()], bounds)
      } else store.select(targets, bounds)
    } else if (store.tool.value === 'shape') {
      const start = gesture.startWorld!
      await placeShape(start, snap(input, { shape: { kind: store.shape.value, start } }).point)
    } else if (store.tool.value === 'select' || gesture.multi) {
      if (gesture.media) {
        await transformMedia(gesture, input)
      } else if (gesture.handle) {
        const handle = gesture.handle
        const candidate = extensionCandidate(gesture, input)
        if (distance(handle.root, candidate.point) < 0.001) return
        const matched = handle.edgeOffset
          ? resolveExtensionGeometry(handle, candidate.geometry, candidate.point, candidate.directions).geometry
          : undefined
        const result = matched && (matched.offsetStart || matched.offsetEnd)
          ? await commitOffsetExtension(handle, candidate.point, input.force || !handle.freeEnd, candidate.direction, matched, candidate.target)
          : await store.editTool({
              op: 'extendPath', id: handle.path, head: handle.head, point: candidate.point,
              ordinary: input.force || !handle.freeEnd, target: candidate.target, direction: candidate.direction,
            })
        if (result && token === gestureToken) {
          const extendedNode = result.find(ref => ref.collection === 'nodes')
            ?? (() => {
              const path = map.get({ collection: 'paths', id: handle.path })
              const nodeId = handle.head ? path?.nodeIds?.[0] : path?.nodeIds?.at(-1)
              return nodeId !== undefined ? { collection: 'nodes' as const, id: nodeId } : undefined
            })()
          store.select([extendedNode ?? { collection: 'paths', id: handle.path }])
        }
      } else if (gesture.labelBounds && gesture.target) {
        const result = await store.editTool(stationLabelDrag(gesture.target.id, gesture, input))
        if (result && token === gestureToken) store.select([gesture.target])
      } else if (gesture.resize && gesture.target) {
        await store.editTool({ op: 'scale', targets: [gesture.target], factor: adjustmentFactor(map.unproject(input.point)) })
      } else if (gesture.original && gesture.target) {
        const snapped = dragPoint(gesture, input)
        const point = snapped.point
        const by = delta(gesture.original, point)
        if (distance([0, 0], by) < 0.001) return
        if (gesture.target.collection === 'nodes' && snapped.target !== undefined && snapped.target !== gesture.target.id) {
          try {
            const merged = await mergeNodeInto(gesture.target.id, snapped.target)
            if (merged && token === gestureToken) store.select([{ collection: 'nodes', id: snapped.target }])
          } finally {
            if (gesture.staged) {
              map.setEditorDragTarget()
              gesture.staged = false
            }
          }
          return
        }
        if (gesture.staged) {
          map.setEditorDragTarget()
          gesture.staged = false
        }
        if (gesture.multi) {
          const movable = gesture.movable ?? store.selection.value.filter(item => !store.isLocked(item))
          if (!movable.length) return
          const result = await store.editTool({ op: 'transform', targets: movable, center: [0, 0], degrees: 0, delta: by })
          const region = store.region.value
          if (region && result && token === gestureToken) store.region.value = [region[0] + by[0], region[1] + by[1], region[2] + by[0], region[3] + by[1]]
        } else if (gesture.target.collection === 'paths') {
          const result = await store.editTool({ op: 'movePath', id: gesture.target.id, delta: by })
          if (result && token === gestureToken) store.select([gesture.target])
        } else {
          const target = gesture.target
          await store.perform(instance => instance.edit([
            { op: 'set', target, field: '/position/0', value: point[0] },
            { op: 'set', target, field: '/position/1', value: point[1] },
          ]))
          if (token === gestureToken) store.select([gesture.target])
        }
      }
    }
  }

  function showContext(point: Point, touch: boolean, chosen?: ObjectRef | null, selectedInterval?: PickedInterval) {
    if (!store.editing.value || store.loading.value) return
    const drafting = store.tool.value === 'line' && vertices.length > 0
    let target = drafting ? null : chosen === undefined ? hit(point, touch) : chosen
    let interval = selectedInterval
    const candidates = !drafting && chosen === undefined ? map.inspect({ op: 'hitCandidates', point, touch }) : []
    if (target) {
      const index = candidates.findIndex(candidate => sameObject(candidate, target))
      if (index >= 0) candidates.splice(index, 1)
      candidates.unshift(target)
    }
    if (chosen === undefined && target?.collection === 'paths' && store.tool.value === 'select' && store.pathSelectionMode.value !== 'path') {
      const picked = map.inspect({ op: 'pathTarget', id: target.id, point })
      if (picked && 'interval' in picked) { interval = picked; target = null }
      else if (picked && 'target' in picked) target = picked.target
    }
    const bounds = canvas.getBoundingClientRect()
    store.context.value = {
      point: map.unproject(point), screen: [bounds.left + point[0], bounds.top + point[1]],
      target, candidates, interval, keyboard: chosen !== undefined,
    }
  }

  function syncPan() {
    map.setInteraction({ pan: middle !== undefined || temporaryPan || !!selectionPan || drag?.line === 'pan' || !store.editing.value || store.tool.value === 'pan' })
  }

  function clearNudge() {
    if (!nudge) return
    if (nudge.staged) map.setEditorDragTarget()
    nudge = undefined
  }

  function canResumeOverlay() {
    return !externalNavigating && !temporaryPan && middle === undefined && panPointer === undefined && !selectionPan?.moved && !secondary?.moved && touches.size <= 1 && !zoomSettleTimer
  }

  function stopPanDrag() {
    if (panPointer === undefined) return
    panPointer = undefined
    store.setInteracting(false)
    if (canResumeOverlay()) overlay.setSuspended(false)
  }

  function stopSelectionPan() {
    if (!selectionPan) return
    const wasMoved = selectionPan.moved
    clearTimeout(hold)
    selectionPan = undefined
    map.element.classList.remove('is-select-panning')
    store.setInteracting(false)
    if (wasMoved && canResumeOverlay()) {
      overlay.setSuspended(false)
    }
    syncPan()
  }

  function holdContext(input: Pointer, cancel: () => void) {
    hold = setTimeout(() => {
      cancel()
      suppressLongPressClick = true
      showContext(input.point, true)
      overlay.invalidate()
    }, 550)
  }

  function releaseEdit() {
    const id = mouseEdit
    mouseEdit = undefined
    if (id !== undefined && surface.hasPointerCapture(id)) surface.releasePointerCapture(id)
  }

  function commitNudge() {
    if (!nudge) return
    const move = nudge
    nudge = undefined
    if (move.staged) map.setEditorDragTarget()
    overlay.invalidate()
    if (move.offset[0] !== 0 || move.offset[1] !== 0) void store.nudgeSelection(move.targets, move.offset)
  }

  function cancelGesture() {
    gestureToken++
    clearTimeout(hold)
    clearHoverTimer()
    releaseEdit()
    stopPanDrag()
    const wasDrawingPan = drag?.line === 'pan'
    if (drag?.staged || nudge?.staged) { try { map.setEditorDragTarget() } catch { /* map already destroyed */ } }
    drag = undefined
    nudge = undefined
    pendingPointer = undefined
    store.setInteracting(false)
    if (wasDrawingPan) syncPan()
    hoverPoint = undefined
    surface.style.removeProperty('cursor')
    surface.removeAttribute('title')
    overlay.invalidate()
  }

  function captureMouse(event: PointerEvent) {
    event.preventDefault()
    event.stopImmediatePropagation()
    mouseEdit = event.pointerId
    if (event.isTrusted) surface.setPointerCapture(event.pointerId)
    surface.focus({ preventScroll: true })
  }

  function closestHandle(input: Pointer) {
    if (store.view.value.zoom < store.canvasPreferences.value.precisionZoom) return
    let nearest: Handle | undefined
    let radius = input.touch ? 22 : 13
    for (const handle of handles) {
      const d = distance(input.point, handlePosition(handle).screen)
      if (d <= radius) { nearest = handle; radius = d }
    }
    return nearest
  }

  function down(event: PointerEvent) {
    invalidateCanvasRect()
    if (!store.inline.value?.note) clearTextPreview()
    pendingPointer = undefined
    if (nudge) commitNudge()
    if (event.button === 1) {
      if (drag || selectionPan || secondary || panPointer !== undefined) { event.stopImmediatePropagation(); return }
      middle = event.pointerId
      hoverPoint = undefined
      surface.style.cursor = 'grabbing'
      overlay.setSuspended(true)
      syncPan()
      return
    }
    if (event.button === 2 && store.editing.value) {
      if (drag || selectionPan || middle !== undefined || panPointer !== undefined) { event.stopImmediatePropagation(); return }
      secondary = { id: event.pointerId, start: local(event), moved: false }
      hoverPoint = undefined
      overlay.invalidate()
      return
    }
    if (event.pointerType === 'touch') touches.add(event.pointerId)
    if (touches.size > 1) {
      if (selectionPan) selectionPan.keepSelection = true
      overlay.setSuspended(true)
      cancelGesture()
      return
    }
    if (event.button !== 0 || !store.editing.value || temporaryPan || middle !== undefined || secondary || drag || selectionPan || panPointer !== undefined || store.busy.value) return
    if (store.tool.value === 'pan') {
      panPointer = event.pointerId
      surface.focus({ preventScroll: true })
      overlay.setSuspended(true)
      store.setInteracting(true)
      return
    }
    refreshSelection()
    const input = pointer(event)
    const mode = store.tool.value
    const overview = store.view.value.zoom < store.canvasPreferences.value.precisionZoom
    if (overview && overviewBlockedTools.has(mode)) {
      const pct = Math.round(store.canvasPreferences.value.precisionZoom * 100)
      toast.info(t('当前为概览比例，请放大到 {0}% 以上再编辑；双击选择工具画布可放大', pct))
      return
    }
    const mediaHandle = mode === 'select' && !event.ctrlKey && !event.metaKey ? closestMediaHandle(input) : undefined
    if (selectedMedia && mediaHandle !== undefined) {
      captureMouse(event)
      store.setInteracting(true)
      store.floating.value = undefined
      drag = { start: input.point, startWorld: map.unproject(input.point), pointer: event.pointerId, target: selectedMedia.target, moved: false, multi: false,
        media: { ...selectedMedia, handle: mediaHandle, revision: store.info.value?.revision,
          proportional: store.imageAspectLocked.value, image: map.editorMediaImage(selectedMedia.target.id) },
      }
      hoverPoint = input
      surface.style.cursor = mediaHandle === 4 ? 'grabbing' : mediaHandle % 2 === 0 ? 'nwse-resize' : 'nesw-resize'
      overlay.invalidate()
      return
    }
    const last = vertices.at(-1)
    if (mode === 'line' && (input.touch || (last && distance(input.point, map.project(last.point)) <= 10))) {
      if (input.touch) touchDrawing = true
      const line = !input.touch ? 'extend' : !last || vertices.length < 2 ? 'tap' : distance(input.point, map.project(last.point)) <= 24 ? 'extend' : 'pan'
      drag = { start: input.point, pointer: event.pointerId, target: null, multi: false, moved: false, line }
      hoverPoint = input
      if (!input.touch) captureMouse(event)
      if (line === 'pan') syncPan()
      if (input.touch && vertices.length) holdContext(input, cancelGesture)
      overlay.invalidate()
      return
    }
    const handle = mode === 'select' ? closestHandle(input) : undefined
    const clickOnly = (event.ctrlKey || event.metaKey || mode === 'select' && store.multiSelect.value)
      && (mode === 'select' || mode === 'box')
    if (handle && !input.alt && !clickOnly) {
      captureMouse(event)
      store.setInteracting(true)
      store.floating.value = undefined
      map.prioritizeEditorInput()
      drag = { start: input.point, pointer: event.pointerId, target: null, handle, moved: false, multi: false,
        extensionGeometry: map.inspect({ op: 'extensionGeometry', id: handle.path, head: handle.head }) ?? undefined }
      hoverPoint = input
      surface.style.cursor = 'grabbing'
      overlay.invalidate()
      return
    }
    const target = mode === 'connect' ? null : hit(input.point, input.touch)
    const worldAtCursor = map.unproject(input.point)
    const inRegion = !!store.region.value && store.selection.value.length > 1 &&
      worldAtCursor[0] >= store.region.value[0] && worldAtCursor[0] <= store.region.value[2] &&
      worldAtCursor[1] >= store.region.value[1] && worldAtCursor[1] <= store.region.value[3]
    let multi = (mode === 'select' || mode === 'box') && store.selection.value.length > 1 && ((!!target && store.selectionKeys.value.has(objectKey(target))) || (inRegion && !input.additive))
    const canAdjust = mode === 'select' && adjustBounds && store.primary.value && !overview
    const resize = !!canAdjust && [[adjustBounds![0], adjustBounds![1]], [adjustBounds![2], adjustBounds![1]], [adjustBounds![2], adjustBounds![3]], [adjustBounds![0], adjustBounds![3]]]
      .some(point => distance(input.point, map.project(point as unknown as Point)) <= (input.touch ? 22 : 9))
    const object = target && map.inspect({ op: 'pointerObject', target })
    const locked = !!target && object?.locked !== false
    const filledPath = target?.collection === 'paths' && object?.filled === true
    const labelFixed = mode === 'select' && !multi && !clickOnly && !handle && !resize && !locked && object?.station === true && target?.collection === 'nodes'
      && Boolean(stationCapability(map, target.id)?.labelLocked)
    const labelBounds = mode === 'select' && !multi && !clickOnly && !handle && !resize && !locked && !labelFixed && object?.station === true && target?.collection === 'nodes'
      ? map.inspect({ op: 'stationLabelHit', id: target.id, point: input.point }) ?? undefined : undefined
    const canDragInOverview = labelBounds || (filledPath && sameObject(target, store.primary.value))
    const panAtOverview = overview && !canDragInOverview
    if (mode === 'select' && (panAtOverview || !multi) &&
      (input.alt || (!handle && !resize && (panAtOverview || !target || (locked && object?.basemap === true))))) {
      store.floating.value = undefined
      surface.focus({ preventScroll: true })
      selectionPan = { pointer: event.pointerId, start: input.point, touch: input.touch, moved: false,
        target, keepSelection: !!input.alt || (!!input.additive && !target), additive: input.additive }
      store.setInteracting(true)
      map.element.classList.add('is-select-panning')
      hoverPoint = undefined
      syncPan()
      if (input.touch) holdContext(input, stopSelectionPan)
      overlay.invalidate()
      return
    }
    if (mode === 'select' && target && !handle && !resize && !labelBounds && !input.additive && !multi) {
      const members = store.selectionMembers(target)
      if (members.length > 1) { store.select(members); multi = true }
    }
    captureMouse(event)
    store.setInteracting(true)
    const startWorld = mode === 'shape' ? snap(input).point : worldAtCursor
    const dragMulti = !clickOnly && multi && store.hasEditableSelection.value
    const groupAnchor = dragMulti && !locked ? positioned(object?.position) : undefined
    const original = (dragMulti || (target && !locked && !clickOnly && object?.basemap !== true))
      ? dragMulti || filledPath || (target?.collection === 'paths' && store.adjustPath.value === target.id)
        ? groupAnchor ?? startWorld
        : positioned(object?.position)
      : undefined
    const dragTarget = resize ? store.primary.value! : target ?? (multi ? store.selection.value[0] ?? null : null)
    const previewTargets = (!dragMulti && !clickOnly && dragTarget && !store.isLocked(dragTarget) &&
      (dragTarget.collection === 'paths' || dragTarget.collection === 'annotations')) ? [dragTarget] : []
    drag = { start: input.point, startWorld, pointer: event.pointerId, target: dragTarget, labelBounds,
      filledPath: resize ? adjustFilledPath : filledPath, previewTargets,
      resize: !clickOnly && resize, original, multi: dragMulti, clickOnly,
      additive: input.additive, moved: false, station: !!object && object.station === true }
    hoverPoint = input
    if (input.touch) holdContext(input, cancelGesture)
  }

  function move(event: PointerEvent) {
    // Pressing a second mouse button during pointer capture is a pointer move.
    if (event.pointerType === 'mouse' && event.button === 2 && (event.buttons & 3) === 3) turnExtension(pointer(event))
    if (secondary?.id === event.pointerId && !secondary.moved) {
      const rightThreshold = map.getProjection() === '2.5d' ? 4 : 10
      if (distance(secondary.start, local(event)) >= rightThreshold) {
        secondary.moved = true
        surface.style.cursor = 'grabbing'
        overlay.setSuspended(true)
      }
    }
    if (event.pointerId === mouseEdit) event.stopImmediatePropagation()
    if (selectionPan) {
      if (!selectionPan.moved && event.pointerId === selectionPan.pointer && distance(selectionPan.start, local(event)) > (selectionPan.touch ? 7 : 4)) {
        selectionPan.moved = true
        clearTimeout(hold)
        overlay.setSuspended(true)
      }
      return
    }
    if ((!store.editing.value && !store.developer.value) || temporaryPan || middle !== undefined || secondary || touches.size > 1) return
    if (store.tool.value === 'pan' && !store.developer.value) return
    if (drag && (drag.pointer !== event.pointerId || drag.committing)) return
    if (drag && !drag.moved) {
      const input = pointer(event)
      hoverPoint = input
      if (distance(drag.start, input.point) <= (input.touch ? 7 : 4)) { overlay.invalidate(); return }
      if (store.tool.value === 'select' && !drag.multi && drag.original && drag.target && !drag.handle && !drag.resize && !drag.labelBounds && !drag.filledPath) {
        store.select([drag.target])
      }
      drag.moved = true
      if (drag.multi && !drag.movable) {
        const unlockedSelection = store.selection.value.filter(item => !store.isLocked(item))
        drag.movable = unlockedSelection
        drag.groupNodes = unlockedSelection.filter(item => item.collection === 'nodes').map(item => item.id)
        drag.groupPaths = unlockedSelection.filter(item => item.collection === 'paths').map(item => item.id)
        drag.previewTargets = unlockedSelection
          .filter(item => item.collection === 'paths' || item.collection === 'annotations').slice(0, 24)
        if (drag.original === drag.startWorld) {
          for (const item of unlockedSelection) {
            if (item.collection !== 'nodes' && item.collection !== 'annotations') continue
            const anchor = positioned(map.get(item)?.position)
            if (anchor) { drag.original = anchor; break }
          }
        }
      }
      store.floating.value = undefined
      const target = drag.target
      if (store.tool.value === 'select' || drag.multi) {
        if (drag.multi && drag.original && drag.previewTargets?.length) {
          clearTextPreview()
          map.setEditorDragObjects(drag.previewTargets)
          drag.staged = true
        } else if (!drag.multi && !drag.handle && target && (drag.media || drag.original || drag.resize) &&
          (target.collection === 'paths' || target.collection === 'nodes' || target.collection === 'annotations')) {
          clearTextPreview()
          map.setEditorDragTarget({ collection: target.collection, id: target.id }, !!drag.labelBounds,
            target.collection === 'nodes')
          drag.staged = true
        }
      }
      if (drag.resize) {
        const corner = closestAdjustCorner({ point: drag.start, touch: false, force: false })
        surface.style.cursor = corner !== undefined && corner % 2 === 1 ? 'nesw-resize' : 'nwse-resize'
      } else if (drag.original) {
        surface.style.cursor = 'move'
      }
      clearTimeout(hold)
    } else pendingPointer = event
    overlay.updatePointer()
  }

  async function up(event: PointerEvent) {
    if (drag?.pointer === event.pointerId) clearTimeout(hold)
    if (event.button === 2 && secondary?.id === event.pointerId) {
      const point = local(event)
      const rightThreshold = map.getProjection() === '2.5d' ? 4 : 10
      const click = !secondary.moved && distance(secondary.start, point) < rightThreshold
      secondary = undefined
      surface.style.removeProperty('cursor')
      if (canResumeOverlay()) overlay.setSuspended(false)
      if (click && store.editing.value) {
        if (store.tool.value === 'line') {
          if (store.view.value.zoom < store.canvasPreferences.value.precisionZoom) {
            const pct = Math.round(store.canvasPreferences.value.precisionZoom * 100)
            toast.info(t('当前为概览比例，请放大到 {0}% 以上再编辑；双击选择工具画布可放大', pct))
          } else if (!store.busy.value) {
            addLineVertex(pointer(event), true)
          }
        } else showContext(point, false)
      }
      return
    }
    if (event.pointerId === mouseEdit && event.button === 0) {
      event.stopImmediatePropagation()
      releaseEdit()
    }
    if (event.button === 0 && panPointer === event.pointerId) {
      stopPanDrag()
    }
    if (event.button !== 0 || !drag || drag.pointer !== event.pointerId || drag.committing) return
    const gesture = drag
    const input = pointer(event)
    pendingPointer = undefined
    hoverPoint = input
    gesture.committing = true
    if (distance(gesture.start, input.point) > (input.touch ? 7 : 4)) gesture.moved = true
    try {
      const [x, y] = input.point
      const mode = store.tool.value
      if ((gesture.line || gesture.handle || gesture.media || placementTools.has(mode)) &&
        (x < 0 || y < 0 || x > surface.clientWidth || y > surface.clientHeight)) return
      if (store.editing.value && !store.busy.value && mode !== 'pan') {
        if (gesture.line) {
          if (gesture.line === 'tap' || (gesture.line === 'extend' && gesture.moved)) {
            addLineVertex(input)
          } else if (gesture.line === 'pan' && !gesture.moved) {
            const candidate = lineVertex(input)
            if (candidate.closes || candidate.vertex.id !== undefined || candidate.vertex.insertion !== undefined) addLineVertex(input)
          }
        } else if (!gesture.moved && gesture.handle) {
          const handle = gesture.handle
          const targetPoint = handlePosition(handle).world
          const direction = vertexDirection(handle.root, targetPoint)
          const baseGeom = gesture.extensionGeometry ?? { kind: 'auto' as const }
          const matched = handle.edgeOffset
            ? resolveExtensionGeometry(handle, baseGeom, targetPoint, [handle.direction, direction]).geometry
            : undefined
          const result = matched && (matched.offsetStart || matched.offsetEnd)
            ? await commitOffsetExtension(handle, targetPoint, input.force || !handle.freeEnd, direction, matched)
            : await store.editTool({
                op: 'extendPath', id: handle.path, head: handle.head, point: targetPoint,
                ordinary: input.force || !handle.freeEnd, direction,
              })
          if (result) {
            const extendedNode = result.find(ref => ref.collection === 'nodes')
              ?? (() => {
                const path = map.get({ collection: 'paths', id: handle.path })
                const nodeId = handle.head ? path?.nodeIds?.[0] : path?.nodeIds?.at(-1)
                return nodeId !== undefined ? { collection: 'nodes' as const, id: nodeId } : undefined
              })()
            store.select([extendedNode ?? { collection: 'paths', id: handle.path }])
          }
        } else if (gesture.moved && ((placementTools.has(mode) && mode !== 'shape') || mode === 'connect' || mode === 'brush')) {
          await place({ ...input, additive: input.additive || gesture.additive })
        } else if (gesture.moved && !gesture.clickOnly) await endDrag(gesture, input)
        else if (!gesture.moved && !gesture.handle && !gesture.media) await place({ ...input, additive: input.additive || gesture.additive })
      }
    } catch (error) { store.setError(error) }
    finally {
      store.setInteracting(false)
      if (drag === gesture) {
        if (gesture.staged) map.setEditorDragTarget()
        drag = undefined
      }
      if (gesture.line === 'pan') queueMicrotask(syncPan)
      if (input.touch || gesture.handle || gesture.media) hoverPoint = undefined
      if (gesture.handle || gesture.media || gesture.moved) surface.style.removeProperty('cursor')
      overlay.invalidate()
    }
  }

  store.finishDrawing.value = () => { void finishLine() }
  store.undoDrawingPoint.value = () => {
    vertices.pop()
    if (!vertices.length) draftLayer = undefined
    refreshDraftPath()
    recentVertex = undefined
    store.drawingCount.value = vertices.length
    overlay.invalidate()
  }
  store.cancelDrawing.value = resetDraft
  surface.addEventListener('pointerdown', down, { signal, capture: true })
  surface.addEventListener('pointermove', move, { signal, capture: true })
  surface.addEventListener('pointerenter', event => { invalidateCanvasRect(); if (event.pointerType !== 'touch') move(event) }, { signal })
  surface.addEventListener('pointerup', up, { signal, capture: true })
  surface.addEventListener('pointerup', event => {
    if (event.button === 1 && event.pointerId === middle) {
      middle = undefined
      surface.style.removeProperty('cursor')
      if (canResumeOverlay()) overlay.setSuspended(false)
      syncPan()
    }
    // RailMap registers its release handler before this one and applies the last pan delta first.
    if (selectionPan && event.button === 0
      && (selectionPan.touch ? event.pointerType === 'touch' && !touches.size : selectionPan.pointer === event.pointerId)) {
      const gesture = selectionPan
      const input = pointer(event)
      stopSelectionPan()
      store.setInteracting(false)
      if (canResumeOverlay()) overlay.setSuspended(false)
      if (!gesture.keepSelection && !gesture.moved && distance(gesture.start, input.point) <= (gesture.touch ? 7 : 4)) {
        selectPoint(gesture.target, { ...input, additive: input.additive || gesture.additive })
      }
    }
  }, { signal })
  function cancelPointer(event: PointerEvent) {
    touches.delete(event.pointerId)
    if (panPointer === event.pointerId) stopPanDrag()
    if (selectionPan?.pointer === event.pointerId || selectionPan?.touch && !touches.size) stopSelectionPan()
    if (event.pointerId === middle) {
      middle = undefined
      surface.style.removeProperty('cursor')
      if (canResumeOverlay()) overlay.setSuspended(false)
      syncPan()
    }
    if (secondary?.id === event.pointerId) {
      secondary = undefined
      surface.style.removeProperty('cursor')
      if (canResumeOverlay()) overlay.setSuspended(false)
    }
    if (touches.size <= 1 && canResumeOverlay()) overlay.setSuspended(false)
    if (drag?.pointer === event.pointerId || mouseEdit === event.pointerId) cancelGesture()
  }
  surface.addEventListener('pointercancel', cancelPointer, { signal })
  surface.addEventListener('lostpointercapture', event => {
    if (event.pointerType === 'touch' && !touches.has(event.pointerId)) return
    if (event.pointerType !== 'touch' && mouseEdit === undefined && middle === undefined && !selectionPan && panPointer === undefined && !secondary && !drag) return
    if (drag?.handle && mouseEdit === event.pointerId && (event.buttons & 1)) {
      // A right-click can release capture even while the extension button is held.
      try {
        surface.setPointerCapture(event.pointerId)
        if (surface.hasPointerCapture(event.pointerId)) return
      } catch { /* fall through to cancelPointer */ }
    }
    cancelPointer(event)
  }, { signal })
  surface.addEventListener('pointerleave', () => {
    if (!drag) {
      clearHoverTimer()
      pendingPointer = undefined
      hoverPoint = undefined
      hoverCache = undefined
      surface.style.removeProperty('cursor')
      surface.removeAttribute('title')
      overlay.invalidate()
    }
  }, { signal })
  document.addEventListener('contextmenu', event => {
    // The menu is teleported outside the map's shadow root.
    if (!event.isTrusted || (!event.composedPath().includes(host) &&
      !(event.target instanceof Element && event.target.closest('body > .vl-ctx-menu')))) return
    event.preventDefault()
    event.stopPropagation()
  }, { signal, capture: true })
  // The touch that opened the menu can generate a compatibility mouse click on release.
  window.addEventListener('pointerdown', () => { suppressLongPressClick = false }, { signal, capture: true })
  function releaseTouch(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      touches.delete(event.pointerId)
      if (touches.size <= 1 && canResumeOverlay()) overlay.setSuspended(false)
    }
  }
  function releaseOutside(event: PointerEvent) {
    if (event.composedPath().includes(surface)) return
    if (panPointer === event.pointerId) stopPanDrag()
    if (secondary?.id === event.pointerId) {
      secondary = undefined
      surface.style.removeProperty('cursor')
      if (canResumeOverlay()) overlay.setSuspended(false)
    }
    if (middle === event.pointerId) {
      middle = undefined
      surface.style.removeProperty('cursor')
      if (canResumeOverlay()) overlay.setSuspended(false)
      syncPan()
    }
    if (selectionPan?.pointer === event.pointerId || (selectionPan?.touch && !touches.size)) stopSelectionPan()
    if (drag?.pointer === event.pointerId && !drag.committing) cancelGesture()
  }
  window.addEventListener('pointerup', releaseTouch, { signal, capture: true })
  window.addEventListener('pointercancel', releaseTouch, { signal, capture: true })
  window.addEventListener('pointerup', releaseOutside, { signal })
  window.addEventListener('pointercancel', releaseOutside, { signal })
  surface.addEventListener('touchmove', event => {
    // Cancel the browser gesture once the editor owns the drag so the next tap can activate a control.
    if ((drag?.moved || selectionPan?.moved) && event.touches.length === 1 && store.tool.value !== 'pan' && event.cancelable) event.preventDefault()
  }, { signal, passive: false })
  surface.addEventListener('touchend', event => {
    if (suppressLongPressClick && event.cancelable) event.preventDefault()
  }, { signal, passive: false })
  function suppressReleaseClick(event: MouseEvent) {
    if (!suppressLongPressClick || (event.type === 'click' && event.detail === 0)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.type === 'click') suppressLongPressClick = false
  }
  window.addEventListener('mousedown', suppressReleaseClick, { signal, capture: true })
  window.addEventListener('click', suppressReleaseClick, { signal, capture: true })
  function updateSnapModifier(event: KeyboardEvent) {
    if (event.repeat || (event.key !== 'Shift' && event.key !== 'Alt')) return
    const input = pendingPointer ? pointer(pendingPointer) : hoverPoint
    if (!input || (!drag?.moved && store.tool.value !== 'line' && !placementTools.has(store.tool.value))) return
    pendingPointer = undefined
    hoverPoint = { ...input, force: event.shiftKey, alt: event.altKey }
    overlay.invalidate()
  }
  window.addEventListener('keydown', updateSnapModifier, { signal })
  window.addEventListener('keyup', updateSnapModifier, { signal })
  surface.addEventListener('keydown', event => {
    if (event.isComposing || event.defaultPrevented) return
    if (['r', 'tab'].includes(event.key.toLowerCase()) &&
        !event.ctrlKey && !event.metaKey && !event.altKey && turnExtension()) {
      event.preventDefault()
      return
    }
    if (event.key.toLowerCase() !== 'f' || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    event.stopImmediatePropagation()
    store.fitMap()
  }, { signal, capture: true })
  surface.addEventListener('keydown', event => {
    if (store.editing.value && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
      const target = store.primary.value
      const point = target?.collection === 'paths' ? map.pointOnPath(target.id, 0.5) : target && positioned(map.get(target)?.position)
      showContext(point ? map.project(point) : [canvas.clientWidth / 2, canvas.clientHeight / 2], false, target ?? null, store.pickedInterval.value)
      event.preventDefault()
    }
  }, { signal })
  surface.addEventListener('dblclick', event => {
    if (!store.editing.value || store.busy.value || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const tool = store.tool.value
    if (tool !== 'line' && tool !== 'select') return
    event.preventDefault()
    if (tool === 'line') {
      void finishLine()
      return
    }
    const point = local(event)
    const { zoom } = map.getView()
    if (zoom < store.canvasPreferences.value.precisionZoom) { map.setZoom(Math.max(0.5, zoom * 2), point); return }
    const target = hit(point, false)
    if (target?.collection === 'nodes' || target?.collection === 'annotations') {
      store.editInline(target)
      return
    }
    const insertion = manualInsertion(map.unproject(point), false, target?.collection === 'paths' ? target.id : undefined)
    if (insertion) void store.placeNode(insertion.point, false, insertion).then(result => { if (result) created(result) })
  }, { signal })
  window.addEventListener('keydown', event => {
    if (event.composedPath().some(target => target instanceof HTMLElement &&
      target.matches('button, a[href], summary, input, textarea, select, [contenteditable], [role=dialog], [role=menuitem], [role=option]'))) return
    if (!store.editing.value || store.loading.value || event.defaultPrevented || event.isComposing || hasModalDialog()) return
    if (event.repeat && (event.key === 'Escape' || event.key === 'Enter')) return
    const tool = store.tool.value
    const direction = nudgeDirections[event.key]
    if (direction && !event.ctrlKey && !event.metaKey && !event.altKey && !drag && !selectionPan && !temporaryPan &&
        !store.busy.value && !store.context.value && !store.inline.value && (tool === 'select' || tool === 'box')) {
      if (!nudge) {
        const targets = store.selection.value.filter(target => ['nodes', 'paths', 'annotations'].includes(target.collection) && !store.isLocked(target))
        if (targets.length) {
          const stagedTargets = targets.filter(target => target.collection === 'paths' || target.collection === 'annotations').slice(0, 24)
          if (stagedTargets.length) map.setEditorDragObjects(stagedTargets)
          nudge = { keys: new Set(), targets, offset: [0, 0], staged: stagedTargets.length > 0, stagedTargets }
        }
      }
      if (nudge) {
        const step = event.shiftKey ? 10 : 1
        nudge.offset = translate(nudge.offset, [direction[0] * step, direction[1] * step])
        nudge.keys.add(event.key)
        event.preventDefault()
        overlay.invalidate()
        return
      }
    }
    if (event.code === 'Space' && !event.altKey && !temporaryPan && !event.ctrlKey && !event.metaKey) {
      temporaryPan = true
      stopSelectionPan()
      cancelGesture()
      surface.style.cursor = 'grab'
      overlay.setSuspended(true)
      syncPan()
      event.preventDefault()
    }
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (tool === 'line') { event.preventDefault(); void finishLine() }
      else if ((tool === 'select' || tool === 'box') && store.primary.value && store.editInline(store.primary.value)) event.preventDefault()
    }
    if (event.key === 'Escape') {
      if (store.workbenchPreview.value && !drag && !selectionPan && !nudge) {
        store.workbenchPreview.value = undefined
        return
      }
      if (drag || selectionPan || nudge) {
        stopSelectionPan()
        cancelGesture()
        return
      }
      const cancelOnly = store.adjustPath.value !== undefined || tool !== 'select'
      resetDraft()
      store.setTool('select')
      store.adjustPath.value = undefined
      if (!cancelOnly) {
        store.multiSelect.value = false
        store.select([])
      }
      store.floating.value = undefined
    }
  }, { signal })
  function endPan() {
    if (!temporaryPan) return
    temporaryPan = false
    surface.style.removeProperty('cursor')
    if (canResumeOverlay()) overlay.setSuspended(false)
    syncPan()
  }
  window.addEventListener('keyup', event => {
    if (event.code === 'Space') endPan()
    if (!nudge?.keys.delete(event.key) || nudge.keys.size) return
    commitNudge()
  }, { signal })
  window.addEventListener('blur', () => {
    commitNudge()
    touches.clear()
    middle = undefined
    secondary = undefined
    stopSelectionPan()
    endPan()
    syncPan()
    cancelGesture()
    if (canResumeOverlay()) overlay.setSuspended(false)
  }, { signal })

  const stops = [
    store.onNavigating(active => {
      externalNavigating = active
      if (active && !drag && store.tool.value !== 'line') overlay.setSuspended(true)
      else if (canResumeOverlay()) overlay.setSuspended(false)
    }),
    map.on('viewchange', next => {
      handlePositions.clear()
      projectedMediaHandles = undefined
      hoverCache = undefined
      connectionAnchor = undefined
      connectionCache = undefined
      const zoomChanged = Math.abs(next.zoom - lastViewZoom) > 1e-6
      lastViewZoom = next.zoom
      if (zoomChanged) brushGeometry = undefined
      if (zoomChanged && !drag && store.tool.value !== 'line' && !externalNavigating) {
        overlay.setSuspended(true)
        clearTimeout(zoomSettleTimer)
        zoomSettleTimer = setTimeout(() => {
          zoomSettleTimer = undefined
          if (canResumeOverlay()) {
            overlay.setSuspended(false)
          }
        }, 90)
        return
      }
      if (!temporaryPan && middle === undefined && panPointer === undefined && !selectionPan?.moved && !secondary?.moved && touches.size <= 1 && !externalNavigating) {
        overlay.invalidate()
      }
    }),
    map.on('render', () => {
      if (!store.developer.value || !store.canvasPreferences.value.debugDamage) return
      clearTimeout(damageTimer)
      damageTimer = window.setTimeout(() => { damageTimer = 0; overlay.invalidate() }, 700)
      overlay.invalidate()
    }),
    map.on('load', () => { clearTextPreview(); outlines.clear(); connectionAnchor = undefined; connectionCache = undefined; brushSource = undefined; store.brushSource.value = undefined; brushGeometry = undefined; invalidateSelection() }),
    map.on('change', () => {
      clearNudge()
      connectionAnchor = undefined
      connectionCache = undefined
      if (brushSource && !map.get(brushSource)) {
        brushSource = undefined
        store.brushSource.value = undefined
      }
      brushGeometry = undefined
      outlines.clear()
      invalidateSelection()
      if (typeof store.placementIcon.value === 'number') preparePlacementPreview()
    }),
    map.on('stylechange', () => { outlines.clear(); brushGeometry = undefined; invalidateSelection() }),
    watch([store.selection, store.stationHighlight, store.pickedInterval, store.adjustPath, store.isolatedLayer, store.isolatedPath], invalidateSelection),
    watch(store.context, overlay.invalidate),
    watch(store.placementIcon, preparePlacementPreview),
    watch(store.selection, () => { surface.removeAttribute('title'); if (nudge) { clearNudge(); overlay.invalidate() } }),
    watch([store.filled, store.lineKind], () => { if (vertices.length) { refreshDraftPath(); overlay.invalidate() } }),
    watch(() => store.tool.value === 'line' ? store.previewDrawingGeometry.value : undefined, overlay.invalidate),
    watch([store.region, store.shape, store.shapeOpacity, store.connectionType, store.color, store.drawingLineStyle, store.drawingStationStyle,
      store.snap, store.snapEnabled, store.lineControlPoint, store.workbenchPreview, store.canvasPreferences], overlay.invalidate),
    watch(store.stationParams.draft, (batch, previous) => {
      if (previous?.targets !== batch?.targets) {
        previewTargets = batch?.map === map ? selectPreviewStationTargets(batch.targets) : []
        if (batch?.map === map) map.setEditorStationTargets(previewTargets.map(t => t.id), batch.cluster)
        else if (previous?.map === map) map.setEditorStationTargets([], false)
      }
      overlay.invalidate()
    }, { immediate: true }),
    // A note owns its text locally until commit. Only its target affects the canvas.
    watch(() => store.inline.value?.note ? store.inline.value.target : undefined, invalidateSelection),
    watch([() => store.inline.value?.note ? store.inline.value.target : store.inline.value, () => store.propertyTextPreview.value],
      () => { textPreview(); overlay.invalidate() }, { flush: 'sync' }),
    watch(store.propertyLabelOffsetPreview, () => { labelOffsetPreview(); overlay.invalidate() }, { flush: 'sync' }),
    watch(store.editing, value => {
      if (!value) { clearTextPreview(); clearLabelOffsetPreview() }
      stopSelectionPan()
      cancelGesture()
      invalidateSelection()
    }, { immediate: true }),
    watch(() => store.editing.value || debugViewport() || (store.developer.value && store.canvasPreferences.value.debugDamage),
      overlay.setVisible, { immediate: true }),
    watch(store.loading, value => {
      if (!value) return
      clearTextPreview()
      pendingPointer = undefined
      hoverPoint = undefined
      stopSelectionPan()
      cancelGesture()
    }),
    watch([store.tool, store.generation], () => { stopSelectionPan(); cancelGesture(); resetDraft(); store.lineControlPoint.value = false }, { flush: 'sync' }),
    watch(store.brushSource, value => {
      if (!value && brushSource) { brushSource = undefined; brushGeometry = undefined; overlay.invalidate() }
    }),
  ]
  function destroy() {
    events.abort()
    rectObserver.disconnect()
    colorObserver.disconnect()
    clearTimeout(zoomSettleTimer)
    try { clearTextPreview() } catch { /* map already destroyed */ }
    try { clearLabelOffsetPreview() } catch { /* map already destroyed */ }
    releaseEdit()
    if (drag?.staged || nudge?.staged) { try { map.setEditorDragTarget() } catch { /* map already destroyed */ } }
    store.setInteracting(false)
    map.element.classList.remove('is-select-panning')
    clearTimeout(hold)
    clearTimeout(damageTimer)
    clearHoverTimer()
    stops.forEach(stop => stop())
    store.finishDrawing.value = undefined
    store.cancelDrawing.value = undefined
    store.undoDrawingPoint.value = undefined
    overlay.destroy()
  }
  return { destroy, extensionBounds }
}
