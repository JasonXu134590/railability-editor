import { styleText } from './styleText'
import type { Collection, Entity, ObjectRef } from '@railability/editor-sdk'
import type { Tool } from './editorStore'
import { t } from './i18n'

export const toolItems: { id: Tool; icon: string; label: string; shortcut?: string }[] = [
  { id: 'select', icon: 'rail-select', label: '选择', shortcut: 'V' },
  { id: 'line', icon: 'rail-line', label: '绘线', shortcut: 'L' },
  { id: 'shape', icon: 'rail-shape', label: '形状', shortcut: 'G' },
  { id: 'station', icon: 'rail-station', label: '车站', shortcut: 'S' },
  { id: 'text', icon: 'rail-text', label: '文字', shortcut: 'T' },
  { id: 'connect', icon: 'rail-connect', label: '换乘', shortcut: 'C' },
  { id: 'node', icon: 'rail-node', label: '控制点', shortcut: 'N' },
  { id: 'media', icon: 'rail-media', label: '图标图片', shortcut: 'I' },
  { id: 'brush', icon: 'rail-brush', label: '格式刷', shortcut: 'P' },
]

export const toolHints: Record<Tool, string> = {
  select: '点击选择对象，拖动空白处平移，双击线路插入控制点',
  pan: '拖动平移画布，滚轮缩放，按 F 显示全图',
  box: '拖动画布框选多个对象，可在上方筛选对象类型',
  line: '点击放置车站，右键放控制点，Backspace 退回，Enter 完成',
  shape: '在画布上点击或拖动绘制形状，可在右侧调整样式与尺寸',
  station: '点击线路插入车站，或点击空白处添加独立车站',
  node: '点击线路插入转折控制点，或点击空白处放置节点',
  text: '点击画布放置文字标注，输入后按 Enter 保存',
  connect: '依次点击两个车站建立换乘连接',
  media: '点击画布放置所选图标或导入图片',
  brush: '点击源对象吸取样式，再点击同类对象应用',
}

export const collectionLabels: Record<Collection, string> = {
  paths: '线路', nodes: '车站与节点', annotations: '文字与图片', interchanges: '换乘连接', mapLayers: '地图图层',
  pathOverrides: '区间样式', pathStyles: '线路样式', stationStyles: '车站样式', groups: '分组', icons: '图标',
}

export const lineColorPresets = [
  '#e85d48', '#2563eb', '#16a34a', '#d97706', '#9333ea',
  '#0891b2', '#db2777', '#4f46e5', '#65a30d', '#475569',
]

export const terrainColorPresets: readonly [string, string, string][] = [
  ['water', '水域', '#c3e5eb'],
  ['mountain', '山地', '#c8d8b0'],
  ['green', '绿地', '#d8e8c8'],
  ['sand', '沙地', '#eadbb5'],
]

export const connectionTypeOptions: readonly [0 | 1 | 2 | 3 | 4, string][] = [
  [0, '普通换乘'],
  [1, '站外换乘 · 细虚线'],
  [2, '站外换乘 · 虚线'],
  [3, '换乘站标记'],
  [4, '换乘站簇'],
]

export function objectLabel(item: Entity, collection: Collection): string {
  if (collection === 'stationStyles' || collection === 'pathStyles') {
    const label = styleText(item, 'name')
    if (label) return label
  }
  if (collection === 'annotations' && item.kind === 'note') return String(item.text || t('注释'))
  return String(item.name || item.text || item.secondaryName || (collection === 'nodes' && t(item.station ? '车站' : '节点')) || t(collectionLabels[collection])) +
    (item.name || item.text || item.secondaryName ? '' : ' #' + item.id)
}

export const options = <V extends string | number>(items: readonly (readonly [V, string])[]) => items.map(([value, label]) => ({ value, label: t(label) }))

export const drawingGeometries = [
  ['auto', '自动'], ['polyline', '不规则折线'], ['diagonal', '对角线'],
  ['orthogonal', '直角走线'], ['rotatedOrthogonal', '旋转直角'], ['intersectingRays', '射线交点'],
  ['quadratic', '二次曲线'], ['cubic', '三次曲线'],
] as const

export const drawingGeometryOptions = [['inherit', '跟随项目默认'], ...drawingGeometries] as const
export type DrawingGeometryChoice = typeof drawingGeometryOptions[number][0]
export const drawingGeometrySamples: Record<DrawingGeometryChoice, string> = {
  inherit: 'M3 22H13L30 5H39',
  auto: 'M3 22H13L30 5H39',
  polyline: 'M3 23 16 6 25 20 39 5',
  diagonal: 'M3 22H13L30 5H39',
  orthogonal: 'M3 23H24V5H39',
  rotatedOrthogonal: 'M3 21 16 8 27 19 39 7',
  intersectingRays: 'M3 23 15 4 39 12',
  quadratic: 'M3 23Q12 -7 39 9',
  cubic: 'M3 23C27 23 15 5 39 5',
}

export const stackingActions = [
  ['stack-up', '上移'], ['stack-down', '下移'], ['stack-top', '置顶'], ['stack-bottom', '置底'],
] as const

export const canStackObject = (target: ObjectRef) => ['paths', 'annotations', 'nodes', 'interchanges'].includes(target.collection)

