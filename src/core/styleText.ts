import type { JsonObject } from '@railability/editor-sdk'
import { useEditorI18n } from './i18n'
import type { StationParamDef } from './stationStyleTypes'

const { locale } = useEditorI18n()

// Display fields only. Never merge untrusted translations into a style definition.
export function styleText(source: unknown, key: 'name' | 'description' | 'label' | 'title' | 'group' | 'unit'): string {
  const item = source as JsonObject | undefined
  const texts = item?.i18n as JsonObject | undefined
  const translation = (texts?.[locale.value] as JsonObject | undefined)?.[key]
  if (typeof translation === 'string' && translation.trim()) return translation
  const fallback = item?.[key]
  return typeof fallback === 'string' ? fallback : ''
}

export function displayParameter(def: StationParamDef): StationParamDef {
  const options = def.type === 'choice' ? def.options.map(option =>
    typeof option === 'string' ? option : { ...option, label: styleText(option, 'label') || option.value },
  ) : undefined
  if (!def.i18n && !options) return def
  return {
    ...def,
    label: styleText(def, 'label'),
    description: styleText(def, 'description'),
    group: styleText(def, 'group'),
    unit: styleText(def, 'unit'),
    ...(options && { options }),
  } as StationParamDef
}
