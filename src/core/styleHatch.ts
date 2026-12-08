import type { JsonObject, JsonValue } from '@railability/editor-sdk'

const presets = {
  stripe: { width: 6, height: 6, strokeWidth: .4, opacity: .6, color: '#ffffff', angles: [45] },
  crosshatch: { width: 4, height: 4, strokeWidth: .3, opacity: .5, color: '#ffffff', angles: [45, -45] },
  grid: { width: 12, height: 12, strokeWidth: 1, opacity: 1, color: '#333333', angles: [0, 90] },
  custom: { width: 12, height: 12, strokeWidth: 1, opacity: 1, color: '#333333', angles: [45] },
}

export type HatchMode = keyof typeof presets | 'none'
export const hatchFields = [
  ['width', '图案宽度', 1, 512],
  ['height', '图案高度', 1, 512],
  ['strokeWidth', '图案线宽', .01, 100],
  ['opacity', '图案不透明度', 0, 1],
] as const

export function hatchValue(value?: JsonValue): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined
}

export function hatchMode(hatch?: JsonObject): HatchMode {
  if (!hatch) return 'none'
  const angles = Array.isArray(hatch.angles) ? hatch.angles.map(angle => hatchNumber(angle, -180, 180)) : []
  for (const mode of ['stripe', 'crosshatch', 'grid'] as const) {
    const preset = presets[mode].angles
    if (angles.length === preset.length && preset.every(angle =>
      angles.some(value => value !== undefined && Math.abs(value - angle) < 1e-6))) return mode
  }
  return 'custom'
}

export function changeHatchMode(hatch: JsonObject | undefined, mode: HatchMode): JsonObject | undefined {
  if (mode === 'none') return
  const preset = presets[mode]
  if (!hatch) return { ...preset, angles: [...preset.angles] }
  return mode === 'custom' ? hatch : { ...hatch, angles: [...preset.angles] }
}

export function hatchNumber(value: JsonValue | undefined, min: number, max: number): number | undefined {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return
  const number = Number(value)
  if (Number.isFinite(number) && number >= min && number <= max) return number
}

export function normalizeHatch(hatch: JsonObject): JsonObject | undefined {
  const { angles, color } = hatch
  if (!Array.isArray(angles) || angles.length > 8 || typeof color !== 'string' || !color.trim() || color.length > 128) return
  const normalizedAngles = angles.map(angle => hatchNumber(angle, -180, 180))
  if (!normalizedAngles.every(angle => angle !== undefined)) return
  const normalized: JsonObject = { ...hatch, angles: normalizedAngles }
  for (const [key, , min, max] of hatchFields) {
    const number = hatchNumber(hatch[key], min, max)
    if (number === undefined) return
    normalized[key] = number
  }
  return normalized
}
