import type { Ref } from 'vue'
import type { JsonObject, JsonValue } from '@railability/editor-sdk'
import { normalizeColorHex, type StationParamDef } from '@/core/stationStyleTypes'
import { t } from '@/core/i18n'

export function useStationInputs(paramInputDrafts: Ref<Record<string, string>>, paramErrors: Ref<Record<string, string>>,
  openColorPalettes: Ref<Record<string, boolean>>, localStyleParams: Ref<JsonObject>,
  setStationStyleParam: (key: string, value: JsonValue, immediate?: boolean) => void) {
  function paramStep(def: JsonObject): number {
    const explicit = Number(def.step)
    if (Number.isFinite(explicit) && explicit > 0) return explicit
    return Number(def.max ?? 100) <= 5 ? 0.1 : 1
  }

  function setStationNumberParam(def: Extract<StationParamDef, {type: 'number'}>, raw: string | number, fromSlider = false) {
    const key = String(def.key)
    const text = String(raw)
    const min = def.min != null ? Number(def.min) : -Infinity
    const max = def.max != null ? Number(def.max) : Infinity
    if (fromSlider) {
      const n = Number(raw)
      if (!Number.isFinite(n)) return
      const nextDrafts = { ...paramInputDrafts.value }
      delete nextDrafts[key]
      paramInputDrafts.value = nextDrafts
      if (paramErrors.value[key]) {
        const nextErrors = { ...paramErrors.value }
        delete nextErrors[key]
        paramErrors.value = nextErrors
      }
      setStationStyleParam(key, Math.max(min, Math.min(max, n)))
      return
    }
    paramInputDrafts.value = { ...paramInputDrafts.value, [key]: text }
    const trimmed = text.trim()
    const n = Number(trimmed)
    if (!trimmed || !Number.isFinite(n)) {
      paramErrors.value = { ...paramErrors.value, [key]: t('请输入有效数值') }
      return
    }
    if (n < min || n > max) {
      const msg = Number.isFinite(min) && Number.isFinite(max)
        ? t('数值范围：{0}–{1}', min, max)
        : Number.isFinite(min)
          ? t('数值需 ≥ {0}', min)
          : t('数值需 ≤ {0}', max)
      paramErrors.value = { ...paramErrors.value, [key]: msg }
      return
    }
    const nextErrors = { ...paramErrors.value }
    delete nextErrors[key]
    paramErrors.value = nextErrors
    setStationStyleParam(key, n)
  }

  function setStationColorParam(def: StationParamDef, raw: string, fromPicker = false, immediate = false) {
    const key = String(def.key)
    const normalized = normalizeColorHex(raw)
    if (fromPicker) {
      if (!normalized) return
      const nextDrafts = { ...paramInputDrafts.value }
      delete nextDrafts[key]
      paramInputDrafts.value = nextDrafts
      if (paramErrors.value[key]) {
        const nextErrors = { ...paramErrors.value }
        delete nextErrors[key]
        paramErrors.value = nextErrors
      }
      setStationStyleParam(key, normalized, immediate)
      return
    }
    paramInputDrafts.value = { ...paramInputDrafts.value, [key]: raw }
    if (!normalized) {
      paramErrors.value = { ...paramErrors.value, [key]: t('请输入 #RRGGBB 或 #RGB 颜色值') }
      return
    }
    const nextErrors = { ...paramErrors.value }
    delete nextErrors[key]
    paramErrors.value = nextErrors
    setStationStyleParam(key, normalized, immediate)
  }

  function colorParamHex(def: StationParamDef): string {
    const key = String(def.key)
    const val = Object.hasOwn(localStyleParams.value, key) ? localStyleParams.value[key] : undefined
    const raw = String(val ?? def.default ?? '#111111')
    return normalizeColorHex(raw) ?? normalizeColorHex(String(def.default ?? '')) ?? '#111111'
  }

  function toggleColorPalette(key: string) {
    openColorPalettes.value = { ...openColorPalettes.value, [key]: !openColorPalettes.value[key] }
  }
  return { paramStep, setStationNumberParam, setStationColorParam, colorParamHex, toggleColorPalette }
}
