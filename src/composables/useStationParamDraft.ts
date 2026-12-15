import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue'
import type { JsonObject, JsonValue } from '@railability/editor-sdk'
import type { StationNodeData } from '@/core/stationStyleTypes'
import type { EditorStore } from '@/core/editorStore'
import type { useStationSelection } from './useStationSelection'

export function useStationParamDraft(store: EditorStore, scope: ReturnType<typeof useStationSelection>,
  stationSelectionKey: ComputedRef<string>, primaryStationNode: ComputedRef<StationNodeData | undefined>,
  editableKeys: ComputedRef<string[]>) {
  const { map } = store
  const { editableStations, stationReadOnly, clusterScope } = scope
  const paramInputDrafts = ref<Record<string, string>>({})
  const paramErrors = ref<Record<string, string>>({})
  const openColorPalettes = ref<Record<string, boolean>>({})

  const stationStyleParams = computed<JsonObject>(() => {
    const raw = primaryStationNode.value?.styleParams
    return (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as JsonObject
  })

  // Local responsive buffer for per-station style params so dragging sliders or
  // color pickers never fires 60 WASM transactions/sec or locks up `store.busy`.
  const localStyleParams = ref<JsonObject>({})
  let paramCommitTimer: number | undefined
  let sliderPointer: number | undefined
  let restoreDraft: (() => void) | undefined
  function cancelStationDrag(event: KeyboardEvent) {
    if (event.key !== 'Escape' || sliderPointer === undefined) return
    event.preventDefault()
    event.stopImmediatePropagation()
    finishStationDrag(true)
  }
  function endStationDrag(event: PointerEvent) {
    if (event.pointerId === sliderPointer) finishStationDrag(event.type === 'pointercancel')
  }
  function finishStationDrag(cancel = false) {
    if (cancel) {
      restoreDraft?.()
      localStyleParams.value = { ...stationStyleParams.value, ...pendingParamPatch.value }
    }
    sliderPointer = undefined
    restoreDraft = undefined
    window.removeEventListener('keydown', cancelStationDrag, true)
    window.removeEventListener('pointerup', endStationDrag)
    window.removeEventListener('pointercancel', endStationDrag)
    window.removeEventListener('blur', endStationBlur)
    void flushStationStyleParams()
  }
  function endStationBlur() { finishStationDrag() }
  function startStationDrag(event: PointerEvent) {
    if (event.button !== 0 || sliderPointer !== undefined || stationReadOnly.value) return
    clearTimeout(paramCommitTimer)
    paramCommitTimer = undefined
    const checkpoint = store.stationParams.checkpoint()
    const drafts = { ...paramInputDrafts.value }
    const errors = { ...paramErrors.value }
    restoreDraft = () => {
      checkpoint()
      paramInputDrafts.value = drafts
      paramErrors.value = errors
    }
    window.addEventListener('keydown', cancelStationDrag, true)
    sliderPointer = event.pointerId
    window.addEventListener('pointerup', endStationDrag)
    window.addEventListener('pointercancel', endStationDrag)
    window.addEventListener('blur', endStationBlur)
  }
  const pendingParamPatch = computed(() => {
    const batch = store.stationParams.draft.value
    return batch?.key === stationSelectionKey.value ? batch.patch : {}
  })
  watch(stationSelectionKey, () => {
    if (sliderPointer !== undefined) finishStationDrag()
    else if (store.stationParams.draft.value?.key !== stationSelectionKey.value) void flushStationStyleParams()
    paramInputDrafts.value = {}
    paramErrors.value = {}
    openColorPalettes.value = {}
  })
  watch([stationStyleParams, pendingParamPatch], ([params, patch]) => {
    localStyleParams.value = { ...params, ...patch }
    // A committed value must follow undo and redo. Preserve incomplete numeric input.
    for (const key of Object.keys(paramInputDrafts.value)) {
      if (!Object.hasOwn(patch, key) && !Object.hasOwn(paramErrors.value, key)) delete paramInputDrafts.value[key]
    }
  }, { immediate: true })

  async function flushStationStyleParams() {
    clearTimeout(paramCommitTimer)
    paramCommitTimer = undefined
    return store.flushStationParams()
  }

  onBeforeUnmount(endStationBlur)

  function setStationStyleParam(key: string, value: JsonValue, immediate = false) {
    const targets = editableStations.value
    const cluster = clusterScope.value
    if (!targets.length || !map.value || !editableKeys.value.includes(key)) return
    localStyleParams.value = { ...localStyleParams.value, [key]: value }
    store.stationParams.stage(map.value, stationSelectionKey.value, targets, { [key]: value }, cluster)
    if (paramCommitTimer !== undefined) {
      clearTimeout(paramCommitTimer)
      paramCommitTimer = undefined
    }
    if (immediate) {
      void flushStationStyleParams()
    } else if (sliderPointer === undefined) {
      paramCommitTimer = window.setTimeout(() => { void flushStationStyleParams() }, 120)
    }
  }

  return { paramInputDrafts, paramErrors, openColorPalettes, localStyleParams, pendingParamPatch,
    startStationDrag, flushStationStyleParams, setStationStyleParam }
}
