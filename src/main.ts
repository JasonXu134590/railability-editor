import { createApp } from 'vue'
import { configureThemeMode } from '@mizauka/valance-ui-vue'
import '@mizauka/valance-ui-vue/workbench.css'
import '@mizauka/valance-ui-vue/style.css'
import './styles/editor.css'
import App from './App.vue'
import { configureEditorPalette } from './core/editorPalette'
import { registerEditorIcons } from './core/icons'
import { initEditorI18n } from './core/i18n'

registerEditorIcons()
configureEditorPalette()
configureThemeMode({
  themeStorageKey: 'railx.theme', paletteStorageKey: 'railx.palette',
  defaultTheme: 'light', defaultPalette: 'cobalt', syncMetaThemeColor: true,
})
void initEditorI18n()
createApp(App).mount('#app')
