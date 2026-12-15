import type { MapPath, RailMap } from '@railability/editor-sdk'

/** Read names in route order with one SDK call per page. Keep vertex indexes on loops. */
export function* lineNodes(map: RailMap, path: MapPath) {
  const pageSize = 200
  for (let offset = 0; offset < path.nodeIds.length; offset += pageSize) {
    const limit = Math.min(pageSize, path.nodeIds.length - offset)
    const nodes = map.inspect({ op: 'lineNodes', id: path.id, offset, limit })
    if (nodes.length === limit) {
      for (const [index, node] of nodes.entries()) yield { node, index: offset + index }
      continue
    }
    // The SDK omits missing nodes. Recover positions on an incomplete page.
    for (let index = offset; index < offset + limit; index++) {
      const node = map.get({ collection: 'nodes', id: path.nodeIds[index] })
      if (node) yield { node, index }
    }
  }
}
