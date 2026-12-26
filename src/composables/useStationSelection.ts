import { computed, onBeforeUnmount, watch } from 'vue'
import type { ObjectRef } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { stationSelection } from '@/core/stationStyleSdk'

export function useStationSelection(store: EditorStore, isVisible: () => boolean = () => true) {
  const { map, info, selection, primary } = store
  // Selected objects decide what is edited: stations edit marker parameters, an interchange edits its combination.
  const rawSelection = computed(() => selection.value.length ? selection.value : primary.value ? [primary.value] : [])
  const stationOnlySelection = computed(() => rawSelection.value.length > 0 &&
    rawSelection.value.every(ref => ref.collection === 'nodes' || ref.collection === 'interchanges'))
  const sourceRefs = computed<ObjectRef[]>(() => {
    if (!isVisible() || !stationOnlySelection.value || !map.value || !info.value) return []
    const seen = new Set<number>()
    const refs: ObjectRef[] = []
    const add = (ref: ObjectRef) => { if (ref.collection === 'nodes' && !seen.has(ref.id)) { seen.add(ref.id); refs.push(ref) } }
    for (const ref of rawSelection.value) {
      if (ref.collection === 'interchanges') map.value.inspect({ op: 'selectionMembers', target: ref }).forEach(add)
      else add(ref)
    }
    return refs
  })
  const completeSelection = computed(() => isVisible() && map.value && info.value ? stationSelection(map.value, sourceRefs.value) : [])
  const markerCount = computed(() => completeSelection.value.filter(row => row.context?.style).length)
  const clusterCount = computed(() => completeSelection.value.filter(row => row.context?.clusterStyle).length)
  const bothScopes = computed(() => false)
  const clusterScope = computed({
    get: () => false,
    set: (_cluster: boolean) => {},
  })
  const stationRows = computed(() => {
    const rows = completeSelection.value
    const applicable = rows.filter(r => clusterScope.value ? r.context?.clusterStyle : r.context?.style)
    return applicable.length ? applicable : rows
  })
  watch([bothScopes, clusterScope], ([active, cluster]) => {
    store.stationHighlight.value = active
      ? { cluster, ids: new Set(stationRows.value.filter(r => !r.locked).map(r => r.ref.id)) } : undefined
  }, { immediate: true })
  onBeforeUnmount(() => { store.stationHighlight.value = undefined })
  const selectedStations = computed(() => stationRows.value.map(row => row.ref))
  const editableStations = computed(() => stationRows.value.filter(row => !row.locked).map(row => ({
    ...row.ref, aliases: clusterScope.value ? row.clusterKeys : row.markerKeys,
  })))
  const stationReadOnly = computed(() => !editableStations.value.length)
  return { stationRows, selectedStations, editableStations, stationReadOnly, clusterScope,
    markerCount, clusterCount, bothScopes, completeSelection, sourceRefs, stationOnlySelection }
}
