import { test, expect } from '@playwright/test'
import type { MapNode, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '../src/core/editorStore'
import { arrangeStyledLabels, tidyLeaders } from '../src/ai/tools/styledLabels'
import { inspectLayout } from '../src/ai/tools/stationLayout'

test('style-bound names align by visible edge even without initial offsets', async () => {
  const names = ['金霞', '开福区政府', '马厂', '北辰三角洲', '开福寺']
  const nodes: MapNode[] = names.map((name, id) => ({ id, name, station: true, position: [0, 120 * id] }))
  const line = { id: 101, nodeIds: nodes.map((n) => n.id), defaultStationStyleId: 14 }
  const store = { isLocked: ({ id }: { id: number }) => id === 4 } as EditorStore
  nodes[4].labelOffset = [90, 32]
  function outline(i: number) {
    const n = nodes[i],
      [x, y] = n.labelOffset ?? [0, 0]
    const half = names[i].length * 13
    return { position: n.position, radius: 12, label: [x - half, i * 120 + y - 49, x + half, i * 120 + y - 15] }
  }
  const map = {
    getRoot: () => ({}),
    list: (name: string) => ({ items: name === 'stationStyles' ? [{ id: 14, label: { bound: true, main: {} } }] : [] }),
    get: ({ collection, id }: { collection: string; id: number }) => (collection === 'nodes' ? nodes[id] : line),
    inspect: ({ op, ids }: { op: string; ids: number[] }) => {
      if (op === 'stationCluster') return { clustered: false, links: [] }
      if (op === 'pathOutline') return [nodes.map((n) => n.position)]
      if (op === 'nodeOutlines') return ids.map(outline)
      throw Error(op)
    },
    edit: async (commands: Array<{ target: { id: number }; field: string; value: number | string }>) => {
      for (const { target, field, value } of commands) {
        const node = nodes[target.id]
        if (field === '/leaderMode') node.noLeader = value === 'hide'
        else (node.labelOffset ??= [0, 0])[Number(field.slice(-1))] = Number(value)
      }
    },
  } as unknown as RailMap
  expect(inspectLayout(map, [101]).issueCount).toBeGreaterThan(0)
  await arrangeStyledLabels(map, store, [101])
  await tidyLeaders(map, store, new Set(line.nodeIds))
  expect(inspectLayout(map, [101]).issueCount).toBe(0)
  for (let i = 0; i < 4; i++) {
    const [, top, right, bottom] = outline(i).label
    expect(right).toBeCloseTo(-22)
    expect((top + bottom) / 2).toBeCloseTo(120 * i)
    expect(nodes[i].noLeader).toBe(true)
  }
  expect(nodes[4].labelOffset).toEqual([90, 32])
  expect(nodes[4].noLeader).toBeUndefined()
  nodes[0].noLeader = false
  nodes[1].labelOffset = [-500, 32]
  delete nodes[1].noLeader
  await tidyLeaders(map, store, new Set([0, 1]))
  expect(nodes[0].noLeader).toBe(false)
  expect(nodes[1].noLeader).toBeUndefined()
})
