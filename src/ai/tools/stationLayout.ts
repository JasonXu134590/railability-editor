import { stationFootprint, legendAudit, evaluateAesthetics } from './composition'
import { writable } from '../editGroup'
import { crossesLabel, localObstacles, network, labelSlots } from './connector'
import { countBacktracks } from './loopLayout'
import type { Bounds, Command, MapNode, NewEntity, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import type { AiToolDefinition } from '../types'

function getLine(map: RailMap, id: number) {
  const path = map.get({ collection: 'paths', id })
  if (!path) throw new Error('Unknown path ' + id)
  const nodes = path.nodeIds.map((id) => {
    const node = map.get({ collection: 'nodes', id })
    if (!node?.position) throw new Error('Missing vertex ' + id)
    return node
  })
  return { path, nodes }
}

// Only consecutive, unambiguous station pairs qualify. Never group distant namesakes.
export function corridor(map: RailMap, pathIds: number[]) {
  if (pathIds.length !== 2 || pathIds[0] === pathIds[1]) throw new Error('Specify two distinct pathIds.')
  const [first, second] = pathIds.map((id) => {
    const stations = getLine(map, id).nodes.filter((n) => n.station && n.visible !== false)
    const closed = stations.length > 1 && stations[0].id === stations.at(-1)?.id
    if (closed) stations.pop()
    return { stations, closed }
  })
  const a = first.stations,
    b = second.stations
  const unique = (nodes: MapNode[]) => {
    const names = new Map<string, number>()
    nodes.forEach((n, i) => {
      const name = n.name?.trim()
      if (name) names.set(name, names.has(name) ? -1 : i)
    })
    return names
  }
  const left = unique(a),
    right = unique(b)
  const candidates = a.map((n, i) => {
    const name = n.name?.trim()
    if (!name || left.get(name) !== i) return
    const j = right.get(name) ?? -1
    if (j < 0 || b[j].id === n.id || n.mapLayerId !== b[j].mapLayerId) return
    const dx = n.position![0] - b[j].position![0],
      dy = n.position![1] - b[j].position![1]
    const gap = Math.hypot(dx, dy)
    if (!gap || gap > 80) return
    return { name, nodeIds: [n.id, b[j].id], j, dx, dy, gap }
  })
  return candidates.flatMap((pair, i) => {
    if (!pair) return []
    const adjacent = [i - 1, i + 1].some((index) => {
      const k = first.closed ? (index + a.length) % a.length : index
      const other = candidates[k]
      if (!other) return false
      const distance = Math.abs(pair.j - other.j)
      if (distance !== 1 && !(second.closed && distance === b.length - 1)) return false
      const vx = a[k].position![0] - a[i].position![0],
        vy = a[k].position![1] - a[i].position![1]
      return (
        Math.hypot(vx, vy) > pair.gap &&
        // A diagonal corridor can have tangential drift. Require enough transverse
        // separation instead of requiring an almost exact perpendicular offset.
        Math.abs(vx * pair.dy - vy * pair.dx) >= 0.65 * Math.hypot(vx, vy) * pair.gap &&
        (vx * pair.dy - vy * pair.dx) * (vx * other.dy - vy * other.dx) > 0 &&
        Math.hypot(pair.dx - other.dx, pair.dy - other.dy) < pair.gap / 2
      )
    })
    return adjacent ? [{ name: pair.name, nodeIds: pair.nodeIds, gap: pair.gap }] : []
  })
}

export async function linkStations(
  map: RailMap,
  store: EditorStore,
  args: Record<string, unknown>,
  alignNewPlatforms = false,
) {
  const paths = Array.isArray(args.pathIds) ? args.pathIds.map(Number) : undefined
  const pairs: Record<string, unknown>[] = paths
    ? corridor(map, paths)
    : Array.isArray(args.pairs)
      ? args.pairs
      : [args]
  if (!pairs.length) throw new Error('No matching corridor. Inspect pathIds or provide explicit pairs.')
  const pending: NewEntity<'interchanges'>[] = []
  const commands: Command[] = []
  const existing: number[] = []
  const used = new Set<number>()
  const links = new Map<number, number[]>()
  const members = new Set(pairs.flatMap((p) => (Array.isArray(p?.nodeIds) ? p.nodeIds : [])))
  for (let offset = 0; ;) {
    const page = map.list('interchanges', { offset, limit: 500 })
    for (const link of page.items)
      for (const id of link.nodeIds) {
        if (members.has(id)) links.set(id, [...(links.get(id) ?? []), link.id])
      }
    offset += page.items.length
    if (!page.items.length || offset >= page.total) break
  }
  let clusters = 0
  const clusterMembers: number[][] = []
  for (const pair of pairs) {
    const ids = Array.isArray(pair?.nodeIds) ? [...pair.nodeIds] : undefined
    if (!Array.isArray(ids) || ids.length < 2 || !ids.every(Number.isSafeInteger) || new Set(ids).size !== ids.length)
      throw new Error('Each interchange needs distinct station IDs.')
    const nodes = ids.map((id) => {
      const target = { collection: 'nodes' as const, id }
      const n = map.get(target)
      if (!n?.station || store.isLocked(target)) throw new Error('Invalid or locked station ' + id)
      return n
    })
    const [a, b] = nodes
    const nearby =
      a.position && b.position && Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1]) <= 80
    const kind =
      pair.connectionType ??
      args.connectionType ??
      (paths || (ids.length === 2 && nearby && a.name && a.name === b.name && a.mapLayerId === b.mapLayerId) ? 4 : 0)
    if (typeof kind !== 'number' || ![0, 1, 2, 3, 4].includes(kind) || (kind !== 4 && ids.length !== 2))
      throw new Error('Use connectionType 0–3 for pairs or 4 for a station cluster.')
    const related = [...new Set<number>(ids.flatMap((id) => links.get(id) ?? []))].map((id) =>
      map.get({ collection: 'interchanges', id })!,
    )
    // A script may add platforms one pair at a time. Preserve the original
    // label owner and never silently join two independent clusters.
    let match = related.find((l) => l.nodeIds.length === ids.length && ids.every((id) => l.nodeIds.includes(id)))
    if (args.extendCluster && kind === 4 && pairs.length === 1) {
      const link = related.find((l) => l.connectionType === 4)
      if (link) {
        match = link
        const merged = [...new Set([...link.nodeIds, ...ids])]
        if (merged.length > link.nodeIds.length) {
          if (
            !writable(store, { collection: 'interchanges', id: link.id }) ||
            link.nodeIds.some((id) => store.isLocked({ collection: 'nodes', id }))
          )
            throw new Error('Locked or protected cluster ' + link.id)
          commands.push({ op: 'put', collection: 'interchanges', value: { ...link, nodeIds: merged } })
        }
      }
    }
    if (kind === 4) {
      if (related.some((l) => l !== match && l.connectionType === 4) || ids.some((id) => used.has(id)))
        throw new Error('Overlapping explicit clusters. Inspect existing interchanges first.')
      clusters++
      // Protected stations can be referenced, but never moved or restyled.
      if (
        !match &&
        !writable(store, { collection: 'nodes', id: ids[0] }) &&
        writable(store, { collection: 'nodes', id: ids[1] })
      )
        ids.splice(0, 2, ids[1], ids[0])
      clusterMembers.push(match?.nodeIds ?? ids)
      for (const n of nodes) {
        used.add(n.id)
        if (n.separateCluster && !writable(store, { collection: 'nodes', id: n.id }))
          throw new Error('Station explicitly separated and protected. Use a regular interchange instead: ' + n.id)
        if (n.separateCluster)
          commands.push({ op: 'put', collection: 'nodes', value: { ...n, separateCluster: false } })
      }
    }
    if (match) {
      existing.push(match.id)
      if (match.connectionType !== kind) {
        const target = { collection: 'interchanges' as const, id: match.id }
        if (store.isLocked(target)) throw new Error('Locked interchange ' + match.id)
        commands.push({ op: 'put', collection: 'interchanges', value: { ...match, connectionType: kind } })
      }
    } else {
      pending.push({
        name: String(pair.name ?? a.name ?? ''),
        nodeIds: ids,
        mapLayerId: a.mapLayerId ?? store.layer.value,
        connectionType: kind,
      })
    }
  }
  // Place the whole platform row on the side away from branches at its ends.
  // The first named member owns the Core cluster label.
  if (paths && clusterMembers.length) {
    const lines = paths.map((id) => getLine(map, id))
    const row = new Set(clusterMembers.flat())
    const branches = [0, 0]
    for (const { nodes } of lines) {
      nodes.forEach((node, i) => {
        if (!row.has(node.id)) return
        for (const next of [nodes[i - 1], nodes[i + 1]]) {
          if (!next || row.has(next.id)) continue
          for (const axis of [0, 1]) branches[axis] += Math.sign(next.position![axis] - node.position![axis])
        }
      })
    }
    const secondLine = lines[1].nodes
    const indices = new Map(secondLine.map((n, i) => [n.id, i]))
    for (const ids of clusterMembers) {
      const a = map.get({ collection: 'nodes', id: ids[0] })!.position!
      let b = map.get({ collection: 'nodes', id: ids[1] })!.position!
      // Slide only newly created platforms on straight runs. Project along the
      // line so the capsule is perpendicular without introducing a new bend.
      const index = indices.get(ids[1])
      if (alignNewPlatforms && index !== undefined && index > 0 && index < secondLine.length - 1) {
        const prev = secondLine[index - 1].position!,
          next = secondLine[index + 1].position!
        const dx = next[0] - prev[0],
          dy = next[1] - prev[1],
          len = Math.hypot(dx, dy)
        const along = ((a[0] - b[0]) * dx + (a[1] - b[1]) * dy) / len
        const straight = Math.abs((b[0] - prev[0]) * dy - (b[1] - prev[1]) * dx) < 0.01
        const spacing = Math.min(Math.hypot(b[0] - prev[0], b[1] - prev[1]), Math.hypot(b[0] - next[0], b[1] - next[1]))
        if (straight && Math.abs(along) > 0.1 && Math.abs(along) < spacing * 0.25) {
          b = [b[0] + (along * dx) / len, b[1] + (along * dy) / len]
          b.forEach((value, i) =>
            commands.push({ op: 'set', target: { collection: 'nodes', id: ids[1] }, field: '/position/' + i, value }),
          )
        }
      }
      const horizontalOffset = Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1])
      const axis = horizontalOffset ? 0 : 1
      const side = branches[axis] > 0 ? -1 : 1
      const gap = Math.max(0, (b[axis] - a[axis]) * side)
      const offset = side * (gap + 38)
      const target = { collection: 'nodes' as const, id: ids[0] }
      if (!writable(store, target)) continue
      const current = map.get(target)?.labelOffset
      const xy = horizontalOffset ? [offset, 0] : [0, offset]
      xy.forEach((value, i) => {
        if (current?.[i] !== value) commands.push({ op: 'set', target, field: '/labelOffset/' + i, value })
      })
    }
  }
  const created = pending.length ? await map.createMany('interchanges', pending) : []
  try {
    if (commands.length) await map.edit(commands)
  } catch (e) {
    if (created.length) await map.undo()
    throw e
  }
  const layout = paths ? layoutReport(map, paths) : undefined
  const interchangeIds = [...existing, ...created.map((l) => l.id)]
  return {
    existingIds: existing,
    steps: Number(!!created.length) + Number(!!commands.length),
    summary: `Linked ${pairs.length} interchange(s), ${clusters} station clusters`,
    data: {
      count: pairs.length,
      clusters,
      interchangeIds,
      ...(pairs.length === 1 ? { interchangeId: interchangeIds[0], nodeIds: pairs[0].nodeIds } : {}),
      layout,
    },
  }
}

function pathRuns(map: RailMap, pathIds: number[]) {
  return pathIds.map((id) => ({ id, runs: map.inspect({ op: 'pathOutline', id, limit: 4096 }) }))
}

function readOutlines(map: RailMap, ids: number[]) {
  return Array.from({ length: Math.ceil(ids.length / 256) }, (_, i) =>
    map.inspect({ op: 'nodeOutlines', ids: ids.slice(i * 256, i * 256 + 256) }),
  ).flat()
}

export function inspectLayout(map: RailMap, pathIds: number[], repairIds?: Set<number>) {
  const lines = pathIds.map((id) => getLine(map, id))
  const nodes = new Map(lines.flatMap((l) => l.nodes.map((n) => [n.id, n] as const)))
  const tracks = pathRuns(
    map,
    lines.filter((l) => l.path.visible !== false).map((l) => l.path.id),
  )
  const backtracks = tracks.flatMap(({ id, runs }) => {
    const count = countBacktracks(runs)
    return count ? [{ pathId: id, count }] : []
  })
  const ids = [...nodes.keys()].filter((id) => nodes.get(id)?.station)
  const suppressed = new Set<number>()
  const checked = new Set<number>()
  for (const id of ids) {
    if (!nodes.get(id)?.station) continue
    const state = map.inspect({ op: 'stationCluster', id })
    if (!state.clustered) continue
    for (const link of state.links) {
      if (checked.has(link)) continue
      checked.add(link)
      const group = map.get({ collection: 'interchanges', id: link })
      if (group?.connectionType !== 4 || group.visible === false) continue
      const named = group.nodeIds.filter((id) => {
        const n = nodes.get(id) ?? map.get({ collection: 'nodes', id })
        return n?.station && !n.separateCluster && n.visible !== false && n.name?.trim()
      })
      named.slice(1).forEach((id) => suppressed.add(id))
    }
  }
  const outlines = readOutlines(map, ids)
  const labels: { id: number; box: Bounds }[] = []
  const visualOffsets = new Map<number, [number, number]>()
  const issues: { id: number; name?: string; reason: string; other: number; labelOffset?: [number, number] }[] = []
  const issuesByPath: Record<number, number> = Object.create(null)
  let issueCount = 0
  let leaderCount = 0
  const nodeToPaths = new Map<number, number[]>()
  for (const l of lines) {
    for (const n of l.nodes) {
      if (!n.station) continue
      const arr = nodeToPaths.get(n.id) ?? []
      if (!arr.includes(l.path.id)) arr.push(l.path.id)
      nodeToPaths.set(n.id, arr)
    }
  }
  function report(id: number, reason: string, other: number) {
    issueCount++
    repairIds?.add(id)
    for (const pid of nodeToPaths.get(id) ?? []) {
      issuesByPath[pid] = (issuesByPath[pid] ?? 0) + 1
    }
    if (issues.length < 32) {
      const n = nodes.get(id)
      issues.push({
        id,
        ...(n?.name ? { name: n.name } : {}),
        reason,
        other,
        ...(n?.labelOffset ? { labelOffset: [...n.labelOffset] as [number, number] } : {}),
      })
    }
  }
  outlines.forEach((o, i) => {
    const id = ids[i],
      n = nodes.get(id)!
    if (suppressed.has(id) || !o?.label || !n.station || n.visible === false) return
    if (n.noLeader === false || (n.labelOffset && Math.hypot(...n.labelOffset) > 25.46 && !n.noLeader)) {
      leaderCount++
    }
    const [x, y, r, b] = o.label
    // Style offsets may point to the centre of a wide label. Score the
    // visible gap to its nearest edge, not its typographic origin.
    const [px,py]=n.position!
    visualOffsets.set(id,[Math.max(x,Math.min(r,px))-px,Math.max(y,Math.min(b,py))-py])
    for (const { id: other, box } of labels) {
      if (x < box[2] && r > box[0] && y < box[3] && b > box[1]) report(id, 'labelOverlap', other)
    }
    labels.push({ id, box: o.label })
    for (const track of tracks) {
      if (crossesLabel(track.runs, o.label)) report(id, 'possibleLineThroughLabel', track.id)
    }
  })
  // Readability and composition are independent. A long strip with huge
  // station gaps can have zero label collisions.
  const compositionWarnings: string[] = []
  const positions = [...nodes.values()].filter((n) => n.station && n.visible !== false).map((n) => n.position!)
  if (lines.length >= 2 && positions.length >= 12) {
    const span = (axis: number) => {
      const values = positions.map((p) => p[axis])
      return Math.max(...values) - Math.min(...values)
    }
    const width = span(0),
      height = span(1)
    if (Math.max(width, height) > 2.25 * Math.max(1, Math.min(width, height)))
      compositionWarnings.push('Long narrow network. Consider distributing shared stops around two sides of the loop.')
  }
  for (const { path, nodes } of lines) {
    const stops = nodes.filter((n) => n.station && n.visible !== false)
    if (stops.length < 6) continue
    const gaps = stops
      .slice(1)
      .map((n, i) => ({
        id: n.id,
        length: Math.hypot(n.position![0] - stops[i].position![0], n.position![1] - stops[i].position![1]),
      }))
      .sort((a, b) => a.length - b.length)
    const median = gaps[Math.floor(gaps.length / 2)].length
    if (median > 0 && gaps.at(-1)!.length > median * 2.8)
      compositionWarnings.push(`Path ${path.id}: unusually wide gap before node ${gaps.at(-1)!.id}.`)
  }
  const aesthetics = evaluateAesthetics(
    lines.map(({ path, nodes }) => ({
      id: path.id,
      points: nodes.map((n) => n.position!),
      isStation: nodes.map((n) => !!n.station),
      nodeIds: nodes.map((n) => n.id),
      stationNames: nodes.map((n) => (n.station ? n.name : undefined)),
      labelOffsets: nodes.map((n) => visualOffsets.get(n.id)),
    })),
    {
      labelConflicts: issueCount,
      backtracks: backtracks.reduce((sum, b) => sum + b.count, 0),
    },
  )
  return {
    footprint: stationFootprint(positions),
    aesthetics,
    labelsChecked: labels.length,
    leaderCount,
    issueCount,
    issuesByPath,
    issues,
    backtracks,
    compositionWarnings,
  }
}

// A failed diagnostic must not turn a committed edit into a failed tool
// or lose its undo count.
export function layoutReport(map: RailMap, pathIds: number[]) {
  try {
    const layout = inspectLayout(map, pathIds)
    const corridors = []
    if (pathIds.length <= 6) {
      for (const [i, first] of pathIds.entries())
        for (const second of pathIds.slice(i + 1)) {
          const pairs = corridor(map, [first, second])
          if (pairs.length && pairs.some((p) => !map.inspect({ op: 'stationCluster', id: p.nodeIds[0] }).clustered)) {
            corridors.push({ pathIds: [first, second], matchingStops: pairs.length })
          }
        }
    }
    return corridors.length ? { ...layout, suggestedInterchanges: corridors } : layout
  } catch {
    return { skipped: 'Layout unavailable. Run inspect_label_layout separately.' }
  }
}

export const layoutAudit: AiToolDefinition = {
  name: 'inspect_label_layout',
  description:
    'Check SDK label bounds for overlap and possible crossings of rendered track centerlines on specified paths. other is nodeId for overlap, pathId for crossing. Not a full visual proof.',
  mutates: false,
  parameters: {
    type: 'object',
    required: ['pathIds'],
    properties: { pathIds: { type: 'array', minItems: 1, items: { type: 'integer' } } },
  },
  async execute(args, { store }) {
    const map = store.map.value
    if (!map || !Array.isArray(args.pathIds) || !args.pathIds.length) throw new Error('Map and pathIds required.')
    const ids = [...new Set<number>(args.pathIds)]
    const data = { ...inspectLayout(map, ids), legend: legendAudit(map, ids) }
    return {
      ok: true,
      summary: `Aesthetic ${data.aesthetics.score}/100 (${data.aesthetics.grade}); ${data.issueCount} label conflicts, ${data.aesthetics.nonTransferCrossings} crossings, ${data.backtracks?.length} reversals; ${data.footprint.occupied}/48 cells; ${data.legend.missing.length} missing keys`,
      data,
    }
  },
}

// Corridor-coherent label resolution:
// 1. Group consecutive non-hub stations along straight runs and try flipping the entire run
//    to a uniform side first, preserving cartographic alignment.
// 2. Resolve hubs first, then any remaining individual conflicts within tight proximity bounds.
export async function resolveLabels(
  map: RailMap,
  store: EditorStore,
  pathIds: number[],
  scene?: ReturnType<typeof localObstacles>,
  allowed?: ReadonlySet<number>,
) {
  if (!pathIds.length) throw new Error('Specify pathIds for label repair.')
  const repairIds = new Set<number>()
  const before = inspectLayout(map, pathIds, repairIds)
  if (!before.issues?.length) return { steps: 0, data: before }
  const lines = pathIds.map((id) => getLine(map, id))
  const commands: Command[] = []
  const tracks = pathRuns(map, pathIds)
  const ids = [...new Set(lines.flatMap((l) => l.path.nodeIds))]
  const boxes = new Map(readOutlines(map, ids).map((o, i) => [ids[i], o?.label]))
  const moved = new Set<number>()
  for (const issue of before.issues) {
    if (issue.reason === 'labelOverlap' && !writable(store, { collection: 'nodes', id: issue.id }))
      repairIds.add(issue.other)
  }

  const isSuppressedClusterMember = (id: number) => {
    const clusterState = map.inspect({ op: 'stationCluster', id })
    return clusterState.links.some((link) => {
      const interchange = map.get({ collection: 'interchanges', id: link })
      return (
        interchange?.connectionType === 4 &&
        interchange.nodeIds.find((member) => map.get({ collection: 'nodes', id: member })?.name?.trim()) !== id
      )
    })
  }

  const canEditLabel = (id: number) => {
    if ((allowed && !allowed.has(id)) || moved.has(id)) return false
    const target = { collection: 'nodes' as const, id }
    const node = map.get(target)
    if (!node?.position || !node.station || !writable(store, target)) return false
    return !isSuppressedClusterMember(id)
  }

  const boxFromOffset = (x: number, y: number, w: number, h: number, u: number, v: number): Bounds => {
    const l = x + u - (u < 0 ? w : u === 0 ? w / 2 : 0)
    const t = y + v - (v < 0 ? h : v === 0 ? h / 2 : 0)
    return [l, t, l + w, t + h]
  }

  // Bound station styles may supply their own anchor and baseline even when
  // the raw node has no labelLayout. Use the rendered box for these labels.
  const translated = new Set<number>()
  for (const {nodes} of lines) for (const node of nodes) {
    const box = boxes.get(node.id)
    if (!box || !node.position) continue
    const [u,v] = node.labelOffset ?? [0,-18]
    const expected = boxFromOffset(node.position[0],node.position[1],box[2]-box[0],box[3]-box[1],u,v)
    if (node.labelLayout || (node.labelOffset && Math.hypot(expected[0]-box[0],expected[1]-box[1]) > 9))
      translated.add(node.id)
  }

  const scoreCandidateBox = (id: number, cand: Bounds, members: number[]) => {
    const [l, t, r, b] = cand
    let penalty = 0
    const padded: Bounds = [l - 5, t - 5, r + 5, b + 5]
    if (tracks.some((track) => crossesLabel(track.runs, padded))) penalty += 100
    if (scene) {
      if (scene.tracks.some(({ a, b: end }) => crossesLabel([[a, end]], padded))) penalty += 100
      if (
        scene.obstacles.some((o) => {
          if (o.id === id || boxes.has(o.id)) return false
          const box = o.label
          return box && l < box[2] + 5 && r > box[0] - 5 && t < box[3] + 5 && b > box[1] - 5
        })
      )
        penalty += 80
    }
    for (const [other, box] of boxes) {
      if (!box || other === id || members.includes(other)) continue
      if (l < box[2] + 5 && r > box[0] - 5 && t < box[3] + 5 && b > box[1] - 5) penalty += 80
    }
    return penalty
  }

  // Pass 1: Straight-run uniform side placement (corridor-coherent labeling).
  // If a straight run has conflicting non-hub stations, try placing ALL stations on that run
  // on the same clean side before falling back to per-station overrides.
  for (const { nodes } of lines) {
    const stationIndices = nodes.map((n, i) => (n.station ? i : -1)).filter((i) => i >= 0)
    if (stationIndices.length < 3) continue
    let runStart = 0
    while (runStart < stationIndices.length) {
      let runEnd = runStart
      let refDx = 0,
        refDy = 0
      while (runEnd + 1 < stationIndices.length) {
        const a = nodes[stationIndices[runEnd]].position!
        const b = nodes[stationIndices[runEnd + 1]].position!
        const dx = b[0] - a[0],
          dy = b[1] - a[1]
        const len = Math.hypot(dx, dy)
        if (len < 1) break
        const ux = dx / len,
          uy = dy / len
        if (runEnd === runStart) {
          refDx = ux
          refDy = uy
          runEnd++
        } else if (Math.abs(refDx * ux + refDy * uy) > 0.985) {
          runEnd++
        } else {
          break
        }
      }
      const runStations = stationIndices
        .slice(runStart, runEnd + 1)
        .map((idx) => nodes[idx])
        .filter((n) => map.connectedPaths(n.id).length === 1 && canEditLabel(n.id) && !translated.has(n.id))

      if (runStations.length >= 2 && runStations.some((n) => repairIds.has(n.id))) {
        const isDiag = Math.abs(Math.abs(refDx) - Math.abs(refDy)) < 0.2
        const isHoriz = !isDiag && Math.abs(refDx) >= Math.abs(refDy)
        // Prefer leader-free offsets (<= 24u) first, then 32u, plus alternating top/bottom for dense horizontal runs
        const sideStrategies: Array<{ offsets: (idx: number) => [number, number] }> = isDiag
          ? [
              { offsets: () => [18, refDx * refDy < 0 ? 16 : -16] },
              { offsets: () => [-18, refDx * refDy < 0 ? -16 : 16] },
              { offsets: () => [28, refDx * refDy < 0 ? 24 : -24] },
              { offsets: () => [-28, refDx * refDy < 0 ? -24 : 24] },
            ]
          : isHoriz
            ? [
                { offsets: () => [0, -22] },
                { offsets: () => [0, 22] },
                { offsets: () => [0, -32] },
                { offsets: () => [0, 32] },
                { offsets: (idx) => [0, idx % 2 === 0 ? -22 : 22] },
                { offsets: (idx) => [0, idx % 2 === 0 ? 22 : -22] },
              ]
            : [
                { offsets: () => [22, 0] },
                { offsets: () => [-22, 0] },
                { offsets: () => [32, 0] },
                { offsets: () => [-32, 0] },
              ]

        let bestPlan:
          | { cleanCount: number; score: number; applied: Map<number, { offset: [number, number]; box: Bounds }> }
          | undefined
        for (const strat of sideStrategies) {
          let totalPenalty = 0
          const trialBoxes = new Map<number, { offset: [number, number]; box: Bounds; ownPen: number }>()
          const runSet = new Set(runStations.map((s) => s.id))
          runStations.forEach((st, idx) => {
            const bounds = boxes.get(st.id)
            if (!bounds) return
            const w = bounds[2] - bounds[0],
              h = bounds[3] - bounds[1]
            const off = strat.offsets(idx)
            const cand = boxFromOffset(st.position![0], st.position![1], w, h, off[0], off[1])
            const ownPen = scoreCandidateBox(st.id, cand, [...runSet])
            trialBoxes.set(st.id, { offset: off, box: cand, ownPen })
            totalPenalty += ownPen
          })
          // Check pairwise overlap within the run itself
          const placed = [...trialBoxes.entries()]
          for (let i = 0; i < placed.length; i++) {
            const [idA, a] = placed[i]
            for (let j = i + 1; j < placed.length; j++) {
              const [idB, b] = placed[j]
              if (a.box[0] < b.box[2] + 4 && a.box[2] > b.box[0] - 4 && a.box[1] < b.box[3] + 4 && a.box[3] > b.box[1] - 4) {
                totalPenalty += 80
                trialBoxes.get(idA)!.ownPen += 80
                trialBoxes.get(idB)!.ownPen += 80
              }
            }
          }
          const applied = new Map<number, { offset: [number, number]; box: Bounds }>()
          for (const [id, entry] of trialBoxes) {
            if (entry.ownPen === 0) applied.set(id, { offset: entry.offset, box: entry.box })
          }
          if (
            !bestPlan ||
            applied.size > bestPlan.cleanCount ||
            (applied.size === bestPlan.cleanCount && totalPenalty < bestPlan.score)
          ) {
            bestPlan = { cleanCount: applied.size, score: totalPenalty, applied }
          }
          if (totalPenalty === 0) break
        }
        // Apply all collision-free stations in the run (even if 1-2 stations near a hub still need Pass 2)
        if (bestPlan && bestPlan.applied.size >= Math.max(2, Math.ceil(runStations.length * 0.6))) {
          for (const [stId, { offset, box }] of bestPlan.applied) {
            const target = { collection: 'nodes' as const, id: stId }
            offset.forEach((value, i) => commands.push({ op: 'set', target, field: '/labelOffset/' + i, value }))
            boxes.set(stId, box)
            moved.add(stId)
            repairIds.delete(stId)
          }
        }
      }
      runStart = Math.max(runStart + 1, runEnd)
    }
  }

  // Pass 2: Prioritize hubs (multi-line interchanges) before regular stations for remaining conflicts
  const orderedRepairIds = [...repairIds].sort((a, b) => map.connectedPaths(b).length - map.connectedPaths(a).length)
  for (const id of orderedRepairIds) {
    const target = { collection: 'nodes' as const, id }
    const node = map.get(target)
    if (!canEditLabel(id) || !node?.position) continue
    if (translated.has(id) && !scene) {
      const { stations, paths } = network(map)
      scene = localObstacles(map, stations, paths, [-Infinity, -Infinity, Infinity, Infinity])
    }
    const [x, y] = node.position
    if (scene && translated.has(id)) {
      const box = boxes.get(id)
      if (!box) continue
      const best = labelSlots(id, node.position, box, scene, boxes).find(
        (slot) => !tracks.some((t) => crossesLabel(t.runs, slot.padded)),
      )?.box
      if (best) {
        boxes.set(id, best)
        // A style baseline can put the offset endpoint inside the text. Leaders
        // are misleading when the rendered edge is already adjacent to the marker.
        const distance = Math.hypot(Math.max(0,best[0]-x,x-best[2]),Math.max(0,best[1]-y,y-best[3]))
        if (node.noLeader === undefined && (distance <= 32 || !node.labelLayout)) commands.push({op:'set',target,field:'/leaderMode',value:'hide'})
        for (const i of [0, 1])
          commands.push({
            op: 'set',
            target,
            field: '/labelOffset/' + i,
            value: (node.labelOffset?.[i] ?? 0) + best[i] - box[i],
          })
        moved.add(id)
      }
      continue
    }
    const cluster = map.inspect({ op: 'stationCluster', id })
    if (cluster.clustered && !cluster.links.length) continue
    const members = cluster.links.flatMap((link) => map.get({ collection: 'interchanges', id: link })?.nodeIds ?? [])
    const platforms = members.map((member) => map.get({ collection: 'nodes', id: member })?.position)
    const clearance = (axis: number, side: number) =>
      24 + Math.max(0, ...platforms.map((p) => (p ? side * (p[axis] - node.position![axis]) : 0)))
    const directions: [number, number][] = [
      [clearance(0, 1), 0],
      [-clearance(0, -1), 0],
      [0, -clearance(1, -1)],
      [0, clearance(1, 1)],
    ]
    // Hub angular-gap sector search: find the widest open angular gap between incident tracks
    const incidentAngles: number[] = []
    for (const { nodes } of lines) {
      nodes.forEach((n, i) => {
        if (n.id !== id) return
        for (const next of [nodes[i - 1], nodes[i + 1]]) {
          if (!next?.position) continue
          const dx = next.position[0] - x,
            dy = next.position[1] - y
          if (Math.hypot(dx, dy) > 1) incidentAngles.push(Math.atan2(dy, dx))
        }
      })
    }
    if (incidentAngles.length >= 2) {
      incidentAngles.sort((a, b) => a - b)
      let bestGap = -1
      let bestMid = -Math.PI / 2
      for (let i = 0; i < incidentAngles.length; i++) {
        const a = incidentAngles[i]
        const b = i + 1 < incidentAngles.length ? incidentAngles[i + 1] : incidentAngles[0] + Math.PI * 2
        const gap = b - a
        if (gap > bestGap) {
          bestGap = gap
          bestMid = a + gap / 2
        }
      }
      for (const r of [22, 30, 42]) {
        directions.unshift([Math.round(Math.cos(bestMid) * r), Math.round(Math.sin(bestMid) * r)])
      }
    }
    if (scene || allowed) {
      // Prefer leader-free offsets (<=24u) first, then tight-to-moderate offsets
      for (const gap of [18, 22, 28, 38, 52]) {
        for (const dx of [-1, 0, 1])
          for (const dy of [-1, 0, 1]) {
            if (dx || dy) directions.push([dx * gap, dy * gap])
          }
      }
    }
    const scores = directions.map(([u, v]) => Math.hypot(u, v) / 14)
    for (const { nodes } of lines) {
      nodes.forEach((n, i) => {
        if (n.id !== id) return
        for (const next of [nodes[i - 1], nodes[i + 1]]) {
          if (!next?.position) continue
          const dx = next.position[0] - x,
            dy = next.position[1] - y
          directions.forEach(([u, v], j) => {
            const dot = dx * u + dy * v
            if (dot > 0) scores[j] += 10
            else if (dot < 0) scores[j] += 1
          })
        }
      })
    }
    const bounds = boxes.get(id)
    if (!bounds) continue
    const w = bounds[2] - bounds[0],
      h = bounds[3] - bounds[1]
    const candidates: Bounds[] = []
    directions.forEach(([u, v], i) => {
      const cand = boxFromOffset(x, y, w, h, u, v)
      candidates.push(cand)
      scores[i] += scoreCandidateBox(id, cand, members)
    })
    const current = node.labelOffset ?? [0, -18]
    directions.forEach(([u, v], i) => {
      if (current[0] * u + current[1] * v > 0) scores[i] += 3
    })
    const bestIdx = scores.indexOf(Math.min(...scores))
    let offset = directions[bestIdx]
    let bestBox = candidates[bestIdx]
    // If every tight slot (<= 52u) still collides with an SDK track/label, try a bounded outer fallback for this station only
    if (scores[bestIdx] >= 80 && (scene || allowed)) {
      let bestFallbackScore = scores[bestIdx]
      for (const gap of [68, 84, 104]) {
        for (const dx of [-1, 0, 1]) {
          for (const dy of [-1, 0, 1]) {
            if (!dx && !dy) continue
            const u = dx * gap,
              v = dy * gap
            const cand = boxFromOffset(x, y, w, h, u, v)
            const sc = Math.hypot(u, v) / 14 + scoreCandidateBox(id, cand, members)
            if (sc < bestFallbackScore) {
              bestFallbackScore = sc
              offset = [u, v]
              bestBox = cand
            }
          }
        }
        if (bestFallbackScore < 80) break
      }
    }
    boxes.set(id, bestBox)
    offset.forEach((value, i) => commands.push({ op: 'set', target, field: '/labelOffset/' + i, value }))
    moved.add(id)
  }
  if (!commands.length) return { steps: 0, data: before }
  await map.edit(commands)
  try {
    const after = inspectLayout(map, pathIds)
    if (after.issueCount !== undefined && after.issueCount < before.issueCount!) {
      return { steps: 1, data: { ...after, adjusted: [...moved] } }
    }
  } catch (err) {
    await map.undo()
    throw err
  }
  await map.undo()
  return { steps: 0, data: before }
}

const LABEL_DISTANCES = { tight: 22, normal: 32, far: 44 } as const

export const arrangeLabelsTool: AiToolDefinition = {
  name: 'arrange_station_labels',
  mutates: true,
  description:
    'High-level station label layout tool. Arrange station labels cleanly by route, sub-range (fromStation..toStation), or nodeIds without hand-computing raw [dx, dy] offsets. Supports uniform side placement (top/bottom/left/right/outside/inside/alternate/auto), horizontal/vertical text orientation, leader-free tight distance (default 22u, below Core\'s 25.45u leader-line threshold), batch labelScale (0.5–1.5), noLeader toggle, and optional multi-strategy collision autoResolve.',
  parameters: {
    type: 'object',
    properties: {
      pathIds: {
        type: 'array',
        items: { type: 'integer' },
        description: 'Target rail path IDs whose station labels should be arranged.',
      },
      nodeIds: {
        type: 'array',
        items: { type: 'integer' },
        description: 'Optional specific station node IDs (alternative or refinement to pathIds).',
      },
      fromStation: {
        type: 'string',
        description: 'Optional starting station name when arranging a sub-segment of a single path.',
      },
      toStation: {
        type: 'string',
        description: 'Optional ending station name when arranging a sub-segment of a single path.',
      },
      side: {
        type: 'string',
        enum: ['top', 'bottom', 'left', 'right', 'outside', 'inside', 'alternate', 'auto'],
        description: 'Desired label placement side. "alternate" alternates top/bottom or left/right along a run; "auto" runs smart collision resolution.',
      },
      orientation: {
        type: 'string',
        enum: ['horizontal', 'vertical'],
        description: 'Set station text orientation ("vertical" is ideal for dense horizontal lines).',
      },
      distance: {
        type: 'string',
        enum: ['tight', 'normal', 'far'],
        description: 'Offset distance: "tight" (22u, no grey leader line, default), "normal" (32u), or "far" (44u).',
      },
      labelScale: {
        type: 'number',
        minimum: 0.5,
        maximum: 1.5,
        description: 'Batch scale factor for station label font size (e.g. 0.85 for dense hubs).',
      },
      noLeader: {
        type: 'boolean',
        description: 'If true, suppresses grey leader lines when labels are placed further than 25u.',
      },
      autoResolve: {
        type: 'boolean',
        description: 'Run automatic collision resolution after applying settings (default true when side is "auto").',
      },
    },
    additionalProperties: false,
  },
  async execute(args, { store }) {
    const rawPathIds = Array.isArray(args.pathIds) ? [...new Set<number>(args.pathIds.map(Number).filter(Number.isInteger))] : []
    const rawNodeIds = Array.isArray(args.nodeIds) ? [...new Set<number>(args.nodeIds.map(Number).filter(Number.isInteger))] : []
    if (!rawPathIds.length && !rawNodeIds.length) {
      return { ok: false, error: 'Provide at least one pathId or nodeId.', summary: 'No targets provided' }
    }

    const side = typeof args.side === 'string' ? args.side : undefined
    const orientation = args.orientation === 'horizontal' || args.orientation === 'vertical' ? args.orientation : undefined
    const distKey = args.distance === 'normal' || args.distance === 'far' ? args.distance : 'tight'
    const gap = LABEL_DISTANCES[distKey]
    const labelScale =
      typeof args.labelScale === 'number' && Number.isFinite(args.labelScale)
        ? Math.max(0.5, Math.min(1.5, args.labelScale))
        : undefined
    const noLeader = typeof args.noLeader === 'boolean' ? args.noLeader : undefined
    const autoResolve = typeof args.autoResolve === 'boolean' ? args.autoResolve : side === 'auto'

    let steps = 0
    const data = await store.perform(async (map) => {
      const targetNodeIds: number[] = []
      const seen = new Set<number>()
      const auditPathIds = new Set<number>(rawPathIds)

      // Compute network centroid for outside/inside ring placement
      const allPositions: [number, number][] = []
      const lineEntries = rawPathIds.map((pid) => getLine(map, pid))
      for (const l of lineEntries) {
        for (const n of l.nodes) if (n.station && n.position) allPositions.push([n.position[0], n.position[1]])
      }
      const cx = allPositions.length ? allPositions.reduce((s, p) => s + p[0], 0) / allPositions.length : 0
      const cy = allPositions.length ? allPositions.reduce((s, p) => s + p[1], 0) / allPositions.length : 0

      const commands: Command[] = []
      const applyToStation = (node: MapNode, idx: number, tangentDx: number, tangentDy: number) => {
        if (!node.station || !node.position || seen.has(node.id)) return
        const target = { collection: 'nodes' as const, id: node.id }
        if (!writable(store, target)) return
        seen.add(node.id)
        targetNodeIds.push(node.id)

        if (side && side !== 'auto') {
          let off: [number, number] = [0, -gap]
          if (side === 'top') off = [0, -gap]
          else if (side === 'bottom') off = [0, gap]
          else if (side === 'left') off = [-gap, 0]
          else if (side === 'right') off = [gap, 0]
          else if (side === 'alternate') {
            const horiz = Math.abs(tangentDx) >= Math.abs(tangentDy)
            off = horiz ? [0, idx % 2 === 0 ? -gap : gap] : [idx % 2 === 0 ? gap : -gap, 0]
          } else if (side === 'outside' || side === 'inside') {
            const dir = side === 'outside' ? 1 : -1
            const ox = (node.position[0] - cx) * dir
            const oy = (node.position[1] - cy) * dir
            const horiz = Math.abs(tangentDx) >= Math.abs(tangentDy)
            off = horiz ? [0, oy >= 0 ? gap : -gap] : [ox >= 0 ? gap : -gap, 0]
          }
          off.forEach((value, i) => commands.push({ op: 'set', target, field: '/labelOffset/' + i, value }))
        }
        if (orientation) {
          commands.push({ op: 'set', target, field: '/labelOrientation', value: orientation })
        }
        if (labelScale !== undefined) {
          commands.push({ op: 'set', target, field: '/labelScale', value: labelScale })
        }
        if (noLeader !== undefined) {
          commands.push({ op: 'set', target, field: '/leaderMode', value: noLeader ? 'hide' : 'show' })
        }
      }

      const fromName = typeof args.fromStation === 'string' ? args.fromStation.trim() : ''
      const toName = typeof args.toStation === 'string' ? args.toStation.trim() : ''
      const filterNodeSet = rawNodeIds.length ? new Set(rawNodeIds) : undefined

      for (const { nodes } of lineEntries) {
        const stations = nodes.filter((n) => n.station && n.position)
        let startIdx = 0
        let endIdx = stations.length - 1
        if (lineEntries.length === 1 && (fromName || toName)) {
          const iFrom = fromName ? stations.findIndex((s) => s.name?.trim() === fromName) : 0
          const iTo = toName ? stations.findIndex((s) => s.name?.trim() === toName) : stations.length - 1
          if (iFrom >= 0 && iTo >= 0) {
            startIdx = Math.min(iFrom, iTo)
            endIdx = Math.max(iFrom, iTo)
          }
        }
        for (let i = startIdx; i <= endIdx; i++) {
          const st = stations[i]
          if (filterNodeSet && !filterNodeSet.has(st.id)) continue
          const prev = stations[Math.max(0, i - 1)].position!
          const next = stations[Math.min(stations.length - 1, i + 1)].position!
          applyToStation(st, i - startIdx, next[0] - prev[0], next[1] - prev[1])
        }
      }

      if (rawNodeIds.length && !rawPathIds.length) {
        for (let i = 0; i < rawNodeIds.length; i++) {
          const nid = rawNodeIds[i]
          const node = map.get({ collection: 'nodes', id: nid })
          if (!node?.station || !node.position) continue
          for (const pid of map.connectedPaths(nid)) auditPathIds.add(pid)
          applyToStation(node, i, 1, 0)
        }
      }

      if (commands.length) {
        await map.edit(commands)
        steps++
      }

      const auditIds = [...auditPathIds]
      if (autoResolve && auditIds.length) {
        const allowedSet = targetNodeIds.length ? new Set(targetNodeIds) : undefined
        for (let pass = 0; pass < 2; pass++) {
          const res = await resolveLabels(map, store, auditIds, undefined, allowedSet)
          if (!res.steps) break
          steps += res.steps
        }
      }

      const layout = auditIds.length ? inspectLayout(map, auditIds) : undefined
      return {
        updatedStations: targetNodeIds.length,
        pathIds: auditIds,
        layout,
      }
    })

    if (!data) {
      return { ok: false, error: store.error.value || 'Failed to arrange station labels.', summary: 'Label arrangement failed' }
    }
    const issues = data.layout?.issueCount ?? 0
    const leaders = data.layout?.leaderCount ?? 0
    return {
      ok: true,
      undoSteps: steps,
      summary: `Arranged ${data.updatedStations} station label(s) (${issues} remaining conflicts, ${leaders} leader lines)`,
      data,
    }
  },
}
