import type { Point, RailMap } from '@railability/editor-sdk'

export interface AestheticLineInput {
  id?: number | string
  points: Point[]
  preferredMaxBends?: number
  /** Parallel boolean array indicating whether vertex i is a station (defaults to all true). */
  isStation?: boolean[]
  /** Optional node IDs to distinguish valid shared-node transfers from non-transfer edge crossings. */
  nodeIds?: (number | string)[]
  /** Optional station names so sibling platforms in the same transfer cluster aren't flagged as unrelated collisions. */
  stationNames?: (string | undefined)[]
  /** Optional label offsets per vertex for side-consistency scoring. */
  labelOffsets?: (Point | undefined)[]
}

export interface AestheticMetrics {
  /** Unclipped normalized routing penalty (lower is better). */
  cost: number
  bends: number
  bendsPerLine: number
  shortZigzags: number
  backtracks: number
  labelConflicts: number
  overlaps: number
  score: number
  grade: 'A' | 'B' | 'C' | 'D'
  nonTransferCrossings: number
  octilinearityViolations: number
  stationCollisions: number
  spacingCV: number
  maxToMedianSpacing: number
  labelSideConsistency: number
  avgLabelDistance: number
  compactness: number
  aspectRatio: number
  whitespaceRatio: number
  summaryWarnings: string[]
}

export function segmentsProperlyIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const maxAx = Math.max(a[0], b[0]),
    minAx = Math.min(a[0], b[0])
  const maxCx = Math.max(c[0], d[0]),
    minCx = Math.min(c[0], d[0])
  if (maxAx < minCx - 1e-3 || maxCx < minAx - 1e-3) return false
  const maxAy = Math.max(a[1], b[1]),
    minAy = Math.min(a[1], b[1])
  const maxCy = Math.max(c[1], d[1]),
    minCy = Math.min(c[1], d[1])
  if (maxAy < minCy - 1e-3 || maxCy < minAy - 1e-3) return false

  const cross = (o: Point, u: Point, v: Point) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0])
  const d1 = cross(a, b, c)
  const d2 = cross(a, b, d)
  const d3 = cross(c, d, a)
  const d4 = cross(c, d, b)
  const eps = 1e-3
  return ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))
}

export function overlappingTracks(s1: { a: Point; b: Point }, s2: { a: Point; b: Point }) {
  const dx = s1.b[0] - s1.a[0],
    dy = s1.b[1] - s1.a[1]
  if (
    Math.abs(dx * (s2.a[1] - s1.a[1]) - dy * (s2.a[0] - s1.a[0])) < 0.01 &&
    Math.abs(dx * (s2.b[1] - s1.a[1]) - dy * (s2.b[0] - s1.a[0])) < 0.01
  ) {
    const k = Math.abs(dx) > Math.abs(dy) ? 0 : 1
    if (
      Math.min(Math.max(s1.a[k], s1.b[k]), Math.max(s2.a[k], s2.b[k])) -
        Math.max(Math.min(s1.a[k], s1.b[k]), Math.min(s2.a[k], s2.b[k])) >
      1
    )
      return true
  }
  return false
}

export function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  if (len2 < 1e-6) return Math.hypot(p[0] - a[0], p[1] - a[1])
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

function isOctilinearSegment(a: Point, b: Point): boolean {
  const dx = Math.abs(b[0] - a[0])
  const dy = Math.abs(b[1] - a[1])
  const len = Math.hypot(dx, dy)
  if (len < 1) return true
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI
  const nearest = Math.round(angleDeg / 45) * 45
  return Math.abs(angleDeg - nearest) <= 3.5
}

/**
 * Compute comprehensive cartographic aesthetic metrics for a schematic network.
 * Usable both on committed maps (`inspectLayout`) and candidate solver layouts (`preview_network`).
 */
export function evaluateAesthetics(
  lines: AestheticLineInput[],
  options?: { targetAspect?: number; labelConflicts?: number; backtracks?: number },
): AestheticMetrics {
  interface Seg {
    lineIdx: number
    a: Point
    b: Point
    idA: string
    idB: string
    nameA?: string
    nameB?: string
  }
  const segments: Seg[] = []
  const stationPoints: { pos: Point; key: string; name?: string }[] = []
  const stationKeys = new Set<string>()
  const stationSpacings: number[] = []
  let octilinearityViolations = 0
  let excessBends = 0
  let bends = 0,
    shortZigzags = 0,
    reversals = 0,
    overlaps = 0
  let consistentPairs = 0
  let totalLabelPairs = 0
  let labelDistSum = 0
  let labelDistCount = 0

  lines.forEach((line, lineIdx) => {
    const pts = line.points
    const flags = line.isStation ?? pts.map(() => true)
    const ids = line.nodeIds
    const names = line.stationNames
    let prevStationPos: Point | undefined

    for (let i = 0; i < pts.length; i++) {
      const key = ids?.[i] != null ? `id:${ids[i]}` : `pt:${Math.round(pts[i][0] * 10)},${Math.round(pts[i][1] * 10)}`
      if (flags[i]) {
        if (!stationKeys.has(key)) {
          stationKeys.add(key)
          stationPoints.push({ pos: pts[i], key, name: names?.[i]?.trim() || undefined })
        }
        if (prevStationPos) {
          const d = Math.hypot(pts[i][0] - prevStationPos[0], pts[i][1] - prevStationPos[1])
          if (d >= 5) stationSpacings.push(d)
        }
        prevStationPos = pts[i]
      }
      if (i > 0) {
        const a = pts[i - 1],
          b = pts[i]
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1) {
          if (!isOctilinearSegment(a, b)) octilinearityViolations++
          const idA = ids?.[i - 1] != null ? `id:${ids[i - 1]}` : `pt:${Math.round(a[0] * 10)},${Math.round(a[1] * 10)}`
          segments.push({
            lineIdx,
            a,
            b,
            idA,
            idB: key,
            nameA: names?.[i - 1]?.trim() || undefined,
            nameB: names?.[i]?.trim() || undefined,
          })
        }
      }
    }

    const priorBends = bends
    let lastBend = -1
    for (let i = 1; i + 1 < pts.length; i++) {
      const [x, y] = pts[i],
        ax = x - pts[i - 1][0],
        ay = y - pts[i - 1][1],
        bx = pts[i + 1][0] - x,
        by = pts[i + 1][1] - y
      const scale = Math.hypot(ax, ay) * Math.hypot(bx, by)
      if (!scale) continue
      const cosine = (ax * bx + ay * by) / scale
      if (cosine < -0.9) reversals++
      if (cosine < 0.999) {
        bends++
        if (lastBend === i - 1 && Math.hypot(ax, ay) < 65) shortZigzags++
        lastBend = i
      }
    }
    if (line.preferredMaxBends !== undefined) excessBends += Math.max(0, bends - priorBends - line.preferredMaxBends)
    // Measure label side consistency along collinear straight runs & label attachment distance
    if (line.labelOffsets) {
      for (let i = 0; i < pts.length; i++) {
        if (!flags[i]) continue
        const off = line.labelOffsets[i]
        if (off) {
          labelDistSum += Math.hypot(off[0], off[1])
          labelDistCount++
        }
      }
    }
    if (line.labelOffsets && pts.length >= 3) {
      for (let i = 1; i < pts.length - 1; i++) {
        if (!flags[i] || !flags[i - 1]) continue
        const offA = line.labelOffsets[i - 1]
        const offB = line.labelOffsets[i]
        if (!offA || !offB) continue
        const dx = pts[i][0] - pts[i - 1][0]
        const dy = pts[i][1] - pts[i - 1][1]
        const len = Math.hypot(dx, dy)
        if (len < 1) continue
        // Cross product with run vector gives which side of the track the label sits on
        const sideA = dx * offA[1] - dy * offA[0]
        const sideB = dx * offB[1] - dy * offB[0]
        if (Math.abs(sideA) > 1 && Math.abs(sideB) > 1) {
          totalLabelPairs++
          if (sideA * sideB > 0) consistentPairs++
        }
      }
    }
  })

  // Count non-transfer crossings
  let nonTransferCrossings = 0
  for (let i = 0; i < segments.length; i++) {
    const s1 = segments[i]
    for (let j = i + 1; j < segments.length; j++) {
      const s2 = segments[j]
      if (overlappingTracks(s1, s2)) overlaps++
      if (s1.idA === s2.idA || s1.idA === s2.idB || s1.idB === s2.idA || s1.idB === s2.idB) continue
      if (segmentsProperlyIntersect(s1.a, s1.b, s2.a, s2.b)) nonTransferCrossings++
    }
  }

  // Count tracks passing through unrelated station markers
  let stationCollisions = 0
  for (const s of segments) {
    const minX = Math.min(s.a[0], s.b[0]) - 18
    const maxX = Math.max(s.a[0], s.b[0]) + 18
    const minY = Math.min(s.a[1], s.b[1]) - 18
    const maxY = Math.max(s.a[1], s.b[1]) + 18
    for (const st of stationPoints) {
      if (st.key === s.idA || st.key === s.idB) continue
      if (st.name && (st.name === s.nameA || st.name === s.nameB)) continue
      if (st.pos[0] < minX || st.pos[0] > maxX || st.pos[1] < minY || st.pos[1] > maxY) continue
      if (pointToSegmentDist(st.pos, s.a, s.b) < 14) stationCollisions++
    }
  }

  // Spacing coefficient of variation (CV) & max-to-median ratio
  let spacingCV = 0
  let maxToMedianSpacing = 1
  if (stationSpacings.length >= 2) {
    const mean = stationSpacings.reduce((acc, v) => acc + v, 0) / stationSpacings.length
    if (mean > 1) {
      const variance = stationSpacings.reduce((acc, v) => acc + (v - mean) ** 2, 0) / stationSpacings.length
      spacingCV = Math.round((Math.sqrt(variance) / mean) * 100) / 100
    }
    const sorted = [...stationSpacings].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    if (median > 1) {
      maxToMedianSpacing = Math.round((sorted.at(-1)! / median) * 100) / 100
    }
  }

  const allPts = stationPoints.map((s) => s.pos)
  const fp = allPts.length ? stationFootprint(allPts) : { occupied: 0, cells: 48, widths: [], oneSided: false }
  const whitespaceRatio = Math.round((1 - fp.occupied / Math.max(1, fp.cells)) * 100) / 100
  const compactness = Math.round((fp.occupied / Math.max(1, fp.cells)) * 100) / 100

  let aspectRatio = 1
  if (allPts.length >= 2) {
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity
    for (const [x, y] of allPts) {
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    const w = Math.max(1, maxX - minX)
    const h = Math.max(1, maxY - minY)
    aspectRatio = Math.round((Math.max(w, h) / Math.min(w, h)) * 100) / 100
  }

  const labelSideConsistency = totalLabelPairs > 0 ? Math.round((consistentPairs / totalLabelPairs) * 100) / 100 : 1
  const avgLabelDistance = labelDistCount > 0 ? Math.round((labelDistSum / labelDistCount) * 10) / 10 : 0
  const bendsPerLine = Math.round((bends / Math.max(1, lines.length)) * 100) / 100

  const labelConflicts = options?.labelConflicts ?? 0
  const backtracks = Math.max(reversals, options?.backtracks ?? 0)

  // Honest cartographic penalty:
  // - Never dilute crossings, zigzags, or per-line bend complexity by sqrt(stationCount).
  // - Penalize detached floating labels (>44u) and overly sparse tentacle footprints.
  const lineScale = Math.max(1, Math.sqrt(lines.length))
  let penalty = excessBends * 5 + Math.max(0, bendsPerLine - 2) * 3.5 + bends * 0.35 + shortZigzags * 5.5 + overlaps * 16
  penalty += nonTransferCrossings * 10
  penalty += octilinearityViolations * 8
  penalty += stationCollisions * 15
  penalty += backtracks * 45
  penalty += labelConflicts * 10
  penalty += Math.max(0, spacingCV - 0.28) * 28
  if (maxToMedianSpacing > 3.0 && stationSpacings.length >= 6) {
    penalty += Math.min(18, (maxToMedianSpacing - 3.0) * 4)
  }
  penalty += (1 - labelSideConsistency) * 18
  if (avgLabelDistance > 44) {
    penalty += Math.min(20, (avgLabelDistance - 44) * 0.65)
  }
  if (lines.length >= 2 && aspectRatio > 2.0) penalty += Math.min(20, (aspectRatio - 2.0) * 9)
  if (options?.targetAspect && options.targetAspect >= 1)
    penalty += Math.abs(Math.log(aspectRatio / options.targetAspect)) * 18
  if (lines.length >= 3 && stationPoints.length >= 24 && compactness < 0.35) {
    penalty += (0.35 - compactness) * 35
  }
  if (fp.oneSided) penalty += 10

  const cost = Math.round((penalty / lineScale) * 100) / 100
  const score = Math.round(100 / (1 + cost / 100))
  const grade: 'A' | 'B' | 'C' | 'D' = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'D'

  const summaryWarnings: string[] = []
  if (overlaps) summaryWarnings.push(overlaps + ' overlapping track segments')
  if (backtracks) summaryWarnings.push(backtracks + ' reversals')
  if (labelConflicts) summaryWarnings.push(labelConflicts + ' label conflicts')
  if (nonTransferCrossings > 0) summaryWarnings.push(`${nonTransferCrossings} non-transfer track crossing(s)`)
  if (octilinearityViolations > 0) summaryWarnings.push(`${octilinearityViolations} non-octilinear segment(s)`)
  if (stationCollisions > 0) summaryWarnings.push(`${stationCollisions} track-through-station collision(s)`)
  if (shortZigzags > 0) summaryWarnings.push(`${shortZigzags} short zigzag(s)`)
  if (bendsPerLine > 6) summaryWarnings.push(`high bend complexity (${bendsPerLine} bends/line)`)
  if (spacingCV > 0.35) summaryWarnings.push(`uneven station spacing (CV=${spacingCV})`)
  if (labelSideConsistency < 0.8 && totalLabelPairs >= 4)
    summaryWarnings.push(`inconsistent label sides (${Math.round(labelSideConsistency * 100)}%)`)
  if (avgLabelDistance > 46) summaryWarnings.push(`detached labels (avg ${avgLabelDistance}u from station)`)
  if (lines.length >= 2 && aspectRatio > 2.25) summaryWarnings.push(`elongated aspect ratio (${aspectRatio}:1)`)
  if (lines.length >= 3 && stationPoints.length >= 24 && compactness < 0.32)
    summaryWarnings.push(`sparse layout footprint (${Math.round(compactness * 100)}% fill)`)

  return {
    cost,
    bends,
    bendsPerLine,
    shortZigzags,
    backtracks,
    labelConflicts,
    overlaps,
    score,
    grade,
    nonTransferCrossings,
    octilinearityViolations,
    stationCollisions,
    spacingCV,
    maxToMedianSpacing,
    labelSideConsistency,
    avgLabelDistance,
    compactness,
    aspectRatio,
    whitespaceRatio,
    summaryWarnings,
  }
}

// Compare normalized station coverage; this is a review hint, not a beauty score.
export function stationFootprint(points: Point[]) {
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity
  for (const [x, y] of points) {
    l = Math.min(l, x)
    r = Math.max(r, x)
    t = Math.min(t, y)
    b = Math.max(b, y)
  }
  const rows = Array.from({ length: 6 }, () => new Set<number>())
  for (const [x, y] of points) {
    const i = Math.min(5, Math.floor((6 * (y - t)) / Math.max(1, b - t)))
    rows[i].add(Math.min(7, Math.floor((8 * (x - l)) / Math.max(1, r - l))))
  }
  const widths = rows.map((row) => row.size)
  const occupied = widths.reduce((n, size) => n + size, 0)
  const thinEnd = (values: number[]) => values.slice(0, 3).every((x) => x <= 2)
  return {
    occupied,
    cells: 48,
    widths,
    oneSided: points.length >= 32 && Math.max(...widths) >= 6 && (thinEnd(widths) || thinEnd([...widths].reverse())),
  }
}

// Do not infer a missing legend if no route keys are used, or if the scan is incomplete.
export function legendAudit(map: RailMap, pathIds: number[]) {
  const page = map.list('annotations', { offset: 0, limit: 256 })
  if (page.total > page.items.length) return { incomplete: true, missing: [], titles: [] }
  const keys = new Set(page.items.filter((a) => a.kind === 'lineBadge' && a.visible !== false).map((a) => a.targetId))
  const missing = keys.size ? pathIds.filter((id) => !keys.has(id)) : []
  const titles = page.items
    .filter(
      (a) =>
        a.visible !== false &&
        typeof a.text === 'string' &&
        /[0-9一二三四五六七八九十][ 、，,和至—~\-0-9一二三四五六七八九十]*[号號][线線]/.test(a.text),
    )
    .slice(0, 4)
    .map((a) => ({ id: a.id, text: a.text?.slice(0, 100) }))
  return { incomplete: false, missing, titles }
}
