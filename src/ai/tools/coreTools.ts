import type { Bounds, Collection, Collections, RailMap } from '@railability/editor-sdk'
import type { AiToolDefinition } from '../types'

const r1 = (n: number) => Math.round(n * 10) / 10
const rPt = (p?: readonly [number, number]): [number, number] | undefined => (p ? [r1(p[0]), r1(p[1])] : undefined)
const rBounds = (b: Bounds | null): Bounds | null => (b ? [r1(b[0]), r1(b[1]), r1(b[2]), r1(b[3])] : null)

function collectAll<C extends Collection>(
  map: RailMap,
  collection: C,
  options: { text?: string; maxScan?: number } = {},
): { items: Collections[C][]; totalInCollection: number; scanned: number } {
  const maxScan = options.maxScan ?? 50_000
  const items: Collections[C][] = []
  let offset = 0
  let total = 0
  while (offset < maxScan) {
    const batchSize = Math.min(500, maxScan - offset)
    const page = map.list(collection, {
      offset,
      limit: batchSize,
      ...(options.text ? { text: options.text } : {}),
    })
    total = page.total
    items.push(...page.items)
    offset += page.items.length
    if (page.items.length === 0 || offset >= page.total) break
  }
  return { items, totalInCollection: total, scanned: items.length }
}

export const readMapTool: AiToolDefinition = {
  name: 'read_map',
  mutates: false,
  description:
    'Inspect the current map document (read-only). Supports actions: ' +
    '"summary" (overview of groups, lines, layers, styles, bounds, selection), ' +
    '"line" (ordered stations/nodes & coordinates of a specific pathId), ' +
    '"objects" (full-collection search/list in nodes/paths/groups/interchanges/annotations/mapLayers/pathStyles/stationStyles, with optional search, groupId, kind, bounds, offset, limit), ' +
    '"audit" (check disconnected nodes, empty paths, broken interchanges).',
  parameters: {
    type: 'object',
    required: ['action'],
    properties: {
      action: {
        type: 'string',
        enum: ['summary', 'line', 'objects', 'audit'],
        description: 'Query mode.',
      },
      pathId: {
        type: 'integer',
        description: 'For action="line": path ID to inspect.',
      },
      collection: {
        type: 'string',
        enum: ['nodes', 'paths', 'groups', 'interchanges', 'annotations', 'mapLayers', 'pathStyles', 'stationStyles'],
        description: 'For action="objects": collection to query.',
      },
      search: {
        type: 'string',
        description: 'For action="objects": optional case-insensitive name/secondaryName/text filter (searches the entire collection).',
      },
      groupId: {
        type: 'integer',
        description: 'For action="objects": optional group ID filter (e.g. filter paths/nodes belonging to a specific group).',
      },
      kind: {
        type: 'string',
        enum: ['rail', 'road', 'segment', 'terrain'],
        description: 'For action="objects" on paths: optional path kind filter.',
      },
      bounds: {
        type: 'array',
        items: { type: 'number' },
        minItems: 4,
        maxItems: 4,
        description: 'For action="objects": optional world bounds [minX, minY, maxX, maxY] filter.',
      },
      offset: {
        type: 'integer',
        description: 'For action="objects": pagination offset into matched items (default 0).',
      },
      limit: {
        type: 'integer',
        description: 'Max items to return (default 80, max 200).',
      },
    },
    additionalProperties: false,
  },
  async execute(args, { store }) {
    const map = store.map.value
    if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
    const action = String(args.action || 'summary')
    const limit = Math.max(1, Math.min(200, Number(args.limit) || 80))

    if (action === 'summary') {
      const info = map.getInfo()
      const allPaths = collectAll(map, 'paths', { maxScan: 10_000 }).items
      const groupPathCounts = new Map<number, number>()
      for (const p of allPaths) {
        if (typeof p.groupId === 'number') {
          groupPathCounts.set(p.groupId, (groupPathCounts.get(p.groupId) ?? 0) + 1)
        }
      }
      const nonTerrain = allPaths.filter((p) => p.kind !== 'terrain')
      const summaryPaths = (nonTerrain.length > 0 ? nonTerrain : allPaths).slice(0, limit).map((p) => ({
        id: p.id,
        name: p.name || '',
        color: p.color,
        kind: p.kind || 'rail',
        groupId: p.groupId,
        nodeCount: p.nodeIds.length,
        closed: p.nodeIds.length > 2 && p.nodeIds[0] === p.nodeIds[p.nodeIds.length - 1],
      }))
      const groups = map.list('groups', { offset: 0, limit: 100 }).items.map((g) => ({
        id: g.id,
        name: g.name,
        pathCount: groupPathCounts.get(g.id) ?? 0,
      }))
      const layers = map.list('mapLayers', { offset: 0, limit: 30 }).items.map((l) => ({ id: l.id, name: l.name }))
      const pathStyles = map.list('pathStyles', { offset: 0, limit: 40 }).items.map((s) => ({ id: s.id, name: s.name }))
      const stationStyles = map
        .list('stationStyles', { offset: 0, limit: 40 })
        .items.map((s) => ({ id: s.id, name: s.name }))
      const selection = store.selection.value.slice(0, 20).map((ref) => {
        const e = map.get(ref)
        return { collection: ref.collection, id: ref.id, name: e?.name, locked: store.isLocked(ref) || undefined }
      })
      return {
        ok: true,
        summary: `${info.counts.paths} lines, ${info.counts.nodes} nodes, ${groups.length} groups`,
        data: {
          revision: info.revision,
          counts: info.counts,
          mapBounds: rBounds(map.getBounds()),
          viewportBounds: rBounds(map.getViewportBounds()),
          activeLayerId: store.layer.value,
          selection,
          groups,
          paths: summaryPaths,
          layers,
          pathStyles,
          stationStyles,
        },
      }
    }

    if (action === 'line') {
      const pathId = Number(args.pathId)
      if (!Number.isSafeInteger(pathId) || pathId <= 0) {
        return { ok: false, error: 'Provide a valid integer `pathId`.', summary: 'Invalid pathId' }
      }
      const path = map.get({ collection: 'paths', id: pathId })
      if (!path) return { ok: false, error: `Path #${pathId} not found.`, summary: `Path #${pathId} not found` }
      const nodes = path.nodeIds.slice(0, limit).map((nid, index) => {
        const n = map.get({ collection: 'nodes', id: nid })
        const connected = map.connectedPaths(nid)
        return {
          index,
          id: nid,
          name: n?.name || '',
          secondaryName: n?.secondaryName,
          station: n?.station !== false,
          position: rPt(n?.position),
          labelOffset: rPt(n?.labelOffset),
          labelOrientation: n?.labelOrientation,
          transferPaths: connected.length > 1 ? connected.filter((id) => id !== pathId) : undefined,
        }
      })
      return {
        ok: true,
        summary: `Line #${pathId} (${path.name || 'unnamed'}): ${path.nodeIds.length} nodes`,
        data: {
          id: path.id,
          name: path.name || '',
          color: path.color,
          kind: path.kind || 'rail',
          groupId: path.groupId,
          width: path.width,
          styleId: path.styleId,
          geometry: path.geometry,
          closed: path.nodeIds.length > 2 && path.nodeIds[0] === path.nodeIds[path.nodeIds.length - 1],
          totalNodes: path.nodeIds.length,
          nodes,
        },
      }
    }

    if (action === 'objects') {
      const collection = (args.collection || 'nodes') as Collection
      const search = typeof args.search === 'string' ? args.search.trim() : ''
      const groupId = typeof args.groupId === 'number' && Number.isSafeInteger(args.groupId) ? args.groupId : undefined
      const kindFilter = typeof args.kind === 'string' && args.kind.trim() ? args.kind.trim() : undefined
      const offset = Math.max(0, Math.floor(Number(args.offset) || 0))
      const b: Bounds | undefined =
        Array.isArray(args.bounds) && args.bounds.length === 4
          ? [Number(args.bounds[0]), Number(args.bounds[1]), Number(args.bounds[2]), Number(args.bounds[3])]
          : undefined
      const infoCounts = map.getInfo().counts as Record<string, number>
      const totalInCollection = infoCounts[collection] ?? 0
      const hasExtraFilter = groupId !== undefined || kindFilter !== undefined || b !== undefined

      let matched: Record<string, unknown>[] = []
      let totalMatched = 0
      let scanned = 0
      if (!hasExtraFilter) {
        const page = map.list(collection, {
          offset,
          limit,
          ...(search ? { text: search } : {}),
        })
        matched = page.items as Record<string, unknown>[]
        totalMatched = page.total
        scanned = totalInCollection
      } else {
        const all = collectAll(map, collection, { text: search || undefined, maxScan: 50_000 })
        scanned = search ? totalInCollection : all.scanned
        const filtered = (all.items as Record<string, unknown>[]).filter((rec) => {
          if (groupId !== undefined && rec.groupId !== groupId) return false
          if (kindFilter !== undefined && (rec.kind || 'rail') !== kindFilter) return false
          if (b && Array.isArray(rec.position) && rec.position.length === 2) {
            const [x, y] = rec.position as [number, number]
            if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false
          }
          return true
        })
        totalMatched = filtered.length
        matched = filtered.slice(offset, offset + limit)
      }

      const items = matched.map((rec) => {
        const out: Record<string, unknown> = { id: rec.id }
        if (rec.name) out.name = rec.name
        if (rec.text) out.text = rec.text
        if (rec.color) out.color = rec.color
        if (rec.kind) out.kind = rec.kind
        if (typeof rec.groupId === 'number') out.groupId = rec.groupId
        if (Array.isArray(rec.position)) out.position = rPt(rec.position as [number, number])
        if (rec.station === false) out.station = false
        if (Array.isArray(rec.nodeIds)) out.nodeCount = rec.nodeIds.length
        return out
      })
      const truncated = offset + items.length < totalMatched
      return {
        ok: true,
        summary: `${items.length}/${totalMatched} ${collection}${truncated ? ' (more available)' : ''}`,
        data: {
          collection,
          totalInCollection,
          scanned,
          totalMatched,
          offset,
          returned: items.length,
          truncated,
          items,
        },
      }
    }

    if (action === 'audit') {
      const pathsRes = collectAll(map, 'paths', { maxScan: 5_000 })
      const nodesRes = collectAll(map, 'nodes', { maxScan: 50_000 })
      const interchangesRes = collectAll(map, 'interchanges', { maxScan: 10_000 })
      const paths = pathsRes.items
      const nodes = nodesRes.items
      const interchanges = interchangesRes.items
      const issues: string[] = []
      const emptyPaths = paths.filter((p) => p.nodeIds.length < 2).map((p) => p.id)
      if (emptyPaths.length) issues.push(`Paths with <2 nodes: ${emptyPaths.join(', ')}`)
      const orphanStations = nodes
        .filter((n) => n.station && map.connectedPaths(n.id).length === 0)
        .slice(0, 20)
        .map((n) => `${n.id}(${n.name || ''})`)
      if (orphanStations.length) issues.push(`Disconnected stations: ${orphanStations.join(', ')}`)
      const badInterchanges = interchanges
        .filter((ic) => ic.nodeIds.length < 2 || ic.nodeIds.some((nid) => !map.get({ collection: 'nodes', id: nid })))
        .map((ic) => ic.id)
      if (badInterchanges.length) issues.push(`Broken interchanges: ${badInterchanges.join(', ')}`)
      return {
        ok: true,
        summary: issues.length ? `${issues.length} audit findings` : 'Audit passed with no structural issues',
        data: {
          counts: map.getInfo().counts,
          audited: {
            paths: pathsRes.scanned,
            nodes: nodesRes.scanned,
            interchanges: interchangesRes.scanned,
          },
          issues,
        },
      }
    }

    return { ok: false, error: `Unknown action: ${action}`, summary: 'Unknown action' }
  },
}
