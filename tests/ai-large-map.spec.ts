import { expect, test } from '@playwright/test'
import type { RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '../src/core/editorStore'
import { planConnector } from '../src/ai/tools/connector'
import { inspectLayout } from '../src/ai/tools/stationLayout'

test('large maps resolve endpoints beyond the first page and audit every station', () => {
  const nodes = Array.from({ length: 805 }, (_, id) => ({
    id,
    name: id === 0 || id === 803 ? '同名' : '车站' + id,
    position: [100 * id, 0],
    station: true,
    stationStyleId: 42,
  }))
  const line = { id: 900, name: '原线', nodeIds: nodes.map((n) => n.id) }
  const map = {
    list(collection: string, { offset, limit }: { offset: number; limit: number }) {
      const items = collection === 'paths' ? [line] : nodes
      return { items: items.slice(offset, offset + limit), total: items.length }
    },
    get({ collection, id }: { collection: string; id: number }) {
      return collection === 'nodes' ? nodes[id] : line
    },
    inspect({ op, ids }: { op: string; ids: number[] }) {
      if (op === 'stationCluster') return { clustered: false }
      if (op === 'pathOutline') return []
      expect(op).toBe('nodeOutlines')
      expect(ids.length).toBeLessThanOrEqual(256)
      return ids.map((id) => ({ radius: 10, label: [100 * id, 20, 100 * id + 60, 40] }))
    },
  } as unknown as RailMap
  const store = { isLocked: () => false, layer: { value: 1 } } as unknown as EditorStore
  const args = { name: '新线', from: '车站790站', to: '车站804' }
  expect(() => planConnector(map, store, { ...args, to: '同名' })).toThrow(/Ambiguous/)
  const plan = planConnector(map, store, args)
  expect(plan.details[0].id).toBe(790)
  expect(plan.details.at(-1)?.id).toBe(804)
  expect(plan.stationStyle).toBe(42)
  expect(inspectLayout(map, [900])).toMatchObject({ labelsChecked: nodes.length, issueCount: 0 })
})
