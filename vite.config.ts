import { defineConfig, normalizePath } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { release } from 'node:os'
import { railability } from '@railability/editor-sdk/vite'
import { pdfFonts } from './scripts/pdfFonts'
import { licenses } from './scripts/licenses'
import { sdkLatest } from './scripts/sdkLatest'
// DrvFS can miss file notifications on Windows drives mounted in WSL.
const mountedWindowsDrive = /microsoft/i.test(release()) && /^\/mnt\/[a-z]\//i.test(__dirname)

export default defineConfig({
  server: {
    watch: mountedWindowsDrive ? {
      usePolling: true,
      interval: 500,
      ignored: ['**/qa.local/**', '**/test-results/**', '**/playwright-report/**', '**/vendor/*.tgz'],
    } : undefined,
  },
  base: './',
  worker: { format: 'es' },
  plugins: [
    vue(),
    {
      name: 'refresh-editor-sdk',
      apply: 'serve',
      configResolved(config) {
        // The SDK plugin snapshots JS and WASM at startup. Restart on npm lockfile
        // changes so both the asset snapshot and optimized dependencies are refreshed.
        config.configFileDependencies.push(normalizePath(resolve(config.root, 'package-lock.json')))
      },
    },
    licenses(__dirname),
    railability({ directory: 'railability' }),
    sdkLatest(__dirname),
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
          valance: ['@mizauka/valance-ui-vue'],
        },
      },
    },
  },
})
