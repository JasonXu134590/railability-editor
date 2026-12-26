import type { Command, Point, RailMap } from '@railability/editor-sdk'
import type { AiToolDefinition } from '../types'
import type { EditorStore } from '@/core/editorStore'
import { inspectLayout, resolveLabels } from './stationLayout'
import { writable } from '../editGroup'

type Anchor = [number, number, number]
type Run = { pathId: number; anchors: Anchor[]; labels?: Anchor[] }
const ref = (id: number) => ({ collection: 'nodes' as const, id })
const same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01
const round = (x: number) => Math.round(x * 10) / 10

/** Interpolate station slots, not raw vertex slots: bend controls do not consume station spacing. */
export function distributeAnchors(stations: boolean[], anchors: Anchor[]) {
  const last = stations.length - 1
  if (!Array.isArray(anchors) || anchors.length < 2 || anchors[0]?.[0] !== 0 || anchors.at(-1)?.[0] !== last)
    throw new Error('Anchor the first and last vertex, including a repeated closing vertex.')
  const points: Point[] = []
  for (const [i, a] of anchors.entries()) {
    if (
      !Array.isArray(a) ||
      a.length !== 3 ||
      !a.every(Number.isFinite) ||
      !Number.isInteger(a[0]) ||
      a[0] < 0 ||
      a[0] > last
    )
      throw new Error('Invalid vertex anchor')
    if (!i) continue
    const [from, x, y] = anchors[i - 1],
      [to, u, v] = a
    const dx = u - x,
      dy = v - y
    if (to <= from || Math.hypot(dx, dy) < 1)
      throw new Error('Anchors must advance in vertex order with distinct positions')
    if (Math.min(Math.abs(dx), Math.abs(dy), Math.abs(Math.abs(dx) - Math.abs(dy))) > 0.5)
      throw new Error('Expected a horizontal, vertical or 45 degree span at vertex ' + to)
    const stops = [from]
    for (let j = from + 1; j < to; j++) if (stations[j]) stops.push(j)
    stops.push(to)
    for (let j = 1; j < stops.length; j++) {
      const l = stops[j - 1],
        r = stops[j]
      for (let k = l; k <= r; k++) {
        const t = (j - 1 + (k - l) / (r - l)) / (stops.length - 1)
        points[k] = [round(x + t * dx), round(y + t * dy)]
      }
    }
  }
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [a, b] = points[i - 1],
      next = points[i + 1]
    if (
      same(points[i], points[i - 1]) ||
      (next &&
        Math.abs((x - a) * (next[1] - y) - (y - b) * (next[0] - x)) < 0.01 &&
        (x - a) * (next[0] - x) + (y - b) * (next[1] - y) < 0)
    )
      throw new Error('Collapsed or reversing span at vertex ' + i)
  }
  return points
}

export function prepareSchematic(map: RailMap, store: EditorStore, input: unknown) {
  if (!Array.isArray(input) || !input.length || input.length > 24) throw new Error('Specify 1–24 connected routes')
  const routes: Run[] = input
  const ids = new Set(routes.map((r) => r.pathId))
  if (ids.size !== routes.length) throw new Error('Duplicate path')
  const suggested = new Map<number, Point>()
  const positions = new Map<number, Point>(),
    labels = new Map<number, Point>()
  const commands: Command[] = []
  const plans = routes.map(({ pathId, anchors, labels: offsets }) => {
    const target = { collection: 'paths' as const, id: pathId }
    const path = map.get(target)
    if (
      !path ||
      !writable(store, target) ||
      (path.kind && path.kind !== 'rail') ||
      (path.geometry?.kind && !['auto', 'polyline'].includes(path.geometry.kind))
    )
      throw new Error('Expected an editable automatic or polyline rail path ' + pathId)
    const nodes = path.nodeIds.map((id) => {
      const n = map.get(ref(id))
      if (!n?.position) throw new Error('Missing vertex ' + id)
      return n
    })
    const points = distributeAnchors(
      nodes.map((n) => !!n.station),
      anchors,
    )
    nodes.forEach((n, i) => {
      const prior = positions.get(n.id)
      if (prior && !same(prior, points[i])) throw new Error('Shared station or loop closure disagrees at node ' + n.id)
      positions.set(n.id, points[i])
      // Use a common side along each straight. Junctions and explicitly placed labels take precedence.
      if (
        n.station &&
        !n.labelLayout &&
        map.connectedPaths(n.id).length === 1 &&
        !map.inspect({ op: 'stationCluster', id: n.id }).clustered
      ) {
        const prev = points[i - 1] ?? points[i],
          next = points[i + 1] ?? points[i]
        const dx = next[0] - prev[0],
          dy = next[1] - prev[1]
        const diagonal = Math.abs(Math.abs(dx) - Math.abs(dy)) < 1
        const offset: Point = diagonal ? [36, dx * dy < 0 ? 32 : -32] : Math.abs(dx) > Math.abs(dy) ? [0, -44] : [42, 0]
        suggested.set(n.id, offset)
      }
    })
    for (const a of offsets ?? []) {
      if (!Array.isArray(a) || a.length !== 3 || !a.every(Number.isFinite) || !nodes[a[0]]?.station)
        throw new Error('Invalid label anchor')
      const id = nodes[a[0]].id
      const prior = labels.get(id)
      if (prior && !same(prior, [a[1], a[2]])) throw new Error('Conflicting label at ' + id)
      labels.set(id, [a[1], a[2]])
    }
    if (path.geometry?.kind !== 'polyline')
      commands.push({
        op: 'put',
        collection: 'paths',
        value: { ...path, geometry: { ...path.geometry, kind: 'polyline', corner: 32 } },
      })
    return { pathId, name: path.name, points }
  })
  const occupied = new Map<string, number>()
  for (const [id, position] of positions) {
    const n = map.get(ref(id))!
    const labelOffset = labels.get(id) ?? suggested.get(id)
    const moved = !same(n.position!, position)
    if (n.station) {
      if (occupied.has(String(position))) throw new Error('Distinct stations coincide at ' + position)
      occupied.set(String(position), id)
      for (const link of map.inspect({ op: 'stationCluster', id }).links) {
        const cluster = map.get({ collection: 'interchanges', id: link })
        if (cluster?.connectionType !== 4) continue
        for (const member of cluster.nodeIds) {
          const other = positions.get(member) ?? map.get(ref(member))?.position
          if (other && Math.hypot(position[0] - other[0], position[1] - other[1]) > 80)
            throw new Error('Separated platforms in cluster ' + link)
        }
      }
    }
    if (!moved && (!labelOffset || same(n.labelOffset ?? [0, 0], labelOffset))) continue
    if (!writable(store, ref(id)) || map.connectedPaths(id).some((p) => !ids.has(p)))
      throw new Error('Locked or shared outside the requested network: ' + id)
    commands.push({
      op: 'put',
      collection: 'nodes',
      value: {
        ...n,
        position: [...position],
        ...(labelOffset ? { labelOffset: [...labelOffset] as [number, number] } : {}),
      },
    })
  }
  return {
    plans,
    commands,
    pathIds: [...ids],
    movableLabels: new Set(
      [...positions.keys()].filter((id) => !labels.has(id) && map.connectedPaths(id).every((p) => ids.has(p))),
    ),
  }
}

const triples = { type: 'array', items: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } } }
export const schematic: AiToolDefinition = {
  name: 'reflow_network',
  mutates: true,
  description:
    'Recompose existing routes together ONLY for requested network redesign. Query vertex indices first. routes: [{pathId,anchors:[[vertexIndex,x,y],...],labels:[[vertexIndex,dx,dy],...]}]. Anchor both ends, bends and shared nodes. Horizontal, vertical or 45 degree spans only. Intermediate stops are evenly spaced. Shared IDs and closing vertices must agree. Keep clustered platforms 32–40 apart. Always shows a before/after confirmation.',
  parameters: {
    type: 'object',
    required: ['routes'],
    properties: {
      routes: {
        type: 'array',
        items: {
          type: 'object',
          required: ['pathId', 'anchors'],
          properties: { pathId: { type: 'integer' }, anchors: triples, labels: triples },
        },
      },
    },
  },
  requiresConfirmation: () => '请确认整网重排，既有车站将移动',
  async execute(args, { store }) {
    const result = await store.perform(async (map) => {
      const { commands, pathIds, movableLabels } = prepareSchematic(map, store, args.routes)
      const before = inspectLayout(map, pathIds)
      if (commands.length) await map.edit(commands)
      const repair = await resolveLabels(map, store, pathIds, undefined, movableLabels)
      const layout = inspectLayout(map, pathIds)
      if (layout.backtracks.length || layout.issueCount > before.issueCount)
        throw new Error('Layout regression. Revise the anchors and retry.')
      return { pathIds, layout, before, steps: Number(!!commands.length) + repair.steps }
    })
    if (!result) throw new Error(store.error.value || 'Could not reflow network')
    return { ok: true, summary: 'Reflowed ' + result.pathIds.length + ' routes', undoSteps: result.steps, data: result }
  },
}
