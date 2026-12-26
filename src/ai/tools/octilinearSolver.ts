import { repairSpans } from './networkDetours'
import type { Point } from '@railability/editor-sdk'
import { gridPlan, geoPlan, labelWidth, planLabels, type Strategy } from './networkPlan'
import { segmentsProperlyIntersect, evaluateAesthetics, type AestheticMetrics } from './composition'

export type LineOrientationHint = 'E-W' | 'N-S' | 'NW-SE' | 'NE-SW' | 'ring'
export type LineRole = 'trunk' | 'ring' | 'branch' | 'express'
export type RegionHint = 'center' | 'north' | 'south' | 'east' | 'west' | 'NE' | 'NW' | 'SE' | 'SW'

export interface LineSegmentHint {
  from?: string
  to?: string
  orientation: 'E-W' | 'N-S' | 'NW-SE' | 'NE-SW'
}

export interface SolverStationInput {
  name: string
  secondaryName?: string
  existingId?: number
  geo?: Point
  anchor?: Point
  region?: RegionHint
  stationStyleId?: number | string
}

export interface SolverLineInput {
  name: string
  color?: string
  priority?: number
  preferredMaxBends?: number
  northOf?: string
  southOf?: string
  eastOf?: string
  westOf?: string
  region?: RegionHint
  segments?: LineSegmentHint[]
  branchFrom?: { line: string; station: string }
  role?: LineRole
  orientation?: LineOrientationHint
  closed?: boolean
  styleId?: number | string
  defaultStationStyleId?: number | string
  stations: (string | SolverStationInput)[]
}

export interface NetworkLayoutHints {
  strategy?: Strategy
  aspectRatio?: number
  centerExpansion?: number
  centerStation?: string
  spacing?: number
  corridorGap?: number
  origin?: Point
  foldThreshold?: number
  fixedStations?: Record<string, Point>
  outsideInterchanges?: Array<{ stations: [string, string] }>
  seed?: number
}

export interface NetworkLayoutSpec {
  lines: SolverLineInput[]
  hints?: NetworkLayoutHints
}

export interface SolvedVertex {
  name?: string
  secondaryName?: string
  existingId?: number
  station: boolean
  position: Point
  labelOffset?: Point
  stationStyleId?: number | string
}

export interface SolvedLine {
  name: string
  color?: string
  closed: boolean
  styleId?: number | string
  defaultStationStyleId?: number | string
  vertices: SolvedVertex[]
}

export interface SolvedCluster {
  name: string
  /** Pairs of [lineIndex, vertexIndex] belonging to this parallel corridor station cluster. */
  members: Array<{ lineIndex: number; vertexIndex: number }>
}

export interface SolvedNetwork {
  variant: string
  lines: SolvedLine[]
  clusters: SolvedCluster[]
  aesthetics: AestheticMetrics
  bounds: [number, number, number, number]
}

const r1 = (n: number) => Math.round(n * 10) / 10
const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

const DEFAULT_PALETTE = [
  '#E53935',
  '#1E88E5',
  '#43A047',
  '#FB8C00',
  '#8E24AA',
  '#00ACC1',
  '#D81B60',
  '#6D4C41',
  '#3949AB',
  '#00897B',
  '#FDD835',
  '#546E7A',
]

function normalizeStation(raw: string | SolverStationInput): SolverStationInput {
  if (typeof raw === 'string') return { name: raw.trim() }
  return {
    name: String(raw.name ?? '').trim(),
    secondaryName: raw.secondaryName?.trim() || undefined,
    existingId: typeof raw.existingId === 'number' ? raw.existingId : undefined,
    geo: raw.geo,
    anchor:
      Array.isArray(raw.anchor) && raw.anchor.length === 2 ? [Number(raw.anchor[0]), Number(raw.anchor[1])] : undefined,
    region: raw.region,
    stationStyleId: raw.stationStyleId,
  }
}

function regionVector(region?: RegionHint): [number, number] | undefined {
  switch (region) {
    case 'center':
      return [0, 0]
    case 'north':
      return [0, -1]
    case 'south':
      return [0, 1]
    case 'east':
      return [1, 0]
    case 'west':
      return [-1, 0]
    case 'NE':
      return [Math.SQRT1_2, -Math.SQRT1_2]
    case 'NW':
      return [-Math.SQRT1_2, -Math.SQRT1_2]
    case 'SE':
      return [Math.SQRT1_2, Math.SQRT1_2]
    case 'SW':
      return [-Math.SQRT1_2, Math.SQRT1_2]
    default:
      return undefined
  }
}

/** Build a clean octilinear (0°/45°/90°) polyline between two points with at most 1 bend. */
function octilinearRoute(a: Point, b: Point, flipBend = false): Point[] {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const adx = Math.abs(dx)
  const ady = Math.abs(dy)
  if (adx < 1 || ady < 1 || Math.abs(adx - ady) < 1) {
    return [a, b]
  }
  const diag = Math.min(adx, ady)
  const sx = Math.sign(dx)
  const sy = Math.sign(dy)
  // Option A: orthogonal first, then 45° diagonal
  const bendA: Point = adx > ady ? [r1(b[0] - sx * diag), a[1]] : [a[0], r1(b[1] - sy * diag)]
  // Option B: 45° diagonal first, then orthogonal
  const bendB: Point = [r1(a[0] + sx * diag), r1(a[1] + sy * diag)]
  const bend = flipBend ? bendB : bendA
  if (dist(a, bend) < 2 || dist(b, bend) < 2) return [a, b]
  return [a, bend, b]
}

interface ParsedLine {
  priority?: number
  preferredMaxBends?: number
  northOf?: string
  southOf?: string
  eastOf?: string
  westOf?: string
  region?: RegionHint
  segments?: LineSegmentHint[]
  index: number
  name: string
  color: string
  role: LineRole
  orientation?: LineOrientationHint
  closed: boolean
  styleId?: number | string
  defaultStationStyleId?: number | string
  stops: SolverStationInput[]
}

/**
 * Detect consecutive shared corridors (2+ consecutive shared station names) across all lines.
 * Returns a map from station name -> ordered list of line indices that run parallel through it.
 */
function detectCorridors(lines: ParsedLine[]): Map<string, number[]> {
  // Build undirected station-pair adjacency per line
  const edgeLines = new Map<string, Set<number>>()
  const pairKey = (a: string, b: string) => (a < b ? `${a}\0${b}` : `${b}\0${a}`)
  for (const line of lines) {
    const n = line.stops.length
    const limit = line.closed ? n : n - 1
    for (let i = 0; i < limit; i++) {
      const a = line.stops[i].name
      const b = line.stops[(i + 1) % n].name
      if (a === b) continue
      const k = pairKey(a, b)
      if (!edgeLines.has(k)) edgeLines.set(k, new Set())
      edgeLines.get(k)!.add(line.index)
    }
  }
  // A station belongs to a parallel corridor if at least one incident edge is shared by >= 2 lines
  const corridorStations = new Map<string, Set<number>>()
  for (const [k, lineSet] of edgeLines) {
    if (lineSet.size < 2) continue
    const [a, b] = k.split('\0')
    for (const name of [a, b]) {
      if (!corridorStations.has(name)) corridorStations.set(name, new Set())
      for (const li of lineSet) corridorStations.get(name)!.add(li)
    }
  }
  const out = new Map<string, number[]>()
  for (const [name, set] of corridorStations) {
    out.set(
      name,
      [...set].sort((a, b) => a - b),
    )
  }
  return out
}

function orientationToAngle(hint: LineOrientationHint | undefined, fallbackIndex: number, seed: number): number {
  const baseAngles = [0, Math.PI / 2, Math.PI / 4, (3 * Math.PI) / 4]
  if (hint === 'E-W') return 0
  if (hint === 'N-S') return Math.PI / 2
  if (hint === 'NW-SE') return Math.PI / 4
  if (hint === 'NE-SW') return (3 * Math.PI) / 4
  return baseAngles[(fallbackIndex + seed) % baseAngles.length]
}

/**
 * Core deterministic octilinear layout solver for a multi-line schematic transit network.
 * Takes declarative topology + optional spatial hints and computes clean 0°/45°/90° geometry,
 * multi-line parallel corridor bundling, bend isolation, and corridor-coherent label offsets.
 */
export function solveNetworkLayout(spec: NetworkLayoutSpec, variantLabel = 'balanced'): SolvedNetwork {
  if (!Array.isArray(spec.lines) || spec.lines.length === 0) {
    throw new Error('At least one line is required for layout solving.')
  }

  const hints = spec.hints ?? {}
  const seed = Math.abs(Math.floor(hints.seed ?? 0))
  const origin: Point = hints.origin ? [hints.origin[0], hints.origin[1]] : [0, 0]
  const corridorGap = Math.max(24, Math.min(56, (hints.corridorGap ?? 32) * (hints.strategy === 'corridor' ? 1.25 : 1)))
  const foldThreshold = Math.max(5, hints.foldThreshold ?? 8)

  const parsedLines: ParsedLine[] = spec.lines.map((raw, index) => {
    const norm = raw.stations.map(normalizeStation).filter((s) => s.name)
    if (norm.length < 2) throw new Error(`Line "${raw.name}" needs at least 2 named stations.`)
    const repeatedClose = norm.length >= 4 && norm[0].name === norm.at(-1)!.name
    const closed = raw.closed === true || raw.role === 'ring' || raw.orientation === 'ring' || repeatedClose
    const stops = repeatedClose ? norm.slice(0, -1) : norm
    if (closed && stops.length < 3) throw Error('Closed routes require at least three stops')
    if (stops.some((s, i) => i && s.name === stops[i - 1].name)) throw Error('Consecutive stops must be distinct')
    return {
      index,
      name: raw.name.trim(),
      color: raw.color?.trim() || DEFAULT_PALETTE[index % DEFAULT_PALETTE.length],
      role: raw.role ?? (closed ? 'ring' : 'trunk'),
      priority: raw.priority,
      preferredMaxBends: raw.preferredMaxBends,
      northOf: raw.northOf,
      southOf: raw.southOf,
      eastOf: raw.eastOf,
      westOf: raw.westOf,
      region: raw.region,
      segments: raw.segments,
      orientation: raw.orientation,
      closed,
      styleId: raw.styleId,
      defaultStationStyleId: raw.defaultStationStyleId,
      stops,
    }
  })

  // Label-aware base spacing: keep multi-line city maps compact instead of bloating every span to the 95th percentile label.
  // For tiny single-line maps, honor wide bilingual labels directly.
  const widths = parsedLines.flatMap((l) => l.stops.map((s) => labelWidth(s, 18, 13.5))).sort((a, b) => a - b)
  const labelSpacing =
    parsedLines.length === 1 && widths.length <= 6
      ? Math.min(420, (widths.at(-1) ?? 80) + 48)
      : Math.min(220, (widths[Math.floor(widths.length * 0.7)] ?? 80) + 38)
  let baseSpacing = Math.ceil(Math.max(120, Math.min(240, hints.spacing ?? 155), labelSpacing))
  const strategy = hints.strategy ?? 'auto'
  const geo = geoPlan(parsedLines, baseSpacing, origin, hints)
  const grid =
    !geo && ['auto', 'grid', 'central', 'compact'].includes(strategy)
      ? gridPlan(parsedLines, baseSpacing, origin, hints)
      : undefined
  const planned = geo ?? grid
  if (strategy === 'geographic' && !geo) throw Error('Geographic layout requires at least two geocoded stations')
  if (strategy === 'grid' && !grid)
    throw Error('Grid requires consistent E-W and N-S stop orders without shared tracks')

  // Count how many lines pass through each station name
  const stationLineCount = new Map<string, Set<number>>()
  const fixedPos = new Map<string, Point>()
  if (hints.fixedStations) {
    for (const [k, pt] of Object.entries(hints.fixedStations)) {
      if (Array.isArray(pt) && pt.length === 2 && pt.every(Number.isFinite)) {
        fixedPos.set(k.trim(), [pt[0], pt[1]])
      }
    }
  }
  for (const line of parsedLines) {
    for (const s of line.stops) {
      if (!stationLineCount.has(s.name)) stationLineCount.set(s.name, new Set())
      stationLineCount.get(s.name)!.add(line.index)
      if (s.anchor) {
        if (!s.anchor.every(Number.isFinite) || (fixedPos.has(s.name) && dist(fixedPos.get(s.name)!, s.anchor) > 0.01))
          throw Error('Invalid or inconsistent anchor for ' + s.name)
        fixedPos.set(s.name, s.anchor)
      }
    }
  }

  // If caller supplied partial hub anchors (some fixed, some free), adapt baseSpacing to the median per-hop anchor span
  if (!planned && fixedPos.size >= 2 && fixedPos.size < stationLineCount.size) {
    const perHopSpans: number[] = []
    for (const line of parsedLines) {
      let prevIdx = -1
      let prevPt: Point | undefined
      for (let i = 0; i < line.stops.length; i++) {
        const pt = fixedPos.get(line.stops[i].name)
        if (!pt) continue
        if (prevPt && i > prevIdx) {
          const perHop = dist(prevPt, pt) / (i - prevIdx)
          if (perHop >= 60 && perHop <= 600) perHopSpans.push(perHop)
        }
        prevIdx = i
        prevPt = pt
      }
    }
    if (perHopSpans.length >= 2) {
      perHopSpans.sort((a, b) => a - b)
      const medHop = perHopSpans[Math.floor(perHopSpans.length / 2)]
      baseSpacing = Math.round(Math.max(130, Math.min(360, medHop)))
    }
  }

  if (planned) {
    const locked = [...fixedPos].filter(([name]) => planned.has(name))
    const shift: [number, number] = [0, 0]
    if (locked.length) {
      const [name, pt] = locked[0],
        p = planned.get(name)!
      shift[0] = pt[0] - p[0]
      shift[1] = pt[1] - p[1]
    }
    const compatible = locked.every(
      ([name, p]) => dist(p, [planned.get(name)![0] + shift[0], planned.get(name)![1] + shift[1]]) < 0.01,
    )
    if (!compatible && strategy === 'grid') throw Error('Locked station positions conflict with grid spacing')
    if (compatible || geo) variantLabel = (geo ? 'geographic' : 'grid') + '-' + variantLabel
    if (compatible || geo)
      for (const [name, p] of planned) if (!fixedPos.has(name)) fixedPos.set(name, [p[0] + shift[0], p[1] + shift[1]])
  }
  // Identify skeleton nodes: hubs (degree >= 2), endpoints, fixed stations, and 4–8 ring anchor stops
  const skeletonSet = new Set<string>()
  for (const [name, set] of stationLineCount) {
    if (set.size >= 2 || fixedPos.has(name)) skeletonSet.add(name)
  }
  for (const line of parsedLines) {
    if (!line.closed) {
      skeletonSet.add(line.stops[0].name)
      skeletonSet.add(line.stops.at(-1)!.name)
    } else {
      // Ensure a ring has at least 4 evenly spaced skeleton anchors
      const ringAnchors = Math.min(8, Math.max(4, Math.round(line.stops.length / 3)))
      for (let k = 0; k < ringAnchors; k++) {
        const idx = Math.floor((k * line.stops.length) / ringAnchors)
        skeletonSet.add(line.stops[idx].name)
      }
    }
  }

  // Pick central hub
  let centerName = hints.centerStation?.trim()
  if (!centerName || !stationLineCount.has(centerName)) {
    let bestCount = -1
    for (const [name, set] of stationLineCount) {
      if (set.size > bestCount) {
        bestCount = set.size
        centerName = name
      }
    }
  }

  // Build compressed skeleton edges: { u, v, hops, lineIdx }
  interface SkelEdge {
    u: string
    v: string
    hops: number
    lineIdx: number
  }
  const skelEdges: SkelEdge[] = []
  for (const line of parsedLines) {
    const n = line.stops.length
    const indices: number[] = []
    for (let i = 0; i < n; i++) {
      if (skeletonSet.has(line.stops[i].name)) indices.push(i)
    }
    if (indices.length < 2) continue
    for (let k = 0; k < indices.length - 1; k++) {
      skelEdges.push({
        u: line.stops[indices[k]].name,
        v: line.stops[indices[k + 1]].name,
        hops: indices[k + 1] - indices[k],
        lineIdx: line.index,
      })
    }
    if (line.closed) {
      skelEdges.push({
        u: line.stops[indices.at(-1)!].name,
        v: line.stops[indices[0]].name,
        hops: n - indices.at(-1)! + indices[0],
        lineIdx: line.index,
      })
    }
  }

  // Step 2: Semantic initialization of skeleton node coordinates
  const skelPos = new Map<string, Point>()
  for (const [name, pt] of fixedPos) skelPos.set(name, [pt[0], pt[1]])

  // Place rings first on clean octagonal frames around origin.
  // Ensure the ring diameter is wide enough to comfortably host any through-line chord crossing inside it.
  const ringLines = parsedLines.filter((l) => l.closed)
  const ringAnchorSet = new Set<string>()
  ringLines.forEach((ring, rIdx) => {
    const ringSet = new Set(ring.stops.map((s) => s.name))
    let maxChordHops = 0
    for (const other of parsedLines) {
      if (other.index === ring.index) continue
      const hitIndices: number[] = []
      other.stops.forEach((s, idx) => {
        if (ringSet.has(s.name)) hitIndices.push(idx)
      })
      if (hitIndices.length >= 2) {
        maxChordHops = Math.max(maxChordHops, hitIndices.at(-1)! - hitIndices[0])
      }
    }
    const perimeter = ring.stops.length * baseSpacing
    const minFromChord = Math.ceil((maxChordHops * baseSpacing) / 2 / baseSpacing) * baseSpacing
    const radius =
      Math.max(baseSpacing * 2, Math.round(perimeter / (2 * Math.PI) / baseSpacing) * baseSpacing, minFromChord) +
      rIdx * baseSpacing * 1.5
    const n = ring.stops.length
    // Rotate a ring so its transfer chords agree with the declared radial directions.
    let angleOffset = ((seed % 4) * Math.PI) / 4
    if (strategy === 'ring-radial' || (strategy === 'auto' && seed % 3 === 0)) {
      let best = Infinity
      for (let k = 0; k < 8; k++) {
        const angle = (k * Math.PI) / 4
        let loss = 0
        for (const spoke of parsedLines) {
          if (spoke.closed || !spoke.orientation) continue
          const hits = spoke.stops.map((s) => ring.stops.findIndex((t) => s.name === t.name)).filter((i) => i >= 0)
          if (hits.length < 2) continue
          const a = angle + (2 * Math.PI * hits[0]) / n,
            b = angle + (2 * Math.PI * hits.at(-1)!) / n
          const theta = Math.atan2(Math.cos(a) - Math.cos(b), Math.sin(b) - Math.sin(a))
          loss += 1 - Math.cos(theta - orientationToAngle(spoke.orientation, 0, 0))
        }
        if (loss < best) {
          best = loss
          angleOffset = angle
        }
      }
    }
    // Place ring stops cleanly onto an octilinear rounded-octagon frame (4 straight cardinal sides + 45° chamfers)
    // so ring lines have at most 8 clean bends instead of pixelated circular stair-steps.
    const halfSpan = Math.max(baseSpacing * 2, Math.round(radius / baseSpacing) * baseSpacing)
    const chamfer = Math.max(baseSpacing, Math.round((halfSpan * 0.25) / baseSpacing) * baseSpacing)
    const flat = Math.max(baseSpacing, halfSpan - chamfer)
    // 8 vertices of a clockwise chamfered octagon centered at origin:
    // Top-left -> Top-right -> Right-top -> Right-bottom -> Bottom-right -> Bottom-left -> Left-bottom -> Left-top
    const octVerts: Point[] = [
      [origin[0] - flat, origin[1] - halfSpan],
      [origin[0] + flat, origin[1] - halfSpan],
      [origin[0] + halfSpan, origin[1] - flat],
      [origin[0] + halfSpan, origin[1] + flat],
      [origin[0] + flat, origin[1] + halfSpan],
      [origin[0] - flat, origin[1] + halfSpan],
      [origin[0] - halfSpan, origin[1] + flat],
      [origin[0] - halfSpan, origin[1] - flat],
    ]
    const octLens: number[] = [0]
    for (let k = 0; k < 8; k++) {
      octLens.push(octLens[k] + dist(octVerts[k], octVerts[(k + 1) % 8]))
    }
    const octPerim = octLens[8]
    const sampleOctagon = (frac: number): Point => {
      const f = ((frac % 1) + 1) % 1
      const target = f * octPerim
      for (let k = 0; k < 8; k++) {
        if (target <= octLens[k + 1] + 1e-4 || k === 7) {
          const span = Math.max(1e-4, octLens[k + 1] - octLens[k])
          const t = Math.max(0, Math.min(1, (target - octLens[k]) / span))
          const a = octVerts[k],
            b = octVerts[(k + 1) % 8]
          return [r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)]
        }
      }
      return octVerts[0]
    }
    // Include the 8 octagon corners as skeleton stops (snap nearest stop index to each corner)
    const fracOffset = angleOffset / (2 * Math.PI)
    for (let i = 0; i < n; i++) {
      const name = ring.stops[i].name
      if (!skeletonSet.has(name) || skelPos.has(name)) continue
      const pt = sampleOctagon(fracOffset + i / n)
      skelPos.set(name, pt)
      ringAnchorSet.add(name)
    }
  })

  // Place center station if not already placed
  if (centerName && !skelPos.has(centerName)) {
    skelPos.set(centerName, [origin[0], origin[1]])
  }

  // Place remaining lines along their preferred orientation from the nearest already-placed anchor on that line
  const nonRingLines = parsedLines.filter((l) => !l.closed)
  nonRingLines.forEach((line, lIdx) => {
    const angle =
      strategy === 'corridor' && !line.orientation
        ? orientationToAngle(nonRingLines[0].orientation, 0, 0)
        : orientationToAngle(line.orientation, lIdx, seed)
    let ux = Math.cos(angle)
    let uy = Math.sin(angle)
    const placedIndices = line.stops.map((s, idx) => (skelPos.has(s.name) ? idx : -1)).filter((idx) => idx >= 0)

    const radial = ringLines.length && (strategy === 'ring-radial' || (strategy === 'auto' && seed % 3 !== 1))
    const gates = placedIndices.filter((i) => ringAnchorSet.has(line.stops[i].name))
    const anchoredIndices = placedIndices.filter((i) => fixedPos.has(line.stops[i].name))
    const at = (idx: number) => skelPos.get(line.stops[idx].name)!
    if (anchoredIndices.length >= 2) {
      // Align travel direction (sign of ux, uy) with explicitly anchored hubs on this line so terminal arms extend outward rather than folding back
      const a = at(anchoredIndices[0]),
        b = at(anchoredIndices.at(-1)!)
      const spanDist = dist(a, b)
      if (spanDist > 1) {
        const theta = line.orientation
          ? angle
          : (Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 4) / Math.PI) * Math.PI) / 4
        const direction = Math.cos(theta) * (b[0] - a[0]) + Math.sin(theta) * (b[1] - a[1]) < 0 ? -1 : 1
        ux = direction * Math.cos(theta)
        uy = direction * Math.sin(theta)
      }
    }
    if (radial && gates.length >= 2) {
      const a = at(gates[0]),
        b = at(gates.at(-1)!)
      const theta = line.orientation
        ? angle
        : (Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 4) / Math.PI) * Math.PI) / 4
      const direction = Math.cos(theta) * (b[0] - a[0]) + Math.sin(theta) * (b[1] - a[1]) < 0 ? -1 : 1
      ux = direction * Math.cos(theta)
      uy = direction * Math.sin(theta)
    }
    const fallbackIdx = Math.floor(line.stops.length / 2)
    const fallbackPos: Point = [origin[0], origin[1] + (lIdx - (nonRingLines.length - 1) / 2) * baseSpacing * 1.5]

    for (let i = 0; i < line.stops.length; i++) {
      const name = line.stops[i].name
      if (!skeletonSet.has(name) || skelPos.has(name)) continue
      if (radial && gates.length >= 2) {
        const left = [...gates].reverse().find((j) => j < i),
          right = gates.find((j) => j > i)
        if (left !== undefined && right !== undefined) {
          const a = at(left),
            b = at(right),
            t = (i - left) / (right - left)
          skelPos.set(name, [r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)])
          continue
        }
      }
      let refIdx = fallbackIdx
      let refPos: Point = fallbackPos
      if (placedIndices.length > 0) {
        let nearest = placedIndices[0]
        let bestDist = Math.abs(i - nearest)
        for (const pIdx of placedIndices) {
          const d = Math.abs(i - pIdx)
          if (d < bestDist) {
            bestDist = d
            nearest = pIdx
          }
        }
        refIdx = nearest
        refPos = skelPos.get(line.stops[nearest].name)!
      }
      const delta = (i - refIdx) * baseSpacing
      skelPos.set(name, [r1(refPos[0] + ux * delta), r1(refPos[1] + uy * delta)])
    }
  })

  // Step 3: Topology-aware Stress & Straightening Relaxation + Global Axis Alignment + Crossing Untangling
  // Keep fixed anchors and ring-frame anchors rigid so springs never collapse a clean octagonal ring.
  const movableNodes = [...skeletonSet].filter((name) => !fixedPos.has(name) && !ringAnchorSet.has(name))
  const movableSet = new Set(movableNodes)
  const allSkel = [...skeletonSet]

  // Helper: resolve per-segment orientation hint if declared on a line
  const segmentOrientationFor = (line: ParsedLine, uName: string, vName: string): LineOrientationHint | undefined => {
    if (line.segments?.length) {
      const iu = line.stops.findIndex((s) => s.name === uName)
      const iv = line.stops.findIndex((s) => s.name === vName)
      const lo = Math.min(iu, iv)
      const hi = Math.max(iu, iv)
      for (const seg of line.segments) {
        const sFrom = seg.from ? line.stops.findIndex((s) => s.name === seg.from) : 0
        const sTo = seg.to ? line.stops.findIndex((s) => s.name === seg.to) : line.stops.length - 1
        if (sFrom >= 0 && sTo >= 0) {
          const rLo = Math.min(sFrom, sTo)
          const rHi = Math.max(sFrom, sTo)
          if (lo >= rLo && hi <= rHi) return seg.orientation
        }
      }
    }
    return line.orientation
  }

  // Build station region hints (station-level overrides line-level)
  const stationRegion = new Map<string, [number, number]>()
  for (const line of parsedLines) {
    const lVec = regionVector(line.region)
    for (const s of line.stops) {
      const sVec = regionVector(s.region) ?? lVec
      if (sVec && !stationRegion.has(s.name)) stationRegion.set(s.name, sVec)
    }
  }

  // Build pairwise line directional constraints (northOf / southOf / eastOf / westOf)
  const lineNameToIndex = new Map(parsedLines.map((l) => [l.name, l.index]))
  const dirConstraints: Array<{ a: number; b: number; axis: 0 | 1; sign: 1 | -1 }> = []
  for (const l of parsedLines) {
    if (l.southOf && lineNameToIndex.has(l.southOf))
      dirConstraints.push({ a: l.index, b: lineNameToIndex.get(l.southOf)!, axis: 1, sign: 1 })
    if (l.northOf && lineNameToIndex.has(l.northOf))
      dirConstraints.push({ a: l.index, b: lineNameToIndex.get(l.northOf)!, axis: 1, sign: -1 })
    if (l.eastOf && lineNameToIndex.has(l.eastOf))
      dirConstraints.push({ a: l.index, b: lineNameToIndex.get(l.eastOf)!, axis: 0, sign: 1 })
    if (l.westOf && lineNameToIndex.has(l.westOf))
      dirConstraints.push({ a: l.index, b: lineNameToIndex.get(l.westOf)!, axis: 0, sign: -1 })
  }

  // Build consecutive skeleton triples per non-ring line for path-straightening forces
  const lineSkelChains: Array<{ line: ParsedLine; names: string[] }> = []
  for (const line of parsedLines) {
    const names: string[] = []
    for (const s of line.stops) {
      if (skeletonSet.has(s.name) && names.at(-1) !== s.name) names.push(s.name)
    }
    if (names.length >= 2) lineSkelChains.push({ line, names })
  }

  // Deduplicate skeleton edges for spring relaxation; slightly compress long unshared terminal spans
  const uniqueEdges: { u: string; v: string; targetLen: number; lineIdx: number; terminal: boolean }[] = []
  const seenPair = new Set<string>()
  for (const e of skelEdges) {
    if (e.u === e.v) continue
    const k = e.u < e.v ? `${e.u}\0${e.v}` : `${e.v}\0${e.u}`
    if (seenPair.has(k)) continue
    seenPair.add(k)
    const isTerminal =
      !fixedPos.has(e.u) &&
      !fixedPos.has(e.v) &&
      ((stationLineCount.get(e.u)?.size ?? 0) === 1 || (stationLineCount.get(e.v)?.size ?? 0) === 1) &&
      e.hops >= 5
    const compress = isTerminal ? 0.78 : 1.0
    uniqueEdges.push({
      u: e.u,
      v: e.v,
      targetLen: Math.max(baseSpacing, e.hops * baseSpacing * compress),
      lineIdx: e.lineIdx,
      terminal: isTerminal,
    })
  }

  // Topology-aware relaxation (56 iterations): springs + repulsion + path straightening + crossing untangling + region hints
  const repulseDist = baseSpacing * 1.45
  const totalIters = 56
  for (let iter = 0; movableNodes.length && iter < totalIters; iter++) {
    const forces = new Map<string, [number, number]>()
    for (const n of movableNodes) forces.set(n, [0, 0])

    // 1. Spring forces along skeleton edges + soft orientation pull
    for (const e of uniqueEdges) {
      const pu = skelPos.get(e.u)!
      const pv = skelPos.get(e.v)!
      const dx = pv[0] - pu[0]
      const dy = pv[1] - pu[1]
      const d = Math.hypot(dx, dy) || 1
      const diff = (d - e.targetLen) * 0.14
      let fx = (dx / d) * diff
      let fy = (dy / d) * diff

      const route = parsedLines[e.lineIdx]
      const ori = segmentOrientationFor(route, e.u, e.v)
      if (ori === 'E-W') fy -= dy * 0.08
      else if (ori === 'N-S') fx -= dx * 0.08
      else if (ori === 'NW-SE') {
        const err = (dx - dy) * 0.04
        fx -= err
        fy += err
      } else if (ori === 'NE-SW') {
        const err = (dx + dy) * 0.04
        fx -= err
        fy -= err
      }

      if (forces.has(e.u)) {
        forces.get(e.u)![0] += fx
        forces.get(e.u)![1] += fy
      }
      if (forces.has(e.v)) {
        forces.get(e.v)![0] -= fx
        forces.get(e.v)![1] -= fy
      }
    }

    // 2. Path-straightening forces on consecutive skeleton triples (pull middle hub onto straight trunk)
    for (const { line, names } of lineSkelChains) {
      if (line.closed || names.length < 3) continue
      const w = line.role === 'trunk' ? 0.12 : 0.07
      for (let i = 1; i < names.length - 1; i++) {
        const midName = names[i]
        if (!forces.has(midName)) continue
        const pa = skelPos.get(names[i - 1])!
        const pm = skelPos.get(midName)!
        const pb = skelPos.get(names[i + 1])!
        const vx = pb[0] - pa[0]
        const vy = pb[1] - pa[1]
        const len2 = vx * vx + vy * vy
        if (len2 < 1) continue
        const t = Math.max(0.15, Math.min(0.85, ((pm[0] - pa[0]) * vx + (pm[1] - pa[1]) * vy) / len2))
        const projX = pa[0] + t * vx
        const projY = pa[1] + t * vy
        forces.get(midName)![0] += (projX - pm[0]) * w
        forces.get(midName)![1] += (projY - pm[1]) * w
      }
    }

    // 3. Gentle edge-crossing untangling forces (first 24 iterations, only on edges with movable endpoints)
    if (iter < 24 && uniqueEdges.length <= 80) {
      for (let i = 0; i < uniqueEdges.length; i++) {
        const e1 = uniqueEdges[i]
        const a = skelPos.get(e1.u)!
        const b = skelPos.get(e1.v)!
        for (let j = i + 1; j < uniqueEdges.length; j++) {
          const e2 = uniqueEdges[j]
          if (e1.u === e2.u || e1.u === e2.v || e1.v === e2.u || e1.v === e2.v) continue
          const c = skelPos.get(e2.u)!
          const d = skelPos.get(e2.v)!
          if (!segmentsProperlyIntersect(a, b, c, d)) continue
          const mx1 = (a[0] + b[0]) / 2,
            my1 = (a[1] + b[1]) / 2
          const mx2 = (c[0] + d[0]) / 2,
            my2 = (c[1] + d[1]) / 2
          let dx = mx2 - mx1,
            dy = my2 - my1
          const len = Math.hypot(dx, dy)
          if (len < 1) {
            dx = -(b[1] - a[1])
            dy = b[0] - a[0]
          }
          const norm = Math.hypot(dx, dy) || 1
          const push = baseSpacing * 0.08
          const ux = (dx / norm) * push,
            uy = (dy / norm) * push
          if (forces.has(e1.u)) {
            forces.get(e1.u)![0] -= ux
            forces.get(e1.u)![1] -= uy
          }
          if (forces.has(e1.v)) {
            forces.get(e1.v)![0] -= ux
            forces.get(e1.v)![1] -= uy
          }
          if (forces.has(e2.u)) {
            forces.get(e2.u)![0] += ux
            forces.get(e2.u)![1] += uy
          }
          if (forces.has(e2.v)) {
            forces.get(e2.v)![0] += ux
            forces.get(e2.v)![1] += uy
          }
        }
      }
    }

    // 4. Region & pairwise directional constraints
    if (stationRegion.size > 0) {
      for (const [name, vec] of stationRegion) {
        if (!forces.has(name)) continue
        const p = skelPos.get(name)!
        const targetX = origin[0] + vec[0] * baseSpacing * 3.5
        const targetY = origin[1] + vec[1] * baseSpacing * 3.5
        forces.get(name)![0] += (targetX - p[0]) * 0.05
        forces.get(name)![1] += (targetY - p[1]) * 0.05
      }
    }
    for (const c of dirConstraints) {
      const namesA = lineSkelChains.find((ch) => ch.line.index === c.a)?.names ?? []
      const namesB = lineSkelChains.find((ch) => ch.line.index === c.b)?.names ?? []
      if (!namesA.length || !namesB.length) continue
      const avgA = namesA.reduce((s, n) => s + skelPos.get(n)![c.axis], 0) / namesA.length
      const avgB = namesB.reduce((s, n) => s + skelPos.get(n)![c.axis], 0) / namesB.length
      const gap = (avgA - avgB) * c.sign
      if (gap < baseSpacing) {
        const push = (baseSpacing - gap) * 0.12 * c.sign
        for (const n of namesA) if (forces.has(n)) forces.get(n)![c.axis] += push
        for (const n of namesB) if (forces.has(n)) forces.get(n)![c.axis] -= push
      }
    }

    // 5. Repulsion between nearby skeleton nodes
    for (let i = 0; i < allSkel.length; i++) {
      const a = allSkel[i]
      const pa = skelPos.get(a)!
      for (let j = i + 1; j < allSkel.length; j++) {
        const b = allSkel[j]
        const pb = skelPos.get(b)!
        const dx = pb[0] - pa[0]
        const dy = pb[1] - pa[1]
        const d = Math.hypot(dx, dy) || 0.1
        if (d < repulseDist) {
          const push = ((repulseDist - d) / repulseDist) * baseSpacing * 0.25
          const fx = (dx / d) * push
          const fy = (dy / d) * push
          if (forces.has(a)) {
            forces.get(a)![0] -= fx
            forces.get(a)![1] -= fy
          }
          if (forces.has(b)) {
            forces.get(b)![0] += fx
            forces.get(b)![1] += fy
          }
        }
      }
    }

    const damping = 0.78 - (iter / totalIters) * 0.52
    for (const n of movableNodes) {
      const p = skelPos.get(n)!
      const [fx, fy] = forces.get(n)!
      const mag = Math.hypot(fx, fy)
      const cap = baseSpacing * 0.6
      const scale = mag > cap ? cap / mag : 1
      skelPos.set(n, [p[0] + fx * scale * damping, p[1] + fy * scale * damping])
    }
  }

  // Snap movable skeleton nodes onto a clean octilinear grid (half-spacing resolution)
  const gridStep = Math.round(baseSpacing / 2)
  const occupiedGrid = new Set<string>()
  for (const [name, pt] of fixedPos) {
    occupiedGrid.add(`${Math.round((pt[0] - origin[0]) / gridStep)},${Math.round((pt[1] - origin[1]) / gridStep)}`)
    skelPos.set(name, pt)
  }
  for (const name of movableNodes) {
    const p = skelPos.get(name)!
    let gx = Math.round((p[0] - origin[0]) / gridStep)
    let gy = Math.round((p[1] - origin[1]) / gridStep)
    if (occupiedGrid.has(`${gx},${gy}`)) {
      // Spiral search for nearest free grid slot
      outer: for (let r = 1; r <= 6; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
            if (!occupiedGrid.has(`${gx + dx},${gy + dy}`)) {
              gx += dx
              gy += dy
              break outer
            }
          }
        }
      }
    }
    occupiedGrid.add(`${gx},${gy}`)
    skelPos.set(name, [r1(origin[0] + gx * gridStep), r1(origin[1] + gy * gridStep)])
  }

  // Local + Global Axis Alignment & Crossing-Untangling Pass
  const incident = new Map<string, SkelEdge[]>()
  for (const e of skelEdges)
    for (const name of [e.u, e.v]) {
      const list = incident.get(name) ?? []
      list.push(e)
      incident.set(name, list)
    }
  const skelCost = (nodeName: string, cand: Point): number => {
    let cost = 0
    for (const e of uniqueEdges) {
      if (e.u !== nodeName && e.v !== nodeName) continue
      const other = skelPos.get(e.u === nodeName ? e.v : e.u)!
      const dx = Math.abs(cand[0] - other[0])
      const dy = Math.abs(cand[1] - other[1])
      const d = Math.hypot(dx, dy)
      // Reward exact octilinear alignment strongly so spans stay straight without micro-bends
      const offOcti = Math.min(dx, dy, Math.abs(dx - dy))
      cost += offOcti * 1.9
      // Reward matching target length
      cost += Math.abs(d - e.targetLen) * 0.4
    }
    // Evaluate the whole corridor around each move, including crossings with other lines.
    const directions = new Map<number, Point>()
    for (const e of incident.get(nodeName) ?? []) {
      const p = skelPos.get(e.u === nodeName ? e.v : e.u)!
      const dx = p[0] - cand[0],
        dy = p[1] - cand[1],
        len = Math.hypot(dx, dy) || 1
      const route = parsedLines[e.lineIdx]
      const weight =
        route.priority === undefined
          ? route.role === 'trunk'
            ? 1.1
            : 0.6
          : 0.5 + Math.max(0, Math.min(route.priority, 100)) / 100
      const ori = segmentOrientationFor(route, e.u, e.v)
      const drift =
        ori === 'E-W'
          ? Math.abs(dy)
          : ori === 'N-S'
            ? Math.abs(dx)
            : ori === 'NW-SE'
              ? Math.abs(dx - dy)
              : ori === 'NE-SW'
                ? Math.abs(dx + dy)
                : 0
      cost += weight * drift * 0.9
      const prev = directions.get(e.lineIdx)
      if (prev) cost += weight * baseSpacing * 1.35 * (1 + (dx * prev[0] + dy * prev[1]) / len)
      directions.set(e.lineIdx, [dx / len, dy / len])
      for (const f of uniqueEdges) {
        if (f.u === e.u || f.v === e.u || f.u === e.v || f.v === e.v) continue
        if (segmentsProperlyIntersect(cand, p, skelPos.get(f.u)!, skelPos.get(f.v)!)) cost += baseSpacing * 4.5
      }
    }
    // Penalize getting too close to unrelated skeleton nodes
    for (const otherName of allSkel) {
      if (otherName === nodeName) continue
      const op = skelPos.get(otherName)!
      const d = dist(cand, op)
      if (d < baseSpacing * 0.85) cost += (baseSpacing * 0.85 - d) * 6
    }
    return cost
  }

  // Whole-line axis alignment pass: snap movable skeleton runs of trunk/non-ring lines onto a shared X or Y axis
  const totalSkelCost = (subset: string[]) => subset.reduce((sum, n) => sum + skelCost(n, skelPos.get(n)!), 0)
  for (const { line, names } of [...lineSkelChains].sort((a, b) => b.names.length - a.names.length)) {
    if (line.closed) continue
    const movableChain = names.filter((n) => movableSet.has(n))
    if (movableChain.length < 2) continue
    const first = skelPos.get(names[0])!
    const last = skelPos.get(names.at(-1)!)!
    const adx = Math.abs(last[0] - first[0])
    const ady = Math.abs(last[1] - first[1])
    const ori = line.orientation
    const alignAxis: 0 | 1 | null =
      ori === 'E-W' ? 1 : ori === 'N-S' ? 0 : adx > ady * 1.6 ? 1 : ady > adx * 1.6 ? 0 : null
    if (alignAxis === null) continue
    const coords = names.map((n) => skelPos.get(n)![alignAxis]).sort((a, b) => a - b)
    const targetCoord = Math.round((coords[Math.floor(coords.length / 2)] - origin[alignAxis]) / gridStep) * gridStep + origin[alignAxis]
    const beforePts = new Map(movableChain.map((n) => [n, [...skelPos.get(n)!] as Point]))
    const beforeScore = totalSkelCost(movableChain)
    let collision = false
    for (const n of movableChain) {
      const cur = skelPos.get(n)!
      const nextPt: Point = alignAxis === 1 ? [cur[0], r1(targetCoord)] : [r1(targetCoord), cur[1]]
      if (allSkel.some((o) => o !== n && !movableChain.includes(o) && dist(nextPt, skelPos.get(o)!) < baseSpacing * 0.6)) {
        collision = true
        break
      }
      skelPos.set(n, nextPt)
    }
    if (collision || totalSkelCost(movableChain) >= beforeScore - 1) {
      for (const [n, pt] of beforePts) skelPos.set(n, pt)
    }
  }

  // Multi-radius local search (±gridStep and ±2*gridStep)
  const neighborOffsets: [number, number][] = [
    [gridStep, 0],
    [-gridStep, 0],
    [0, gridStep],
    [0, -gridStep],
    [gridStep, gridStep],
    [gridStep, -gridStep],
    [-gridStep, gridStep],
    [-gridStep, -gridStep],
    [gridStep * 2, 0],
    [-gridStep * 2, 0],
    [0, gridStep * 2],
    [0, -gridStep * 2],
  ]
  for (let pass = 0; pass < 4; pass++) {
    for (const name of movableNodes) {
      const cur = skelPos.get(name)!
      let bestPt = cur
      let bestC = skelCost(name, cur)
      for (const [ox, oy] of neighborOffsets) {
        const cand: Point = [r1(cur[0] + ox), r1(cur[1] + oy)]
        const c = skelCost(name, cand)
        if (c < bestC - 1) {
          bestC = c
          bestPt = cand
        }
      }
      skelPos.set(name, bestPt)
    }
  }

  // Crossing-endpoint swap pass: untangle remaining skeleton edge crossings by swapping movable endpoints
  for (let pass = 0; pass < 2 && uniqueEdges.length <= 80; pass++) {
    let improved = false
    for (let i = 0; i < uniqueEdges.length; i++) {
      const e1 = uniqueEdges[i]
      for (let j = i + 1; j < uniqueEdges.length; j++) {
        const e2 = uniqueEdges[j]
        if (e1.u === e2.u || e1.u === e2.v || e1.v === e2.u || e1.v === e2.v) continue
        if (!segmentsProperlyIntersect(skelPos.get(e1.u)!, skelPos.get(e1.v)!, skelPos.get(e2.u)!, skelPos.get(e2.v)!))
          continue
        for (const [nA, nB] of [
          [e1.u, e2.u],
          [e1.v, e2.v],
          [e1.u, e2.v],
          [e1.v, e2.u],
        ]) {
          if (!movableSet.has(nA) || !movableSet.has(nB)) continue
          const pA = skelPos.get(nA)!,
            pB = skelPos.get(nB)!
          const before = skelCost(nA, pA) + skelCost(nB, pB)
          skelPos.set(nA, pB)
          skelPos.set(nB, pA)
          const after = skelCost(nA, pB) + skelCost(nB, pA)
          if (after < before - baseSpacing * 0.5) {
            improved = true
            break
          }
          skelPos.set(nA, pA)
          skelPos.set(nB, pB)
        }
      }
    }
    if (!improved) break
  }

  // Step 4: Expand each line into octilinear polylines, isolate bends, and fold overly long terminal branches
  const corridorMap = detectCorridors(parsedLines)

  // Compute network centroid (useful for outward label placement on rings)
  const skelValues = [...skelPos.values()]
  const centroid: Point = [
    skelValues.reduce((s, p) => s + p[0], 0) / Math.max(1, skelValues.length),
    skelValues.reduce((s, p) => s + p[1], 0) / Math.max(1, skelValues.length),
  ]

  const solvedLines: SolvedLine[] = parsedLines.map((line) => {
    const n = line.stops.length
    const skelIdx: number[] = []
    for (let i = 0; i < n; i++) {
      if (skeletonSet.has(line.stops[i].name)) skelIdx.push(i)
    }
    const vertices: SolvedVertex[] = []

    const pushSegmentStops = (fromIdx: number, toIdx: number, wrapCount?: number) => {
      const startStop = line.stops[fromIdx]
      const endStop = line.stops[toIdx]
      const pA = skelPos.get(startStop.name)!
      const pB = skelPos.get(endStop.name)!
      const hops = wrapCount ?? toIdx - fromIdx

      // For long unshared terminal arms, fold the outer half at 45° to keep footprint compact
      const isTerminalArm =
        !line.closed &&
        hops >= foldThreshold &&
        toIdx === n - 1 &&
        !fixedPos.has(endStop.name) &&
        stationLineCount.get(endStop.name)!.size === 1

      // Choose whichever 1-bend octilinear side minimizes proximity to unrelated skeleton hubs
      const optA = octilinearRoute(pA, pB, false)
      const optB = octilinearRoute(pA, pB, true)
      const scorePoly = (cand: Point[]) => {
        let pen = 0
        for (let s = 1; s < cand.length; s++) {
          const sa = cand[s - 1],
            sb = cand[s]
          const sdx = sb[0] - sa[0],
            sdy = sb[1] - sa[1]
          const slen2 = sdx * sdx + sdy * sdy || 1
          for (const [hName, hPos] of skelPos) {
            if (hName === startStop.name || hName === endStop.name) continue
            const t = Math.max(0, Math.min(1, ((hPos[0] - sa[0]) * sdx + (hPos[1] - sa[1]) * sdy) / slen2))
            const d = Math.hypot(hPos[0] - (sa[0] + t * sdx), hPos[1] - (sa[1] + t * sdy))
            if (d < 40) pen += (40 - d) * 10
          }
        }
        return pen
      }
      let poly =
        optA.length === 2
          ? optA
          : scorePoly(optB) < scorePoly(optA)
            ? optB
            : scorePoly(optA) < scorePoly(optB)
              ? optA
              : (line.index + seed) % 2 === 1
                ? optB
                : optA
      if (isTerminalArm && poly.length === 2) {
        const dx = pB[0] - pA[0]
        const dy = pB[1] - pA[1]
        const len = Math.hypot(dx, dy)
        const mid: Point = [r1(pA[0] + dx * 0.55), r1(pA[1] + dy * 0.55)]
        // Fold remaining 45% by 45 degrees toward centroid
        const ux = dx / (len || 1)
        const uy = dy / (len || 1)
        const rem = len * 0.45
        const cos45 = Math.SQRT1_2
        const c1: Point = [r1(mid[0] + (ux * cos45 - uy * cos45) * rem), r1(mid[1] + (ux * cos45 + uy * cos45) * rem)]
        const c2: Point = [r1(mid[0] + (ux * cos45 + uy * cos45) * rem), r1(mid[1] + (-ux * cos45 + uy * cos45) * rem)]
        const foldedEnd = dist(c1, centroid) < dist(c2, centroid) ? c1 : c2
        poly = [pA, mid, foldedEnd]
        if (toIdx === n - 1) skelPos.set(endStop.name, foldedEnd)
      }

      // Compute cumulative arc lengths along poly
      const segLens: number[] = [0]
      for (let s = 1; s < poly.length; s++) {
        segLens.push(segLens[s - 1] + dist(poly[s - 1], poly[s]))
      }
      const totalLen = segLens.at(-1)! || 1

      const sampleAt = (t: number): Point => {
        const targetD = t * totalLen
        for (let s = 1; s < poly.length; s++) {
          if (targetD <= segLens[s] + 1e-4 || s === poly.length - 1) {
            const span = Math.max(1e-4, segLens[s] - segLens[s - 1])
            const localT = Math.max(0, Math.min(1, (targetD - segLens[s - 1]) / span))
            return [
              r1(poly[s - 1][0] + (poly[s][0] - poly[s - 1][0]) * localT),
              r1(poly[s - 1][1] + (poly[s][1] - poly[s - 1][1]) * localT),
            ]
          }
        }
        return poly.at(-1)!
      }

      // Interleave stations and bend control vertices in strictly increasing arc-length order
      const events: Array<{ d: number; vertex: SolvedVertex }> = []
      // Intermediate bends (station: false) so stations never sit on a rounded corner
      for (let b = 1; b < poly.length - 1; b++) {
        events.push({ d: segLens[b], vertex: { station: false, position: poly[b] } })
      }
      // Intermediate stations
      for (let step = 1; step < hops; step++) {
        const idx = (fromIdx + step) % n
        const stop = line.stops[idx]
        let t = step / hops
        let d = t * totalLen
        // Keep stations at least 22 units away from any bend vertex
        for (let b = 1; b < poly.length - 1; b++) {
          if (Math.abs(d - segLens[b]) < 22) {
            d = d < segLens[b] ? Math.max(10, segLens[b] - 24) : Math.min(totalLen - 10, segLens[b] + 24)
            t = d / totalLen
          }
        }
        events.push({
          d,
          vertex: {
            name: stop.name,
            secondaryName: stop.secondaryName,
            existingId: stop.existingId,
            station: true,
            position: sampleAt(t),
            stationStyleId: stop.stationStyleId,
          },
        })
      }
      events.sort((a, b) => a.d - b.d)
      for (const ev of events) vertices.push(ev.vertex)
    }

    for (let k = 0; k < skelIdx.length; k++) {
      const idx = skelIdx[k]
      const stop = line.stops[idx]
      vertices.push({
        name: stop.name,
        secondaryName: stop.secondaryName,
        existingId: stop.existingId,
        station: true,
        position: [...skelPos.get(stop.name)!],
        stationStyleId: stop.stationStyleId,
      })
      if (k < skelIdx.length - 1) {
        pushSegmentStops(idx, skelIdx[k + 1])
      } else if (line.closed) {
        pushSegmentStops(idx, skelIdx[0], n - idx + skelIdx[0])
      }
    }

    if (line.closed && vertices.length > 0) {
      // Append closing vertex matching the first stop
      vertices.push({ ...vertices[0], position: [...vertices[0].position] })
    }

    return {
      name: line.name,
      color: line.color,
      closed: line.closed,
      styleId: line.styleId,
      defaultStationStyleId: line.defaultStationStyleId,
      vertices,
    }
  })

  // Slide intermediate stops along their own run before routing around unrelated stations.
  // Never move a transfer, endpoint or supplied anchor.
  const markers = solvedLines.flatMap((l) => l.vertices.filter((v) => v.station))
  for (const line of solvedLines)
    for (const [i, v] of line.vertices.entries()) {
      if (!v.name || skeletonSet.has(v.name) || !i || i === line.vertices.length - 1) continue
      const a = line.vertices[i - 1].position,
        b = line.vertices[i + 1].position
      const len = dist(a, b)
      if (len < 90 || Math.abs(dist(a, v.position) + dist(v.position, b) - len) > 0.2) continue
      const clear = (p: Point) => markers.every((m) => m === v || m.name === v.name || dist(p, m.position) >= 42)
      if (clear(v.position)) continue
      const origin = dist(a, v.position)
      for (const offset of [44, -44, 68, -68, 90, -90]) {
        const t = (origin + offset) / len
        if (t * len < 38 || (1 - t) * len < 38) continue
        const p: Point = [r1(a[0] + t * (b[0] - a[0])), r1(a[1] + t * (b[1] - a[1]))]
        if (clear(p)) {
          v.position = p
          break
        }
      }
    }
  // Step 5: Multi-line parallel corridor bundling (offsets 2..N parallel lines symmetrically).
  // Snapshot original positions first so computing tangents never gets skewed by earlier offsets.
  const origPositions = solvedLines.map((l) => l.vertices.map((v) => [...v.position] as Point))
  const clusters: SolvedCluster[] = []
  const clusteredStationNames = new Set<string>()
  const lineHasAnchor = (name: string) =>
    !!hints.fixedStations?.[name] || parsedLines.some((l) => l.stops.some((s) => s.name === name && s.anchor))
  for (const [stationName, lineIndices] of corridorMap) {
    if (lineIndices.length < 2) continue
    const members: Array<{ lineIndex: number; vertexIndex: number }> = []
    for (const li of lineIndices) {
      const vi = solvedLines[li].vertices.findIndex((v) => v.station && v.name === stationName)
      if (vi >= 0) members.push({ lineIndex: li, vertexIndex: vi })
    }
    if (members.length < 2) continue

    // Prefer computing tangent along corridor-internal neighbors (another station in corridorMap)
    const firstLine = solvedLines[members[0].lineIndex]
    const firstOrig = origPositions[members[0].lineIndex]
    const vi0 = members[0].vertexIndex
    const curPos = firstOrig[vi0]
    let pPrev = curPos
    let pNext = curPos
    for (let k = vi0 - 1; k >= 0; k--) {
      if (firstLine.vertices[k].station && corridorMap.has(firstLine.vertices[k].name || '')) {
        pPrev = firstOrig[k]
        break
      }
    }
    for (let k = vi0 + 1; k < firstLine.vertices.length; k++) {
      if (firstLine.vertices[k].station && corridorMap.has(firstLine.vertices[k].name || '')) {
        pNext = firstOrig[k]
        break
      }
    }
    if (pPrev === curPos && pNext === curPos) {
      pPrev = firstOrig[Math.max(0, vi0 - 1)]
      pNext = firstOrig[Math.min(firstOrig.length - 1, vi0 + 1)]
    }
    const dx = pNext[0] - pPrev[0]
    const dy = pNext[1] - pPrev[1]
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len

    // MLCM (Metro-Line Crossing Minimization): order parallel tracks along the corridor normal
    // according to which side each line's non-corridor approach/departure branches come from.
    const sideScore = (m: { lineIndex: number; vertexIndex: number }) => {
      const l = solvedLines[m.lineIndex]
      const orig = origPositions[m.lineIndex]
      let sum = 0
      let cnt = 0
      for (let k = m.vertexIndex - 1; k >= 0; k--) {
        if (l.vertices[k].station && !corridorMap.has(l.vertices[k].name || '')) {
          sum += (orig[k][0] - curPos[0]) * nx + (orig[k][1] - curPos[1]) * ny
          cnt++
          break
        }
      }
      for (let k = m.vertexIndex + 1; k < l.vertices.length; k++) {
        if (l.vertices[k].station && !corridorMap.has(l.vertices[k].name || '')) {
          sum += (orig[k][0] - curPos[0]) * nx + (orig[k][1] - curPos[1]) * ny
          cnt++
          break
        }
      }
      return cnt ? sum / cnt : m.lineIndex
    }
    const orderedMembers = [...members].sort((a, b) => sideScore(a) - sideScore(b))

    const count = orderedMembers.length
    const locked = orderedMembers.findIndex(
      (m) => solvedLines[m.lineIndex].vertices[m.vertexIndex].existingId !== undefined,
    )
    const pivot = locked >= 0 ? locked : lineHasAnchor(stationName) ? 0 : (count - 1) / 2
    orderedMembers.forEach((m, slot) => {
      const signedOffset = (slot - pivot) * corridorGap
      const v = solvedLines[m.lineIndex].vertices[m.vertexIndex]
      const base = origPositions[m.lineIndex][m.vertexIndex]
      if (signedOffset) v.position = [r1(base[0] + nx * signedOffset), r1(base[1] + ny * signedOffset)]
      const line = solvedLines[m.lineIndex]
      if (line.closed && m.vertexIndex === 0) {
        line.vertices[line.vertices.length - 1].position = [...v.position]
      }
    })
    clusteredStationNames.add(stationName)
    clusters.push({ name: stationName, members })
  }

  // Step 5b: Post-bundling octilinear transition pass.
  // Where a parallel-bundled station connects to an unbundled neighbor, insert an explicit
  // 45° transition bend vertex (station: false) choosing the bend side clearest of other stations.
  const allStationCoords: Point[] = []
  for (const l of solvedLines) {
    for (const v of l.vertices) if (v.station) allStationCoords.push(v.position)
  }
  const bendClearancePenalty = (pts: Point[], skipA: Point, skipB: Point) => {
    let pen = 0
    for (let s = 1; s < pts.length; s++) {
      const sa = pts[s - 1],
        sb = pts[s]
      const sdx = sb[0] - sa[0],
        sdy = sb[1] - sa[1]
      const slen2 = sdx * sdx + sdy * sdy || 1
      for (const st of allStationCoords) {
        if (dist(st, skipA) < 1 || dist(st, skipB) < 1) continue
        const t = Math.max(0, Math.min(1, ((st[0] - sa[0]) * sdx + (st[1] - sa[1]) * sdy) / slen2))
        const d = Math.hypot(st[0] - (sa[0] + t * sdx), st[1] - (sa[1] + t * sdy))
        if (d < 24) pen += (24 - d) * 10
      }
    }
    return pen
  }

  for (let li = 0; li < solvedLines.length; li++) {
    const line = solvedLines[li]
    const expanded: SolvedVertex[] = []
    const indexMap = new Map<number, number>()
    for (let vi = 0; vi < line.vertices.length; vi++) {
      const cur = line.vertices[vi]
      if (expanded.length > 0) {
        const prev = expanded.at(-1)!
        const optA = octilinearRoute(prev.position, cur.position, false)
        const optB = octilinearRoute(prev.position, cur.position, true)
        let routed =
          optA.length === 2
            ? optA
            : bendClearancePenalty(optB, prev.position, cur.position) <
                bendClearancePenalty(optA, prev.position, cur.position)
              ? optB
              : optA
        // If even a straight octilinear segment passes right through another station marker (e.g. sibling corridor platform),
        // insert a clean 45° jog around the obstacle so tracks never trample unrelated stations.
        if (routed.length === 2 && bendClearancePenalty(routed, prev.position, cur.position) > 0) {
          const dx = cur.position[0] - prev.position[0]
          const dy = cur.position[1] - prev.position[1]
          const len = Math.hypot(dx, dy)
          if (len > corridorGap * 3) {
            const ux = dx / len,
              uy = dy / len
            const px = -uy,
              py = ux
            const jog = Math.max(48, Math.round(corridorGap * 1.6))
            const makeJog = (sign: number): Point[] => [
              prev.position,
              [r1(prev.position[0] + ux * jog + px * jog * sign), r1(prev.position[1] + uy * jog + py * jog * sign)],
              [r1(cur.position[0] - ux * jog + px * jog * sign), r1(cur.position[1] - uy * jog + py * jog * sign)],
              cur.position,
            ]
            const jogL = makeJog(1)
            const jogR = makeJog(-1)
            const penOrig = bendClearancePenalty(routed, prev.position, cur.position)
            const penL = bendClearancePenalty(jogL, prev.position, cur.position)
            const penR = bendClearancePenalty(jogR, prev.position, cur.position)
            if (Math.min(penL, penR) < penOrig) {
              routed = penL <= penR ? jogL : jogR
            }
          }
        }
        for (let r = 1; r < routed.length - 1; r++) {
          expanded.push({ station: false, position: routed[r] })
        }
      }
      indexMap.set(vi, expanded.length)
      expanded.push(cur)
    }
    line.vertices = expanded
    for (const c of clusters) {
      for (const m of c.members) {
        if (m.lineIndex === li) {
          m.vertexIndex = indexMap.get(m.vertexIndex) ?? m.vertexIndex
        }
      }
    }
  }

  repairSpans(solvedLines, clusters, octilinearRoute)

  // Step 6: Corridor-coherent initial label offsets (leader-free <= 25u; uniform side per straight run; outward on rings)
  for (const line of solvedLines) {
    const verts = line.vertices
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i]
      if (!v.station) continue
      const prev = verts[Math.max(0, i - 1)].position
      const next = verts[Math.min(verts.length - 1, i + 1)].position
      const dx = next[0] - prev[0]
      const dy = next[1] - prev[1]
      const adx = Math.abs(dx)
      const ady = Math.abs(dy)

      if (line.closed) {
        // Push labels outward from network centroid while staying inside Core's leader-line threshold (25.45u)
        const ox = v.position[0] - centroid[0]
        const oy = v.position[1] - centroid[1]
        if (adx > ady * 1.4) {
          v.labelOffset = [0, oy >= 0 ? 22 : -22]
        } else if (ady > adx * 1.4) {
          v.labelOffset = [ox >= 0 ? 22 : -22, 0]
        } else {
          v.labelOffset = [ox >= 0 ? 18 : -18, oy >= 0 ? 16 : -16]
        }
      } else if (adx > ady * 1.4) {
        // Horizontal run: uniform top placement (leader-free)
        v.labelOffset = [0, -22]
      } else if (ady > adx * 1.4) {
        // Vertical run: uniform right placement (leader-free)
        v.labelOffset = [22, 0]
      } else {
        // 45° diagonal run: consistent upper-right / lower-right side (leader-free)
        v.labelOffset = [18, dx * dy < 0 ? 16 : -16]
      }
    }
  }

  // Compute aesthetics score and bounds
  const labelConflicts = planLabels(solvedLines)
  const aesthetics = evaluateAesthetics(
    solvedLines.map((l, idx) => ({
      id: idx,
      preferredMaxBends: parsedLines[idx].preferredMaxBends,
      points: l.vertices.map((v) => v.position),
      isStation: l.vertices.map((v) => v.station),
      nodeIds: l.vertices.map((v) =>
        v.station && v.name && !clusteredStationNames.has(v.name)
          ? `st:${v.name}`
          : `l${idx}:${Math.round(v.position[0])},${Math.round(v.position[1])}`,
      ),
      stationNames: l.vertices.map((v) => (v.station ? v.name : undefined)),
      labelOffsets: l.vertices.map((v) => v.labelOffset),
    })),
    { labelConflicts, targetAspect: hints.aspectRatio },
  )

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity
  for (const l of solvedLines) {
    for (const v of l.vertices) {
      if (v.position[0] < minX) minX = v.position[0]
      if (v.position[1] < minY) minY = v.position[1]
      if (v.position[0] > maxX) maxX = v.position[0]
      if (v.position[1] > maxY) maxY = v.position[1]
    }
  }

  return {
    variant: variantLabel,
    lines: solvedLines,
    clusters,
    aesthetics,
    bounds: [r1(minX), r1(minY), r1(maxX), r1(maxY)],
  }
}

/**
 * Generate multiple candidate octilinear layouts with different orientation/folding seeds
 * and return them sorted from highest aesthetic score to lowest.
 */
export function solveNetworkCandidates(spec: NetworkLayoutSpec, count = 3): SolvedNetwork[] {
  const h = spec.hints ?? {}
  const spacing = h.spacing ?? 160
  const variants = [
    { label: 'balanced', seed: 0, spacing, foldThreshold: h.foldThreshold ?? 8 },
    { label: 'compact', seed: 1, spacing: spacing * 0.84, foldThreshold: Math.max(5, (h.foldThreshold ?? 8) - 2) },
    { label: 'expanded', seed: 2, spacing: spacing * 1.25, foldThreshold: 129 },
  ]
  if (h.strategy === 'compact') variants.unshift(variants.splice(1, 1)[0])
  if (h.strategy === 'central') variants.unshift(variants.splice(2, 1)[0])
  // Do not discard a valid fixed grid just because a different scale is incompatible.
  if (
    h.strategy === 'grid' &&
    (h.fixedStations || spec.lines.some((l) => l.stations.some((s) => typeof s === 'object' && s.anchor)))
  )
    for (const v of variants) v.spacing = spacing
  const results = variants.slice(0, Math.max(1, count)).map((v) =>
    solveNetworkLayout(
      {
        ...spec,
        hints: {
          ...h,
          spacing: v.spacing,
          centerExpansion: h.centerExpansion ?? (v.label === 'expanded' ? 1.8 : v.label === 'compact' ? 1.1 : 1.4),
          seed: (h.seed ?? 0) + v.seed,
          foldThreshold: v.foldThreshold,
        },
      },
      v.label,
    ),
  )
  return results.sort((a, b) => a.aesthetics.cost - b.aesthetics.cost)
}
