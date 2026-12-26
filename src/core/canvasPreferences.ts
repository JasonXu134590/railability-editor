import type { EditorViewOptions } from '@railability/editor-sdk'

export const rasterScales = ['auto', 'native', '0.5', '0.75', '1', '1.5', '2', '3'] as const
export type RasterScale = typeof rasterScales[number]
export type PerformanceMode = 'auto' | '0' | '1' | '2'
export const performanceLabels = ['省电', '均衡', '流畅'] as const

export interface CanvasPreferences extends Omit<EditorViewOptions, 'maxZoom' | 'sceneBleed'> {
  mode: PerformanceMode
  rasterScale: RasterScale
  wheelSensitivity: number
  wheelInverted: boolean
  detailed: boolean
  maxZoom: '4' | '8' | '16' | 'unlimited'
  sceneBleed: 'auto' | '128' | '384' | '640'
  precisionZoom: number
  snapScale: number
  export25dPng: boolean
  debugViewport: boolean
}

export const defaultCanvasPreferences: CanvasPreferences = {
  mode: 'auto', rasterScale: 'auto', wheelSensitivity: 1, wheelInverted: false,
  detailed: false, detailPolicy: 'standard', sceneBleed: 'auto', panTiles: 'auto',
  basemapFullRes: false, zoomSettleMs: 200, minZoom: .002, maxZoom: '4', historyLimit: 100,
  iosHighRefresh: false, precisionZoom: .25, snapScale: 1, touchRotate: true, touchTilt: true,
  shearFactor: .35, viewAnimMs: 220, angleDragScale: 1, extendedView: false,
  export25dPng: false, debugDamage: false, debugViewport: false,
}

function preferenceKey(key: keyof CanvasPreferences): string {
  const legacyNames = { wheelInverted: 'wheelInvert', detailed: 'debugMetrics', extendedView: 'extended25d' }
  if (key === 'mode') return 'railx.performanceMode'
  return `railx.exp.${key in legacyNames ? legacyNames[key as keyof typeof legacyNames] : key}`
}

export function loadCanvasPreferences(): CanvasPreferences {
  const defaults = defaultCanvasPreferences
  try {
    const read = (key: keyof CanvasPreferences) => localStorage.getItem(preferenceKey(key))
    const choice = <T extends string>(key: keyof CanvasPreferences, values: readonly T[], fallback: T) => {
      const raw = read(key) as T | null
      return raw !== null && values.includes(raw) ? raw : fallback
    }
    const number = (key: keyof CanvasPreferences, min: number, max: number) => {
      const raw = Number(read(key)?.trim() || defaults[key])
      return Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : Number(defaults[key])
    }
    const toggle = (key: keyof CanvasPreferences) => {
      const raw = read(key)
      return raw === 'true' || (raw !== 'false' && defaults[key] === true)
    }
    return {
      mode: choice('mode', ['auto', '0', '1', '2'], defaults.mode),
      rasterScale: choice('rasterScale', rasterScales, defaults.rasterScale),
      wheelSensitivity: number('wheelSensitivity', .4, 2.5), wheelInverted: toggle('wheelInverted'),
      detailed: toggle('detailed'), detailPolicy: choice('detailPolicy', ['standard', 'high', 'performance'], defaults.detailPolicy),
      sceneBleed: choice('sceneBleed', ['auto', '128', '384', '640'], defaults.sceneBleed),
      panTiles: choice('panTiles', ['auto', 'on', 'off'], defaults.panTiles), basemapFullRes: toggle('basemapFullRes'),
      zoomSettleMs: number('zoomSettleMs', 0, 400), minZoom: number('minZoom', .0005, .002),
      maxZoom: choice('maxZoom', ['4', '8', '16', 'unlimited'], defaults.maxZoom),
      historyLimit: Math.round(number('historyLimit', 16, 128)), iosHighRefresh: toggle('iosHighRefresh'),
      precisionZoom: number('precisionZoom', 0, .25), snapScale: number('snapScale', .6, 2),
      touchRotate: toggle('touchRotate'), touchTilt: toggle('touchTilt'), shearFactor: number('shearFactor', 0, .65),
      viewAnimMs: number('viewAnimMs', 0, 500), angleDragScale: number('angleDragScale', .4, 2),
      extendedView: toggle('extendedView'), export25dPng: toggle('export25dPng'),
      debugDamage: toggle('debugDamage'), debugViewport: toggle('debugViewport'),
    }
  } catch {
    return { ...defaults }
  }
}

export function saveCanvasPreferences(value: CanvasPreferences) {
  try {
    for (const key of Object.keys(defaultCanvasPreferences) as (keyof CanvasPreferences)[]) {
      localStorage.setItem(preferenceKey(key), String(value[key]))
    }
  } catch { /* Preference storage is optional. */ }
}

export function editorViewOptions(value: CanvasPreferences, developer: boolean): EditorViewOptions {
  const { minZoom, zoomSettleMs, historyLimit, detailPolicy, panTiles, basemapFullRes,
    touchRotate, touchTilt, angleDragScale, extendedView, shearFactor, viewAnimMs, iosHighRefresh } = value
  return {
    minZoom, zoomSettleMs, historyLimit, detailPolicy, panTiles, basemapFullRes,
    touchRotate, touchTilt, angleDragScale, extendedView, shearFactor, viewAnimMs, iosHighRefresh,
    maxZoom: value.maxZoom === 'unlimited' ? null : Number(value.maxZoom),
    sceneBleed: value.sceneBleed === 'auto' ? null : Number(value.sceneBleed),
    debugDamage: developer && value.debugDamage,
  }
}
