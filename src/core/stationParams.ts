import { stationChangePlan, type StationTarget } from './stationStyleSdk'
import { shallowRef } from 'vue'
import type { JsonObject, RailMap } from '@railability/editor-sdk'

// Keep edits bound to the original document and station set across selection changes.
export function stationParamBuffer() {
  type Batch = { map: RailMap; key: string; targets: StationTarget[]; patch: JsonObject; cluster: boolean }
  const queue: Batch[] = []
  const draft = shallowRef<Batch>()
  let writing: Batch | undefined

  function stage(map: RailMap, key: string, targets: StationTarget[], patch: JsonObject, cluster = false) {
    const last = queue.at(-1)
    const merge = last && last !== writing && last.map === map && last.key === key && last.cluster === cluster
    const next = { map, key, cluster, targets: merge ? last.targets : targets.map(t => ({ ...t })), patch: { ...(merge ? last.patch : {}), ...patch } }
    if (merge) queue.pop()
    queue.push(next)
    draft.value = next
  }

  async function commit(map: RailMap) {
    while (queue.length) {
      const batch = queue[0]
      writing = batch
      try {
        if (batch.map === map) {
          const plan = stationChangePlan(map, batch.targets, { kind: 'params', patch: batch.patch }, batch.cluster)
          await plan.commit(map)
        }
        if (queue[0] === batch) queue.shift()
        if (draft.value === batch) draft.value = undefined
      } finally {
        writing = undefined
      }
    }
  }
  // Retain earlier uncommitted edits if Escape cancels a later drag.
  function checkpoint() {
    const previous = queue.at(-1)
    return () => {
      const current = queue.at(-1)
      if (!current || current === previous || current === writing) return
      // Earlier writes can leave the queue mid-gesture. Only merged batches
      // share their immutable target snapshot with the checkpoint.
      if (previous && previous.targets === current.targets) queue[queue.length - 1] = previous
      else queue.pop()
      draft.value = queue.at(-1)
    }
  }
  // Only detach a single, idle batch. A failed shared-style save must keep the draft.
  function detachSingle(batch: Batch) {
    if (writing || queue.length !== 1 || queue[0] !== batch) return
    queue.pop()
    draft.value = undefined
    return () => {
      queue.unshift(batch)
      draft.value = queue.at(-1)
    }
  }
  function clear() {
    queue.length = 0
    draft.value = undefined
  }
  return { stage, commit, clear, draft, checkpoint, detachSingle }
}
