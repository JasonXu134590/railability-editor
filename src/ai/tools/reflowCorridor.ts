import type { Command, NewEntity, Point, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { planRingCorridor } from './ringCorridor'
import { layoutReport, linkStations, resolveLabels } from './stationLayout'

// Keep the original path IDs, vertex order and existing control nodes. Insert
// missing bends in descending index order so the original indices remain valid.
export function prepareReflow(map: RailMap, store: EditorStore, pathIds: number[]) {
  if (pathIds.length !== 2 || pathIds[0] === pathIds[1])
    throw new Error('Specify one through line and one closed ring.')
  const paths = pathIds.map((id) => {
    const target = { collection: 'paths' as const, id }
    const path = map.get(target)
    if (!path || store.isLocked(target) || (path.kind && path.kind !== 'rail'))
      throw new Error('Expected two editable rail paths.')
    const nodes = path.nodeIds.map((nodeId) => {
      const ref = { collection: 'nodes' as const, id: nodeId }
      const n = map.get(ref)
      if (!n?.position || store.isLocked(ref) || map.connectedPaths(nodeId).some((p) => p !== id))
        throw new Error('Shared, locked or missing vertex. Reflow requires independent platforms.')
      return n
    })
    if (!nodes[0]?.station || !nodes.at(-1)?.station) throw new Error('Both routes must start and finish at a station.')
    return { path, nodes, stations: nodes.filter((n) => n.station) }
  })
  const specs = paths.map((p) => ({ stations: p.stations }))
  const template = planRingCorridor(specs)
  const anchor = template.common[0].name
  const position = paths[template.through].stations.find((n) => n.name === anchor)!.position!
  const reference = template.plans[template.through].find((n) => n.name === anchor)!.position
  const origin: Point = [position[0] - reference[0], position[1] - reference[1]]
  const { plans, common, through, loop } = planRingCorridor(specs, origin)
  const commands: Command[] = []
  const missing: { path: number; index: number; vertex: NewEntity<'nodes'> }[] = []
  for (const [i, { path, nodes }] of paths.entries()) {
    const points = plans[i]
    const start = points.findIndex((p) => p.name === nodes[0].name)
    if (start < 0) throw new Error('Could not match starting station.')
    const ordered = [...points.slice(start), ...points.slice(0, start)]
    if (i === loop) ordered.push(ordered[0])
    if (path.geometry?.kind && !['auto', 'polyline'].includes(path.geometry.kind))
      throw new Error('Reflow requires automatic or polyline geometry.')
    if (path.geometry?.kind !== 'polyline')
      commands.push({
        op: 'put',
        collection: 'paths',
        value: { ...path, geometry: { ...path.geometry, kind: 'polyline', corner: 32 } },
      })
    let j = 0
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k],
        planned = ordered[j]
      if (!n.station || !planned || planned.name !== n.name) throw new Error('Station order mismatch.')
      if (k === 0 || n.id !== nodes[0].id)
        commands.push({
          op: 'put',
          collection: 'nodes',
          value: {
            ...n,
            position: [...planned.position],
            labelOffset: planned.labelOffset ? [...planned.labelOffset] : n.labelOffset,
          },
        })
      if (k === nodes.length - 1) break
      let end = k + 1
      while (end < nodes.length && !nodes[end].station) end++
      const bends: Point[] = []
      j++
      while (j < ordered.length && !ordered[j].name) bends.push(ordered[j++].position)
      if (!ordered[j]) throw new Error('Missing endpoint.')
      const existing = end - k - 1
      // Extra control nodes subdivide the longest straight segment.
      while (bends.length < existing) {
        const chain = [planned.position, ...bends, ordered[j].position]
        let longest = 0,
          at = 0
        for (let m = 1; m < chain.length; m++) {
          const length = Math.hypot(chain[m][0] - chain[m - 1][0], chain[m][1] - chain[m - 1][1])
          if (length > longest) {
            longest = length
            at = m - 1
          }
        }
        bends.splice(at, 0, [(chain[at][0] + chain[at + 1][0]) / 2, (chain[at][1] + chain[at + 1][1]) / 2])
      }
      bends.forEach((point, m) => {
        if (m < existing)
          commands.push({ op: 'put', collection: 'nodes', value: { ...nodes[k + m + 1], position: [...point] } })
        else
          missing.push({
            path: path.id,
            index: end,
            vertex: { station: false, position: [...point], mapLayerId: path.mapLayerId },
          })
      })
      k = end - 1
    }
  }
  const pairs = common.map(({ name }) => ({
    name,
    connectionType: 4,
    nodeIds: [through, loop].map((i) => paths[i].stations.find((n) => n.name === name)!.id),
  }))
  return { plans, loop, commands, missing, pairs }
}

export async function reflowCorridor(map: RailMap, store: EditorStore, pathIds: number[]) {
  const { commands, missing, pairs } = prepareReflow(map, store, pathIds)
  let steps = 0
  try {
    if (missing.length) {
      const created = await map.createMany(
        'nodes',
        missing.map((m) => m.vertex),
      )
      steps++
      for (let i = missing.length - 1; i >= 0; i--) {
        const { path, index } = missing[i]
        commands.push({ op: 'insertPathNode', path, index, node: created[i].id })
      }
    }
    await map.edit(commands)
    steps++
    const linked = await linkStations(map, store, { pairs })
    steps += linked.steps
    const resolved = await resolveLabels(map, store, pathIds)
    steps += resolved.steps
    return {
      steps,
      data: { pathIds, clusters: pairs.length, addedBends: missing.length, layout: layoutReport(map, pathIds) },
    }
  } catch (error) {
    for (let i = 0; i < steps; i++) await map.undo()
    throw error
  }
}
