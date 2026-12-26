import type { Point } from '@railability/editor-sdk'
import { overlappingTracks, pointToSegmentDist, segmentsProperlyIntersect } from './composition'
import type { SolvedLine, SolvedVertex, SolvedCluster } from './octilinearSolver'

type Span = { from: SolvedVertex; to: SolvedVertex; points: Point[] }
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

// Keep stations fixed. Compete both elbow orders and offset lanes for each obstructed span.
// Only replace bend controls and rebuild corridor indices after the pass.
export function repairSpans(
  lines: SolvedLine[],
  clusters: SolvedCluster[],
  route: (a: Point, b: Point, flip?: boolean) => Point[],
) {
  const members = clusters.flatMap((c) => c.members.map((m) => ({ m, v: lines[m.lineIndex].vertices[m.vertexIndex] })))
  const stations = lines.flatMap((l) => l.vertices.filter((v) => v.station))
  const byLine = lines.map((l) => {
    const spans: Span[] = []
    let start = 0
    for (let i = 1; i < l.vertices.length; i++)
      if (l.vertices[i].station) {
        spans.push({
          from: l.vertices[start],
          to: l.vertices[i],
          points: l.vertices.slice(start, i + 1).map((v) => v.position),
        })
        start = i
      }
    return spans
  })
  const spans = byLine.flat()
  const score = (span: Span, points: Point[]) => {
    let conflicts = 0,
      crossings = 0,
      shortZigzags = 0,
      length = 0
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      const d = distance(a, b)
      if (d < 4) conflicts++
      length += d
      for (const s of stations) {
        if ((i === 1 && s.name === span.from.name) || (i === points.length - 1 && s.name === span.to.name)) continue
        if (pointToSegmentDist(s.position, a, b) < 16) conflicts++
      }
      for (const other of spans) {
        if (other === span) continue
        for (let j = 1; j < other.points.length; j++) {
          const c = other.points[j - 1],
            e = other.points[j]
          if (overlappingTracks({ a, b }, { a: c, b: e })) conflicts++
          if (segmentsProperlyIntersect(a, b, c, e)) crossings++
        }
      }
      if (i > 1) {
        const p = points[i - 2]
        const ax = a[0] - p[0],
          ay = a[1] - p[1]
        const bx = b[0] - a[0],
          by = b[1] - a[1]
        if (ax * bx + ay * by < -0.01) return Infinity
        const prevLen = Math.hypot(ax, ay)
        if (i > 2 && prevLen < 65) shortZigzags++
        if (i === 2 && prevLen < 42 && points.length > 3) shortZigzags++
      }
    }
    return conflicts * 1000 + crossings * 100 + shortZigzags * 45 + (points.length - 2) * 14 + length / 100
  }
  for (const span of spans) {
    const a = span.from.position,
      b = span.to.position
    let min = score(span, span.points)
    if (min < 100 || !Number.isFinite(min)) continue
    const candidates = [route(a, b), route(a, b, true)]
    for (const gap of [32, 56, -32, -56]) {
      const sx = Math.sign(b[0] - a[0]),
        sy = Math.sign(b[1] - a[1])
      const step = Math.abs(gap)
      if (Math.abs(b[0] - a[0]) >= 2 * step) {
        const p: Point = [a[0] + sx * step, a[1] + gap],
          q: Point = [b[0] - sx * step, b[1] + gap]
        candidates.push([a, ...route(p, q), b], [a, ...route(p, q, true), b])
      }
      if (Math.abs(b[1] - a[1]) >= 2 * step) {
        const p: Point = [a[0] + gap, a[1] + sy * step],
          q: Point = [b[0] + gap, b[1] - sy * step]
        candidates.push([a, ...route(p, q), b], [a, ...route(p, q, true), b])
      }
    }
    if (min >= 1000) {
      for (const gap of [24, 48, 80]) {
        for (let k = 0; k < 8; k++) {
          const dx = gap * Math.round(Math.cos((k * Math.PI) / 4)),
            dy = gap * Math.round(Math.sin((k * Math.PI) / 4))
          const p: Point = [a[0] + dx, a[1] + dy],
            q: Point = [b[0] + dx, b[1] + dy]
          for (const flip of [true, false]) candidates.push([a, ...route(p, b, flip)], [...route(a, q, flip), b])
        }
      }
    }
    for (const pts of candidates) {
      const cost = score(span, pts)
      if (cost < min) {
        min = cost
        span.points = pts
      }
    }
  }
  for (const [i, l] of lines.entries()) {
    const raw: SolvedVertex[] = [l.vertices[0]]
    for (const span of byLine[i]) {
      for (const position of span.points.slice(1, -1)) raw.push({ station: false, position })
      raw.push(span.to)
    }
    // Remove collinear or zero-length intermediate bend controls (never touch station vertices)
    const vertices: SolvedVertex[] = []
    for (let k = 0; k < raw.length; k++) {
      const cur = raw[k]
      if (!cur.station && vertices.length > 0 && k < raw.length - 1) {
        const prev = vertices.at(-1)!.position
        const next = raw[k + 1].position
        const ax = cur.position[0] - prev[0],
          ay = cur.position[1] - prev[1]
        const bx = next[0] - cur.position[0],
          by = next[1] - cur.position[1]
        const lenA = Math.hypot(ax, ay),
          lenB = Math.hypot(bx, by)
        if (lenA < 2 || lenB < 2) continue
        const cross = Math.abs(ax * by - ay * bx)
        const dot = ax * bx + ay * by
        if (cross / (lenA * lenB) < 0.015 && dot > 0) continue
      }
      vertices.push(cur)
    }
    l.vertices = vertices
  }
  for (const { m, v } of members) m.vertexIndex = lines[m.lineIndex].vertices.indexOf(v)
}
