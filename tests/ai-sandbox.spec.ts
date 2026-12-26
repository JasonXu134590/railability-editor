import { test, expect } from '@playwright/test'
import { readdirSync } from 'node:fs'

test('built QuickJS worker isolates globals, interrupts CPU work and caps results', async ({ page }) => {
  const file = readdirSync('dist/assets').find((name) => /^mapScript\.worker-.*\.js$/.test(name))
  expect(file).toBeTruthy()
  await page.goto('/')
  const replies = await page.evaluate(async (url) => {
    async function run(code: string, timeout = 1500) {
      const worker = new Worker(url, { type: 'module' })
      try {
        return await new Promise<any>((resolve, reject) => {
          worker.onmessage = (e) => resolve(e.data)
          worker.onerror = (e) => reject(new Error(e.message))
          worker.postMessage({ code, methods: [], timeout })
        })
      } finally {
        worker.terminate()
      }
    }
    return [
      await run('return [typeof window,typeof fetch,typeof indexedDB,typeof importScripts,typeof postMessage]'),
      await run('for (;;) {}', 75),
      await run('return "x".repeat(40000)'),
      await run('return 42'),
    ]
  }, '/assets/' + file)
  expect(replies[0].result).toEqual(Array(5).fill('undefined'))
  expect(replies[1].error).toMatch(/interrupt/i)
  expect(replies[2].result.truncated).toBe(true)
  expect(replies[3].result).toBe(42)
})
