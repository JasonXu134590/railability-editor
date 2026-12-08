// Usage: node tests/shot.mjs [url] [out-dir]  (requires `npm run preview` on the port)
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const url = process.argv[2] ?? 'http://127.0.0.1:4178/'
const out = process.argv[3] ?? 'test-results/shots'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
const logs = []
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`))
page.on('dialog', d => d.dismiss())
await page.goto(url)
await page.waitForTimeout(4000)
await page.screenshot({ path: `${out}/desktop.png` })
console.log(await page.evaluate(() => ({
  canvases: [...document.querySelectorAll('canvas')].map(c => [c.id || c.className, c.width, c.height]),
  text: document.body.innerText.slice(0, 600),
})))
await page.setViewportSize({ width: 390, height: 780 })
await page.waitForTimeout(1000)
await page.screenshot({ path: `${out}/mobile.png` })
console.log(logs.join('\n'))
await browser.close()
