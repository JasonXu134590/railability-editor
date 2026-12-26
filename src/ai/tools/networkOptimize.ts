import type { Command, Point, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { writable } from '../editGroup'
import type { AiToolDefinition } from '../types'
import { inspectLayout, resolveLabels } from './stationLayout'
import { solveNetworkCandidates, type LineOrientationHint, type NetworkLayoutHints, type SolverLineInput } from './octilinearSolver'
import { strategies } from './networkPlan'

type Mode = 'auto' | 'straighten' | 'align' | 'expand' | 'compact' | 'relayout' | 'labels'
export interface RelayoutOptions {
  hints?: NetworkLayoutHints
  lineOrientations?: Record<string, LineOrientationHint>
}

export async function optimizeNetwork(
  map: RailMap,
  store: EditorStore,
  ids: number[],
  mode: Mode,
  focus?: number,
  allowed?: Set<number>,
  relayout?: RelayoutOptions,
) {
  const lines = ids.map((id) => {
    const path = map.get({ collection: 'paths', id })
    if (!path || (path.kind && path.kind !== 'rail')) throw Error('Expected rail paths')
    return path.nodeIds
  })
  const nodes = new Map(
    [...new Set(lines.flat())].map((id) => {
      const node = map.get({ collection: 'nodes', id })
      if (!node?.position) throw Error('Missing vertex')
      return [id, node] as const
    }),
  )
  if (focus !== undefined && !nodes.has(focus)) throw Error('Focus must be on the selected routes')
  const before = inspectLayout(map, ids)
  let current = before,
    steps = 0
  const pos = (id: number) => nodes.get(id)!.position!
  const editable = (id: number) =>
    (!allowed || allowed.has(id)) &&
    writable(store, { collection: 'nodes', id }) &&
    map.connectedPaths(id).every((p) => ids.includes(p) && writable(store, { collection: 'paths', id: p })) &&
    !map.inspect({ op: 'stationCluster', id }).clustered
  const proposals: Map<number, Point>[] = []
  if (mode === 'straighten' || mode === 'align' || mode === 'auto') {
    const move = new Map<number, Point>()
    for (const line of lines) {
      const a = pos(line[0]),
        b = pos(line.at(-1)!)
      if (a === b) continue
      const axis = Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1]) ? 1 : 0
      const levels = line.map((id) => pos(id)[axis]).sort((a, b) => a - b)
      const level = levels[Math.floor(levels.length / 2)]
      for (const [i, id] of line.entries()) {
        if (!editable(id) || map.connectedPaths(id).length > 1) continue
        const [x, y] = pos(id)
        if (mode === 'align') move.set(id, axis ? [x, level] : [level, y])
        else if (i > 0 && i < line.length - 1) {
          const prev = pos(line[i - 1]),
            next = pos(line[i + 1])
          if (prev[0] === next[0] || prev[1] === next[1] || Math.abs(prev[0] - next[0]) === Math.abs(prev[1] - next[1]))
            move.set(id, [(prev[0] + next[0]) / 2, (prev[1] + next[1]) / 2])
        }
      }
    }
    if (move.size) proposals.push(move)
  }
  if (mode === 'compact') {
    // Non-uniform peripheral compaction: pull overly long unshared terminal arms inward toward the core
    const allPos = [...nodes.values()].map((n) => n.position!)
    const cx = allPos.reduce((s, p) => s + p[0], 0) / Math.max(1, allPos.length)
    const cy = allPos.reduce((s, p) => s + p[1], 0) / Math.max(1, allPos.length)
    const radii = allPos.map((p) => Math.hypot(p[0] - cx, p[1] - cy)).sort((a, b) => a - b)
    const coreR = radii[Math.floor(radii.length * 0.65)] || 300
    for (const factor of [0.78, 0.68]) {
      const proposal = new Map<number, Point>()
      for (const [id, node] of nodes) {
        if (!editable(id) || map.connectedPaths(id).length > 1) continue
        const [x, y] = node.position!
        const r = Math.hypot(x - cx, y - cy)
        if (r <= coreR) continue
        const newR = coreR + (r - coreR) * factor
        const ratio = newR / r
        proposal.set(id, [Math.round((cx + (x - cx) * ratio) * 10) / 10, Math.round((cy + (y - cy) * ratio) * 10) / 10])
      }
      if (proposal.size) proposals.push(proposal)
    }
  }
  if (mode === 'relayout') {
    // In-place constraint-driven re-solve: extract existing topology, re-run global octilinear solver,
    // and move existing editable station nodes in place (preserving IDs, styles, and external anchors).
    const fixedStations: Record<string, Point> = Object.create(null)
    const solverLines: SolverLineInput[] = []
    const lineStationIds: number[][] = []
    let valid = true
    for (const pathId of ids) {
      const path = map.get({ collection: 'paths', id: pathId })!
      const rawStations = path.nodeIds
        .map((nid) => ({ id: nid, node: nodes.get(nid)! }))
        .filter((item) => item.node.station && item.node.name?.trim())
      const closed = rawStations.length >= 4 && rawStations[0].id === rawStations.at(-1)!.id
      const stops = closed ? rawStations.slice(0, -1) : rawStations
      if (stops.length < 2) {
        valid = false
        break
      }
      const uniqueNames = new Set(stops.map((s) => s.node.name!.trim()))
      if (uniqueNames.size !== stops.length) {
        valid = false
        break
      }
      lineStationIds.push(stops.map((s) => s.id))
      for (const s of stops) {
        if (!editable(s.id)) {
          fixedStations[s.node.name!.trim()] = [...s.node.position!]
        }
      }
      const orient = relayout?.lineOrientations?.[path.name || ''] ?? relayout?.lineOrientations?.[String(pathId)]
      solverLines.push({
        name: path.name || `Path ${pathId}`,
        color: path.color,
        closed,
        orientation: orient,
        stations: stops.map((s) => ({
          name: s.node.name!.trim(),
          secondaryName: s.node.secondaryName,
        })),
      })
    }
    if (valid && solverLines.length > 0) {
      const runRelayout = (hints?: NetworkLayoutHints) =>
        solveNetworkCandidates({
          lines: solverLines,
          hints: {
            ...hints,
            fixedStations: Object.keys(fixedStations).length ? fixedStations : undefined,
          },
        })[0]
      let solved: ReturnType<typeof runRelayout> | undefined
      try {
        solved = runRelayout(relayout?.hints)
      } catch {
        // Auto-fallback to strategy: 'auto' if caller passed e.g. 'geographic' without geo data or 'grid' on non-grid topology
        if (relayout?.hints?.strategy && relayout.hints.strategy !== 'auto') {
          try {
            solved = runRelayout({ ...relayout.hints, strategy: 'auto' })
          } catch {
            /* Fallback cleanly if topology still cannot be re-solved in place. */
          }
        }
      }
      if (solved) {
        const proposal = new Map<number, Point>()
        for (let li = 0; li < solved.lines.length; li++) {
          const solvedStops = solved.lines[li].vertices.filter((v) => v.station)
          const origIds = lineStationIds[li]
          for (let si = 0; si < origIds.length && si < solvedStops.length; si++) {
            const nid = origIds[si]
            if (editable(nid) && !proposal.has(nid)) {
              proposal.set(nid, [...solvedStops[si].position])
            }
          }
        }
        if (proposal.size) proposals.push(proposal)
      }
    }
  }
  const hub = focus ?? before.issues[0]?.id
  if (
    (mode === 'expand' || mode === 'auto') &&
    hub !== undefined &&
    [...nodes.keys()].every((id) => id === hub || editable(id))
  ) {
    const [cx, cy] = pos(hub)
    for (const factor of [1.2, 1.5]) {
      const proposal = new Map<number, Point>()
      for (const id of nodes.keys())
        if (id !== hub) {
          const [x, y] = pos(id)
          proposal.set(id, [cx + (x - cx) * factor, cy + (y - cy) * factor])
        }
      proposals.push(proposal)
    }
  }
  try {
    for (const proposal of proposals) {
      const commands: Command[] = []
      const point = (id: number) => proposal.get(id) ?? pos(id)
      if (
        lines.some((l) =>
          l.some((id, i) => i && Math.hypot(point(id)[0] - point(l[i - 1])[0], point(id)[1] - point(l[i - 1])[1]) < 5),
        )
      )
        continue
      for (const [id, p] of proposal)
        p.forEach((value, i) => {
          if (value !== pos(id)[i])
            commands.push({ op: 'set', target: { collection: 'nodes', id }, field: '/position/' + i, value })
        })
      if (!commands.length) continue
      await map.edit(commands)
      steps++
      const trial = inspectLayout(map, ids)
      const a = trial.aesthetics,
        b = current.aesthetics
      if (
        a.cost < b.cost - 0.001 &&
        a.labelConflicts <= b.labelConflicts &&
        a.stationCollisions <= b.stationCollisions &&
        a.overlaps <= b.overlaps &&
        a.backtracks <= b.backtracks &&
        a.nonTransferCrossings <= b.nonTransferCrossings &&
        a.octilinearityViolations <= b.octilinearityViolations
      ) {
        current = trial
        break
      }
      await map.undo()
      steps--
    }
    for (let pass = 0; pass < 3 && current.issueCount; pass++) {
      const result = await resolveLabels(map, store, ids, undefined, allowed)
      if (!result.steps) break
      steps += result.steps
      current = inspectLayout(map, ids)
    }
    return { steps, before: before.aesthetics, after: current.aesthetics, issues: current.issues }
  } catch (err) {
    for (let i = 0; i < steps; i++) await map.undo()
    throw err
  }
}

export const optimizeTool: AiToolDefinition = {
  name: 'optimize_network',
  mutates: true,
  description:
    'Reflow or compact selected rail pathIds in place without hand-computing coordinates. Modes: `relayout` (re-solves global octilinear topology with optional `hints`/`lineOrientations` while preserving IDs and external anchors), `compact` (tightens overly long peripheral arms), `straighten`, `align`, `expand`, `labels`, or `auto`. Rolls back automatically if aesthetics do not improve.',
  parameters: {
    type: 'object',
    required: ['pathIds'],
    properties: {
      pathIds: { type: 'array', minItems: 1, items: { type: 'integer' } },
      mode: { type: 'string', enum: ['auto', 'straighten', 'align', 'expand', 'compact', 'relayout', 'labels'] },
      focusNodeId: { type: 'integer' },
      hints: {
        type: 'object',
        description: 'Optional layout hints used when mode is "relayout".',
        properties: {
          strategy: { type: 'string', enum: [...strategies] },
          aspectRatio: { type: 'number', minimum: 1 },
          centerStation: { type: 'string' },
          spacing: { type: 'number' },
          foldThreshold: { type: 'number' },
          seed: { type: 'integer' },
        },
        additionalProperties: false,
      },
      lineOrientations: {
        type: 'object',
        description: 'Optional map of line name (or pathId) -> orientation ("E-W"|"N-S"|"NW-SE"|"NE-SW"|"ring") for mode "relayout".',
        additionalProperties: { type: 'string', enum: ['E-W', 'N-S', 'NW-SE', 'NE-SW', 'ring'] },
      },
    },
    additionalProperties: false,
  },
  async execute(args, { store }) {
    if (!Array.isArray(args.pathIds) || !args.pathIds.length || !args.pathIds.every(Number.isInteger))
      throw Error('Expected pathIds')
    const ids = [...new Set<number>(args.pathIds)]
    const relayout: RelayoutOptions | undefined =
      args.hints || args.lineOrientations
        ? {
            hints: args.hints as NetworkLayoutHints | undefined,
            lineOrientations: args.lineOrientations as Record<string, LineOrientationHint> | undefined,
          }
        : undefined
    const data = await store.perform((map) =>
      optimizeNetwork(
        map,
        store,
        ids,
        (args.mode ?? 'auto') as Mode,
        args.focusNodeId as number | undefined,
        undefined,
        relayout,
      ),
    )
    if (!data) return { ok: false, error: store.error.value || 'Optimization failed', summary: 'Optimization failed' }
    return {
      ok: true,
      data,
      undoSteps: data.steps,
      summary: 'Network cost ' + data.before.cost.toFixed(1) + ' → ' + data.after.cost.toFixed(1),
    }
  },
}
