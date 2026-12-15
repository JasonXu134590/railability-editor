import type { Command, RailMap, StyleReference } from '@railability/editor-sdk'
import { t } from './i18n'

// A plan is valid only for the document snapshot used to generate its puts.
export function stationEditPlan(map: RailMap, commands: Command[], cluster?: boolean) {
  const revision = map.getInfo().revision
  const affected = commands.flatMap(cmd => cmd.op === 'put' && cmd.collection === 'nodes' ? [cmd.value.id] : [])
  return {
    revision, affected, cluster, commands,
    async commit(instance: RailMap) {
      if (instance !== map || instance.getInfo().revision !== revision) throw new Error(t('项目已更改，请重新检查样式修改'))
      if (commands.length) await instance.edit(commands)
      return commands.length
    },
  }
}

export function stationSwitchPlan(map: RailMap, ids: number[], target: StyleReference | null,
  cluster: boolean, policy: 'restore' | 'compatible' | 'defaults') {
  const { commands, missing, reports = [] } = map.inspect({ op: 'stationStyleSwitch', ids, target, cluster, policy, preview: true })
  const losses = reports.some(r => r.incompatible || r.removedVariants || r.unusedKeys.length)
  return { ...stationEditPlan(map, commands, cluster), missing, losses, reports }
}

// Both the inspector and style library must migrate inherited overrides in
// the same transaction as the settings change.
export function defaultStyleChange(map: RailMap,
  field: 'defaultLineStyleId' | 'defaultStationStyleId' | 'defaultClusterStyleId',
  value: StyleReference | -1) {
  const settings = { ...map.getRoot('settings') }
  if (value === -1) delete settings[field]
  else settings[field] = value
  const cluster = field === 'defaultClusterStyleId'
  const migration = field === 'defaultLineStyleId' ? undefined
    : map.inspect({ op: 'stationStyleDefaults', cluster, target: value === -1 ? null : value })
  if (migration?.missing) throw new Error(t('找不到目标样式，已保留原配置'))
  const commands: Command[] = [...(migration?.commands ?? []), { op: 'root', root: 'settings', value: settings }]
  return { commands, impact: migration?.impact, cluster }
}
