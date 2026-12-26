import type { MapNode, Point, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { localObstacles, network, crossesLabel } from './connector'

const r1 = (n: number) => Math.round(n * 10) / 10

function unitNormal(a: Point, b: Point): Point | null {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = Math.hypot(dx, dy)
  if (len < 0.01) return null
  // Left-hand normal in screen/world coordinates
  return [-dy / len, dx / len]
}

function offsetChain(points: Point[], signedOffset: number): Point[] {
  const out: Point[] = []
  for (let i = 0; i < points.length; i++) {
    const prev = i > 0 ? unitNormal(points[i - 1], points[i]) : null
    const next = i < points.length - 1 ? unitNormal(points[i], points[i + 1]) : null
    let nx = 0
    let ny = 0
    let scale = 1
    if (prev && next) {
      const bx = prev[0] + next[0]
      const by = prev[1] + next[1]
      const blen = Math.hypot(bx, by)
      if (blen > 0.05) {
        nx = bx / blen
        ny = by / blen
        const dot = nx * prev[0] + ny * prev[1]
        scale = dot > 0.35 ? Math.min(1.6, 1 / dot) : 1
      } else {
        nx = next[0]
        ny = next[1]
      }
    } else if (next) {
      nx = next[0]
      ny = next[1]
    } else if (prev) {
      nx = prev[0]
      ny = prev[1]
    }
    out.push([r1(points[i][0] + nx * signedOffset * scale), r1(points[i][1] + ny * signedOffset * scale)])
  }
  return out
}

function resolveIndex(nodes: MapNode[], indexArg: unknown, nameArg: unknown, fallback: number): number {
  if (Number.isInteger(Number(indexArg))) {
    const idx = Number(indexArg)
    if (idx < 0 || idx >= nodes.length) {
      throw new Error(`Vertex index ${idx} out of range (0..${nodes.length - 1}).`)
    }
    return idx
  }
  if (typeof nameArg === 'string' && nameArg.trim()) {
    const target = nameArg.trim()
    const idx = nodes.findIndex((n) => n.name?.trim() === target)
    if (idx < 0) throw new Error(`Station "${target}" not found on reference path.`)
    return idx
  }
  return fallback
}

export interface ParallelCorridorPlan {
  referencePathId: number
  side: 'left' | 'right'
  offset: number
  scores?: { left: number; right: number }
  spec: Record<string, unknown>
  pairedReferenceNodeIds: Array<{ refNodeId: number; name: string; slotIndex: number }>
}

export function planParallelCorridor(
  map: RailMap,
  store: EditorStore,
  args: Record<string, unknown>,
): ParallelCorridorPlan {
  const refPathId = Number(args.referencePathId)
  if (!Number.isFinite(refPathId)) throw new Error('referencePathId is required.')
  const refPath = map.get({ collection: 'paths', id: refPathId })
  if (!refPath) throw new Error(`Reference path ${refPathId} not found.`)
  const name = String(args.name ?? '').trim()
  if (!name) throw new Error('Line name is required.')

  const refNodes = refPath.nodeIds.map((id) => {
    const node = map.get({ collection: 'nodes', id })
    if (!node?.position) throw new Error(`Missing vertex ${id} on reference path ${refPathId}.`)
    return node
  })
  if (refNodes.length < 2) throw new Error('Reference path needs at least 2 vertices.')

  const startIdx = resolveIndex(refNodes, args.fromIndex, args.fromStation, 0)
  const endIdx = resolveIndex(refNodes, args.toIndex, args.toStation, refNodes.length - 1)
  if (startIdx === endIdx) throw new Error('Corridor start and end must be distinct vertices.')

  const sliceNodes =
    startIdx < endIdx ? refNodes.slice(startIdx, endIdx + 1) : refNodes.slice(endIdx, startIdx + 1).reverse()
  const basePoints = sliceNodes.map((n) => n.position as Point)

  const rawOffset = Number(args.offset)
  const offset = Number.isFinite(rawOffset) ? Math.max(24, Math.min(80, Math.abs(rawOffset))) : 36
  const requestedSide = args.side === 'left' || args.side === 'right' ? args.side : 'auto'

  let chosenSide: 'left' | 'right' = requestedSide === 'right' ? 'right' : 'left'
  let offsetPoints = offsetChain(basePoints, chosenSide === 'left' ? offset : -offset)

  let scores: ParallelCorridorPlan['scores']
  if (requestedSide === 'auto') {
    const leftPts = offsetChain(basePoints, offset)
    const rightPts = offsetChain(basePoints, -offset)
    const xs = basePoints.map((p) => p[0])
    const ys = basePoints.map((p) => p[1])
    const { stations, paths } = network(map)
    const scene = localObstacles(map, stations, paths, [
      Math.min(...xs) - 160,
      Math.min(...ys) - 160,
      Math.max(...xs) + 160,
      Math.max(...ys) + 160,
    ])
    const refIds = new Set(sliceNodes.map((n) => n.id))
    const scorePoints = (pts: Point[]) => {
      let penalty = 0
      for (const [x, y] of pts) {
        for (const o of scene.obstacles) {
          if (refIds.has(o.id)) continue
          const d = Math.hypot(x - o.pos[0], y - o.pos[1])
          if (d < 48) penalty += 50 - d
        }
      }
      const overlaps = scene.obstacles.filter((o) => o.label && crossesLabel([pts], o.label)).length
      if ('scoreLayout' in map && typeof map.scoreLayout === 'function') {
        const lengths = basePoints
          .slice(1)
          .map(([x, y], i) => Math.hypot(x - basePoints[i][0], y - basePoints[i][1]))
          .sort((a, b) => a - b)
        penalty += map.scoreLayout(pts, {
          original: basePoints,
          overlaps,
          spacing: lengths[Math.floor(lengths.length / 2)],
        }).score
      } else penalty += overlaps * 500
      return penalty
    }
    const leftScore = scorePoints(leftPts)
    const rightScore = scorePoints(rightPts)
    scores = { left: r1(leftScore), right: r1(rightScore) }
    chosenSide = rightScore < leftScore ? 'right' : 'left'
    offsetPoints = chosenSide === 'left' ? leftPts : rightPts
  }

  // Estimate spacing for optional head/tail extensions
  const segLengths: number[] = []
  for (let i = 1; i < basePoints.length; i++) {
    const d = Math.hypot(basePoints[i][0] - basePoints[i - 1][0], basePoints[i][1] - basePoints[i - 1][1])
    if (d >= 20) segLengths.push(d)
  }
  segLengths.sort((a, b) => a - b)
  const step = segLengths.length > 0 ? Math.max(100, Math.min(260, segLengths[Math.floor(segLengths.length / 2)])) : 160

  const stations: Array<Record<string, unknown>> = []
  const pairedReferenceNodeIds: Array<{ refNodeId: number; name: string; slotIndex: number }> = []

  const headExt = Array.isArray(args.headExtensions)
    ? args.headExtensions.map((s) => String(s || '').trim()).filter(Boolean)
    : []
  if (headExt.length > 0) {
    const dx = offsetPoints[0][0] - offsetPoints[1][0]
    const dy = offsetPoints[0][1] - offsetPoints[1][1]
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    for (let i = headExt.length; i >= 1; i--) {
      stations.push({
        name: headExt[headExt.length - i],
        position: [r1(offsetPoints[0][0] + ux * step * i), r1(offsetPoints[0][1] + uy * step * i)],
        station: true,
      })
    }
  }

  for (let i = 0; i < sliceNodes.length; i++) {
    const refNode = sliceNodes[i]
    const isStation = refNode.station !== false
    const slotIndex = stations.length
    stations.push({
      name: isStation ? refNode.name || '' : '',
      secondaryName: isStation ? refNode.secondaryName : undefined,
      position: offsetPoints[i],
      station: isStation,
      stationStyleId: isStation ? refNode.stationStyleId : undefined,
    })
    if (isStation && refNode.name?.trim()) {
      pairedReferenceNodeIds.push({ refNodeId: refNode.id, name: refNode.name.trim(), slotIndex })
    }
  }

  const tailExt = Array.isArray(args.tailExtensions)
    ? args.tailExtensions.map((s) => String(s || '').trim()).filter(Boolean)
    : []
  if (tailExt.length > 0) {
    const last = offsetPoints.length - 1
    const dx = offsetPoints[last][0] - offsetPoints[last - 1][0]
    const dy = offsetPoints[last][1] - offsetPoints[last - 1][1]
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    for (let i = 1; i <= tailExt.length; i++) {
      stations.push({
        name: tailExt[i - 1],
        position: [r1(offsetPoints[last][0] + ux * step * i), r1(offsetPoints[last][1] + uy * step * i)],
        station: true,
      })
    }
  }

  const spec: Record<string, unknown> = {
    name,
    color: typeof args.color === 'string' && args.color.trim() ? args.color.trim() : store.color.value,
    kind: 'rail',
    geometryKind: refPath.geometry?.kind ?? 'polyline',
    corner: refPath.geometry?.corner ?? 24,
    layerId: Number.isFinite(Number(args.layerId)) ? Number(args.layerId) : (refPath.mapLayerId ?? store.layer.value),
    styleId: args.styleId ?? refPath.styleId,
    defaultStationStyleId: args.defaultStationStyleId ?? refPath.defaultStationStyleId,
    reuseStationByName: false,
    autoLayout: false,
    stations,
  }

  return {
    referencePathId: refPathId,
    side: chosenSide,
    scores,
    offset,
    spec,
    pairedReferenceNodeIds,
  }
}
