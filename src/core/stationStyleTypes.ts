import type { JsonObject, JsonValue, StyleReference } from '@railability/editor-sdk'

export type StationParamChoice = string | { value: string; label?: string }

interface ParamMetadata extends JsonObject {
  key: string
  label?: string
  semanticId?: string
  keys?: string[]
  group?: string
  description?: string
  unit?: string
  order?: number
  advanced?: boolean
  visibleWhen?: string | boolean
  enabledWhen?: string | boolean
}

export type StationParamDef = ParamMetadata & (
  | { type: 'number'; default?: number; min?: number; max?: number; step?: number }
  | { type: 'color'; default?: string }
  | { type: 'text'; default?: string }
  | { type: 'bool'; default?: boolean }
  | { type: 'choice'; default?: string; options: StationParamChoice[] }
  | { type: 'unsupported'; originalType: string; default?: JsonValue }
)

// Decode user-provided metadata without changing the document or future fields.
export function stationDefinitions(raw: JsonValue | undefined): StationParamDef[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap<StationParamDef>(d => {
    if (!d || typeof d !== 'object' || Array.isArray(d) || typeof d.key !== 'string' || !d.key || d.key in Object.prototype) return []
    const type = d.type ?? 'number'
    const valid = type === 'number' ? [d.min, d.max, d.step, d.default].every(v => v == null || Number.isFinite(v))
      && Number(d.min ?? -Infinity) <= Number(d.max ?? Infinity) && (d.step == null || Number(d.step) > 0)
      : type === 'bool' ? d.default == null || typeof d.default === 'boolean'
      : (type === 'text' || type === 'color' || type === 'choice') && (d.default == null || typeof d.default === 'string')
        && (type !== 'choice' || (Array.isArray(d.options) && d.options.length > 0 && d.options.every(o =>
          typeof o === 'string' || (o && typeof o === 'object' && !Array.isArray(o) && typeof o.value === 'string'))))
    const safe = { ...d }
    for (const key of ['description', 'label', 'unit', 'group']) if (typeof safe[key] !== 'string') delete safe[key]
    if (!Number.isFinite(safe.order)) delete safe.order
    if (typeof safe.advanced !== 'boolean') delete safe.advanced
    return [{ ...safe, ...(valid ? { type } : { type: 'unsupported', originalType: String(type) }) } as StationParamDef]
  })
}

export interface StationVariantDef extends JsonObject {
  id: string
  title?: string
  when?: string
  priority?: number
  group?: string
}

export interface StationAppearanceOverride extends JsonObject {
  styleParams?: Record<string, JsonValue>
  styleVariants?: Record<string, boolean>
  styleState?: string
  styleHistory?: JsonObject
}

export interface AdaptiveStationStyle extends JsonObject {
  id?: number
  name?: string
  schema?: number
  locked?: boolean
  stylePackage?: JsonValue
  layers?: JsonObject[]
  label?: JsonObject
  params?: StationParamDef[]
  variants?: StationVariantDef[]
}

export interface StationNodeData extends StationAppearanceOverride {
  id: number
  name?: string
  station?: boolean
  locked?: boolean
  position?: [number, number]
  stationStyleId?: StyleReference
  clusterStyleId?: StyleReference
  clusterAppearance?: StationAppearanceOverride
}

export interface StationStyleOption {
  value: StyleReference | -1
  label: string
  kind: 'default' | 'builtin' | 'project'
}

export function normalizeColorHex(raw: string): string | null {
  const trimmed = raw.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  return null
}

export function paramValuesEqual(a: JsonValue | undefined, b: JsonValue | undefined, type?: string): boolean {
  if (a === b) return true
  if (type === 'color' && typeof a === 'string' && typeof b === 'string') {
    const na = normalizeColorHex(a)
    const nb = normalizeColorHex(b)
    if (na && nb) return na === nb
    return a.trim().toLowerCase() === b.trim().toLowerCase()
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a === b || (Number.isNaN(a) && Number.isNaN(b))
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b)
  }
  return false
}
