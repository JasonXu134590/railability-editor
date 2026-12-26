import { createApp } from 'vue'
import { configureThemeMode, useThemeMode, type ThemePreference } from '@mizauka/valance-ui-vue'
import '@mizauka/valance-ui-vue/workbench.css'
import '@mizauka/valance-ui-vue/style.css'
import './styles/editor.css'
import App from './App.vue'
import { community } from './core/community'
import { configureEditorPalette } from './core/editorPalette'
import { registerEditorIcons } from './core/icons'
import { initEditorI18n } from './core/i18n'

const themeStorageKey = community ? 'community.theme' : 'railx.theme'
const paletteStorageKey = community ? 'community.palette' : 'railx.palette'

registerEditorIcons()
configureEditorPalette()
configureThemeMode({
  themeStorageKey, paletteStorageKey,
  defaultTheme: 'light', defaultPalette: 'cobalt', syncMetaThemeColor: true,
})
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === themeStorageKey && event.newValue) {
      const next = event.newValue as ThemePreference
      if (next === 'system' || next === 'light' || next === 'dark') {
        const { themePreference, setThemePreference } = useThemeMode()
        if (themePreference.value !== next) setThemePreference(next)
      }
    } else if (event.key === paletteStorageKey && event.newValue) {
      const { paletteId, setPalette } = useThemeMode()
      if (paletteId.value !== event.newValue) setPalette(event.newValue)
    }
  })
}
void initEditorI18n()
createApp(App).mount('#app')
