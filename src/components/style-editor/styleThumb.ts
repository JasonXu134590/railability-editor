import type { JsonObject } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { hatchValue } from '@/core/styleHatch'

function num(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const shapeNames: Record<string, string> = {
  ellipse: '圆 / 椭圆',
  roundedRect: '矩形',
  diamond: '菱形',
  svg: 'SVG 图标',
  lineCode: '线路标识',
  stationNumber: '站点编号',
  stationCode: '车站代码',
}

export function layerSummary(layer: JsonObject, pathKind: boolean): string {
  if (pathKind) {
    const colorLabel = layer.colorMode === 'line' ? t('线路色')
      : layer.colorMode === 'background' ? t('背景色')
      : t('固定色')
    const widthPct = Math.round(num(layer.width, 1) * 100)
    const pattern = hatchValue(layer.hatch) ? t('图案')
      : String(layer.dash ?? '').trim() ? t('虚线')
      : t('实线')
    return `${colorLabel} · ${widthPct}% · ${pattern}`
  }
  const shape = String(layer.shape || 'ellipse')
  const name = t(shapeNames[shape] ?? shape)
  if (shape === 'lineCode' || shape === 'stationNumber' || shape === 'stationCode') {
    const size = Math.round(num(layer.fontSize, 12))
    return `${name} · ${size}px`
  }
  const w = Math.round(num(layer.width, 26))
  const h = Math.round(num(layer.height, 26))
  return `${name} · ${w}×${h}`
}

function pathLayerSvg(layer: JsonObject, lineColor: string, uid: string): string {
  const stroke = layer.colorMode === 'line' ? lineColor
    : layer.colorMode === 'background' ? '#ffffff'
    : String(layer.color || lineColor)
  const opacity = Math.max(0.05, Math.min(1, num(layer.opacity, 1)))
  const width = Math.max(1.2, Math.min(12, num(layer.width, 1) * 6))
  const offset = Math.max(-8, Math.min(8, num(layer.offset, 0) * 0.45))
  const cap = layer.cap === 'square' || layer.cap === 'butt' ? layer.cap : 'round'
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

function stationLayerSvg(layer: JsonObject, lineColor: string, uid: string): string {
  const shape = String(layer.shape || 'ellipse')
  const opacity = Math.max(0.05, Math.min(1, num(layer.opacity, 1)))
  const w = Math.max(4, num(layer.width, 26))
  const h = Math.max(4, num(layer.height, 26))
  const scale = Math.min(20 / Math.max(w, 1), 20 / Math.max(h, 1), 1)
  const rw = Math.max(4, w * scale)
  const rh = Math.max(4, h * scale)
  const cx = 22 + Math.max(-7, Math.min(7, num(layer.x, 0) * 0.3))
  const cy = 14 + Math.max(-6, Math.min(6, num(layer.y, 0) * 0.3))
  const rot = num(layer.rotation, 0)
  const transform = rot ? ` transform="rotate(${rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})"` : ''

  if (shape === 'svg') {
    return `<g opacity="${opacity.toFixed(2)}"${transform}><rect x="${(cx - rw / 2).toFixed(1)}" y="${(cy - rh / 2).toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="2" fill="none" stroke="${escapeAttr(lineColor)}" stroke-width="1.4" stroke-dasharray="2.5 1.5"/><text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" font-size="7" font-weight="700" fill="${escapeAttr(lineColor)}">SVG</text></g>`
  }

  let defs = ''
  const resolveColor = (mode: unknown, value: unknown, fallback: string, suffix: string): string => {
    if (mode === 'none') return 'none'
    if (mode === 'line') return escapeAttr(lineColor)
    if (mode === 'split') {
      const gradId = `sg-${uid}-${suffix}`
      defs += `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${escapeAttr(lineColor)}"/><stop offset="50%" stop-color="${escapeAttr(lineColor)}"/><stop offset="50%" stop-color="#2563eb"/><stop offset="100%" stop-color="#2563eb"/></linearGradient></defs>`
      return `url(#${gradId})`
    }
    return escapeAttr(String(value || fallback))
  }

  const fill = resolveColor(layer.fillMode, layer.fill, '#ffffff', 'f')
  const stroke = resolveColor(layer.strokeMode, layer.stroke, '#252525', 's')
  const sw = stroke === 'none' ? 0 : Math.min(3.5, Math.max(0, num(layer.strokeWidth, 2) * Math.max(scale, 0.55)))

  if (shape === 'lineCode' || shape === 'stationNumber' || shape === 'stationCode') {
    const sample = shape === 'lineCode' ? 'JY' : shape === 'stationNumber' ? '01' : 'J1'
    const fontSize = Math.max(7, Math.min(13, num(layer.fontSize, 12) * 0.72))
    return `${defs}<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" dominant-baseline="central" text-anchor="middle" font-size="${fontSize.toFixed(1)}" font-weight="${num(layer.weight, 600)}" fill="${fill === 'none' ? escapeAttr(lineColor) : fill}" opacity="${opacity.toFixed(2)}"${transform}>${sample}</text>`
  }
  if (shape === 'diamond') {
    const pts = `${cx},${cy - rh / 2} ${cx + rw / 2},${cy} ${cx},${cy + rh / 2} ${cx - rw / 2},${cy}`
    return `${defs}<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" opacity="${opacity.toFixed(2)}"${transform}/>`
  }
  if (shape === 'roundedRect') {
    const r = Math.max(0, Math.min(rw / 2, rh / 2, num(layer.radius, 0) * scale))
    return `${defs}<rect x="${(cx - rw / 2).toFixed(1)}" y="${(cy - rh / 2).toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" opacity="${opacity.toFixed(2)}"${transform}/>`
  }
  return `${defs}<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(rw / 2).toFixed(1)}" ry="${(rh / 2).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw.toFixed(1)}" opacity="${opacity.toFixed(2)}"${transform}/>`
}

export function renderLayerThumbSvg(layer: JsonObject, pathKind: boolean, lineColor: string, uid: string): string {
  const body = pathKind ? pathLayerSvg(layer, lineColor, uid) : stationLayerSvg(layer, lineColor, uid)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 28" width="44" height="28" aria-hidden="true">${body}</svg>`
}

export function renderStyleThumbSvg(style: JsonObject, pathKind: boolean, lineColor: string, uid: string): string {
  const layers = (style.layers as JsonObject[] | undefined) ?? []
  const parts: string[] = []
  if (pathKind && style.noBase !== true) {
    parts.push(`<line x1="4" y1="14" x2="40" y2="14" stroke="${escapeAttr(lineColor)}" stroke-width="5.5" stroke-linecap="butt"/>`)
  }
  for (let i = layers.length - 1; i >= 0; i--) {
    parts.push(pathKind ? pathLayerSvg(layers[i], lineColor, `${uid}-${i}`) : stationLayerSvg(layers[i], lineColor, `${uid}-${i}`))
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 28" width="44" height="28" aria-hidden="true">${parts.join('')}</svg>`
}
