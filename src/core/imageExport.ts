import { ref } from 'vue'
import type { Bounds } from '@railability/editor-sdk'
import type { EditorStore } from './editorStore'

export function createImageExportPreferences() {
  const scale = ref('')
  const manual = ref(false)
  const basemap = ref(true)
  const legend = ref(false)
  const recommendation = ref(1)

  function recommend(bounds: Bounds | null | undefined, use = false) {
    const span = bounds ? Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1], 1) : 1600
    recommendation.value = Math.max(0.25, Math.min(4, Math.floor(2600 / span * 100) / 100))
    if (use) manual.value = false
    if (!manual.value) scale.value = String(recommendation.value)
  }

  function setScale(value: string) {
    scale.value = value
    manual.value = true
  }

  function setAuto(enabled: boolean, bounds: Bounds | null | undefined) {
    manual.value = !enabled
    if (enabled) recommend(bounds, true)
  }

  return { scale, manual, basemap, legend, recommendation, recommend, setScale, setAuto }
}

export type ImageExportPreferences = ReturnType<typeof createImageExportPreferences>

export function imageExportBounds(store: EditorStore, scope: 'map' | 'selection' | 'region' = 'map') {
  if (scope === 'region') return store.region.value
  if (scope === 'selection') {
    return store.map.value?.inspect({ op: 'selectionBounds', targets: store.selection.value, includeLabels: true })
  }
  return store.map.value?.getBounds()
}

export function validPngScale(value: string) {
  const number = Number(value)
  return value.trim() !== '' && number >= 0.25 && number <= 4
}
