import type { Point } from '@railability/editor-sdk'
import type { NetworkLayoutHints, SolverLineInput, SolverStationInput, SolvedLine } from './octilinearSolver'

export const strategies = ['auto', 'grid', 'ring-radial', 'corridor', 'geographic', 'central', 'compact'] as const
export type Strategy = (typeof strategies)[number]
type Route = Pick<SolverLineInput, 'orientation' | 'name' | 'southOf' | 'eastOf'> & {
  stops: SolverStationInput[]
  closed: boolean
}

// A transverse route imposes a partial order on all the parallel tracks it visits.
// Edge weights reserve space for intervening stops. Reject cycles instead of swapping stations.
export function gridPlan(routes: Route[], spacing: number, origin: Point, hints: NetworkLayoutHints) {
  if (routes.some((l) => l.closed || !['E-W', 'N-S'].includes(l.orientation!))) return
  const groups = routes.map((l) => (l.orientation === 'E-W' ? 0 : 1))
  const owners = new Map<string, number[]>()
  for (const [i, l] of routes.entries())
    for (const s of l.stops) {
      const ids = owners.get(s.name) ?? []
      if (ids.some((j) => groups[j] === groups[i])) return
      owners.set(s.name, [...ids, i])
    }
  const edges: [number, number, number][] = []
  const hubs = routes.map((l, i) => {
    const hits: [number, number][] = []
    l.stops.forEach((s, k) => {
      const j = owners.get(s.name)!.find((id) => id !== i)
      if (j !== undefined) hits.push([k, j])
    })
    for (let k = 1; k < hits.length; k++) edges.push([hits[k - 1][1], hits[k][1], hits[k][0] - hits[k - 1][0]])
    const ref = groups[i] ? l.eastOf : l.southOf
    const prior = routes.findIndex((r) => r.name === ref)
    if (ref && (prior < 0 || groups[prior] !== groups[i])) throw Error('Invalid parallel route reference ' + ref)
    if (prior >= 0 && groups[prior] === groups[i]) edges.push([prior, i, 1])
    return hits
  })
  const rank = routes.map(() => 0)
  const pending = new Set(routes.keys())
  const last = [-1, -1]
  while (pending.size) {
    const next = [...pending].find((i) => !edges.some(([a, b]) => b === i && pending.has(a)))
    if (next === undefined) return
    pending.delete(next)
    const axis = groups[next]
    rank[next] = Math.max(rank[next], last[axis] + 1)
    last[axis] = rank[next]
    for (const [a, b, gap] of edges) if (a === next) rank[b] = Math.max(rank[b], rank[a] + gap)
  }
  const points = new Map<string, Point>()
  const scale = (x: number) =>
    hints.strategy === 'central' ? x * (1 + ((hints.centerExpansion ?? 1.6) - 1) / (1 + Math.abs(x) / 3)) : x
  for (const [i, l] of routes.entries()) {
    const axis = groups[i]
    const hits = hubs[i]
    l.stops.forEach((s, k) => {
      const left = [...hits].reverse().find((h) => h[0] <= k)
      const right = hits.find((h) => h[0] >= k)
      const near = left ?? right
      let pos = near ? rank[near[1]] + k - near[0] : k - (l.stops.length - 1) / 2 + last[1 - axis] / 2
      if (left && right && left !== right)
        pos = rank[left[1]] + ((rank[right[1]] - rank[left[1]]) * (k - left[0])) / (right[0] - left[0])
      const pt: [number, number] = [0, 0]
      pt[axis] = scale(pos - last[1 - axis] / 2) * spacing
      pt[1 - axis] = scale(rank[i] - last[axis] / 2) * spacing
      points.set(s.name, pt)
    })
  }
  const center = points.get(hints.centerStation?.trim() ?? '') ?? [0, 0]
  for (const [key, p] of points) points.set(key, [origin[0] + p[0] - center[0], origin[1] + p[1] - center[1]])
  return points
}

export function geoPlan(routes: Route[], spacing: number, origin: Point, hints: NetworkLayoutHints) {
  const coords = new Map<string, Point>()
  for (const l of routes)
    for (const s of l.stops)
      if (s.geo) {
        if (
          !Array.isArray(s.geo) ||
          s.geo.length !== 2 ||
          !s.geo.every(Number.isFinite) ||
          Math.abs(s.geo[0]) > 180 ||
          Math.abs(s.geo[1]) > 90
        )
          throw Error('Expected [longitude, latitude]')
        coords.set(s.name, s.geo)
      }
  if (coords.size < 2) return
  const values = [...coords.values()]
  const [cx, cy] =
    coords.get(hints.centerStation ?? '') ?? [0, 1].map((i) => values.reduce((a, p) => a + p[i], 0) / values.length)
  const xScale = Math.cos((cy * Math.PI) / 180)
  const lengths: number[] = []
  for (const l of routes)
    for (let i = 1; i < l.stops.length; i++) {
      const a = coords.get(l.stops[i - 1].name),
        b = coords.get(l.stops[i].name)
      if (a && b) lengths.push(Math.hypot((a[0] - b[0]) * xScale, a[1] - b[1]))
    }
  const unit =
    lengths.sort((a, b) => a - b)[Math.floor((lengths.length - 1) / 2)] ||
    Math.max(...values.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) / 4
  if (!unit) throw Error('Geographic coordinates coincide')
  const project = (v: number) =>
    (Math.round(4 * Math.asinh(v / unit / 6) * 6 * Math.max(1, Math.min(3, hints.centerExpansion ?? 1.4))) * spacing) /
    4
  const result = new Map<string, Point>()
  const occupied = new Set<string>()
  for (const [name, [x, y]] of coords) {
    const px = origin[0] + project((x - cx) * xScale),
      py = origin[1] + project(cy - y)
    let dx = 0,
      dy = 0
    for (let step = 0; occupied.has([px + dx, py + dy].join()); step++) {
      const angle = (step * Math.PI) / 4,
        radius = ((1 + Math.floor(step / 8)) * spacing) / 4
      dx = Math.round(Math.cos(angle)) * radius
      dy = Math.round(Math.sin(angle)) * radius
    }
    occupied.add([px + dx, py + dy].join())
    result.set(name, [px + dx, py + dy])
  }
  return result
}

let ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined
export function labelWidth(s: SolverStationInput, mainSize = 24, secondarySize = 16) {
  if (ctx === undefined)
    ctx =
      typeof document === 'undefined'
        ? typeof OffscreenCanvas === 'undefined'
          ? null
          : new OffscreenCanvas(1, 1).getContext('2d')
        : document.createElement('canvas').getContext('2d')
  const measure = (text: string, size: number) => {
    if (!ctx) return Array.from(text).reduce((sum, c) => sum + size * (c.charCodeAt(0) < 128 ? 0.62 : 1), 0)
    ctx.font = size + 'px sans-serif'
    return ctx.measureText(text).width
  }
  return Math.ceil(Math.max(measure(s.name, mainSize), measure(s.secondaryName ?? '', secondarySize)))
}

// Score labels before committing. Shared stations get one box, even on closed routes.
export function planLabels(lines: SolvedLine[]) {
  const stops = new Map<string, NonNullable<SolvedLine['vertices'][number]>[]>()
  const tracks: [Point, Point][] = []
  for (const l of lines)
    l.vertices.forEach((v, i) => {
      if (i) tracks.push([l.vertices[i - 1].position, v.position])
      if (v.name && v.station) {
        const group = stops.get(v.name) ?? []
        group.push(v)
        stops.set(v.name, group)
      }
    })
  type Box = [number, number, number, number]
  const neighbors = new Map<string, [string, number, number][]>()
  for (const line of lines)
    line.vertices.forEach((v, i) => {
      if (!v.name) return
      for (const other of [line.vertices[i - 1], line.vertices[i + 1]])
        if (other?.name) {
          const list = neighbors.get(v.name) ?? []
          list.push([other.name, other.position[0] - v.position[0], other.position[1] - v.position[1]])
          neighbors.set(v.name, list)
        }
    })
  const boxes: Box[] = []
  let conflicts = 0
  for (const [name, vs] of [...stops].sort((a, b) => b[1].length - a[1].length)) {
    const v = vs[0],
      [x, y] = v.position
    const w = labelWidth({ name, secondaryName: v.secondaryName }) + 10,
      h = v.secondaryName ? 52 : 32
    const [u, t] = v.labelOffset!
    // Prefer leader-free tight slots (<= 25u, below Core's 18*sqrt(2)=25.45 leader threshold) first,
    // then moderate slots (<= 48u), and only fall back wider when colliding.
    const options: Point[] = [
      [u, t],
      [-u, -t],
      [0, -22],
      [0, 22],
      [22, 0],
      [-22, 0],
      [18, -16],
      [18, 16],
      [-18, -16],
      [-18, 16],
      [26, -24],
      [26, 24],
      [-26, -24],
      [-26, 24],
      [0, -34],
      [0, 34],
      [34, 0],
      [-34, 0],
      [0, -46],
      [0, 46],
      [46, 0],
      [-46, 0],
      [36, -34],
      [36, 34],
      [-36, -34],
      [-36, 34],
      [48, -24],
      [48, 24],
      [-48, -24],
      [-48, 24],
      [24, -48],
      [24, 48],
      [-24, -48],
      [-24, 48],
    ]
    let min = Infinity,
      best: Box | undefined,
      offset: Point = [u, t]
    for (const [dx, dy] of options) {
      const a = x + dx - (dx < 0 ? w : dx ? 0 : w / 2),
        b = y + dy - (dy < 0 ? h : dy ? 0 : h / 2)
      const c = a + w,
        d = b + h
      let cost = 0
      for (const [l, r, f, g] of boxes) if (l < c && f > a && r < d && g > b) cost++
      for (const [[px, py], [qx, qy]] of tracks) {
        if (Math.max(px, qx) < a || Math.min(px, qx) > c || Math.max(py, qy) < b || Math.min(py, qy) > d) continue
        if (
          Math.abs((qx - px) * (b + d - 2 * py) - (qy - py) * (a + c - 2 * px)) <=
          Math.abs(qx - px) * h + Math.abs(qy - py) * w
        )
          cost++
      }
      // Mild preference for staying within leader-free distance (<=25u) & consistent with corridor neighbors
      const distPenalty = Math.min(0.35, Math.max(0, Math.hypot(dx, dy) - 24) * 0.005)
      let sidePenalty = 0
      for (const [id, vx, vy] of neighbors.get(name) ?? []) {
        const [ox, oy] = stops.get(id)![0].labelOffset!
        if ((vx * oy - vy * ox) * (vx * dy - vy * dx) < 0) sidePenalty += 0.12
      }
      const total = cost + distPenalty + sidePenalty
      if (total < min) {
        min = total
        best = [a, b, c, d]
        offset = [dx, dy]
      }
      if (cost === 0 && sidePenalty === 0) break
    }
    // Try tight slots first; only if ALL tight slots collide, allow a bounded secondary ring (56-68u).
    if (min >= 1) {
      const fallbackOptions: Point[] = []
      for (const distance of [56, 72, 96, 120, 152, 192, 240]) {
        for (const side of [-1, 1]) {
          fallbackOptions.push([side * distance, 0], [0, side * distance])
          for (const sign of [-1, 1])
            fallbackOptions.push([side * distance, sign * 24], [side * 24, sign * distance], [side * distance, sign * distance])
        }
      }
      for (const [dx, dy] of fallbackOptions) {
        const a = x + dx - (dx < 0 ? w : dx ? 0 : w / 2),
          b = y + dy - (dy < 0 ? h : dy ? 0 : h / 2)
        const c = a + w,
          d = b + h
        let cost = 0
        for (const [l, r, f, g] of boxes) if (l < c && f > a && r < d && g > b) cost++
        for (const [[px, py], [qx, qy]] of tracks) {
          if (Math.max(px, qx) < a || Math.min(px, qx) > c || Math.max(py, qy) < b || Math.min(py, qy) > d) continue
          if (
            Math.abs((qx - px) * (b + d - 2 * py) - (qy - py) * (a + c - 2 * px)) <=
            Math.abs(qx - px) * h + Math.abs(qy - py) * w
          )
            cost++
        }
        const total = cost + Math.min(0.45, Math.max(0, Math.hypot(dx, dy) - 34) * 0.004)
        if (total < min) {
          min = total
          best = [a, b, c, d]
          offset = [dx, dy]
        }
        if (cost === 0) break
      }
    }
    boxes.push(best!)
    conflicts += Math.floor(min)
    for (const s of vs) s.labelOffset = offset
  }
  return conflicts
}
