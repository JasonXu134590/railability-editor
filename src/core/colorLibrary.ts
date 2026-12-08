import { shallowRef } from 'vue'

const key = 'railx.colors.v1'
export function normalizeColor(value: unknown) {
  if (typeof value !== 'string') return ''
  const hex = value.trim().toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(hex)) return '#' + [...hex.slice(1)].map(char => char + char).join('')
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : ''
}
function clean(values: unknown, limit: number): string[] {
  return Array.isArray(values) ? [...new Set(values.map(normalizeColor).filter(Boolean))].slice(0, limit) : []
}
function read() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}')
    return { recent: clean(data.recent, 12), saved: clean(data.saved, 48) }
  } catch { return { recent: [], saved: [] } }
}
export const colorLibrary = shallowRef(read())
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) colorLibrary.value = read()
})
export function updateColor(value: unknown, list: 'recent' | 'saved' = 'recent') {
  const hex = normalizeColor(value)
  if (!hex) return
  const current = colorLibrary.value[list]
  if (list === 'recent' && current[0] === hex) return
  const rest = current.filter(item => item !== hex)
  const next = list === 'saved' && current.includes(hex) ? rest : [hex, ...rest].slice(0, list === 'recent' ? 12 : 48)
  colorLibrary.value = { ...colorLibrary.value, [list]: next }
  try { localStorage.setItem(key, JSON.stringify(colorLibrary.value)) } catch { /* Keep session colors available. */ }
}
