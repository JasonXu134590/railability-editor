import { planCandidates } from './networkCandidates'
import { readTools } from './readTools'
import { strategies } from './networkPlan'
import type { Command, NewEntity, Point } from '@railability/editor-sdk'
import type { AiToolDefinition } from '../types'
import { type NetworkLayoutSpec, type SolverLineInput, type SolvedNetwork } from './octilinearSolver'
import { optimizeNetwork } from './networkOptimize'
import { layoutReport, linkStations } from './stationLayout'

export interface CartographicPreset {
  corner: number
  spacing: number
  corridorGap: number
  lineWidth: number
  foldThreshold: number
}

export const CARTOGRAPHIC_PRESETS: Record<'metro' | 'commuter' | 'minimal', CartographicPreset> = {
  metro: { corner: 32, spacing: 155, corridorGap: 32, lineWidth: 1, foldThreshold: 8 },
  commuter: { corner: 40, spacing: 185, corridorGap: 36, lineWidth: 1, foldThreshold: 10 },
  minimal: { corner: 24, spacing: 145, corridorGap: 28, lineWidth: 0.9, foldThreshold: 7 },
}

/** Scale line width, corner radius, and typography proportionally for large city maps while keeping label boxes collision-safe. */
export function computeVisualScale(
  bounds: [number, number, number, number],
  preset: CartographicPreset,
  medianSpacing = preset.spacing,
) {
  const span = Math.max(1, bounds[2] - bounds[0], bounds[3] - bounds[1])
  const factor = span > 1800 ? Math.min(2.1, Math.max(1, Math.sqrt(span / 1800))) : 1
  const maxSafeFont = Math.floor(Math.min(24, Math.max(18, medianSpacing * 0.095)))
  const targetFont = factor > 1.08 ? Math.min(maxSafeFont, Math.round(18 * Math.min(1.35, factor))) : 18
  return {
    factor: Math.round(factor * 100) / 100,
    lineWidth: factor > 1.08 ? Math.round(preset.lineWidth * Math.min(1.85, factor) * 100) / 100 : preset.lineWidth,
    corner: Math.round(preset.corner * Math.min(1.65, factor)),
    stationNameSize: targetFont > 18 ? targetFont : undefined,
    stationSecondaryNameSize: Math.round((targetFont / 18) * 13.5 * 10) / 10,
    titleFontSize: Math.round(42 * Math.min(2.2, factor)),
  }
}

/** Find the densest transfer hub window for dual-scale high-detail visual review. */
export function findDensestHubBounds(
  lines: SolvedNetwork['lines'],
  bounds: [number, number, number, number],
): [number, number, number, number] | undefined {
  const span = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1])
  if (span < 1600) return undefined
  const counts = new Map<string, { pos: Point; lines: number }>()
  for (const line of lines) {
    for (const v of line.vertices) {
      if (!v.station || !v.name) continue
      const cur = counts.get(v.name)
      if (cur) cur.lines++
      else counts.set(v.name, { pos: v.position, lines: 1 })
    }
  }
  const all = [...counts.values()]
  if (all.length < 6) return undefined
  let bestCenter = all[0].pos
  let bestScore = -1
  const radius = Math.min(750, span * 0.22)
  for (const item of all) {
    let score = item.lines * 3
    for (const other of all) {
      if (Math.hypot(other.pos[0] - item.pos[0], other.pos[1] - item.pos[1]) <= radius) {
        score += other.lines
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestCenter = item.pos
    }
  }
  const hw = Math.round(Math.min(720, span * 0.25))
  const hh = Math.round(Math.min(520, span * 0.2))
  return [
    Math.round(bestCenter[0] - hw),
    Math.round(bestCenter[1] - hh),
    Math.round(bestCenter[0] + hw),
    Math.round(bestCenter[1] + hh),
  ]
}

/** Choose the emptiest corner/margin of the bounding box for the legend block to avoid overlapping tracks. */
function pickLegendOrigin(
  lines: SolvedNetwork['lines'],
  bounds: [number, number, number, number],
  cols: number,
  rows: number,
  colStep: number,
  rowStep: number,
): [number, number] {
  const [minX, minY, maxX, maxY] = bounds
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  const legendW = cols * colStep
  const legendH = rows * rowStep
  const stations: Point[] = []
  for (const l of lines) for (const v of l.vertices) if (v.station) stations.push(v.position)

  const candidates: Array<{ pos: [number, number]; box: [number, number, number, number]; margin: boolean }> = [
    { pos: [minX + 40, maxY - legendH - 20], box: [minX, maxY - legendH - 60, minX + legendW + 60, maxY + 20], margin: false },
    { pos: [maxX - legendW - 20, maxY - legendH - 20], box: [maxX - legendW - 60, maxY - legendH - 60, maxX + 20, maxY + 20], margin: false },
    { pos: [minX + 40, minY + 40], box: [minX, minY, minX + legendW + 60, minY + legendH + 60], margin: false },
    { pos: [maxX - legendW - 20, minY + 40], box: [maxX - legendW - 60, minY, maxX + 20, minY + legendH + 60], margin: false },
    { pos: [minX, maxY + 140], box: [minX, maxY + 120, minX + legendW, maxY + 140 + legendH], margin: true },
  ]
  for (const cand of candidates) {
    if (cand.margin) return [Math.round(cand.pos[0]), Math.round(cand.pos[1])]
    const [bx1, by1, bx2, by2] = cand.box
    // Only use an interior corner if it is completely clear of stations and doesn't cross map center
    const clear = stations.every(([sx, sy]) => sx < bx1 || sx > bx2 || sy < by1 || sy > by2)
    if (clear && legendW < (maxX - minX) * 0.45 && legendH < (maxY - minY) * 0.45 && Math.abs(midX - midY) >= 0) {
      return [Math.round(cand.pos[0]), Math.round(cand.pos[1])]
    }
  }
  return [Math.round(minX), Math.round(maxY + 140)]
}

export const solveNetworkTool: AiToolDefinition = {
  name: 'solve_network_layout',
  mutates: true,
  description:
    'PREFERRED tool for creating multi-line transit networks (up to 16 lines) without manually guessing [x, y] coordinates. Supply declarative topology (line names, colors, optional orientation/role, ordered station names, closed flag) and optional spatial hints. Automatically solves octilinear 0°/45°/90° geometry across 3 candidates, picks the highest aesthetic score, bundles parallel corridors with station clusters, isolates bends, aligns labels per straight run, and optionally adds title & line-badge legend.',
  parameters: {
    type: 'object',
    required: ['lines'],
    properties: {
      preset: {
        type: 'string',
        enum: ['metro', 'commuter', 'minimal'],
        description: 'Cartographic visual preset (default "metro").',
      },
      title: {
        type: 'string',
        description: 'Optional map title text automatically placed above the network.',
      },
      includeLegend: {
        type: 'boolean',
        description: 'If true, automatically create a neat line-badge legend block in the emptiest margin/corner.',
      },
      includeLineBadges: {
        type: 'boolean',
        description: 'If true, place compact line-name badges near line termini for instant route identification.',
      },
      clearDefaultSample: {
        type: 'boolean',
        description:
          'If true and the document only contains a single untouched sample line, remove it before placing the new network.',
      },
      hints: {
        type: 'object',
        properties: {
          aspectRatio: { type: 'number', minimum: 1, description: 'Desired ratio of longer to shorter map side' },
          strategy: { type: 'string', enum: [...strategies] },
          centerExpansion: { type: 'number', minimum: 1, maximum: 3 },
          centerStation: { type: 'string', description: 'Optional central hub station name.' },
          spacing: { type: 'number', description: 'Target station spacing in world units (120–240).' },
          corridorGap: { type: 'number', description: 'Parallel corridor track gap (24–56, default 32).' },
          foldThreshold: { type: 'number', description: 'Fold terminal arms longer than N stops at 45° (default 8).' },
          outsideInterchanges: {
            type: 'array',
            description: 'Pairs of distinct station names linked by out-of-station walking interchanges.',
            items: {
              type: 'object',
              required: ['stations'],
              properties: {
                stations: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2 },
              },
              additionalProperties: false,
            },
          },
          seed: { type: 'integer', description: 'Optional layout seed offset for exploring alternative compositions.' },
        },
        additionalProperties: false,
      },
      lines: {
        type: 'array',
        minItems: 1,
        maxItems: 16,
        items: {
          type: 'object',
          required: ['name', 'stations'],
          properties: {
            name: { type: 'string' },
            color: {
              type: 'string',
              description: 'Hex color (e.g. "#E53935"). Auto-assigned from palette if omitted.',
            },
            role: { type: 'string', enum: ['trunk', 'ring', 'branch', 'express'] },
            priority: { type: 'number', minimum: 0, maximum: 100 },
            preferredMaxBends: { type: 'integer', minimum: 0 },
            northOf: { type: 'string', description: 'Name of line that should lie to the south' },
            southOf: { type: 'string', description: 'Name of E-W line to the north' },
            eastOf: { type: 'string', description: 'Name of N-S line to the west' },
            westOf: { type: 'string', description: 'Name of line that should lie to the east' },
            region: {
              type: 'string',
              enum: ['center', 'north', 'south', 'east', 'west', 'NE', 'NW', 'SE', 'SW'],
              description: 'Preferred map quadrant/region for this line.',
            },
            segments: {
              type: 'array',
              description: 'Optional per-segment compass orientations along a multi-direction line.',
              items: {
                type: 'object',
                required: ['orientation'],
                properties: {
                  from: { type: 'string' },
                  to: { type: 'string' },
                  orientation: { type: 'string', enum: ['E-W', 'N-S', 'NW-SE', 'NE-SW'] },
                },
                additionalProperties: false,
              },
            },
            orientation: {
              type: 'string',
              enum: ['E-W', 'N-S', 'NW-SE', 'NE-SW', 'ring'],
              description: 'Preferred compass orientation for this line.',
            },
            closed: { type: 'boolean', description: 'True for ring/loop lines.' },
            styleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
            defaultStationStyleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
            stations: {
              type: 'array',
              minItems: 2,
              maxItems: 128,
              items: {
                oneOf: [
                  { type: 'string' },
                  {
                    type: 'object',
                    required: ['name'],
                    properties: {
                      name: { type: 'string' },
                      geo: {
                        type: 'array',
                        items: { type: 'number' },
                        minItems: 2,
                        maxItems: 2,
                        description: '[longitude,latitude]',
                      },
                      anchor: {
                        type: 'array',
                        items: { type: 'number' },
                        minItems: 2,
                        maxItems: 2,
                        description: 'Locked world position',
                      },
                      region: {
                        type: 'string',
                        enum: ['center', 'north', 'south', 'east', 'west', 'NE', 'NW', 'SE', 'SW'],
                      },
                      secondaryName: { type: 'string' },
                      existingId: { type: 'integer' },
                      stationStyleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
                    },
                  },
                ],
              },
            },
          },
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },
  async execute(args, ctx) {
    const { store } = ctx
    const rawLines = Array.isArray(args.lines) ? (args.lines as SolverLineInput[]) : []
    if (!rawLines.length || rawLines.length > 16) {
      return { ok: false, error: 'Provide 1 to 16 lines.', summary: 'Invalid line count' }
    }
    const presetKey = args.preset === 'commuter' || args.preset === 'minimal' ? args.preset : ('metro' as const)
    const preset = CARTOGRAPHIC_PRESETS[presetKey]
    const rawHints = (args.hints && typeof args.hints === 'object' ? args.hints : {}) as Record<string, unknown>

    let undoSteps = 0
    const outcome = await store.perform(async (map) => {
      // Optional: clear untouched default sample line if requested on a fresh project
      if (args.clearDefaultSample === true) {
        const existingPaths = map.list('paths', { offset: 0, limit: 5 })
        const existingInterchanges = map.list('interchanges', { offset: 0, limit: 5 })
        if (existingPaths.total === 1 && existingInterchanges.total === 0) {
          const samplePath = existingPaths.items[0]
          if (samplePath && samplePath.nodeIds.length <= 8 && !store.isLocked({ collection: 'paths', id: samplePath.id })) {
            const cmds: Command[] = [{ op: 'remove', target: { collection: 'paths', id: samplePath.id } }]
            for (const nid of samplePath.nodeIds) {
              if (!store.isLocked({ collection: 'nodes', id: nid })) {
                cmds.push({ op: 'remove', target: { collection: 'nodes', id: nid } })
              }
            }
            await map.edit(cmds)
            undoSteps++
          }
        }
      }

      const existingBounds = map.getBounds()
      const fixedStations: Record<string, Point> = Object.create(null)
      const existingIds = new Map<string, number>()

      // Honor any explicitly referenced existingId stations as fixed anchors
      for (const line of rawLines) {
        for (const st of line.stations) {
          if (typeof st === 'object' && st.anchor) {
            if (!Array.isArray(st.anchor) || st.anchor.length !== 2 || !st.anchor.every(Number.isFinite))
              throw Error('Invalid station anchor')
            fixedStations[st.name.trim()] = st.anchor
          }
          if (typeof st === 'object' && typeof st.existingId === 'number') {
            const node = map.get({ collection: 'nodes', id: st.existingId })
            if (!node?.station || !node.position) throw Error('Invalid existing station')
            if (st.name) {
              const prior = existingIds.get(st.name.trim())
              if (prior !== undefined && prior !== st.existingId) throw Error('Ambiguous existing station ' + st.name)
              existingIds.set(st.name.trim(), st.existingId)
              fixedStations[st.name.trim()] = [node.position[0], node.position[1]]
            }
          }
        }
      }

      const hasFixed = Object.keys(fixedStations).length > 0
      const origin: Point = hasFixed
        ? [0, 0]
        : existingBounds
          ? [Math.round(existingBounds[2] + 900), Math.round((existingBounds[1] + existingBounds[3]) / 2)]
          : [0, 0]

      const spec: NetworkLayoutSpec = {
        lines: rawLines,
        hints: {
          aspectRatio: typeof rawHints.aspectRatio === 'number' ? rawHints.aspectRatio : undefined,
          strategy: strategies.find((s) => s === rawHints.strategy),
          centerExpansion: typeof rawHints.centerExpansion === 'number' ? rawHints.centerExpansion : undefined,
          centerStation: typeof rawHints.centerStation === 'string' ? rawHints.centerStation : undefined,
          spacing: typeof rawHints.spacing === 'number' ? rawHints.spacing : preset.spacing,
          corridorGap: typeof rawHints.corridorGap === 'number' ? rawHints.corridorGap : preset.corridorGap,
          foldThreshold: typeof rawHints.foldThreshold === 'number' ? rawHints.foldThreshold : preset.foldThreshold,
          seed: typeof rawHints.seed === 'number' ? rawHints.seed : 0,
          origin,
          fixedStations: hasFixed ? fixedStations : undefined,
        },
      }

      const revision = map.getInfo().revision
      const document = store.map.value
      const candidates = await planCandidates(spec, ctx.signal)
      ctx.signal?.throwIfAborted()
      if (store.map.value !== document || map.getInfo().revision !== revision)
        throw Error('Map changed during layout planning')
      const best: SolvedNetwork = candidates[0]

      // Shift solved network if placing on a non-empty canvas with no fixed anchors so its left edge clears existingBounds
      if (!hasFixed && existingBounds && best.bounds[0] < existingBounds[2] + 400) {
        const shiftX = Math.round(existingBounds[2] + 500 - best.bounds[0])
        for (const line of best.lines) {
          for (const v of line.vertices) v.position = [v.position[0] + shiftX, v.position[1]]
        }
        best.bounds = [best.bounds[0] + shiftX, best.bounds[1], best.bounds[2] + shiftX, best.bounds[3]]
      }

      // Compute median station spacing so typography scales safely without causing SDK label collisions
      const stationGaps: number[] = []
      for (const line of best.lines) {
        let prevPos: Point | undefined
        for (const v of line.vertices) {
          if (!v.station) continue
          if (prevPos) {
            const d = Math.hypot(v.position[0] - prevPos[0], v.position[1] - prevPos[1])
            if (d >= 10) stationGaps.push(d)
          }
          prevPos = v.position
        }
      }
      stationGaps.sort((a, b) => a - b)
      const safeSpacing = stationGaps.length ? stationGaps[Math.floor(stationGaps.length * 0.15)] : preset.spacing
      const visual = computeVisualScale(best.bounds, preset, safeSpacing)

      // Build set of stations that belong to parallel corridors (each line gets its own platform node)
      const clusteredNames = new Set(best.clusters.map((c) => c.name))
      const sharedNodeByName = new Map(existingIds)
      const allStationIdByName = new Map(existingIds)
      const movable = new Set<number>()
      const layerId = store.layer.value
      const createdPathIds: number[] = []
      const createdLineMeta: Array<{ pathId: number; name: string; color: string; stations: number }> = []
      const lineVertexNodeIds: number[][] = []

      try {
        for (const line of best.lines) {
          const newPayloads: NewEntity<'nodes'>[] = []
          const slotMap: Array<{ existingId?: number; newIdx?: number }> = []
          const intraLineFirstIdx = new Map<string, number>()

          for (let vi = 0; vi < line.vertices.length; vi++) {
            const v = line.vertices[vi]
            if (typeof v.existingId === 'number' && map.get({ collection: 'nodes', id: v.existingId })) {
              slotMap.push({ existingId: v.existingId })
              continue
            }
            // Closing vertex of a ring reuses vertex 0 of the same line
            if (line.closed && vi === line.vertices.length - 1 && vi > 0) {
              slotMap.push(slotMap[0])
              continue
            }
            // Non-corridor transfer hub reuses the same node ID across intersecting lines
            if (v.station && v.name && !clusteredNames.has(v.name)) {
              const existingHub = sharedNodeByName.get(v.name)
              if (existingHub !== undefined) {
                slotMap.push({ existingId: existingHub })
                continue
              }
              const intra = intraLineFirstIdx.get(v.name)
              if (intra !== undefined) {
                slotMap.push({ newIdx: intra })
                continue
              }
            }
            const newIdx = newPayloads.length
            const payload: NewEntity<'nodes'> = {
              name: v.station ? v.name || '' : '',
              position: [...v.position],
              station: v.station,
              mapLayerId: layerId,
            }
            if (v.station && !hasFixed && visual.stationNameSize !== undefined) {
              payload.stationNameSize = visual.stationNameSize
            }
            if (v.station && v.secondaryName) {
              payload.secondaryName = v.secondaryName
              payload.stationSecondaryNameSize = hasFixed ? 13.5 : visual.stationSecondaryNameSize
            }
            if (v.station && v.labelOffset) {
              payload.labelOffset = [...v.labelOffset]
            }
            if (v.station && v.stationStyleId !== undefined) {
              payload.stationStyleId = v.stationStyleId as never
            }
            newPayloads.push(payload)
            slotMap.push({ newIdx })
            if (v.station && v.name && !clusteredNames.has(v.name)) {
              intraLineFirstIdx.set(v.name, newIdx)
            }
          }

          let createdNodes: Array<{ id: number }> = []
          if (newPayloads.length > 0) {
            createdNodes = await map.createMany('nodes', newPayloads)
            createdNodes.forEach((n) => movable.add(n.id))
            undoSteps++
          }

          const nodeIds = slotMap.map((slot, vi) => {
            const id = slot.existingId !== undefined ? slot.existingId : createdNodes[slot.newIdx!].id
            const v = line.vertices[vi]
            if (v.station && v.name) {
              if (!allStationIdByName.has(v.name)) allStationIdByName.set(v.name, id)
              if (!clusteredNames.has(v.name) && !sharedNodeByName.has(v.name)) {
                sharedNodeByName.set(v.name, id)
              }
            }
            return id
          })

          const pathPayload: NewEntity<'paths'> = {
            name: line.name,
            kind: 'rail',
            color: line.color || store.color.value,
            nodeIds,
            mapLayerId: layerId,
            geometry: { kind: 'polyline', corner: hasFixed ? preset.corner : visual.corner },
          }
          if (visual.lineWidth !== 1) pathPayload.width = visual.lineWidth
          if (line.styleId !== undefined) pathPayload.styleId = line.styleId as never
          if (line.defaultStationStyleId !== undefined)
            pathPayload.defaultStationStyleId = line.defaultStationStyleId as never

          const path = await map.addPath(pathPayload)
          undoSteps++
          createdPathIds.push(path.id)
          lineVertexNodeIds.push(nodeIds)
          createdLineMeta.push({
            pathId: path.id,
            name: line.name,
            color: line.color || store.color.value,
            stations: new Set(nodeIds.filter((_, idx) => line.vertices[idx].station)).size,
          })
        }

        // Create station clusters (connectionType: 4) for all multi-line parallel corridors
        let clusterCount = 0
        if (best.clusters.length > 0) {
          const pairs = best.clusters
            .map((c) => ({
              name: c.name,
              connectionType: 4,
              nodeIds: [...new Set(c.members.map((m) => lineVertexNodeIds[m.lineIndex][m.vertexIndex]))],
            }))
            .filter((p) => p.nodeIds.length >= 2)
          if (pairs.length > 0) {
            const linked = await linkStations(map, store, { pairs })
            undoSteps += linked.steps
            clusterCount = linked.data.clusters
          }
        }

        // Create out-of-station walking interchanges (connectionType: 1) if declared
        const rawOutside = Array.isArray(rawHints.outsideInterchanges)
          ? (rawHints.outsideInterchanges as Array<{ stations?: [string, string] }>)
          : []
        if (rawOutside.length > 0) {
          const outsidePairs = rawOutside
            .map((item) => {
              const a = item?.stations?.[0]?.trim()
              const b = item?.stations?.[1]?.trim()
              const idA = a ? allStationIdByName.get(a) : undefined
              const idB = b ? allStationIdByName.get(b) : undefined
              return idA !== undefined && idB !== undefined && idA !== idB
                ? { name: `${a}-${b}`, connectionType: 1, nodeIds: [idA, idB] }
                : undefined
            })
            .filter((p): p is { name: string; connectionType: number; nodeIds: number[] } => !!p)
          if (outsidePairs.length > 0) {
            const linked = await linkStations(map, store, { pairs: outsidePairs })
            undoSteps += linked.steps
          }
        }

        // Run corridor-coherent label resolution on the freshly created network
        const labelRepair = await optimizeNetwork(
          map,
          store,
          createdPathIds,
          hasFixed || rawLines.some((l) => l.stations.some((s) => typeof s === 'object' && s.geo)) ? 'labels' : 'auto',
          undefined,
          movable,
        )
        undoSteps += labelRepair.steps
        if (labelRepair.steps) {
          const points = lineVertexNodeIds.flat().map((id) => map.get({ collection: 'nodes', id })!.position!)
          const xs = points.map((p) => p[0]),
            ys = points.map((p) => p[1])
          best.bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
        }

        // Optional cartographic title, smart-quadrant legend, and terminus line badges
        const annotationPayloads: NewEntity<'annotations'>[] = []
        const titleText = typeof args.title === 'string' ? args.title.trim() : ''
        if (titleText) {
          annotationPayloads.push({
            kind: 'text',
            text: titleText,
            position: [Math.round((best.bounds[0] + best.bounds[2]) / 2), Math.round(best.bounds[1] - 180 * visual.factor)],
            fontSize: visual.titleFontSize,
            mapLayerId: layerId,
          } as NewEntity<'annotations'>)
        }
        if (args.includeLegend === true) {
          const cols = Math.min(4, Math.max(2, Math.ceil(createdLineMeta.length / 3)))
          const rows = Math.ceil(createdLineMeta.length / cols)
          const colStep = Math.round(210 * Math.min(1.5, visual.factor))
          const rowStep = Math.round(56 * Math.min(1.5, visual.factor))
          const [legendStartX, legendStartY] = pickLegendOrigin(best.lines, best.bounds, cols, rows, colStep, rowStep)
          createdLineMeta.forEach((meta, idx) => {
            const col = idx % cols
            const row = Math.floor(idx / cols)
            annotationPayloads.push({
              kind: 'lineBadge',
              targetId: meta.pathId,
              text: meta.name,
              position: [legendStartX + col * colStep, legendStartY + row * rowStep],
              mapLayerId: layerId,
            } as NewEntity<'annotations'>)
          })
        }
        if (args.includeLineBadges === true) {
          const badgeOffset = Math.round(88 * Math.min(1.4, visual.factor))
          best.lines.forEach((line, li) => {
            const meta = createdLineMeta[li]
            const verts = line.vertices
            if (!meta || verts.length < 2) return
            if (line.closed) {
              // Place one badge above the topmost station of a ring
              let top = verts[0]
              for (const v of verts) if (v.station && v.position[1] < top.position[1]) top = v
              annotationPayloads.push({
                kind: 'lineBadge',
                targetId: meta.pathId,
                text: meta.name,
                position: [Math.round(top.position[0]), Math.round(top.position[1] - badgeOffset)],
                mapLayerId: layerId,
              } as NewEntity<'annotations'>)
            } else {
              // Place badges extending cleanly outward from both termini
              const ends: Array<[Point, Point]> = [
                [verts[0].position, verts[1].position],
                [verts.at(-1)!.position, verts.at(-2)!.position],
              ]
              for (const [tip, inner] of ends) {
                const dx = tip[0] - inner[0]
                const dy = tip[1] - inner[1]
                const len = Math.hypot(dx, dy) || 1
                annotationPayloads.push({
                  kind: 'lineBadge',
                  targetId: meta.pathId,
                  text: meta.name,
                  position: [
                    Math.round(tip[0] + (dx / len) * badgeOffset),
                    Math.round(tip[1] + (dy / len) * badgeOffset),
                  ],
                  mapLayerId: layerId,
                } as NewEntity<'annotations'>)
              }
            }
          })
        }
        let annotationIds: number[] = []
        if (annotationPayloads.length > 0) {
          const createdAnn = await map.createMany('annotations', annotationPayloads)
          undoSteps++
          annotationIds = createdAnn.map((a) => a.id)
        }

        store.select(createdPathIds.map((id) => ({ collection: 'paths' as const, id })))
        store.fitSelection()

        const layout = layoutReport(map, createdPathIds)
        const hubReviewBounds = findDensestHubBounds(best.lines, best.bounds)
        return {
          bounds: best.bounds,
          hubReviewBounds,
          visualScale: visual,
          optimization: labelRepair,
          variant: best.variant,
          candidateScores: candidates.map((c) => ({
            variant: c.variant,
            cost: c.aesthetics.cost,
            bends: c.aesthetics.bends,
            bendsPerLine: c.aesthetics.bendsPerLine,
            shortZigzags: c.aesthetics.shortZigzags,
            labelConflicts: c.aesthetics.labelConflicts,
            compactness: c.aesthetics.compactness,
            score: c.aesthetics.score,
            grade: c.aesthetics.grade,
            crossings: c.aesthetics.nonTransferCrossings,
          })),
          pathIds: createdPathIds,
          lines: createdLineMeta,
          clusters: clusterCount,
          annotationIds,
          layout,
        }
      } catch (err) {
        for (let i = 0; i < undoSteps; i++) await map.undo()
        throw err
      }
    })

    if (!outcome) {
      return {
        ok: false,
        error: store.error.value || 'Failed to solve and create network.',
        summary: 'Network layout failed',
      }
    }

    let imageDataUrl: string | undefined
    let reviewIncludesLabels = false
    if (ctx.supportsVision && !ctx.signal.aborted) {
      try {
        const capture = readTools.find((t) => t.name === 'capture_viewport')
        const [x, y, r, b] = outcome.bounds
        const review = await capture?.execute(
          { bounds: [x - 240, y - 240, r + 240, b + 240], detail: 'high', maxSide: 1280 },
          ctx,
        )
        imageDataUrl = review?.imageDataUrl
        reviewIncludesLabels = (review?.data as { detailed?: boolean } | undefined)?.detailed === true
      } catch {
        /* Image review is optional and must not invalidate a committed edit. */
      }
    }
    const score =
      'aesthetics' in outcome.layout && outcome.layout.aesthetics
        ? `${outcome.layout.aesthetics.score}/100 (${outcome.layout.aesthetics.grade})`
        : 'n/a'
    return {
      ok: true,
      undoSteps,
      summary: `Solved & created ${outcome.lines.length} lines (${outcome.variant}, aesthetic ${score}, ${outcome.clusters} corridor clusters)`,
      data: { ...outcome, visualReviewAttached: !!imageDataUrl, reviewIncludesLabels },
      imageDataUrl,
      imageDetail: 'high',
    }
  },
}

// Keep unused type import clean if needed
export type { Command }
