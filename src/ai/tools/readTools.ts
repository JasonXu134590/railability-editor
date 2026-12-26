import { layoutAudit } from './stationLayout'
import type { Bounds, Collection, ObjectRef } from '@railability/editor-sdk'
import { useEditorI18n } from '@/core/i18n'
import type { AiToolDefinition } from '../types'

const r1 = (n: number) => Math.round(n * 10) / 10
const rPt = (p?: readonly [number, number]): [number, number] | undefined => (p ? [r1(p[0]), r1(p[1])] : undefined)
const rBounds = (b: Bounds | null): Bounds | null => (b ? [r1(b[0]), r1(b[1]), r1(b[2]), r1(b[3])] : null)

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error ?? new Error('Failed to encode image.'))
    reader.readAsDataURL(blob)
  })
}

function asBounds(value: unknown): Bounds | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined
  const nums = value.map(Number)
  if (nums.some((n) => !Number.isFinite(n))) return undefined
  return [nums[0], nums[1], nums[2], nums[3]]
}

function pointInBounds(position: readonly [number, number] | undefined, bounds: Bounds): boolean {
  if (!position) return false
  const [x, y] = position
  return x >= bounds[0] && x <= bounds[2] && y >= bounds[1] && y <= bounds[3]
}

function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1]
}

function pathBounds(
  map: NonNullable<import('@/core/editorStore').EditorStore['map']['value']>,
  nodeIds: number[],
): Bounds | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let found = false
  for (const id of nodeIds) {
    const pos = map.get({ collection: 'nodes', id })?.position
    if (!pos) continue
    found = true
    if (pos[0] < minX) minX = pos[0]
    if (pos[1] < minY) minY = pos[1]
    if (pos[0] > maxX) maxX = pos[0]
    if (pos[1] > maxY) maxY = pos[1]
  }
  return found ? [minX, minY, maxX, maxY] : null
}

export const readTools: AiToolDefinition[] = [
  layoutAudit,
  {
    name: 'get_editor_context',
    description:
      'Get current editor context: selected objects (with details), current viewport bounds and center, overall map bounds, active layer, and document counts/revision.',
    mutates: false,
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    async execute(_args, { store }) {
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const info = map.getInfo()
      const view = map.getView()
      const viewportBounds = rBounds(map.getViewportBounds())!
      const mapBounds = rBounds(map.getBounds())
      const selectionDetails = store.selection.value.slice(0, 30).map((ref) => {
        const entity = map.get(ref)
        const item: Record<string, unknown> = { collection: ref.collection, id: ref.id }
        if (entity?.name) item.name = entity.name
        if (entity?.locked) item.locked = true
        if (entity && 'position' in entity && Array.isArray(entity.position) && entity.position.length === 2) {
          item.position = rPt([Number(entity.position[0]), Number(entity.position[1])])
        }
        if (entity && 'station' in entity && entity.station === false) item.station = false
        if (entity && 'kind' in entity && entity.kind) item.kind = entity.kind
        if (entity && 'color' in entity && entity.color) item.color = entity.color
        return item
      })
      return {
        ok: true,
        summary: `Revision ${info.revision}, ${selectionDetails.length} selected`,
        data: {
          revision: info.revision,
          counts: info.counts,
          view: { x: r1(view.x), y: r1(view.y), zoom: Math.round(view.zoom * 1000) / 1000 },
          viewportBounds,
          viewportCenter: [
            r1((viewportBounds[0] + viewportBounds[2]) / 2),
            r1((viewportBounds[1] + viewportBounds[3]) / 2),
          ],
          mapBounds,
          activeLayerId: store.layer.value,
          activeLayerName: store.activeLayerName.value,
          activeLineColor: store.color.value,
          selectionCount: store.selection.value.length,
          selection: selectionDetails,
        },
      }
    },
  },

  {
    name: 'get_map_summary',
    description:
      'Get a concise overview of the current map: all lines/paths (id, name, color, kind, nodeCount), map layers, available path styles and station styles, and map bounds.',
    mutates: false,
    parameters: {
      type: 'object',
      properties: {
        maxPaths: {
          type: 'number',
          description: 'Maximum number of paths to include (default 80, max 200).',
        },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const limit = Math.max(1, Math.min(200, Number(args.maxPaths) || 80))
      const info = map.getInfo()
      const pathsPage = map.list('paths', { offset: 0, limit })
      const layersPage = map.list('mapLayers', { offset: 0, limit: 100 })
      const pathStylesPage = map.list('pathStyles', { offset: 0, limit: 100 })
      const stationStylesPage = map.list('stationStyles', { offset: 0, limit: 100 })
      const interchangesPage = map.list('interchanges', { offset: 0, limit: 100 })

      const paths = pathsPage.items.map((path) => ({
        id: path.id,
        name: path.name || '',
        kind: path.kind || 'rail',
        color: path.color,
        nodeCount: path.nodeIds.length,
        geometryKind: path.geometry?.kind,
        mapLayerId: path.mapLayerId,
        locked: path.locked || false,
      }))

      return {
        ok: true,
        summary: `${pathsPage.total} lines, ${info.counts.nodes} nodes, ${layersPage.total} layers`,
        data: {
          revision: info.revision,
          counts: info.counts,
          mapBounds: map.getBounds(),
          pathsTotal: pathsPage.total,
          paths,
          layers: layersPage.items.map((l) => ({
            id: l.id,
            name: l.name,
            visible: l.visible !== false,
            locked: !!l.locked,
          })),
          pathStyles: pathStylesPage.items.map((s) => ({ id: s.id, name: s.name || '' })),
          stationStyles: stationStylesPage.items.map((s) => ({ id: s.id, name: s.name || '' })),
          interchanges: interchangesPage.items.map((ic) => ({
            id: ic.id,
            name: ic.name || '',
            connectionType: ic.connectionType,
            nodeIds: ic.nodeIds,
          })),
        },
      }
    },
  },

  {
    name: 'query_line',
    description:
      'Inspect a specific line/path by its ID, returning its properties and ordered page of stations/nodes (follow nextOffset) with coordinates and connected lines.',
    mutates: false,
    parameters: {
      type: 'object',
      required: ['pathId'],
      properties: {
        pathId: { type: 'number', description: 'ID of the path/line to inspect.' },
        offset: { type: 'integer', minimum: 0 },
        limit: { type: 'integer', minimum: 1, maximum: 200 },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const pathId = Number(args.pathId)
      if (!Number.isFinite(pathId)) return { ok: false, error: 'Invalid pathId.', summary: 'Invalid pathId' }
      const path = map.get({ collection: 'paths', id: pathId })
      if (!path) return { ok: false, error: `Path ${pathId} not found.`, summary: `Path ${pathId} not found` }

      const offset = Math.max(0, Math.floor(Number(args.offset) || 0))
      const limit = Math.min(200, Math.max(1, Math.floor(Number(args.limit) || 100)))
      const stationIds = new Set(path.nodeIds.filter((id) => map.get({ collection: 'nodes', id })?.station))
      const nodes = path.nodeIds.slice(offset, offset + limit).map((nodeId, i) => {
        const index = offset + i
        const node = map.get({ collection: 'nodes', id: nodeId })
        const entry: Record<string, unknown> = {
          i: index,
          id: nodeId,
          name: node?.name || '',
          pos: rPt(node?.position),
        }
        if (node?.labelOffset) entry.labelOffset = node.labelOffset
        if (node?.secondaryName) entry.secondaryName = node.secondaryName
        if (node?.station === false) entry.station = false
        if (node?.stationStyleId !== undefined) entry.stationStyleId = node.stationStyleId
        if (node?.locked) entry.locked = true
        const connected = map.connectedPaths(nodeId)
        if (connected.length > 1) entry.connectedPathIds = connected
        return entry
      })

      return {
        ok: true,
        summary: `Line "${path.name || path.id}" (${stationIds.size} stations, ${path.nodeIds.length} vertices)`,
        data: {
          id: path.id,
          stationCount: stationIds.size,
          vertexCount: path.nodeIds.length,
          offset,
          nextOffset: offset + nodes.length < path.nodeIds.length ? offset + nodes.length : undefined,
          name: path.name || '',
          kind: path.kind || 'rail',
          color: path.color,
          width: path.width ?? 1,
          styleId: path.styleId,
          defaultStationStyleId: path.defaultStationStyleId,
          geometry: path.geometry,
          mapLayerId: path.mapLayerId,
          locked: !!path.locked,
          nodes,
        },
      }
    },
  },

  {
    name: 'query_objects',
    description:
      'Search objects in a collection (`nodes`, `paths`, `annotations`, `interchanges`) by text keyword, stationsOnly flag, or spatial bounding box.',
    mutates: false,
    parameters: {
      type: 'object',
      required: ['collection'],
      properties: {
        collection: {
          type: 'string',
          enum: ['nodes', 'paths', 'annotations', 'interchanges'],
          description: 'Collection to query.',
        },
        text: { type: 'string', description: 'Optional case-insensitive name/text substring filter.' },
        stationsOnly: { type: 'boolean', description: 'For nodes collection: only return stations.' },
        bounds: {
          type: 'array',
          items: { type: 'number' },
          minItems: 4,
          maxItems: 4,
          description: 'Optional spatial filter [minX, minY, maxX, maxY] (applies to nodes, paths, and annotations).',
        },
        offset: {
          type: 'integer',
          minimum: 0,
          description: 'Skip this many matching objects after applying spatial filters.',
        },
        limit: { type: 'number', description: 'Max items to return (default 50, max 100).' },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const collection = String(args.collection) as Extract<
        Collection,
        'nodes' | 'paths' | 'annotations' | 'interchanges'
      >
      if (!['nodes', 'paths', 'annotations', 'interchanges'].includes(collection)) {
        return { ok: false, error: `Unsupported collection: ${collection}`, summary: 'Unsupported collection' }
      }
      const limit = Math.max(1, Math.min(100, Number(args.limit) || 50))
      const bounds = asBounds(args.bounds)
      const offset = Math.max(0, Math.floor(Number(args.offset) || 0))
      const filter = {
        text: typeof args.text === 'string' && args.text.trim() ? args.text.trim() : undefined,
        stationsOnly: collection === 'nodes' ? Boolean(args.stationsOnly) : undefined,
      }
      const spatial = bounds && (collection === 'nodes' || collection === 'annotations' || collection === 'paths')
      const items: unknown[] = []
      let total = 0
      for (let cursor = spatial ? 0 : offset; ;) {
        const page = map.list(collection, { ...filter, offset: cursor, limit: spatial ? 500 : limit })
        if (!spatial) {
          items.push(...page.items)
          total = page.total
          break
        }
        for (const item of page.items) {
          if (collection === 'paths') {
            const pBounds = pathBounds(map, (item as { nodeIds: number[] }).nodeIds)
            if (!pBounds || !boundsIntersect(pBounds, bounds)) continue
          } else if (!pointInBounds((item as { position?: [number, number] }).position, bounds)) {
            continue
          }
          if (total++ >= offset && items.length < limit) items.push(item)
        }
        cursor += page.items.length
        if (!page.items.length || cursor >= page.total) break
      }
      const sliced = items.slice(0, limit).map((item) => {
        if (collection === 'nodes') {
          const n = item as {
            id: number
            name?: string
            secondaryName?: string
            station?: boolean
            position?: [number, number]
            locked?: boolean
          }
          const out: Record<string, unknown> = { id: n.id, name: n.name || '', pos: rPt(n.position) }
          if (n.secondaryName) out.secondaryName = n.secondaryName
          if ('stationStyleId' in n) out.stationStyleId = n.stationStyleId
          if (n.station === false) out.station = false
          if (n.locked) out.locked = true
          const connected = map.connectedPaths(n.id)
          if (connected.length) out.connectedPathIds = connected
          return out
        }
        if (collection === 'paths') {
          const p = item as {
            id: number
            name?: string
            kind?: string
            color?: string
            nodeIds: number[]
            locked?: boolean
          }
          const out: Record<string, unknown> = {
            id: p.id,
            name: p.name || '',
            kind: p.kind || 'rail',
            color: p.color,
            nodeCount: p.nodeIds.length,
          }
          if (p.locked) out.locked = true
          return out
        }
        return item
      })

      return {
        ok: true,
        summary: `Found ${sliced.length} ${collection} (total ${total})`,
        data: {
          collection,
          total,
          offset,
          nextOffset: offset + sliced.length < total ? offset + sliced.length : undefined,
          returned: sliced.length,
          items: sliced,
        },
      }
    },
  },

  {
    name: 'audit_project',
    description:
      'Clustered namesakes may intentionally share a label. For visual checks use inspect_label_layout. Run the built-in Railability Core project audit to detect issues such as duplicate station names, orphan nodes, invalid geometry, or broken references.',
    mutates: false,
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    async execute(_args, { store, signal }) {
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const { locale } = useEditorI18n()
      const issues = await map.inspectInWorker({ op: 'audit', locale: locale.value }, signal)
      const limited = issues.slice(0, 80).map((item) => ({
        target: item.target as ObjectRef,
        name: item.name,
        reason: item.reason,
        ...(item.target.collection === 'nodes' && map.inspect({ op: 'stationCluster', id: item.target.id }).clustered
          ? { clustered: true }
          : {}),
      }))
      return {
        ok: true,
        summary: issues.length === 0 ? 'No audit issues found' : `Found ${issues.length} audit issues`,
        data: { total: issues.length, issues: limited },
      }
    },
  },

  {
    name: 'analyze_canvas_space',
    description:
      'Analyze canvas layout around a region, node, or path: returns nearby lines (with bounding boxes and dominant orientation), local median station spacing, station density, and recommended clear anchor coordinates outside existing map bounds.',
    mutates: false,
    parameters: {
      type: 'object',
      properties: {
        bounds: {
          type: 'array',
          items: { type: 'number' },
          minItems: 4,
          maxItems: 4,
          description: 'Optional world bounds [minX, minY, maxX, maxY] to analyze.',
        },
        nearNodeId: { type: 'number', description: 'Optional center node ID for neighborhood analysis.' },
        nearPathId: { type: 'number', description: 'Optional path ID whose padded bounding box will be analyzed.' },
        radius: {
          type: 'number',
          description: 'Padding/search radius in world units (default 600, range 100-4000).',
        },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const radius = Math.max(100, Math.min(4000, Number(args.radius) || 600))
      const mapBounds = rBounds(map.getBounds())
      const viewportBounds = rBounds(map.getViewportBounds())!

      let targetBounds: Bounds | undefined = asBounds(args.bounds)
      if (!targetBounds && Number.isFinite(Number(args.nearNodeId))) {
        const node = map.get({ collection: 'nodes', id: Number(args.nearNodeId) })
        if (!node?.position) {
          return { ok: false, error: `Node ${args.nearNodeId} not found.`, summary: 'Node not found' }
        }
        targetBounds = [
          node.position[0] - radius,
          node.position[1] - radius,
          node.position[0] + radius,
          node.position[1] + radius,
        ]
      }
      if (!targetBounds && Number.isFinite(Number(args.nearPathId))) {
        const path = map.get({ collection: 'paths', id: Number(args.nearPathId) })
        if (!path) {
          return { ok: false, error: `Path ${args.nearPathId} not found.`, summary: 'Path not found' }
        }
        const pb = pathBounds(map, path.nodeIds)
        if (pb) {
          targetBounds = [pb[0] - radius, pb[1] - radius, pb[2] + radius, pb[3] + radius]
        }
      }
      if (!targetBounds) {
        targetBounds = viewportBounds
      }
      const region = rBounds(targetBounds)!

      // Collect nearby stations and spacing samples
      let nearbyStationCount = 0
      for (let cursor = 0; ;) {
        const page = map.list('nodes', { offset: cursor, limit: 500, stationsOnly: true })
        for (const n of page.items) {
          if (n.visible !== false && pointInBounds(n.position, region)) nearbyStationCount++
        }
        cursor += page.items.length
        if (!page.items.length || cursor >= page.total) break
      }

      const spacings: number[] = []
      const nearbyPaths: Array<{
        id: number
        name: string
        color?: string
        bounds: Bounds
        orientation: 'horizontal' | 'vertical' | 'diagonal'
        stationCount: number
      }> = []

      for (let cursor = 0; ;) {
        const page = map.list('paths', { offset: cursor, limit: 200 })
        for (const path of page.items) {
          if (path.visible === false) continue
          const pb = pathBounds(map, path.nodeIds)
          if (!pb) continue
          const inRegion = boundsIntersect(pb, region)
          if (inRegion && nearbyPaths.length < 30) {
            const w = pb[2] - pb[0]
            const h = pb[3] - pb[1]
            const orientation = w > h * 1.6 ? 'horizontal' : h > w * 1.6 ? 'vertical' : 'diagonal'
            const stationNodes = path.nodeIds
              .map((id) => map.get({ collection: 'nodes', id }))
              .filter((n): n is NonNullable<typeof n> => Boolean(n?.station && n.position))
            for (let i = 1; i < stationNodes.length; i++) {
              const a = stationNodes[i - 1].position!
              const b = stationNodes[i].position!
              const d = Math.hypot(b[0] - a[0], b[1] - a[1])
              if (d >= 20 && d <= 2000) spacings.push(d)
            }
            nearbyPaths.push({
              id: path.id,
              name: path.name || '',
              color: path.color,
              bounds: rBounds(pb)!,
              orientation,
              stationCount: stationNodes.length,
            })
          }
        }
        cursor += page.items.length
        if (!page.items.length || cursor >= page.total) break
      }

      spacings.sort((a, b) => a - b)
      const recommendedSpacing = spacings.length > 0 ? Math.round(spacings[Math.floor(spacings.length / 2)]) : 160

      const pad = Math.max(400, recommendedSpacing * 3)
      const refBounds = mapBounds ?? viewportBounds
      const midX = r1((refBounds[0] + refBounds[2]) / 2)
      const midY = r1((refBounds[1] + refBounds[3]) / 2)
      const freeAnchors = {
        east: [r1(refBounds[2] + pad), midY],
        west: [r1(refBounds[0] - pad), midY],
        south: [midX, r1(refBounds[3] + pad)],
        north: [midX, r1(refBounds[1] - pad)],
      }

      const area = Math.max(1, (region[2] - region[0]) * (region[3] - region[1]))
      const densityPer100k = r1((nearbyStationCount / area) * 100_000)

      return {
        ok: true,
        summary: `${nearbyPaths.length} nearby lines, ${nearbyStationCount} stations, median spacing ${recommendedSpacing}`,
        data: {
          region,
          mapBounds,
          viewportBounds,
          nearbyStationCount,
          densityPer100k,
          recommendedSpacing,
          freeAnchors,
          nearbyPaths,
        },
      }
    },
  },

  {
    name: 'capture_viewport',
    description:
      'Capture a visual PNG image of the current map viewport (or specified world bounds) so a vision-capable model can inspect layout, spacing, and overlaps. Pass tighter `bounds` and `detail: "high"` to inspect dense areas.',
    mutates: false,
    parameters: {
      type: 'object',
      properties: {
        bounds: {
          type: 'array',
          items: { type: 'number' },
          minItems: 4,
          maxItems: 4,
          description: 'Optional world bounds [minX, minY, maxX, maxY]. Defaults to current viewport bounds.',
        },
        maxSide: {
          type: 'number',
          description: 'Max image dimension in pixels (default 960, range 320-1280).',
        },
        detail: {
          type: 'string',
          enum: ['low', 'auto', 'high'],
          description: 'Vision detail level (default "auto"; use "high" for dense label/track inspection).',
        },
      },
      additionalProperties: false,
    },
    async execute(args, { store, signal, supportsVision }) {
      if (!supportsVision) {
        return { ok: false, error: 'Vision is disabled in current AI provider settings.', summary: 'Vision disabled' }
      }
      const map = store.map.value
      if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
      const bounds = asBounds(args.bounds) ?? map.getViewportBounds()
      const maxSide = Math.max(320, Math.min(1280, Math.round(Number(args.maxSide) || 960)))
      const detail: 'low' | 'auto' | 'high' = args.detail === 'low' || args.detail === 'high' ? args.detail : 'auto'
      const span = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1])
      if (!Number.isFinite(span) || bounds[2] <= bounds[0] || bounds[3] <= bounds[1])
        throw Error('Invalid capture bounds')
      // Native thumbnails omit station labels. Export the real rendered scene by default so vision models see labels and styles.
      const thumbnail = () => map.renderEditorThumbnail(bounds, Math.min(maxSide, 1024), store.screenDark.value, signal)
      // Core accepts 0.25–4 pixels per world unit. Limit the source bitmap to 16 MP.
      const scale = Math.max(0.25, Math.min(4, maxSide / span))
      const width = Math.ceil(Math.max(1, bounds[2] - bounds[0]) * scale)
      const height = Math.ceil(Math.max(1, bounds[3] - bounds[1]) * scale)
      let detailed = detail !== 'low' && Math.max(width, height) <= 8192 && width * height <= 16_777_216
      const exportReview = async () => {
        const png = await map.exportImage(
          { format: 'png', scale, bounds, basemap: false, legend: false, darkPreview: store.screenDark.value },
          signal,
        )
        if (Math.max(width, height) <= maxSide) return blobToDataUrl(png)
        const bitmap = await createImageBitmap(png)
        try {
          const canvas = document.createElement('canvas')
          const ratio = maxSide / Math.max(bitmap.width, bitmap.height)
          canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
          canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
          const context = canvas.getContext('2d')
          if (!context) throw Error('Cannot resize map preview')
          context.imageSmoothingQuality = 'high'
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
          return canvas.toDataURL('image/png')
        } finally {
          bitmap.close()
        }
      }
      const fallback = async () => blobToDataUrl(await thumbnail())
      const dataUrl = detailed
        ? await exportReview().catch((err) => {
            if (signal?.aborted) throw err
            detailed = false
            return fallback()
          })
        : await fallback()
      const actualSide = detailed ? Math.min(maxSide, Math.max(width, height)) : Math.min(maxSide, 1024)
      return {
        ok: true,
        summary: `Captured viewport (${actualSide}px, ${detailed ? 'full scene' : 'geometry thumbnail'})`,
        imageDataUrl: dataUrl,
        imageDetail: detail,
        data: { bounds, maxSide: actualSide, detail, detailed, attached: true },
      }
    },
  },
]
