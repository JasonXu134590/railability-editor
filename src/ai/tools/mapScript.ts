import { arrangeStyledLabels, tidyLeaders } from './styledLabels'
import { runSandbox } from './mapSandbox'
import type {
  Collection,
  Collections,
  Command,
  JsonValue,
  ListOptions,
  MapNode,
  MapPath,
  NewEntity,
  ObjectRef,
  PathGeometry,
  Point,
  RailMap,
  StyleReference,
} from '@railability/editor-sdk'
import { writable } from '../editGroup'
import type { AiToolDefinition } from '../types'
import { planCandidates } from './networkCandidates'
import type { NetworkLayoutSpec } from './octilinearSolver'
import { layoutReport, linkStations, resolveLabels } from './stationLayout'

const SCRIPT_TIMEOUT_MS = 15_000
const MAX_LIST_ITEMS = 10000

function isSample(m: RailMap) {
  const paths = m.list('paths', { limit: 2 })
  const nodes = m.list('nodes', { limit: 6 })
  const path = paths.items[0]
  const welcome = m.get({ collection: 'annotations', id: 9 })
  const counts = m.getInfo().counts
  return (
    counts.annotations === 1 &&
    welcome?.text === '你好！' &&
    welcome.secondaryText === '欢迎使用Railability，这是一个临时的初始文件，您可在上方文件处新建存档。' &&
    !counts.interchanges &&
    paths.total === 1 &&
    nodes.total === 5 &&
    path?.id === 4 &&
    path.name === '新线路' &&
    path.color === '#e76852' &&
    path.nodeIds.join() === '3,5,6,7,8' &&
    nodes.items.every(
      (node, i) =>
        node.name === ['秋洲', '静林', '月峰', '白溪', '河岸'][i] &&
        node.position?.[1] === 500 &&
        node.position[0] === [300, 500.49261083743835, 705.4187192118226, 902.4630541871921, 1101.4778325123154][i],
    )
  )
}

function r1(n: number): number {
  return Math.round(n * 10) / 10
}

function asPoint(value: unknown): [number, number] | undefined {
  if (value && typeof value === 'object' && 'x' in value && 'y' in value) {
    const obj = value as { x: unknown; y: unknown }
    value = [obj.x, obj.y]
  }
  if (!Array.isArray(value) || value.length !== 2) return undefined
  const x = Number(value[0])
  const y = Number(value[1])
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined
  return [r1(x), r1(y)]
}

function extractEntityId(value: unknown): number | undefined {
  if (value && typeof value === 'object' && 'id' in value) {
    value = (value as { id: unknown }).id
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!/^\d+$/.test(trimmed)) return undefined
    value = Number(trimmed)
  }
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value
  return undefined
}

function requireEntityId(value: unknown, label: string): number {
  const id = extractEntityId(value)
  if (id === undefined) {
    throw new Error(`${label} must be a valid non-negative integer ID (or object with numeric .id).`)
  }
  return id
}

function resolveNodeIds(values: unknown, label: string): number[] {
  if (!Array.isArray(values) || values.length < 2) {
    throw new Error(`${label} requires \`nodeIds\` with at least 2 node IDs.`)
  }
  return values.map((item, idx) => {
    const id = extractEntityId(item)
    if (id === undefined) {
      throw new Error(`${label}: nodeIds[${idx}] must be a valid node ID (or node object with numeric .id).`)
    }
    return id
  })
}

function normalizeStyleRef(value: unknown): StyleReference | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    if (/^\d+$/.test(trimmed)) return Number(trimmed)
    return trimmed as StyleReference
  }
  return undefined
}

function toJsonPointer(field: string): string {
  return field.startsWith('/') ? field : `/${field}`
}

type ScriptListOptions = ListOptions & { fields?: string[] }

function projectFields<T>(item: T, fields?: readonly string[]): T {
  if (!Array.isArray(fields) || fields.length === 0 || !item || typeof item !== 'object') return item
  const rec = item as Record<string, unknown>
  const out: Record<string, unknown> = {}
  if ('id' in rec) out.id = rec.id
  for (const field of fields) {
    if (typeof field === 'string' && field in rec) out[field] = rec[field]
  }
  return out as T
}

function listAll<C extends Collection>(map: RailMap, collection: C, options?: ScriptListOptions): Collections[C][] {
  const fields = options?.fields
  if (options && (options.limit !== undefined || options.offset !== undefined)) {
    const limit = Math.max(1, Math.min(1000, Number(options.limit) || 500))
    const offset = Math.max(0, Math.floor(Number(options.offset) || 0))
    const items = map.list(collection, {
      offset,
      limit,
      ...(options.text !== undefined ? { text: options.text } : {}),
      ...(options.stationsOnly !== undefined ? { stationsOnly: options.stationsOnly } : {}),
    }).items
    return fields ? items.map((item) => projectFields(item, fields)) : items
  }
  const items: Collections[C][] = []
  let offset = 0
  while (items.length < MAX_LIST_ITEMS) {
    const page = map.list(collection, {
      offset,
      limit: 500,
      ...(options?.text !== undefined ? { text: options.text } : {}),
      ...(options?.stationsOnly !== undefined ? { stationsOnly: options.stationsOnly } : {}),
    })
    if (page.total > MAX_LIST_ITEMS) throw Error('Use paginated map.list with limit and offset for large collections')
    for (const item of page.items) items.push(fields ? projectFields(item, fields) : item)
    offset += page.items.length
    if (page.items.length === 0 || offset >= page.total) break
  }
  return items.slice(0, MAX_LIST_ITEMS)
}

function createReadOnlyMapApi(m: RailMap, checkAlive: () => void) {
  return {
    info: () => {
      checkAlive()
      return m.getInfo()
    },
    bounds: () => {
      checkAlive()
      return m.getBounds()
    },
    viewportBounds: () => {
      checkAlive()
      return m.getViewportBounds()
    },
    get: <C extends Collection>(collection: C, id: number, fields?: string[]) => {
      checkAlive()
      const entity = m.get({ collection, id: requireEntityId(id, `map.get("${collection}", id)`) })
      return entity && fields ? projectFields(entity, fields) : entity
    },
    getMany: <C extends Collection>(collection: C, ids: number[], fields?: string[]) => {
      checkAlive()
      if (!Array.isArray(ids)) throw new Error(`map.getMany("${collection}", ids) requires an array of IDs.`)
      if (ids.length > 2000) throw new Error('map.getMany supports at most 2,000 IDs per call.')
      const out: Collections[C][] = []
      const seen = new Set<number>()
      for (const raw of ids) {
        const id = extractEntityId(raw)
        if (id === undefined || seen.has(id)) continue
        seen.add(id)
        const entity = m.get({ collection, id })
        if (entity) out.push(fields ? projectFields(entity, fields) : entity)
      }
      return out
    },
    list: <C extends Collection>(collection: C, options?: ScriptListOptions) => {
      checkAlive()
      return listAll(m, collection, options)
    },
    findStations: (filter?: string | RegExp) => {
      checkAlive()
      const all = listAll(m, 'nodes', { stationsOnly: true })
      if (!filter) return all
      if (filter instanceof RegExp) return all.filter((n) => filter.test(n.name || ''))
      const needle = String(filter).toLowerCase()
      return all.filter((n) => (n.name || '').toLowerCase().includes(needle))
    },
    findLines: (filter?: string | RegExp) => {
      checkAlive()
      let paths = listAll(m, 'paths')
      if (filter instanceof RegExp) paths = paths.filter((p) => filter.test(p.name || ''))
      else if (typeof filter === 'string' && filter) {
        const needle = filter.toLowerCase()
        paths = paths.filter((p) => (p.name || '').toLowerCase().includes(needle))
      }
      return paths.map((p) => ({
        id: p.id,
        name: p.name || '',
        color: p.color,
        kind: p.kind || 'rail',
        groupId: p.groupId,
        width: p.width,
        styleId: p.styleId,
        geometry: p.geometry,
        closed: p.nodeIds.length > 2 && p.nodeIds[0] === p.nodeIds[p.nodeIds.length - 1],
        nodeIds: [...p.nodeIds],
        stations: p.nodeIds
          .map((nid) => m.get({ collection: 'nodes', id: nid }))
          .filter((n): n is MapNode => Boolean(n && n.station))
          .map((n) => ({
            id: n.id,
            name: n.name || '',
            position: n.position,
            labelOffset: n.labelOffset,
          })),
      }))
    },
    connectedPaths: (nodeId: number) => {
      checkAlive()
      return m.connectedPaths(requireEntityId(nodeId, 'connectedPaths(nodeId)'))
    },
    stationCluster: (nodeId: number) => {
      checkAlive()
      return m.inspect({ op: 'stationCluster', id: requireEntityId(nodeId, 'stationCluster(nodeId)') })
    },
    search: (text: string) => {
      checkAlive()
      return m.inspect({ op: 'searchObjects', text: String(text), includeNotes: false }).items
    },
  }
}

interface LineStationInput {
  id?: number
  existingId?: number
  name?: string
  secondaryName?: string
  position?: Point
  station?: boolean
  labelOffset?: [number, number]
  labelOrientation?: 'horizontal' | 'vertical'
  noLeader?: boolean
  labelScale?: number
  stationNameSize?: number
  stationSecondaryNameSize?: number
  stationStyleId?: StyleReference
}

interface CreateLineInput {
  name: string
  color?: string
  kind?: 'rail' | 'road' | 'segment' | 'terrain'
  width?: number
  corner?: number
  geometry?: PathGeometry
  styleId?: StyleReference | 'inherit'
  defaultStationStyleId?: StyleReference
  mapLayerId?: number
  layerId?: number
  filled?: boolean
  closed?: boolean
  reuseByName?: boolean
  stations: Array<string | LineStationInput>
}

export const mapScriptTool: AiToolDefinition = {
  name: 'run_map_script',
  mutates: true,
  requiresConfirmation(_, { store }) {
    const m = store.map.value
    if (!m) return null
    const counts = m.getInfo().counts
    if ((!counts.annotations && !counts.interchanges && !counts.nodes && !counts.paths) || isSample(m))
      return '脚本将在画布上创建或修改地图对象，请确认执行'
    return '脚本可修改或删除现有地图对象，请确认执行'
  },
  description:
    'Execute a JavaScript async script inside a sandboxed transaction with `map`, `helpers`, and `console`. ' +
    'Preferred tool for creating or editing lines, stations, interchanges, annotations, layers, and layouts with full geometric precision. ' +
    'All changes run in one atomic transaction (rolled back on error, single-click undoable). Return a concise summary object from the script.',
  parameters: {
    type: 'object',
    required: ['summary', 'code'],
    properties: {
      summary: {
        type: 'string',
        description: 'Short action label in the user’s language, starting with a verb. Describe the map change in at most 80 characters, without code or tool names.',
      },
      code: {
        type: 'string',
        description:
          'JavaScript async function body. Has `map`, `helpers`, and `console.log` in scope. Use `await` for ALL map calls (including reads), helpers.inspectLayout, helpers.resolveLabels and helpers.solveOctilinear and `return` a small result object.',
      },
    },
    additionalProperties: false,
  },
  async execute(args, { store, signal }) {
    const code = typeof args.code === 'string' ? args.code.trim() : ''
    const summaryLabel =
      typeof args.summary === 'string' && args.summary.trim() ? args.summary.trim() : 'Run map script'
    if (!code) {
      return { ok: false, error: 'Script `code` must be a non-empty string.', summary: 'Empty script' }
    }
    if (!store.map.value) {
      return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
    }

    if (code.length > 65536) return { ok: false, error: 'Script exceeds 64K characters', summary: 'Script too large' }
    let logs: string[] = []
    let padding: number | undefined

    const stats = {
      createdPathIds: [] as number[],
      createdNodeIds: [] as number[],
      createdAnnotationIds: [] as number[],
      createdInterchangeIds: [] as number[],
      updatedCount: 0,
      deletedCount: 0,
    }

    const deadline = Date.now() + SCRIPT_TIMEOUT_MS
    const checkAlive = () => {
      if (signal.aborted) throw new Error('Script aborted.')
      if (Date.now() > deadline) throw new Error(`Script exceeded ${SCRIPT_TIMEOUT_MS / 1000}s timeout.`)
    }

    let returnValue: unknown
    let scriptError: unknown
    let postLayout: ReturnType<typeof layoutReport> | undefined

    try {
      const completed = await store.perform(async (m) => {
        try {
          const editedLabels = new Set<number>()
          const arranged = new Set<number>()
          let labelSteps = 0
          const stationNameCache = new Map<string, number>()
          const refreshStationCache = () => {
            stationNameCache.clear()
            for (const node of listAll(m, 'nodes', { stationsOnly: true })) {
              const key = (node.name || '').trim()
              if (key) stationNameCache.set(key, stationNameCache.has(key) ? -1 : node.id)
            }
          }

          const assertWritable = (ref: ObjectRef) => {
            if (!writable(store, ref)) {
              throw new Error(`Object ${ref.collection}:${ref.id} is locked or protected from editing.`)
            }
          }

          const resolveWritableLayer = (candidate?: unknown, fallback?: unknown): number => {
            const raw = candidate !== undefined ? candidate : fallback
            const parsed = raw !== undefined ? extractEntityId(raw) : undefined
            if (raw !== undefined && parsed === undefined) {
              throw new Error(`Invalid mapLayerId/layerId: ${JSON.stringify(raw)}`)
            }
            const layerId = parsed ?? store.layer.value
            if (!m.get({ collection: 'mapLayers', id: layerId })) {
              throw new Error(`Layer mapLayers:${layerId} not found.`)
            }
            if (store.isLocked({ collection: 'mapLayers', id: layerId })) {
              throw new Error(`Layer mapLayers:${layerId} is locked or protected from editing.`)
            }
            return layerId
          }

          const textSize = Number(m.getRoot('settings').labelSize) || 30
          const fontRatio = (size: number) => Math.min(10, Math.max(0.1, size / textSize))
          const buildFieldCommands = (target: ObjectRef, fields: Record<string, unknown>): Command[] => {
            assertWritable(target)
            const cmds: Command[] = []
            const existing = m.get(target) as Record<string, unknown> | null
            // Structural path fields are not inspector properties. Put the current
            // entity first so subsequent scalar edits in this batch are preserved.
            if (target.collection === 'paths') {
              const path = m.get({ collection: 'paths', id: target.id })
              if (!path) throw new Error(`Unknown path #${target.id}`)
              const geometry = fields.geometry ?? fields['/geometry']
              const nodeIds = fields.nodeIds ?? fields['/nodeIds']
              if (geometry !== undefined || nodeIds !== undefined) {
                const value = { ...path }
                if (geometry !== undefined) {
                  if (!geometry || typeof geometry !== 'object' || Array.isArray(geometry))
                    throw new Error('paths.geometry requires an object such as {kind:"polyline",corner:32}')
                  value.geometry = geometry as PathGeometry
                }
                if (nodeIds !== undefined) {
                  if (!Array.isArray(nodeIds) || nodeIds.length < 2) {
                    throw new Error(`paths:${target.id}.nodeIds requires at least two existing node IDs`)
                  }
                  const normalizedNodeIds = nodeIds.map((item) => extractEntityId(item))
                  if (
                    normalizedNodeIds.some(
                      (id): id is undefined => id === undefined || !m.get({ collection: 'nodes', id }),
                    )
                  ) {
                    throw new Error(`paths:${target.id}.nodeIds requires at least two existing node IDs`)
                  }
                  value.nodeIds = normalizedNodeIds as number[]
                }
                cmds.push({ op: 'put', collection: 'paths', value })
              }
            }
            const curPos = Array.isArray(existing?.position) ? (existing.position as [number, number]) : undefined
            let nextX: number | undefined
            let nextY: number | undefined

            for (const [rawKey, rawVal] of Object.entries(fields)) {
              if (rawVal === undefined) continue
              const field = rawKey.replace(/^\//, '')
              if (target.collection === 'paths' && (field === 'geometry' || field === 'nodeIds')) continue
              const k =
                target.collection === 'annotations' && field === 'fontSize'
                  ? 'style/size'
                  : target.collection === 'annotations' && field === 'color'
                    ? 'style/color'
                    : field === 'layerId' &&
                        (target.collection === 'nodes' ||
                          target.collection === 'paths' ||
                          target.collection === 'annotations')
                      ? 'mapLayerId'
                      : field
              if (target.collection === 'nodes' && k === 'noLeader' && typeof rawVal === 'boolean') {
                cmds.push({ op: 'set', target, field: '/leaderMode', value: rawVal ? 'hide' : 'show' })
                continue
              }
              if (k === 'x') {
                nextX = Number(rawVal)
                continue
              }
              if (k === 'y') {
                nextY = Number(rawVal)
                continue
              }
              if (target.collection === 'nodes' && k === 'labelOffset') editedLabels.add(target.id)
              if (k === 'pos' || k === 'position' || k === 'labelOffset') {
                const pt = asPoint(rawVal)
                if (!pt) throw new Error(`Invalid position for ${target.collection}:${target.id}`)
                pt.forEach((value, i) =>
                  cmds.push({
                    op: 'set',
                    target,
                    field: '/' + (k === 'labelOffset' ? k : 'position') + '/' + i,
                    value,
                  }),
                )
                continue
              }
              if (
                k === 'styleId' ||
                k === 'stationStyleId' ||
                k === 'defaultStationStyleId' ||
                k === 'clusterStyleId'
              ) {
                const normalized = rawVal === 'inherit' ? 'inherit' : normalizeStyleRef(rawVal)
                if (normalized !== undefined) {
                  cmds.push({ op: 'set', target, field: toJsonPointer(k), value: normalized })
                }
                continue
              }
              if (field === 'fontSize' && k === 'style/size') {
                const fontSize = Number(rawVal)
                if (!Number.isFinite(fontSize) || fontSize <= 0) {
                  throw new Error(`Invalid fontSize for ${target.collection}:${target.id}`)
                }
                cmds.push({
                  op: 'set',
                  target,
                  field: toJsonPointer(k),
                  value: fontRatio(fontSize),
                })
                continue
              }
              cmds.push({
                op: 'set',
                target,
                field: toJsonPointer(k),
                value: rawVal as JsonValue,
              })
            }

            if (nextX !== undefined || nextY !== undefined) {
              const x = Number.isFinite(nextX) ? nextX! : (curPos?.[0] ?? 0)
              const y = Number.isFinite(nextY) ? nextY! : (curPos?.[1] ?? 0)
              ;[r1(x), r1(y)].forEach((value, i) => cmds.push({ op: 'set', target, field: '/position/' + i, value }))
            }
            return cmds
          }

          const applyUpdates = async (commands: Command[]) => {
            try {
              await m.edit(commands)
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error)
              const index = /Command (\d+):/.exec(message)?.[1]
              const cmd = commands[Number(index ?? 0)]
              if (cmd?.op === 'set')
                throw new Error(`map.update ${cmd.target.collection}#${cmd.target.id} ${cmd.field}: ${message}`)
              throw error
            }
          }

          const mapApi = {
            // ---- Read ----
            ...createReadOnlyMapApi(m, checkAlive),

            // ---- Write ----
            createStation: async (spec: Record<string, unknown>) => {
              checkAlive()
              const pos = asPoint(spec.position ?? (spec.x !== undefined ? [spec.x, spec.y] : undefined))
              if (!pos) throw new Error('createStation requires valid `position: [x, y]`.')
              const entity: NewEntity<'nodes'> = {
                position: pos,
                station: spec.station !== false,
                mapLayerId: resolveWritableLayer(spec.mapLayerId, spec.layerId),
              }
              if (typeof spec.name === 'string') entity.name = spec.name
              if (typeof spec.secondaryName === 'string') entity.secondaryName = spec.secondaryName
              if (spec.labelOffset !== undefined) {
                const offset = asPoint(spec.labelOffset)
                if (!offset) throw new Error('createStation: invalid `labelOffset`, expected `[dx, dy]`.')
                entity.labelOffset = offset
              }
              if (spec.labelOrientation === 'horizontal' || spec.labelOrientation === 'vertical') {
                entity.labelOrientation = spec.labelOrientation
              }
              if (typeof spec.noLeader === 'boolean') entity.noLeader = spec.noLeader
              if (typeof spec.labelScale === 'number' && Number.isFinite(spec.labelScale)) {
                entity.labelScale = spec.labelScale
              }
              if (typeof spec.stationNameSize === 'number' && Number.isFinite(spec.stationNameSize)) {
                entity.stationNameSize = spec.stationNameSize
              }
              if (typeof spec.stationSecondaryNameSize === 'number' && Number.isFinite(spec.stationSecondaryNameSize)) {
                entity.stationSecondaryNameSize = spec.stationSecondaryNameSize
              }
              const stStyle = normalizeStyleRef(spec.stationStyleId)
              if (stStyle !== undefined) entity.stationStyleId = stStyle
              const [created] = await m.createMany('nodes', [entity])
              stats.createdNodeIds.push(created.id)
              if (created.station && created.name?.trim()) {
                const k = created.name.trim()
                stationNameCache.set(k, stationNameCache.has(k) ? -1 : created.id)
              }
              return created
            },

            createWaypoint: async (position: Point, extra: Record<string, unknown> = {}) => {
              checkAlive()
              const pos = asPoint(position)
              if (!pos) throw new Error('createWaypoint requires valid `[x, y]`.')
              const [created] = await m.createMany('nodes', [
                {
                  position: pos,
                  station: false,
                  mapLayerId: resolveWritableLayer(extra.mapLayerId, extra.layerId),
                },
              ])
              stats.createdNodeIds.push(created.id)
              return created
            },

            createNodes: async (specs: Array<Record<string, unknown>>) => {
              checkAlive()
              if (!Array.isArray(specs) || specs.length === 0) return []
              const entities: NewEntity<'nodes'>[] = specs.map((spec, idx) => {
                const pos = asPoint(spec.position ?? (spec.x !== undefined ? [spec.x, spec.y] : undefined))
                if (!pos) throw new Error(`createNodes[${idx}] missing valid position.`)
                const entity: NewEntity<'nodes'> = {
                  position: pos,
                  station: spec.station !== false,
                  mapLayerId: resolveWritableLayer(spec.mapLayerId, spec.layerId),
                }
                if (typeof spec.name === 'string') entity.name = spec.name
                if (typeof spec.secondaryName === 'string') entity.secondaryName = spec.secondaryName
                if (spec.labelOffset !== undefined) {
                  const offset = asPoint(spec.labelOffset)
                  if (!offset) throw new Error(`createNodes[${idx}]: invalid \`labelOffset\`, expected \`[dx, dy]\`.`)
                  entity.labelOffset = offset
                }
                if (spec.labelOrientation === 'horizontal' || spec.labelOrientation === 'vertical') {
                  entity.labelOrientation = spec.labelOrientation
                }
                if (typeof spec.noLeader === 'boolean') entity.noLeader = spec.noLeader
                if (typeof spec.labelScale === 'number' && Number.isFinite(spec.labelScale)) {
                  entity.labelScale = spec.labelScale
                }
                if (typeof spec.stationNameSize === 'number' && Number.isFinite(spec.stationNameSize)) {
                  entity.stationNameSize = spec.stationNameSize
                }
                if (typeof spec.stationSecondaryNameSize === 'number' && Number.isFinite(spec.stationSecondaryNameSize)) {
                  entity.stationSecondaryNameSize = spec.stationSecondaryNameSize
                }
                const stStyle = normalizeStyleRef(spec.stationStyleId)
                if (stStyle !== undefined) entity.stationStyleId = stStyle
                return entity
              })
              const created = await m.createMany('nodes', entities)
              for (const node of created) {
                stats.createdNodeIds.push(node.id)
                if (node.station && node.name?.trim()) {
                  const k = node.name.trim()
                  stationNameCache.set(k, stationNameCache.has(k) ? -1 : node.id)
                }
              }
              return created
            },

            createPath: async (spec: Record<string, unknown>) => {
              checkAlive()
              const nodeIds = resolveNodeIds(spec.nodeIds, 'createPath')
              const entity: NewEntity<'paths'> = {
                name: typeof spec.name === 'string' ? spec.name : '',
                nodeIds,
                kind: (spec.kind as MapPath['kind']) || 'rail',
                mapLayerId: resolveWritableLayer(spec.mapLayerId, spec.layerId),
              }
              if (typeof spec.color === 'string') entity.color = spec.color
              if (typeof spec.width === 'number' && Number.isFinite(spec.width)) entity.width = spec.width
              if (typeof spec.filled === 'boolean') entity.filled = spec.filled
              const styleId = spec.styleId === 'inherit' ? 'inherit' : normalizeStyleRef(spec.styleId)
              if (styleId !== undefined) entity.styleId = styleId
              const defaultSt = normalizeStyleRef(spec.defaultStationStyleId)
              if (defaultSt !== undefined) entity.defaultStationStyleId = defaultSt
              if (spec.geometry && typeof spec.geometry === 'object') {
                entity.geometry = spec.geometry as PathGeometry
              } else if (typeof spec.corner === 'number' && Number.isFinite(spec.corner)) {
                entity.geometry = { kind: 'auto', corner: spec.corner }
              }
              const created = await m.addPath(entity)
              stats.createdPathIds.push(created.id)
              return created
            },

            createLine: async (spec: CreateLineInput) => {
              checkAlive()
              if (!spec || !Array.isArray(spec.stations) || spec.stations.length < 2) {
                throw new Error('createLine requires `stations` array with at least 2 items.')
              }
              const reuseByName = spec.reuseByName !== false
              if (reuseByName) refreshStationCache()
              const layerId = resolveWritableLayer(spec.mapLayerId, spec.layerId)

              type ResolvedSlot = {
                existingId?: number
                position?: Point
                item: LineStationInput
              }

              const slots: ResolvedSlot[] = spec.stations.map((raw) => {
                const item: LineStationInput = typeof raw === 'string' ? { name: raw } : raw
                const explicitId = item.id ?? item.existingId
                if (explicitId !== undefined) {
                  const existing = m.get({ collection: 'nodes', id: Number(explicitId) })
                  if (!existing) throw new Error(`Station node #${explicitId} not found.`)
                  return { existingId: existing.id, position: existing.position, item }
                }
                const isStation = item.station !== false
                const trimmedName = (item.name || '').trim()
                if (reuseByName && isStation && trimmedName) {
                  const cached = stationNameCache.get(trimmedName)
                  if (cached !== undefined && cached > 0) {
                    const existing = m.get({ collection: 'nodes', id: cached })
                    const pos = asPoint(item.position)
                    // A distinct explicit position represents a parallel platform.
                    if (existing && (spec.reuseByName === true || !pos || !existing.position ||
                      Math.hypot(pos[0] - existing.position[0], pos[1] - existing.position[1]) < 0.1)) {
                      return { existingId: existing.id, position: existing.position, item }
                    }
                  }
                }
                return { position: asPoint(item.position), item }
              })

              // Auto-interpolate missing intermediate positions between positioned anchors
              const anchoredIndices = slots.map((s, idx) => (s.position ? idx : -1)).filter((idx) => idx >= 0)

              if (anchoredIndices.length === 0) {
                throw new Error(`createLine "${spec.name}": provide at least 2 positioned stations/anchors.`)
              }
              for (let a = 0; a < anchoredIndices.length - 1; a++) {
                const i0 = anchoredIndices[a]
                const i1 = anchoredIndices[a + 1]
                if (i1 - i0 <= 1) continue
                const p0 = slots[i0].position!
                const p1 = slots[i1].position!
                for (let k = i0 + 1; k < i1; k++) {
                  const t = (k - i0) / (i1 - i0)
                  slots[k].position = [r1(p0[0] + (p1[0] - p0[0]) * t), r1(p0[1] + (p1[1] - p0[1]) * t)]
                }
              }
              // Extrapolate leading/trailing unpositioned stations if any
              if (anchoredIndices[0] > 0) {
                const i0 = anchoredIndices[0]
                const p0 = slots[i0].position!
                const p1 = anchoredIndices.length > 1 ? slots[anchoredIndices[1]].position! : [p0[0] + 160, p0[1]]
                const span = anchoredIndices.length > 1 ? anchoredIndices[1] - i0 : 1
                const stepX = (p1[0] - p0[0]) / span
                const stepY = (p1[1] - p0[1]) / span
                for (let k = i0 - 1; k >= 0; k--) {
                  slots[k].position = [r1(p0[0] - stepX * (i0 - k)), r1(p0[1] - stepY * (i0 - k))]
                }
              }
              const lastAnchor = anchoredIndices[anchoredIndices.length - 1]
              if (lastAnchor < slots.length - 1) {
                const p1 = slots[lastAnchor].position!
                const prevIdx = anchoredIndices.length > 1 ? anchoredIndices[anchoredIndices.length - 2] : -1
                const p0 = prevIdx >= 0 ? slots[prevIdx].position! : [p1[0] - 160, p1[1]]
                const span = prevIdx >= 0 ? lastAnchor - prevIdx : 1
                const stepX = (p1[0] - p0[0]) / span
                const stepY = (p1[1] - p0[1]) / span
                for (let k = lastAnchor + 1; k < slots.length; k++) {
                  slots[k].position = [r1(p1[0] + stepX * (k - lastAnchor)), r1(p1[1] + stepY * (k - lastAnchor))]
                }
              }

              // Batch create all new nodes for this line
              const toCreate: Array<{ slotIdx: number; entity: NewEntity<'nodes'> }> = []
              for (let idx = 0; idx < slots.length; idx++) {
                const slot = slots[idx]
                if (slot.existingId !== undefined) continue
                const item = slot.item
                const entity: NewEntity<'nodes'> = {
                  position: slot.position as [number, number],
                  station: item.station !== false,
                  mapLayerId: layerId,
                }
                if (typeof item.name === 'string') entity.name = item.name
                if (typeof item.secondaryName === 'string') entity.secondaryName = item.secondaryName
                if (item.labelOffset !== undefined) {
                  const offset = asPoint(item.labelOffset)
                  if (!offset) throw new Error(`createLine "${spec.name}": station[${idx}] has invalid \`labelOffset\`.`)
                  entity.labelOffset = offset
                }
                if (item.labelOrientation === 'horizontal' || item.labelOrientation === 'vertical') {
                  entity.labelOrientation = item.labelOrientation
                }
                if (typeof item.noLeader === 'boolean') entity.noLeader = item.noLeader
                if (typeof item.labelScale === 'number' && Number.isFinite(item.labelScale)) {
                  entity.labelScale = item.labelScale
                }
                if (typeof item.stationNameSize === 'number' && Number.isFinite(item.stationNameSize)) {
                  entity.stationNameSize = item.stationNameSize
                }
                if (
                  typeof item.stationSecondaryNameSize === 'number' &&
                  Number.isFinite(item.stationSecondaryNameSize)
                ) {
                  entity.stationSecondaryNameSize = item.stationSecondaryNameSize
                }
                const stStyle = normalizeStyleRef(item.stationStyleId)
                if (stStyle !== undefined) entity.stationStyleId = stStyle
                toCreate.push({ slotIdx: idx, entity })
              }

              const createdNodes =
                toCreate.length > 0
                  ? await m.createMany(
                      'nodes',
                      toCreate.map((x) => x.entity),
                    )
                  : []
              const nodeIds: number[] = new Array(slots.length)
              for (let idx = 0; idx < slots.length; idx++) {
                if (slots[idx].existingId !== undefined) nodeIds[idx] = slots[idx].existingId!
              }
              for (let i = 0; i < toCreate.length; i++) {
                const created = createdNodes[i]
                nodeIds[toCreate[i].slotIdx] = created.id
                stats.createdNodeIds.push(created.id)
                if (created.station && created.name?.trim()) {
                  const k = created.name.trim()
                  stationNameCache.set(k, stationNameCache.has(k) ? -1 : created.id)
                }
              }

              if (spec.closed && nodeIds.length >= 3 && nodeIds[0] !== nodeIds[nodeIds.length - 1]) {
                nodeIds.push(nodeIds[0])
              }

              const pathEntity: NewEntity<'paths'> = {
                name: spec.name,
                nodeIds,
                kind: spec.kind || 'rail',
                mapLayerId: layerId,
              }
              if (typeof spec.color === 'string') pathEntity.color = spec.color
              if (typeof spec.width === 'number' && Number.isFinite(spec.width)) pathEntity.width = spec.width
              if (typeof spec.filled === 'boolean') pathEntity.filled = spec.filled
              const styleId = spec.styleId === 'inherit' ? 'inherit' : normalizeStyleRef(spec.styleId)
              if (styleId !== undefined) pathEntity.styleId = styleId
              const defaultSt = normalizeStyleRef(spec.defaultStationStyleId)
              if (defaultSt !== undefined) pathEntity.defaultStationStyleId = defaultSt
              if (spec.geometry) {
                pathEntity.geometry = spec.geometry
              } else {
                // A traced oblique straightaway would otherwise become a tiny
                // staircase between every pair of consecutive stations.
                const positions = slots.map((slot) => slot.position!)
                let run = 0,
                  last = 0,
                  oblique = false
                for (let i = 1; i < positions.length; i++) {
                  const dx = positions[i][0] - positions[i - 1][0],
                    dy = positions[i][1] - positions[i - 1][1]
                  const angle = Math.atan2(dy, dx)
                  const deviation = Math.abs(Math.sin(4 * angle))
                  if (Math.hypot(dx, dy) < 10 || deviation < 0.15) run = 0
                  else run = Math.cos(angle - last) > 0.999 ? run + 1 : 1
                  last = angle
                  if (run >= 3) oblique = true
                }
                const corner = typeof spec.corner === 'number' && Number.isFinite(spec.corner) ? spec.corner : 32
                pathEntity.geometry = { kind: oblique ? 'polyline' : 'auto', corner }
              }

              const path = await m.addPath(pathEntity)
              stats.createdPathIds.push(path.id)
              return { path, pathId: path.id, nodeIds }
            },

            createInterchange: async (nodeIds: Array<number | { id: number }>, connectionType = 4) => {
              checkAlive()
              if (!Array.isArray(nodeIds) || nodeIds.length < 2) {
                throw new Error('createInterchange requires at least 2 station node IDs.')
              }
              const normalized = nodeIds.map((item) => extractEntityId(item))
              if (
                normalized.some((id): id is undefined => id === undefined) ||
                new Set(normalized).size !== normalized.length
              ) {
                throw new Error(`createInterchange(${JSON.stringify(nodeIds).slice(0, 120)}): use distinct IDs. Shared nodes need no link. For parallel platforms use reuseByName:false.`)
              }
              const ids = normalized as number[]
              const res = await linkStations(m, store, { nodeIds: ids, connectionType, extendCluster: true })
              const created = res.data.interchangeIds.filter((id) => !res.existingIds.includes(id))
              stats.createdInterchangeIds.push(...created)
              return res
            },

            createAnnotation: async (spec: Record<string, unknown>): Promise<Collections['annotations']> => {
              return (await mapApi.createAnnotations([spec]))[0]
            },

            createAnnotations: async (specs: Array<Record<string, unknown>>) => {
              checkAlive()
              if (!Array.isArray(specs) || specs.length === 0) return []
              const entities: NewEntity<'annotations'>[] = specs.map((spec, idx) => {
                const pos = asPoint(spec.position ?? (spec.x !== undefined ? [spec.x, spec.y] : undefined))
                if (!pos) throw new Error(`createAnnotations[${idx}] missing valid position.`)
                const entity: NewEntity<'annotations'> = {
                  position: pos,
                  text: typeof spec.text === 'string' ? spec.text : '',
                  mapLayerId: resolveWritableLayer(spec.mapLayerId, spec.layerId),
                }
                if (typeof spec.secondaryText === 'string') entity.secondaryText = spec.secondaryText
                const style: Record<string, JsonValue> = {}
                if (typeof spec.color === 'string') style.color = spec.color
                if (typeof spec.fontSize === 'number' && Number.isFinite(spec.fontSize))
                  style.size = fontRatio(spec.fontSize)
                if (Object.keys(style).length) entity.style = style
                if (typeof spec.rotation === 'number' && Number.isFinite(spec.rotation)) entity.rotation = spec.rotation
                if (typeof spec.name === 'string') entity.name = spec.name
                return entity
              })
              const created = await m.createMany('annotations', entities)
              for (const a of created) stats.createdAnnotationIds.push(a.id)
              return created
            },

            createLayer: async (name: string) => {
              checkAlive()
              return m.addLayer(String(name))
            },

            update: async (collection: Collection, id: number, fields: Record<string, unknown>) => {
              checkAlive()
              const cmds = buildFieldCommands(
                { collection, id: requireEntityId(id, `map.update("${collection}", id)`) },
                fields,
              )
              if (cmds.length > 0) {
                await applyUpdates(cmds)
                stats.updatedCount++
              }
            },

            updateMany: async (
              updates: Array<{ collection: Collection; id: number; fields: Record<string, unknown> }>,
            ) => {
              checkAlive()
              const cmds: Command[] = []
              const paths = new Map<number, Record<string, unknown>>()
              let appliedTargets = 0
              for (const u of updates) {
                const targetId = requireEntityId(u.id, `map.updateMany(${u.collection})`)
                if (u.collection === 'paths') {
                  paths.set(targetId, { ...paths.get(targetId), ...u.fields })
                } else {
                  const built = buildFieldCommands({ collection: u.collection, id: targetId }, u.fields || {})
                  if (built.length > 0) {
                    cmds.push(...built)
                    appliedTargets++
                  }
                }
              }
              for (const [id, fields] of paths) {
                const built = buildFieldCommands({ collection: 'paths', id }, fields)
                if (built.length > 0) {
                  cmds.push(...built)
                  appliedTargets++
                }
              }
              if (cmds.length > 0) {
                await applyUpdates(cmds)
                stats.updatedCount += appliedTargets
              }
            },

            remove: async (targets: Array<{ collection: Collection; id: number }>) => {
              checkAlive()
              const refs: ObjectRef[] = targets.map((t, idx) => ({
                collection: t.collection,
                id: requireEntityId(t.id, `map.remove[${idx}].id`),
              }))
              for (const ref of refs) assertWritable(ref)
              if (refs.length > 0) {
                await m.edit(refs.map((target) => ({ op: 'remove', target })))
                stats.deletedCount += refs.length
                refreshStationCache()
              }
            },

            splitPath: async (pathId: number, index: number, newName: string) => {
              checkAlive()
              const id = requireEntityId(pathId, 'splitPath(pathId)')
              assertWritable({ collection: 'paths', id })
              await m.splitPath(id, Number(index), String(newName))
              stats.updatedCount++
            },

            mergePaths: async (primaryId: number, otherId: number, joinNodeId: number) => {
              checkAlive()
              const pId = requireEntityId(primaryId, 'mergePaths(primaryId)')
              const oId = requireEntityId(otherId, 'mergePaths(otherId)')
              const jId = requireEntityId(joinNodeId, 'mergePaths(joinNodeId)')
              assertWritable({ collection: 'paths', id: pId })
              assertWritable({ collection: 'paths', id: oId })
              await m.mergePaths(pId, oId, jId)
              stats.updatedCount++
            },

            reversePath: async (pathId: number) => {
              checkAlive()
              const id = requireEntityId(pathId, 'reversePath(pathId)')
              assertWritable({ collection: 'paths', id })
              await m.reversePath(id)
              stats.updatedCount++
            },

            clearDefaultSample: async () => {
              checkAlive()
              const paths = listAll(m, 'paths')
              if (paths.length !== 1) return false
              const only = paths[0]
              if (!isSample(m)) return false
              const uniqueNodeIds = [...new Set(only.nodeIds)]
              const pathRef: ObjectRef = { collection: 'paths', id: only.id }
              const welcome = { collection: 'annotations' as const, id: 9 }
              if (
                !writable(store, pathRef) ||
                !writable(store, welcome) ||
                !uniqueNodeIds.every((id) => writable(store, { collection: 'nodes', id }))
              )
                return false
              await m.edit([
                { op: 'remove', target: pathRef },
                { op: 'remove', target: welcome },
              ])
              stats.deletedCount += 2
              const remainingNodes: ObjectRef[] = uniqueNodeIds
                .map((nid) => ({ collection: 'nodes' as const, id: nid }))
                .filter((ref) => Boolean(m.get(ref)) && writable(store, ref))
              if (remainingNodes.length > 0) {
                await m.edit(remainingNodes.map((target) => ({ op: 'remove', target })))
                stats.deletedCount += remainingNodes.length
              }
              refreshStationCache()
              return true
            },

            fitView: (value = 60) => {
              checkAlive()
              padding = Math.max(0, Math.min(200, Number(value) || 0))
            },
          }

          function checkLayoutSize(ids: number[]) {
            if (
              ids.length > 48 ||
              ids.reduce((n, id) => n + (m.get({ collection: 'paths', id })?.nodeIds.length ?? 0), 0) > 1800
            )
              throw Error('Layout too large. Pass a smaller set of path IDs.')
          }
          const getRailPathIds = (pathIds?: number[]) => {
            if (Array.isArray(pathIds) && pathIds.length > 0) return [...new Set(pathIds.map(Number))]
            return listAll(m, 'paths')
              .filter((p) => !p.kind || p.kind === 'rail')
              .map((p) => p.id)
          }

          const helpersApi = {
            resolveLabels: async (pathIds?: number[]) => {
              checkAlive()
              const ids = getRailPathIds(pathIds)
              checkLayoutSize(ids)
              if (ids.length === 0) return { steps: 0 }
              const styled = await arrangeStyledLabels(m, store, ids)
              ids.forEach((id) => arranged.add(id))
              let result = await resolveLabels(m, store, ids)
              let steps = result.steps + styled
              for (let pass = 1; pass < 3 && result.steps && result.data.issueCount; pass++) {
                checkAlive()
                result = await resolveLabels(m, store, ids)
                steps += result.steps
              }
              // Retry only a few unresolved, unscaled long names. Measure again
              // after Core shapes the text and undo the trial unless it helps.
              const remaining = result.data.issueCount
              const shrink: Command[] = []
              if (remaining > 0 && remaining <= 8) {
                for (const id of new Set(result.data.issues.map((issue) => issue.id))) {
                  const target = { collection: 'nodes' as const, id }
                  const node = m.get(target)
                  if (node?.name && node.name.length >= 5 && node.labelScale == null && writable(store, target))
                    shrink.push({ op: 'set', target, field: '/labelScale', value: 0.8 })
                }
              }
              if (shrink.length) {
                checkAlive()
                const beforeShrinkRev = m.getInfo().revision
                await m.edit(shrink)
                const shrinkStep = m.getInfo().revision !== beforeShrinkRev ? 1 : 0
                const trial = await resolveLabels(m, store, ids)
                if (trial.data.issueCount < remaining) {
                  result = trial
                  steps += shrinkStep + trial.steps
                } else {
                  for (let i = 0; i < shrinkStep + trial.steps; i++) await m.undo()
                }
              }
              const targets = new Set(ids.flatMap((id) => m.get({ collection: 'paths', id })?.nodeIds ?? []))
              const clean = await tidyLeaders(m, store, targets)
              labelSteps += steps + clean
              return { steps: steps + clean, data: clean ? layoutReport(m, ids) : result.data }
            },
            inspectLayout: (pathIds?: number[]) => {
              checkAlive()
              const ids = getRailPathIds(pathIds)
              checkLayoutSize(ids)
              if (ids.length === 0) return null
              return layoutReport(m, ids)
            },
            solveOctilinear: async (spec: NetworkLayoutSpec, cancel: AbortSignal) => {
              checkAlive()
              const candidates = await planCandidates(spec, cancel, true)
              return candidates[0] ?? null
            },
          }
          const output = await runSandbox(code, signal, SCRIPT_TIMEOUT_MS, mapApi, helpersApi)
          checkAlive()
          returnValue = output.result
          logs = output.logs

          // Compute quick post-edit layout diagnostics on affected/all rail paths
          const railIds = getRailPathIds()
          const created = new Set(stats.createdNodeIds)
          if (
            stats.createdPathIds.some((id) => !arranged.has(id)) &&
            created.size &&
            railIds.length <= 24 &&
            railIds.reduce((n, id) => n + (m.get({ collection: 'paths', id })?.nodeIds.length ?? 0), 0) <= 1800
          ) {
            labelSteps += await arrangeStyledLabels(m, store, railIds, created)
          }
          labelSteps += await tidyLeaders(m, store, new Set([...created, ...editedLabels]))
          if (labelSteps) logs.push('Station labels adjusted')
          if (railIds.length > 0 && railIds.length <= 24) {
            try {
              checkLayoutSize(railIds)
              postLayout = layoutReport(m, railIds)
            } catch {
              // ignore layout report errors on partial/non-standard geometry
            }
          }
          checkAlive()
          return true
        } catch (err) {
          scriptError = err
          throw err
        }
      })
      if (scriptError !== undefined) throw scriptError
      if (!completed) throw Error(store.error.value || 'Editor unavailable. Retry when idle.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return {
        ok: false,
        error: `Script error: ${msg}`,
        summary: `Script failed: ${msg}`,
        data: logs.length ? { logs } : undefined,
      }
    }

    const bounds = store.map.value?.getBounds()
    // View changes are best effort, outside the already committed edit group.
    if (bounds && padding !== undefined) {
      try {
        store.map.value?.fitBounds(bounds, padding)
      } catch {
        logs.push('Could not fit viewport')
      }
    }
    const parts: string[] = []
    if (stats.createdPathIds.length) parts.push(`+${stats.createdPathIds.length} lines`)
    if (stats.createdNodeIds.length) parts.push(`+${stats.createdNodeIds.length} nodes`)
    if (stats.createdInterchangeIds.length) parts.push(`+${stats.createdInterchangeIds.length} interchanges`)
    if (stats.createdAnnotationIds.length) parts.push(`+${stats.createdAnnotationIds.length} annotations`)
    if (stats.updatedCount) parts.push(`~${stats.updatedCount} updates`)
    if (stats.deletedCount) parts.push(`-${stats.deletedCount} removed`)

    const data: Record<string, unknown> = {
      pathIds: stats.createdPathIds,
      created: {
        paths: stats.createdPathIds.length,
        nodes: stats.createdNodeIds.length,
        interchanges: stats.createdInterchangeIds.length,
        annotations: stats.createdAnnotationIds.length,
      },
      updated: stats.updatedCount,
      deleted: stats.deletedCount,
      bounds: bounds ? bounds.map(r1) : null,
    }
    if (returnValue !== undefined) data.result = returnValue
    if (logs.length > 0) data.logs = logs
    if (postLayout && 'issueCount' in postLayout) {
      data.layout = {
        issueCount: postLayout.issueCount,
        issues: postLayout.issues?.slice(0, 20),
        leaders: postLayout.leaderCount,
        compositionWarnings: postLayout.compositionWarnings,
        reviewBounds: postLayout.issues?.slice(0, 3).map(({ id }) => {
          const pos = store.map.value?.get({ collection: 'nodes', id })?.position
          return pos && [pos[0] - 360, pos[1] - 240, pos[0] + 360, pos[1] + 240]
        }),
        aesthetics: postLayout.aesthetics,
        backtracks: postLayout.backtracks?.length ?? 0,
      }
    }

    return {
      ok: true,
      summary: `${summaryLabel}${parts.length ? ` (${parts.join(', ')})` : ''}`,
      data,
    }
  },
}

export const queryMapScriptTool: AiToolDefinition = {
  name: 'query_map_script',
  mutates: false,
  description:
    'Run a read-only sandboxed JavaScript snippet to analyze the map without modifying it (works in read-only mode, never creates undo steps). ' +
    'Prefer this over `run_map_script` for topology, group, interchange, or large-map statistics. ' +
    'Supports `map.info()`, `map.list(col, { offset, limit, text, stationsOnly, fields })` (max limit 1000), ' +
    '`map.get(col, id, fields?)`, `map.getMany(col, ids, fields?)` (up to 2000 IDs per call), `map.connectedPaths(id)`, `map.stationCluster(id)`, `map.search(text)`, `helpers.inspectLayout(pathIds?)`, and `console.log`.',
  parameters: {
    type: 'object',
    required: ['code'],
    properties: {
      code: {
        type: 'string',
        description: 'Async JavaScript body using read-only `map`, `helpers`, and `console.log`. Use `return ...` to return structured results.',
      },
      summary: {
        type: 'string',
        description: 'Short human-readable summary of what this query computes.',
      },
    },
    additionalProperties: false,
  },
  async execute(args, { store, signal }) {
    const m = store.map.value
    if (!m) return { ok: false, error: 'Map is not loaded.', summary: 'Map not loaded' }
    const code = typeof args.code === 'string' ? args.code : ''
    if (!code.trim()) return { ok: false, error: 'Provide non-empty `code`.', summary: 'Empty script' }
    if (code.length > 64_000) return { ok: false, error: 'Script code exceeds 64 KB limit.', summary: 'Script too large' }
    const summaryLabel = typeof args.summary === 'string' && args.summary.trim() ? args.summary.trim() : 'Analyzed map via script'
    const checkAlive = () => {
      if (signal.aborted) throw new Error('Cancelled')
    }
    const readMapApi = createReadOnlyMapApi(m, checkAlive)
    const readHelpersApi = {
      inspectLayout: (pathIds?: number[]) => {
        checkAlive()
        const ids =
          Array.isArray(pathIds) && pathIds.length > 0
            ? [...new Set(pathIds.map(Number))]
            : listAll(m, 'paths')
                .filter((p) => !p.kind || p.kind === 'rail')
                .map((p) => p.id)
        if (
          ids.length > 48 ||
          ids.reduce((n, id) => n + (m.get({ collection: 'paths', id })?.nodeIds.length ?? 0), 0) > 1800
        )
          throw Error('Layout too large. Pass a smaller set of path IDs.')
        if (ids.length === 0) return null
        return layoutReport(m, ids)
      },
    }
    try {
      const output = await runSandbox(code, signal, SCRIPT_TIMEOUT_MS, readMapApi, readHelpersApi)
      checkAlive()
      const data: Record<string, unknown> = {}
      if (output.result !== undefined) data.result = output.result
      if (output.logs.length > 0) data.logs = output.logs
      return { ok: true, summary: summaryLabel, data }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, error: `Query script error: ${msg}`, summary: `Query failed: ${msg}` }
    }
  },
}
