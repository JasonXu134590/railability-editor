import { createApp } from 'vue'
import { configureThemeMode } from '@valance-ui/vue'
import '@valance-ui/vue/workbench.css'
import '@valance-ui/vue/style.css'
import './styles/editor.css'
import App from './App.vue'
import { registerEditorIcons } from './core/icons'
import { initEditorI18n } from './core/i18n'

registerEditorIcons()
configureThemeMode({
  themeStorageKey: 'railx.theme', paletteStorageKey: 'railx.palette',
  defaultTheme: 'light', defaultPalette: 'cobalt', syncMetaThemeColor: true,
})
void initEditorI18n()
createApp(App).mount('#app')
