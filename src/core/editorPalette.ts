import { getPaletteById, getVlMessages, type ValanceLocale } from '@mizauka/valance-ui-vue'

const labels = {
  "zh-CN": {
    "name": "轨道蓝（默认）",
    "subtitle": "轨道蓝 #3674D5 × 暖金 #CE9950",
    "amberName": "暖橙青碧"
  },
  "zh-TW": {
    "name": "軌道藍（預設）",
    "subtitle": "軌道藍 #3674D5 × 暖金 #CE9950",
    "amberName": "暖橙青碧"
  },
  "en": {
    "name": "Rail Blue (Default)",
    "subtitle": "Rail Blue #3674D5 × Warm Gold #CE9950",
    "amberName": "Amber & Teal"
  },
  "ja": {
    "name": "レールブルー（既定）",
    "subtitle": "レールブルー #3674D5 × ウォームゴールド #CE9950",
    "amberName": "アンバー × ティール"
  }
}

// Keep the saved cobalt ID and the editor's original light and dark color ramps.
// Valance shares these preset objects between the picker and the theme engine.
export function configureEditorPalette() {
  Object.assign(getPaletteById('cobalt'), {
    "id": "cobalt",
    "name": "轨道蓝（默认）",
    "subtitle": "轨道蓝 #3674D5 × 暖金 #CE9950",
    "group": "standard",
    "primaryHex": "#3674D5",
    "secondaryHex": "#CE9950",
    "swatches": [
      "#3674D5",
      "#CE9950"
    ],
    "hueShift": 178,
    "light": {
      "primary": {
        "base": "#3674D5",
        "hover": "#2E6DCB",
        "text": "#1F5EC1",
        "soft": "#E5ECF8",
        "mid": "#C0D1EC",
        "ink": "#FFFFFF"
      },
      "secondary": {
        "base": "#CE9950",
        "hover": "#CB8E3A",
        "text": "#8C642D",
        "soft": "#F5EFE7",
        "mid": "#E6D9C7",
        "ink": "#161B1D"
      },
      "chartPalette": [
        "#3674D5",
        "#CE9950",
        "#C5D449",
        "#C1D04E",
        "#47C1D7",
        "#CE5053"
      ],
      "surfaces": {
        "elevated": "#FCFDFD",
        "base": "#F9FAFC",
        "editor": "#F9FAFC",
        "surface": "#F3F5F6",
        "titlebar": "#F4F6F7",
        "sidebar": "#F3F5F6",
        "activity": "#EDEFF1",
        "chip": "#EAECEF",
        "hover": "#E1E5E9",
        "dividerHairline": "#E1E4E7",
        "dividerStrong": "#CED3D8",
        "statusbar": "#EDEFF1",
        "textStatusbar": "#3C4753",
        "textPrimary": "#1E2227",
        "textSecondary": "#4C5661",
        "textMuted": "#76818F",
        "textProse": "#262B31"
      }
    },
    "dark": {
      "primary": {
        "base": "#6FA0EE",
        "hover": "#86B0F3",
        "text": "#9DBCEE",
        "soft": "#283750",
        "mid": "#344C72",
        "ink": "#12181B"
      },
      "secondary": {
        "base": "#D9B078",
        "hover": "#E1BD8C",
        "text": "#E0C59F",
        "soft": "#4A3E2E",
        "mid": "#69563C",
        "ink": "#12181B"
      },
      "chartPalette": [
        "#6FA0EE",
        "#D9B078",
        "#D2DE72",
        "#CFDB76",
        "#71CFE0",
        "#D9787A"
      ],
      "surfaces": {
        "base": "#332E26",
        "editor": "#332E26",
        "surface": "#2B2720",
        "activity": "#23201B",
        "titlebar": "#27231E",
        "elevated": "#3F382F",
        "chip": "#423B32",
        "hover": "#4C4439",
        "dividerHairline": "#433C34",
        "dividerStrong": "#5D5548",
        "statusbar": "#23201B",
        "textStatusbar": "#CDC6BC",
        "textPrimary": "#F2F0EE",
        "textSecondary": "#CAC3B9",
        "textMuted": "#A2988B",
        "textProse": "#EBE9E5"
      }
    }
  })
  for (const locale of Object.keys(labels) as ValanceLocale[]) {
    const { name, subtitle, amberName } = labels[locale]
    const { palettes } = getVlMessages(locale).palettePicker
    palettes.cobalt = { name, subtitle }
    palettes.valance.name = amberName
  }
}
