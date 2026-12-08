import { chromium } from '@playwright/test'
import { benchmarkProject } from './sample.ts'

const [nextUrl, oldUrl] = process.argv.slice(2)
if (!nextUrl || !oldUrl) throw new Error('Usage: node tests/benchmark.ts <next-url> <legacy-url>')

const browser = await chromium.launch()
const fixture = Buffer.from(JSON.stringify(benchmarkProject(5200)))
const percentile = (samples: number[], p: number) => samples.toSorted((a, b) => a - b)[Math.floor((samples.length - 1) * p)]

try {
  for (const [version, url] of [['legacy', oldUrl], ['next', nextUrl]]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' })
    const wasm: Promise<number>[] = []
    page.on('response', response => {
      if (/\.wasm(?:$|\?)/.test(response.url())) wasm.push(response.body().then(body => body.length))
    })
    await page.addInitScript(() => {
      localStorage.setItem('railx.workspaceMode', 'edit')
      localStorage.setItem('railx.tutorialSeen', '1')
    })
    await page.goto(url)
    const newer = version === 'next'
    const surface = page.locator(newer ? '.map-host' : '#interactionCanvas')
    const documentTitle = newer ? '.document-title-input' : '#documentName'
    await surface.waitFor()
    if (newer) await page.locator('.stage-bottom-bar').waitFor()
    else await page.locator('#projectLoading').waitFor({ state: 'hidden' })
    for (const large of [false, true]) {
      if (large) {
        await page.locator(newer ? '[data-testid="open-project"]' : '#fileInput').setInputFiles({
          name: newer ? 'benchmark.railx' : 'benchmark.json', mimeType: 'application/json', buffer: fixture,
        })
        if (newer) await page.waitForFunction(() => document.querySelector<HTMLInputElement>('.document-title-input')?.value === '性能测试图')
        else await page.waitForFunction(selector => {
          const element = document.querySelector(selector)
          return element?.textContent?.includes('性能测试图') || (element as HTMLInputElement | null)?.value === '性能测试图' || document.title.includes('性能测试图')
        }, documentTitle, { timeout: 15_000 })
      }
      if (newer) await page.locator('.mode-controls').getByRole('button', { name: '拖动视图' }).click()
      else await page.locator('#interactionModes').getByRole('button', { name: '拖动', exact: false }).click()
      await page.waitForTimeout(550)
      const bounds = (await surface.boundingBox())!
      const x = bounds.x + bounds.width / 2
      const y = bounds.y + bounds.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      const samples = page.evaluate(() => new Promise<number[]>(resolve => {
        const intervals: number[] = []
        let previous = 0
        function frame(time: number) {
          if (previous) intervals.push(time - previous)
          previous = time
          if (intervals.length >= 90) resolve(intervals)
          else requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }))
      for (let i = 0; i < 105; i++) {
        await page.mouse.move(x + Math.sin(i / 8) * 120, y + Math.cos(i / 12) * 45)
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      await page.mouse.up()
      const intervals = await samples
      console.log(JSON.stringify({
        version, nodes: large ? 5200 : 5, inputBytes: large ? fixture.length : undefined,
        fps: +(1000 * intervals.length / intervals.reduce((a, b) => a + b)).toFixed(1),
        medianMs: +percentile(intervals, 0.5).toFixed(1),
        p95Ms: +percentile(intervals, 0.95).toFixed(1),
        wasmBytes: Array.from(new Set(await Promise.all(wasm))),
      }))
    }
    await page.close()
  }
} finally { await browser.close() }
