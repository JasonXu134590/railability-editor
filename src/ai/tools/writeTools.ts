import { writable } from '../editGroup'
import { planConnector, checkConnector } from './connector'
import { planParallelCorridor } from './parallelCorridor'
import { reflowCorridor } from './reflowCorridor'
import { planRingCorridor } from './ringCorridor'
import { fitLoopClosure } from './loopLayout'
import { corridor, layoutReport, linkStations, resolveLabels } from './stationLayout'
import type {
  Collection,
  Command,
  JsonValue,
  NewEntity,
  ObjectRef,
  PathGeometry,
  Point,
  RailMap,
  StyleReference,
} from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import type { AiToolDefinition } from '../types'

function asPoint(value: unknown): Point | undefined {
  if (value && typeof value === 'object' && 'x' in value && 'y' in value) value = [value.x, value.y]
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite)) return undefined
  const x = Number(value[0])
  const y = Number(value[1])
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined
  return [x, y]
}

function asObjectRefs(value: unknown): ObjectRef[] {
  if (!Array.isArray(value)) return []
  const refs: ObjectRef[] = []
  for (const item of value) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as { collection?: unknown }).collection === 'string' &&
      Number.isFinite(Number((item as { id?: unknown }).id))
    ) {
      refs.push({
        collection: (item as { collection: Collection }).collection,
        id: Number((item as { id: number }).id),
      })
    }
  }
  return refs
}

function toJsonPointer(field: string): string {
  return field.startsWith('/') ? field : `/${field}`
}

function setCommand(target: ObjectRef, field: string, value: JsonValue): Command {
  return { op: 'set', target, field: toJsonPointer(field), value }
}

/** Normalize style references for entity creation/patching: numeric strings ("10") -> number (10), keep "builtin:..." as string. */
function normalizeEntityStyleRef(value: unknown): StyleReference | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    if (/^\d+$/.test(trimmed)) return Number(trimmed)
    return trimmed as StyleReference
  }
  return undefined
}

const LINE_SPEC_SCHEMA = {
  type: 'object',
  required: ['name', 'stations'],
  properties: {
    name: { type: 'string', description: 'Line name.' },
    autoLayout: {
      type: 'boolean',
      description: 'Default true. Set false to preserve exact coordinates or leave parallel platforms independent.',
    },
    color: { type: 'string', description: 'Hex color (e.g. "#e53935").' },
    kind: { type: 'string', enum: ['rail', 'road', 'segment', 'terrain'] },
    geometryKind: {
      type: 'string',
      enum: ['auto', 'polyline', 'diagonal', 'orthogonal', 'rotatedOrthogonal', 'quadratic', 'cubic'],
      description: 'Default "auto" — omit unless explicitly needed or requested by the user.',
    },
    corner: { type: 'number' },
    width: {
      type: 'number',
      description: 'Relative width SCALE MULTIPLIER (default 1.0, NOT pixels — omit unless scaling).',
    },
    layerId: { type: 'number' },
    styleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
    defaultStationStyleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
    reuseStationByName: {
      type: 'boolean',
      description: 'Default true: reuse existing/earlier station IDs with exact matching name for interchanges.',
    },
    stations: {
      type: 'array',
      minItems: 2,
      description:
        'Ordered stations/vertices. Each item can be a station-name string ("有乐町") or an object. Omit `position` on intermediate stations to auto-interpolate evenly between positioned anchor/turn/reused stations.',
      items: {
        oneOf: [
          { type: 'string' },
          {
            type: 'object',
            properties: {
              existingId: { type: 'number' },
              name: { type: 'string' },
              secondaryName: { type: 'string' },
              position: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
              station: { type: 'boolean' },
              stationStyleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
            },
          },
        ],
      },
    },
  },
  additionalProperties: false,
}

function buildStationNameIndex(map: RailMap): Map<string, number> {
  const index = new Map<string, number>()
  const pageSize = 500
  let offset = 0
  while (true) {
    const page = map.list('nodes', { offset, limit: pageSize, stationsOnly: true })
    for (const node of page.items) {
      const key = (node.name || '').trim()
      if (key) index.set(key, index.has(key) ? -1 : node.id)
    }
    offset += page.items.length
    if (page.items.length === 0 || offset >= page.total) break
  }
  return index
}

async function createSingleLine(
  map: RailMap,
  store: EditorStore,
  spec: Record<string, unknown>,
  stationIndex: Map<string, number>,
): Promise<{
  pathId: number
  name: string
  nodeIds: number[]
  closureAdjusted: boolean
  stationCount: number
  createdCount: number
  reusedCount: number
  steps: number
}> {
  const name = String(spec.name || '').trim()
  if (!name) throw new Error('Line name is required.')
  const rawStations = Array.isArray(spec.stations) ? spec.stations : []
  if (rawStations.length < 2) throw new Error(`Line "${name}" requires at least 2 stations/vertices.`)

  const kind = (['rail', 'road', 'segment', 'terrain'].includes(String(spec.kind)) ? String(spec.kind) : 'rail') as
    'rail' | 'road' | 'segment' | 'terrain'
  const layerId = Number.isFinite(Number(spec.layerId)) ? Number(spec.layerId) : store.layer.value
  const color = typeof spec.color === 'string' && spec.color.trim() ? spec.color.trim() : store.color.value
  const reuseByName = spec.reuseStationByName !== false
  const defaultStationStyleId = normalizeEntityStyleRef(spec.defaultStationStyleId)
  const pathStyleId = normalizeEntityStyleRef(spec.styleId)
  if (typeof pathStyleId === 'number' && !map.get({ collection: 'pathStyles', id: pathStyleId })) {
    throw new Error(`pathStyle ${pathStyleId} not found.`)
  }
  if (
    typeof defaultStationStyleId === 'number' &&
    !map.get({ collection: 'stationStyles', id: defaultStationStyleId })
  ) {
    throw new Error(`stationStyle ${defaultStationStyleId} not found.`)
  }

  interface ParsedSlot {
    existingId?: number
    newIndex?: number
    pos?: [number, number]
    labelOffset?: Point
    name: string
    secondaryName?: string
    isStation: boolean
    stationStyleId?: StyleReference
  }

  const slots: ParsedSlot[] = []
  const intraLineNewIndexByName = new Map<string, number>()
  const newSlots: ParsedSlot[] = []

  for (let i = 0; i < rawStations.length; i++) {
    const raw = rawStations[i]
    const entry: Record<string, unknown> =
      typeof raw === 'string' ? { name: raw } : raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}

    if (Number.isFinite(Number(entry.existingId))) {
      const id = Number(entry.existingId)
      const existing = map.get({ collection: 'nodes', id })
      if (!existing) throw new Error(`Existing node ${id} not found.`)
      slots.push({
        existingId: id,
        pos: existing.position ? [existing.position[0], existing.position[1]] : undefined,
        name: existing.name || '',
        isStation: existing.station !== false,
      })
      continue
    }

    const isStation = typeof entry.station === 'boolean' ? entry.station : kind === 'rail'
    const stationName = typeof entry.name === 'string' ? entry.name.trim() : ''

    // Reuse existing map station by name
    if (reuseByName && isStation && stationName && stationIndex.has(stationName)) {
      const id = stationIndex.get(stationName)!
      if (id === -1) throw new Error('Ambiguous station ' + stationName + '. Choose existingId or disable name reuse.')
      const existing = map.get({ collection: 'nodes', id })
      const requested = asPoint(entry.position)
      if (
        requested &&
        existing?.position &&
        Math.hypot(existing.position[0] - requested[0], existing.position[1] - requested[1]) > 1
      ) {
        throw new Error(
          'Coordinate mismatch for ' +
            stationName +
            ' #' +
            id +
            ' at ' +
            existing.position.join(',') +
            '. Use existingId to accept the real location, or connect_stations to plan a route. No changes made to this line.',
        )
      }
      slots.push({
        existingId: id,
        pos: existing?.position ? [existing.position[0], existing.position[1]] : undefined,
        name: stationName,
        isStation: true,
      })
      continue
    }

    // Reuse earlier new station in the SAME line (e.g. closing a loop like Yamanote Line)
    if (
      (reuseByName || (i === rawStations.length - 1 && stationName === slots[0]?.name && !entry.position)) &&
      isStation &&
      stationName &&
      intraLineNewIndexByName.has(stationName)
    ) {
      const targetNewIdx = intraLineNewIndexByName.get(stationName)!
      slots.push({
        newIndex: targetNewIdx,
        pos: newSlots[targetNewIdx].pos,
        name: stationName,
        isStation: true,
      })
      continue
    }

    const explicitPos = asPoint(entry.position)
    const stationStyleId = normalizeEntityStyleRef(entry.stationStyleId) ?? defaultStationStyleId
    if (typeof stationStyleId === 'number' && !map.get({ collection: 'stationStyles', id: stationStyleId })) {
      throw new Error(`stationStyle ${stationStyleId} not found.`)
    }

    const newIndex = newSlots.length
    const slot: ParsedSlot = {
      newIndex,
      labelOffset: asPoint(entry.labelOffset),
      pos: explicitPos ? [explicitPos[0], explicitPos[1]] : undefined,
      name: stationName,
      secondaryName:
        typeof entry.secondaryName === 'string' && entry.secondaryName.trim() ? entry.secondaryName.trim() : undefined,
      isStation,
      stationStyleId: isStation ? stationStyleId : undefined,
    }
    slots.push(slot)
    newSlots.push(slot)
    if (isStation && stationName && !intraLineNewIndexByName.has(stationName)) {
      intraLineNewIndexByName.set(stationName, newIndex)
    }
  }

  // Linearly interpolate positions for any new stations that omitted `position` between positioned anchors
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].pos) continue
    let prev = i - 1
    while (prev >= 0 && !slots[prev].pos) prev--
    let next = i + 1
    while (next < slots.length && !slots[next].pos) next++
    if (prev < 0 || next >= slots.length) {
      throw new Error(
        `Line "${name}" station[${i}] ("${slots[i].name}") needs a [x, y] position (provide positions at least on start, turn, and end stations).`,
      )
    }
    const p0 = slots[prev].pos!
    const p1 = slots[next].pos!
    const span = next - prev
    for (let k = prev + 1; k < next; k++) {
      const t = (k - prev) / span
      const interp: [number, number] = [
        Math.round((p0[0] + (p1[0] - p0[0]) * t) * 10) / 10,
        Math.round((p0[1] + (p1[1] - p0[1]) * t) * 10) / 10,
      ]
      slots[k].pos = interp
      if (slots[k].newIndex !== undefined && !newSlots[slots[k].newIndex!].pos) {
        newSlots[slots[k].newIndex!].pos = interp
      }
    }
  }

  const fit =
    spec.autoLayout !== false &&
    kind === 'rail' &&
    (!spec.geometryKind || spec.geometryKind === 'auto') &&
    slots[0].newIndex !== undefined &&
    slots.at(-1)?.newIndex === slots[0].newIndex &&
    newSlots.length === slots.length - 1 &&
    slots.every((s) => s.isStation && s.existingId === undefined)
      ? fitLoopClosure(slots.map((s) => s.pos!))
      : undefined
  if (fit) newSlots.forEach((slot, i) => (slot.pos = [fit[i][0], fit[i][1]]))

  const newNodePayloads: NewEntity<'nodes'>[] = newSlots.map((slot) => {
    const payload: NewEntity<'nodes'> = {
      name: slot.name,
      position: slot.pos!,
      station: slot.isStation,
      mapLayerId: layerId,
    }
    if (slot.secondaryName) payload.secondaryName = slot.secondaryName
    if (slot.isStation && slot.labelOffset) {
      payload.labelOffset = [...slot.labelOffset]
      if (slot.secondaryName) payload.stationSecondaryNameSize = 13.5
    }
    if (slot.stationStyleId !== undefined) payload.stationStyleId = slot.stationStyleId
    return payload
  })

  let steps = 0
  let createdNodes: Array<{ id: number; name?: string }> = []
  if (newNodePayloads.length > 0) {
    createdNodes = await map.createMany('nodes', newNodePayloads)
    steps += 1
    for (let i = 0; i < createdNodes.length; i++) {
      const slot = newSlots[i]
      if (slot.isStation && slot.name) {
        stationIndex.set(slot.name, stationIndex.has(slot.name) ? -1 : createdNodes[i].id)
      }
    }
  }
  const nodeIds = slots.map((slot) =>
    slot.existingId !== undefined ? slot.existingId : createdNodes[slot.newIndex!].id,
  )

  const geometry: PathGeometry = {}
  if (typeof spec.geometryKind === 'string' && spec.geometryKind) {
    geometry.kind = spec.geometryKind as PathGeometry['kind']
  }
  if (Number.isFinite(Number(spec.corner))) {
    geometry.corner = Number(spec.corner)
  }

  const pathPayload: NewEntity<'paths'> = {
    name,
    kind,
    color,
    nodeIds,
    mapLayerId: layerId,
  }
  if (Object.keys(geometry).length > 0) pathPayload.geometry = geometry
  if (Number.isFinite(Number(spec.width))) pathPayload.width = Number(spec.width)
  if (pathStyleId !== undefined) {
    pathPayload.styleId = pathStyleId
  }
  if (defaultStationStyleId !== undefined) {
    pathPayload.defaultStationStyleId = defaultStationStyleId
  }

  let path
  try {
    path = await map.addPath(pathPayload)
  } catch (err) {
    // Roll back created nodes so a failed addPath never leaves orphan nodes behind
    if (steps > 0 && map.getInfo().canUndo) {
      await map.undo()
    }
    throw err
  }
  steps += 1
  return {
    pathId: path.id,
    name: path.name || name,
    nodeIds,
    closureAdjusted: !!fit,
    stationCount: new Set(nodeIds.filter((_, i) => slots[i].isStation)).size,
    createdCount: newSlots.filter((s) => s.isStation).length,
    reusedCount: new Set(slots.filter((s) => s.isStation && s.existingId !== undefined).map((s) => s.existingId)).size,
    steps,
  }
}

export const writeTools: AiToolDefinition[] = [
  {
    name: 'connect_stations',
    description:
      'Plan and draw a NEW line between two existing stations, selecting intermediate transfers along the corridor automatically. Supports optional `via` waypoints, `avoid` exclusions, `preferredSpacing`, and `preview: true` to inspect the route without mutating the map.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['from', 'to', 'name', 'color'],
      additionalProperties: false,
      properties: {
        from: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
        to: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
        name: { type: 'string' },
        color: { type: 'string', description: 'Distinct line color #RRGGBB' },
        via: {
          type: 'array',
          items: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          description: 'Optional ordered intermediate stations (names or IDs) that the route must pass through.',
        },
        avoid: {
          type: 'array',
          items: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          description: 'Optional station names or IDs to exclude from automatic intermediate transfer selection.',
        },
        preferredSpacing: {
          type: 'number',
          description: 'Optional target spacing between selected transfers in world units (default ~420).',
        },
        preview: {
          type: 'boolean',
          description: 'If true, only plan and return the proposed route without modifying the map.',
        },
      },
    },
    async execute(args, { store, signal }) {
      if (!/^#[0-9a-f]{6}$/i.test(String(args.color))) {
        return { ok: false, error: 'Specify color as #RRGGBB.', summary: 'Invalid color' }
      }
      if (args.preview === true) {
        const map = store.map.value
        if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
        try {
          const plan = planConnector(map, store, args)
          return {
            ok: true,
            undoSteps: 0,
            summary: `Previewed "${args.name}" (${plan.details.length} stations, not committed)`,
            data: {
              preview: true,
              stationCount: plan.details.length,
              stops: plan.details,
              stationStyleId: plan.stationStyle,
              candidates: plan.eligible,
            },
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          return { ok: false, error: message, summary: 'Connector preview failed' }
        }
      }
      const outcome = await store.perform(async (map) => {
        const plan = planConnector(map, store, args)
        signal.throwIfAborted()
        const created = await createSingleLine(map, store, plan.spec, new Map())
        let steps = created.steps
        try {
          const repaired = await resolveLabels(map, store, [created.pathId], plan.scene)
          steps += repaired.steps
          const layout = layoutReport(map, [created.pathId])
          const surroundings = checkConnector(map, created.pathId, plan)
          store.select([{ collection: 'paths', id: created.pathId }])
          store.fitSelection()
          return {
            steps,
            data: {
              pathId: created.pathId,
              name: String(args.name),
              stationCount: created.stationCount,
              stops: plan.details,
              stationStyleId: plan.stationStyle,
              candidates: plan.eligible,
              layout,
              surroundings,
            },
          }
        } catch (error) {
          for (let i = 0; i < steps; i++) await map.undo()
          throw error
        }
      })
      if (!outcome)
        return { ok: false, error: store.error.value || 'Route planning failed.', summary: 'Connector failed' }
      return {
        ok: true,
        undoSteps: outcome.steps,
        summary: `Created "${args.name}" #${outcome.data.pathId} with ${outcome.data.stationCount} existing stations`,
        data: outcome.data,
      }
    },
  },

  {
    name: 'create_parallel_corridor',
    description:
      'Create a new rail line running parallel along an existing reference line (or a station slice of it), automatically offsetting platforms, creating shared station clusters (connectionType 4), and resolving label overlaps.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['referencePathId', 'name'],
      additionalProperties: false,
      properties: {
        referencePathId: { type: 'integer', description: 'Existing line/path ID to run parallel to.' },
        name: { type: 'string', description: 'Name for the new parallel line.' },
        color: { type: 'string', description: 'Hex color (e.g. "#1e88e5").' },
        fromIndex: { type: 'integer', description: 'Optional 0-based start vertex index on referencePathId.' },
        toIndex: { type: 'integer', description: 'Optional 0-based end vertex index on referencePathId.' },
        fromStation: { type: 'string', description: 'Optional start station name on referencePathId.' },
        toStation: { type: 'string', description: 'Optional end station name on referencePathId.' },
        side: {
          type: 'string',
          enum: ['auto', 'left', 'right'],
          description: 'Offset side relative to corridor direction (default "auto" picks the less crowded side).',
        },
        offset: {
          type: 'number',
          description: 'Perpendicular offset distance in world units (default 36, range 24-80).',
        },
        headExtensions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional station names extending before the corridor start.',
        },
        tailExtensions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional station names extending after the corridor end.',
        },
        clusterStations: {
          type: 'boolean',
          description: 'Default true: automatically link paired platforms as station clusters (connectionType 4).',
        },
        layerId: { type: 'number' },
        styleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
        defaultStationStyleId: { oneOf: [{ type: 'number' }, { type: 'string' }] },
      },
    },
    async execute(args, { store }) {
      let undoSteps = 0
      const outcome = await store.perform(async (map) => {
        const plan = planParallelCorridor(map, store, args)
        const created = await createSingleLine(map, store, plan.spec, new Map())
        undoSteps = created.steps
        let clusters = 0
        try {
          if (args.clusterStations !== false && plan.pairedReferenceNodeIds.length > 0) {
            const pairs = plan.pairedReferenceNodeIds.map((item) => ({
              name: item.name,
              connectionType: 4,
              nodeIds: writable(store,{collection:'nodes',id:item.refNodeId}) ? [item.refNodeId, created.nodeIds[item.slotIndex]] : [created.nodeIds[item.slotIndex],item.refNodeId],
            }))
            const linked = await linkStations(map, store, { pairs })
            undoSteps += linked.steps
            clusters = linked.data.clusters
          }
          const repaired = await resolveLabels(map, store, [plan.referencePathId, created.pathId])
          undoSteps += repaired.steps
          store.select([
            { collection: 'paths', id: plan.referencePathId },
            { collection: 'paths', id: created.pathId },
          ])
          return {
            pathId: created.pathId,
            name: created.name,
            referencePathId: plan.referencePathId,
            side: plan.side,
            candidateScores: plan.scores,
            offset: plan.offset,
            stationCount: created.stationCount,
            nodeIds: created.nodeIds,
            clusters,
            layout: layoutReport(map, [plan.referencePathId, created.pathId]),
          }
        } catch (error) {
          for (let i = 0; i < undoSteps; i++) await map.undo()
          throw error
        }
      })
      if (!outcome) {
        return {
          ok: false,
          error: store.error.value || 'Failed to create parallel corridor.',
          summary: 'Parallel corridor failed',
        }
      }
      return {
        ok: true,
        undoSteps,
        summary: `Created parallel "${outcome.name}" #${outcome.pathId} (${outcome.stationCount} stations, ${outcome.clusters} clusters)`,
        data: outcome,
      }
    },
  },
  {
    name: 'create_line_with_stations',
    description:
      'Create a single line with its stations. By default (`reuseStationByName: true`), matching station names automatically reuse existing stations as shared interchanges.',
    mutates: true,
    parameters: LINE_SPEC_SCHEMA,
    async execute(args, { store }) {
      let undoSteps = 0
      const created = await store.perform(async (map) => {
        const index = buildStationNameIndex(map)
        const res = await createSingleLine(map, store, args, index)
        undoSteps = res.steps
        store.select([{ collection: 'paths', id: res.pathId }])
        return res
      })
      if (!created) {
        return {
          ok: false,
          error: store.error.value || 'Failed to create line (editor busy or in browse mode).',
          summary: 'Failed to create line',
        }
      }
      return {
        ok: true,
        undoSteps,
        summary: `Created "${created.name}" (${created.stationCount} stations, ${created.reusedCount} reused)`,
        data: {
          pathId: created.pathId,
          name: created.name,
          nodeIds: created.nodeIds,
          closureAdjusted: created.closureAdjusted,
          stationCount: created.stationCount,
          layout: store.map.value && layoutReport(store.map.value, [created.pathId]),
          newStationsCreated: created.createdCount,
          reusedStations: created.reusedCount,
        },
      }
    },
  },

  {
    name: 'create_lines_batch',
    description:
      'Create 1 to 6 lines. Name reuse is on by default. For two new parallel lines set reuseStationByName:false on the second (3+ qualifying matches are clustered and laid out automatically). Use layout:"ringCorridor" for a loop + through-line pair sharing a consecutive corridor (3+ common stops, 4+ other loop stops).',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['lines'],
      properties: {
        layout: {
          type: 'string',
          enum: ['anchors', 'ringCorridor'],
          description:
            'ringCorridor: supply two ordered station lists (one closed loop and one through line, no positions required). anchors: default, use supplied anchor positions.',
        },
        lines: {
          type: 'array',
          minItems: 1,
          maxItems: 6,
          items: LINE_SPEC_SCHEMA,
        },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const composed = args.layout === 'ringCorridor'
      const input = Array.isArray(args.lines) ? args.lines : []
      let lines = input
      if (lines.length === 0)
        return { ok: false, error: 'lines array is empty.', summary: 'No lines provided' }
      if (composed && input.some((l) => l?.kind && l.kind !== 'rail'))
        return { ok: false, error: 'Ring layouts require rail lines.', summary: 'Non-rail input' }
      if (lines.length > 6) return { ok: false, error: 'Maximum 6 lines per batch call.', summary: 'Too many lines' }

      let undoSteps = 0
      let autoClusters = 0
      const results = await store.perform(async (map) => {
        const specs = input as Record<string, unknown>[]
        const bounds = map.getBounds()
        const origin: Point = bounds ? [bounds[2] + 850, (bounds[1] + bounds[3]) / 2] : [0, 0]
        const plan = composed ? planRingCorridor(specs, origin) : undefined
        if (plan) lines = plan.lines
        const index = plan ? new Map<string, number>() : buildStationNameIndex(map)
        const vertices: number[][] = []
        const createdList: Array<{
          closureAdjusted: boolean
          pathId: number
          name: string
          stations: number
          reused: number
        }> = []
        try {
          for (const spec of lines) {
            if (!spec || typeof spec !== 'object') throw new Error('Invalid line specification.')
            const res = await createSingleLine(map, store, spec as Record<string, unknown>, index)
            undoSteps += res.steps
            vertices.push(res.nodeIds)
            createdList.push({
              closureAdjusted: res.closureAdjusted,
              pathId: res.pathId,
              name: res.name,
              stations: res.stationCount,
              reused: res.reusedCount,
            })
          }
          const lineSpecs = lines as Record<string, unknown>[]
          if (plan) {
            const pairs = plan.common.map(({ name }) => ({
              name,
              connectionType: 4,
              nodeIds: [plan.through, plan.loop].map(
                (i) => vertices[i][plan.plans[i].findIndex((n) => n.name === name)],
              ),
            }))
            const linked = await linkStations(map, store, { pairs })
            undoSteps += linked.steps
            autoClusters = linked.data.clusters
            const repair = await resolveLabels(
              map,
              store,
              createdList.map((l) => l.pathId),
            )
            undoSteps += repair.steps
          } else if (
            lineSpecs.length === 2 &&
            lineSpecs[1].reuseStationByName === false &&
            lineSpecs.every((s) => s.autoLayout !== false && (!s.kind || s.kind === 'rail')) &&
            createdList.every((l) => l.reused === 0)
          ) {
            const pathIds = createdList.map((l) => l.pathId)
            const matches = corridor(map, pathIds)
            if (matches.length >= 3) {
              const linked = await linkStations(map, store, { pathIds }, true)
              undoSteps += linked.steps
              autoClusters = linked.data.clusters
              const repair = await resolveLabels(map, store, pathIds)
              undoSteps += repair.steps
            }
          }
        } catch (e) {
          for (let i = 0; i < undoSteps; i++) await map.undo()
          throw e
        }
        if (createdList.length > 0) {
          store.select(createdList.map((item) => ({ collection: 'paths' as const, id: item.pathId })))
          if (plan) store.fitSelection()
        }
        return createdList
      })

      if (!results) {
        return {
          ok: false,
          error: store.error.value || 'Failed to create lines batch.',
          summary: 'Batch create failed',
        }
      }
      const totalStations = results.reduce((sum, item) => sum + item.stations, 0)
      const totalReused = results.reduce((sum, item) => sum + item.reused, 0)
      return {
        ok: true,
        undoSteps,
        summary: `Created ${results.length} lines (${totalStations} station stops, ${totalReused} reused, ${autoClusters} clusters)`,
        data: {
          lines: results,
          autoClusters,
          layout:
            store.map.value &&
            layoutReport(
              store.map.value,
              results.map((r) => r.pathId),
            ),
        },
      }
    },
  },

  {
    name: 'edit_path_structure',
    description:
      'Modify an existing line structure: extend from head/tail, insert or remove a vertex/station, replace a segment of vertices in place, split/merge/reverse a line, or update line geometry/corner radius.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['action', 'pathId'],
      properties: {
        action: {
          type: 'string',
          enum: [
            'extend',
            'insertStation',
            'removeVertex',
            'replaceSegment',
            'split',
            'merge',
            'reverse',
            'setGeometry',
            'setCorners',
          ],
        },
        pathId: { type: 'number', description: 'Target line/path ID.' },
        head: { type: 'boolean', description: 'For extend: true to extend from start of line, false from end.' },
        point: {
          type: 'array',
          items: { type: 'number' },
          minItems: 2,
          maxItems: 2,
          description: 'For extend/insertStation: [x, y] world coordinates.',
        },
        name: {
          type: 'string',
          description: 'For extend/insertStation: station name; for split: new branch line name.',
        },
        afterIndex: { type: 'number', description: 'For insertStation: insert after this 0-based vertex index.' },
        vertexIndex: { type: 'integer', description: 'For removeVertex: 0-based vertex index to remove.' },
        nodeId: { type: 'integer', description: 'For removeVertex: node ID to detach from the path.' },
        deleteOrphan: {
          type: 'boolean',
          description: 'For removeVertex: delete the detached node if unused by any other path (default true).',
        },
        stations: {
          type: 'array',
          description:
            'For replaceSegment: replacement vertices between startIndex and endIndex (inclusive). Each item is { existingId } or { name?, position: [x, y], station?, secondaryName? }.',
          items: {
            type: 'object',
            properties: {
              existingId: { type: 'number' },
              name: { type: 'string' },
              secondaryName: { type: 'string' },
              position: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
              station: { type: 'boolean' },
            },
          },
        },
        station: {
          type: 'boolean',
          description: 'For extend/insertStation: whether new vertex is a station (default true).',
        },
        targetNodeId: { type: 'number', description: 'For extend: optional existing node ID to connect to.' },
        splitIndex: { type: 'number', description: 'For split: 0-based vertex index where the line splits.' },
        otherPathId: { type: 'number', description: 'For merge: second path ID to merge into pathId.' },
        joinNodeId: { type: 'number', description: 'For merge: shared node ID where the two paths join.' },
        geometryKind: {
          type: 'string',
          enum: ['auto', 'polyline', 'diagonal', 'orthogonal', 'rotatedOrthogonal', 'quadratic', 'cubic'],
          description: 'For setGeometry: geometry routing kind.',
        },
        cornerRadius: { type: 'number', description: 'For setCorners: corner radius in world units.' },
        startIndex: {
          type: 'number',
          description: 'For setGeometry/setCorners/replaceSegment: start vertex index (default 0).',
        },
        endIndex: {
          type: 'number',
          description: 'For setGeometry/setCorners/replaceSegment: end vertex index (default last vertex).',
        },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const action = String(args.action)
      const pathId = Number(args.pathId)
      if (!Number.isFinite(pathId)) return { ok: false, error: 'Invalid pathId.', summary: 'Invalid pathId' }

      let undoSteps = 0
      const result = await store.perform(async (map) => {
        const path = map.get({ collection: 'paths', id: pathId })
        if (!path) throw new Error(`Path ${pathId} not found.`)

        if (action === 'extend') {
          const point = asPoint(args.point)
          if (!point) throw new Error('extend requires [x, y] point.')
          const head = Boolean(args.head)
          const beforeIds = new Set(path.nodeIds)
          const createdRefs = await map.editWithTool({
            op: 'extendPath',
            id: pathId,
            head,
            point,
            ordinary: args.station === false,
            target: Number.isFinite(Number(args.targetNodeId)) ? Number(args.targetNodeId) : undefined,
          })
          undoSteps += 1
          let newNodeRef = createdRefs.find((ref) => ref.collection === 'nodes')
          if (!newNodeRef) {
            const updated = map.get({ collection: 'paths', id: pathId })
            const candidateId = updated
              ? head
                ? updated.nodeIds[0]
                : updated.nodeIds[updated.nodeIds.length - 1]
              : undefined
            if (candidateId !== undefined && !beforeIds.has(candidateId)) {
              newNodeRef = { collection: 'nodes', id: candidateId }
            }
          }
          if (newNodeRef && typeof args.name === 'string' && args.name.trim()) {
            await map.edit([setCommand(newNodeRef, '/name', args.name.trim())])
            undoSteps += 1
          }
          return {
            summary: `Extended path ${pathId}`,
            data: { pathId, nodeId: newNodeRef?.id, created: createdRefs },
          }
        }

        if (action === 'insertStation') {
          const point = asPoint(args.point)
          const after = Number(args.afterIndex)
          if (!point || !Number.isInteger(after)) {
            throw new Error('insertStation requires valid point and integer afterIndex.')
          }
          const beforeIds = new Set(path.nodeIds)
          const createdRefs = await map.editWithTool({
            op: 'insertPathVertex',
            path: pathId,
            after,
            point,
            direction: 0,
            station: args.station !== false,
          })
          undoSteps += 1
          let newNodeRef = createdRefs.find((ref) => ref.collection === 'nodes')
          if (!newNodeRef) {
            const updated = map.get({ collection: 'paths', id: pathId })
            const candidateId = updated?.nodeIds[after + 1]
            if (candidateId !== undefined && !beforeIds.has(candidateId)) {
              newNodeRef = { collection: 'nodes', id: candidateId }
            }
          }
          if (newNodeRef && typeof args.name === 'string' && args.name.trim()) {
            await map.edit([setCommand(newNodeRef, '/name', args.name.trim())])
            undoSteps += 1
          }
          return {
            summary: `Inserted ${args.station === false ? 'bend' : 'station'} into path ${pathId}`,
            data: { pathId, nodeId: newNodeRef?.id, created: createdRefs },
          }
        }

        if (action === 'removeVertex') {
          if (path.nodeIds.length <= 2) {
            throw new Error('Cannot remove vertex: a path must keep at least 2 vertices.')
          }
          let targetIndex = -1
          if (Number.isInteger(Number(args.vertexIndex))) {
            targetIndex = Number(args.vertexIndex)
            if (targetIndex < 0 || targetIndex >= path.nodeIds.length) {
              throw new Error(`vertexIndex ${targetIndex} out of range (0..${path.nodeIds.length - 1}).`)
            }
          } else if (Number.isInteger(Number(args.nodeId))) {
            targetIndex = path.nodeIds.indexOf(Number(args.nodeId))
            if (targetIndex < 0) {
              throw new Error(`Node ${args.nodeId} is not on path ${pathId}.`)
            }
          } else {
            throw new Error('removeVertex requires vertexIndex or nodeId.')
          }
          const removedNodeId = path.nodeIds[targetIndex]
          const nextNodeIds = path.nodeIds.filter((_, idx) => idx !== targetIndex)
          if (nextNodeIds.length < 2) {
            throw new Error('Cannot remove vertex: a path must keep at least 2 vertices.')
          }
          const commands: Command[] = [
            { op: 'put', collection: 'paths', value: { ...path, nodeIds: nextNodeIds } },
          ]
          const stillUsedOnPath = nextNodeIds.includes(removedNodeId)
          const otherPaths = map.connectedPaths(removedNodeId).filter((pid) => pid !== pathId)
          let deletedNode = false
          if (
            args.deleteOrphan !== false &&
            !stillUsedOnPath &&
            otherPaths.length === 0 &&
            !store.isLocked({ collection: 'nodes', id: removedNodeId })
          ) {
            commands.push({ op: 'remove', target: { collection: 'nodes', id: removedNodeId } })
            deletedNode = true
          }
          await map.edit(commands)
          undoSteps += 1
          return {
            summary: `Removed vertex #${targetIndex} (node ${removedNodeId}) from path ${pathId}`,
            data: { pathId, removedNodeId, deletedNode, vertexCount: nextNodeIds.length },
          }
        }

        if (action === 'replaceSegment') {
          const start = Number(args.startIndex)
          const end = Number(args.endIndex)
          if (
            !Number.isInteger(start) ||
            !Number.isInteger(end) ||
            start < 0 ||
            end >= path.nodeIds.length ||
            start > end
          ) {
            throw new Error(`replaceSegment requires valid 0 <= startIndex <= endIndex < ${path.nodeIds.length}.`)
          }
          const rawStops = Array.isArray(args.stations) ? args.stations : []
          const newNodePayloads: NewEntity<'nodes'>[] = []
          const replacementSlots: Array<{ existingId?: number; newIndex?: number }> = []
          for (const raw of rawStops) {
            const entry = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
            if (Number.isFinite(Number(entry.existingId))) {
              const id = Number(entry.existingId)
              if (!map.get({ collection: 'nodes', id })) throw new Error(`Existing node ${id} not found.`)
              replacementSlots.push({ existingId: id })
            } else {
              const pos = asPoint(entry.position)
              if (!pos) throw new Error('Each new vertex in replaceSegment requires a [x, y] position.')
              const isStation = typeof entry.station === 'boolean' ? entry.station : true
              const newIndex = newNodePayloads.length
              const payload: NewEntity<'nodes'> = {
                name: typeof entry.name === 'string' ? entry.name.trim() : '',
                position: [pos[0], pos[1]],
                station: isStation,
                mapLayerId: path.mapLayerId ?? store.layer.value,
              }
              if (typeof entry.secondaryName === 'string' && entry.secondaryName.trim()) {
                payload.secondaryName = entry.secondaryName.trim()
              }
              if (isStation && path.defaultStationStyleId !== undefined) {
                payload.stationStyleId = path.defaultStationStyleId
              }
              newNodePayloads.push(payload)
              replacementSlots.push({ newIndex })
            }
          }
          const finalLength = path.nodeIds.length - (end - start + 1) + replacementSlots.length
          if (finalLength < 2) {
            throw new Error('replaceSegment must leave at least 2 vertices on the path.')
          }
          let createdNodes: Array<{ id: number }> = []
          if (newNodePayloads.length > 0) {
            createdNodes = await map.createMany('nodes', newNodePayloads)
            undoSteps += 1
          }
          try {
            const replacedIds = replacementSlots.map((slot) =>
              slot.existingId !== undefined ? slot.existingId : createdNodes[slot.newIndex!].id,
            )
            const nextNodeIds = [...path.nodeIds.slice(0, start), ...replacedIds, ...path.nodeIds.slice(end + 1)]
            await map.edit([{ op: 'put', collection: 'paths', value: { ...path, nodeIds: nextNodeIds } }])
            undoSteps += 1
            return {
              summary: `Replaced vertices [${start}..${end}] on path ${pathId} with ${replacedIds.length} vertex(es)`,
              data: { pathId, nodeIds: nextNodeIds, insertedNodeIds: replacedIds },
            }
          } catch (error) {
            for (let i = 0; i < undoSteps; i++) await map.undo()
            undoSteps = 0
            throw error
          }
        }

        if (action === 'split') {
          const index = Number(args.splitIndex)
          const splitName = String(args.name || `${path.name || 'Line'} B`).trim()
          if (!Number.isInteger(index)) throw new Error('split requires integer splitIndex.')
          await map.splitPath(pathId, index, splitName)
          undoSteps += 1
          return { summary: `Split path ${pathId} at index ${index}`, data: { pathId, index, name: splitName } }
        }

        if (action === 'merge') {
          const other = Number(args.otherPathId)
          const join = Number(args.joinNodeId)
          if (!Number.isFinite(other) || !Number.isFinite(join)) {
            throw new Error('merge requires otherPathId and joinNodeId.')
          }
          await map.mergePaths(pathId, other, join)
          undoSteps += 1
          return { summary: `Merged path ${other} into ${pathId}`, data: { primary: pathId, other, join } }
        }

        if (action === 'reverse') {
          await map.reversePath(pathId)
          undoSteps += 1
          return { summary: `Reversed path ${pathId}`, data: { pathId } }
        }

        if (action === 'setGeometry') {
          const kind = String(args.geometryKind || 'auto') as PathGeometry['kind']
          const hasRange = Number.isInteger(Number(args.startIndex)) || Number.isInteger(Number(args.endIndex))
          if (!hasRange) {
            await map.patch({ collection: 'paths', id: pathId }, { geometry: { ...(path.geometry ?? {}), kind } })
            undoSteps += 1
            return { summary: `Set geometry of path ${pathId} to ${kind}`, data: { pathId, kind, scope: 'path' } }
          }
          const start = Number.isInteger(Number(args.startIndex)) ? Number(args.startIndex) : 0
          const end = Number.isInteger(Number(args.endIndex))
            ? Number(args.endIndex)
            : Math.max(0, path.nodeIds.length - 1)
          await map.editWithTool({ op: 'geometry', id: pathId, start, end, geometry: { kind } })
          undoSteps += 1
          return {
            summary: `Set segment geometry of path ${pathId} to ${kind}`,
            data: { pathId, kind, start, end, scope: 'segment' },
          }
        }

        if (action === 'setCorners') {
          const radius = Number(args.cornerRadius)
          if (!Number.isFinite(radius) || radius < 0) throw new Error('setCorners requires non-negative cornerRadius.')
          const hasRange = Number.isInteger(Number(args.startIndex)) || Number.isInteger(Number(args.endIndex))
          if (!hasRange) {
            await map.patch(
              { collection: 'paths', id: pathId },
              { geometry: { ...(path.geometry ?? {}), corner: radius } },
            )
            undoSteps += 1
            return {
              summary: `Set corner radius of path ${pathId} to ${radius}`,
              data: { pathId, radius, scope: 'path' },
            }
          }
          const start = Number.isInteger(Number(args.startIndex)) ? Number(args.startIndex) : 0
          const end = Number.isInteger(Number(args.endIndex))
            ? Number(args.endIndex)
            : Math.max(0, path.nodeIds.length - 1)
          await map.editWithTool({ op: 'corners', id: pathId, start, end, radius })
          undoSteps += 1
          return {
            summary: `Set segment corner radius of path ${pathId} to ${radius}`,
            data: { pathId, radius, start, end, scope: 'segment' },
          }
        }

        throw new Error(`Unsupported action: ${action}`)
      })

      if (!result) {
        return {
          ok: false,
          error: store.error.value || `Failed to execute ${action} on path ${pathId}.`,
          summary: `Failed: ${action}`,
        }
      }
      return { ok: true, undoSteps, summary: result.summary, data: result.data }
    },
  },

  {
    name: 'connect_interchange',
    description:
      'Create one or many interchange connections in a single step (pass `pairs` for batch parallel stations, or `nodeIds` for one), or merge two nodes into a single shared station.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['mode'],
      properties: {
        mode: {
          type: 'string',
          enum: ['interchange', 'merge'],
          description:
            '"interchange" links stations with transfer connectors; "merge" merges sourceNodeId into targetNodeId (note: any existing interchange referencing sourceNodeId is automatically cleaned up).',
        },
        pathIds: {
          type: 'array',
          minItems: 2,
          maxItems: 2,
          items: { type: 'integer' },
          description:
            'Two parallel paths. Auto-match adjacent same-name stops and create or repair clusters. Use instead of pairs.',
        },
        connectionType: {
          type: 'integer',
          enum: [0, 1, 2, 3, 4],
          description:
            '4 = shared station symbol and name, 0 = ordinary, 1/2 = out of station, 3 = marker. Nearby namesakes default to 4.',
        },
        nodeIds: {
          type: 'array',
          items: { type: 'number' },
          minItems: 2,
          description: 'For single interchange: array of station node IDs to link.',
        },
        name: { type: 'string', description: 'Optional name for single interchange.' },
        pairs: {
          type: 'array',
          minItems: 1,
          description:
            'For batch interchanges (e.g. parallel corridor stations): array of { nodeIds, name? } created in one undo step.',
          items: {
            type: 'object',
            required: ['nodeIds'],
            properties: {
              nodeIds: { type: 'array', items: { type: 'number' }, minItems: 2 },
              name: { type: 'string' },
              connectionType: { type: 'integer', enum: [0, 1, 2, 3, 4] },
            },
          },
        },
        sourceNodeId: { type: 'number', description: 'For mode="merge": node ID to merge away.' },
        targetNodeId: { type: 'number', description: 'For mode="merge": node ID to keep.' },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const mode = String(args.mode)
      let undoSteps = 0
      const result = await store.perform(async (map) => {
        if (mode === 'interchange') {
          const result = await linkStations(map, store, args)
          undoSteps = result.steps
          return result
        }
        if (mode === 'merge') {
          const source = Number(args.sourceNodeId)
          const target = Number(args.targetNodeId)
          if (!Number.isFinite(source) || !Number.isFinite(target) || source === target) {
            throw new Error('merge mode requires distinct sourceNodeId and targetNodeId.')
          }
          await map.editWithTool({ op: 'mergeNodes', source, target })
          undoSteps += 1
          return {
            summary: `Merged station ${source} into ${target}`,
            data: { source, target },
          }
        }
        throw new Error(`Unsupported mode: ${mode}`)
      })
      if (!result) {
        return {
          ok: false,
          error: store.error.value || 'Failed to connect interchange.',
          summary: 'Interchange failed',
        }
      }
      return { ok: true, undoSteps, summary: result.summary, data: result.data }
    },
  },

  {
    name: 'layout_and_align',
    description:
      'Use Railability Core native geometry layout tools to align targets, evenly distribute stations along a line, move an entire line, or adjust station label layout.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: ['align', 'distribute', 'movePath', 'labelLayout', 'resolveLabels', 'composeRing'],
        },
        pathIds: {
          type: 'array',
          items: { type: 'integer' },
          description:
            'composeRing: [throughPathId,loopPathId] to recompose two existing routes around a bent shared corridor. resolveLabels: path IDs for label repair only.',
        },
        targets: {
          type: 'array',
          description: 'For align / labelLayout: array of { collection, id } references.',
          items: {
            type: 'object',
            required: ['collection', 'id'],
            properties: {
              collection: { type: 'string', enum: ['nodes', 'paths', 'annotations', 'interchanges'] },
              id: { type: 'number' },
            },
          },
        },
        mode: {
          type: 'string',
          description:
            'For align: "left"|"right"|"top"|"bottom"|"center-x"|"center-y"|"space-x"|"space-y". For labelLayout: "offset"|"alternate"|"horizontal"|"vertical"|"main-size"|"secondary-size" (default "offset").',
        },
        pathId: { type: 'number', description: 'For distribute / movePath: target path ID.' },
        startIndex: { type: 'number', description: 'For distribute: start vertex index (default 0).' },
        endIndex: { type: 'number', description: 'For distribute: end vertex index (default last vertex).' },
        fixedNodeIds: {
          type: 'array',
          items: { type: 'number' },
          description: 'For distribute: node IDs to keep fixed.',
        },
        delta: {
          type: 'array',
          items: { type: 'number' },
          minItems: 2,
          maxItems: 2,
          description: 'For movePath: [dx, dy] world offset.',
        },
        x: { type: 'number', description: 'For labelLayout: horizontal offset.' },
        y: { type: 'number', description: 'For labelLayout: vertical offset.' },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const action = String(args.action)
      let undoSteps = 0
      const result = await store.perform(async (map) => {
        if (action === 'align') {
          const targets = asObjectRefs(args.targets)
          const mode = String(args.mode || 'horizontal')
          if (targets.length < 2) throw new Error('align requires at least 2 targets.')
          await map.editWithTool({ op: 'align', targets, mode })
          undoSteps += 1
          return { summary: `Aligned ${targets.length} objects (${mode})`, data: { count: targets.length, mode } }
        }
        if (action === 'distribute') {
          const pathId = Number(args.pathId)
          const path = map.get({ collection: 'paths', id: pathId })
          if (!path) throw new Error(`Path ${pathId} not found.`)
          const start = Number.isInteger(Number(args.startIndex)) ? Number(args.startIndex) : 0
          const end = Number.isInteger(Number(args.endIndex))
            ? Number(args.endIndex)
            : Math.max(0, path.nodeIds.length - 1)
          const fixed = Array.isArray(args.fixedNodeIds) ? args.fixedNodeIds.map(Number).filter(Number.isFinite) : []
          await map.editWithTool({ op: 'distribute', id: pathId, start, end, fixed })
          undoSteps += 1
          return { summary: `Distributed stations on path ${pathId}`, data: { pathId, start, end } }
        }
        if (action === 'movePath') {
          const pathId = Number(args.pathId)
          const delta = asPoint(args.delta)
          if (!Number.isFinite(pathId) || !delta) throw new Error('movePath requires pathId and [dx, dy] delta.')
          await map.editWithTool({ op: 'movePath', id: pathId, delta })
          undoSteps += 1
          return { summary: `Moved path ${pathId} by [${delta[0]}, ${delta[1]}]`, data: { pathId, delta } }
        }
        if (action === 'composeRing') {
          const pathIds = Array.isArray(args.pathIds) ? args.pathIds.map(Number) : []
          const result = await reflowCorridor(map, store, pathIds)
          store.select(pathIds.map((id) => ({ collection: 'paths' as const, id })))
          store.fitSelection()
          undoSteps = result.steps
          return { summary: `Recomposed ring with ${result.data.clusters} shared stops`, data: result.data }
        }
        if (action === 'resolveLabels') {
          const result = await resolveLabels(map, store, Array.isArray(args.pathIds) ? args.pathIds.map(Number) : [])
          undoSteps = result.steps
          return {
            summary: `${result.data.issueCount} possible label conflicts remaining`,
            data: result.data,
          }
        }
        if (action === 'labelLayout') {
          const targets = asObjectRefs(args.targets)
          if (targets.length === 0) throw new Error('labelLayout requires at least 1 target.')
          const mode = String(args.mode || 'offset')
          const x = Number.isFinite(Number(args.x)) ? Number(args.x) : 0
          const y = Number.isFinite(Number(args.y)) ? Number(args.y) : 0
          await map.editWithTool({ op: 'labelLayout', targets, mode, x, y })
          undoSteps += 1
          return {
            summary: `Updated label layout for ${targets.length} objects`,
            data: { count: targets.length, mode, x, y },
          }
        }
        throw new Error(`Unsupported layout action: ${action}`)
      })
      if (!result) {
        return {
          ok: false,
          error: store.error.value || `Layout action ${action} failed.`,
          summary: `Failed: ${action}`,
        }
      }
      return { ok: true, undoSteps, summary: result.summary, data: result.data }
    },
  },

  {
    name: 'create_annotations',
    description:
      'Create one or more map annotations in a single step: text titles/labels or line badges (`kind: "lineBadge"` referencing `targetId`).',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['items'],
      additionalProperties: false,
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems: 40,
          items: {
            type: 'object',
            required: ['position'],
            properties: {
              kind: {
                type: 'string',
                enum: ['text', 'lineBadge'],
                description: 'Default "text". Use "lineBadge" with targetId (pathId) for legend keys.',
              },
              position: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
              text: { type: 'string', description: 'Primary text (for text annotations).' },
              secondaryText: { type: 'string', description: 'Optional secondary/subtitle text.' },
              targetId: { type: 'integer', description: 'For kind="lineBadge": path ID to display.' },
              color: { type: 'string', description: 'Optional text color #RRGGBB.' },
              size: { type: 'number', description: 'Optional scale multiplier (default 1.0).' },
              secondarySize: { type: 'number', description: 'Optional secondary text scale multiplier.' },
              anchor: {
                type: 'array',
                items: { type: 'number' },
                minItems: 2,
                maxItems: 2,
                description: 'Optional alignment anchor [ax, ay] (e.g. [0, 0] center, [1, 0] left-aligned).',
              },
              layerId: { type: 'number' },
            },
          },
        },
      },
    },
    async execute(args, { store }) {
      const items = Array.isArray(args.items) ? args.items : []
      if (items.length === 0) return { ok: false, error: 'items array is empty.', summary: 'No annotations provided' }
      const outcome = await store.perform(async (map) => {
        const payloads: NewEntity<'annotations'>[] = []
        for (let i = 0; i < items.length; i++) {
          const item = items[i] as Record<string, unknown>
          const pos = asPoint(item?.position)
          if (!pos) throw new Error(`items[${i}] requires valid [x, y] position.`)
          const layerId = Number.isFinite(Number(item.layerId)) ? Number(item.layerId) : store.layer.value
          const kind = item.kind === 'lineBadge' ? 'lineBadge' : 'text'
          if (kind === 'lineBadge') {
            const targetId = Number(item.targetId)
            if (!Number.isFinite(targetId) || !map.get({ collection: 'paths', id: targetId })) {
              throw new Error(`items[${i}] lineBadge requires an existing targetId (pathId).`)
            }
            const style: Record<string, JsonValue> = {}
            if (Number.isFinite(Number(item.size))) style.size = Number(item.size)
            payloads.push({
              kind: 'lineBadge',
              targetId,
              position: [pos[0], pos[1]],
              mapLayerId: layerId,
              ...(Object.keys(style).length ? { style } : {}),
            })
          } else {
            const text = typeof item.text === 'string' ? item.text.trim() : ''
            if (!text) throw new Error(`items[${i}] text annotation requires non-empty text.`)
            const style: Record<string, JsonValue> = {}
            if (Number.isFinite(Number(item.size))) style.size = Number(item.size)
            if (typeof item.color === 'string' && item.color.trim()) style.color = item.color.trim()
            const secondaryStyle: Record<string, JsonValue> = {}
            if (Number.isFinite(Number(item.secondarySize))) secondaryStyle.size = Number(item.secondarySize)
            const anchor = asPoint(item.anchor)
            const payload: NewEntity<'annotations'> = {
              text,
              position: [pos[0], pos[1]],
              mapLayerId: layerId,
            }
            if (typeof item.secondaryText === 'string' && item.secondaryText.trim()) {
              payload.secondaryText = item.secondaryText.trim()
            }
            if (anchor) payload.anchor = [anchor[0], anchor[1]]
            if (Object.keys(style).length) payload.style = style
            if (Object.keys(secondaryStyle).length) payload.secondaryStyle = secondaryStyle
            payloads.push(payload)
          }
        }
        const created = await map.createMany('annotations', payloads)
        return created.map((a) => a.id)
      })
      if (!outcome) {
        return {
          ok: false,
          error: store.error.value || 'Failed to create annotations.',
          summary: 'Create annotations failed',
        }
      }
      return {
        ok: true,
        undoSteps: 1,
        summary: `Created ${outcome.length} annotation(s)`,
        data: { annotationIds: outcome, count: outcome.length },
      }
    },
  },

  {
    name: 'manage_layers',
    description:
      'Create a new map layer, update an existing layer (name, visible, locked), or switch the active drawing layer.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['action'],
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['create', 'update', 'setActive'] },
        layerId: { type: 'integer', description: 'For update/setActive: target mapLayer ID.' },
        name: { type: 'string', description: 'For create/update: layer name.' },
        visible: { type: 'boolean', description: 'For create/update: layer visibility.' },
        locked: { type: 'boolean', description: 'For create/update: layer lock state.' },
        setActive: { type: 'boolean', description: 'For create: switch active layer to the newly created layer (default true).' },
      },
    },
    async execute(args, { store }) {
      const action = String(args.action)
      if (action === 'setActive') {
        const layerId = Number(args.layerId)
        const map = store.map.value
        if (!map) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
        const layer = map.get({ collection: 'mapLayers', id: layerId })
        if (!layer) return { ok: false, error: `Layer ${layerId} not found.`, summary: 'Layer not found' }
        store.layer.value = layerId
        return {
          ok: true,
          undoSteps: 0,
          summary: `Switched active layer to "${layer.name}" (#${layerId})`,
          data: { layerId, name: layer.name },
        }
      }
      const outcome = await store.perform(async (map) => {
        if (action === 'create') {
          const name = String(args.name ?? '').trim()
          if (!name) throw new Error('create requires a non-empty layer name.')
          const payload: NewEntity<'mapLayers'> = {
            name,
            visible: args.visible !== false,
            locked: Boolean(args.locked),
          }
          const [created] = await map.createMany('mapLayers', [payload])
          if (args.setActive !== false) {
            store.layer.value = created.id
          }
          return {
            summary: `Created layer "${created.name}" (#${created.id})`,
            data: { layerId: created.id, name: created.name, active: args.setActive !== false },
          }
        }
        if (action === 'update') {
          const layerId = Number(args.layerId)
          const layer = map.get({ collection: 'mapLayers', id: layerId })
          if (!layer) throw new Error(`Layer ${layerId} not found.`)
          const cmds: Command[] = []
          const target: ObjectRef<'mapLayers'> = { collection: 'mapLayers', id: layerId }
          if (typeof args.name === 'string' && args.name.trim()) {
            cmds.push(setCommand(target, '/name', args.name.trim()))
          }
          if (typeof args.visible === 'boolean') cmds.push(setCommand(target, '/visible', args.visible))
          if (typeof args.locked === 'boolean') cmds.push(setCommand(target, '/locked', args.locked))
          if (cmds.length === 0) throw new Error('update requires at least one of name, visible, locked.')
          await map.edit(cmds)
          return {
            summary: `Updated layer #${layerId}`,
            data: { layerId, updatedFields: cmds.length },
          }
        }
        throw new Error(`Unsupported layer action: ${action}`)
      })
      if (!outcome) {
        return {
          ok: false,
          error: store.error.value || `Layer action ${action} failed.`,
          summary: `Layer ${action} failed`,
        }
      }
      return { ok: true, undoSteps: 1, summary: outcome.summary, data: outcome.data }
    },
  },

  {
    name: 'update_objects',
    description:
      'Update supported properties on existing objects. Allowed fields by collection: ' +
      'nodes: name, secondaryName, position ([x,y]), x, y, labelOffset ([x,y]), labelScale, labelHaloOpacity, labelColor, labelSecondaryColor, labelOrientation ("horizontal"|"vertical"), stationNameSize, stationSecondaryNameSize, separateCluster, stationStyleId, clusterStyleId, layer, visible, locked; ' +
      'paths: name, secondaryName, color, width, opacity, styleId, defaultStationStyleId, cap ("butt"|"round"|"square"), stationScale, stationLabelScale, layer, visible, locked; ' +
      'annotations: text, secondaryText, position ([x,y]), x, y, opacity, style/color, style/size, iconSize, layer, visible, locked; ' +
      'interchanges: connectionType (0-4), layer, visible, locked; ' +
      'mapLayers: name, visible, locked.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['updates'],
      properties: {
        updates: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['collection', 'id', 'fields'],
            properties: {
              collection: {
                type: 'string',
                enum: ['nodes', 'paths', 'annotations', 'interchanges', 'mapLayers'],
              },
              id: { type: 'number' },
              fields: {
                type: 'object',
                description:
                  'Key-value map of supported fields for the target collection (see tool description for exact allowed fields).',
              },
            },
          },
        },
      },
      additionalProperties: false,
    },
    async execute(args, { store }) {
      const updates = Array.isArray(args.updates) ? args.updates : []
      if (updates.length === 0) return { ok: false, error: 'updates array is empty.', summary: 'No updates provided' }

      const allowedFieldsByCollection: Record<string, Set<string>> = {
        nodes: new Set([
          'name',
          'secondaryName',
          'position',
          'pos',
          'x',
          'y',
          'labelOffset',
          'labelScale',
          'labelHaloOpacity',
          'labelColor',
          'labelSecondaryColor',
          'labelOrientation',
          'stationNameSize',
          'stationSecondaryNameSize',
          'separateCluster',
          'stationStyleId',
          'clusterStyleId',
          'layer',
          'visible',
          'locked',
        ]),
        paths: new Set([
          'name',
          'secondaryName',
          'color',
          'width',
          'opacity',
          'styleId',
          'defaultStationStyleId',
          'cap',
          'stationScale',
          'stationLabelScale',
          'layer',
          'visible',
          'locked',
        ]),
        annotations: new Set([
          'text',
          'secondaryText',
          'position',
          'pos',
          'x',
          'y',
          'opacity',
          'style/color',
          'style/size',
          'iconSize',
          'layer',
          'visible',
          'locked',
        ]),
        interchanges: new Set(['connectionType', 'layer', 'visible', 'locked']),
        mapLayers: new Set(['name', 'visible', 'locked']),
      }

      const commands: Command[] = []
      const commandOrigins: Array<{ updateIndex: number; target: ObjectRef; field: string }> = []
      const nodeStylePatches: Array<{ target: ObjectRef<'nodes'>; patch: Record<string, StyleReference> }> = []
      const pathStyleFields = new Set(['styleId', 'defaultStationStyleId'])
      const nodeStyleFields = new Set(['stationStyleId', 'clusterStyleId'])

      for (let updateIndex = 0; updateIndex < updates.length; updateIndex++) {
        const item = updates[updateIndex]
        if (!item || typeof item !== 'object') continue
        const collection = String((item as { collection?: unknown }).collection) as Collection
        const allowed = allowedFieldsByCollection[collection]
        if (!allowed) {
          return {
            ok: false,
            error: `Unsupported collection "${collection}". Allowed: nodes, paths, annotations, interchanges, mapLayers.`,
            summary: 'Unsupported collection',
          }
        }
        const id = Number((item as { id?: unknown }).id)
        const fields = (item as { fields?: unknown }).fields
        if (!Number.isFinite(id) || !fields || typeof fields !== 'object' || Array.isArray(fields)) continue
        const target: ObjectRef = { collection, id }
        const pushCmd = (cmd: Command, field: string) => {
          commands.push(cmd)
          commandOrigins.push({ updateIndex, target, field })
        }
        const pendingNodeStyle: Record<string, StyleReference> = {}
        for (const [rawKey, value] of Object.entries(fields as Record<string, unknown>)) {
          if (value === undefined) continue
          const key = rawKey.replace(/^\/+/, '')
          if (collection === 'nodes' && ['station', 'isStation', 'showLabel', 'labelVisible'].includes(key)) {
            return {
              ok: false,
              summary: 'Unsupported station property',
              error:
                'Use connect_interchange mode interchange with pathIds or nodeIds and connectionType 4 for one shared name. Use labelOffset:[x,y] for placement. Never hide the station.',
            }
          }
          if (!allowed.has(key)) {
            return {
              ok: false,
              summary: `Unsupported field "${key}"`,
              error: `Field "${key}" is not supported on ${collection}. Allowed fields: ${[...allowed].join(', ')}.`,
            }
          }
          if (key === 'position' || key === 'pos') {
            const pt = asPoint(value)
            if (!pt)
              return { ok: false, error: `Invalid position for ${collection}:${id}`, summary: 'Invalid position' }
            pushCmd(setCommand(target, '/position/0', pt[0]), 'position')
            pushCmd(setCommand(target, '/position/1', pt[1]), 'position')
            continue
          }
          if (key === 'x' && Number.isFinite(Number(value))) {
            pushCmd(setCommand(target, '/position/0', Number(value)), 'x')
            continue
          }
          if (key === 'y' && Number.isFinite(Number(value))) {
            pushCmd(setCommand(target, '/position/1', Number(value)), 'y')
            continue
          }
          if (key === 'labelOffset') {
            const pt = asPoint(value)
            if (!pt)
              return { ok: false, error: `Invalid labelOffset for ${collection}:${id}`, summary: 'Invalid labelOffset' }
            pushCmd(setCommand(target, '/labelOffset/0', pt[0]), 'labelOffset')
            pushCmd(setCommand(target, '/labelOffset/1', pt[1]), 'labelOffset')
            continue
          }
          if (collection === 'nodes' && nodeStyleFields.has(key)) {
            const ref = normalizeEntityStyleRef(value)
            if (ref === undefined) {
              return { ok: false, error: `Invalid ${key} for nodes:${id}`, summary: `Invalid ${key}` }
            }
            pendingNodeStyle[key] = ref
            continue
          }
          if (
            (pathStyleFields.has(key) || (collection === 'interchanges' && key === 'connectionType')) &&
            typeof value === 'number'
          ) {
            pushCmd(setCommand(target, key, String(value)), key)
            continue
          }
          pushCmd(setCommand(target, key, value as JsonValue), key)
        }
        if (Object.keys(pendingNodeStyle).length > 0 && collection === 'nodes') {
          nodeStylePatches.push({ target: { collection: 'nodes', id }, patch: pendingNodeStyle })
        }
      }
      if (commands.length === 0 && nodeStylePatches.length === 0) {
        return { ok: false, error: 'No valid property updates found.', summary: 'No valid updates' }
      }

      let undoSteps = 0
      const outcome = await store.perform(async (map) => {
        let revision = map.getInfo().revision
        if (commands.length > 0) {
          const info = await map.edit(commands)
          revision = info.revision
          undoSteps += 1
        }
        for (const entry of nodeStylePatches) {
          const info = await map.patch(entry.target, entry.patch)
          revision = info.revision
          undoSteps += 1
        }
        return { revision }
      })
      if (!outcome) {
        let detail = store.error.value || 'Failed to update objects (may be locked or invalid field).'
        const match = detail.match(/Command\s+(\d+)/)
        if (match) {
          const origin = commandOrigins[Number(match[1])]
          if (origin) {
            detail = `updates[${origin.updateIndex}] (${origin.target.collection}:${origin.target.id}, field "${origin.field}"): ${detail}`
          }
        }
        return {
          ok: false,
          error: detail,
          summary: 'Update failed',
        }
      }
      return {
        ok: true,
        undoSteps,
        summary: `Updated ${updates.length} object(s) (${commands.length + nodeStylePatches.length} changes)`,
        data: {
          updatedObjects: updates.length,
          commandCount: commands.length + nodeStylePatches.length,
          revision: outcome.revision,
        },
      }
    },
  },

  {
    name: 'delete_objects',
    description:
      'Delete specified objects from the map. Deleting any line/path or more than 3 objects requires user confirmation.',
    mutates: true,
    parameters: {
      type: 'object',
      required: ['targets'],
      properties: {
        targets: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['collection', 'id'],
            properties: {
              collection: { type: 'string', enum: ['nodes', 'paths', 'annotations', 'interchanges'] },
              id: { type: 'number' },
            },
          },
        },
      },
      additionalProperties: false,
    },
    requiresConfirmation(args) {
      const targets = asObjectRefs(args.targets)
      const pathCount = targets.filter((item) => item.collection === 'paths').length
      if (pathCount > 0 || targets.length > 3) {
        return `Delete ${targets.length} object(s)${pathCount > 0 ? ` (including ${pathCount} line(s))` : ''}`
      }
      return null
    },
    async execute(args, { store }) {
      const targets = asObjectRefs(args.targets)
      if (targets.length === 0) return { ok: false, error: 'No valid targets provided.', summary: 'No targets' }
      const result = await store.perform(async (map) => {
        await map.editWithTool({ op: 'deleteSelection', targets })
        return targets.length
      })
      if (result === undefined) {
        return { ok: false, error: store.error.value || 'Failed to delete objects.', summary: 'Delete failed' }
      }
      return {
        ok: true,
        undoSteps: 1,
        summary: `Deleted ${result} object(s)`,
        data: { deletedCount: result },
      }
    },
  },
]
