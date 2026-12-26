import type { Bounds, Command, MapNode, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { writable } from '../editGroup'
import { labelSlots, localObstacles } from './connector'
import { inspectLayout } from './stationLayout'

type Side = 'left' | 'right' | 'above' | 'below'
type Slot = ReturnType<typeof labelSlots>[number] & { side: Side }
const intersects = (a: Bounds, b: Bounds) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

// A bound style lays out the main name and subtitle as a block. Its offset
// translates the block; it is not the gap from the marker to the nearest glyph.
export async function arrangeStyledLabels(
  map: RailMap,
  store: EditorStore,
  ids: number[],
  allowed?: ReadonlySet<number>,
) {
  const paths = ids.map((id) => map.get({ collection: 'paths', id })).filter((p) => p && p.visible !== false)
  const styles = new Set(
    map
      .list('stationStyles', { limit: 500 })
      .items.filter((s) => s.label?.bound && !s.label.lock && (s.label.main || s.label.secondary))
      .map((s) => s.id),
  )
  if (!styles.size) return 0
  const nodes = new Map<number, MapNode>()
  const editable = new Set<number>()
  const neighbours = new Map<number, Set<number>>()
  const fallback = map.getRoot('settings').defaultStationStyleId
  for (const path of paths) {
    if (!path) continue
    path.nodeIds.forEach((id, i) => {
      const target = { collection: 'nodes' as const, id }
      const node = nodes.get(id) ?? map.get(target)
      if (!node?.position) return
      nodes.set(id, node)
      for (const other of [path.nodeIds[i - 1], path.nodeIds[i + 1]]) {
        if (other === undefined || other === id) continue
        if (!neighbours.has(id)) neighbours.set(id, new Set())
        neighbours.get(id)!.add(other)
      }
      if (
        !node.station ||
        node.visible === false ||
        !node.name ||
        node.labelLayout ||
        node.anchor ||
        node.noLeader === false ||
        (allowed && !allowed.has(id))
      )
        return
      const style = node.stationStyleId ?? path.defaultStationStyleId ?? fallback
      if (styles.has(Number(style)) && writable(store, target)) editable.add(id)
    })
  }
  if (!editable.size || editable.size > 600) return 0
  const before = inspectLayout(map, ids)
  const stations = [...nodes.values()].filter(
    (n): n is MapNode & { position: [number, number] } => !!n.station && !!n.position && n.visible !== false,
  )
  const scene = localObstacles(
    map,
    stations,
    paths.filter((p) => !!p),
    [-Infinity, -Infinity, Infinity, Infinity],
  )
  const annotations: Bounds[] = []
  for (const item of map.list('annotations', { limit: 500 }).items) {
    if (!item.text || item.visible === false) continue
    const corners = map.inspect({ op: 'annotationOutline', id: item.id, padding: 4 })
    if (!corners) continue
    const xs = corners.map((p) => p[0]),
      ys = corners.map((p) => p[1])
    annotations.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)])
  }
  const placed = new Map<number, Bounds>()
  const commands: Command[] = []
  // Reserve only the visible name of a shared interchange. All platforms
  // remain physical obstacles even when their names are suppressed.
  const clusters = new Set<number>()
  for (const o of scene.obstacles) {
    const cluster = map.inspect({ op: 'stationCluster', id: o.id })
    if (cluster.clustered) clusters.add(o.id)
    if (
      cluster.links.some((link) => {
        const group = map.get({ collection: 'interchanges', id: link })
        return group?.connectionType === 4 && group.nodeIds.find((id) => nodes.get(id)?.name) !== o.id
      })
    ) {
      o.label = null
      editable.delete(o.id)
    }
    if (!editable.has(o.id) && o.label) placed.set(o.id, o.label)
  }
  const fixed = { ...scene, obstacles: scene.obstacles.map((o) => (editable.has(o.id) ? { ...o, label: null } : o)) }
  const plans = scene.obstacles.flatMap(({ id, pos, label }) => {
    if (!editable.has(id) || !label) return []
    const [x, y] = pos
    const adjacent = [...(neighbours.get(id) ?? [])]
    const diagonal =
      adjacent.length > 0 &&
      adjacent.every((nid) => {
        const p = nodes.get(nid)?.position
        if (!p) return false
        const dx = Math.abs(p[0] - x),
          dy = Math.abs(p[1] - y)
        return Math.min(dx, dy) > 0.77 * Math.max(dx, dy)
      })
    const straight =
      adjacent.length <= 2 &&
      adjacent.every((nid) => {
        const p = nodes.get(nid)?.position
        return p && (Math.abs(p[0] - x) < 1 || Math.abs(p[1] - y) < 1)
      })
    const horizontal =
      adjacent.reduce((sum, nid) => {
        const p = nodes.get(nid)?.position
        return p ? sum + Math.abs(p[0] - x) - Math.abs(p[1] - y) : sum
      }, 0) > 0
    const width = label[2] - label[0],
      height = label[3] - label[1]
    const localText = annotations.filter(
      (b) => b[0] < x + width + 90 && b[2] > x - width - 90 && b[1] < y + height + 90 && b[3] > y - height - 90,
    )
    const slots: Slot[] = labelSlots(id, pos, label, fixed)
      .filter((slot) => !localText.some((b) => intersects(slot.padded, b)))
      .map((slot) => {
        const [l, t, r, b] = slot.box
        const dx = (l + r) / 2 - x,
          dy = (t + b) / 2 - y
        const gx = Math.max(l - x, x - r, 0),
          gy = Math.max(t - y, y - b, 0)
        const gap = Math.hypot(gx, gy)
        const side: Side = gx > gy ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'above' : 'below'
        const aligned = diagonal ? gx > 0 && gy > 0 : horizontal ? Math.abs(dx) < 1 : Math.abs(dy) < 1
        const shift = horizontal ? Math.abs(dx) / width : Math.abs(dy) / height
        const diagonalCorner = gx > 0 && gy > 0
        const score =
          (clusters.has(id) && gap < 21 ? 45 : 0) +
          Math.abs(gap - (diagonalCorner ? 25.46 : 22)) * 2 +
          (aligned ? 0 : straight ? 45 : 12) +
          (diagonalCorner ? 0 : Math.min(shift * 32, 32)) +
          (Math.max(gx, gy) < 16 ? 45 : 0) +
          (side === 'left' || side === 'above' ? 0 : 4) +
          (gap < 16 ? 30 : 0) +
          Math.min(8, Math.hypot(l - label[0], t - label[1]) / 20)
        return { ...slot, score, side }
      })
      .sort((a, b) => a.score - b.score)
    return [{ id, label, slots, adjacent, width }]
  })
  // Reserve scarce positions first. A second pass can align runs after
  // interchange and long-name positions have been decided.
  plans.sort((a, b) => a.slots.length - b.slots.length || b.width - a.width)
  const choices = new Map<number, Slot>()
  for (let pass = 0; pass < 2; pass++)
    for (const plan of plans) {
      let best: Slot | undefined,
        score = Infinity
      for (const slot of plan.slots) {
        if (slot.score >= score) break
        const cost =
          slot.score +
          plan.adjacent.reduce((sum, nid) => {
            const other = choices.get(nid)
            return sum + (other && other.side !== slot.side ? 10 : 0)
          }, 0)
        if (cost >= score) continue
        let blocked = false
        for (const [id, box] of placed)
          if (id !== plan.id && intersects(slot.padded, box)) {
            blocked = true
            break
          }
        if (!blocked) {
          best = slot
          score = cost
        }
      }
      if (best) choices.set(plan.id, best)
      placed.set(plan.id, best?.box ?? plan.label)
    }
  for (const { id, label } of plans) {
    const box = choices.get(id)?.box
    if (!box) continue
    const node = nodes.get(id)!
    for (const axis of [0, 1]) {
      const original = node.labelOffset?.[axis] ?? 0
      const value = Math.round((original + box[axis] - label[axis]) * 100) / 100
      if (Math.abs(original - value) > 0.05)
        commands.push({ op: 'set', target: { collection: 'nodes', id }, field: '/labelOffset/' + axis, value })
    }
  }
  if (!commands.length) return 0
  const beforeInitialRev = map.getInfo().revision
  await map.edit(commands)
  let steps = map.getInfo().revision !== beforeInitialRev ? 1 : 0
  // Core adds direction-dependent clearance for grouped markers. Measure
  // again after the direction is chosen instead of guessing its displacement.
  for (let pass = 0; pass < 2; pass++) {
    const correction: Command[] = []
    for (const id of clusters) {
      const goal = choices.get(id)?.box
      if (!goal) continue
      const actual = map.inspect({ op: 'nodeOutline', id })?.label
      const target = { collection: 'nodes' as const, id }
      const offset = map.get(target)?.labelOffset
      if (!actual || !offset) continue
      for (const axis of [0, 1]) {
        const delta = goal[axis] - actual[axis]
        if (Math.abs(delta) > 0.6)
          correction.push({
            op: 'set',
            target,
            field: '/labelOffset/' + axis,
            value: Math.round((offset[axis] + delta) * 100) / 100,
          })
      }
    }
    if (!correction.length) break
    const beforePassRev = map.getInfo().revision
    await map.edit(correction)
    if (map.getInfo().revision !== beforePassRev) steps++
  }
  const after = inspectLayout(map, ids)
  if (after.issueCount > before.issueCount) {
    for (let i = 0; i < steps; i++) await map.undo()
    return 0
  }
  return steps
}

// Hide automatic callouts only when the rendered text is already close to
// the correct station. Never override an explicit show/hide choice.
export async function tidyLeaders(map: RailMap, store: EditorStore, ids: ReadonlySet<number>) {
  const candidates = [...ids].filter((id) => {
    const node = map.get({ collection: 'nodes', id })
    return (
      node?.station &&
      node.noLeader == null &&
      node.labelOffset &&
      Math.hypot(...node.labelOffset) > 25.45 &&
      writable(store, { collection: 'nodes', id })
    )
  })
  const commands: Command[] = []
  for (let i = 0; i < candidates.length; i += 256) {
    const group = candidates.slice(i, i + 256)
    map.inspect({ op: 'nodeOutlines', ids: group }).forEach((o, j) => {
      if (!o?.label) return
      const [l, t, r, b] = o.label,
        [x, y] = o.position
      const gap = Math.hypot(Math.max(0, l - x, x - r), Math.max(0, t - y, y - b))
      // A transfer group may have one name centered over multiple markers.
      const cluster = map.inspect({ op: 'stationCluster', id: group[j] })
      const nearPlatform = cluster.links.some((link) =>
        map.get({ collection: 'interchanges', id: link })?.nodeIds.some((id) => {
          const p = map.get({ collection: 'nodes', id })?.position
          return p && Math.hypot(Math.max(0, l - p[0], p[0] - r), Math.max(0, t - p[1], p[1] - b)) <= 46
        }),
      )
      if (nearPlatform || gap <= Math.max(46, o.radius + 20))
        commands.push({ op: 'set', target: { collection: 'nodes', id: group[j] }, field: '/leaderMode', value: 'hide' })
    })
  }
  if (!commands.length) return 0
  await map.edit(commands)
  return 1
}
