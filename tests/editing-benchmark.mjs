import { chromium } from '@playwright/test'
import { benchmarkProject } from './sample.ts'

const urls = process.argv.slice(2)
if (!urls.length) throw new Error('Usage: node tests/editing-benchmark.mjs <editor-url> [<editor-url> ...]')
const browser = await chromium.launch()

async function samplePointerFrames(page, move) {
  const frames = page.evaluate(() => new Promise(resolve => {
    const intervals = []
    let previous
    function tick(now) {
      if (previous !== undefined) intervals.push(now - previous)
      previous = now
      if (intervals.length < 90) requestAnimationFrame(tick)
      else resolve(intervals)
    }
    requestAnimationFrame(tick)
  }))
  for (let i = 0; i < 100; i++) {
    await move(i)
    await new Promise(resolve => setTimeout(resolve, 16))
  }
  const intervals = (await frames).toSorted((a, b) => a - b)
  return { p50: +intervals[44].toFixed(2), p95: +intervals[84].toFixed(2), max: +intervals.at(-1).toFixed(2) }
}

async function measureEditor(page, url) {
  await page.addInitScript(() => {
    localStorage.setItem('railx.workspaceMode', 'edit')
    localStorage.setItem('railx.tutorialSeen', '1')
    localStorage.setItem('railx.exp.precisionZoom', '0')
    const clear = CanvasRenderingContext2D.prototype.clearRect
    CanvasRenderingContext2D.prototype.clearRect = function (...rect) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) {
        const data = this.canvas.dataset
        data.clears = String(Number(data.clears ?? 0) + 1)
      }
      clear.apply(this, rect)
    }
  })
  await page.goto(url)
  await page.locator('.stage-bottom-bar').waitFor()
  const project = benchmarkProject(20000)
  project.nodes.push(
    { id: 30001, position: [930, 950], station: true, name: 'Extension start' },
    { id: 30002, position: [1130, 950], station: true, name: 'Extension endpoint' },
  )
  project.paths.push({ id: 30003, name: 'Extension line', nodeIds: [30001, 30002], kind: 'rail', color: '#c71962' })
  await page.getByTestId('open-project').setInputFiles({
    name: 'editing-benchmark.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)),
  })
  await page.waitForFunction(name => document.querySelector('.document-title-input')?.value === name, project.metadata.name)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  const bounds = await page.locator('.map-host').boundingBox()
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await page.mouse.click(x - 195, y - 50)
  await page.mouse.click(x - 148, y + 75)
  await page.getByRole('button', { name: '完成绘线', exact: true }).and(page.locator(':enabled')).waitFor()
  const move = i => page.mouse.move(x + Math.sin(i / 8) * 120, y + Math.cos(i / 12) * 45)
  const drawingFrames = await samplePointerFrames(page, move)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('Extension endpoint')
  await search.getByRole('option').filter({ hasText: 'Extension endpoint' }).press('Enter')
  await search.waitFor({ state: 'hidden' })
  const handle = await page.locator('.editor-overlay-canvas').evaluate(async canvas => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const { width, height } = canvas
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
    let right = -1, top = height, bottom = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== 199 || pixels[i + 1] !== 25 || pixels[i + 2] !== 98 || pixels[i + 3] !== 255) continue
      const index = i / 4
      right = Math.max(right, index % width)
      const row = Math.floor(index / width)
      top = Math.min(top, row)
      bottom = Math.max(bottom, row)
    }
    if (right < 0) throw new Error('Extension handle was not painted')
    const rect = canvas.getBoundingClientRect()
    return { x: rect.left + right * rect.width / width - 7, y: rect.top + (top + bottom) / 2 * rect.height / height }
  })
  await page.mouse.move(handle.x, handle.y)
  await page.mouse.down()
  const extensionFrames = await samplePointerFrames(page, i => page.mouse.move(
    handle.x + 45 + Math.sin(i / 8) * 35, handle.y + 70 + Math.cos(i / 12) * 45,
  ))
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await page.getByRole('button', { name: '拖动视图', exact: true }).click()
  await page.mouse.move(x, y)
  await page.mouse.down()
  const panFrames = await samplePointerFrames(page, move)
  await page.mouse.up()
  await page.goto(url)
  await page.locator('.stage-bottom-bar').waitFor()
  const selectionFixture = {
    schema: 'railx.project', version: 4, metadata: { name: 'Overlay benchmark' },
    nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [300, 0] }],
    paths: [{ id: 3, name: 'Selected line', nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  }
  await page.getByTestId('open-project').setInputFiles({
    name: 'overlay-benchmark.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(selectionFixture)),
  })
  await page.locator('.content-panel').getByRole('button', { name: 'Selected line', exact: true }).click()
  const stage = await page.locator('.map-host').boundingBox()
  const reads = () => page.locator('.editor-overlay-canvas').evaluate(async canvas => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return Number(canvas.dataset.clears ?? 0)
  })
  await page.mouse.move(stage.x + stage.width * .4, stage.y + stage.height * .25)
  const before = await reads()
  const pointerMoves = 32
  for (let i = 0; i < pointerMoves; i++) {
    await page.mouse.move(stage.x + stage.width * (.4 + .2 * (i + 1) / pointerMoves), stage.y + stage.height * .25)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
  }
  const selectionHover = { pointerMoves, overlayClears: (await reads()) - before }
  return { drawingFrames, extensionFrames, panFrames, selectionHover }
}

try {
  for (const url of urls) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' })
    await page.goto(new URL('railability/asset-manifest.json', url).href)
    const results = await page.evaluate(async ({ url, projects }) => {
      const { RailMap } = await import(new URL('railability/map.js', url).href)
      const host = document.createElement('div')
      host.style.cssText = 'position:fixed;inset:0'
      document.body.replaceChildren(host)
      const map = await RailMap.create(host, { editable: true, controls: false })
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      const settle = async () => { await frame(); await frame() }
      const stats = samples => {
        const sorted = samples.toSorted((a, b) => a - b)
        const pct = p => +sorted[Math.floor((sorted.length - 1) * p)].toFixed(2)
        return { p50: pct(.5), p95: pct(.95) }
      }
      const measure = async (count, run) => {
        const samples = []
        for (let i = 0; i < count + 3; i++) {
          await frame()
          const start = performance.now()
          await run(i)
          if (i >= 3) samples.push(performance.now() - start)
        }
        return stats(samples)
      }
      const results = []
      try {
        for (const project of projects) {
          const start = performance.now()
          await map.loadProject(project)
          await settle()
          const loadMs = +(performance.now() - start).toFixed(2)
          map.setCenter([1000, 1000], .65)
          await settle()
          const query = { op: 'snap', station: true, alignment: true, grid: true, touch: false,
            force: false, nodes: true, stations: true, parallel: true, length: true, anchor: [960, 950] }
          const snapMs = await measure(32, i => map.inspect({ ...query, point: [950 + i * 3, 975 + i % 5] }))
          const outlineCountsMs = await measure(12, () => map.inspect({ op: 'outlineCounts', text: '' }))
          const coldSearchStart = performance.now()
          map.inspect({ op: 'searchObjects', text: 'station 25', includeNotes: true })
          const searchColdMs = +(performance.now() - coldSearchStart).toFixed(2)
          const searchMs = await measure(12, i => map.inspect({ op: 'searchObjects', text: 'station ' + (i + 1), includeNotes: true }))
          const outlineFilteredMs = await measure(12, i => map.inspect({ op: 'outlineCounts', text: 'station ' + (i + 1) }))
          const path = project.paths[0].id
          const placeStationMs = await measure(9, i => map.create('nodes', {
            position: [700 + i * 50, -40], station: true, direction: 0, mapLayerId: 0, name: '', secondaryName: '',
          }))
          const insertStationMs = await measure(9, i => map.editWithTool({
            op: 'insertPathVertex', path, after: i * 2, point: [30 + i * 30, 15], direction: 0, station: true,
          }))
          const extendPathMs = await measure(9, i => map.editWithTool({
            op: 'extendPath', id: path, head: false, point: [2250 + i * 10, 85],
            ordinary: false, direction: 0,
          }))
          for (const vertices of [3, 30]) {
            const drawMs = await measure(9, async i => {
              const { nextId } = map.getInfo()
              const points = Array.from({ length: vertices }, (_, j) => ({
                id: nextId + j, position: [910 + j * 4, 965 + (j % 2) * 6 + i], station: false, direction: 0, mapLayerId: 0,
              }))
              const path = { id: nextId + vertices, kind: 'rail', color: '#086781',
                geometry: { kind: 'auto' }, nodeIds: points.map(point => point.id) }
              await map.edit([
                ...points.map(value => ({ op: 'put', collection: 'nodes', value })),
                { op: 'put', collection: 'paths', value: path },
              ])
            })
            results.push({ nodes: project.nodes.length, vertices, loadMs, snapMs, drawMs })
          }
          results.push({ nodes: project.nodes.length, placeStationMs, insertStationMs, extendPathMs,
            outlineCountsMs, outlineFilteredMs, searchColdMs, searchMs })
        }
        const project = projects.at(-1)
        project.nodes.forEach((node, i) => {
          node.position = [i * 5, i % 2 * 25]
          node.station = false
        })
        project.paths = [{ id: project.nodes.length + 1, geometry: { kind: 'polyline' },
          nodeIds: project.nodes.map(node => node.id) }]
        await map.loadProject(project)
        map.setCenter([50000, 12], 1)
        await settle()
        const hitMs = await measure(48, i => map.inspect({ op: 'hit', point: map.project([50000 + i, 13]), touch: false }))
        const insertionMs = await measure(48, i => map.inspect({ op: 'drawingInsertion', point: [50000 + i, 13], layer: 0 }))
        const lengthSnapMs = await measure(48, i => map.inspect({ op: 'snap', point: [50000 + i, 13],
          anchor: [49975, 10], touch: false, force: false, station: false, alignment: false,
          length: true, nodes: false, grid: false }))
        const dragCanvas = document.createElement('canvas')
        dragCanvas.width = 1280
        dragCanvas.height = 800
        const context = dragCanvas.getContext('2d')
        context.translate(640 - 50000, 400 - 12)
        map.setEditorDragTarget({ collection: 'nodes', id: 10001 }, false, true)
        await settle()
        const dragPreviewMs = await measure(48, i => {
          context.clearRect(50000 - 640, 12 - 400, 1280, 800)
          map.drawEditorNodeDrag(context, [50000 + i, 13], true)
        })
        map.setEditorDragTarget()
        return [...results, { nodes: project.nodes.length, hitMs, insertionMs, lengthSnapMs, dragPreviewMs }]
      } finally {
        map.destroy()
      }
    }, { url, projects: [5200, 20000].map(benchmarkProject) })
    const editor = await measureEditor(page, url)
    const { selectionHover, ...editorFrames } = editor
    console.log(JSON.stringify({ url, sdkMilliseconds: results, editorFrameMilliseconds: editorFrames, selectionHover }))
    await page.close()
  }
} finally {
  await browser.close()
}
