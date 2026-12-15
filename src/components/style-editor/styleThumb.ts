import type { JsonObject, RailMap, StyleReference, Locale } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { hatchValue } from '@/core/styleHatch'

function num(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function layerTitle(index: number): string {
  return `${t('图层')} ${index + 1}`
}

export function layerSummary(layer: JsonObject): string {
  const colorLabel = layer.colorMode === 'line' ? t('线路色')
    : layer.colorMode === 'background' ? t('背景色')
    : t('固定色')
  const widthPct = Math.round(num(layer.width, 1) * 100)
  const pattern = hatchValue(layer.hatch) ? t('图案')
    : String(layer.dash ?? '').trim() ? t('虚线')
    : t('实线')
  return `${colorLabel} · ${widthPct}% · ${pattern}`
}

function pathLayerSvg(layer: JsonObject, lineColor: string, uid: string): string {
  const stroke = layer.colorMode === 'line' ? lineColor
    : layer.colorMode === 'background' ? '#ffffff'
    : String(layer.color || lineColor)
  const opacity = Math.max(0.05, Math.min(1, num(layer.opacity, 1)))
  const width = Math.max(1.2, Math.min(12, num(layer.width, 1) * 6))
  const offset = Math.max(-8, Math.min(8, num(layer.offset, 0) * 0.45))
  const cap = layer.cap === 'round' || layer.cap === 'square' || layer.cap === 'butt' ? layer.cap : 'butt'
  const dash = String(layer.dash ?? '').trim().split(/[ ,]+/).filter(Boolean)
    .map(Number).filter(v => Number.isFinite(v) && v >= 0).map(v => (v * 5).toFixed(1)).join(' ')
  const hatch = hatchValue(layer.hatch)
  let defs = ''
  let strokeAttr = escapeAttr(stroke)
  if (hatch) {
    const patId = `hp-${uid}`
    const hColor = escapeAttr(String(hatch.color || stroke))
    defs = `<defs><pattern id="${patId}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${hColor}" stroke-width="1.6"/></pattern></defs>`
    strokeAttr = `url(#${patId})`
  }
  const y = (14 + offset).toFixed(1)
  return `${defs}<line x1="4" y1="${y}" x2="40" y2="${y}" stroke="${strokeAttr}" stroke-width="${width.toFixed(1)}" stroke-linecap="${cap}" stroke-opacity="${opacity.toFixed(2)}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
}

export function renderLayerThumbSvg(layer: JsonObject, lineColor: string, uid: string): string {
  const body = pathLayerSvg(layer, lineColor, uid)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 28" width="44" height="28" aria-hidden="true">${body}</svg>`
}

export function renderStyleThumbSvg(style: JsonObject, lineColor: string, uid: string): string {
  const layers = (style.layers as JsonObject[] | undefined) ?? []
  const parts: string[] = []
  if (style.noBase !== true) {
    parts.push(`<line x1="4" y1="14" x2="40" y2="14" stroke="${escapeAttr(lineColor)}" stroke-width="5.5" stroke-linecap="butt"/>`)
  }
  for (let i = layers.length - 1; i >= 0; i--) {
    parts.push(pathLayerSvg(layers[i], lineColor, `${uid}-${i}`))
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 28" width="44" height="28" aria-hidden="true">${parts.join('')}</svg>`
}

const stationThumbCache = new Map<string, string>()
let stationThumbSeq = 0

export function clearStationThumbCache() {
  stationThumbCache.clear()
}

// Core renders the station overlay at the centre of its 220 × 62 drawing preview.
export function renderStationStyleThumbSvg(
  map: RailMap,
  station: StyleReference | undefined,
  color: string,
  locale: Locale,
  cacheVersion?: number | string,
): string {
  const key = `${cacheVersion ?? ''}:${station ?? 'default'}:${color}:${locale}`
  const cached = stationThumbCache.get(key)
  if (cached !== undefined) return cached
  const svg = map.inspect({ op: 'drawingStylePreview', station, color, locale, includeStation: true })
  const prefix = `st${++stationThumbSeq}-`
  const normalized = svg.replace('class="style-preview"', 'aria-hidden="true"')
    .replace('viewBox="0 0 220 62"', 'viewBox="60 0 100 62"')
    .replace('var(--style-preview-bg, var(--surface-subtle))', 'transparent')
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${prefix}${id})`)
  if (stationThumbCache.size > 256) {
    const first = stationThumbCache.keys().next().value
    if (first !== undefined) stationThumbCache.delete(first)
  }
  stationThumbCache.set(key, normalized)
  return normalized
}
