import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { railability } from '@railability/editor-sdk/vite'
import { pdfFonts } from './scripts/pdfFonts'
import { licenses } from './scripts/licenses'

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    licenses(__dirname),
    railability({ directory: 'railability' }),
    pdfFonts(__dirname),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vue: ['vue'],
          valance: ['@valance-ui/vue'],
        },
      },
    },
  },
})
