import { stationEditPlan, stationSwitchPlan } from './stationEditPlan'
import type { JsonObject, ObjectRef, RailMap, StyleReference } from '@railability/editor-sdk'
import { stationDefinitions, type AdaptiveStationStyle, type StationNodeData } from './stationStyleTypes'
import { t } from './i18n'

type Change = { kind: 'clearParams'; keys: string[] } | { kind: 'params'; patch: JsonObject } | { kind: 'reset'; key?: string } | { kind: 'variant'; id: string; enabled?: boolean }

export type StationTarget = ObjectRef & { aliases?: Record<string, string> }

type SelectionRows = ReturnType<typeof buildStationSelection>

// One summary query per document revision and id set; hover, drag, preview and panels all share it.
const selectionCache = new WeakMap<RailMap, { revision: number; count: number; rows: Map<string, SelectionRows> }>()

export function clearStationSelectionCache(map?: RailMap) {
  if (map) selectionCache.delete(map)
}

export function stationSelection(map: RailMap, refs: ObjectRef[]): SelectionRows {
  const ids = refs.filter(ref => ref.collection === 'nodes').map(ref => ref.id)
  if (!ids.length) return []
  const revision = map.getInfo().revision
  let entry = selectionCache.get(map)
  if (!entry || entry.revision !== revision) selectionCache.set(map, entry = { revision, count: 0, rows: new Map() })
  const key = ids.join(',')
  let rows = entry.rows.get(key)
  if (!rows) {
    rows = buildStationSelection(map, ids)
    // Bound retained node snapshots when growing a large selection one station at a time.
    // Keep even an oversized current selection available to the other panels.
    while (entry.rows.size && (entry.rows.size >= 64 || entry.count + rows.length > 4096)) {
      const oldest = entry.rows.keys().next().value!
      entry.count -= entry.rows.get(oldest)!.length
      entry.rows.delete(oldest)
    }
    entry.count += rows.length
    entry.rows.set(key, rows)
  }
  return rows
}

/** Capabilities of a single station (label lock, adaptive style); cached with the selection summary. */
export function stationCapability(map: RailMap, id: number) {
  const row = stationSelection(map, [{ collection: 'nodes', id }])[0]
  return row && { ...row.capabilities, locked: row.locked }
}

function buildStationSelection(map: RailMap, ids: number[]) {
  const result = ids.length === 1
    ? map.inspect({ op: 'stationStyleSummary', ids })
    : map.inspect({ op: 'stationStyleBatch', ids })
  const { styles, markerParams, clusterParams, markerStats, clusterStats } = result
  const typedStyles = styles.map(style => ({ ...style, params: stationDefinitions(style.params) })) as AdaptiveStationStyle[]
  const typedMarkerParams = stationDefinitions(markerParams)
  const typedClusterParams = stationDefinitions(clusterParams)
  // Contexts and aliases are read-only and shared. Station identity, raw layout
  // and overrides always come from the individual member, in selection order.
  const groups = ('groups' in result ? result.groups : result.rows).map(({ locked, context, marker, cluster, capabilities }) => ({
    locked, capabilities, marker, cluster, markerStats, clusterStats,
    markerParams: typedMarkerParams, clusterParams: typedClusterParams,
    markerKeys: 'markerAliases' in result && marker !== null ? result.markerAliases[marker] ?? undefined : undefined,
    clusterKeys: 'clusterAliases' in result && cluster !== null ? result.clusterAliases[cluster] ?? undefined : undefined,
    context: context && { ...context, style: marker === null ? null : typedStyles[marker], clusterStyle: cluster === null ? null : typedStyles[cluster] },
  }))
  const members = 'members' in result ? result.members : result.rows.map(({ node }, index) => [node, index] as const)
  return members.map(([node, group]) => ({
    ref: { collection: 'nodes' as const, id: node.id }, node: node as unknown as StationNodeData, ...groups[group],
  }))
}

// Group by shared bindings so differently named keys still commit in one transaction.
export function stationChangePlan(map: RailMap, targets: StationTarget[], change: Change, cluster = false) {
  const groups = new Map<StationTarget['aliases'], number[]>()
  for (const { id, aliases } of targets) {
    if (!groups.has(aliases)) groups.set(aliases, [])
    groups.get(aliases)!.push(id)
  }
  const commands = [...groups].flatMap(([aliases, ids]) => {
    let mapped = change
    if (aliases && change.kind === 'params') {
      const entries = Object.entries(change.patch).flatMap(([k, v]) => {
        const local = Object.hasOwn(aliases, k) ? aliases[k] : undefined
        return typeof local === 'string' && local ? [[local, v] as const] : []
      })
      if (!entries.length) return []
      mapped = { kind: 'params', patch: Object.fromEntries(entries) }
    } else if (change.kind === 'clearParams') {
      const keys = change.keys
        .map(k => (aliases ? (Object.hasOwn(aliases, k) ? aliases[k] : undefined) : k))
        .filter((k): k is string => typeof k === 'string' && !!k)
      if (!keys.length) return []
      mapped = { kind: 'clearParams', keys }
    } else if (aliases && change.kind === 'reset' && change.key) {
      const key = Object.hasOwn(aliases, change.key) ? aliases[change.key] : undefined
      if (typeof key !== 'string' || !key) return []
      mapped = { kind: 'reset', key }
    }
    return map.inspect({ op: 'stationStyleCommands', ids, change: mapped, cluster })
  })
  return stationEditPlan(map, commands, cluster)
}

export async function switchStationStyle(map: RailMap, ids: number[], target: StyleReference | null, cluster = false, policy: 'restore' | 'compatible' | 'defaults' = 'restore') {
  const plan = stationSwitchPlan(map, ids, target, cluster, policy)
  if (plan.missing) throw new Error(t('找不到目标样式，已保留原配置'))
  return plan.commit(map)
}

// Reset impact is computed by the core from raw local keys and per-style key bindings.
export function stationResetImpact(map: RailMap, ids: number[], cluster: boolean, keys: string[]) {
  return map.inspect({ op: 'stationResetImpact', ids, cluster, keys })
}
