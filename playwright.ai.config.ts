import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  outputDir: 'test-results/benchmark',
  webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 4179 --strictPort', port: 4179 },
  testMatch: '**/ai-benchmark.ts',
  fullyParallel: true,
  reporter: [['line'], ['./tests/ai-metrics.ts']],
  timeout: process.env.RAIL_AI_BENCH === 'live' ? 360000 : 45000,
  use: { ...base.use, baseURL: 'http://127.0.0.1:4179', trace: 'off' },
})
