import type { Bounds, MapNode, MapPath, Point, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
// Use the SDK's rendered path runs, including rounded turns and cancelled sections.
export function crossesLabel(runs: Point[][], [l, t, r, b]: Bounds) {
  return runs.some((run) =>
    run.some(([x, y], i) => {
      if (!i) return false
      const [u, v] = run[i - 1]
      if (Math.max(x, u) <= l || Math.min(x, u) >= r || Math.max(y, v) <= t || Math.min(y, v) >= b) return false
      // Separating axis normal to the segment.
      const dx = x - u,
        dy = y - v
      return Math.abs(dx * (t + b - 2 * v) - dy * (l + r - 2 * u)) < Math.abs(dx) * (b - t) + Math.abs(dy) * (r - l)
    }),
  )
}

export function labelSlots(
  id: number,
  [x, y]: Point,
  box: Bounds,
  scene: ReturnType<typeof localObstacles>,
  boxes: ReadonlyMap<number, Bounds | null | undefined> = new Map(),
) {
  const slots: { score: number; box: Bounds; padded: Bounds }[] = []
  const w = box[2] - box[0],
    h = box[3] - box[1]
  const nearby = scene.tracks
    .filter(
      ({ a, b }) =>
        Math.min(a[0], b[0]) < x + w + 90 &&
        Math.max(a[0], b[0]) > x - w - 90 &&
        Math.min(a[1], b[1]) < y + h + 90 &&
        Math.max(a[1], b[1]) > y - h - 90,
    )
    .map(({ a, b }) => [a, b])

  for (const gap of [18, 22, 28, 36, 44, 54, 64, 76, 13])
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        if (!dx && !dy) continue
        for (const slide of [0, -0.125, 0.125, -0.25, 0.25, -0.375, 0.375, -0.5, 0.5]) {
          if (dx && dy && slide) continue
          const l = x + gap * dx - (w * (1 - dx)) / 2 + (dx ? 0 : slide * w)
          const t = y + gap * dy - (h * (1 - dy)) / 2 + (dy ? 0 : slide * h)
          const pad = gap === 13 ? 2 : 5
          const padded: Bounds = [l - pad, t - pad, l + w + pad, t + h + pad]
          const penalty = (gap === 13 ? 150 : 0) + gap * 3 + Math.hypot(l - box[0], t - box[1]) + Math.abs(slide)*60
          if (crossesLabel(nearby, padded)) continue
          if (
            scene.obstacles.some((o) => {
              if (o.id === id) return false
              const [u, v] = o.pos,
                r = o.radius,
                other = boxes.get(o.id) ?? o.label
              return (
                (u + r > padded[0] && v + r > padded[1] && u - r < padded[2] && v - r < padded[3]) ||
                (other && other[2] > padded[0] && other[3] > padded[1] && other[0] < padded[2] && other[1] < padded[3])
              )
            })
          )
            continue
          slots.push({ score: penalty, box: [l, t, l + w, t + h], padded })
        }
      }

  return slots.sort((a, b) => a.score - b.score)
}

type Station = MapNode & { position: Point }
type Track = { a: Point; b: Point; length: number }
type Obstacle = { id: number; pos: Point; label: Bounds | null; radius: number }
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

function common<T>(items: (T | undefined)[]) {
  const votes = new Map<T, number>()
  for (const item of items) if (item !== undefined) votes.set(item, (votes.get(item) ?? 0) + 1)
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0]
}

export function network(map: RailMap) {
  const stations: Station[] = [],
    paths: MapPath[] = []
  for (let offset = 0; ;) {
    const page = map.list('nodes', { offset, limit: 500, stationsOnly: true })
    for (const node of page.items) if (node.position && node.visible !== false) stations.push(node as Station)
    offset += page.items.length
    if (!page.items.length || offset >= page.total) break
  }
  for (let offset = 0; ;) {
    const page = map.list('paths', { offset, limit: 200 })
    paths.push(...page.items.filter((p) => p.visible !== false))
    offset += page.items.length
    if (!page.items.length || offset >= page.total) break
  }
  const routes = new Map<number, MapPath[]>()
  for (const path of paths.filter((p) => !p.kind || p.kind === 'rail'))
    for (const id of new Set(path.nodeIds)) {
      const list = routes.get(id) ?? []
      list.push(path)
      routes.set(id, list)
    }
  return { stations, paths, routes }
}

function endpoint(stations: Station[], ref: unknown) {
  const name = String(ref ?? '').trim()
  let matches = stations.filter((s) => (typeof ref === 'number' ? s.id === ref : s.name?.trim() === name))
  if (!matches.length && name.endsWith('站')) matches = stations.filter((s) => s.name?.trim() === name.slice(0, -1))
  if (matches.length !== 1)
    throw new Error(
      matches.length
        ? 'Ambiguous endpoint. Choose an ID: ' +
            matches
              .slice(0, 8)
              .map((n) => n.id + ' @ ' + n.position.join(','))
              .join(' / ')
        : 'No visible station named ' + name + '. Check the name with query_objects.',
    )
  return matches[0]
}

export function localObstacles(map: RailMap, stations: Station[], paths: MapPath[], bounds: Bounds) {
  const [left, top, right, bottom] = bounds
  const nearby = stations.filter(
    ({ position: [x, y] }) => x >= left - 250 && x <= right + 250 && y >= top - 250 && y <= bottom + 250,
  )
  const obstacles: Obstacle[] = []
  for (let at = 0; at < nearby.length; at += 256) {
    const batch = nearby.slice(at, at + 256)
    const outlines = map.inspect({ op: 'nodeOutlines', ids: batch.map((n) => n.id) })
    outlines.forEach((o, i) => {
      if (o)
        obstacles.push({
          id: batch[i].id,
          pos: batch[i].position,
          label: o.label,
          radius: Math.min(22, Math.max(9, o.radius)),
        })
    })
  }
  const tracks: Track[] = []
  for (const path of paths) {
    for (const run of map.inspect({ op: 'pathOutline', id: path.id, limit: 4096 })) {
      for (let i = 1; i < run.length; i++) {
        const a = run[i - 1],
          b = run[i]
        if (
          Math.min(a[0], b[0]) > right ||
          Math.max(a[0], b[0]) < left ||
          Math.min(a[1], b[1]) > bottom ||
          Math.max(a[1], b[1]) < top
        )
          continue
        const length = distance(a, b)
        if (length > 0.01) tracks.push({ a, b, length })
      }
    }
  }
  return { obstacles, tracks }
}

// Octilinear A* fallback for congested areas where simple 1-2 bend polylines hit obstacles.
// Explores 8 compass directions on a local grid with turn, label, marker, and parallel-overlap penalties.
function octilinearAStar(
  a: Point,
  b: Point,
  fromId: number,
  toId: number,
  scene: ReturnType<typeof localObstacles>,
): Point[] | null {
  const total = distance(a, b)
  if (total < 60) return null
  const step = Math.max(40, Math.min(90, Math.round(total / 10 / 10) * 10))
  const pad = step * 3
  const minX = Math.min(a[0], b[0]) - pad
  const maxX = Math.max(a[0], b[0]) + pad
  const minY = Math.min(a[1], b[1]) - pad
  const maxY = Math.max(a[1], b[1]) + pad

  const toGrid = (p: Point): [number, number] => [Math.round((p[0] - a[0]) / step), Math.round((p[1] - a[1]) / step)]
  const toWorld = (gx: number, gy: number): Point => [Math.round((a[0] + gx * step) * 10) / 10, Math.round((a[1] + gy * step) * 10) / 10]
  const goal = toGrid(b)
  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]

  interface Node {
    gx: number
    gy: number
    dir: number
    g: number
    f: number
    parent: Node | null
  }
  const key = (gx: number, gy: number, dir: number) => `${gx},${gy},${dir}`
  const startNode: Node = { gx: 0, gy: 0, dir: -1, g: 0, f: total, parent: null }
  const open: Node[] = [startNode]
  const bestG = new Map<string, number>([[key(0, 0, -1), 0]])
  let expansions = 0
  let reached: Node | null = null

  while (open.length && expansions < 380) {
    let bestIdx = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIdx].f) bestIdx = i
    const cur = open.splice(bestIdx, 1)[0]
    expansions++

    if (Math.abs(cur.gx - goal[0]) <= 1 && Math.abs(cur.gy - goal[1]) <= 1) {
      reached = cur
      break
    }

    const curPt = toWorld(cur.gx, cur.gy)
    for (let d = 0; d < dirs.length; d++) {
      const [dx, dy] = dirs[d]
      // Disallow immediate 180-degree reversal
      if (cur.dir >= 0 && dirs[cur.dir][0] === -dx && dirs[cur.dir][1] === -dy) continue
      const ngx = cur.gx + dx
      const ngy = cur.gy + dy
      const nextPt = toWorld(ngx, ngy)
      if (nextPt[0] < minX || nextPt[0] > maxX || nextPt[1] < minY || nextPt[1] > maxY) continue

      const segLen = Math.hypot(dx, dy) * step
      const turnPenalty = cur.dir >= 0 && cur.dir !== d ? 55 : 0
      const segCost = cost([curPt, nextPt], fromId, toId, scene) - segLen
      const ng = cur.g + segLen + turnPenalty + Math.max(0, segCost)
      const k = key(ngx, ngy, d)
      if (ng >= (bestG.get(k) ?? Infinity)) continue
      bestG.set(k, ng)
      const h = distance(nextPt, b)
      open.push({ gx: ngx, gy: ngy, dir: d, g: ng, f: ng + h * 1.15, parent: cur })
    }
  }

  if (!reached) return null
  const raw: Point[] = [b]
  for (let n: Node | null = reached; n; n = n.parent) {
    const pt = n.gx === 0 && n.gy === 0 ? a : toWorld(n.gx, n.gy)
    if (distance(pt, raw[0]) > 10) raw.unshift(pt)
  }
  if (distance(raw[0], a) > 1) raw.unshift(a)

  // Simplify collinear consecutive points
  const simplified: Point[] = [raw[0]]
  for (let i = 1; i < raw.length - 1; i++) {
    const prev = simplified.at(-1)!
    const cur = raw[i]
    const next = raw[i + 1]
    const cross = Math.abs((cur[0] - prev[0]) * (next[1] - cur[1]) - (cur[1] - prev[1]) * (next[0] - cur[0]))
    if (cross > 1) simplified.push(cur)
  }
  simplified.push(raw.at(-1)!)
  return simplified.length >= 2 ? simplified : null
}

// Candidate polylines consist of axis and diagonal runs. All turns are
// explicit, so the SDK will not insert orthogonal doglegs at rounded inputs.
function alternatives(a: Point, b: Point): Point[][] {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const diag = Math.min(Math.abs(dx), Math.abs(dy))
  const x = Math.sign(dx) * diag,
    y = Math.sign(dy) * diag
  const straight = Math.hypot(dx - x, dy - y)
  if (diag < 1 || straight < 1) return [[a, b]]
  const options: Point[][] = []
  if (Math.min(diag, straight) < 20) options.push([a, b])
  for (const t of [0, 1, 0.5, 0.25, 0.75]) {
    const p: Point = [a[0] + t * (dx - x), a[1] + t * (dy - y)]
    const q: Point = [p[0] + x, p[1] + y]
    const run = [a, ...(t > 0 ? [p] : []), ...(t < 1 ? [q] : []), b]
    if (run.slice(1).every((pt, i) => distance(run[i], pt) > 20)) options.push(run)
    if (t > 0 && t < 1) {
      const u: Point = [a[0] + x * t, a[1] + y * t]
      const v: Point = [b[0] - x * (1 - t), b[1] - y * (1 - t)]
      const split = [a, u, v, b]
      if (split.slice(1).every((pt, i) => distance(split[i], pt) > 20)) options.push(split)
    }
  }
  return options.length ? options : [[a, b]]
}

function cost(run: Point[], from: number, to: number, scene: ReturnType<typeof localObstacles>) {
  let score = 45 * (run.length - 2)
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1],
      b = run[i],
      len = distance(a, b)
    const ux = (b[0] - a[0]) / len,
      uy = (b[1] - a[1]) / len
    score += len + Math.max(0, 70 - len) * 1.5
    const l = Math.min(a[0], b[0]),
      r = Math.max(a[0], b[0]),
      t = Math.min(a[1], b[1]),
      h = Math.max(a[1], b[1])
    for (const { id, pos, label, radius } of scene.obstacles) {
      if (
        label &&
        label[0] - 5 <= r &&
        label[2] + 5 >= l &&
        label[1] - 5 <= h &&
        label[3] + 5 >= t &&
        crossesLabel([[a, b]], [label[0] - 5, label[1] - 5, label[2] + 5, label[3] + 5])
      )
        score += id === from || id === to ? 120 : 500
      if (id === from || id === to || pos[0] < l - 30 || pos[0] > r + 30 || pos[1] < t - 30 || pos[1] > h + 30) continue
      const along = (pos[0] - a[0]) * ux + (pos[1] - a[1]) * uy
      if (along >= 0 && along <= len && Math.abs((pos[0] - a[0]) * uy - (pos[1] - a[1]) * ux) < radius + 7) score += 700
    }
    for (const track of scene.tracks) {
      const p = track.a,
        q = track.b
      if (
        Math.max(p[0], q[0]) < l - 14 ||
        Math.min(p[0], q[0]) > r + 14 ||
        Math.max(p[1], q[1]) < t - 14 ||
        Math.min(p[1], q[1]) > h + 14
      )
        continue
      const d = (p[0] - a[0]) * uy - (p[1] - a[1]) * ux,
        e = (q[0] - a[0]) * uy - (q[1] - a[1]) * ux
      if (Math.abs(d - e) < track.length * 0.02 && Math.abs(d) < 14) {
        const s = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy,
          f = (q[0] - a[0]) * ux + (q[1] - a[1]) * uy
        score += Math.max(0, Math.min(len, Math.max(s, f)) - Math.max(0, Math.min(s, f))) * 7
      }
    }
  }
  return score
}

function planSegment(
  start: Station,
  end: Station,
  stations: Station[],
  routes: Map<number, MapPath[]>,
  scene: ReturnType<typeof localObstacles>,
  locked: (id: number) => boolean,
  avoidIds: ReadonlySet<number>,
  preferredSpacing?: number,
) {
  const a = start.position
  const b = end.position
  const total = distance(a, b)
  if (total < 1) throw new Error('Endpoints must have distinct coordinates.')
  const dx = (b[0] - a[0]) / total
  const dy = (b[1] - a[1]) / total
  const band = Math.min(540, Math.max(90, total * 0.125))
  // Keep space for each terminal label when choosing the approach direction.
  const terminals = [start, end].map((n) => {
    const box = scene.obstacles.find((o) => o.id === n.id)?.label
    return { id: n.id, box, slots: box ? labelSlots(n.id, n.position, box, scene) : [] }
  })
  const spacingHint =
    typeof preferredSpacing === 'number' && Number.isFinite(preferredSpacing) && preferredSpacing >= 80
      ? Math.min(1200, preferredSpacing)
      : 420
  const target = Math.min(12, Math.max(1, Math.round(total / spacingHint)))
  const spacing = total / target
  const eligible = stations.flatMap((n) => {
    if (!n.name || n.id === start.id || n.id === end.id || avoidIds.has(n.id) || !routes.has(n.id)) return []
    const x = n.position[0] - a[0]
    const y = n.position[1] - a[1]
    const along = x * dx + y * dy
    const offset = Math.abs(x * dy - y * dx)
    if (offset > band || along < spacing * 0.42 || along > total - spacing * 0.42 || locked(n.id)) return []
    return [{ n, along, offset, rank: offset - 65 * Math.min(3, routes.get(n.id)!.length) }]
  })
  // Bound work by corridor density, not by document size or insertion order.
  const buckets = new Map<number, typeof eligible>()
  for (const item of eligible) {
    const bucket = Math.floor((item.along / spacing) * 2)
    const list = buckets.get(bucket) ?? []
    list.push(item)
    buckets.set(bucket, list)
  }
  const middle = [...buckets.values()]
    .flatMap((bucket) => bucket.sort((a, b) => a.rank - b.rank).slice(0, 4))
    .sort((a, b) => a.along - b.along)
  const points = [{ n: start, along: 0, offset: 0 }, ...middle, { n: end, along: total, offset: 0 }]
  type State = { score: number; prev: number; run: Point[]; served: Set<number> }
  const best: State[] = [
    { score: 0, prev: -1, run: [a], served: new Set((routes.get(start.id) ?? []).map((p) => p.id)) },
  ]
  for (let j = 1; j < points.length; j++) {
    const dest = points[j]
    const destPaths = routes.get(dest.n.id) ?? []
    let winner: State = { score: Infinity, prev: -1, run: [], served: new Set() }
    for (let i = j - 1; i >= 0; i--) {
      const src = points[i]
      const advance = dest.along - src.along
      if (advance > spacing * 2.6 && winner.prev !== -1) break
      if (advance < spacing * 0.4 || !Number.isFinite(best[i].score)) continue
      const value = destPaths.filter((p) => !best[i].served.has(p.id)).length
      const penalty = 180 * (advance / spacing - 1) ** 2 + dest.offset * 0.36 - 65 * Math.min(3, value)
      const prev = best[i].run.at(-2)
      const candRuns = alternatives(src.n.position, dest.n.position)
      let bestLocalObstacle = Infinity
      for (const run of candRuns) {
        if (run.slice(1).some((p, k) => (p[0] - run[k][0]) * dx + (p[1] - run[k][1]) * dy < -0.01)) continue
        const u = run[0]
        const v = run[1]
        const dot = prev
          ? ((u[0] - prev[0]) * (v[0] - u[0]) + (u[1] - prev[1]) * (v[1] - u[1])) / (distance(prev, u) * distance(u, v))
          : 1
        if (dot < -0.01) continue
        const blocked = terminals.some(
          (t) =>
            (t.id === src.n.id || t.id === dest.n.id) &&
            t.box &&
            crossesLabel([run], t.box) &&
            !t.slots.some((s) => !crossesLabel([run], s.padded)),
        )
        const runCost = cost(run, src.n.id, dest.n.id, scene)
        const obsOverhead = runCost - distance(src.n.position, dest.n.position)
        if (obsOverhead < bestLocalObstacle) bestLocalObstacle = obsOverhead
        const score = (blocked ? 600 : 0) + best[i].score + penalty + (1 - dot) * 135 + runCost
        if (score < winner.score) {
          winner = { score, prev: i, run, served: new Set([...best[i].served, ...destPaths.map((p) => p.id)]) }
        }
      }
      // If all simple 1-2 bend candidates hit obstacles (labels/stations/parallel overlap), try Octilinear A*
      if (bestLocalObstacle > 350) {
        const routed = octilinearAStar(src.n.position, dest.n.position, src.n.id, dest.n.id, scene)
        if (routed && routed.length >= 2) {
          const u = routed[0]
          const v = routed[1]
          const dot = prev
            ? ((u[0] - prev[0]) * (v[0] - u[0]) + (u[1] - prev[1]) * (v[1] - u[1])) /
              Math.max(1, distance(prev, u) * distance(u, v))
            : 1
          if (dot >= -0.01) {
            const score = best[i].score + penalty + (1 - dot) * 135 + cost(routed, src.n.id, dest.n.id, scene)
            if (score < winner.score) {
              winner = { score, prev: i, run: routed, served: new Set([...best[i].served, ...destPaths.map((p) => p.id)]) }
            }
          }
        }
      }
    }
    best.push(winner)
  }
  const indices: number[] = []
  for (let i = points.length - 1; i >= 0; i = best[i].prev) indices.unshift(i)
  if (indices[0] !== 0) throw new Error(`No forward route found between ${start.name || start.id} and ${end.name || end.id}.`)
  const stops = indices.map((i) => points[i].n)
  const vertices = indices.flatMap((i) => [
    ...best[i].run.slice(1, -1).map((position) => ({ position, station: false })),
    { existingId: points[i].n.id },
  ])
  return { stops, vertices, eligible: eligible.length }
}

export function planConnector(map: RailMap, store: EditorStore, args: Record<string, unknown>) {
  const { stations, paths, routes } = network(map)
  const start = endpoint(stations, args.from)
  const end = endpoint(stations, args.to)
  if (!String(args.name ?? '').trim()) throw new Error('Line name required.')
  if (paths.some((p) => p.name === args.name && p.nodeIds.includes(start.id) && p.nodeIds.includes(end.id))) {
    throw new Error('This line already connects both stations.')
  }
  const viaList = Array.isArray(args.via) ? args.via.map((ref) => endpoint(stations, ref)) : []
  const avoidIds = new Set<number>()
  if (Array.isArray(args.avoid)) {
    for (const ref of args.avoid) {
      try {
        avoidIds.add(endpoint(stations, ref).id)
      } catch {
        // Ignore unknown avoid names so planning doesn't fail on optional exclusions
      }
    }
  }
  const locked = (id: number) => store.isLocked({ collection: 'nodes', id })
  const anchors = [start, ...viaList, end]
  for (const anchor of anchors) {
    if (locked(anchor.id)) throw new Error(`A selected endpoint (${anchor.name || anchor.id}) is locked.`)
    avoidIds.delete(anchor.id)
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const anchor of anchors) {
    const [x, y] = anchor.position
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  const span = Math.hypot(maxX - minX, maxY - minY)
  const pad = Math.min(540, Math.max(120, span * 0.15))
  const scene = localObstacles(map, stations, paths, [minX - pad, minY - pad, maxX + pad, maxY + pad])
  const preferredSpacing = typeof args.preferredSpacing === 'number' ? args.preferredSpacing : undefined

  const stops: Station[] = []
  const vertices: Array<{ position: Point; station: boolean } | { existingId: number }> = []
  let totalEligible = 0

  for (let seg = 0; seg < anchors.length - 1; seg++) {
    const leg = planSegment(anchors[seg], anchors[seg + 1], stations, routes, scene, locked, avoidIds, preferredSpacing)
    totalEligible += leg.eligible
    if (seg === 0) {
      stops.push(...leg.stops)
      vertices.push(...leg.vertices)
    } else {
      stops.push(...leg.stops.slice(1))
      vertices.push(...leg.vertices.slice(1))
    }
  }

  const stationStyle = common(stops.map((s) => s.stationStyleId)) ?? common(stations.map((s) => s.stationStyleId))
  const layer = common(stops.map((s) => s.mapLayerId)) ?? store.layer.value
  const rail = paths.filter((p) => p.mapLayerId === layer && (!p.kind || p.kind === 'rail'))
  const spec = {
    name: args.name,
    color: args.color,
    kind: 'rail',
    geometryKind: 'polyline',
    corner: 24,
    layerId: layer,
    width: common(rail.map((p) => p.width)),
    defaultStationStyleId: stationStyle,
    stations: vertices,
  }
  const details = stops.map((s) => ({
    id: s.id,
    name: s.name,
    lines: (routes.get(s.id) ?? []).map((p) => p.name),
    stationStyleId: s.stationStyleId,
  }))
  return { spec, details, scene, stationStyle, vertices, eligible: totalEligible }
}

export function checkConnector(map: RailMap, pathId: number, plan: ReturnType<typeof planConnector>) {
  const runs = map.inspect({ op: 'pathOutline', id: pathId, limit: 4096 })
  const selected = new Set(plan.details.map((s) => s.id))
  const labels: number[] = [],
    markers: number[] = []
  for (const item of plan.scene.obstacles) {
    if (selected.has(item.id)) continue
    if (item.label && crossesLabel(runs, item.label)) labels.push(item.id)
    const [x, y] = item.pos,
      r = item.radius
    if (crossesLabel(runs, [x - r, y - r, x + r, y + r])) markers.push(item.id)
  }
  return {
    nearbyStations: plan.scene.obstacles.length,
    otherLabelsCrossed: labels.slice(0, 20),
    otherMarkersCrossed: markers.slice(0, 20),
  }
}
