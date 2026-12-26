import { BUILD as sdkBuild } from '@railability/editor-sdk'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { inflateSync } from 'node:zlib'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const menu = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true })
const canvas = (page: Page) => page.locator('.map-host')
const title = (page: Page) => page.locator('.document-title')
const titleInput = (page: Page) => page.getByRole('textbox', { name: '地图名称', exact: true })
const undo = (page: Page) => page.locator('.history-controls').getByRole('button', { name: '撤销' })
const redo = (page: Page) => page.locator('.history-controls').getByRole('button', { name: '重做' })

async function chooseContentCategory(page: Page, label: string) {
  await page.locator('.content-panel').getByRole('combobox', { name: '更多类别', exact: true }).click()
  await page.getByRole('option', { name: new RegExp('^' + label) }).click()
}

async function start(page: Page, returning = true) {
  if (returning) await page.addInitScript(() => { try { localStorage.setItem('railx.tutorialSeen', '1') } catch { /* unavailable */ } })
  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await expect(page.locator('.stage-message')).toHaveCount(0)
}
async function position(page: Page, x: number, y: number) {
  const bounds = (await canvas(page).boundingBox())!
  return { x: bounds.x + bounds.width * x, y: bounds.y + bounds.height * y }
}
async function clickMap(page: Page, x: number, y: number) {
  const p = await position(page, x, y)
  await page.mouse.click(p.x, p.y)
}
async function overlayAt(page: Page, x: number, y: number) {
  return page.locator<HTMLCanvasElement>('.editor-overlay-canvas').evaluate((layer, [x, y]) => {
    const rect = layer.getBoundingClientRect()
    const sx = Math.round((x - rect.left) * layer.width / rect.width)
    const sy = Math.round((y - rect.top) * layer.height / rect.height)
    const pixels = layer.getContext('2d')!.getImageData(sx - 4, sy - 4, 9, 9).data
    return pixels.some((value, index) => index % 4 === 3 && value > 128)
  }, [x, y])
}
async function colorAt(layer: Locator, point: { x: number; y: number }, rgb: number[]) {
  return layer.evaluate((element: HTMLCanvasElement, { point, rgb }) => {
    const rect = element.getBoundingClientRect()
    const x = Math.round((point.x - rect.left) * element.width / rect.width)
    const y = Math.round((point.y - rect.top) * element.height / rect.height)
    const pixels = element.getContext('2d')!.getImageData(x - 2, y - 2, 5, 5).data
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] > 128 && rgb.every((channel, n) => Math.abs(pixels[i + n] - channel) <= 2)) return true
    }
    return false
  }, { point, rgb })
}
async function layerHasColor(layer: Locator, rgb: number[]) {
  return layer.evaluate((canvas: HTMLCanvasElement, rgb) => {
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === rgb[0] && data[i + 1] === rgb[1] && data[i + 2] === rgb[2] && data[i + 3] > 210) return true
    }
    return false
  }, rgb)
}
async function chooseMode(page: Page, label: string) {
  const modes = page.getByRole('combobox', { name: '工作模式' })
  await modes.press('Enter', { delay: 45 })
  await expect(modes).toHaveAttribute('aria-expanded', 'true')
  await page.locator('.workspace-mode').getByRole('option', { name: label, exact: true }).click()
}
async function readNativeProject(page: Page, bytes: Buffer) {
  return page.evaluate(async bytes => {
    const module = new URL('railability/map.js', document.baseURI).href
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(module)
    const host = document.createElement('div')
    host.hidden = true
    document.body.append(host)
    try {
      const reader = await RailMap.create(host, { controls: false, attribution: false })
      try {
        await reader.load(new Uint8Array(bytes), { fit: false })
        return reader.exportProject()
      } finally { reader.destroy() }
    } finally { host.remove() }
  }, Array.from(bytes))
}

async function savedProject(page: Page) {
  const pending = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  return readNativeProject(page, await readFile((await (await pending).path())!))
}

async function openCanvasFixture(page: Page, name: string, contents: Record<string, unknown>) {
  await page.getByTestId('open-project').setInputFiles({
    name: 'canvas-fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name }, ...contents,
    })),
  })
  await expect(titleInput(page)).toHaveValue(name)
}
async function completedDrawing(page: Page) {
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  await clickMap(page, .22, .67)
  await clickMap(page, .37, .75)
  await clickMap(page, .68, .69)
  await button(page, '完成绘线').click()
  await expect(undo(page)).toBeEnabled()
  await expect(title(page).getByTitle('未保存', { exact: true })).toBeVisible()
}

test.describe('bug regression', () => {
  test('asks before discarding a drawing draft on a clean map', async ({ page }) => {
    await start(page)
    await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
    await clickMap(page, .22, .67)
    await clickMap(page, .37, .75)
    await expect(title(page).getByTitle('未保存', { exact: true })).toHaveCount(0)
    await expect(button(page, '完成绘线')).toBeEnabled()
    expect(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(false)
    await button(page, '文件').click()
    await menu(page, '新建地图').click()
    const confirmation = page.getByRole('dialog', { name: '地图有未保存的修改，继续？' })
    await confirmation.getByRole('button', { name: '取消', exact: true }).click()
    await expect(button(page, '完成绘线')).toBeEnabled()
  })

  test('keeps an invalid style draft when opening another map is cancelled', async ({ page }) => {
    await start(page)
    await button(page, '样式').click()
    const styles = page.locator('.style-panel')
    await styles.getByRole('button', { name: '新建样式' }).click()
    const width = styles.getByRole('textbox', { name: '线宽' })
    await width.fill('invalid')
    await page.getByTestId('open-project').setInputFiles({ name: 'Other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '待打开的项目' },
    })) })
    const confirmation = page.getByRole('dialog', { name: '地图有未保存的修改，继续？' })
    await confirmation.getByRole('button', { name: '取消', exact: true }).click()
    await expect(width).toHaveValue('invalid')
    await expect(undo(page)).toBeDisabled()
  })

  test('asks before replacing the project with unsaved mileage', async ({ page }) => {
    await start(page)
    await button(page, '工具箱').click()
    await button(page, '里程与票价').click()
    const tool = page.locator('.toolbox-panel')
    await tool.getByRole('button', { name: '编辑里程', exact: true }).click()
    const distance = tool.getByRole('textbox', { name: /^秋洲 → 静林/ })
    await expect(distance).toHaveValue('')
    await tool.getByRole('button', { name: '填充空白区间', exact: true }).click()
    await expect(distance).toHaveValue('1.000')
    await tool.getByRole('button', { name: '读取线路', exact: true }).click()
    await page.getByRole('dialog', { name: '放弃未保存的里程修改？' }).getByRole('button', { name: '取消', exact: true }).click()
    await expect(distance).toHaveValue('1.000')
    await button(page, '文件').click()
    await menu(page, '新建地图').click()
    const confirmation = page.getByRole('dialog', { name: '地图有未保存的修改，继续？' })
    await confirmation.getByRole('button', { name: '取消', exact: true }).click()
    await expect(distance).toHaveValue('1.000')
  })

  test('splits at the first intermediate station when a control point precedes it', async ({ page }) => {
    await start(page)
    await openCanvasFixture(page, '有控制点的线路', {
      nodes: [
        { id: 1, station: true, name: '西端', position: [-240, 0] },
        { id: 2, position: [-120, 40] },
        { id: 3, station: true, name: '中间站', position: [0, 0] },
        { id: 4, station: true, name: '东端', position: [240, 0] },
      ],
      paths: [{ id: 5, name: '示例线路', nodeIds: [1, 2, 3, 4], geometry: { kind: 'polyline' } }],
    })
    await page.locator('.object-results').getByRole('button', { name: '示例线路', exact: true }).click()
    await page.keyboard.press('Control+Shift+p')
    const commands = page.locator('.vl-cmd-box')
    await commands.locator('input').fill('拆分线路')
    await commands.getByRole('button', { name: '拆分线路', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '拆分线路' })
    const position = dialog.getByRole('combobox', { name: '拆分位置' })
    await expect(position).toContainText('中间站')
    await position.click()
    await expect(page.getByRole('option')).toHaveCount(1)
    await page.getByRole('option', { name: /中间站/ }).click()
    await dialog.getByRole('button', { name: '应用', exact: true }).click()
    await expect(dialog).toBeHidden()
    expect((await savedProject(page)).paths?.map(path => path.nodeIds)).toEqual([[1, 2, 3], [3, 4]])
  })

  test('long line numbering and splitting page the inputs and find later stations', async ({ page }) => {
    await start(page)
    const nodes = Array.from({ length: 230 }, (_, index) => ({
      id: index + 1, name: `测站 ${index + 1}`, station: index !== 200, position: [index * 24, 0],
    }))
    await openCanvasFixture(page, '长线路编号', {
      nodes, paths: [{ id: 300, name: '长线路', nodeIds: nodes.map(node => node.id), geometry: { kind: 'polyline' } }],
    })
    await page.locator('.object-results').getByRole('button', { name: '长线路', exact: true }).click()
    const commands = page.locator('.vl-cmd-box')
    async function openCommand(name: string) {
      await page.keyboard.press('Control+Shift+p')
      await commands.locator('input').fill(name)
      await commands.getByRole('button', { name, exact: true }).click()
      return page.getByRole('dialog', { name })
    }
    const numbering = await openCommand('整线编号')
    await numbering.getByRole('textbox', { name: '线路简称' }).fill('GF')
    await expect(numbering.locator('.numbering-list-body input')).toHaveCount(30)
    await numbering.getByRole('textbox', { name: '测站 1', exact: true }).fill('A01')
    const search = numbering.getByRole('textbox', { name: '搜索名称或 ID' })
    await search.fill('测站 205')
    const later = numbering.getByRole('textbox', { name: '测站 205', exact: true })
    await later.fill('A01')
    await expect(numbering.getByText('存在重复编号：A01')).toBeVisible()
    await later.fill('A02')
    await expect(numbering.getByText(/存在重复编号/)).toHaveCount(0)
    await numbering.getByRole('button', { name: '应用', exact: true }).click()
    await expect(numbering).toBeHidden()
    expect((await savedProject(page)).paths?.[0]?.numbering).toMatchObject({ prefix: 'GF', numbers: { '1': 'A01', '205': 'A02' } })
    const rename = await openCommand('整线编号')
    await rename.getByRole('textbox', { name: '线路简称' }).fill('APM')
    await rename.getByRole('button', { name: '应用', exact: true }).click()
    await expect(rename).toBeHidden()
    expect((await savedProject(page)).paths?.[0]?.numbering).toMatchObject({ prefix: 'APM', numbers: { '1': 'A01', '205': 'A02' } })

    const split = await openCommand('拆分线路')
    const position = split.getByRole('combobox', { name: '拆分位置' })
    await position.click()
    await expect(page.getByRole('option')).toHaveCount(50)
    const splitSearch = split.getByRole('textbox', { name: '搜索名称或 ID' })
    await splitSearch.click()
    await splitSearch.fill('测站 205')
    await expect(position).toHaveAttribute('aria-expanded', 'false')
    await position.click()
    await page.getByRole('option', { name: /^测站 205/ }).click()
    await split.getByRole('button', { name: '应用', exact: true }).click()
    await expect(split).toBeHidden()
    const paths = (await savedProject(page)).paths!
    expect(paths[0].nodeIds.at(-1)).toBe(205)
    expect(paths[1].nodeIds[0]).toBe(205)
  })

  test('refreshes the minimap with the geometry of the newly opened map', async ({ page }) => {
    await start(page)
    const line = (end: [number, number]) => ({
      nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: end }],
      paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
    })
    await openCanvasFixture(page, '横向地图', line([600, 10]))
    await page.locator('.stage-bottom-bar').getByRole('button', { name: '小地图' }).click()
    const overview = page.locator('.minimap-image canvas')
    const dimensions = () => overview.evaluate((element: HTMLCanvasElement) => element.width / element.height)
    await expect.poll(dimensions).toBeGreaterThan(2)
    await openCanvasFixture(page, '纵向地图', line([10, 600]))
    await expect.poll(dimensions).toBeLessThan(.5)
  })

  test('clears the old minimap immediately when creating a new project during a drag', async ({ page }) => {
    await start(page)
    await openCanvasFixture(page, '正在拖动小地图', {
      nodes: [{ id: 1, position: [100, 100] }, { id: 2, position: [1200, 900] }],
      paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
    })
    const pans = await page.evaluateHandle(async () => {
      const base = new URL('railability/', document.baseURI)
      const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
      const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
      const original = SdkEngine.prototype.center_gesture
      const calls = { count: 0 }
      SdkEngine.prototype.center_gesture = function (...args: [number, number]) {
        calls.count++
        return original.apply(this, args)
      }
      return calls
    })
    await page.locator('.stage-bottom-bar').getByRole('button', { name: '小地图' }).click()
    const preview = page.locator('.minimap-image canvas')
    await expect(preview).toBeVisible()
    const box = (await preview.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect.poll(async () => (await pans.jsonValue()).count).toBeGreaterThan(0)
    await button(page, '文件').evaluate((element: HTMLButtonElement) => element.click())
    const stalePreview = await menu(page, '新建地图').evaluate(async (element: HTMLButtonElement) => {
      const name = document.querySelector<HTMLInputElement>('.document-title input')!
      const canvas = document.querySelector('.minimap-image canvas')!
      const deadline = performance.now() + 5000
      element.click()
      while (name.value !== '未命名线路图') {
        if (performance.now() > deadline) throw new Error('New map did not load')
        await new Promise(resolve => requestAnimationFrame(resolve))
      }
      return canvas.getClientRects().length > 0
    })
    expect(stalePreview).toBe(false)
    const count = (await pans.jsonValue()).count
    await page.mouse.move(box.x + box.width / 3, box.y + box.height / 3)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.mouse.up()
    expect((await pans.jsonValue()).count).toBe(count)
  })

  test('Enter after a fast search change selects the first matching result', async ({ page }) => {
    const { benchmarkProject } = await import('./sample')
    const fixture = benchmarkProject(5200)
    for (const [index, name] of ['Before A', 'Before B', 'After A', 'After B'].entries()) {
      fixture.nodes[index] = { ...fixture.nodes[index], name, station: true }
    }
    await start(page)
    await openCanvasFixture(page, '快捷搜索', { ...fixture, metadata: { name: '快捷搜索' } })
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: '搜索全图' })
    const input = search.getByRole('combobox')
    await input.fill('Before')
    await expect(search.getByRole('option')).toHaveCount(2)
    await input.press('ArrowDown')
    await input.press('ArrowDown')
    await expect(search.getByRole('option', { name: /Before B/ })).toHaveAttribute('aria-selected', 'true')
    await input.evaluate((element: HTMLInputElement) => {
      element.value = 'After'
      element.dispatchEvent(new Event('input', { bubbles: true }))
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    await expect(search).toBeHidden()
    await expect(page.locator('.status-items').first()).toContainText('After A')
  })

  test('unrelated system clipboard content never pastes previous map objects', async ({ page }) => {
    await start(page)
    await page.locator('.object-results .outline-name').first().click()
    await page.keyboard.press('Control+c')
    await expect(page.getByText('已复制对象', { exact: true })).toBeVisible()
    const paste = (type: string, value = '') => page.evaluate(({ type, value }) => {
      const data = new DataTransfer()
      if (type) data.setData(type, value)
      return document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, { type, value })
    expect(await paste('text/plain', '普通文本')).toBe(true)
    expect(await paste('text/html', '<b>普通文本</b>')).toBe(true)
    await expect(undo(page)).toBeDisabled()
    expect(await paste('')).toBe(false)
    await expect(undo(page)).toBeEnabled()
  })

  test('keeps an inline draft when the engine rejects its edit', async ({ page }) => {
    await start(page)
    await page.evaluate(async () => {
      const base = new URL('railability/', document.baseURI)
      const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
      const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
      const edit = SdkEngine.prototype.edit_local
      SdkEngine.prototype.edit_local = function (source: string) {
        if (source.includes('Undelivered draft')) throw new Error('Rejected draft')
        return edit.call(this, source)
      }
    })
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: '搜索全图' })
    await search.getByRole('combobox').fill('月峰')
    await search.getByRole('option', { name: /月峰/ }).click()
    await canvas(page).locator('.surface').press('Enter')
    const form = page.locator('.inline-editor')
    const draft = form.getByRole('textbox', { name: '主站名' })
    await draft.fill('Undelivered draft')
    await form.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByText('Rejected draft', { exact: true })).toBeVisible()
    await expect(draft).toHaveValue('Undelivered draft')
    await expect(undo(page)).toBeDisabled()
    expect(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(false)
  })

  test('undoes a dropped SVG placement and its new icon together', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#123456"/></svg>'
      const data = new DataTransfer()
      data.items.add(new File([svg], 'atomic-badge.svg', { type: 'image/svg+xml' }))
      window.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
    })
    await expect(undo(page)).toBeEnabled()
    const placed = await savedProject(page)
    const icon = placed.icons?.find(item => item.name === 'atomic-badge')
    expect(icon).toBeDefined()
    expect(placed.annotations?.some(item => item.iconId === icon?.id)).toBe(true)
    await undo(page).click()
    await expect(undo(page)).toBeDisabled()
    const undone = await savedProject(page)
    expect(undone.icons?.some(item => item.name === 'atomic-badge') ?? false).toBe(false)
    expect(undone.annotations?.some(item => item.iconId === icon?.id) ?? false).toBe(false)
  })

  async function openStylePreview(page: Page) {
    await button(page, '样式').click()
    await page.locator('.style-panel').getByRole('button', { name: '导入样式包' }).first().click()
    const dialog = page.getByRole('dialog', { name: '导入样式包' })
    const input = page.getByTestId('open-style-package')
    await input.setInputFiles({ name: 'city.rails', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.styles', version: 2, meta: { packageName: 'test.city', version: '1.0' }, name: '城市样式包',
      pathStyles: [{ name: '城市线路', layers: [{ width: 10, color: '#2563eb', cap: 'round' }] }],
      stationStyles: [],
    })) })
    await expect(dialog.getByText('城市样式包', { exact: true })).toBeVisible()
    return { dialog, input, apply: dialog.getByRole('button', { name: '导入所选样式' }) }
  }

  test('an oversized style package clears the previous import preview', async ({ page }) => {
    await start(page)
    const { dialog, input, apply } = await openStylePreview(page)
    await expect(dialog.getByTestId('local-style-package-warning')).toBeVisible()
    await expect(apply).toBeEnabled()
    await input.setInputFiles({ name: 'oversized.rails', mimeType: 'application/json', buffer: Buffer.alloc(16 * 1024 * 1024 + 1) })
    await expect(dialog.getByRole('alert')).toContainText('样式包不能超过 16 MiB')
    await expect(dialog.getByText('城市样式包', { exact: true })).toHaveCount(0)
    await expect(apply).toBeDisabled()
  })

  test('a style preview cannot be applied after an intervening document edit', async ({ page }) => {
    await start(page)
    const name = titleInput(page)
    await name.fill('有历史记录的地图')
    await name.press('Enter')
    await expect(undo(page)).toBeEnabled()
    const { dialog, apply } = await openStylePreview(page)
    await undo(page).evaluate((element: HTMLButtonElement) => element.click())
    await expect(undo(page)).toBeDisabled()
    await apply.click()
    await expect(dialog.getByRole('alert')).toContainText('项目已变化，请重新选择样式包')
    await expect(undo(page)).toBeDisabled()
  })

  test('a basemap replacement cannot cross a project load', async ({ page }) => {
    await start(page)
    const pixels = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a70sAAAAASUVORK5CYII=', 'base64')
    const choose = async (trigger: Locator) => {
      const pending = page.waitForEvent('filechooser')
      await trigger.click()
      return pending
    }
    await page.locator('.title-actions').getByRole('button', { name: '编辑', exact: true }).click()
    await menu(page, '底图管理').click()
    const dialog = page.getByRole('dialog', { name: '底图管理' })
    await (await choose(dialog.getByRole('button', { name: '添加底图' }))).setFiles({ name: 'Original.png', mimeType: 'image/png', buffer: pixels })
    await dialog.getByRole('button', { name: '解锁' }).click()
    // A document save from the dialog is blocked by the normal keyboard shortcut.
    await page.keyboard.press('Escape')
    const project = await savedProject(page)
    await page.locator('.title-actions').getByRole('button', { name: '编辑', exact: true }).click()
    await menu(page, '底图管理').click()
    const replacement = await choose(dialog.getByRole('button', { name: '替换' }))
    await openCanvasFixture(page, '另一个项目', { ...project, metadata: { ...project.metadata, name: '另一个项目' } })
    await replacement.setFiles({ name: 'Stale.png', mimeType: 'image/png', buffer: pixels })
    await expect(page.getByText('项目已变化，请重新选择图片', { exact: true })).toBeVisible()
    await expect(undo(page)).toBeDisabled()
  })

  test('a delayed image import stays on the layer where it was dropped', async ({ page }) => {
    await start(page)
    await openCanvasFixture(page, '导入图片的图层', { mapLayers: [{ id: 7, name: '导入图层' }, { id: 8, name: '另一图层' }] })
    await button(page, '图层与方案').click()
    const layers = page.locator('.layers-panel')
    await layers.getByRole('button', { name: /^导入图层/ }).click()
    await expect(page.locator('.status-items').first()).toContainText('绘制图层 · 导入图层')
    const read = await page.evaluateHandle(() => {
      const original = FileReader.prototype.readAsDataURL
      const state = { resume: undefined as (() => void) | undefined }
      FileReader.prototype.readAsDataURL = function (file) {
        if (file instanceof File && file.name === 'Delayed.png') {
          state.resume = () => original.call(this, file)
          return
        }
        return original.call(this, file)
      }
      const png = atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a70sAAAAASUVORK5CYII=')
      const data = new DataTransfer()
      data.items.add(new File([Uint8Array.from(png, byte => byte.charCodeAt(0))], 'Delayed.png', { type: 'image/png' }))
      window.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
      return state
    })
    await expect.poll(() => read.evaluate(state => !!state.resume)).toBe(true)
    await layers.getByRole('button', { name: /^另一图层/ }).click()
    await expect(page.locator('.status-items').first()).toContainText('绘制图层 · 另一图层')
    await read.evaluate(state => state.resume?.())
    await expect(undo(page)).toBeEnabled()
    expect((await savedProject(page)).annotations?.find(annotation => annotation.name === 'Delayed.png')).toMatchObject({ mapLayerId: 7 })
  })

  test('outline range selection follows its anchor across undo', async ({ page }) => {
    await start(page)
    await openCanvasFixture(page, '选择锚点', {
      nodes: Array.from({ length: 8 }, (_, index) => ({
        id: index + 1, position: [index % 2 ? 240 : -240, Math.floor(index / 2) * 100],
      })),
      paths: ['A', 'B', 'C', 'D'].map((name, index) => ({ id: 9 + index, name, nodeIds: [2 * index + 1, 2 * index + 2], geometry: { kind: 'polyline' } })),
    })
    const row = (name: string) => page.locator('.object-results').getByRole('button', { name, exact: true })
    await row('A').click()
    await page.keyboard.press('Delete')
    await expect(row('A')).toHaveCount(0)
    await row('C').click()
    await undo(page).click()
    await expect(row('A')).toBeVisible()
    await row('D').click({ modifiers: ['Shift'] })
    await expect(row('C')).toHaveAttribute('aria-pressed', 'true')
    await expect(row('D')).toHaveAttribute('aria-pressed', 'true')
    await expect(row('B')).toHaveAttribute('aria-pressed', 'false')
  })

  test('the PNG recommendation uses the selection bounds', async ({ page }) => {
    await start(page)
    await openCanvasFixture(page, '跨度很大的地图', {
      nodes: [
        { id: 1, station: true, name: '独立小站', position: [0, 0] },
        { id: 2, position: [-6000, 0] }, { id: 3, position: [6000, 0] },
      ],
      paths: [{ id: 4, nodeIds: [2, 3], geometry: { kind: 'polyline' } }],
    })
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: '搜索全图' })
    await search.getByRole('combobox').fill('独立小站')
    await search.getByRole('option', { name: /独立小站/ }).click()
    await button(page, '选区').click()
    await menu(page, '导出所选对象').click()
    const dialog = page.getByRole('dialog', { name: '导出所选对象' })
    await expect(dialog.getByRole('textbox', { name: 'PNG 倍率' })).toHaveValue('4')
  })

  test('an image export cannot fall back to the entire map after its region is cleared', async ({ page }) => {
    await start(page)
    await button(page, '框选').click()
    const first = await position(page, .15, .62)
    const last = await position(page, .75, .83)
    await page.mouse.move(first.x, first.y)
    await page.mouse.down()
    await page.mouse.move(last.x, last.y, { steps: 10 })
    await page.mouse.up()
    await button(page, '选区').click()
    await menu(page, '导出框选区域').click()
    const dialog = page.getByRole('dialog', { name: '导出框选区域' })
    const exportImage = dialog.getByRole('button', { name: '导出', exact: true })
    await expect(exportImage).toBeEnabled()
    await page.locator('.object-results .outline-name').first().evaluate((element: HTMLButtonElement) => element.click())
    await expect(exportImage).toBeDisabled()
  })

  test('refreshes the route form once after a stale query and preserves its status', async ({ page }) => {
    await start(page)
    const job = await page.evaluateHandle(() => {
      const post = Worker.prototype.postMessage
      const state = { forms: 0, sentContext: [] as boolean[], resume: undefined as (() => void) | undefined }
      Worker.prototype.postMessage = function (request, ...rest: []) {
        if (request.tool === 'routes' && request.payload.action === 'route') {
          state.sentContext.push(!!request.networkContext)
          const inputs = request.payload.inputs
          if (inputs['route-start'] && inputs['route-end']) {
            state.resume = () => post.call(this, request, ...rest)
            return
          }
          state.forms++
        }
        return post.call(this, request, ...rest)
      }
      return state
    })
    await button(page, '工具箱').click()
    await button(page, '路线查询').click()
    const panel = page.locator('.toolbox-panel')
    const origin = panel.getByRole('textbox', { name: '起点（站名或编号）' })
    const runRoute = panel.getByRole('button', { name: '查询路线', exact: true })
    await origin.fill('秋洲')
    await panel.getByRole('textbox', { name: '终点（站名或编号）' }).fill('河岸')
    await runRoute.click()
    await expect.poll(() => job.evaluate(state => !!state.resume)).toBe(true)
    await titleInput(page).fill('路线查询期间修改')
    await titleInput(page).press('Enter')
    await expect(undo(page)).toBeEnabled()
    await job.evaluate(state => state.resume?.())
    await expect.poll(() => job.evaluate(state => state.forms)).toBe(2)
    expect(await job.evaluate(state => state.sentContext)).toEqual([true, false, true])
    await expect(runRoute).toBeEnabled()
    await expect(panel.getByText('地图已变化，请重新运行', { exact: true })).toBeVisible()
    await expect(origin).toHaveValue('秋洲')
    await panel.getByRole('button', { name: '关闭' }).click()
    await button(page, '工具箱').click()
    await expect(runRoute).toBeEnabled()
    expect(await job.evaluate(state => state.forms)).toBe(2)
  })

  test('the document language changes with the translated interface', async ({ page }) => {
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route('**/locales/en.json', async route => { await pending; await route.continue() })
    await start(page)
    await button(page, '关于 Railability').click()
    const about = page.getByRole('dialog', { name: '关于', exact: true })
    await about.getByRole('combobox', { name: '语言' }).click()
    const requested = page.waitForRequest('**/locales/en.json')
    await page.getByRole('option', { name: 'English' }).click()
    try {
      await requested
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
      await expect(about.getByRole('combobox', { name: '语言' })).toBeVisible()
    } finally { release() }
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('combobox', { name: 'Language' })).toBeVisible()
  })

  test('Traditional Chinese follows browser settings and persists a manual preference', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'zh-Hant-HK' })
    try {
      const page = await context.newPage()
      await start(page)
      const html = page.locator('html')
      await expect(html).toHaveAttribute('lang', 'zh-TW')
      const title = page.getByRole('textbox', { name: '地圖名稱', exact: true })
      const mapName = await title.inputValue()
      await button(page, '關於 Railability').click()
      const about = page.getByRole('dialog', { name: '關於', exact: true })
      await about.getByRole('combobox', { name: '語言' }).click()
      await page.getByRole('option', { name: '简体中文', exact: true }).click()
      await expect(html).toHaveAttribute('lang', 'zh-CN')
      await page.getByRole('dialog', { name: '关于', exact: true }).getByRole('combobox', { name: '语言' }).click()
      await page.getByRole('option', { name: '繁體中文', exact: true }).click()
      await expect(html).toHaveAttribute('lang', 'zh-TW')
      await expect(about.getByText('已將介面語言切換為繁體中文。')).toBeVisible()
      await about.getByText('更新紀錄', { exact: true }).click()
      await expect(about.getByRole('button', { name: '1.1.0 · 2026-12-13' })).toBeVisible()
      await expect(about.getByRole('button', { name: /2026-12-12/ })).toHaveCount(0)
      await expect(about.getByRole('button', { name: '1.0.2 · 2026-12-11' })).toBeVisible()
      await about.getByRole('button', { name: '1.0.1 · 2026-12-10' }).click()
      await expect(about.getByText(/Core SDK 更新至 0\.6\.0/)).toBeVisible()
      await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { get: () => ['en'] }))
      await page.reload()
      await expect(html).toHaveAttribute('lang', 'zh-TW')
      await expect(title).toHaveValue(mapName)
      expect(await page.evaluate(() => localStorage.getItem('railx.language'))).toBe('zh-TW')
      await button(page, '工具箱').click()
      await button(page, '路線查詢').click()
      await expect(page.locator('.toolbox-panel').getByRole('textbox', { name: '起點（站名或編號）' })).toBeVisible()
    } finally {
      await context.close()
    }
  })
})

test('default map renders with the Rail Blue palette', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await start(page)
  await expect(titleInput(page)).toHaveValue('未命名线路图')
  await expect(page.locator('.vl-titlebar.top-bar')).toHaveCSS('border-bottom-color', 'rgb(225, 228, 231)')
  await expect.poll(() => canvas(page).evaluate(host => {
    const root = host.querySelector('.railability-map')?.shadowRoot
    return [...(root?.querySelectorAll('canvas') ?? [])].some(canvas => {
      if (canvas.width <= 1 || canvas.height <= 1) return false
      const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
      if (!pixels) return false
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] > 128 && pixels[i] - pixels[i + 1] > 80 && pixels[i] - pixels[i + 2] > 80) return true
      }
      return false
    })
  })).toBeTruthy()
  const root = page.locator('html')
  await expect(root).toHaveAttribute('data-palette', 'cobalt')
  expect(await root.evaluate(el => {
    const style = getComputedStyle(el)
    return ['--accent-primary', '--accent-primary-ink', '--accent-secondary', '--bg-base', '--bg-editor']
      .map(token => style.getPropertyValue(token).trim().toUpperCase())
  })).toEqual(['#3674D5', '#FFFFFF', '#CE9950', '#F9FAFC', '#F9FAFC'])
  expect(errors).toEqual([])
})

test('developer FPS samples idle frames and displays actual render settings', async ({ page }) => {
  await start(page)
  const fps = page.getByTestId('frame-rate')
  await expect(fps).toHaveCount(0)
  await button(page, '关于 Railability').press('Enter', { delay: 45 })
  const about = page.getByRole('dialog', { name: '关于', exact: true })
  await about.getByRole('switch', { name: '开发者模式' }).press('Space')
  await about.getByText('画布与性能', { exact: true }).click()
  await about.getByRole('switch', { name: '详细性能统计' }).press('Space')
  const choose = async (name: string, value: string) => {
    const field = about.getByRole('combobox', { name, exact: true })
    await field.press('Enter', { delay: 45 })
    await page.getByRole('option', { name: value, exact: true }).click()
    await expect(field).toHaveAttribute('aria-expanded', 'false')
    await expect(field).toContainText(value)
  }
  await choose('性能模式', '流畅')
  await choose('画布渲染倍率', '0.5×')
  await page.keyboard.press('Escape')
  await expect(about).toHaveCount(0)
  const meter = page.getByRole('group', { name: '画布性能统计' })
  await expect(fps).toHaveText(/^[1-9]\d*$/)
  await expect(meter.getByText('流畅', { exact: true })).toBeVisible()
  await expect(meter.getByText('倍率 0.50×', { exact: true })).toBeVisible()
  await expect(meter.getByText(/^场景 \d+\.\d ms$/)).toBeVisible()
  await expect(meter.getByText(/^下次预绘 \d+ px$/)).toBeVisible()
  const paints = await canvas(page).evaluate(host => new Promise<number>(resolve => {
    const scene = host.querySelector('.railability-map')!.shadowRoot!.getElementById('mapCanvas')!
    let count = 0
    const observer = new MutationObserver(changes => { count += changes.length })
    observer.observe(scene, { attributeFilter: ['width', 'height'] })
    setTimeout(() => { observer.disconnect(); resolve(count) }, 1100)
  }))
  expect(paints).toBe(0)
  await expect(undo(page)).toBeDisabled()
  await expect(title(page)).not.toContainText('*')
  await page.reload()
  await expect(meter.getByText('倍率 0.50×', { exact: true })).toBeVisible()
  await expect(meter.getByText('流畅', { exact: true })).toBeVisible()
  await chooseMode(page, '浏览模式')
  await expect(fps).toHaveText(/^[1-9]\d*$/)
  await button(page, '关于 Railability').press('Enter', { delay: 45 })
  await about.getByRole('switch', { name: '开发者模式' }).press('Space')
  await page.keyboard.press('Escape')
  await expect(fps).toHaveCount(0)
})

test('legacy wheel preferences affect the camera and the zoom slider can reach 0.2%', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.developerMode', 'true')
    localStorage.setItem('railx.exp.wheelInvert', 'true')
    localStorage.setItem('railx.exp.wheelSensitivity', '0.6')
  })
  await start(page)
  await expect(page.getByTestId('frame-rate')).toHaveText(/^[1-9]\d*$/)
  const zoom = page.locator('.zoom-readout')
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(zoom).toHaveText('100%')
  const center = await position(page, .5, .45)
  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -120)
  await expect.poll(async () => Number.parseFloat(await zoom.innerText())).toBeLessThan(100)
  const slider = page.getByRole('slider', { name: '缩放', exact: true })
  await slider.evaluate((element: HTMLInputElement) => {
    element.value = element.min
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(zoom).toHaveText('0.2%')
  await expect(slider).toHaveAttribute('aria-valuetext', '0.2%')
  await expect(undo(page)).toBeDisabled()
  await page.setViewportSize({ width: 320, height: 680 })
  await expect(page.getByRole('group', { name: '画布性能统计' })).toBeInViewport({ ratio: 1 })
})

test('experimental preferences reuse legacy values and apply live to the camera', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('railx.exp.maxZoom')) {
      localStorage.setItem('railx.exp.maxZoom', '8')
      localStorage.setItem('railx.exp.minZoom', '0.0005')
      localStorage.setItem('railx.exp.sceneBleed', '128')
      localStorage.setItem('railx.exp.debugMetrics', 'true')
    }
  })
  await start(page)
  const zoom = page.locator('.zoom-readout')
  const zoomSlider = page.getByRole('slider', { name: '缩放', exact: true })
  const zoomTo = (end: 'min' | 'max') => zoomSlider.evaluate((input: HTMLInputElement, side) => {
    input.value = input[side]
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, end)
  await zoomTo('min')
  await expect(zoom).toHaveText('0.05%')
  await zoomTo('max')
  await expect(zoom).toHaveText('800%')
  await button(page, '缩放比例').click()

  const about = page.getByRole('dialog', { name: '关于', exact: true })
  const experiments = about.getByRole('button', { name: '实验性功能', exact: true })
  await button(page, '关于 Railability').click()
  await expect(experiments).toHaveCount(0)
  await about.getByRole('switch', { name: '开发者模式' }).press('Space')
  await experiments.click()
  const cache = about.getByRole('group', { name: '缓存与帧率', exact: true })
  await expect(cache.locator('.vl-card')).toHaveCount(0)
  await expect(experiments.locator('..')).toHaveClass(/bordered/)
  const inset = await cache.evaluate(group => {
    const card = group.closest('.vl-accordion')!.getBoundingClientRect()
    const box = group.getBoundingClientRect()
    return Math.min(box.left - card.left, card.right - box.right)
  })
  expect(inset).toBeGreaterThanOrEqual(8)
  const maximum = cache.getByRole('combobox', { name: '最大缩放倍率' })
  await expect(maximum).toContainText('800%')
  await maximum.click()
  await page.getByRole('option', { name: '1600%', exact: true }).click()
  const drag = about.getByRole('spinbutton', { name: '视角拖拽灵敏度数值' })
  await drag.fill('2')
  await drag.press('Tab')
  await expect(about.getByRole('slider', { name: '视角拖拽灵敏度', exact: true })).toHaveValue('2')
  await about.getByRole('switch', { name: '放宽俯仰角与站高上限' }).press('Space')
  await page.keyboard.press('Escape')
  await expect(about).toHaveCount(0)
  await expect(page.getByRole('group', { name: '画布性能统计' })).toContainText('下次预绘 128 px')
  await zoomTo('max')
  await expect(zoom).toHaveText('1600%')
  await button(page, '缩放比例').click()
  await button(page, '视角').click()
  const cursor = await position(page, .35, .35)
  await page.mouse.move(cursor.x, cursor.y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(cursor.x + 100, cursor.y)
  await expect(page.locator('output[data-angle="rotation"]')).toHaveText('70°')
  await page.mouse.up({ button: 'right' })
  await button(page, '2.5D 视图').click()
  const pitch = page.getByRole('slider', { name: '俯仰角' })
  const elevation = page.getByRole('slider', { name: '站点高度' })
  await pitch.fill('74')
  await elevation.fill('110')
  await expect(pitch).toHaveValue('74')
  await expect(elevation).toHaveValue('110')
  await expect(undo(page)).toBeDisabled()

  await page.reload()
  await expect(page.locator('.stage-message')).toHaveCount(0)
  await zoomTo('max')
  await expect(zoom).toHaveText('1600%')
  await button(page, '关于 Railability').click()
  await experiments.click()
  await about.getByRole('button', { name: '恢复默认', exact: true }).click()
  await expect(maximum).toContainText('400%')
  await page.keyboard.press('Escape')
  await zoomTo('min')
  await expect(zoom).toHaveText('0.2%')
  await expect(undo(page)).toBeDisabled()
})

test('whole-map PNG and SVG exports crop to off-center visible content', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '偏离画布中心的地图', {
    canvas: { x: -1800, y: -600, width: 3700, height: 2200 },
    settings: { background: '#ffffff' },
    nodes: [{ id: 1, position: [-1540, 1260], station: true }, { id: 2, position: [-1340, 1300], station: true }],
    paths: [{ id: 3, nodeIds: [1, 2], color: '#d53e27', geometry: { kind: 'polyline' } }],
    annotations: [
      { id: 4, position: [-1440, 1210], text: 'Map title' },
      { id: 5, position: [1400, -300], text: 'Hidden label', visible: false },
    ],
  })

  await button(page, '导出').click()
  await button(page, '1×').click()
  const pngDownload = page.waitForEvent('download')
  await button(page, '导出 PNG').click()
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  const png = await readFile((await (await pngDownload).path())!)
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  expect(width).toBeGreaterThan(200)
  expect(width).toBeLessThan(400)
  expect(height).toBeLessThan(250)

  const painted = await page.evaluate(async bytes => {
    const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
    const { width, height } = image
    const context = new OffscreenCanvas(width, height).getContext('2d')!
    context.drawImage(image, 0, 0)
    image.close()
    const pixels = context.getImageData(0, 0, width, height).data
    let left = width
    let right = -1
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 213 && pixels[i + 1] === 62 && pixels[i + 2] === 39) {
        const x = i / 4 % width
        left = Math.min(left, x)
        right = Math.max(right, x)
      }
    }
    return { left, right }
  }, Array.from(png))
  expect(painted.left).toBeGreaterThan(0)
  expect(painted.left).toBeLessThan(100)
  expect(painted.right - painted.left).toBeGreaterThan(150)
  expect(width - painted.right).toBeLessThan(100)

  await page.keyboard.press('Control+Shift+p')
  const commands = page.getByPlaceholder('搜索编辑命令')
  await commands.fill('导出 SVG')
  await commands.press('Enter')
  const svgDialog = page.getByRole('dialog', { name: '导出 SVG' })
  await svgDialog.getByRole('checkbox', { name: /我已阅读并同意《导出版权与免责声明》/ }).click()
  const svgDownload = page.waitForEvent('download')
  await svgDialog.getByRole('button', { name: '导出', exact: true }).click()
  const svg = await readFile((await (await svgDownload).path())!, 'utf8')
  expect(svg).toContain(`viewBox="0 0 ${width} ${height}"`)
  expect(svg).toContain('Map title')
  expect(svg).not.toContain('Hidden label')
  await expect(undo(page)).toBeDisabled()
})

test('oversize PNG export keeps the requested resolution, basemap, line seams and legend', async ({ page }) => {
  await start(page)
  const basemap = await page.evaluate(() => {
    const pixel = document.createElement('canvas')
    pixel.width = pixel.height = 1
    const context = pixel.getContext('2d')!
    context.fillStyle = '#205b82'
    context.fillRect(0, 0, 1, 1)
    return pixel.toDataURL()
  })
  await openCanvasFixture(page, '宽幅线路图', {
    settings: { background: '#e8ecf0' },
    nodes: [{ id: 1, position: [0, 0], station: true }, { id: 2, position: [40000, 0], station: true }],
    paths: [{ id: 3, name: '跨块线路', nodeIds: [1, 2], color: '#ca2319', geometry: { kind: 'polyline' } }],
    annotations: [{ id: 4, position: [2020, -30], basemap: true, image: { source: basemap, width: 150, height: 24 } }],
  })
  await button(page, '导出').click()
  await button(page, '1×').click()
  await page.getByRole('switch', { name: '包含图例' }).click()
  const pending = page.waitForEvent('download')
  await button(page, '导出 PNG').click()
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  const png = await readFile((await (await pending).path())!)
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  expect(width).toBeGreaterThan(40000)
  const parts: Buffer[] = []
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at)
    if (png.toString('ascii', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + length))
    at += 12 + length
  }
  const scanlines = inflateSync(Buffer.concat(parts))
  const stride = width * 4 + 1
  expect(scanlines.length).toBe(stride * height)
  let lineAcrossSeams = false
  let basemapAcrossSeam = false
  for (let y = 0; y < height - 44; y++) {
    const offset = y * stride
    expect(scanlines[offset]).toBe(1) // PNG Sub filter
    const pixel = [0, 0, 0, 0]
    const samples = []
    for (let x = 0; x <= 16384; x++) {
      for (let channel = 0; channel < 4; channel++) pixel[channel] = (pixel[channel] + scanlines[offset + 1 + x * 4 + channel]) & 255
      if (x === 2047 || x === 2048 || x === 16384) samples.push(pixel.slice())
    }
    if (samples.every(value => value.join() === '202,35,25,255')) lineAcrossSeams = true
    if (samples.slice(0, 2).every(value => value.join() === '32,91,130,255')) basemapAcrossSeam = true
    if (lineAcrossSeams && basemapAcrossSeam) break
  }
  expect(lineAcrossSeams).toBe(true)
  expect(basemapAcrossSeam).toBe(true)
  expect([...scanlines.subarray((height - 1) * stride + 1, (height - 1) * stride + 5)]).toEqual([255, 255, 255, 255])
})

test('PNG retries with tiles if the browser rejects native Canvas encoding', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.toBlob = callback => callback(null) })
  await start(page)
  await button(page, '导出').click()
  const dialog = page.getByRole('dialog', { name: '导出' })
  const multiplier = dialog.getByRole('textbox', { name: 'PNG 倍率' })
  await multiplier.fill('0.2')
  await expect(button(page, '导出 PNG')).toBeDisabled()
  await multiplier.fill('0.5')
  const download = page.waitForEvent('download')
  await button(page, '导出 PNG').click()
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  expect((await readFile((await (await download).path())!)).subarray(1, 4).toString()).toBe('PNG')
})

test('experimental PNG export uses the current 2.5D camera', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.exp.export25dPng', 'true'))
  await start(page)
  await openCanvasFixture(page, '按视角导出', {
    canvas: { x: -90, y: -60, width: 180, height: 120 },
    nodes: [{ id: 1, position: [-50, -10], station: true }, { id: 2, position: [50, 10], station: true }],
    paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  async function pngDimensions() {
    await button(page, '导出').click()
    const exportDialog = page.getByRole('dialog', { name: '导出' })
    const checkbox = exportDialog.getByRole('checkbox', { name: /我已阅读并同意《导出版权与免责声明》/ })
    const hasCheckbox = await checkbox.isVisible()
    if (hasCheckbox) await checkbox.click()
    const download = page.waitForEvent('download')
    await button(page, '导出 PNG').click()
    if (!hasCheckbox) {
      await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
    }
    const bytes = await readFile((await (await download).path())!)
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  }
  const flat = await pngDimensions()
  await button(page, '2.5D 视图').click()
  await page.getByRole('slider', { name: '旋转角度' }).fill('45')
  await page.getByRole('slider', { name: '俯仰角' }).fill('55')
  await button(page, '视角').click()
  const projected = await pngDimensions()
  expect(projected).not.toEqual(flat)
  await expect(undo(page)).toBeDisabled()
})

test('the default light toolbar keeps its color under browser auto darkening', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium exposes auto darkening through CDP')
  await page.emulateMedia({ colorScheme: 'dark' })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setAutoDarkModeOverride', { enabled: true })
  await start(page)

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  const toolbar = page.locator('.stage-bottom-bar')
  const bounds = (await toolbar.boundingBox())!
  const screenshot = await page.screenshot({
    clip: { x: Math.round(bounds.x + bounds.width / 2), y: Math.ceil(bounds.y) + 2, width: 1, height: 1 },
  })
  const colors = await toolbar.evaluate(async (element, bytes) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
    const sample = document.createElement('canvas').getContext('2d')!
    sample.drawImage(image, 0, 0)
    const rendered = [...sample.getImageData(0, 0, 1, 1).data]
    sample.fillStyle = getComputedStyle(element).backgroundColor
    sample.fillRect(0, 0, 1, 1)
    return { rendered, expected: [...sample.getImageData(0, 0, 1, 1).data] }
  }, [...screenshot])
  expect(colors.rendered).toEqual(colors.expected)
})

test('the canvas and minimap follow the system theme without editing the map', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => localStorage.setItem('railx.theme', 'system'))
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'canvas-theme.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '画布主题测试' },
      settings: { background: '#f2eee8' },
      nodes: [
        { id: 1, station: true, name: '西站', position: [-280, 0], labelOffset: [0, -60] },
        { id: 2, station: true, name: '东站', position: [280, 0], labelOffset: [0, -60] },
      ],
      paths: [{ id: 3, nodeIds: [1, 2], color: '#d53e27', geometry: { kind: 'polyline' } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('画布主题测试')
  const colors = () => canvas(page).evaluate(host => {
    const layer = host.querySelector('.railability-map')?.shadowRoot?.querySelector<HTMLCanvasElement>('#mapCanvas')
    if (!layer?.width || !layer.height) return {}
    const data = layer.getContext('2d')!.getImageData(0, 0, layer.width, layer.height).data
    const counts = { light: 0, dark: 0, label: 0, line: 0 }
    for (let i = 0; i < data.length; i += 4) {
      const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
      if (rgb === 0xf2eee8) counts.light++
      if (rgb === 0x273033) counts.dark++
      if (rgb === 0xedf2f4) counts.label++
      if (rgb === 0xd53e27) counts.line++
    }
    return counts
  })
  await expect.poll(async () => (await colors()).light ?? 0).toBeGreaterThan(1000)
  await button(page, '小地图').press('Enter', { delay: 45 })
  const minimap = page.locator<HTMLCanvasElement>('.minimap-image canvas')
  await expect(minimap).toBeVisible()
  const overviewPixel = () => minimap.evaluate(target =>
    Array.from(target.getContext('2d')!.getImageData(0, 0, 1, 1).data))
  await expect.poll(overviewPixel).toEqual([242, 238, 232, 255])
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect.poll(async () => (await colors()).dark ?? 0).toBeGreaterThan(1000)
  const pixels = await colors()
  expect(pixels.label).toBeGreaterThan(0)
  expect(pixels.line).toBeGreaterThan(0)
  await expect.poll(overviewPixel).toEqual([39, 48, 51, 255])
  await expect(undo(page)).toBeDisabled()
  const saved = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await saved).path())!))
  expect(project.settings?.background).toBe('#f2eee8')
  expect(project.paths?.[0].color).toBe('#d53e27')
  await button(page, '导出').press('Enter', { delay: 45 })
  const exported = page.waitForEvent('download')
  await button(page, '导出 PNG').press('Enter', { delay: 45 })
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  const png = await readFile((await (await exported).path())!)
  const pixel = await page.evaluate(async bytes => {
    const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
    const context = new OffscreenCanvas(1, 1).getContext('2d')!
    context.drawImage(image, 0, 0)
    image.close()
    return Array.from(context.getImageData(0, 0, 1, 1).data)
  }, Array.from(png))
  expect(pixel).toEqual([242, 238, 232, 255])
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(async () => (await colors()).light ?? 0).toBeGreaterThan(1000)
})

test('the minimap fits large world bounds into a small thumbnail and can navigate', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'large-minimap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '大地图缩略图' },
      nodes: [
        { id: 1, position: [-48000, -20000] }, { id: 2, position: [48000, 20000] },
      ],
      paths: [{ id: 3, color: '#d53e27', nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('大地图缩略图')
  await button(page, '小地图').press('Enter', { delay: 45 })
  const image = page.locator<HTMLCanvasElement>('.minimap-image canvas')
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('width', '200')
  const viewport = page.locator('.minimap-viewport polygon')
  await expect(viewport).toHaveAttribute('points', /\S/)
  const before = await viewport.getAttribute('points')
  const bounds = (await image.boundingBox())!
  const scene = canvas(page).locator('canvas#mapCanvas')
  await scene.evaluate(element => {
    element.dataset.resizeCount = '0'
    new MutationObserver(changes => {
      element.dataset.resizeCount = String(Number(element.dataset.resizeCount) + changes.length)
    }).observe(element, { attributeFilter: ['width', 'height'] })
  })
  await page.mouse.move(bounds.x + bounds.width * .3, bounds.y + bounds.height * .5)
  await page.mouse.down()
  await expect(viewport).not.toHaveAttribute('points', before!)
  const pressed = await viewport.getAttribute('points')
  await page.mouse.move(bounds.x + bounds.width * .7, bounds.y + bounds.height * .5, { steps: 6 })
  await expect(viewport).not.toHaveAttribute('points', pressed!)
  await expect(scene).toHaveAttribute('data-resize-count', '0')
  await page.mouse.up()
  const projection = button(page, '2.5D 视图')
  const viewAngle = button(page, '视角')
  await expect(projection).toHaveAttribute('aria-pressed', 'false')
  await viewAngle.click()
  const angles = page.locator('.angle-controls')
  const rotation = angles.getByRole('slider', { name: '旋转角度' })
  const pitch = angles.getByRole('slider', { name: '俯仰角' })
  const elevation = angles.getByRole('slider', { name: '站点高度' })
  await expect(pitch).toHaveCount(0)
  await expect(elevation).toHaveCount(0)
  await rotation.fill('40')
  await expect.poll(() => viewport.evaluate(polygon => {
    const points = polygon.getAttribute('points')!.split(' ').map(point => point.split(',').map(Number))
    return Math.abs(points[0][1] - points[1][1])
  })).toBeGreaterThan(.001)
  await projection.click()
  await expect(rotation).toHaveValue('40')
  await expect(elevation).toBeEnabled()
  await pitch.fill('52')
  await projection.click()
  await viewAngle.click()
  await button(page, '重置视角').click()
  await expect(rotation).toHaveValue('0')
  await projection.click()
  await expect(pitch).toHaveValue('52')
  await expect(page.locator('.stage-message')).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()
  await page.reload()
  await expect(image).toBeVisible()
  const toggle = page.locator('.stage-bottom-bar').getByRole('button', { name: '小地图' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.minimap-panel').press('Escape')
  await expect(image).toBeHidden()
  await expect(toggle).toBeFocused()
})

test('view angle sliders and right drags preview the map before committing', async ({ page }) => {
  await start(page)
  await button(page, '视角').click()
  const stage = page.locator('.canvas-stage')
  const panel = stage.locator('.angle-controls')
  const plane = canvas(page).locator('.rail-map-plane')
  const overlay = stage.locator('.editor-overlay-canvas')
  const rotation = panel.getByRole('slider', { name: '旋转角度' })
  const rotationReadout = panel.locator('output[data-angle="rotation"]')
  const transform = () => plane.evaluate(element => getComputedStyle(element).transform)
  const verticalScale = () => plane.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).b)
  const radians = Math.PI / 180
  const before = await transform()
  const cursor = await position(page, .38, .35)
  await page.mouse.move(cursor.x, cursor.y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(cursor.x + 40, cursor.y)
  await expect(rotationReadout).toHaveText('14°')
  await expect(plane).not.toHaveCSS('transform', before)
  const firstPreview = await transform()
  await expect(overlay).toHaveCSS('visibility', 'hidden')
  await page.mouse.move(cursor.x + 100, cursor.y, { steps: 4 })
  await expect(rotationReadout).toHaveText('35°')
  await expect(rotation).toHaveValue('0')
  await expect(plane).not.toHaveCSS('transform', firstPreview)
  await expect.poll(verticalScale).toBeCloseTo(Math.sin(35 * radians), 4)
  await page.mouse.up({ button: 'right' })
  await expect(rotation).toHaveValue('35')
  await expect.poll(verticalScale).toBeCloseTo(Math.sin(35 * radians), 4)
  await expect(overlay).toHaveCSS('visibility', 'visible')

  const moveSlider = (slider: Locator, value: string) => slider.evaluate((element: HTMLInputElement, value) => {
    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
  const committed = await transform()
  await moveSlider(rotation, '60')
  await expect(rotationReadout).toHaveText('60°')
  await expect(stage).toHaveAttribute('data-angle-preview', 'true')
  await expect(plane).not.toHaveCSS('transform', committed)
  await rotation.dispatchEvent('change')
  await expect(stage).toHaveAttribute('data-angle-preview', 'false')
  await expect(rotation).toHaveValue('60')

  await button(page, '2.5D 视图').click()
  const pitch = panel.getByRole('slider', { name: '俯仰角' })
  const pitchReadout = panel.locator('output[data-angle="pitch"]')
  await expect(pitch).toHaveValue('40')
  await expect.poll(verticalScale).toBeCloseTo(Math.sin(60 * radians) * Math.cos(40 * radians), 4)
  const tilted = await transform()
  await page.mouse.move(cursor.x, cursor.y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(cursor.x, cursor.y - 64, { steps: 4 })
  await expect(pitchReadout).toHaveText('56°')
  await expect(pitch).toHaveValue('40')
  await expect(plane).not.toHaveCSS('transform', tilted)
  await expect.poll(verticalScale).toBeCloseTo(Math.sin(60 * radians) * Math.cos(56 * radians), 4)
  await page.mouse.up({ button: 'right' })
  await expect(pitch).toHaveValue('56')
  await expect.poll(verticalScale).toBeCloseTo(Math.sin(60 * radians) * Math.cos(56 * radians), 4)
  const pitched = await transform()
  await moveSlider(pitch, '25')
  await expect(pitchReadout).toHaveText('25°')
  await expect(stage).toHaveAttribute('data-angle-preview', 'true')
  await expect(plane).not.toHaveCSS('transform', pitched)
  await pitch.dispatchEvent('change')
  await expect(stage).toHaveAttribute('data-angle-preview', 'false')
  await expect(pitch).toHaveValue('25')

  const settled = await transform()
  await page.mouse.move(cursor.x, cursor.y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(cursor.x - 80, cursor.y + 40)
  await expect(plane).not.toHaveCSS('transform', settled)
  const redraws = await page.evaluateHandle(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const painted = { count: 0 }
    const draw = SdkEngine.prototype.draw
    SdkEngine.prototype.draw = function (ratio: number) {
      const result = draw.call(this, ratio)
      if (JSON.parse(result).drawn) painted.count++
      return result
    }
    return painted
  })
  const previews = (await redraws.jsonValue()).count
  await page.keyboard.press('Escape')
  await expect(plane).toHaveCSS('transform', settled)
  await expect.poll(async () => (await redraws.jsonValue()).count).toBeGreaterThan(previews)
  await redraws.dispose()
  await page.mouse.up({ button: 'right' })
  await expect(overlay).toHaveCSS('visibility', 'visible')
  await expect(menu(page, '添加注释')).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()
})

test('extension handle and drag start respect path start/end offsets', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.snap', JSON.stringify({
    alignment: false, length: false, station: false, node: false, parallel: false, grid: false,
  })))
  await start(page)
  await openCanvasFixture(page, '偏移延长起点', {
    nodes: [{ id: 1, position: [-40, 0] }, { id: 2, position: [40, 0] }, { id: 9, position: [0, -30] }],
    paths: [{ id: 3, name: '偏移线', color: '#c71962', nodeIds: [1, 2], geometry: { kind: 'diagonal', offsetStart: 30, offsetEnd: 0 } }],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  await page.locator('.content-panel .object-results').getByRole('button', { name: '偏移线', exact: true }).click()
  const overlay = page.locator<HTMLCanvasElement>('.editor-overlay-canvas')
  const handleBoxes = await expect.poll(async () => overlay.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect()
    const scale = canvas.width / rect.width
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    let leftX = 0, leftY = 0, leftN = 0, rightX = 0, rightY = 0, rightN = 0
    const mid = canvas.width / 2
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4
        if (data[i] > 180 && data[i + 1] < 60 && data[i + 2] > 70 && data[i + 3] > 200) {
          if (x < mid) { leftX += x; leftY += y; leftN++ }
          else { rightX += x; rightY += y; rightN++ }
        }
      }
    }
    if (!leftN || !rightN) return null
    return {
      left: { x: rect.left + (leftX / leftN) / scale, y: rect.top + (leftY / leftN) / scale },
      right: { x: rect.left + (rightX / rightN) / scale, y: rect.top + (rightY / rightN) / scale },
    }
  })).not.toBeNull()
  void handleBoxes
  const handles = await overlay.evaluate(canvas => {
    const rect = canvas.getBoundingClientRect()
    const scale = canvas.width / rect.width
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    let leftMinX = Infinity, leftY = 0, leftN = 0, rightY = 0, rightN = 0
    const mid = canvas.width / 2
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4
        if (data[i] > 180 && data[i + 1] < 60 && data[i + 2] > 70 && data[i + 3] > 200) {
          if (x < mid) { if (x < leftMinX) leftMinX = x; leftY += y; leftN++ }
          else { rightY += y; rightN++ }
        }
      }
    }
    return {
      left: { x: rect.left + leftMinX / scale + 9, y: rect.top + (leftY / leftN) / scale },
      right: { y: rect.top + (rightY / rightN) / scale },
    }
  })
  // Left (head) handle has offsetStart = 30, so its Y is ~30px below the un-offset right (tail) handle.
  expect(handles.left.y - handles.right.y).toBeGreaterThan(20)
  // Drag from the offset left handle to extend the path.
  await page.mouse.move(handles.left.x, handles.left.y)
  await page.mouse.down()
  await page.mouse.move(handles.left.x - 60, handles.left.y, { steps: 5 })
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  expect(project.paths![0].nodeIds).toHaveLength(3)
  const [newNodeId, oldHeadId] = project.paths![0].nodeIds
  const addedSpan = project.pathOverrides?.find(span => span.pathId === 3 && span.startNodeId === newNodeId && span.endNodeId === oldHeadId) as { geometry?: { offsetEnd?: number; reverse?: boolean } } | undefined
  expect(addedSpan?.geometry?.offsetEnd).toBe(30)
  expect(addedSpan?.geometry?.reverse).toBe(true)
  // Single undo step reverts both the new node and the offset span atomically.
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  expect((await savedProject(page)).paths![0].nodeIds).toEqual([1, 2])
})

test('moving the pointer over empty space preserves the painted selection', async ({ page }) => {
  await page.addInitScript(() => {
    const clear = CanvasRenderingContext2D.prototype.clearRect
    CanvasRenderingContext2D.prototype.clearRect = function (x, y, width, height) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) {
        const data = this.canvas.dataset
        data.clears = String(Number(data.clears ?? 0) + 1)
      }
      clear.call(this, x, y, width, height)
    }
  })
  await start(page)
  await openCanvasFixture(page, '覆盖层刷新', {
    nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [300, 0] }],
    paths: [{ id: 3, name: '覆盖层线路', nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  await page.locator('.content-panel').getByRole('button', { name: '覆盖层线路', exact: true }).click()
  const overlay = page.locator<HTMLCanvasElement>('.editor-overlay-canvas')
  const clears = () => overlay.evaluate(element => Number(element.dataset.clears ?? 0))
  const readout = page.getByText(/^X -?\d+\.\d · Y -?\d+\.\d$/)
  const first = await position(page, 0.4, 0.25)
  const second = await position(page, 0.6, 0.25)
  await page.mouse.move(first.x, first.y)
  await expect(readout).toBeVisible()
  await overlay.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const before = await clears()
  const coordinates = await readout.textContent()
  await page.mouse.move(second.x, second.y)
  await expect(readout).not.toHaveText(coordinates!)
  expect(await clears()).toBe(before)
  await page.locator('.map-host').locator('.surface').press('Escape')
  await expect.poll(clears).toBeGreaterThan(before)
})

test('the minimap close button stays anchored while pressed', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await start(page)
  await page.locator('.stage-bottom-bar').getByRole('button', { name: '小地图' }).click()
  const close = button(page, '关闭小地图')
  await close.hover()
  await page.mouse.down()
  await expect(close).toHaveClass(/is-pressed/)
  const panel = (await page.locator('.minimap-shell').boundingBox())!
  const pressed = (await close.boundingBox())!
  expect(pressed.x).toBeGreaterThan(panel.x + panel.width - 40)
  expect(pressed.y).toBeLessThan(panel.y + 20)
  await page.mouse.up()
  await expect(page.locator('.minimap-shell')).toBeHidden()
})

test('the minimap reuses its canvas across text edits, undo and closing', async ({ page }) => {
  await page.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fillRect
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.parentElement?.classList.contains('minimap-image')) {
        const data = this.canvas.dataset
        data.renders = String(Number(data.renders ?? 0) + 1)
      }
      fill.call(this, x, y, w, h)
    }
  })
  await start(page)
  const toggle = page.locator('.stage-bottom-bar').getByRole('button', { name: '小地图' })
  await toggle.click()
  const overview = page.locator('.minimap-image canvas')
  await expect(overview).toHaveAttribute('data-renders', '1')
  await toggle.click()
  await toggle.click()
  await expect(overview).toBeVisible()

  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('月峰')
  await search.getByRole('option', { name: '月峰' }).click()
  await page.locator('.map-host').locator('.surface').press('Enter')
  const scene = canvas(page).locator('canvas#mapCanvas')
  await scene.evaluate(async element => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    element.dataset.resizeCount = '0'
    new MutationObserver(changes => {
      element.dataset.resizeCount = String(Number(element.dataset.resizeCount) + changes.length)
    }).observe(element, { attributeFilter: ['width'] })
  })
  await page.locator('.inline-editor').getByRole('textbox', { name: '主站名' }).fill('改名站')
  await page.locator('.inline-editor').getByRole('button', { name: '保存' }).click()
  await expect(undo(page)).toBeEnabled()
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  // Observe a full minimap debounce interval before checking that no repaint was scheduled.
  await page.waitForTimeout(180)
  await expect(overview).toHaveAttribute('data-renders', '1')
  await expect(scene).toHaveAttribute('data-resize-count', '0')
  await page.getByTestId('open-project').setInputFiles({
    name: 'new-minimap.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '新的小地图' },
      nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [80, 600] }],
      paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
    })),
  })
  await page.getByRole('dialog', { name: '地图有未保存的修改，继续？' }).getByRole('button', { name: '继续', exact: true }).click()
  await expect(overview).toHaveAttribute('height', '200')
})

test('dragging a connected node snaps diagonally to its neighbor and Alt bypasses the guide', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openCanvasFixture(page, '斜向吸附', {
    nodes: [
      { id: 1, position: [0, 0] },
      { id: 2, position: [100, 100] },
      { id: 3, position: [240, 176] },
    ],
    paths: [{ id: 4, nodeIds: [1, 2, 3], color: '#db4126' }],
  })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('#2')
  await search.getByRole('option').first().click()
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  const moveNode = async (ignoreSnap = false) => {
    await page.mouse.move(center.x, center.y)
    await page.mouse.down()
    if (ignoreSnap) {
      await page.keyboard.down('Alt')
      await page.keyboard.down('Shift')
    }
    await page.mouse.move(center.x + 36, center.y + 41, { steps: 4 })
    await page.mouse.up()
    if (ignoreSnap) {
      await page.keyboard.up('Shift')
      await page.keyboard.up('Alt')
    }
    await expect(undo(page)).toBeEnabled()
    const project = await savedProject(page)
    return project.nodes?.find(node => node.id === 2)?.position
  }
  const snapped = await moveNode()
  expect(snapped?.[0]).toBeCloseTo(138.5, 1)
  expect(snapped?.[1]).toBeCloseTo(snapped![0], 6)
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  const free = await moveNode(true)
  expect(free?.[0]).toBeCloseTo(136, 1)
  expect(free?.[1]).toBeCloseTo(141, 1)
})

for (const rotation of [0, 32]) {
  test(`free-angle drawing reuses the length of an earlier draft segment at ${rotation}°`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('railx.snap', JSON.stringify({
        alignment: true, length: true, station: false, node: false, parallel: false, grid: false,
      }))
    })
    await start(page)
    await openCanvasFixture(page, '自由折线等长', { settings: { defaultPathGeometry: { kind: 'polyline' } } })
    await button(page, '缩放比例').click()
    if (rotation) {
      const viewAngle = button(page, '视角')
      await viewAngle.click()
      await page.getByRole('slider', { name: '旋转角度' }).fill(String(rotation))
      await viewAngle.click()
    }
    await page.keyboard.press('l')
    const marks = await page.evaluateHandle(() => {
      const feedback = { equalLength: false, centeredTickPairs: 0 }
      const prototype = CanvasRenderingContext2D.prototype
      const overlay = (ctx: CanvasRenderingContext2D) => ctx.canvas.classList.contains('editor-overlay-canvas')
      type Point = [number, number]
      let points: Point[] = []
      let guide: Point[] = []
      const beginPath = prototype.beginPath
      prototype.beginPath = function () {
        if (overlay(this)) points = []
        beginPath.call(this)
      }
      for (const method of ['moveTo', 'lineTo'] as const) {
        const original = prototype[method]
        prototype[method] = function (x, y) {
          if (overlay(this)) {
            const m = this.getTransform()
            points.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f])
          }
          original.call(this, x, y)
        }
      }
      const text = prototype.fillText
      prototype.fillText = function (...args) {
        if (overlay(this) && args[0] === '等长') feedback.equalLength = true
        return text.apply(this, args)
      }
      const stroke = prototype.stroke
      prototype.stroke = function (...args) {
        if (overlay(this) && String(this.strokeStyle).startsWith('rgba(231, 104, 82,')) {
          if (this.getLineDash().length && points.length === 2) guide = points
          if (!this.getLineDash().length && points.length === 4 && guide.length === 2) {
            const [a, b] = guide
            const dx = b[0] - a[0], dy = b[1] - a[1]
            const cx = points.reduce((sum, p) => sum + p[0], 0) / 4
            const cy = points.reduce((sum, p) => sum + p[1], 0) / 4
            const centered = Math.hypot(cx - (a[0] + b[0]) / 2, cy - (a[1] + b[1]) / 2) < 1
            const perpendicular = [0, 2].every(i => {
              const tx = points[i + 1][0] - points[i][0], ty = points[i + 1][1] - points[i][1]
              return Math.abs(dx * tx + dy * ty) < .01 * Math.hypot(dx, dy) * Math.hypot(tx, ty)
            })
            if (centered && perpendicular) feedback.centeredTickPairs++
            guide = []
          }
        }
        return stroke.apply(this, args)
      }
      return feedback
    })
    const p = await position(page, .35, .54)
    const length = rotation ? 39 : 80
    const dx = rotation ? 23 : 49
    const dy = rotation ? 29 : 58
    await page.mouse.click(p.x, p.y)
    await page.mouse.click(p.x + length, p.y)
    await page.mouse.move(p.x + length + dx, p.y + dy)
    await expect.poll(async () => {
      const feedback = await marks.jsonValue()
      return feedback.equalLength && feedback.centeredTickPairs >= 2
    }).toBe(true)
    await page.mouse.click(p.x + length + dx, p.y + dy)
    if (!rotation) {
      const factor = length / Math.hypot(dx, dy)
      await page.keyboard.down('Shift')
      await page.mouse.click(p.x + length + dx * factor + 77, p.y + dy * factor + 3)
      await page.keyboard.up('Shift')
    }
    await button(page, '完成绘线').click()
    await expect(undo(page)).toBeEnabled()
    const project = await savedProject(page)
    const [a, b, c, d] = project.paths![0].nodeIds.map(id => project.nodes!.find(node => node.id === id)!.position!)
    expect(Math.hypot(c[0] - b[0], c[1] - b[1])).toBeCloseTo(Math.hypot(b[0] - a[0], b[1] - a[1]), 6)
    if (!rotation) {
      expect((c[1] - b[1]) / (c[0] - b[0])).toBeCloseTo(dy / dx, 2)
      expect(d[1]).toBeCloseTo(c[1], 6)
      expect(d[0] - c[0]).toBeCloseTo(b[0] - a[0], 6)
    }
    await marks.dispose()
  })
}

for (const mobile of [false, true]) {
  test(`selection toolbar clears both vertical extension handles and labels on ${mobile ? 'mobile' : 'desktop'}`, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width: mobile ? 390 : 1440, height: 800 },
      isMobile: mobile, hasTouch: mobile, locale: 'zh-CN', reducedMotion: 'reduce',
    })
    try {
      await start(page)
      await openCanvasFixture(page, '竖向线路延长', {
        nodes: [{ id: 1, position: [0, -40] }, { id: 2, position: [0, 40] }],
        paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
      })
      await button(page, '缩放比例').click()
      await expect(page.locator('.zoom-readout')).toHaveText('100%')
      const center = await position(page, .5, .5)
      if (mobile) await page.touchscreen.tap(center.x, center.y)
      else await page.mouse.click(center.x, center.y)
      const actions = page.locator('.floating-path-tools')
      await expect(actions).toBeVisible()
      // At 100%, the handle is 58px beyond the endpoint.
      const handleY = center.y + 40 + 58
      const checkClearance = async (y: number) => {
        const box = (await actions.boundingBox())!
        expect(box.y >= y + 20 || box.y + box.height <= y - 24 ||
          box.x >= center.x + 60 || box.x + box.width <= center.x - 20).toBe(true)
      }
      await checkClearance(center.y - 98)
      await checkClearance(handleY)
      if (mobile) {
        const cdp = await page.context().newCDPSession(page)
        const touch = (y: number) => [{ x: center.x, y, id: 0 }]
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch(handleY) })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touch(center.y + 160) })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await page.mouse.click(center.x, center.y + 40)
        await expect(actions.getByRole('button', { name: '转为车站' })).toBeVisible()
        await checkClearance(handleY)
        await page.mouse.move(center.x, handleY)
        await page.mouse.down()
        await page.mouse.move(center.x, center.y + 160, { steps: 5 })
        await page.mouse.up()
      }
      await expect(undo(page)).toBeEnabled()
    } finally { await page.close() }
  })
}

test('extending a line matches its adjacent length and keeps the selection actions in a capsule', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.snap', JSON.stringify({
      alignment: false, length: true, station: false, node: false, parallel: false, grid: false,
    }))
  })
  await start(page)
  await openCanvasFixture(page, '延长参考前一区间', {
    nodes: [{ id: 1, position: [-40, 0] }, { id: 2, position: [40, 0] }],
    paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x, center.y)
  const actions = page.locator('.floating-path-tools')
  const radius = await page.locator('.stage-bottom-bar').evaluate(el => getComputedStyle(el).borderTopLeftRadius)
  expect(parseFloat(radius)).toBeGreaterThan(12)
  await expect(actions).toHaveCSS('border-top-left-radius', radius)
  await expect(actions.getByRole('button', { name: '线路与区间' })).toBeVisible()
  await page.mouse.move(center.x + 98, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 117, center.y, { steps: 5 })
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  const [a, b, c] = project.paths![0].nodeIds.map(id => project.nodes!.find(node => node.id === id)!.position!)
  expect(c[0] - b[0]).toBeCloseTo(b[0] - a[0], 6)
  expect(c[1]).toBeCloseTo(b[1], 6)
  await undo(page).click()
  expect((await savedProject(page)).paths![0].nodeIds).toEqual([1, 2])
})

test('extending a line with custom v2 station styles inherits the document stationStyleId without validation errors', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.snap', JSON.stringify({
      alignment: false, length: false, station: false, node: false, parallel: false, grid: false,
    }))
  })
  await start(page)
  await openCanvasFixture(page, '延长自定义车站样式', {
    stationStyles: [{
      id: 21, schema: 2, name: '自定义测试样式',
      params: [{ key: 'size', type: 'number', default: 16 }],
      layers: [{ id: 'base', shape: 'ellipse', width: '=size', height: '=size', fill: '#ffffff' }],
    }],
    nodes: [
      { id: 1, station: true, name: '甲', position: [-40, 0], stationStyleId: 21, styleParams: { size: 20 } },
      { id: 2, station: true, name: '乙', position: [40, 0], stationStyleId: 21, styleParams: { size: 20 } },
    ],
    paths: [{ id: 3, kind: 'rail', name: '一号线', color: '#328466', nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x, center.y)
  await page.mouse.move(center.x + 98, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 150, center.y, { steps: 5 })
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  expect(project.paths![0].nodeIds).toHaveLength(3)
  const addedId = project.paths![0].nodeIds[2]
  const added = project.nodes!.find(node => node.id === addedId) as Record<string, unknown> | undefined
  expect(added?.station).toBe(true)
  expect(added?.stationStyleId).toBe(21)
  expect(added?.styleParams).toEqual({ size: 20 })
})

test('right-click turns an extension while the primary button is held', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.snap', JSON.stringify({
    alignment: false, length: false, station: false, node: false, parallel: false, grid: false,
  })))
  await start(page)
  await openCanvasFixture(page, '延长转向', {
    nodes: [{ id: 1, position: [-40, 0] }, { id: 2, position: [40, 0] }],
    paths: [{ id: 3, nodeIds: [1, 2] }],
  })
  await button(page, '缩放比例').click()
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x, center.y)
  await expect(page.locator('.floating-path-tools')).toBeVisible()
  const overlay = page.locator<HTMLCanvasElement>('.editor-overlay-canvas')
  const preview = () => overlay.evaluate(layer => layer.toDataURL())
  const initial = await preview()
  const endpoint = { x: center.x + 152, y: center.y + 36 }
  await page.mouse.move(center.x + 98, center.y)
  await page.mouse.down()
  await page.mouse.move(endpoint.x, endpoint.y, { steps: 4 })
  await expect.poll(async () => (await preview()) !== initial).toBe(true)
  const before = await preview()
  await page.mouse.click(endpoint.x, endpoint.y, { button: 'right' })
  await expect.poll(async () => (await preview()) !== before).toBe(true)
  await expect(menu(page, '添加注释')).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  const ids = project.paths![0].nodeIds
  expect(ids).toHaveLength(3)
  expect(project.nodes!.find(node => node.id === ids[2])?.direction ?? 0).toBe(0)
  await undo(page).click()
  expect((await savedProject(page)).paths![0].nodeIds).toEqual([1, 2])
})

test('the selection capsule fits the mobile stage and its buttons respond to touch', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await openCanvasFixture(page, '触屏线路工具栏', {
      nodes: [{ id: 1, position: [-80, 0] }, { id: 2, position: [80, 0] }],
      paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
    })
    await button(page, '缩放比例').tap()
    const center = await position(page, .5, .5)
    await page.touchscreen.tap(center.x, center.y)
    const actions = page.locator('.floating-path-tools')
    await expect(actions).toBeVisible()
    await expect(actions).toHaveCSS('border-top-left-radius', await page.locator('.stage-bottom-bar').evaluate(el => getComputedStyle(el).borderTopLeftRadius))
    const bounds = (await actions.boundingBox())!
    const stage = (await canvas(page).boundingBox())!
    expect(bounds.x).toBeGreaterThanOrEqual(stage.x)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(stage.x + stage.width)
    await actions.getByRole('button', { name: '线路与区间' }).tap()
    await expect(menu(page, '站序工作表')).toBeVisible()
  } finally {
    await context.close()
  }
})

test('multi-object dragging snaps to external nodes and Shift constrains the entire selection', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.snap', JSON.stringify({
      alignment: true, length: false, station: false, node: false, parallel: false, grid: false,
    }))
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openCanvasFixture(page, '多选对齐', {
    nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [0, 100] }, { id: 3, position: [170, 110] }],
  })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('#1')
  await search.getByRole('option').first().click()
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const p = await position(page, .5, .5)
  await page.mouse.click(p.x, p.y)
  await page.keyboard.down('Shift')
  await page.mouse.click(p.x, p.y + 100)
  await page.keyboard.up('Shift')
  const bar = page.getByRole('group', { name: '选区操作', exact: true })
  await expect(bar).toContainText('所选对象 · 2')
  async function move(dx: number, dy: number, shift = false) {
    await page.mouse.move(p.x, p.y)
    if (shift) await page.keyboard.down('Shift')
    await page.mouse.down()
    await page.mouse.move(p.x + dx, p.y + dy, { steps: 5 })
    await page.mouse.up()
    if (shift) await page.keyboard.up('Shift')
    await expect(undo(page)).toBeEnabled()
    const project = await savedProject(page)
    return project.nodes!.map(node => node.position)
  }
  const snapped = await move(168, 48)
  expect(snapped[0]?.[0]).toBeCloseTo(170, 6)
  expect(snapped[1]?.[0]).toBeCloseTo(170, 6)
  expect(snapped[2]).toEqual([170, 110])
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  const constrained = await move(115, 90, true)
  expect(constrained[0]?.[0]).toBeCloseTo(102.5, 1)
  expect(constrained[0]?.[1]).toBeCloseTo(102.5, 1)
  expect(constrained[1]?.[1]).toBeCloseTo(202.5, 1)
})

test('snap queries keep parallel alignment in free-angle mode and use the actual corner of a circle', async ({ page }) => {
  await start(page)
  const results = await page.evaluate(async () => {
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(new URL('railability/map.js', document.baseURI).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, {
      editable: true, controls: false, attribution: false, background: false,
      project: {
        schema: 'railx.project', version: 4,
        nodes: [{ id: 1, position: [40, 86] }, { id: 2, position: [180, 156] },
          { id: 3, position: [104, 210] }],
        paths: [{ id: 4, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
      },
    })
    try {
      map.setCenter([85, 90], 1)
      const common = { op: 'snap', touch: false, station: false, force: false, grid: false,
        nodes: false, length: false } as const
      const parallel = map.inspect({ ...common, point: [120, 63], anchor: [0, 0],
        angle: false, alignment: false, parallel: true })
      const circle = map.inspect({ ...common, point: [100, 25], shape: { kind: 'circle', start: [0, 0] },
        alignment: true, parallel: false })
      return { parallel, circle }
    } finally { map.destroy(); host.remove() }
  })
  expect(results.parallel.kind).toBe('parallel')
  expect(results.parallel.point[1]).toBeCloseTo(results.parallel.point[0] / 2, 8)
  expect(results.circle.point).toEqual([104, 104])
  expect(results.circle.guides).toHaveLength(1)
  expect(results.circle.guides[0].every(point => point[0] === 104)).toBe(true)
})

test('zoomed-out grid snapping uses the painted grid lines and intersections', async ({ page }) => {
  await start(page)
  const result = await page.evaluate(async () => {
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(new URL('railability/map.js', document.baseURI).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, {
      editable: true, controls: false, attribution: false,
      project: { schema: 'railx.project', version: 4, settings: { gridSpacing: 15 } },
    })
    try {
      map.setCenter([0, 0], .25)
      map.setEditorView(true, true)
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const surface = map.element.shadowRoot!.querySelector<HTMLCanvasElement>('#mapCanvas')!
      const ctx = surface.getContext('2d')!
      const viewRect = map.element.getBoundingClientRect()
      const canvasRect = surface.getBoundingClientRect()
      const pixel = (x: number, y: number) => {
        const point = map.project([x, y])
        return [...ctx.getImageData(
          Math.floor((point[0] + viewRect.left - canvasRect.left) * surface.width / canvasRect.width),
          Math.floor((point[1] + viewRect.top - canvasRect.top) * surface.height / canvasRect.height), 1, 1,
        ).data]
      }
      const options = { op: 'snap', touch: false, station: false, force: false, grid: true,
        nodes: false, alignment: false, parallel: false, length: false } as const
      return {
        painted: pixel(60, 30), background: pixel(25, 30), thinned: pixel(15, 30),
        axis: map.inspect({ ...options, point: [63, 30] }),
        intersection: map.inspect({ ...options, point: [63, 59] }),
      }
    } finally { map.destroy(); host.remove() }
  })
  expect(result.painted).not.toEqual(result.background)
  expect(result.thinned).toEqual(result.background)
  expect(result.axis).toMatchObject({ point: [60, 30], kind: 'grid' })
  expect(result.intersection).toMatchObject({ point: [60, 60], kind: 'grid' })
})

test('placing a control point respects node and grid snap switches near a path', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.snap', JSON.stringify({
    station: false, node: false, alignment: false, parallel: false, length: false, grid: false,
  })))
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openCanvasFixture(page, '节点吸附选项', {
    settings: { gridSpacing: 50 },
    nodes: [{ id: 1, position: [-150, 5] }, { id: 2, position: [150, 5] }],
    paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  const tool = page.locator('.rail-bar [data-editor-tool="node"]')
  const place = async (x: number, y: number) => {
    await tool.click()
    await page.mouse.click(center.x + x, center.y + (y - 5))
    await expect(tool).toHaveAttribute('aria-pressed', 'false')
  }
  await place(75, 9)
  await expect(undo(page)).toBeEnabled()
  let project = await savedProject(page)
  expect(project.paths?.[0].nodeIds).toEqual([1, 2])
  expect(project.nodes?.at(-1)?.position?.[1]).toBeCloseTo(9)

  await button(page, '节点吸附').click()
  await place(-75, 9)
  project = await savedProject(page)
  expect(project.paths?.[0].nodeIds).toHaveLength(3)
  expect(project.nodes?.at(-1)?.position?.[1]).toBeCloseTo(5)

  await button(page, '网格吸附').click()
  await place(24, 2)
  project = await savedProject(page)
  expect(project.paths?.[0].nodeIds).toHaveLength(3)
  expect(project.nodes?.at(-1)?.position?.[1]).toBe(0)
})

test('dragging a filled path snaps its vertex and moves the whole path by the same amount', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.snap', JSON.stringify({
    station: false, node: false, alignment: false, parallel: false, length: false, grid: true,
  })))
  await start(page)
  const positions = [[-100, -50], [100, -50], [100, 50], [-100, 50]]
  await openCanvasFixture(page, '整条地形网格吸附', {
    settings: { gridSpacing: 50 },
    nodes: positions.map((position, index) => ({ id: index + 1, position })),
    paths: [{ id: 5, kind: 'terrain', filled: true, nodeIds: [1, 2, 3, 4], geometry: { kind: 'polyline' } }],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const p = await position(page, .5, .5)
  await page.mouse.move(p.x + 36, p.y + 18)
  await page.mouse.down()
  await page.mouse.move(p.x + 83, p.y + 67, { steps: 6 })
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes?.map(node => node.position)).toEqual(
    positions.map(([x, y]) => [x + 50, y + 50]),
  )
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes?.map(node => node.position)).toEqual(positions)
})

test('a long path uses a nearby vertex as a drag anchor and excludes its own nodes from snapping', async ({ page }) => {
  await start(page)
  const result = await page.evaluate(async () => {
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(new URL('railability/map.js', document.baseURI).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    document.body.append(host)
    const nodes = Array.from({ length: 200 }, (_, i) => ({ id: i + 1, position: [i * 20, 20] as [number, number] }))
    const path = { id: 201, nodeIds: nodes.map(node => node.id), geometry: { kind: 'polyline' } }
    const foreign = { id: 202, position: [2003, 22] as [number, number] }
    const map = await RailMap.create(host, {
      editable: true, controls: false, attribution: false,
      project: { schema: 'railx.project', version: 4, nodes: [...nodes, foreign], paths: [path] },
    })
    try {
      map.setCenter([2000, 20], 1)
      const options = { op: 'snap', touch: false, station: false, force: false, grid: false,
        nodes: true, alignment: false, parallel: false, length: false } as const
      return {
        vertex: map.inspect({ op: 'pathDragAnchor', id: path.id, point: foreign.position }),
        distant: map.inspect({ op: 'pathDragAnchor', id: path.id, point: [2003, 180] }),
        self: map.inspect({ ...options, point: [2043, 22], excludePaths: [path.id] }),
        external: map.inspect({ ...options, point: [2001, 23], excludePaths: [path.id] }),
      }
    } finally { map.destroy(); host.remove() }
  })
  expect(result.vertex).toEqual([2000, 20])
  expect(result.distant).toBeNull()
  expect(result.self).toMatchObject({ point: [2043, 22] })
  expect(result.external).toMatchObject({ point: [2003, 22], target: 202, kind: 'node' })
})

test('text placement commits the axis alignment shown in the preview', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.snap', JSON.stringify({
      alignment: true, length: false, station: false, node: false, parallel: false, grid: false,
    }))
  })
  await start(page)
  await openCanvasFixture(page, '文字对齐', { nodes: [{ id: 1, station: true, name: '定位站', position: [0, 0] }] })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('定位站')
  await search.getByRole('option', { name: '定位站' }).click()
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  await page.keyboard.press('t')
  const p = await position(page, .5, .5)
  await page.mouse.move(p.x + 4, p.y + 100)
  await expect.poll(() => overlayAt(page, p.x, p.y + 55)).toBe(true)
  await page.mouse.click(p.x + 4, p.y + 100)
  const form = page.locator('.inline-editor')
  await form.getByRole('textbox', { name: '主文本' }).fill('Aligned text')
  await form.getByRole('button', { name: '保存', exact: true }).click()
  await expect(form).toHaveCount(0)
  const project = await savedProject(page)
  const annotation = project.annotations!.find(item => item.text === 'Aligned text')
  expect(annotation?.position?.[0]).toBe(0)
  expect(annotation?.position?.[1]).toBeCloseTo(100, 0)
})

test('the live line preview rounds the join with the existing draft', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openCanvasFixture(page, '预览圆角', {
    settings: { cornerRadius: 45 },
    nodes: [{ id: 1, position: [-300, -200] }, { id: 2, position: [300, 200] }],
    paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' }, color: '#34495e' }],
  })
  await button(page, '缩放比例').click()
  await page.getByRole('button', { name: '吸附', exact: true }).click()
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  const first = await position(page, .25, .38)
  const corner = await position(page, .5, .38)
  const last = await position(page, .5, .68)
  await page.mouse.click(first.x, first.y)
  await page.mouse.click(corner.x, corner.y)
  await page.mouse.move(last.x, last.y)
  await expect.poll(() => overlayAt(page, corner.x - 75, corner.y)).toBe(true)
  await expect.poll(() => overlayAt(page, corner.x - 12, corner.y)).toBe(false)
  await expect.poll(() => overlayAt(page, last.x, last.y - 22)).toBe(true)
  await expect(title(page)).not.toContainText('*')
  await page.mouse.click(last.x, last.y)
  await button(page, '完成绘线').click()
  await expect(undo(page)).toBeEnabled()
})

test('desktop panel switches preserve canvas size and respect reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await start(page)
  const leftPanels = page.locator('.panel-stack > .editor-panel')
  const visiblePanel = leftPanels.filter({ visible: true })
  const content = page.locator('.content-panel')
  const before = await canvas(page).boundingBox()
  const search = content.getByRole('textbox', { name: '搜索对象' })
  await search.fill('保留的筛选')

  const enters = await page.locator('.panel-stack').evaluateHandle(stack => {
    const events: string[] = []
    const record = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.matches('.style-panel')) events.push(event.type)
    }
    stack.addEventListener('animationstart', record)
    stack.addEventListener('transitionrun', record)
    return events
  })
  await button(page, '样式').click()
  await expect(visiblePanel).toHaveCount(1)
  await expect(visiblePanel).toHaveClass(/style-panel/)
  await expect.poll(() => enters.evaluate(events => events.length)).toBeGreaterThan(0)
  await enters.dispose()
  await expect(content).toBeVisible()
  await expect(search).toHaveValue('保留的筛选')
  expect(await canvas(page).boundingBox()).toEqual(before)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, '工具箱').click()
  await expect(visiblePanel).toHaveCount(1)
  await expect(visiblePanel).toHaveClass(/toolbox-panel/)
  await expect(visiblePanel).toHaveCSS('animation-name', 'none')
  await expect(visiblePanel).toHaveCSS('transition-duration', '0s')
  await expect(content).toBeVisible()
  await expect(button(page, '内容')).toHaveAttribute('aria-pressed', 'true')
  await button(page, '内容').click()
  await expect(content).toBeHidden()
  await expect(visiblePanel).toHaveClass(/toolbox-panel/)
  await button(page, '内容').click()
  await expect(search).toHaveValue('保留的筛选')
  expect(await canvas(page).boundingBox()).toEqual(before)
})

test('undo and redo keep circular backgrounds while hovered and pressed', async ({ page }) => {
  await start(page)
  await completedDrawing(page)
  for (const action of [undo(page), redo(page)]) {
    await expect(action).toBeEnabled()
    const visual = action.locator('.vl-icon-btn-visual')
    const radius = await action.evaluate(el => getComputedStyle(el).borderTopLeftRadius)
    await action.hover()
    await expect(visual).toHaveCSS('border-top-left-radius', radius)
    await page.mouse.down()
    await expect(visual).toHaveCSS('border-top-left-radius', radius)
    await page.mouse.up()
    await page.mouse.move(1, 1)
    await expect(visual).toHaveCSS('border-top-left-radius', radius)
  }
})

test('canvas tool groups use round controls and keep snapping available in a narrow stage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  const toolBar = page.locator('.stage-top-bar')
  const history = toolBar.locator('.history-controls')
  const activeTool = page.locator('.rail-bar .rail-btn[aria-pressed="true"]').first()
  expect(await activeTool.evaluate(element => getComputedStyle(element, '::before').content)).toBe('none')
  expect(await activeTool.evaluate(element => parseFloat(getComputedStyle(element).borderTopLeftRadius) * 2))
    .toBe((await activeTool.boundingBox())!.height)
  const visual = await activeTool.locator('.vl-icon-btn-visual').boundingBox()
  expect(visual!.width).toBe(visual!.height)
  const undoShape = await undo(page).evaluate(element => {
    const { width, height } = element.getBoundingClientRect()
    return { width, height, radius: parseFloat(getComputedStyle(element).borderTopLeftRadius) }
  })
  expect(undoShape.width).toBe(undoShape.height)
  expect(undoShape.radius * 2).toBe(undoShape.height)
  expect(await history.evaluate(element => parseFloat(getComputedStyle(element).borderTopLeftRadius) * 2))
    .toBe((await history.boundingBox())!.height)
  await expect(toolBar.locator('.snap-bar')).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const segments = toolBar.locator('.mode-segments')
  const indicator = segments.locator('.vl-seg-indicator')
  await expect(segments.locator('button.active .vl-icon')).toHaveCSS('color', 'rgb(255, 255, 255)')
  const pan = segments.getByRole('button', { name: '拖动视图', exact: true })
  await pan.press('Enter')
  await expect(pan).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => indicator.evaluate(element => element.getAnimations()
    .some(animation => animation instanceof CSSTransition && animation.transitionProperty === 'transform'))).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(segments.locator('button.active .vl-icon')).toHaveCSS('color', 'rgb(255, 255, 255)')
  const box = segments.getByRole('button', { name: '框选', exact: true })
  await box.click()
  await expect(box).toHaveAttribute('aria-pressed', 'true')
  await expect(segments.locator('button.active .vl-icon')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(indicator).toHaveCSS('transition-duration', '0s')
  await button(page, '绘线').click()
  await expect(segments.getByRole('button', { pressed: true })).toHaveCount(0)
  await expect(indicator).toBeHidden()
  await segments.getByRole('button', { name: '选择', exact: true }).click()
  await expect(indicator).toBeVisible()

  await page.setViewportSize({ width: 880, height: 800 })
  await expect(toolBar.locator('.snap-bar')).toBeHidden()
  const snap = toolBar.getByRole('button', { name: '吸附', exact: true })
  await snap.click()
  await expect(snap).toHaveAttribute('aria-expanded', 'true')
  const grid = toolBar.getByRole('menuitemcheckbox', { name: '显示网格', exact: true })
  const gridState = await grid.getAttribute('aria-checked')
  await expect(grid).toBeInViewport({ ratio: .99 })
  await grid.click()
  await expect(snap).toHaveAttribute('aria-expanded', 'true')
  await expect(grid).toHaveAttribute('aria-checked', gridState === 'true' ? 'false' : 'true')
  await grid.press('Escape')
  await expect(snap).toHaveAttribute('aria-expanded', 'false')
  await expect(snap).toBeFocused()

  await page.setViewportSize({ width: 780, height: 390 })
  await snap.click()
  await expect(grid).toHaveAttribute('aria-checked', gridState === 'true' ? 'false' : 'true')
  await grid.click()
  await expect(grid).toHaveAttribute('aria-checked', gridState!)
  await snap.click()
  await expect(snap).toHaveAttribute('aria-expanded', 'false')

  await toolBar.locator('.mode-controls').getByRole('button', { name: '框选', exact: true }).click()
  const filters = toolBar.getByRole('button', { name: '框选筛选', exact: true })
  await filters.press('ArrowDown')
  const stations = toolBar.getByRole('menuitemcheckbox', { name: '车站', exact: true })
  await expect(stations).toHaveAttribute('aria-checked', 'true')
  await expect(stations).toBeFocused()
  await stations.press('Enter')
  await filters.click()
  await expect(stations).toHaveAttribute('aria-checked', 'false')
})

test('the Color theme dialog recolors the titlebar icon and returns to About', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  const logo = page.locator('.top-brand .brand-mark')
  const stroke = logo.locator('path')
  const surface = logo.locator('rect')
  const dots = () => logo.locator('circle').evaluateAll(elements => elements.map(element => getComputedStyle(element).fill))
  const whiteDots = Array(3).fill('rgb(255, 255, 255)')
  await expect(logo).toBeVisible()
  await expect(stroke).toHaveCSS('stroke', 'rgb(54, 116, 213)')
  await expect.poll(dots).toEqual(whiteDots)

  await button(page, '关于 Railability').click()
  const about = page.getByRole('dialog', { name: '关于', exact: true })
  const entry = about.getByRole('button', { name: '颜色主题' })
  await expect(about.locator('.vl-palette-picker')).toHaveCount(0)
  await entry.press('Enter')
  await expect(about).toHaveCount(0)
  const theme = page.getByRole('dialog', { name: '颜色主题' })
  const mode = theme.getByRole('combobox', { name: '主题' })
  await expect(mode).toBeFocused()
  await expect(theme.getByRole('button', { name: /轨道蓝（默认）$/ })).toHaveClass(/active/)
  await theme.getByRole('button', { name: /暖橙青碧/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'valance')
  await expect(stroke).toHaveCSS('stroke', 'rgb(250, 135, 30)')
  await expect.poll(dots).toEqual(whiteDots)
  await theme.getByRole('button', { name: /绯樱靛蓝/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'crimson')
  await expect(stroke).not.toHaveCSS('stroke', 'rgb(54, 116, 213)')
  const lightSurface = await surface.evaluate(el => getComputedStyle(el).fill)
  await mode.click()
  await page.getByRole('option', { name: '深色', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(surface).not.toHaveCSS('fill', lightSurface)
  await expect.poll(dots).toEqual(whiteDots)
  const chosenStroke = await stroke.evaluate(el => getComputedStyle(el).stroke)
  await page.keyboard.press('Escape')
  await expect(entry).toBeFocused()
  await entry.click()
  const pride = theme.getByRole('region', { name: 'Pride' })
  const flags = pride.getByRole('button')
  await expect(flags).toHaveCount(9)
  await expect(pride.locator('[title]')).toHaveCount(0)
  expect(await flags.allTextContents()).toEqual(Array(9).fill(''))
  const firstRow = await flags.evaluateAll(elements => {
    const top = elements[0].getBoundingClientRect().top
    return elements.filter(el => el.getBoundingClientRect().top === top).length
  })
  expect(firstRow).toBeGreaterThan(2)
  const rainbow = pride.getByRole('button', { name: /Rainbow/ })
  await rainbow.click()
  await expect(rainbow).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'pride-rainbow')
  const prideStroke = await stroke.evaluate(el => getComputedStyle(el).stroke)
  expect(prideStroke).not.toBe(chosenStroke)
  await theme.getByRole('button', { name: '返回' }).click()
  await expect(entry).toBeFocused()
  await page.reload()
  await expect(stroke).toHaveCSS('stroke', prideStroke)
  await expect.poll(dots).toEqual(whiteDots)
})

test('short mobile screens keep Help, About and their controls reachable', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  async function fits(locator: ReturnType<Page['locator']>) {
    const rect = (await locator.boundingBox())!
    const viewport = page.viewportSize()!
    expect(rect.x).toBeGreaterThanOrEqual(0)
    expect(rect.y).toBeGreaterThanOrEqual(0)
    expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width)
    expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height)
  }
  try {
    await start(page)
    await button(page, '文件').tap()
    await fits(page.locator('.top-bar .vl-dropdown-menu'))
    await menu(page, '帮助').tap()
    const help = page.getByRole('dialog', { name: '帮助', exact: true })
    await fits(help)
    const helpBody = help.locator('.editor-dialog-content')
    await helpBody.press('PageDown')
    await expect.poll(() => help.locator('.editor-dialog-scroll > .vl-csa-viewport').evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await expect(help.getByRole('button', { name: '关闭' })).toBeInViewport()
    await help.getByRole('button', { name: '新手教程' }).tap()
    const guide = page.getByRole('dialog', { name: '新手教程' })
    await fits(guide)
    await guide.getByRole('button', { name: '结束教程' }).tap()

    await button(page, '关于 Railability').tap()
    const about = page.getByRole('dialog', { name: '关于', exact: true })
    await fits(about)
    await about.getByRole('button', { name: '更新日志' }).tap()
    const lastEntry = about.locator('.changelog-list').first().locator('li').last()
    await lastEntry.scrollIntoViewIfNeeded()
    await expect(lastEntry).toBeInViewport()
    await expect(about.getByRole('button', { name: '关闭' })).toBeInViewport()
    const body = about.locator('.editor-dialog-scroll > .vl-csa-viewport')
    expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    expect(await body.evaluate(el => el.clientHeight)).toBeGreaterThanOrEqual(320)
    await about.getByRole('button', { name: '关闭' }).tap()
    await expect(about).toHaveCount(0)
  } finally { await context.close() }
})

test('mobile opens with a light canvas and desktop tool styling after upgrading an old dark preference', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true,
    colorScheme: 'dark', locale: 'zh-CN', reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  try {
    await page.addInitScript(() => {
      if (!localStorage.getItem('railx.theme')) localStorage.setItem('railx.theme', 'system')
    })
    await start(page)
    const root = page.locator('html')
    await expect(root).toHaveAttribute('data-theme', 'light')
    await expect(root).toHaveAttribute('data-palette', 'cobalt')
    await expect.poll(() => canvas(page).evaluate(host => {
      const layer = host.querySelector('.railability-map')?.shadowRoot?.querySelector<HTMLCanvasElement>('#mapCanvas')
      return Array.from(layer?.getContext('2d')?.getImageData(20, 20, 1, 1).data ?? [])
    })).toEqual([249, 250, 252, 255])

    const search = button(page, '搜索全图')
    await expect(search).toHaveCSS('width', '44px')
    await expect(search).toHaveCSS('height', '44px')
    await expect(search).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const tools = page.locator('.editor-mobile-dock').getByRole('button', { name: '工具', exact: true })
    await tools.tap()
    const draw = page.locator('.mobile-tool-grid').getByRole('button', { name: '绘线' })
    // Valance's color-mix() serializes transparent black in the sRGB color space.
    await expect(draw).toHaveCSS('background-color', /^(?:rgba\(0, 0, 0, 0\)|color\(srgb 0 0 0 \/ 0\))$/)
    await draw.tap()
    await tools.tap()
    await expect(draw).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.mobile-tools-panel').getByRole('button', { name: '关闭' }).tap()

    await button(page, '关于 Railability').tap()
    await button(page, '颜色主题').tap()
    await page.getByRole('combobox', { name: '主题', exact: true }).tap()
    await page.getByRole('option', { name: '深色', exact: true }).tap()
    await expect(root).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(root).toHaveAttribute('data-theme', 'dark')
  } finally { await context.close() }
})

test('short landscape keeps the command palette and PDF controls inside the viewport', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 740, height: 280 })
  await start(page)
  await page.keyboard.press('Control+Shift+p')
  const commands = page.locator('.vl-cmd-box')
  await expect(commands).toBeVisible()
  await expect(commands.getByRole('button', { name: '搜索全图', exact: true })).toHaveCount(1)
  const commandBounds = (await commands.boundingBox())!
  expect(commandBounds.y + commandBounds.height).toBeLessThanOrEqual(280)
  await commands.locator('input').press('ArrowUp')
  await expect(commands.locator('.vl-cmd-row.active')).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(commands).toHaveCount(0)
  await button(page, '文件').click()
  await menu(page, '导出').click()
  await button(page, '印刷排版 / PDF').click()
  const pdf = page.getByRole('dialog', { name: '印刷排版 / PDF' })
  const footer = pdf.getByRole('button', { name: '下载矢量 PDF' })
  await expect(footer).toBeInViewport()
  await page.setViewportSize({ width: 740, height: 210 })
  await footer.scrollIntoViewIfNeeded()
  await expect(footer).toBeInViewport()
  const printBounds = (await pdf.boundingBox())!
  expect(printBounds.y).toBeGreaterThanOrEqual(0)
  expect(printBounds.y + printBounds.height).toBeLessThanOrEqual(210)
})

test('draw, undo, redo, and reopen native RAILX', async ({ page }) => {
  await start(page)
  await completedDrawing(page)
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  await redo(page).click()
  const download = page.waitForEvent('download')
  await button(page, '保存').click()
  const saved = await download
  const bytes = await readFile((await saved.path())!)
  expect(bytes.subarray(0, 5).toString()).toBe('RAILX')
  await expect(title(page)).not.toContainText('*')
  await button(page, '文件').click({ delay: 45 })
  await expect(button(page, '文件')).toHaveAttribute('aria-expanded', 'true')
  await menu(page, '新建地图').click()
  await expect(undo(page)).toBeDisabled()
  await page.locator('[data-testid="open-project"]').setInputFiles({ name: saved.suggestedFilename(), mimeType: 'application/octet-stream', buffer: bytes })
  await expect(page.locator('.content-panel')).toBeVisible()
  await expect(page.locator('.content-panel .object-results .outline-name')).toHaveCount(2)
  await expect(title(page)).not.toContainText('*')
})

test('drawing on a large document creates one undo step and preserves existing paths', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  const fixture = benchmarkProject(5200)
  await page.addInitScript(() => {
    localStorage.setItem('railx.exp.precisionZoom', '0')
    localStorage.setItem('railx.snap', JSON.stringify({
      station: false, node: false, alignment: false, parallel: false, length: false, grid: false,
    }))
  })
  await start(page)
  await openCanvasFixture(page, fixture.metadata.name, fixture)
  await completedDrawing(page)
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  await expect(redo(page)).toBeEnabled()
  await redo(page).click()
  await expect(redo(page)).toBeDisabled()
  await expect(undo(page)).toBeEnabled()
  const saved = await savedProject(page)
  expect(saved.paths).toHaveLength(fixture.paths.length + 1)
  expect(saved.paths?.[0]).toMatchObject(fixture.paths[0])
  expect(saved.paths?.at(-1)?.nodeIds).toHaveLength(3)
  expect(saved.nodes).toHaveLength(fixture.nodes.length + 3)
})

test('the SDK commits a new line on a large map without preparing the full project', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  await page.goto('/railability/asset-manifest.json')
  const result = await page.evaluate(async fixture => {
    const { RailMap } = await import(new URL('./map.js', location.href).href) as typeof import('@railability/editor-sdk')
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0'
    document.body.append(host)
    let preparedEdits = 0
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (data: unknown, transfer?: Transferable[]) {
      if ((data as { commands?: string })?.commands) preparedEdits++
      post.call(this, data, transfer ?? [])
    }
    const map = await RailMap.create(host, { editable: true, controls: false })
    try {
      await map.loadProject(fixture)
      const { nextId } = map.getInfo()
      const pathId = nextId + 1
      const node = { id: nextId, position: [-60, 15] as [number, number], station: false, direction: 0, mapLayerId: 0 }
      const path = { id: pathId, kind: 'rail' as const, nodeIds: [nextId, 1], geometry: { kind: 'polyline' as const } }
      await map.edit([
        { op: 'put', collection: 'nodes', value: node },
        { op: 'put', collection: 'paths', value: path },
      ])
      const afterAppend = map.get({ collection: 'paths', id: pathId })
      const appendPreparations = preparedEdits
      await map.undo()
      const afterUndo = map.getInfo()
      await map.redo()
      const afterRedo = map.get({ collection: 'paths', id: pathId })
      const original = map.get({ collection: 'paths', id: fixture.paths[0].id })
      return { appendPreparations, afterAppend, afterUndo, afterRedo, original }
    } finally {
      map.destroy()
      Worker.prototype.postMessage = post
    }
  }, benchmarkProject(5200))
  expect(result.appendPreparations).toBe(0)
  expect(result.afterAppend?.vertexIds).toEqual([1, 2])
  expect(result.afterUndo.canUndo).toBe(false)
  expect(result.afterUndo.canRedo).toBe(true)
  expect(result.afterRedo).toEqual(result.afterAppend)
  expect(result.original?.nodeIds).toHaveLength(74)
})

test('large-map local edits skip whole-document preparation and survive history and RAILX reload', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  await page.goto('/railability/asset-manifest.json')
  const result = await page.evaluate(async fixture => {
    const { RailMap } = await import(new URL('./map.js', location.href).href) as typeof import('@railability/editor-sdk')
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0'
    document.body.append(host)
    let prepared = 0
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (data: unknown, transfer?: Transferable[]) {
      const message = data as { commands?: string; editorEdit?: string }
      if (message?.commands || message?.editorEdit) prepared++
      post.call(this, data, transfer ?? [])
    }
    const map = await RailMap.create(host, { editable: true, controls: false })
    try {
      const id = 7000
      const lineId = fixture.paths[0].id
      const station = { collection: 'nodes', id: 1 } as const
      const line = { collection: 'paths', id: lineId } as const
      const link = { collection: 'interchanges', id } as const
      const section = { collection: 'pathOverrides', id: id + 1 } as const
      await map.loadProject({
        ...fixture,
        interchanges: [{ id, nodeIds: [1, 2], connectionType: 0 }],
        pathOverrides: [{ id: section.id, pathId: lineId, startNodeId: 1, endNodeId: 2 }],
      })
      const count = () => map.inspect({ op: 'outlineCounts', text: '' }).annotations
      const before = count()
      const badge = await map.create('annotations', { kind: 'lineBadge', targetId: lineId, position: [100, 90], mapLayerId: 0 })
      const target = { collection: 'annotations', id: badge.id } as const
      const afterAdd = count()
      await map.edit([
        { op: 'set', target: station, field: '/stationNameSize', value: 39 },
        { op: 'set', target, field: '/rotation', value: 45 },
      ])
      const badgeOutline = () => map.inspect({ op: 'annotationOutline', id: target.id, padding: 0 })
      const beforeRename = badgeOutline()
      await map.edit([{ op: 'set', target: line, field: '/name', value: 'Renamed line' }])
      const afterRename = badgeOutline()
      await map.edit([{ op: 'set', target: section, field: '/color', value: '#ab4533' }])
      await map.edit([{ op: 'set', target: link, field: '/connectionType', value: '1' }])
      await map.editWithTool({ op: 'transform', targets: [station, target], center: [0, 0], degrees: 0, delta: [10, 10] })
      await map.edit([{ op: 'root', root: 'metadata', value: { ...map.getInfo().metadata, name: 'Renamed map' } }])
      const setCount = prepared
      await map.undo()
      await map.undo()
      await map.undo()
      const undoneLink = map.get(link)?.connectionType
      await map.redo()
      await map.redo()
      await map.redo()
      const saved = await map.save({ compact: true })
      await map.load(saved.blob)
      return {
        setCount, undoneLink, counts: [before, afterAdd, count()], beforeRename, afterRename,
        station: map.get(station), badge: map.get(target), line: map.get(line),
        section: map.get(section), link: map.get(link), name: map.getInfo().metadata.name,
      }
    } finally {
      map.destroy()
      Worker.prototype.postMessage = post
    }
  }, benchmarkProject(5200))
  expect(result.setCount).toBe(0)
  expect(result.undoneLink).toBe(0)
  expect(result.counts).toEqual([0, 1, 1])
  expect(result.station).toMatchObject({ stationNameSize: 39, position: [25, 25] })
  expect(result.badge).toMatchObject({ rotation: 45, position: [110, 100] })
  expect(result.beforeRename).toHaveLength(4)
  expect(result.afterRename).toHaveLength(4)
  expect(result.afterRename).not.toEqual(result.beforeRename)
  expect(result.line?.name).toBe('Renamed line')
  expect(result.section?.color).toBe('#ab4533')
  expect(result.link?.connectionType).toBe(1)
  expect(result.name).toBe('Renamed map')
})

test('large maps edit geometry, place conics and edit isolated objects without serializing the project', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  await page.goto('/railability/asset-manifest.json')
  const result = await page.evaluate(async fixture => {
    const url = new URL('./', location.href)
    const { RailMap } = await import(new URL('map.js', url).href) as typeof import('@railability/editor-sdk')
    const manifest = await (await fetch(new URL('asset-manifest.json', url))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], url).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false })
    let serialized = 0, steps = 0
    const { project_json, step } = SdkEngine.prototype
    try {
      const locked = { collection: 'annotations', id: 7200 } as const
      await map.loadProject({
        ...fixture, annotations: [{ id: locked.id, text: 'Locked label', position: [200, 300], locked: true }],
      })
      SdkEngine.prototype.project_json = function () { serialized++; return project_json.call(this) }
      SdkEngine.prototype.step = function () { steps++; return step.call(this) }
      const path = { collection: 'paths', id: fixture.paths[0].id } as const
      const [section] = await map.editWithTool({
        op: 'setPickedInterval',
        span: { pathId: path.id, startNodeId: 1, endNodeId: 2, startVertexId: 1, endVertexId: 2 },
        field: '/color', value: '#77bb22', name: 'First span',
      })
      const span = { collection: 'pathOverrides', id: section.id } as const
      await map.edit([{ op: 'set', target: path, field: '/geometry/kind', value: 'orthogonal' }])
      await map.edit([{ op: 'set', target: span, field: '/geometry/kind', value: 'quadratic' }])
      const [shape] = await map.editWithTool({
        op: 'shape', shape: 'ellipse', start: [200, 180], size: [140, 80],
        filled: true, color: '#287ea1', layer: 0, opacity: 0.6,
      })
      const ellipse = { collection: 'paths', id: shape.id } as const
      const outlineBefore = map.inspect({ op: 'pathOutline', id: ellipse.id, limit: 100 })
      await map.edit([{ op: 'set', target: ellipse, field: '/geometry/radiusX', value: 100 }])
      const outlineAfter = map.inspect({ op: 'pathOutline', id: ellipse.id, limit: 100 })
      await map.editWithTool({ op: 'settings', field: '/pathSelectionMode', value: 'interval', locale: 'en' })
      await map.undo()
      const modeAfterUndo = map.getRoot('settings')?.pathSelectionMode
      await map.undo()
      const shapeAfterUndo = map.get(ellipse)?.geometry
      await map.redo()
      await map.redo()
      const first = { serialized, steps, locked: map.inspect({ op: 'locked', target: locked }) }
      await map.setOverrides([{ target: path, fields: { '/isolateLine': true } }])
      serialized = 0
      steps = 0
      const hidden = { collection: 'nodes', id: 75 } as const
      await map.edit([{ op: 'set', target: hidden, field: '/name', value: 'Hidden rename' }])
      await map.undo()
      await map.redo()
      const isolation = { serialized, steps, visible: map.inspect({ op: 'selectAll' }).some(item => item.id === hidden.id) }
      const saved = await map.save({ compact: true })
      await map.load(saved.blob)
      return {
        first, isolation, modeAfterUndo, shapeAfterUndo,
        outlineChanged: JSON.stringify(outlineBefore) !== JSON.stringify(outlineAfter),
        path: map.get(path), span: map.get(span), ellipse: map.get(ellipse), hidden: map.get(hidden),
      }
    } finally {
      SdkEngine.prototype.project_json = project_json
      SdkEngine.prototype.step = step
      map.destroy()
    }
  }, benchmarkProject(5200))
  expect(result.first).toEqual({ serialized: 0, steps: 0, locked: true })
  expect(result.isolation).toEqual({ serialized: 0, steps: 0, visible: false })
  expect(result.modeAfterUndo).toBeUndefined()
  expect(result.shapeAfterUndo).toMatchObject({ kind: 'ellipse', radiusX: 70 })
  expect(result.outlineChanged).toBe(true)
  expect(result.path?.geometry).toMatchObject({ kind: 'orthogonal' })
  expect(result.span?.geometry).toMatchObject({ kind: 'quadratic' })
  expect(result.ellipse).toMatchObject({ opacity: 0.6, geometry: { kind: 'ellipse', radiusX: 100 } })
  expect(result.hidden?.name).toBe('Hidden rename')
})

test('large-map station creation skips document preparation and keeps undo and redo', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  const fixture = benchmarkProject(5200)
  await page.addInitScript(() => {
    localStorage.setItem('railx.exp.precisionZoom', '0')
    localStorage.setItem('railx.snap', JSON.stringify({
      station: false, node: false, alignment: false, parallel: false, length: false, grid: false,
    }))
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (data: unknown, transfer?: Transferable[]) {
      if ((data as { commands?: string })?.commands) document.documentElement.dataset.preparedStation = 'true'
      return post.call(this, data, transfer ?? [])
    }
  })
  await start(page)
  // Give the station tool an empty area while retaining all large-map objects.
  fixture.nodes.forEach(node => { node.position[0] *= 2 })
  fixture.nodes[0].position = [-12000, 0]
  await openCanvasFixture(page, fixture.metadata.name, fixture)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '车站', exact: true }).click()
  await clickMap(page, .46, .71)
  await expect(undo(page)).toBeEnabled()
  await page.keyboard.press('Escape')
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  await redo(page).click()
  await expect(redo(page)).toBeDisabled()
  await expect(undo(page)).toBeEnabled()
  expect(await page.locator('html').getAttribute('data-prepared-station')).toBeNull()
  const saved = await savedProject(page)
  expect(saved.nodes).toHaveLength(fixture.nodes.length + 1)
  expect(saved.nodes?.at(-1)).toMatchObject({ station: true, direction: 0 })
})

test('canvas and editor menus suppress native right-clicks and a node can be turned', async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener('contextmenu', event => {
      if (!event.isTrusted) return
      const insideMenu = event.target instanceof Element && !!event.target.closest('.vl-ctx-menu')
      setTimeout(() => {
        const { dataset } = document.documentElement
        dataset.nativeMenuCanceled = String(event.defaultPrevented)
        if (insideMenu) dataset.editorMenuCanceled = dataset.nativeMenuCanceled
      }, 0)
    }, { capture: true })
  })
  await start(page)
  const session = await page.evaluateHandle(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const state = { core: undefined as InstanceType<typeof SdkEngine> | undefined }
    const zoomAt = SdkEngine.prototype.zoom_at
    SdkEngine.prototype.zoom_at = function (zoom: number, x: number, y: number) {
      state.core = this
      return zoomAt.call(this, zoom, x, y)
    }
    return state
  })
  await openCanvasFixture(page, '节点转向', {
    nodes: [
      { id: 1, name: '西站', station: true, position: [-90, -28], direction: 0 },
      { id: 2, name: '东站', station: true, position: [90, 28], direction: 1 },
    ],
    paths: [{ id: 3, nodeIds: [1, 2], color: '#d53e27', geometry: { kind: 'cubic', followDirections: true } }],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x - 90, center.y - 28, { button: 'right' })
  const rename = menu(page, '编辑站名')
  await expect(rename).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-native-menu-canceled', 'true')
  await rename.click({ button: 'right' })
  await expect(page.locator('html')).toHaveAttribute('data-editor-menu-canceled', 'true')
  const turn = menu(page, '转向')
  await expect(turn).toBeEnabled()
  const scene = () => canvas(page).locator<HTMLCanvasElement>('canvas#mapCanvas').evaluate(layer => layer.toDataURL())
  const outline = () => session.evaluate(({ core }) => JSON.parse(core!.editor_query(JSON.stringify({ op: 'pathOutline', id: 3, limit: 100 }))))
  const before = await scene()
  const originalOutline = await outline()
  expect(originalOutline.length).toBeGreaterThan(0)
  await turn.click()
  await expect(undo(page)).toBeEnabled()
  await expect.poll(async () => (await scene()) !== before).toBe(true)
  const turnedOutline = await outline()
  expect(turnedOutline).not.toEqual(originalOutline)
  const direction = async () => (await savedProject(page)).nodes!.find(node => node.id === 1)?.direction
  expect(await direction()).toBe(1)
  await undo(page).click()
  await expect.poll(outline).toEqual(originalOutline)
  expect(await direction()).toBe(0)
  await redo(page).click()
  await expect.poll(outline).toEqual(turnedOutline)
  expect(await direction()).toBe(1)
  await session.dispose()
})

test('the canvas menu closes on Escape or outside click and restores canvas editing shortcuts', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Menu dismissal', {
    nodes: [{ id: 1, name: 'Left', station: true, position: [-120, 0] },
      { id: 2, name: 'Right', station: true, position: [120, 0] }],
  })
  await button(page, '缩放比例').click()
  const surface = canvas(page).locator('.surface')
  const center = await position(page, .5, .5)
  const popup = page.getByRole('menu', { name: '画布菜单' })
  const inspector = page.locator('.inspector-panel')
  await page.mouse.click(center.x - 120, center.y)
  const name = inspector.getByRole('textbox', { name: '站名', exact: true })
  await expect(name).toHaveValue('Left')
  await page.mouse.click(center.x - 120, center.y, { button: 'right' })
  await expect(menu(page, '编辑站名')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popup).toBeHidden()
  await expect(name).toHaveValue('Left')
  await page.keyboard.press('ArrowRight')
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes?.find(node => node.id === 1)?.position).toEqual([-119, 0])

  await surface.press('Shift+F10')
  await expect(popup).toBeVisible()
  const focused = popup.locator('button:focus')
  await expect(focused).toHaveCount(1)
  const first = await focused.textContent()
  await page.keyboard.press('ArrowDown')
  await expect(focused).not.toHaveText(first!)
  await page.keyboard.press('Escape')
  await expect(surface).toBeFocused()
  await expect(popup).toBeHidden()

  await page.mouse.click(center.x - 120, center.y, { button: 'right' })
  await expect(menu(page, '编辑站名')).toBeVisible()
  await page.mouse.click(center.x - 180, center.y - 120, { button: 'right' })
  await expect(menu(page, '编辑站名')).toHaveCount(0)
  await expect(menu(page, '选择全部可见对象')).toBeVisible()
  await page.mouse.click(center.x + 120, center.y + 100)
  await expect(popup).toBeHidden()
  await expect(name).toHaveValue('Left')
  await page.mouse.click(center.x + 120, center.y)
  await expect(name).toHaveValue('Right')
})

test('an outside touch dismisses the drawing menu and leaves the draft in progress', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await page.keyboard.press('l')
    for (const [x, y] of [[.28, .56], [.62, .56]]) {
      const point = await position(page, x, y)
      await page.touchscreen.tap(point.x, point.y)
    }
    const finish = button(page, '完成绘线')
    await expect(finish).toBeEnabled()
    const previous = await page.locator('.draft-length').textContent()
    const anchor = await position(page, .63, .42)
    const cdp = await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [anchor] })
    const popup = page.getByRole('menu', { name: '画布菜单' })
    await expect(popup).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const outside = await position(page, .16, .71)
    await page.touchscreen.tap(outside.x, outside.y)
    await expect(popup).toBeHidden()
    await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'line')
    await expect(finish).toBeEnabled()
    await expect(page.locator('.draft-length')).toHaveText(previous!)
    await finish.tap()
    await expect(undo(page)).toBeEnabled()
  } finally { await context.close() }
})

test('editing note text stays on the paper without repainting the map', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  await openCanvasFixture(page, '注释输入测试', { nodes: [], paths: [] })
  const p = await position(page, .48, .36)
  await page.mouse.click(p.x, p.y, { button: 'right' })
  await menu(page, '添加注释').click()
  const card = page.locator('.note-card')
  const field = card.getByRole('textbox', { name: '注释' })
  await expect(field).toBeFocused()
  const rect = (await card.boundingBox())!
  expect(Math.abs(rect.x - p.x)).toBeLessThan(2)
  expect(Math.abs(rect.y - p.y)).toBeLessThan(2)
  await expect(card.locator('.vl-textarea-box')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const paints = await page.evaluateHandle(() => {
    const state = { drafts: 0, edges: 0, clears: 0 }
    const ctx = CanvasRenderingContext2D.prototype
    const text = ctx.fillText
    const stroke = ctx.stroke
    const clear = ctx.clearRect
    ctx.clearRect = function (...args) {
      if (this.canvas.id === 'mapCanvas') state.clears++
      clear.apply(this, args)
    }
    const edge = getComputedStyle(document.documentElement).getPropertyValue('--note-edge').trim().toLowerCase()
    ctx.fillText = function (...args) {
      if (args[0].startsWith('NoteDraft')) state.drafts++
      text.apply(this, args)
    }
    ctx.stroke = function (...args: [Path2D?]) {
      if (this.strokeStyle === edge) state.edges++
      Reflect.apply(stroke, this, args)
    }
    return state
  })
  await field.pressSequentially('NoteDraft123')
  await field.press('Enter')
  await page.keyboard.insertText('第二行')
  await expect(field).toHaveValue('NoteDraft123\n第二行')
  expect(await paints.evaluate(state => state.drafts)).toBe(0)
  expect(await paints.evaluate(state => state.clears)).toBe(0)
  await field.press('Control+Enter')
  await expect(card).toHaveCount(0)
  await expect.poll(() => paints.evaluate(state => state.edges)).toBeGreaterThanOrEqual(2)
  await expect.poll(() => paints.evaluate(state => state.drafts)).toBeGreaterThan(0)
  await page.mouse.click(p.x + 24, p.y + 48)
  await expect(field).toHaveValue('NoteDraft123\n第二行')
  await field.fill('放弃修改')
  await field.press('Escape')
  await expect(card).toHaveCount(0)
  await page.mouse.click(p.x + 24, p.y + 48)
  await expect(field).toHaveValue('NoteDraft123\n第二行')
})

test('right click note is editable, deletable and hidden in browse', async ({ page }) => {
  await start(page)
  const p = await position(page, .65, .36)
  await page.mouse.click(p.x, p.y, { button: 'right' })
  await menu(page, '添加注释').click()
  await expect(page.locator('.note-card')).toBeVisible()
  await page.locator('.note-card textarea').fill('临时记事')
  await chooseMode(page, '浏览模式')
  await expect(page.locator('.note-card')).toHaveCount(0)
  await chooseMode(page, '编辑模式')
  await expect(page.locator('.note-card textarea')).toHaveValue('临时记事')
  await page.locator('.note-card').getByRole('button', { name: '保存' }).click()
  await expect(page.locator('.note-card')).toHaveCount(0)
  await button(page, '搜索全图').click()
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox', { name: '搜索对象' }).fill('临时记事')
  await search.getByRole('option', { name: '临时记事' }).click()
  await expect(page.locator('.note-card textarea')).toHaveValue('临时记事')
  await button(page, '删除注释').click()
  await expect(page.locator('.note-card')).toHaveCount(0)
})

test('box selection exports a cropped PNG and retains a manual multiplier', async ({ page }) => {
  await start(page)
  await completedDrawing(page)
  const b = await position(page, .15, .62)
  const a = await position(page, .75, .83)
  await button(page, '框选').click()
  await page.mouse.move(b.x, b.y)
  await page.mouse.down()
  await page.mouse.move(a.x, a.y, { steps: 15 })
  await page.mouse.up()
  const selectionMenu = button(page, '选区')
  await selectionMenu.press('Enter')
  await expect(selectionMenu).toHaveAttribute('aria-expanded', 'true')
  await menu(page, '导出框选区域').press('Enter')
  const dialog = page.getByRole('dialog', { name: '导出框选区域' })
  await dialog.getByRole('textbox', { name: 'PNG 倍率' }).fill('0.75')
  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(dialog).toHaveCount(0)
  await selectionMenu.press('Enter')
  await expect(selectionMenu).toHaveAttribute('aria-expanded', 'true')
  await menu(page, '导出所选对象').press('Enter')
  const selected = page.getByRole('dialog', { name: '导出所选对象' })
  await expect(selected.getByRole('textbox', { name: 'PNG 倍率' })).toHaveValue('0.75')
  const download = page.waitForEvent('download')
  await selected.getByRole('button', { name: '导出', exact: true }).click()
  const file = await download
  const bytes = await readFile((await file.path())!)
  expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  expect(bytes.readUInt32BE(16)).toBeGreaterThan(10)
})

test('line style draft survives return without a station editor', async ({ page }) => {
  await start(page)
  await button(page, '样式').click()
  const panel = page.locator('.style-panel')
  await panel.getByRole('button', { name: '新建样式' }).click()
  await panel.getByRole('textbox', { name: '样式名称' }).fill('粗蓝线')
  await panel.getByRole('textbox', { name: '线宽' }).fill('invalid')
  await panel.getByRole('button', { name: '返回' }).click()
  await panel.getByRole('button', { name: '继续编辑草稿' }).click()
  await expect(panel.getByRole('textbox', { name: '线宽' })).toHaveValue('invalid')
  await panel.getByRole('button', { name: '返回' }).click()
  await expect(panel.getByRole('button', { name: '车站样式', exact: true })).toHaveCount(0)
  await panel.getByRole('button', { name: '继续编辑草稿' }).click()
  await expect(panel.getByRole('textbox', { name: '线宽' })).toHaveValue('invalid')
  await panel.getByRole('textbox', { name: '线宽' }).fill('14')
  await panel.getByRole('button', { name: '保存样式' }).click()
  await expect(panel.getByRole('button', { name: '编辑已有' })).toBeEnabled()
  await expect(title(page)).toContainText('*')
})

test('station creation offers existing styles without a draft editor', async ({ page }) => {
  await start(page)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '车站', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await expect(panel.getByRole('combobox', { name: '车站样式' })).toBeVisible()
  await expect(panel.getByRole('button', { name: '新建站点样式' })).toHaveCount(0)
  await expect(panel.locator('.style-select-thumb > svg')).toBeVisible()
  await expect(undo(page)).toBeDisabled()
})

test('file menu clears its hover highlight when the pointer leaves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  await button(page, '文件').click()
  const dropdown = page.locator('.top-bar .vl-dropdown-menu')
  const item = dropdown.getByRole('menuitem').first()
  const highlight = dropdown.locator('.vl-dropdown-hover-pill')
  await item.hover()
  await expect(highlight).toBeVisible()
  await expect(item).toHaveCSS('animation-name', 'none')
  await page.mouse.move(1, 1)
  await expect(highlight).toBeHidden()
})

test('workspace mode keeps the selected color block distinct from keyboard focus', async ({ page }) => {
  await start(page)
  const selectedBackground = await page.evaluate(() => {
    const swatch = document.createElement('span')
    swatch.style.backgroundColor = 'var(--accent-primary-soft)'
    document.body.append(swatch)
    const color = getComputedStyle(swatch).backgroundColor
    swatch.remove()
    return color
  })
  const picker = page.getByRole('combobox', { name: '工作模式' })
  await picker.press('Enter')
  const list = page.locator('.workspace-mode').getByRole('listbox')
  const selected = list.getByRole('option', { name: '编辑模式' })
  const browse = list.getByRole('option', { name: '浏览模式' })
  await expect(selected).toHaveAttribute('aria-selected', 'true')
  await expect(selected.locator('.vl-opt-check')).toBeHidden()
  const band = list.locator('.vl-select-hover-band')
  await expect(band).toHaveCSS('border-radius', await selected.evaluate(el => getComputedStyle(el).borderRadius))
  await expect(selected).toHaveCSS('background-color', selectedBackground)
  await expect(browse).toHaveCSS('border-top-left-radius', '0px')
  expect(await selected.evaluate(element => parseFloat(getComputedStyle(element).borderTopLeftRadius)))
    .toBeGreaterThanOrEqual((await selected.boundingBox())!.height / 2 - 0.01)

  await picker.press('ArrowDown')
  await expect(browse).toHaveClass(/highlighted/)
  await expect(browse).toHaveCSS('outline-style', 'solid')
  await expect(browse).toHaveAttribute('aria-selected', 'false')
  await expect(selected).toHaveCSS('background-color', selectedBackground)
  await picker.press('Escape')
  await expect(picker).toHaveAttribute('aria-expanded', 'false')
  await expect(picker).toHaveText('编辑模式')

  await picker.press('Enter')
  await picker.press('ArrowDown')
  await picker.press('Enter')
  await expect(picker).toHaveText('浏览模式')
  await expect(picker).toBeFocused()
})

test('workspace mode leaves the document revision alone', async ({ page }) => {
  await start(page)
  await chooseMode(page, '浏览模式')
  await expect(page.locator('.editor-tool-rail').filter({ visible: true })).toHaveCount(0)
  await expect(page.locator('.panel-stack')).toBeHidden()
  await chooseMode(page, '编辑模式')
  await expect(page.locator('.inspector-panel')).toBeVisible()
  await expect(title(page)).not.toContainText('*')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('railx.workspaceMode'))).toBe('edit')
})

test('worker route form reports whole-map mileage availability and returns a route', async ({ page }) => {
  await start(page)
  await button(page, '工具箱').click()
  await button(page, '路线查询').click()
  const panel = page.locator('.toolbox-panel')
  await panel.getByRole('textbox', { name: '起点（站名或编号）' }).fill('秋洲')
  await panel.getByRole('textbox', { name: '终点（站名或编号）' }).fill('河岸')
  await expect(panel.getByText(/实际里程不可用/)).toBeVisible()
  await panel.getByRole('button', { name: '查询路线', exact: true }).click({ delay: 45 })
  await expect(panel.getByRole('button', { name: '显示路线' })).toBeEnabled()
  await expect(panel.locator('.tool-output').first()).toContainText('河岸')
  await panel.getByRole('button', { name: '关闭' }).click()
  await button(page, '工具箱').click()
  await expect(panel.getByRole('textbox', { name: '起点（站名或编号）' })).toHaveValue('秋洲')
  await expect(title(page)).not.toContainText('*')
})

test('320px touch tools, property sheet and long press work', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    const dock = page.locator('.editor-mobile-dock')
    await expect(dock).toBeInViewport()
    const projection = button(page, '2.5D 视图')
    const viewAngle = button(page, '视角')
    await expect(projection).toHaveAttribute('aria-pressed', 'false')
    await viewAngle.tap()
    const angles = page.locator('.angle-controls')
    await expect(angles.getByRole('slider', { name: '旋转角度' })).toBeEnabled()
    await expect(angles.getByRole('slider', { name: '俯仰角' })).toHaveCount(0)
    await expect(angles.getByRole('button', { name: '重置视角' })).toBeInViewport()
    const viewBar = (await page.locator('.stage-bottom-bar').boundingBox())!
    const anglePanel = (await angles.boundingBox())!
    expect(anglePanel.y + anglePanel.height).toBeLessThanOrEqual(viewBar.y)
    await projection.tap()
    await expect(angles.getByRole('slider', { name: '俯仰角' })).toBeEnabled()
    await projection.tap()
    await expect(viewAngle).toBeInViewport()
    await dock.getByRole('button', { name: '工具', exact: true }).tap()
    const drawer = page.locator('.drawer-content')
    await expect(drawer).toBeInViewport({ ratio: .999 })
    const station = drawer.getByRole('button', { name: '车站', exact: true })
    await expect(station).toBeInViewport({ ratio: .99 })
    const cdp = await context.newCDPSession(page)
    const stationButton = (await station.boundingBox())!
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{
      x: stationButton.x + stationButton.width / 2, y: stationButton.y + stationButton.height / 2,
    }] })
    await page.waitForTimeout(60)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(canvas(page)).toBeInViewport({ ratio: .98 })
    const pos = await position(page, .66, .62)
    await page.touchscreen.tap(pos.x, pos.y)
    const primaryName = page.locator('.inline-editor').getByRole('textbox', { name: '主站名' })
    await expect(primaryName).toBeFocused()
    await primaryName.fill('触屏\n车站')
    await page.locator('.inline-editor').getByRole('button', { name: '保存' }).tap()
    await expect(primaryName).toBeHidden()
    const properties = dock.getByRole('button', { name: '属性', exact: true })
    await properties.tap()
    await expect(properties).toHaveAttribute('aria-current', 'page')
    const sheet = page.locator('.editor-sheet')
    await expect(sheet.getByText('触屏 车站', { exact: true })).toBeInViewport()
    await sheet.getByRole('button', { name: '关闭', exact: true }).tap()
    await expect(sheet).toBeHidden()
    const p = await position(page, .61, .38)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] })
    await expect(menu(page, '添加注释')).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await menu(page, '添加注释').tap()
    await expect(page.locator('.note-card')).toBeVisible()
    await page.setViewportSize({ width: 800, height: 390 })
    await expect(page.locator('.stage-bottom-bar')).toBeVisible()
    await expect(title(page)).toContainText('*')
    await properties.tap()
    const landscapeInspector = page.locator('.side-right .inspector-panel')
    await expect(landscapeInspector.getByRole('button', { name: '关闭', exact: true })).toBeInViewport()
    await page.evaluate(() => window.dispatchEvent(new Event('valance:back')))
    await expect(properties).not.toHaveAttribute('aria-current', 'page')

    await button(page, '文件').tap()
    await menu(page, '浏览模式').tap()
    await expect(dock).toHaveCount(0)
    await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'browse')
    await button(page, '文件').tap()
    await menu(page, '编辑模式').tap()
    await expect(dock).toBeInViewport()
  } finally { await context.close() }
})

test('390px touch users can fit the map and draw after closing the tool drawer', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await page.addInitScript(() => {
      localStorage.setItem('railx.snap', JSON.stringify({
        station: false, node: false, alignment: false, parallel: false, length: false, grid: false,
      }))
    })
    await start(page)
    const zoom = page.locator('.zoom-readout')
    const initialZoom = await zoom.innerText()
    await button(page, '放大').tap()
    await expect(zoom).not.toHaveText(initialZoom)
    await button(page, '显示全图').tap()
    await expect(zoom).toHaveText(initialZoom)

    const dock = page.locator('.editor-mobile-dock')
    await dock.getByRole('button', { name: '工具', exact: true }).tap()
    await page.locator('.drawer-content').getByRole('button', { name: '绘线', exact: true }).tap()
    await expect(canvas(page)).toBeInViewport({ ratio: .99 })
    const first = await position(page, .24, .44)
    await page.touchscreen.tap(first.x, first.y)
    const pointType = button(page, '绘线时放置控制点')
    await pointType.tap()
    await expect(pointType).toHaveAttribute('aria-pressed', 'true')
    const bend = await position(page, .47, .58)
    await page.touchscreen.tap(bend.x, bend.y)
    await pointType.tap()
    await expect(pointType).toHaveAttribute('aria-pressed', 'false')
    const end = await position(page, .72, .46)
    const cdp = await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [bend] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.locator('.draft-length')).toHaveText(/^\d+\.\d$/)
    await button(page, '完成绘线').tap()
    await expect(undo(page)).toBeEnabled()
    await expect(title(page)).toContainText('*')
    await dock.getByRole('button', { name: '内容', exact: true }).tap()
    const line = page.locator('.object-results > li').filter({ has: page.locator('.outline-name.is-active') })
    await line.locator('.outline-expand').tap()
    const points = line.locator('.line-node-name')
    await expect(points).toHaveCount(3)
    await expect(points.first()).toBeInViewport()
    await expect(points.nth(1)).toHaveText(/^节点/)
  } finally { await context.close() }
})

test('large JSON imports use the worker while drawing a shape commits locally', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  const workers: string[] = []
  page.on('worker', worker => workers.push(worker.url()))
  await page.addInitScript(() => {
    localStorage.setItem('railx.exp.precisionZoom', '0')
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (data: unknown, transfer?: Transferable[]) {
      const message = data as { editorEdit?: string; file?: Blob; bytes?: Uint8Array }
      if (message?.editorEdit) document.documentElement.dataset.workerEdit = JSON.parse(message.editorEdit).op
      if (message?.bytes) document.documentElement.dataset.workerLoad = String(message.bytes.byteLength)
      if (message?.file instanceof File) {
        document.documentElement.dataset.workerFile = String(message.file.size)
        // Give the loading screen a deterministic worker wait.
        setTimeout(() => post.call(this, data, transfer ?? []), 600)
        return
      }
      return post.call(this, data, transfer ?? [])
    }
  })
  await start(page)
  const bytes = Buffer.from(JSON.stringify(benchmarkProject(5200)))
  expect(bytes.length).toBeGreaterThan(256 * 1024)
  await page.locator('[data-testid="open-project"]').setInputFiles({ name: 'large.railx', mimeType: 'application/json', buffer: bytes })
  await expect(page.locator('.stage-loading')).toContainText('正在校验地图文件…')
  await expect(page.getByRole('progressbar', { name: '正在校验地图文件…' })).toBeVisible()
  await expect(canvas(page)).toBeHidden()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: '搜索全图' })).toHaveCount(0)
  await expect(titleInput(page)).toHaveValue('性能测试图')
  await expect.poll(() => workers.some(url => url.includes('prepare-worker'))).toBeTruthy()
  await expect(page.locator('html')).toHaveAttribute('data-worker-file', String(bytes.length))
  await expect(page.locator('html')).not.toHaveAttribute('data-worker-load', /./)
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  const shape = button(page, '形状')
  await shape.click({ delay: 45 })
  await expect(shape).toHaveAttribute('aria-pressed', 'true')
  const a = await position(page, .5, .6)
  const b = await position(page, .71, .75)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 10 })
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  await expect(page.locator('html')).not.toHaveAttribute('data-worker-edit', 'shape')
  await expect(title(page)).toContainText('*')
  await page.getByTestId('open-project').setInputFiles({
    name: 'invalid.railx', mimeType: 'application/json', buffer: Buffer.from('{"incomplete":'),
  })
  await page.getByRole('dialog', { name: '地图有未保存的修改，继续？' }).getByRole('button', { name: '继续', exact: true }).click()
  await expect(page.locator('.stage-error-alert')).toBeVisible()
  await expect(canvas(page)).toBeVisible()
  await expect(titleInput(page)).toHaveValue('性能测试图')
  await expect(title(page)).toContainText('*')
  await expect(undo(page)).toBeEnabled()
})

test('the naming tools generate and preview current station names for a selected line', async ({ page }) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (data: {
      tool?: string;
      payload?: { project?: unknown; inputs?: { existingNames?: unknown } };
    }, ...args: [Transferable[]]) {
      if (data.tool === 'placeNames' && data.payload) {
        const request = data.payload
        document.documentElement.dataset.namingPayload = String(request.project === undefined && Array.isArray(request.inputs?.existingNames))
      }
      return post.call(this, data, ...args)
    }
  })
  await start(page)
  await openCanvasFixture(page, 'Naming tools', {
    nodes: [
      { id: 1, name: 'Alpha', secondaryName: 'Keep Alpha', station: true, position: [0, 0] },
      { id: 2, name: 'Beta', secondaryName: 'Keep Beta', station: true, position: [100, 0] },
      { id: 3, name: 'Locked', station: true, locked: true, position: [200, 0] },
      { id: 4, name: '重庆／江北', secondaryName: 'Old', station: true, position: [100, 100] },
    ],
    paths: [{ id: 5, name: 'Named route', nodeIds: [1, 2, 3] }],
  })
  const toolbox = page.locator('.toolbox-panel')
  const findObject = async (name: string) => {
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox', { name: '搜索对象' }).fill(name)
    await page.getByRole('option').filter({ hasText: name }).first().click()
  }
  await button(page, '工具箱').click()
  await button(page, '地名生成').click()
  await toolbox.getByRole('spinbutton', { name: '生成数量' }).fill('7')
  await button(page, '生成地名').click()
  await expect(toolbox.locator('.name-results li')).toHaveCount(7)
  await expect(page.locator('html')).toHaveAttribute('data-naming-payload', 'true')
  await expect(undo(page)).toBeDisabled()

  await findObject('Named route')
  await toolbox.getByRole('combobox', { name: '语言', exact: true }).click()
  await page.getByRole('option', { name: '仅中文', exact: true }).click()
  await toolbox.getByRole('button', { name: '为所选车站命名 · 2' }).click()
  await expect(undo(page)).toBeEnabled()
  const generated = (await savedProject(page)).nodes!
  for (const [index, previous] of ['Alpha', 'Beta'].entries()) {
    expect(generated[index].name).toMatch(/\p{Script=Han}/u)
    expect(generated[index].secondaryName).toBe('Keep ' + previous)
  }
  expect(generated[2].name).toBe('Locked')

  await toolbox.getByRole('button', { name: '返回' }).click()
  await button(page, '站名拼音').click()
  await toolbox.getByRole('button', { name: '预览 · 2' }).click()
  await expect(toolbox.locator('.tool-output').first()).toContainText('将修改 2 个副站名')
  await button(page, '应用副站名').click()
  const applied = (await savedProject(page)).nodes!
  expect(applied[0].name).toBe(generated[0].name)
  expect(applied[0].secondaryName).not.toBe('Keep Alpha')
  expect(applied[1].secondaryName).not.toBe('Keep Beta')
  expect(applied[3].secondaryName).toBe('Old')
  await undo(page).click()
  expect((await savedProject(page)).nodes).toEqual(generated)

  await findObject('重庆／江北')
  await toolbox.getByRole('button', { name: '预览 · 1' }).click()
  await expect(toolbox.getByText(/Chongqing\/jiangbei/)).toBeVisible()
  await button(page, '应用副站名').click()
  expect((await savedProject(page)).nodes?.find(node => node.id === 4)?.secondaryName).toBe('Chongqing/jiangbei')
})

test('a large RAILX loads in parts and deletes annotations and lines without replacing the scene', async ({ page }) => {
  await start(page)
  const result = await page.evaluate(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(new URL('map.js', base).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false, prepareFileThreshold: 1024 })
    try {
      await map.loadProject({
        schema: 'railx.project', version: 4, metadata: { name: 'Native large edit' },
        settings: { automaticStationClusters: false },
        nodes: Array.from({ length: 5400 }, (_, i) => ({
          id: i + 1, station: true, name: 'Test station ' + i, position: [i % 95 * 42, Math.floor(i / 95) * 42],
        })),
        paths: [
          { id: 6000, name: 'Delete this line', nodeIds: [1, 2, 3, 4] },
          { id: 6001, name: 'Shared line', nodeIds: [4, 6, 7] },
        ],
        pathOverrides: [{ id: 6002, pathId: 6000, startNodeId: 2, endNodeId: 4, color: '#007f60' }],
        annotations: [
          { id: 6003, text: 'Independent', position: [100, 110] },
          { id: 6004, kind: 'lineBadge', targetId: 6000, position: [150, 110] },
          { id: 6005, text: 'Keep this', position: [150, 180] },
        ],
      })
      const { blob } = await map.save({ compact: true })
      const counts = { file: 0, parts: 0, serialize: 0, prepare: 0, local: 0, fullHistory: 0 }
      for (const [method, key] of [
        ['prepared_load_start', 'file'], ['prepared_load_append', 'parts'],
        ['project_json', 'serialize'], ['prepared_start', 'prepare'],
      ] as const) {
        const original = SdkEngine.prototype[method]
        SdkEngine.prototype[method] = function (...args: unknown[]) {
          counts[key]++
          return original.apply(this, args)
        }
      }
      const edit = SdkEngine.prototype.editor_edit_local
      SdkEngine.prototype.editor_edit_local = function (source: string) {
        const result = edit.call(this, source)
        if (JSON.parse(source).op === 'deleteSelection' && result) counts.local++
        return result
      }
      const history = SdkEngine.prototype.history_start
      SdkEngine.prototype.history_start = function (redo: boolean) {
        const local = history.call(this, redo)
        if (!local) counts.fullHistory++
        return local
      }
      await map.load(blob)
      map.setCenter([160, 120], 1)
      const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await frame()
      const scene = host.querySelector('.railability-map')!.shadowRoot!.querySelector('canvas#mapCanvas')!
      let resets = 0
      const observer = new MutationObserver(records => { resets += records.length })
      observer.observe(scene, { attributeFilter: ['width'] })
      const text = { collection: 'annotations', id: 6003 } as const
      const line = { collection: 'paths', id: 6000 } as const
      const section = { collection: 'pathOverrides', id: 6002 } as const
      const badge = { collection: 'annotations', id: 6004 } as const
      const node = (id: number) => map.get({ collection: 'nodes', id })
      const present = () => [!!map.get(text), !!map.get(line), !!map.get(section), !!map.get(badge), !!node(1), !!node(4)]
      await map.editWithTool({ op: 'deleteSelection', targets: [text] })
      await frame()
      const afterText = present()
      const textResets = resets
      await map.editWithTool({ op: 'deleteSelection', targets: [line] })
      const afterLine = present()
      await map.undo()
      const afterUndo = present()
      await map.redo()
      const afterRedo = present()
      return { counts, size: blob.size, textResets, afterText, afterLine, afterUndo, afterRedo,
        other: map.get({ collection: 'paths', id: 6001 })?.nodeIds }
    } finally { map.destroy(); host.remove() }
  })
  expect(result.size).toBeGreaterThan(1024)
  expect(result.counts.parts).toBeGreaterThan(20)
  expect(result.counts).toMatchObject({ file: 1, serialize: 0, prepare: 0, local: 2, fullHistory: 0 })
  expect(result.textResets).toBe(0)
  expect(result.afterText).toEqual([false, true, true, true, true, true])
  expect(result.afterLine).toEqual([false, false, false, false, false, true])
  expect(result.afterUndo).toEqual(result.afterText)
  expect(result.afterRedo).toEqual(result.afterLine)
  expect(result.other).toEqual([4, 6, 7])
})

test('dense edge labels share canvases and a local deletion keeps unrelated edge tiles', async ({ page }) => {
  await start(page)
  const result = await page.evaluate(async () => {
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(new URL('railability/map.js', document.baseURI).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;width:1000px;height:660px;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false, background: false })
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    try {
      map.setCenter([0, 0], 1)
      await frame()
      const [left, top, right, bottom] = map.getEditorRenderStats()!.sceneBounds
      await map.loadProject({
        schema: 'railx.project', version: 4,
        annotations: Array.from({ length: 480 }, (_, i) => ({
          id: i + 1, text: 'Boundary label ' + (i + 1),
          position: [i < 240 ? right - 6 : left + 6, top + 24 + (i % 240) * (bottom - top - 48) / 240],
        })),
      }, { fit: false })
      await frame()
      const root = host.querySelector('.railability-map')!.shadowRoot!
      const tiles = () => [...root.querySelectorAll<HTMLCanvasElement>('.rail-map-edge-labels canvas')]
      const before = tiles()
      const painted = before.some(canvas => canvas.getContext('2d')!
        .getImageData(0, 0, canvas.width, canvas.height).data.some((byte, i) => i % 4 === 3 && byte > 0))
      await map.editWithTool({ op: 'deleteSelection', targets: [{ collection: 'annotations', id: 100 }] })
      await frame()
      return { tiles: before.length, painted, retained: before.filter(tile => tile.isConnected).length,
        replaced: tiles().filter(tile => !before.includes(tile)).length }
    } finally { map.destroy(); host.remove() }
  })
  expect(result.painted).toBeTruthy()
  expect(result.tiles).toBeLessThan(32)
  expect(result.retained).toBeGreaterThan(0)
  expect(result.replaced).toBeGreaterThan(0)
})

test('a basemap can be unlocked for calibration without changing project theme colors', async ({ page }) => {
  await start(page)
  await page.locator('.title-actions').getByRole('button', { name: '编辑', exact: true }).click()
  await menu(page, '底图管理').click()
  const file = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a70sAAAAASUVORK5CYII=', 'base64')
  const dialog = page.getByRole('dialog', { name: '底图管理' })
  const chooser = page.waitForEvent('filechooser')
  await dialog.getByRole('button', { name: '添加底图' }).click()
  await (await chooser).setFiles({ name: 'Base.png', mimeType: 'image/png', buffer: file })
  await expect(dialog.getByRole('button', { name: '替换' })).toBeDisabled()
  await dialog.getByRole('button', { name: '解锁' }).click()
  await expect(dialog.getByRole('button', { name: '替换' })).toBeEnabled()
  await dialog.getByRole('button', { name: 'Base.png' }).click()
  const scale = page.locator('.basemap-scale').getByRole('textbox', { name: '底图比例 %' })
  await expect(scale).toBeVisible()
  await scale.fill('150')
  await scale.press('Enter')
  const saved = await savedProject(page)
  expect(saved.annotations?.find(annotation => annotation.basemap)?.image).toMatchObject({ width: 1.5, height: 1.5 })
})

test('drawing shows a live segment length, Backspace removes one point, and double-click commits once', async ({ page }) => {
  await start(page)
  await page.keyboard.press('l')
  const bar = page.locator('.draft-bar')
  await expect(bar).toBeVisible()
  await clickMap(page, .25, .64)
  const cursor = await position(page, .65, .72)
  await page.mouse.move(cursor.x, cursor.y, { steps: 8 })
  await expect(bar.locator('.draft-length')).toHaveText(/^\d+\.\d$/)
  const endpoint = await position(page, .25, .64)
  await page.mouse.move(endpoint.x, endpoint.y)
  await page.mouse.down()
  await page.mouse.move(cursor.x, cursor.y, { steps: 8 })
  await page.mouse.up()
  await expect(button(page, '完成绘线')).toBeEnabled()
  await page.keyboard.press('Backspace')
  await expect(button(page, '完成绘线')).toBeDisabled()
  await page.mouse.dblclick(cursor.x, cursor.y)
  await expect(bar).toBeHidden()
  await expect(page.locator('.content-panel .object-results .outline-name')).toHaveCount(2)
  await undo(page).click()
  await expect(page.locator('.content-panel .object-results .outline-name')).toHaveCount(1)
})

test('multiline station names commit in one undo step', async ({ page }) => {
  await start(page)
  await page.keyboard.press('s')
  await clickMap(page, .73, .67)
  const form = page.locator('.inline-editor')
  const main = form.getByRole('textbox', { name: '主站名' })
  const secondary = form.getByRole('textbox', { name: '副站名' })
  await main.fill('双语')
  await main.press('End')
  await main.press('Enter')
  await page.keyboard.insertText('车站')
  await expect(main).toHaveValue('双语\n车站')
  await secondary.fill('Bilingual')
  await secondary.press('End')
  await secondary.press('Enter')
  await page.keyboard.insertText('Station')
  await expect(secondary).toHaveValue('Bilingual\nStation')
  await secondary.press('Control+Enter')
  await expect(form).toHaveCount(0)
  expect((await savedProject(page)).nodes).toContainEqual(expect.objectContaining({
    name: '双语\n车站', secondaryName: 'Bilingual\nStation',
  }))
  async function find(text: string) {
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: '搜索全图' })
    await search.getByRole('combobox', { name: '搜索对象' }).fill(text)
    return search
  }
  await expect((await find('Bilingual')).getByRole('option', { name: '双语 车站' })).toBeVisible()
  await page.keyboard.press('Escape')
  await undo(page).click()
  await expect((await find('Bilingual')).getByText('没有匹配对象')).toBeVisible()
  await page.keyboard.press('Escape')
  await redo(page).click()
  await expect((await find('车站')).getByRole('option', { name: '双语 车站' })).toBeVisible()
})

test('station properties detach only the chosen line, including on a loop', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '所属线路测试', {
    nodes: [
      { id: 1, station: true, name: '换乘站', position: [100, 100] },
      { id: 2, station: true, name: '环线北', position: [250, 100] },
      { id: 3, station: true, name: '环线南', position: [250, 250] },
      { id: 4, station: true, name: '支线末站', position: [100, 300] },
    ],
    paths: [
      { id: 10, name: '环线', nodeIds: [1, 2, 3, 1] },
      { id: 11, name: '支线', nodeIds: [1, 4], visible: false },
    ],
  })
  const content = page.locator('.content-panel')
  const station = content.getByRole('button', { name: '换乘站', exact: true })
  await expect(async () => {
    await content.locator(".cat-primary-grid").getByRole("button", { name: /车站/ }).click()
    await expect(station).toBeVisible({ timeout: 800 })
  }).toPass({ timeout: 5000 })
  await station.click()
  const inspector = page.locator('.inspector-panel')
  const membership = inspector.getByRole('button', { name: /^所属线路/ })
  await membership.click()
  const section = membership.locator('..')
  await expect(section.locator('.vl-collapse')).not.toHaveClass(/is-animating/)
  const gap = await section.evaluate(el => {
    const header = el.querySelector('.vl-accordion-head')!
    const firstLine = el.querySelector('.outline-row')!
    return firstLine.getBoundingClientRect().top - header.getBoundingClientRect().bottom
  })
  expect(gap).toBeGreaterThanOrEqual(0)
  const detach = inspector.getByRole('button', { name: '从 环线 脱离' })
  await expect(detach).toHaveCount(1)
  await expect(inspector.getByRole('button', { name: '从 支线 脱离' })).toBeVisible()
  await inspector.getByRole('button', { name: '环线', exact: true }).click()
  await expect(inspector.getByRole('button', { name: '整线编号', exact: true })).toBeVisible()
  await station.click()
  await membership.click()
  await detach.click()
  await expect(detach).toHaveCount(0)
  await expect(inspector.getByRole('button', { name: '从 支线 脱离' })).toBeVisible()
  await undo(page).click()
  await expect(detach).toBeVisible()
  await redo(page).click()
  await expect(detach).toHaveCount(0)
  const project = await savedProject(page)
  expect(project.nodes?.some(node => node.id === 1)).toBe(true)
  expect(project.paths?.find(path => path.id === 10)?.nodeIds).toEqual([2, 3])
  expect(project.paths?.find(path => path.id === 11)?.nodeIds).toEqual([1, 4])
})

test('large-map station detach skips full-project preparation and restores through history', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '大型脱离线路测试', {
    nodes: Array.from({ length: 5200 }, (_, i) => ({
      id: i + 1, name: i === 1 ? '大型换乘站' : 'Station ' + i, station: true,
      position: [(i % 100) * 80, Math.floor(i / 100) * 80],
    })),
    paths: [
      { id: 6001, name: '测试主线', nodeIds: [1, 2, 3] },
      { id: 6002, name: '测试支线', nodeIds: [2, 4] },
    ],
    pathOverrides: [
      { id: 6003, pathId: 6001, startNodeId: 1, endNodeId: 2, color: '#bb0033' },
      { id: 6004, pathId: 6002, startNodeId: 2, endNodeId: 4, color: '#3000bb' },
    ],
  })
  const reads = await page.evaluateHandle(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const counts = { serialization: 0, preparation: 0, fullHistory: 0 }
    for (const [method, key] of [['project_json', 'serialization'], ['prepared_start', 'preparation']] as const) {
      const original = SdkEngine.prototype[method]
      SdkEngine.prototype[method] = function (...args: unknown[]) {
        counts[key]++
        return original.apply(this, args)
      }
    }
    const history = SdkEngine.prototype.history_start
    SdkEngine.prototype.history_start = function (redo: boolean) {
      const local = history.call(this, redo)
      if (!local) counts.fullHistory++
      return local
    }
    return counts
  })
  const content = page.locator('.content-panel')
  await content.locator('.cat-primary-grid').getByRole('button', { name: /车站/ }).click()
  await content.getByRole('button', { name: '大型换乘站', exact: true }).click()
  await page.getByRole('button', { name: /^所属线路\s*2$/ }).click()
  const detach = button(page, '从 测试主线 脱离')
  await detach.click()
  await expect(detach).toHaveCount(0)
  await expect(button(page, '从 测试支线 脱离')).toBeVisible()
  await undo(page).click()
  await expect(detach).toBeVisible()
  await redo(page).click()
  await expect(detach).toHaveCount(0)
  expect(await reads.jsonValue()).toEqual({ serialization: 0, preparation: 0, fullHistory: 0 })
  expect((await savedProject(page)).pathOverrides).toEqual([expect.objectContaining({ id: 6004 })])
  await reads.dispose()
})

test('deleting a shared node on a long line keeps the local transaction and restores its topology', async ({ page }) => {
  await start(page)
  const line = Array.from({ length: 3100 }, (_, i) => i + 1)
  await openCanvasFixture(page, '长线路删除节点', {
    settings: { automaticStationClusters: false },
    nodes: Array.from({ length: 5200 }, (_, i) => ({
      id: i + 1, name: i === 1 ? '待删除车站' : 'Station ' + i, station: true,
      position: [(i % 200) * 80, Math.floor(i / 200) * 80],
    })),
    paths: [
      { id: 6001, name: '长线路', nodeIds: line, geometry: { kind: 'polyline' } },
      { id: 6002, name: '支线', nodeIds: [3101, 2, 3102], geometry: { kind: 'polyline' } },
    ],
    pathOverrides: [
      { id: 6003, pathId: 6001, startNodeId: 1, endNodeId: 2, color: '#bb0033' },
      { id: 6004, pathId: 6002, startNodeId: 2, endNodeId: 3102, color: '#3000bb' },
      { id: 6005, pathId: 6001, startNodeId: 12, endNodeId: 31, color: '#00bb33' },
    ],
  })
  const counts = await page.evaluateHandle(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const counts = { serialization: 0, preparation: 0, deletion: 0, fullHistory: 0 }
    for (const [method, key] of [['project_json', 'serialization'], ['prepared_start', 'preparation']] as const) {
      const original = SdkEngine.prototype[method]
      SdkEngine.prototype[method] = function (...args: unknown[]) {
        counts[key]++
        return original.apply(this, args)
      }
    }
    const edit = SdkEngine.prototype.editor_edit_local
    SdkEngine.prototype.editor_edit_local = function (source: string) {
      const result = edit.call(this, source)
      if (JSON.parse(source).op === 'deleteSelection' && result) counts.deletion++
      return result
    }
    const history = SdkEngine.prototype.history_start
    SdkEngine.prototype.history_start = function (redo: boolean) {
      const local = history.call(this, redo)
      if (!local) counts.fullHistory++
      return local
    }
    return counts
  })
  const content = page.locator('.content-panel')
  await content.locator('.cat-primary-grid').getByRole('button', { name: /车站/ }).click()
  const station = content.getByRole('button', { name: '待删除车站', exact: true })
  await station.click()
  await page.keyboard.press('Delete')
  await expect(station).toHaveCount(0)
  expect(await counts.jsonValue()).toEqual({ serialization: 0, preparation: 0, deletion: 1, fullHistory: 0 })
  const deleted = await savedProject(page)
  expect(deleted.paths?.map(path => path.nodeIds)).toEqual([line.filter(id => id !== 2), [3101, 3102]])
  expect(deleted.pathOverrides).toEqual([expect.objectContaining({ id: 6005 })])
  await undo(page).press('Enter', { delay: 45 })
  await expect(station).toBeVisible()
  const restored = await savedProject(page)
  expect(restored.paths).toEqual([
    expect.objectContaining({ nodeIds: line, vertexIds: line }),
    expect.objectContaining({ nodeIds: [3101, 2, 3102], vertexIds: [1, 2, 3] }),
  ])
  expect(restored.pathOverrides?.map(section => section.id)).toEqual([6003, 6004, 6005])
  await redo(page).press('Enter', { delay: 45 })
  await expect(station).toHaveCount(0)
  expect((await counts.jsonValue()).fullHistory).toBe(0)
  expect((await savedProject(page)).pathOverrides).toEqual(deleted.pathOverrides)
  await counts.dispose()
})

test('typing a station name previews both labels without editing history', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '站名预览测试', {
    nodes: [
      { id: 1, station: true, name: 'Original', secondaryName: 'Original subtitle', position: [100, 100] },
      { id: 2, station: true, name: 'End', position: [300, 100] },
    ],
    paths: [{ id: 3, name: 'Preview line', nodeIds: [1, 2] }],
  })
  const content = page.locator('.content-panel')
  await content.locator('.cat-primary-grid').getByRole('button', { name: /车站/ }).click()
  const result = content.getByRole('button', { name: 'Original', exact: true })
  await result.click()
  const painted = await page.evaluateHandle(() => {
    const labels = new Set<string>()
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) labels.add(args[0])
      original.apply(this, args)
    }
    return labels
  })
  await page.locator('.map-host .surface').focus()
  await page.keyboard.press('Enter')
  const form = page.locator('.inline-editor')
  const main = form.getByRole('textbox', { name: '主站名' })
  await main.fill('Draft station\nSecond line')
  await form.getByRole('textbox', { name: '副站名' }).fill('Draft subtitle\nSecond subtitle')
  await expect.poll(() => painted.evaluate(labels => [...labels])).toEqual(expect.arrayContaining([
    'Draft station', 'Second line', 'Draft subtitle', 'Second subtitle',
  ]))
  await expect(result).toBeVisible()
  await expect(undo(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(form).toHaveCount(0)
  expect((await savedProject(page)).nodes?.find(node => node.id === 1)).toMatchObject({ name: 'Original', secondaryName: 'Original subtitle' })
  const property = page.locator('.inspector-panel').getByRole('textbox', { name: '站名', exact: true })
  await property.fill('Station')
  await property.press('End')
  await property.press('Enter')
  await page.keyboard.insertText('Name')
  await expect(property).toHaveValue('Station\nName')
  await expect(undo(page)).toBeDisabled()
  await property.press('Control+Enter')
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes?.find(node => node.id === 1)?.name).toBe('Station\nName')
  await painted.dispose()
})

test('multiline primary station names keep independent secondary labels clear in preview and SVG', async ({ page }) => {
  await start(page)
  const labelLayout = {
    main: { offset: [0, 0], anchor: [0, 1], size: 24, lineHeight: 28 },
    secondary: { offset: [0, 28], anchor: [0, 1], size: 16, lineHeight: 19 },
  }
  await openCanvasFixture(page, '主副站名间距', {
    nodes: [{ id: 1, station: true, name: 'Primary', secondaryName: 'Secondary', position: [100, 100], labelLayout }],
  })
  const content = page.locator('.content-panel')
  await content.locator('.cat-primary-grid').getByRole('button', { name: /车站/ }).click()
  await content.getByRole('button', { name: 'Primary', exact: true }).click()
  const painted = await page.evaluateHandle(() => {
    const labels = new Map<string, [top: number, bottom: number]>()
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) {
        const [text, x, y] = args
        const metrics = this.measureText(text)
        const transform = this.getTransform()
        labels.set(text, [
          transform.transformPoint({ x, y: y - metrics.actualBoundingBoxAscent }).y,
          transform.transformPoint({ x, y: y + metrics.actualBoundingBoxDescent }).y,
        ])
      }
      original.apply(this, args)
    }
    return labels
  })
  await page.locator('.map-host .surface').press('Enter')
  const form = page.locator('.inline-editor')
  await form.getByRole('textbox', { name: '主站名' }).fill('Primary\nSecond line')
  await expect.poll(() => painted.evaluate(labels => {
    const main = labels.get('Second line')
    const secondary = labels.get('Secondary')
    return main && secondary ? secondary[0] - main[1] : Number.NEGATIVE_INFINITY
  })).toBeGreaterThan(0)
  await painted.dispose()
  await form.getByRole('button', { name: '保存' }).click()
  await expect(form).toBeHidden()
  expect((await savedProject(page)).nodes?.[0]).toMatchObject({ name: 'Primary\nSecond line', labelLayout })

  await page.keyboard.press('Control+Shift+p')
  const commands = page.getByPlaceholder('搜索编辑命令')
  await commands.fill('导出 SVG')
  await commands.press('Enter')
  const svgDialog = page.getByRole('dialog', { name: '导出 SVG' })
  const download = page.waitForEvent('download')
  await svgDialog.getByRole('button', { name: '导出', exact: true }).click()
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  const svg = await readFile((await (await download).path())!, 'utf8')
  const gap = await page.evaluate(source => {
    const parsed = new DOMParser().parseFromString(source, 'image/svg+xml')
    const image = document.importNode(parsed.documentElement, true)
    image.setAttribute('style', 'position: fixed; left: -10000px; top: 0')
    document.body.append(image)
    try {
      const labels = Array.from(image.querySelectorAll('text'))
      const main = labels.find(label => label.textContent === 'Second line')
      const secondary = labels.find(label => label.textContent === 'Secondary')
      if (!main || !secondary) return null
      const mainBox = main.getBBox()
      const secondaryBox = secondary.getBBox()
      const bottom = new DOMPoint(mainBox.x, mainBox.y + mainBox.height).matrixTransform(main.getCTM()!).y
      const top = new DOMPoint(secondaryBox.x, secondaryBox.y).matrixTransform(secondary.getCTM()!).y
      return top - bottom
    } finally { image.remove() }
  }, svg)
  expect(gap).toBeGreaterThan(0)
})

test('text labels preview inline and in Properties without rebuilding the scene for each input', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '普通文字预览测试', {
    nodes: [{ id: 1, position: [100, 100] }, { id: 2, position: [300, 100] }],
    paths: [{ id: 10, name: 'Preview line', nodeIds: [1, 2] }],
    annotations: [{ id: 20, text: 'Original label', secondaryText: 'Original subtitle', position: [200, 200], rotation: 17 }],
  })
  const content = page.locator('.content-panel')
  await content.locator('.cat-primary-grid').getByRole('button', { name: /^文字/ }).click()
  await content.getByRole('button', { name: 'Original label', exact: true }).click()
  const preview = await page.evaluateHandle(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const state = { labels: [] as string[], changes: 0 }
    const setTarget = SdkEngine.prototype.editor_drag_target
    SdkEngine.prototype.editor_drag_target = function (...args: unknown[]) {
      state.changes++
      return setTarget.apply(this, args)
    }
    const paint = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) state.labels.push(args[0])
      paint.apply(this, args)
    }
    return state
  })
  await page.locator('.map-host .surface').focus()
  await page.keyboard.press('Enter')
  const form = page.locator('.inline-editor')
  const main = form.getByRole('textbox', { name: '主文本' })
  await main.evaluate((input: HTMLInputElement) => {
    for (const value of ['First draft', 'Second draft', 'Final draft']) {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  await form.getByRole('textbox', { name: '副文本' }).fill('Draft subtitle')
  await expect.poll(() => preview.evaluate(state => state.labels)).toEqual(expect.arrayContaining(['Final draft', 'Draft subtitle']))
  expect(await preview.evaluate(state => state.labels)).not.toContain('First draft')
  expect(await preview.evaluate(state => state.changes)).toBe(1)
  await expect(undo(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(form).toHaveCount(0)

  const property = page.locator('.inspector-panel textarea').filter({ visible: true }).first()
  await expect(property).toHaveValue('Original label')
  await property.fill('Properties draft')
  await expect.poll(() => preview.evaluate(state => state.labels.includes('Properties draft'))).toBe(true)
  await expect(undo(page)).toBeDisabled()
  await property.press('Escape')
  await expect(property).toHaveValue('Original label')
  expect((await savedProject(page)).annotations?.find(item => item.id === 20)).toMatchObject({
    text: 'Original label', secondaryText: 'Original subtitle', rotation: 17,
  })
  await preview.dispose()
})

test('inline badge fields show inherited names and save only edited values', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '标识继承测试', {
    nodes: [{ id: 1, position: [100, 100] }, { id: 2, position: [300, 100] }],
    paths: [{ id: 10, name: '继承主名', secondaryName: 'Inherited name', nodeIds: [1, 2] }],
    annotations: [{ id: 20, targetId: 10, position: [200, 200] }],
  })
  const content = page.locator('.content-panel')
  await chooseContentCategory(page, '线路标识')
  await content.locator('.object-results .outline-name').click()
  const form = page.locator('.inline-editor')
  const main = form.getByRole('textbox', { name: '主文本' })
  const secondary = form.getByRole('textbox', { name: '副文本' })
  const edit = async () => {
    await page.locator('.map-host .surface').focus()
    await page.keyboard.press('Enter')
    await expect(main).toHaveValue('继承主名')
    await expect(secondary).toHaveValue('Inherited name')
  }
  await edit()
  await form.getByRole('button', { name: '保存', exact: true }).click()
  await expect(undo(page)).toBeDisabled()
  await edit()
  const drawn = await page.evaluateHandle(() => {
    const labels = new Set<string>()
    const paint = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) labels.add(args[0])
      paint.apply(this, args)
    }
    return labels
  })
  await main.fill('标识专用名称')
  await expect.poll(() => drawn.evaluate(labels => [...labels])).toEqual(expect.arrayContaining(['标识专用名称', 'Inherited name']))
  await main.press('Control+Enter')
  await expect(form).toHaveCount(0)
  const project = await savedProject(page)
  expect(project.annotations?.find(item => item.id === 20)).toMatchObject({ text: '标识专用名称', secondaryText: 'Inherited name' })
  await undo(page).click()
  await edit()
  await drawn.dispose()
})

test('invalid inspector inputs survive search and workspace mode changes without edits', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '属性草稿测试', {
    nodes: [{ id: 1, position: [100, 100] }, { id: 2, position: [300, 100] }],
    paths: [{ id: 10, name: '草稿线路', color: '#123456', nodeIds: [1, 2] }],
  })
  await page.locator('.content-panel').getByRole('button', { name: '草稿线路', exact: true }).click()
  const inspector = page.locator('.inspector-panel')
  const input = inspector.getByRole('textbox', { name: '颜色', exact: true })
  await input.fill('invalid color')
  await input.blur()
  await expect(inspector.getByText('请输入有效的 Hex 颜色')).toBeVisible()
  const search = inspector.getByRole('textbox', { name: '搜索属性', exact: true })
  await search.fill('不匹配的属性')
  await expect(input).toBeHidden()
  await search.clear()
  await expect(input).toHaveValue('invalid color')
  await chooseMode(page, '浏览模式')
  await expect(inspector).toBeHidden()
  await chooseMode(page, '编辑模式')
  await expect(input).toHaveValue('invalid color')
  await expect(inspector.getByText('请输入有效的 Hex 颜色')).toBeVisible()
  await expect(undo(page)).toBeDisabled()
})

test('inline title, visible selection and local navigation controls keep distinct history', async ({ page }) => {
  await start(page)
  await expect(page.locator('.content-panel')).toBeVisible()
  await expect(page.locator('.rail-bar:visible')).toHaveCSS('width', '44px')
  await expect(page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true })).toHaveText('')
  await titleInput(page).fill('改名后的线路图')
  await titleInput(page).press('Enter')
  await expect(titleInput(page)).toHaveValue('改名后的线路图')
  await expect(undo(page)).toBeEnabled()
  await undo(page).click()
  await expect(titleInput(page)).toHaveValue('未命名线路图')

  const zoom = page.locator('.zoom-readout')
  const initial = await zoom.innerText()
  await button(page, '视图书签').click()
  await page.getByRole('textbox', { name: '书签名称' }).fill('初始视图')
  await button(page, '保存书签').click()
  await expect(undo(page)).toBeEnabled()
  await button(page, '放大').click()
  await expect(zoom).not.toHaveText(initial)
  await button(page, '初始视图').click()
  await expect(zoom).toHaveText(initial)
  await page.keyboard.press('Control+z')
  await expect(undo(page)).toBeDisabled()
  await button(page, '视图书签').press('Enter', { delay: 45 })
  await expect(button(page, '初始视图')).toHaveCount(0)
  await button(page, '关闭书签').press('Enter', { delay: 45 })

  await page.keyboard.press('Control+a')
  const status = page.locator('.status-items').first()
  await expect(status).toContainText(/所选对象 · [1-9]/)
  await page.keyboard.press('Control+Shift+d')
  await expect(undo(page)).toBeEnabled()
  await expect(page.locator('.rail-bar:visible')).toHaveCSS('width', '44px')
})

test('content categories show counts and inline layer creation uses the app confirmation dialog', async ({ page }) => {
  await start(page)
  const panel = page.locator('.content-panel')
  await expect(panel.locator('.cat-primary-grid button').first()).toHaveText('线路1')
  await page.locator('.rail-bar:visible').getByRole('button', { name: '图层与方案', exact: true }).click()
  const layersPanel = page.locator('.layers-panel')
  await layersPanel.getByRole('button', { name: '新建图层' }).click()
  await layersPanel.getByRole('textbox', { name: '图层名称' }).fill('新测试层')
  await layersPanel.getByRole('button', { name: '添加', exact: true }).click()
  const row = layersPanel.locator('.layer-row').filter({ hasText: '新测试层' })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: '删除', exact: true }).click()
  const confirmation = page.getByRole('dialog', { name: '删除所选对象？' })
  await expect(confirmation).toContainText('新测试层')
  await confirmation.getByRole('button', { name: '取消' }).click()
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: '删除', exact: true }).click()
  await confirmation.getByRole('button', { name: '删除', exact: true }).click()
  await expect(row).toHaveCount(0)
})

test('many layers count all object categories and refresh after moving a line and undoing', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '多图层统计', {
    mapLayers: Array.from({ length: 12 }, (_, index) => ({ id: 50 + index, name: `计数图层 ${index + 1}` })),
    nodes: [
      { id: 1, position: [0, 0], station: true, name: '默认站' },
      { id: 2, position: [200, 0], station: true, name: '图层车站', mapLayerId: 50 },
    ],
    paths: [{ id: 3, name: '移动这条线路', nodeIds: [1, 2], geometry: { kind: 'polyline' }, mapLayerId: 50 }],
    annotations: [{ id: 4, text: '隐藏文字', position: [100, 100], mapLayerId: 50, visible: false }],
    interchanges: [{ id: 5, nodeIds: [1, 2], mapLayerId: 50 }],
  })
  await page.locator('.object-results').getByRole('button', { name: '移动这条线路', exact: true }).click()
  await page.locator('.rail-bar:visible').getByRole('button', { name: '图层与方案', exact: true }).click()
  const layers = page.locator('.layers-panel')
  const badge = (name: string) => layers.locator('.layer-row').filter({ has: page.getByText(name, { exact: true }) }).locator('.outline-name .vl-badge')
  await expect(badge('默认图层')).toHaveText('1')
  await expect(badge('计数图层 1')).toHaveText('4')
  await expect(badge('计数图层 2')).toHaveText('0')
  await layers.getByRole('combobox', { name: '目标图层' }).click()
  await page.getByRole('option', { name: '计数图层 2', exact: true }).click()
  await layers.getByRole('button', { name: '移入目标图层（1）', exact: true }).click()
  await expect(badge('默认图层')).toHaveText('0')
  await expect(badge('计数图层 1')).toHaveText('1')
  await expect(badge('计数图层 2')).toHaveText('4')
  await undo(page).click()
  await expect(badge('默认图层')).toHaveText('1')
  await expect(badge('计数图层 1')).toHaveText('4')
  await expect(badge('计数图层 2')).toHaveText('0')
})

test('a 1024px workbench keeps the first object and search controls visible', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 680 })
  await start(page)
  const content = page.locator('.content-panel')
  const canvasBounds = (await canvas(page).boundingBox())!
  expect(canvasBounds.width).toBeGreaterThan(600)
  const row = content.locator('.object-results .outline-name').first()
  const listViewport = content.locator('.vl-panel-scroll .vl-csa-viewport')
  const item = (await row.boundingBox())!
  const viewport = (await listViewport.boundingBox())!
  expect(item.y).toBeGreaterThanOrEqual(viewport.y)
  expect(item.y + item.height).toBeLessThanOrEqual(viewport.y + viewport.height)

  const search = content.getByRole('textbox', { name: '搜索对象' })
  await search.fill('找不到的名称')
  await expect(content.getByText('没有匹配对象')).toBeVisible()
  await content.locator('.outline-result-toolbar').getByRole('button', { name: '清除筛选' }).click()
  await expect(search).toHaveValue('')
  await row.click()

  const inspector = page.locator('.inspector-panel')
  const properties = inspector.getByRole('textbox', { name: '搜索属性' })
  await properties.fill('不存在的属性')
  await expect(inspector.getByText('没有匹配的属性')).toBeVisible()
  await inspector.getByRole('button', { name: '清除搜索' }).click()
  await expect(properties).toHaveValue('')

  await page.locator('.rail-bar').getByRole('button', { name: '工具箱' }).click()
  const toolbox = page.locator('.toolbox-panel')
  await toolbox.getByRole('textbox', { name: '搜索工具' }).fill('里程与票价')
  await expect(toolbox.getByRole('button', { name: '里程与票价', exact: true })).toBeVisible()
  await expect(toolbox.getByRole('button', { name: '撤销历史', exact: true })).toHaveCount(0)
})

test('export traps keyboard focus and returns it to the toolbar', async ({ page }) => {
  await start(page)
  const trigger = page.locator('.title-actions').getByRole('button', { name: '导出', exact: true })
  await trigger.press('Enter')
  const dialog = page.getByRole('dialog', { name: '导出', exact: true })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '导出 PNG' }).focus()
  await page.keyboard.press('Tab')
  await expect(dialog.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: '搜索全图' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('touch content shows readable rows and opens secondary actions in a sheet', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await openCanvasFixture(page, '对象列表', {
      nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [200, 0] }],
      paths: [{ id: 3, name: '贯穿城市南北的轨道交通线路', nodeIds: [1, 2] }],
    })
    const dock = page.locator('.editor-mobile-dock')
    await dock.getByRole('button', { name: '内容', exact: true }).tap()
    const content = page.locator('.content-panel')
    const row = content.locator('.object-results .outline-row').first()
    const name = row.getByRole('button', { name: '贯穿城市南北的轨道交通线路', exact: true })
    expect((await name.boundingBox())!.width).toBeGreaterThan(105)
    const actions = row.getByRole('button', { name: /^更多操作/ })
    await actions.tap()
    const sheet = page.getByRole('dialog', { name: '贯穿城市南北的轨道交通线路' })
    await expect(sheet.getByRole('button', { name: '锁定', exact: true })).toBeInViewport()
    await sheet.getByRole('button', { name: '隐藏', exact: true }).tap()
    await expect(sheet).toBeHidden()
    await actions.tap()
    await expect(sheet.getByRole('button', { name: '显示', exact: true })).toBeInViewport()
  } finally { await context.close() }
})

test('line properties are directly editable and the outline opens its stations in route order', async ({ page }) => {
  await start(page)
  const line = page.locator('.object-results .outline-name').first()
  await line.press('Enter', { delay: 45 })
  const inspector = page.locator('.inspector-panel')
  const name = inspector.getByRole('textbox', { name: '线路名称', exact: true })
  await expect(name).toBeInViewport()
  await expect(inspector.getByRole('textbox', { name: '颜色', exact: true })).toBeInViewport()
  await name.fill('河湾线')
  await name.press('Enter')
  await expect(line).toHaveAccessibleName('河湾线')
  await button(page, '沿线车站与节点 · 河湾线').click({ delay: 45 })
  const nodes = page.locator('.line-outline .line-node-name')
  await expect(nodes).toHaveText(['秋洲', '静林', '月峰', '白溪', '河岸'])
  await nodes.nth(1).click({ delay: 45 })
  await expect(inspector.getByRole('textbox', { name: '站名', exact: true })).toHaveValue('静林')
  await undo(page).click({ delay: 45 })
  await expect(line).toHaveAccessibleName('新线路')
  await expect(nodes).toHaveCount(5)
  await expect(undo(page)).toBeDisabled()
})

test('long outline names and open forms fit inside a narrow content panel', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('railx.editorPanelWidths', JSON.stringify({ left: 160, right: 300 })))
  await start(page)
  const panel = page.locator('.content-panel')
  const longName = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(6)
  await page.getByTestId('open-project').setInputFiles({
    name: 'narrow-content.railx', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '窄面板测试' }, canvas: { width: 800, height: 440 },
      nodes: [{ id: 1, name: longName, station: true, position: [0, 0] }, { id: 2, station: true, position: [250, 50] }],
      paths: [{ id: 3, name: longName, nodeIds: [1, 2] }],
      groups: Array.from({ length: 46 }, (_, index) => ({ id: 4 + index, name: longName + index })),
    })),
  })
  await expect(titleInput(page)).toHaveValue('窄面板测试')
  const viewport = panel.locator('.vl-panel-scroll > .vl-csa-viewport')
  const overflow = () => viewport.evaluate(element => element.scrollWidth - element.clientWidth)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '图层与方案', exact: true }).click()
  const layersPanel = page.locator('.layers-panel')
  const layersViewport = layersPanel.locator('.vl-panel-scroll > .vl-csa-viewport')
  const layersOverflow = () => layersViewport.evaluate(element => element.scrollWidth - element.clientWidth)
  await layersPanel.getByRole('button', { name: '新建图层', exact: true }).click()
  await layersPanel.getByRole('button', { name: /^显示方案/ }).click()
  await expect.poll(layersOverflow).toBeLessThanOrEqual(1)
  await layersPanel.getByRole('button', { name: '关闭', exact: true }).click()
  await panel.locator('.outline-expand').click()
  await expect(panel.locator('.line-node-name').first()).toHaveAttribute('title', longName)
  await expect.poll(overflow).toBeLessThanOrEqual(1)

  await chooseContentCategory(page, '分组')
  await panel.getByRole('button', { name: '新建分组', exact: true }).click()
  await expect(panel.getByRole('textbox', { name: '分组名称', exact: true })).toBeVisible()
  await expect.poll(overflow).toBeLessThanOrEqual(1)
  await viewport.evaluate(element => { element.scrollTop = 0 })
  const thumb = panel.locator('.vl-csa-thumb')
  await expect(thumb).toBeVisible()
  const bounds = (await thumb.boundingBox())!
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 90, { steps: 4 })
  await page.mouse.up()
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  const pagination = panel.locator('.vl-pagination')
  await pagination.getByRole('button', { name: '2', exact: true }).click()
  await expect(pagination.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(panel.locator('.object-results > li')).toHaveCount(1)
})

test('drawing a rail line with a right-click control point commits once', async ({ page }) => {
  await start(page)
  await page.keyboard.press('l')
  await clickMap(page, .22, .65)
  const bend = await position(page, .44, .76)
  await page.mouse.click(bend.x, bend.y, { button: 'right' })
  await expect(menu(page, '添加注释')).toHaveCount(0)
  await expect(button(page, '完成绘线')).toBeEnabled()
  await clickMap(page, .71, .71)
  await page.keyboard.press('Enter')
  await expect(undo(page)).toBeEnabled()
  const selected = page.locator('.object-results > li').filter({ has: page.locator('.outline-name.is-active') })
  await selected.locator('.outline-expand').click({ delay: 45 })
  const points = selected.locator('.line-node-name')
  await expect(points).toHaveCount(3)
  await expect(points.nth(0)).toHaveText(/^车站/)
  await expect(points.nth(1)).toHaveText(/^节点/)
  await expect(points.nth(2)).toHaveText(/^车站/)
  await undo(page).click({ delay: 45 })
  await expect(page.locator('.object-results .outline-name')).toHaveCount(1)
  await expect(undo(page)).toBeDisabled()
})

test('keyboard clipboard carries a complete line to another map and leaves text paste native', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await start(page)
  const lines = page.locator('.object-results .outline-name')
  await lines.first().click({ delay: 45 })
  await page.keyboard.press('Control+c')
  await expect(page.getByText('已复制对象', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(async () => {
    const text = await navigator.clipboard.readText()
    return text.includes('railx.clipboard') ? JSON.parse(text).project.paths[0]?.nodeIds.length : 0
  })).toBe(5)
  await expect(undo(page)).toBeDisabled()

  await button(page, '文件').click({ delay: 45 })
  await menu(page, '新建地图').click({ delay: 45 })
  await expect(lines).toHaveCount(0)
  await clickMap(page, .55, .58)
  await page.keyboard.press('Control+v')
  await expect(lines).toHaveCount(1)
  await expect(lines.first()).toHaveAccessibleName('新线路')
  await button(page, '沿线车站与节点 · 新线路').click({ delay: 45 })
  await expect(page.locator('.line-outline .line-node-name')).toHaveText(['秋洲', '静林', '月峰', '白溪', '河岸'])
  await undo(page).click({ delay: 45 })
  await expect(lines).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()

  await page.evaluate(() => navigator.clipboard.writeText('普通文本'))
  await titleInput(page).focus()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Control+v')
  await expect(titleInput(page)).toHaveValue('普通文本')
  await expect(lines).toHaveCount(0)
  await page.keyboard.press('Escape')
})

test('paste in place keeps the copied object coordinates', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { get: () => undefined }))
  await start(page)
  await openCanvasFixture(page, '原位粘贴测试', {
    nodes: [{ id: 1, station: true, name: '原车站', position: [180, 220] }],
  })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('原车站')
  await search.getByRole('option', { name: '原车站' }).press('Enter', { delay: 45 })
  await expect(search).toHaveCount(0)
  await page.keyboard.press('Control+c')
  await expect(page.getByText('已复制对象', { exact: true })).toBeVisible()
  const empty = await position(page, .34, .68)
  await page.mouse.click(empty.x, empty.y, { button: 'right' })
  await menu(page, '原位粘贴').click()
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes?.map(node => node.position)).toEqual([[180, 220], [180, 220]])
})

test('an existing project icon can be placed from Content and shares its SVG resource', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '复用项目图标', {
    icons: [{ id: 1, name: '出入口', width: 32, svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#008866"/></svg>' }],
  })
  const content = page.locator('.content-panel')
  await chooseContentCategory(page, '图标')
  const row = content.locator('.object-results li').filter({ has: button(page, '出入口') })
  await row.getByRole('button', { name: '放置图标', exact: true }).click()
  await clickMap(page, .5, .55)
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  expect(project.annotations).toHaveLength(1)
  expect(project.annotations?.[0].iconId).toBe(1)
  expect(project.icons).toHaveLength(1)
})

test('the builtin icon library places reusable symbols in one undo step', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Built-in symbols', { nodes: [], paths: [] })
  const media = page.locator('.rail-bar:visible').getByRole('button', { name: '图标图片' })
  const library = page.locator('.inspector-panel .builtin-icon-grid')
  await page.locator('.snap-bar-label').click()
  await media.click()
  await expect(library.getByRole('button')).toHaveCount(12)
  await library.getByRole('button', { name: '山脉' }).click()
  const previews = await page.evaluateHandle(() => {
    const positions: { x: number; y: number }[] = []
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      if (this.canvas.classList.contains('editor-overlay-canvas')) {
        const viewport = this.canvas.getBoundingClientRect()
        const scale = this.canvas.width / viewport.width
        const { a, b, c, d, e, f } = this.getTransform()
        positions.push({ x: viewport.left + (e + (a + c) / 2) / scale, y: viewport.top + (f + (b + d) / 2) / scale })
      }
      return draw.apply(this, args)
    }
    return positions
  })
  for (const relative of [.35, .53]) {
    const point = await position(page, relative, .55)
    await page.mouse.move(point.x, point.y)
    await expect.poll(() => previews.evaluate((points, target) => {
      const current = points.at(-1)
      return !!current && Math.hypot(current.x - target.x, current.y - target.y) < 1
    }, point)).toBe(true)
  }
  await expect(undo(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(media).toHaveAttribute('aria-pressed', 'false')
  await media.click()
  await library.getByRole('button', { name: '山脉' }).click()
  await clickMap(page, .35, .55)
  await expect(undo(page)).toBeEnabled()
  const first = await savedProject(page)
  expect(first.icons).toEqual([expect.objectContaining({ builtin: true, symbol: 'mountain' })])
  expect(first.annotations).toEqual([expect.objectContaining({ iconId: first.icons![0].id })])
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  expect((await savedProject(page)).icons).toEqual([])
  await redo(page).click()

  const content = page.locator('.content-panel')
  await chooseContentCategory(page, '图标')
  await content.locator('.builtin-icon-grid').getByRole('button', { name: '山脉' }).click()
  await clickMap(page, .65, .55)
  const second = await savedProject(page)
  expect(second.icons).toHaveLength(1)
  expect(second.annotations!.map(item => item.iconId)).toEqual([first.icons![0].id, first.icons![0].id])
  await previews.dispose()
})

test('the icon library can be used to place an icon at 320px by touch', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  try {
    const page = await context.newPage()
    await start(page)
    const dock = page.locator('.editor-mobile-dock')
    await dock.getByRole('button', { name: '工具', exact: true }).tap()
    await page.locator('.drawer-content').getByRole('button', { name: '图标图片' }).tap()
    const airport = page.locator('.inspector-panel .builtin-icon-grid').getByRole('button', { name: '机场' })
    await expect(airport).toBeInViewport()
    await airport.tap()
    await expect(airport).not.toBeInViewport()
    const spot = await position(page, .52, .55)
    await page.touchscreen.tap(spot.x, spot.y)
    await expect(undo(page)).toBeEnabled()
  } finally { await context.close() }
})

test('a custom SVG can be imported into the icon library before placement and replaced in place', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'SVG icon library', {})
  const content = page.locator('.content-panel')
  await chooseContentCategory(page, '图标')
  const chooseSvg = async (trigger: Locator, color: string) => {
    const chooser = page.waitForEvent('filechooser')
    await trigger.click()
    await (await chooser).setFiles({
      name: 'Custom.svg', mimeType: 'image/svg+xml',
      buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="${color}"/></svg>`),
    })
  }
  await chooseSvg(content.locator('.panel-footer').getByRole('button', { name: '创建新图标', exact: true }), '#bd4a1d')
  await expect(button(page, '替换 SVG')).toBeVisible()
  const before = await savedProject(page)
  expect(before.annotations).toEqual([])
  expect(before.icons).toEqual([expect.objectContaining({ name: 'Custom', assetId: expect.any(String) })])
  const thumbnail = page.locator('.icon-resource-preview img')
  const source = await thumbnail.getAttribute('src')
  expect(source).toBeTruthy()
  await chooseSvg(button(page, '替换 SVG'), '#12863e')
  await expect(thumbnail).not.toHaveAttribute('src', source!)
  const after = await savedProject(page)
  expect(after.icons![0].id).toBe(before.icons![0].id)
  expect(after.icons![0].assetId).not.toBe(before.icons![0].assetId)
  await undo(page).click()
  expect((await savedProject(page)).icons![0].assetId).toBe(before.icons![0].assetId)
})

test('imported icon pack icons appear in the media panel, preview in Content, and omit icon locks', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Icon pack workflow', {})
  await page.locator('.rail-bar:visible').getByRole('button', { name: '图标图片' }).click()
  const inspector = page.locator('.inspector-panel')
  await inspector.getByRole('button', { name: '导入图标包', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '导入样式包' })
  const payload = {
    schema: 'railx.styles', version: 2, name: '城市交通', meta: { packageName: 'test.pack.icons', version: '1.0.0' },
    pathStyles: [], stationStyles: [],
    icons: [{
      name: '高铁站', resourceKey: 'hsr',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="4" fill="#1d4ed8"/></svg>',
    }],
  }
  await page.getByTestId('open-style-package').setInputFiles({
    name: 'city-icons.rails', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)),
  })
  await dialog.getByRole('button', { name: '导入所选样式' }).click()
  await expect(dialog).toBeHidden()

  const projectGrid = inspector.locator('.project-icon-grid')
  const hsrButton = projectGrid.getByRole('button', { name: '高铁站' })
  await expect(hsrButton).toBeVisible()
  await expect(hsrButton.locator('.project-icon-art :is(svg, img)')).toBeVisible()
  await hsrButton.click()
  await clickMap(page, .45, .55)
  const afterPlace = await savedProject(page)
  const importedIcon = afterPlace.icons?.find(item => item.name === '高铁站')
  expect(importedIcon).toBeDefined()
  expect(afterPlace.annotations?.some(item => item.iconId === importedIcon?.id)).toBe(true)

  const content = page.locator('.content-panel')
  await chooseContentCategory(page, '图标')
  const iconRow = content.locator('.object-results li').filter({ has: button(page, '高铁站') })
  await expect(iconRow.locator('.outline-thumb :is(svg, img)')).toBeVisible()
  await expect(iconRow.getByRole('button', { name: '锁定', exact: true })).toHaveCount(0)
  await iconRow.getByRole('button', { name: '高铁站' }).click()
  await expect(inspector.locator('.object-actions').getByRole('button', { name: '锁定', exact: true })).toHaveCount(0)
  await expect(inspector.locator('.icon-resource-details').getByRole('button', { name: '放置图标', exact: true })).toBeVisible()

  const dropAt = await position(page, .6, .55)
  await page.evaluate(async at => {
    const bitmap = new OffscreenCanvas(32, 32)
    const ctx = bitmap.getContext('2d')!
    ctx.fillStyle = '#16a34a'
    ctx.fillRect(0, 0, 32, 32)
    const transfer = new DataTransfer()
    transfer.items.add(new File([await bitmap.convertToBlob()], '测试图片.png', { type: 'image/png' }))
    document.querySelector('.map-host')!.dispatchEvent(new DragEvent('drop', {
      bubbles: true, cancelable: true, dataTransfer: transfer,
      clientX: at.x, clientY: at.y,
    }))
  }, dropAt)
  await expect(inspector.locator('.panel-heading strong')).toContainText('测试图片')
  await expect(inspector.locator('.icon-resource-preview.is-media img')).toBeVisible()

  await chooseContentCategory(page, '图片')
  const imageRow = content.locator('.object-results li').filter({ has: button(page, '测试图片.png') })
  await expect(imageRow.locator('.outline-thumb.is-media img')).toBeVisible()
  const placedIconRow = content.locator('.object-results li').filter({ has: button(page, '高铁站') })
  await expect(placedIconRow.locator('.outline-thumb :is(svg, img)')).toBeVisible()
})

test('drawing previews built-in line and station styles without an edit and saves their references', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Drawing styles', { settings: { defaultLineStyleId: 'builtin:dash' } })
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  const preview = panel.getByRole('img', { name: '绘线样式预览' })
  await expect(preview).toBeVisible()
  expect(decodeURIComponent(await preview.getAttribute('src') ?? '')).toContain('stroke-dasharray="16 8"')
  await panel.getByRole('combobox', { name: '车站样式' }).click()
  await page.getByRole('option', { name: '菱形', exact: true }).click()
  const painted = await page.evaluateHandle(() => {
    const dashed: string[] = []
    const stroke = CanvasRenderingContext2D.prototype.stroke
    CanvasRenderingContext2D.prototype.stroke = function (...args) {
      if (this.canvas.classList.contains('editor-overlay-canvas') && this.getLineDash().length) dashed.push(String(this.strokeStyle))
      return stroke.apply(this, args)
    }
    return dashed
  })
  await clickMap(page, .30, .65)
  const tip = await position(page, .65, .65)
  await page.mouse.move(tip.x, tip.y)
  await expect.poll(() => painted.evaluate(items => items.includes('#e85d48'))).toBe(true)
  await expect(title(page)).not.toContainText('*')
  await page.mouse.click(tip.x, tip.y)
  await button(page, '完成绘线').click()
  const saved = await savedProject(page)
  expect(saved.paths).toEqual([expect.objectContaining({ styleId: 'builtin:dash' })])
  expect(saved.nodes!.filter(node => node.station).map(node => node.stationStyleId))
    .toEqual(['builtin:diamond', 'builtin:diamond'])
  await undo(page).click()
  expect((await savedProject(page)).paths).toEqual([])
  await painted.dispose()
})

test('a station style applies to unique stations along the selected line and undoes atomically', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Batch station style', {
    nodes: [
      { id: 1, name: 'Shared', position: [-170, 0], station: true, marker: { shape: 'ellipse', width: 16, height: 16 } },
      { id: 2, name: 'Terminus', position: [90, 0], station: true },
      { id: 3, position: [220, 70], station: true },
    ],
    paths: [
      { id: 4, name: 'Primary line', nodeIds: [1, 2, 1] },
      { id: 5, name: 'Branch line', nodeIds: [1, 3] },
    ],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: 'Primary line', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '样式', exact: true, expanded: false }).click()
  await panel.getByRole('combobox', { name: '沿线站点样式' }).click()
  await page.getByRole('option', { name: '菱形', exact: true }).click()
  await expect(panel.getByRole('button', { name: '应用到沿途车站' })).toHaveCount(0)
  await expect(panel.getByRole('status')).toContainText('已更新 2 个车站')
  expect((await savedProject(page)).nodes?.map(node => node.stationStyleId))
    .toEqual(['builtin:diamond', 'builtin:diamond', undefined])
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  const nodes = (await savedProject(page)).nodes!
  expect(nodes[0].marker).toMatchObject({ shape: 'ellipse', width: 16 })
  expect(nodes[0].stationStyleId).toBeUndefined()
})

test('the canvas menu inserts a station and a control point on the clicked line', async ({ page }) => {
  await start(page)
  await button(page, '沿线车站与节点 · 新线路').click({ delay: 45 })
  const points = page.locator('.line-outline .line-node-name')
  await expect(points).toHaveCount(5)

  const station = await position(page, .59, .568)
  await page.mouse.click(station.x, station.y, { button: 'right' })
  await menu(page, '在此插入车站').click({ delay: 45 })
  const form = page.locator('.inline-editor')
  await expect(form.getByRole('textbox', { name: '主站名' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(points.nth(3)).toHaveText(/^车站/)

  const bend = await position(page, .40, .568)
  await page.mouse.click(bend.x, bend.y, { button: 'right' })
  await menu(page, '在此插入控制点').click({ delay: 45 })
  await expect(points).toHaveCount(7)
  await expect(points.nth(2)).toHaveText(/^节点/)
  await expect(undo(page)).toBeEnabled()
  await page.keyboard.press('Control+z')
  await expect(points).toHaveCount(6)
  await expect(undo(page)).toBeEnabled()
  await page.keyboard.press('Control+z')
  await expect(points).toHaveText(['秋洲', '静林', '月峰', '白溪', '河岸'])
  await expect(undo(page)).toBeDisabled()
})

test('double-click inserts a control point into the active line and supports undo and redo', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '双击插入控制点', {
    nodes: [{ id: 1, position: [-240, 0] }, { id: 2, position: [240, 0] }],
    paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const empty = await position(page, .5, .7)
  await page.mouse.dblclick(empty.x, empty.y)
  await expect(undo(page)).toBeDisabled()
  const center = await position(page, .5, .5)
  await page.mouse.dblclick(center.x, center.y)
  await expect(undo(page)).toBeEnabled()
  const edited = await savedProject(page)
  const id = edited.paths![0].nodeIds[1]
  expect(edited.paths![0].nodeIds).toEqual([1, id, 2])
  const inserted = edited.nodes!.find(node => node.id === id)!
  expect(inserted.station).toBe(false)
  expect(Math.abs(inserted.position[0])).toBeLessThan(1)
  expect(inserted.position[1]).toBe(0)
  await undo(page).press('Enter', { delay: 45 })
  await expect(undo(page)).toBeDisabled()
  expect((await savedProject(page)).paths![0].nodeIds).toEqual([1, 2])
  await redo(page).press('Enter', { delay: 45 })
  await expect(redo(page)).toBeDisabled()
  expect((await savedProject(page)).paths![0].nodeIds).toEqual([1, id, 2])
})

test('large-map endpoint drags and double-click insertion commit without whole-map preparation', async ({ page }) => {
  await start(page)
  const session = await page.evaluateHandle(async () => {
    const base = new URL('railability/', document.baseURI)
    const manifest = await (await fetch(new URL('asset-manifest.json', base))).json()
    const { SdkEngine } = await import(new URL(manifest['pkg/railability.js'], base).href)
    const session = { core: undefined as InstanceType<typeof SdkEngine> | undefined,
      serialization: 0, preparation: 0, local: 0, fullHistory: 0 }
    SdkEngine.prototype.zoom_at = function () {
      session.core = this
      this.center(50, 40, 1)
    }
    for (const [method, key] of [
      ['project_json', 'serialization'], ['prepared_start', 'preparation'], ['editor_edit_local', 'local'],
    ] as const) {
      const original = SdkEngine.prototype[method]
      SdkEngine.prototype[method] = function (...args: unknown[]) {
        session[key]++
        return original.apply(this, args)
      }
    }
    const history = SdkEngine.prototype.history_start
    SdkEngine.prototype.history_start = function (redo: boolean) {
      const local = history.call(this, redo)
      if (!local) session.fullHistory++
      return local
    }
    return session
  })
  await openCanvasFixture(page, 'Large-map creation', {
    nodes: [
      { id: 1, position: [-160, 0] },
      { id: 2, position: [80, 0], station: true, labelScale: 1.25 },
      { id: 3, position: [260, 120], station: true }, { id: 4, position: [340, 120] },
      ...Array.from({ length: 5200 }, (_, i) => ({
        id: i + 5, position: [16000 + (i % 100) * 80, 16000 + Math.floor(i / 100) * 80],
      })),
    ],
    paths: [
      { id: 6001, name: 'Editable line', nodeIds: [1, 2], geometry: { kind: 'polyline' } },
      { id: 6002, name: 'Connecting line', nodeIds: [3, 4], geometry: { kind: 'polyline' } },
    ],
    pathOverrides: [{ id: 6003, pathId: 6001, startNodeId: 1, endNodeId: 2, color: '#e10000' }],
  })
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await session.evaluate(state => {
    state.serialization = state.preparation = state.local = 0
  })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const point = (world: [number, number]) => session.evaluate(({ core }, world) => {
    const bounds = document.querySelector('.editor-overlay-canvas')!.getBoundingClientRect()
    const [x, y] = core!.screen(...world)
    return { x: x + bounds.left, y: y + bounds.top }
  }, world)
  const path = { collection: 'paths', id: 6001 } as const
  const vertices = () => session.evaluate(({ core }, path) => JSON.parse(core!.get(JSON.stringify(path))).nodeIds, path)
  const middle = await point([-40, 0])
  await page.mouse.click(middle.x, middle.y)
  const handle = await point([138, 0])
  await expect.poll(() => overlayAt(page, handle.x, handle.y)).toBe(true)
  const newEndpoint = await point([196, 64])
  await page.mouse.move(handle.x, handle.y)
  await page.mouse.down()
  await page.mouse.move(newEndpoint.x, newEndpoint.y, { steps: 8 })
  await expect.poll(() => overlayAt(page, newEndpoint.x, newEndpoint.y)).toBe(true)
  await page.mouse.up()
  await expect.poll(vertices).toEqual([1, 2, 6004])
  const created = await session.evaluate(({ core }) =>
    JSON.parse(core!.get(JSON.stringify({ collection: 'nodes', id: 6004 }))))
  expect(created).toMatchObject({ station: true, labelScale: 1.25 })
  await undo(page).click()
  await expect.poll(vertices).toEqual([1, 2])
  await redo(page).click()
  await expect.poll(vertices).toEqual([1, 2, 6004])
  await undo(page).click()
  await expect.poll(vertices).toEqual([1, 2])

  const sharedEndpoint = await point([260, 120])
  await page.mouse.click(middle.x, middle.y)
  await expect.poll(() => overlayAt(page, handle.x, handle.y)).toBe(true)
  await page.mouse.move(handle.x, handle.y)
  await page.mouse.down()
  await page.mouse.move(sharedEndpoint.x, sharedEndpoint.y, { steps: 8 })
  await page.mouse.up()
  await expect.poll(vertices).toEqual([1, 2, 3])

  await page.mouse.dblclick(middle.x, middle.y)
  await expect.poll(vertices).toEqual([1, 6005, 2, 3])
  await undo(page).click()
  await expect.poll(vertices).toEqual([1, 2, 3])
  await redo(page).click()
  await expect.poll(vertices).toEqual([1, 6005, 2, 3])
  expect(await session.evaluate(({ serialization, preparation, local, fullHistory }) =>
    ({ serialization, preparation, local, fullHistory })))
    .toEqual({ serialization: 0, preparation: 0, local: 3, fullHistory: 0 })
  const project = await savedProject(page)
  expect(project.paths!.find(line => line.id === 6001)?.nodeIds).toEqual([1, 6005, 2, 3])
  expect(project.pathOverrides!.find(span => span.id === 6004)).toMatchObject({
    pathId: 6001, startNodeId: 2, endNodeId: 3, color: '#e10000',
  })
  await session.dispose()
})

test('double-click in Select zooms into the overview without editing', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '总览双击放大', {
    nodes: [{ id: 1, position: [-4000, 0] }, { id: 2, position: [4000, 0] }],
    paths: [{ id: 3, nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
  })
  const zoom = page.locator('.zoom-readout')
  await expect.poll(async () => Number.parseFloat(await zoom.innerText())).toBeLessThan(25)
  const center = await position(page, .5, .5)
  await page.mouse.dblclick(center.x, center.y)
  await expect(zoom).toHaveText('50%')
  await expect(undo(page)).toBeDisabled()
})

test('inserting on a circular terrain edge preserves a filled curve and a locked path rejects insertion', async ({ page }) => {
  await start(page)
  const fixture = (locked: boolean) => ({
    nodes: [{ id: 1, station: false, position: [0, 0] }],
    paths: [{ id: 2, kind: 'terrain', filled: true, nodeIds: [1], locked,
      geometry: { kind: 'circle', radius: 100 } }],
  })
  for (const locked of [true, false]) {
    await openCanvasFixture(page, locked ? '锁定的圆形' : '可编辑的圆形', fixture(locked))
    await button(page, '缩放比例').press('Enter', { delay: 45 })
    await expect(page.locator('.zoom-readout')).toHaveText('100%')
    const center = await position(page, .5, .5)
    await page.mouse.dblclick(center.x + 80, center.y + 60)
    if (locked) await expect(undo(page)).toBeDisabled()
    else {
      await expect(undo(page)).toBeEnabled()
      const project = await savedProject(page)
      expect(project.paths![0]).toMatchObject({ filled: true, geometry: { kind: 'cubic' } })
      expect(project.paths![0].nodeIds).toHaveLength(6)
      expect(project.pathOverrides).toHaveLength(5)
      await undo(page).press('Enter', { delay: 45 })
      expect((await savedProject(page)).paths![0]).toMatchObject({ nodeIds: [1], geometry: { kind: 'circle', radius: 100 } })
    }
  }
})

test('the Station tool upgrades an existing control point and keyboard nudging is one edit', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '复用并微调节点', {
    nodes: [{ id: 1, position: [-240, 0] }, { id: 2, position: [0, 0] }, { id: 3, position: [240, 0] }],
    paths: [{ id: 4, nodeIds: [1, 2, 3], geometry: { kind: 'polyline' } }],
  })
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  await page.keyboard.press('s')
  await clickMap(page, .5, .5)
  await expect(page.locator('.inline-editor')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.inline-editor')).toHaveCount(0)
  await clickMap(page, .5, .5)
  await page.keyboard.press('Enter')
  await expect(page.locator('.inline-editor')).toBeVisible()
  await page.keyboard.press('Escape')
  await clickMap(page, .5, .5)
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.up('ArrowRight')
  const edited = await savedProject(page)
  expect(edited.nodes).toHaveLength(3)
  expect(edited.nodes?.find(node => node.id === 2)).toMatchObject({ station: true, position: [2, 10] })
  expect(edited.paths![0].nodeIds).toEqual([1, 2, 3])
  await undo(page).press('Enter', { delay: 45 })
  expect((await savedProject(page)).nodes?.find(node => node.id === 2)).toMatchObject({ station: true, position: [0, 0] })
  await redo(page).press('Enter', { delay: 45 })
  expect((await savedProject(page)).nodes?.find(node => node.id === 2)?.position).toEqual([2, 10])
})

test('the station menu sets a route endpoint and splits a line at that station', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '站点快捷操作', {
    nodes: [
      { id: 1, station: true, name: '西端', position: [-240, 0] },
      { id: 2, station: true, name: '中点', position: [0, 0] },
      { id: 3, station: true, name: '东端', position: [240, 0] },
    ],
    paths: [{ id: 4, name: '原线路', nodeIds: [1, 2, 3], geometry: { kind: 'polyline' } }],
  })
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x, center.y, { button: 'right' })
  await menu(page, '设为路线起点').click()
  await expect(page.getByRole('textbox', { name: '起点（站名或编号）', exact: true })).toHaveValue('2')
  await expect(undo(page)).toBeDisabled()
  const updated = await position(page, .5, .5)
  await page.mouse.click(updated.x, updated.y, { button: 'right' })
  await menu(page, '在此拆分线路').click()
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  expect(project.paths?.map(path => path.nodeIds)).toEqual([[1, 2], [2, 3]])
  expect(project.paths?.[1].name).toBe('原线路（后段）')
  await undo(page).press('Enter', { delay: 45 })
  expect((await savedProject(page)).paths?.map(path => path.nodeIds)).toEqual([[1, 2, 3]])
})

test('a line can select its stations and be isolated without changing the document', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '线路隔离', {
    nodes: [
      { id: 1, station: true, position: [-225, -80] },
      { id: 2, station: true, position: [225, -80] },
      { id: 3, station: true, position: [-225, 80] },
      { id: 4, station: true, position: [225, 80] },
    ],
    paths: [
      { id: 5, name: '北线', nodeIds: [1, 2], color: '#d85048', geometry: { kind: 'polyline' } },
      { id: 6, name: '南线', nodeIds: [3, 4], color: '#4166cd', geometry: { kind: 'polyline' } },
    ],
  })
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  const scene = canvas(page).locator('#mapCanvas')
  const red = [216, 80, 72], blue = [65, 102, 205]
  const upper = { x: center.x, y: center.y - 80 }
  const lower = { x: center.x, y: center.y + 80 }
  await expect.poll(() => colorAt(scene, upper, red)).toBe(true)
  await expect.poll(() => colorAt(scene, lower, blue)).toBe(true)
  await page.mouse.click(upper.x, upper.y, { button: 'right' })
  await menu(page, '选择线路车站').click()
  await expect(page.locator('.selection-count')).toHaveAttribute('aria-label', '所选对象 · 2')
  await page.mouse.click(upper.x, upper.y, { button: 'right' })
  await menu(page, '隔离线路').click()
  await expect.poll(() => colorAt(scene, lower, blue)).toBe(false)
  await expect.poll(() => colorAt(scene, upper, red)).toBe(true)
  await expect(undo(page)).toBeDisabled()
  expect((await savedProject(page)).paths?.map(path => [path.id, path.visible !== false])).toEqual([[5, true], [6, true]])
  await page.mouse.click(lower.x, lower.y, { button: 'right' })
  await menu(page, '退出线路隔离').click()
  await expect.poll(() => colorAt(scene, lower, blue)).toBe(true)
})

test('the 320px long-press menu pastes copied objects when the system clipboard is unavailable', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { get: () => undefined }))
    await start(page)
    const cdp = await context.newCDPSession(page)
    async function hold(x: number, y: number, name: string) {
      const point = await position(page, x, y)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      await expect(menu(page, name)).toBeInViewport()
      const hitArea = (await menu(page, name).boundingBox())!
      expect(hitArea.height).toBeGreaterThanOrEqual(44)
      expect(hitArea.y + hitArea.height).toBeLessThanOrEqual(680)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await menu(page, name).tap()
    }
    await hold(.4, .542, '复制对象')
    await expect(page.getByText('已复制对象', { exact: true })).toBeVisible()
    await hold(.55, .70, '粘贴到此处')
    await page.locator('.editor-mobile-dock').getByRole('button', { name: '内容', exact: true }).tap()
    await expect(page.locator('.object-results .outline-name')).toHaveCount(2)
  } finally { await context.close() }
})

test('overlapping objects can be selected by name and fitted without an edit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const originalViewport = page.viewportSize()!
  await page.setViewportSize({ ...originalViewport, height: 310 })
  await start(page)
  const source = {
    schema: 'railx.project', version: 4, metadata: { name: '叠线测试' },
    canvas: { width: 800, height: 800 },
    nodes: [
      { id: 1, position: [110, 200] }, { id: 2, position: [690, 200] },
      { id: 3, position: [400, 200], station: true, name: '中央站' },
    ],
    paths: [
      { id: 4, name: '后景线', nodeIds: [1, 2], color: '#2563eb' },
      { id: 5, name: '前景线', nodeIds: [1, 2], color: '#e85d48', zIndex: 5 },
      { id: 6, name: '隐藏线', nodeIds: [1, 2], color: '#0f9d58', visible: false },
    ],
  }
  await page.locator('[data-testid="open-project"]').setInputFiles({
    name: 'overlap.railx', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(source)),
  })
  await expect(titleInput(page)).toHaveValue('叠线测试')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x, center.y, { button: 'right' })
  await expect(menu(page, '选择车站 · 中央站')).toBeVisible()
  await expect(menu(page, '选择线路 · 前景线')).toBeVisible()
  await expect(menu(page, '选择线路 · 隐藏线')).toHaveCount(0)
  const contextBounds = (await page.locator('body > .vl-ctx-menu').boundingBox())!
  expect(contextBounds.y).toBeGreaterThanOrEqual(0)
  expect(contextBounds.y + contextBounds.height).toBeLessThanOrEqual(310)
  await menu(page, '选择线路 · 后景线').press('Enter')
  await page.setViewportSize(originalViewport)
  const inspector = page.locator('.inspector-panel')
  await expect(inspector.getByRole('textbox', { name: '线路名称', exact: true })).toHaveValue('后景线')
  await button(page, '缩小').press('Enter')
  await button(page, '缩小').press('Enter')
  const zoom = page.locator('.zoom-readout')
  const zoomedOut = await zoom.innerText()
  await button(page, '选区').press('Enter')
  await menu(page, '缩放到所选对象').press('Enter')
  await expect(zoom).not.toHaveText(zoomedOut)
  await expect(undo(page)).toBeDisabled()
  await expect(title(page)).not.toContainText('*')
})

test('box selection opens batch tools and rotates the selected line around its own center', async ({ page }) => {
  await start(page)
  await button(page, '框选').press('Enter')
  const a = await position(page, .07, .50)
  const b = await position(page, .95, .65)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 12 })
  await page.mouse.up()
  const bar = page.getByRole('group', { name: '选区操作', exact: true })
  await expect(bar).toContainText('所选对象 · 5')
  await bar.getByRole('button', { name: '对齐与分布', exact: true }).press('Enter')
  const toolbox = page.locator('.toolbox-panel')
  await expect(toolbox.getByRole('combobox', { name: '对齐方式' })).toBeVisible()
  await toolbox.getByRole('button', { name: '预览对齐', exact: true }).click()
  await expect(toolbox.getByRole('button', { name: '应用修改', exact: true })).toBeEnabled()
  await expect(undo(page)).toBeDisabled()
  await toolbox.getByRole('button', { name: '取消预览', exact: true }).click()
  await expect(toolbox.getByRole('button', { name: '应用修改', exact: true })).toHaveCount(0)
  await expect(bar.getByRole('button', { name: '站名排版', exact: true })).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()

  const redBounds = () => canvas(page).evaluate(host => {
    const layers = host.querySelector('.railability-map')?.shadowRoot?.querySelectorAll('canvas') ?? []
    const origin = host.getBoundingClientRect()
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const layer of layers) {
      if (!layer.width || !layer.height) continue
      const box = layer.getBoundingClientRect()
      const pixels = layer.getContext('2d')?.getImageData(0, 0, layer.width, layer.height).data
      if (!pixels) continue
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 128 || pixels[i] - pixels[i + 1] < 80 || pixels[i] - pixels[i + 2] < 80) continue
        const p = i / 4
        const x = box.x - origin.x + (p % layer.width) * box.width / layer.width
        const y = box.y - origin.y + Math.floor(p / layer.width) * box.height / layer.height
        if (x < 0 || y < 0 || x > origin.width || y > origin.height) continue
        left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y)
      }
    }
    return { width: right - left, height: bottom - top, centerX: (left + right) / 2, centerY: (top + bottom) / 2 }
  })
  await expect.poll(async () => (await redBounds()).width).toBeGreaterThan(180)
  const before = await redBounds()
  await bar.getByRole('button', { name: '顺时针旋转 90 度', exact: true }).press('Enter')
  await expect.poll(async () => {
    const after = await redBounds()
    return after.height > after.width * 3 && Math.hypot(after.centerX - before.centerX, after.centerY - before.centerY) < 7
  }).toBeTruthy()
  await expect(undo(page)).toBeEnabled()
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await redBounds()).width).toBeGreaterThan(180)
  await expect(undo(page)).toBeDisabled()
  await bar.getByRole('button', { name: '清空选区', exact: true }).press('Space', { delay: 45 })
  await expect(bar).toHaveCount(0)
})

test('the first tap after a 320px touch box selection activates its rotation control', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await page.locator('.mode-controls').getByRole('button', { name: '框选', exact: true }).tap()
    const cdp = await context.newCDPSession(page)
    const first = await position(page, .05, .49)
    const last = await position(page, .96, .65)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...first, id: 0 }] })
    for (let step = 1; step <= 8; step++) {
      const x = first.x + (last.x - first.x) * step / 8
      const y = first.y + (last.y - first.y) * step / 8
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 0 }] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const bar = page.getByRole('group', { name: '选区操作', exact: true })
    await expect(bar.locator('.selection-count')).toHaveText('5')
    const rotate = bar.getByRole('button', { name: '顺时针旋转 90 度', exact: true })
    const hitArea = (await rotate.boundingBox())!
    expect(Number(Math.min(hitArea.width, hitArea.height).toFixed(2))).toBeGreaterThanOrEqual(44)
    await rotate.tap()
    await expect(undo(page)).toBeEnabled()
    await page.keyboard.press('Control+z')
    await expect(undo(page)).toBeDisabled()
  } finally { await context.close() }
})

test('native view bookmarks can be visited, updated, renamed, saved and reopened', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.bookmarks', JSON.stringify([
    { id: 'stored', name: '早期浏览器视图', x: 57, y: 41, zoom: .6, projection: '2d', rotation: 0, pitch: 40 },
  ])))
  await start(page)
  const project = {
    schema: 'railx.project', version: 4,
    metadata: { name: '旧版书签项目', viewBookmarks: [{ name: '旧版东端', x: 400, y: 300, zoom: .8, rotation: 15 }] },
    canvas: { width: 800, height: 600 },
    nodes: [{ id: 1, position: [100, 300] }, { id: 2, position: [700, 300] }],
    paths: [{ id: 3, name: '测试线', nodeIds: [1, 2], color: '#e85d48' }],
  }
  const open = page.getByTestId('open-project')
  await open.setInputFiles({ name: 'bookmarks.railx.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) })
  await expect(titleInput(page)).toHaveValue('旧版书签项目')
  const bookmarks = page.locator('.bookmark-popover')
  const show = () => button(page, '视图书签').press('Enter', { delay: 45 })
  const visit = (name: string) => bookmarks.getByRole('button', { name, exact: true }).press('Enter', { delay: 45 })
  const zoom = page.locator('.zoom-readout')
  await show()
  await visit('旧版东端')
  await expect(zoom).toHaveText('80%')
  await expect(undo(page)).toBeDisabled()
  await button(page, '缩小').press('Enter', { delay: 45 })
  await expect(zoom).not.toHaveText('80%')
  const changedZoom = await zoom.innerText()
  await show()
  await bookmarks.getByRole('button', { name: '更新为当前视图' }).press('Enter', { delay: 45 })
  await expect(undo(page)).toBeEnabled()
  await button(page, '放大').press('Enter', { delay: 45 })
  await visit('旧版东端')
  await expect(zoom).toHaveText(changedZoom)
  await show()
  await bookmarks.getByRole('button', { name: '重命名书签' }).press('Enter', { delay: 45 })
  await bookmarks.getByRole('textbox', { name: '书签新名称' }).fill('更新后的东端')
  await bookmarks.getByRole('button', { name: '保存', exact: true }).press('Enter', { delay: 45 })
  await expect(bookmarks.getByRole('button', { name: '更新后的东端' })).toBeVisible()
  await bookmarks.getByRole('textbox', { name: '书签名称', exact: true }).fill('当前中心')
  await bookmarks.getByRole('button', { name: '保存书签' }).press('Enter', { delay: 45 })
  await expect(bookmarks.getByRole('button', { name: '当前中心' })).toBeVisible()
  await bookmarks.getByRole('button', { name: '删除书签' }).last().press('Enter', { delay: 45 })
  await expect(bookmarks.getByRole('button', { name: '当前中心' })).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(bookmarks.getByRole('button', { name: '当前中心' })).toBeVisible()
  await bookmarks.getByRole('button', { name: '关闭书签' }).press('Enter', { delay: 45 })
  const downloaded = page.waitForEvent('download')
  await button(page, '保存').press('Enter', { delay: 45 })
  const file = await downloaded
  await expect(title(page)).not.toContainText('*')
  await page.reload()
  await expect(titleInput(page)).toHaveValue('未命名线路图')
  await show()
  await expect(bookmarks.getByRole('button', { name: '当前中心' })).toHaveCount(0)
  await bookmarks.getByRole('button', { name: /^浏览器书签/ }).press('Enter', { delay: 45 })
  await visit('早期浏览器视图')
  await expect(zoom).toHaveText('60%')
  await expect(undo(page)).toBeDisabled()
  await open.setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/octet-stream', buffer: await readFile((await file.path())!) })
  await expect(titleInput(page)).toHaveValue('旧版书签项目')
  await chooseMode(page, '浏览模式')
  await show()
  await expect(bookmarks.getByRole('button', { name: '当前中心' })).toBeVisible()
  await expect(bookmarks.getByRole('button', { name: '删除书签' })).toHaveCount(0)
  await expect(bookmarks.getByRole('textbox')).toHaveCount(0)
  await visit('更新后的东端')
  await expect(zoom).toHaveText(changedZoom)
})

test('switching the drawing geometry preserves earlier edges in the saved native path', async ({ page }) => {
  await start(page)
  await page.keyboard.press('l')
  await page.locator('.snap-bar-label').press('Enter', { delay: 45 })
  const geometry = button(page, '绘线走线')
  await geometry.press('Enter', { delay: 45 })
  await page.getByRole('menuitemradio', { name: '不规则折线' }).press('Enter', { delay: 45 })
  await expect(geometry).toHaveText('不规则折线')
  await clickMap(page, .21, .63)
  await clickMap(page, .38, .69)
  await geometry.press('Enter', { delay: 45 })
  const previousGeometry = page.getByRole('menuitemradio', { name: '不规则折线' })
  await expect(previousGeometry).toHaveAttribute('aria-checked', 'true')
  const nextGeometry = page.getByRole('menuitemradio', { name: '直角走线' })
  await expect(nextGeometry).toHaveCSS('border-top-left-radius', '0px')
  await nextGeometry.press('Enter', { delay: 45 })
  await expect(geometry).toHaveText('直角走线')
  await clickMap(page, .62, .75)
  await button(page, '完成绘线').press('Enter', { delay: 45 })
  await expect(undo(page)).toBeEnabled()
  await expect(button(page, '保存')).toBeEnabled()
  const response = page.waitForEvent('download')
  await button(page, '保存').press('Enter', { delay: 45 })
  const downloaded = await response
  const bytes = await readFile((await downloaded.path())!)
  const saved = await readNativeProject(page, bytes)
  const path = saved.paths!.at(-1)!
  expect(path.nodeIds).toHaveLength(3)
  expect(path.geometry?.kind).toBe('polyline')
  expect(saved.pathOverrides!.find(value => value.pathId === path.id)).toMatchObject({
    geometry: { kind: 'orthogonal' }, startNodeId: path.nodeIds[1], endNodeId: path.nodeIds[2], startVertexId: 2, endVertexId: 3,
  })
  await page.keyboard.press('Control+z')
  await expect(undo(page)).toBeDisabled()
  await expect(page.locator('.object-results .outline-name')).toHaveCount(1)
})

test('390px touch drawing extends at the draft endpoint and pans from empty canvas', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    const dock = page.locator('.editor-mobile-dock')
    await dock.getByRole('button', { name: '工具', exact: true }).tap()
    await page.locator('.drawer-content').getByRole('button', { name: '绘线', exact: true }).tap()
    await expect(canvas(page)).toBeInViewport({ ratio: .99 })
    const first = await position(page, .25, .66)
    const second = await position(page, .48, .70)
    await page.touchscreen.tap(first.x, first.y)
    await page.touchscreen.tap(second.x, second.y)
    await expect(button(page, '完成绘线')).toBeEnabled()
    const cdp = await context.newCDPSession(page)
    async function drag(start: { x: number; y: number }, end: { x: number; y: number }) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 0 }] })
      for (let i = 1; i <= 8; i++) {
        const x = start.x + (end.x - start.x) * i / 8
        const y = start.y + (end.y - start.y) * i / 8
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 0 }] })
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const end = await position(page, .73, .64)
    await drag(second, end)
    await expect(page.locator('.draft-length')).toHaveText(/^[0-9]+[.][0-9]$/)
    const empty = await position(page, .18, .48)
    const preview = () => page.locator<HTMLCanvasElement>('.editor-overlay-canvas').evaluate(canvas => canvas.toDataURL())
    const panState = await preview()
    await drag(empty, { x: empty.x + 50, y: empty.y - 25 })
    await expect.poll(preview).not.toBe(panState)
    await button(page, '完成绘线').tap()
    await expect(undo(page)).toBeEnabled()
    await dock.getByRole('button', { name: '内容', exact: true }).tap()
    const selected = page.locator('.object-results > li').filter({ has: page.locator('.outline-name.is-active') })
    await expect(selected.locator('.outline-expand')).toBeInViewport()
    await selected.locator('.outline-expand').press('Enter', { delay: 45 })
    await expect(selected.locator('.line-node-name')).toHaveCount(3)
  } finally { await context.close() }
})

test('touching and holding while drawing opens the draft commands without adding a point', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await page.addInitScript(() => localStorage.setItem('railx.exp.precisionZoom', '0'))
    await start(page)
    await openCanvasFixture(page, '触屏绘线菜单', {})
    await page.keyboard.press('l')
    for (const x of [.28, .62]) {
      const point = await position(page, x, .57)
      await page.touchscreen.tap(point.x, point.y)
    }
    await expect(button(page, '完成绘线')).toBeEnabled()
    const cdp = await context.newCDPSession(page)
    const empty = await position(page, .42, .4)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [empty] })
    await expect(menu(page, '完成绘线')).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await menu(page, '完成绘线').tap()
    await expect(undo(page)).toBeEnabled()
    expect((await savedProject(page)).paths![0].nodeIds).toHaveLength(2)
  } finally { await context.close() }
})

test('a linked RAILX preserves external changes until the user chooses overwrite', async ({ page }) => {
  const original = await readFile(new URL('../public/default.railx', import.meta.url))
  await page.addInitScript(bytes => {
    let value = new Blob([new Uint8Array(bytes)])
    let stamp = 1
    let writes = 0
    const handle = {
      kind: 'file', name: 'linked.railx',
      getFile() { return Promise.resolve(new File([value], this.name, { lastModified: stamp })) },
      async createWritable() {
        let draft: Blob | undefined
        return {
          async write(next: Blob) { draft = next },
          async close() { if (draft) { value = draft; stamp++; writes++ } },
          async abort() { draft = undefined },
        }
      },
      async queryPermission() { return 'granted' },
    }
    Reflect.set(window, 'showOpenFilePicker', async () => [handle])
    Reflect.set(window, '__linkedTest', {
      externalChange() { value = new Blob(['external content']); stamp++ },
      state() { return { stamp, writes } },
      bytes() { return value.arrayBuffer().then(data => Array.from(new Uint8Array(data))) },
    })
  }, Array.from(original))
  await start(page)
  await button(page, '文件').press('Enter', { delay: 45 })
  await menu(page, '打开并关联本地文件').press('Enter', { delay: 45 })
  await expect(button(page, '保存')).toBeEnabled()
  const rename = async (name: string) => {
    await titleInput(page).fill(name)
    await titleInput(page).press('Enter', { delay: 45 })
    await expect(title(page)).toContainText('*')
  }
  const disk = () => page.evaluate(() => Reflect.get(window, '__linkedTest').state() as { stamp: number; writes: number })
  await rename('本地关联地图')
  await button(page, '保存').press('Enter', { delay: 45 })
  await expect.poll(disk).toEqual({ stamp: 2, writes: 1 })
  await expect(title(page)).not.toContainText('*')
  await page.evaluate(() => Reflect.get(window, '__linkedTest').externalChange())
  await rename('最终保存地图')
  await button(page, '保存').press('Enter', { delay: 45 })
  const conflict = page.getByRole('dialog', { name: '本地文件已变化' })
  await expect(conflict).toBeVisible()
  const download = page.waitForEvent('download')
  await conflict.getByRole('button', { name: '下载副本' }).press('Enter', { delay: 45 })
  const copy = await download
  expect((await readFile((await copy.path())!)).subarray(0, 5).toString()).toBe('RAILX')
  expect(await disk()).toEqual({ stamp: 3, writes: 1 })
  await expect(title(page)).toContainText('*')
  await button(page, '保存').press('Enter', { delay: 45 })
  await conflict.getByRole('button', { name: '覆盖文件' }).press('Enter', { delay: 45 })
  await expect.poll(disk).toEqual({ stamp: 4, writes: 2 })
  await expect(title(page)).not.toContainText('*')
  const saved = await page.evaluate(() => Reflect.get(window, '__linkedTest').bytes() as Promise<number[]>)
  await page.getByTestId('open-project').setInputFiles({ name: 'linked.railx', mimeType: 'application/octet-stream', buffer: Buffer.from(saved) })
  await expect(titleInput(page)).toHaveValue('最终保存地图')
  await expect(undo(page)).toBeDisabled()
})

test('dropping a project and saving RAILX preserves edits cleanly', async ({ page }) => {
  await start(page)
  await canvas(page).evaluate(host => {
    const transfer = new DataTransfer()
    const map = { schema: 'railx.project', version: 4, metadata: { name: '拖入地图' }, canvas: { width: 800, height: 600 } }
    transfer.items.add(new File([JSON.stringify(map)], 'dragged.railx.json', { type: 'application/json' }))
    host.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }))
  })
  await expect(titleInput(page)).toHaveValue('拖入地图')
  await titleInput(page).fill('保存的副本')
  await titleInput(page).press('Enter', { delay: 45 })
  await expect(undo(page)).toBeEnabled()
  await button(page, '文件').press('Enter', { delay: 45 })
  const response = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /^保存 RAILX/ }).press('Enter', { delay: 45 })
  const downloaded = await response
  const bytes = await readFile((await downloaded.path())!)
  expect(bytes.subarray(0, 5).toString()).toBe('RAILX')
  await expect(title(page)).not.toContainText('*')
  await expect(undo(page)).toBeEnabled()
  await page.getByTestId('open-project').setInputFiles({ name: 'copy.railx', mimeType: 'application/octet-stream', buffer: bytes })
  await expect(title(page)).not.toContainText('*')
  await expect(titleInput(page)).toHaveValue('保存的副本')
  await expect(undo(page)).toBeDisabled()
})

test('GeoJSON import previews source fields and keeps geography through a native save', async ({ page }) => {
  await start(page)
  const featureCollection = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { label: '海岸站', district: '东区' }, geometry: { type: 'Point', coordinates: [103.81, 1.32] } },
      { type: 'Feature', properties: { label: '海岸路', district: '东区' }, geometry: { type: 'LineString', coordinates: [[103.8, 1.31], [103.82, 1.33]] } },
    ],
  }
  await button(page, '文件').click({ delay: 60 })
  await expect(menu(page, '导入合并')).toBeVisible()
  await menu(page, '导入合并').press('Enter', { delay: 45 })
  const dialog = page.getByRole('dialog', { name: '导入合并' })
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'coast.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify(featureCollection)),
  })
  await expect(dialog.getByText('2 个要素 · 3 个坐标', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('switch', { name: '对齐已有地理图层' })).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()
  async function choose(field: string, value: string) {
    const select = dialog.getByRole('combobox', { name: field })
    await select.press('Enter', { delay: 45 })
    await expect(select).toHaveAttribute('aria-expanded', 'true')
    const list = page.locator('.vl-select-menu:not(.winui-flyout-leave-active)')
    await list.getByRole('option', { name: value, exact: true }).click({ delay: 45 })
    await expect(select).toHaveText(value)
  }
  await choose('名称字段', 'label')
  await choose('分组字段', 'district')
  await choose('线路类型', '道路')
  await dialog.getByRole('button', { name: '确认' }).press('Enter', { delay: 45 })
  await expect(dialog).toHaveCount(0)
  await expect(undo(page)).toBeEnabled()
  const downloaded = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const file = await downloaded
  const project = await readNativeProject(page, await readFile((await file.path())!))
  const district = project.groups!.find(group => group.name === '东区')!
  expect(project.paths!.find(path => path.name === '海岸路')).toMatchObject({ kind: 'road', groupId: district.id, geoProperties: { label: '海岸路' } })
  expect(project.nodes!.find(node => node.name === '海岸站')).toMatchObject({ station: true, groupId: district.id, geoPosition: [103.81, 1.32] })
  await page.keyboard.press('Control+z')
  await expect(undo(page)).toBeDisabled()
})

test('clicking places a preset shape and extraction writes a separate native project', async ({ page }) => {
  await start(page)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '形状', exact: true }).press('Enter', { delay: 45 })
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'shape')
  await clickMap(page, .57, .78)
  await expect(undo(page)).toBeEnabled()
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')
  await button(page, '文件').press('Enter', { delay: 45 })
  await menu(page, '局部提取').press('Enter', { delay: 45 })
  const dialog = page.getByRole('dialog', { name: '局部提取' })
  await dialog.getByRole('textbox', { name: '地图名称' }).fill('提取的图形')
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '确认' }).press('Enter', { delay: 45 })
  const file = await download
  await expect(dialog).toHaveCount(0)
  const project = await readNativeProject(page, await readFile((await file.path())!))
  expect(project.metadata?.name).toBe('提取的图形')
  expect(project.paths).toHaveLength(1)
  expect(project.paths![0]).toMatchObject({ kind: 'terrain', filled: true })
  expect(project.nodes).toHaveLength(4)
  await expect(titleInput(page)).toHaveValue('未命名线路图')
  await expect(title(page)).toContainText('*')
  await page.keyboard.press('Control+z')
  await expect(undo(page)).toBeDisabled()
})

test('the title bar search chooses a later result by keyboard without changing history', async ({ page }) => {
  await start(page)
  const project = {
    schema: 'railx.project', version: 4, metadata: { name: '搜索测试' }, canvas: { width: 800, height: 600 },
    nodes: [
      { id: 1, name: '东站', secondaryName: 'Loop East', station: true, position: [150, 300] },
      { id: 2, name: '西站', secondaryName: 'Loop West', station: true, position: [650, 300] },
    ],
    paths: [{ id: 3, name: '环线', nodeIds: [1, 2] }],
  }
  await page.getByTestId('open-project').setInputFiles({ name: 'search.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) })
  await expect(titleInput(page)).toHaveValue('搜索测试')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  const input = search.getByRole('combobox', { name: '搜索对象' })
  await expect(input).toBeFocused()
  await input.fill('Loop')
  const results = search.getByRole('option')
  await expect(results).toHaveCount(2)
  await input.press('ArrowDown')
  await input.press('ArrowDown')
  const later = results.nth(1)
  await expect(later).toHaveAttribute('aria-selected', 'true')
  await expect(input).toHaveAttribute('aria-activedescendant', (await later.getAttribute('id'))!)
  const label = await later.locator('.search-result-label').innerText()
  await input.press('Enter', { delay: 45 })
  await expect(search).toHaveCount(0)
  await expect(page.locator('.inspector-panel .panel-heading strong')).toHaveText(label.trim())
  await expect(undo(page)).toBeDisabled()
  await page.keyboard.press('Control+k')
  await expect(input).toBeFocused()
  await expect(search.getByRole('button', { name: '关闭搜索' })).toHaveCount(0)
  await input.press('Escape')
  await expect(search).toHaveCount(0)
  const searchTrigger = button(page, '搜索全图')
  await expect(searchTrigger).toBeFocused()
  await expect(searchTrigger).toHaveText('搜索全图')
  await searchTrigger.click()
  await expect(input).toBeFocused()
  await titleInput(page).click()
  await expect(search).toHaveCount(0)
})

test('the recovery manager keeps drafts from different maps and restores a filtered copy', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.autosave', JSON.stringify({ enabled: true, intervalSeconds: 1 })))
  await start(page)
  const recoveries = page.getByRole('dialog', { name: '本地恢复副本' })
  const openRecovery = async () => {
    await button(page, '文件').click({ delay: 60 })
    await expect(menu(page, '本地恢复副本')).toBeVisible()
    await menu(page, '本地恢复副本').press('Enter', { delay: 45 })
    await expect(recoveries).toBeVisible()
  }
  async function renameAndWait(name: string) {
    await titleInput(page).fill(name)
    await titleInput(page).press('Enter', { delay: 45 })
    await expect(title(page)).toContainText('*')
    await expect.poll(() => page.evaluate(() => new Promise<string[]>(resolve => {
      const request = indexedDB.open('railability-next-recovery', 1)
      request.onsuccess = () => {
        const db = request.result
        const rows = db.transaction('snapshots', 'readonly').objectStore('snapshots').getAll()
        rows.onsuccess = () => { db.close(); resolve(rows.result.map(record => record.name)) }
      }
    }))).toContain(name)
  }
  await renameAndWait('第一张恢复地图')
  await button(page, '文件').click({ delay: 60 })
  await expect(menu(page, '新建地图')).toBeVisible()
  await menu(page, '新建地图').press('Enter', { delay: 45 })
  const confirm = page.getByRole('dialog', { name: '地图有未保存的修改，继续？' })
  await confirm.getByRole('button', { name: '继续' }).press('Enter', { delay: 45 })
  await expect(titleInput(page)).toHaveValue('未命名线路图')
  await renameAndWait('第二张恢复地图')
  await openRecovery()
  const search = recoveries.getByRole('textbox', { name: '搜索项目名称' })
  await search.fill('第一张')
  const first = recoveries.getByRole('button', { name: /^第一张恢复地图/ })
  await expect(first).toBeVisible()
  await expect(recoveries.getByRole('button', { name: /^第二张恢复地图/ })).toHaveCount(0)
  await first.press('Enter', { delay: 45 })
  const download = page.waitForEvent('download')
  await recoveries.getByRole('button', { name: '下载副本' }).press('Enter', { delay: 45 })
  const file = await download
  const snapshot = await readNativeProject(page, await readFile((await file.path())!))
  expect(snapshot.metadata?.name).toBe('第一张恢复地图')
  await recoveries.getByRole('button', { name: '恢复', exact: true }).press('Enter', { delay: 45 })
  await confirm.getByRole('button', { name: '继续' }).press('Enter', { delay: 45 })
  await expect(recoveries).toHaveCount(0)
  await expect(titleInput(page)).toHaveValue('第一张恢复地图')
  await expect(undo(page)).toBeDisabled()
  await openRecovery()
  await expect(recoveries.getByRole('button', { name: /^第二张恢复地图/ })).toBeVisible()
  await recoveries.getByRole('button', { name: /^第二张恢复地图/ }).press('Enter', { delay: 45 })
  await recoveries.getByRole('button', { name: '删除所选副本' }).press('Enter', { delay: 45 })
  await page.getByRole('dialog', { name: '删除所选副本？' }).getByRole('button', { name: '删除' }).press('Enter', { delay: 45 })
  await expect(recoveries.getByRole('button', { name: /^第二张恢复地图/ })).toHaveCount(0)
  await expect(recoveries.getByRole('button', { name: /^第一张恢复地图/ })).toBeVisible()
})

test('bringing selected objects to the front preserves relative layers and respects locks', async ({ page }) => {
  await start(page)
  const project = {
    schema: 'railx.project', version: 4, metadata: { name: '叠放测试' }, canvas: { width: 800, height: 600 },
    nodes: [
      { id: 1, name: '甲站', station: true, position: [100, 250], layer: 1.5 },
      { id: 2, name: '乙站', station: true, position: [650, 250], layer: 4 },
      { id: 3, name: '锁定站', station: true, position: [350, 250], layer: 2.5, locked: true },
    ],
    paths: [{ id: 4, name: '参照线', nodeIds: [1, 2], layer: 12 }],
  }
  await page.getByTestId('open-project').setInputFiles({ name: 'stack.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) })
  await expect(titleInput(page)).toHaveValue('叠放测试')
  const content = page.locator('.content-panel')
  await content.locator('.cat-primary-grid button').nth(1).press('Enter', { delay: 45 })
  await content.getByRole('button', { name: '多选', exact: true }).press('Enter', { delay: 45 })
  for (const name of ['甲站', '乙站', '锁定站']) {
    const row = content.getByRole('button', { name, exact: true })
    await row.click({ delay: 60 })
    await expect(row).toHaveClass(/is-active/)
  }
  const inspector = page.locator('.inspector-panel')
  await expect(inspector.locator('.panel-heading strong')).toHaveText('所选对象 · 3')
  await inspector.getByRole('button', { name: '更多操作', exact: true }).press('Enter')
  await inspector.getByRole('button', { name: '叠放顺序' }).press('Enter', { delay: 45 })
  await menu(page, '置顶').press('Enter', { delay: 45 })
  await expect(undo(page)).toBeEnabled()
  const response = page.waitForEvent('download')
  await button(page, '保存').press('Enter', { delay: 45 })
  const file = await response
  const saved = await readNativeProject(page, await readFile((await file.path())!))
  expect(saved.nodes!.map(node => node.layer)).toEqual([13, 15.5, 2.5])
  expect(saved.paths![0].layer).toBe(12)
  await page.keyboard.press('Control+z')
  await expect(undo(page)).toBeDisabled()
})

test('320px bookmark and search interactions keep the drawing canvas in the viewport', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await button(page, '视图书签').tap()
    await page.getByRole('textbox', { name: '书签名称' }).fill('手机视图')
    await button(page, '保存书签').tap()
    await expect(button(page, '手机视图')).toBeVisible()
    await expect(canvas(page)).toBeInViewport({ ratio: .99 })
    await button(page, '关闭书签').tap()
    await button(page, '搜索全图').tap()
    const search = page.getByRole('dialog', { name: '搜索全图' })
    const input = search.getByRole('combobox', { name: '搜索对象' })
    await expect(input).toBeFocused()
    await input.fill('Moon')
    await search.getByRole('option', { name: '月峰' }).tap()
    await expect(search).toHaveCount(0)
    const dock = page.locator('.editor-mobile-dock')
    await dock.getByRole('button', { name: '工具', exact: true }).tap()
    await page.locator('.drawer-content').getByRole('button', { name: '绘线', exact: true }).tap()
    await expect(canvas(page)).toBeInViewport({ ratio: .99 })
    await expect.poll(() => page.locator('.editor-push-drawer').evaluate(element => element.scrollLeft)).toBe(0)
    for (const [x, y] of [[.25, .62], [.60, .71]]) {
      const point = await position(page, x, y)
      await page.touchscreen.tap(point.x, point.y)
    }
    await expect(button(page, '完成绘线')).toBeEnabled()
    await button(page, '完成绘线').tap()
    await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')
  } finally { await context.close() }
})

test('downloads a multipage vector PDF and loads only the necessary glyph blocks', async ({ page, context }, info) => {
  const blocks = new Set<string>()
  context.on('request', request => {
    const pathname = new URL(request.url()).pathname
    if (/\/pdf-font\/.*\.json\.gz$/.test(pathname)) blocks.add(pathname)
  })
  await start(page)
  expect(blocks.size).toBe(0)
  await button(page, '导出').click()
  await button(page, '印刷排版 / PDF').click()
  const dialog = page.getByRole('dialog', { name: '印刷排版 / PDF' })
  await dialog.getByRole('textbox', { name: '打印标题' }).fill('铁路印刷图')
  await dialog.getByRole('spinbutton', { name: '横向页数' }).fill('2')
  await expect(dialog.getByText('页数 · 2')).toBeVisible()
  await page.screenshot({ path: info.outputPath('print-layout.png') })
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '下载矢量 PDF' }).click()
  await page.getByRole('dialog', { name: 'PDF 导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/\.pdf$/)
  const result = await readFile((await file.path())!)
  const pdf = result.toString('latin1')
  expect(pdf).toMatch(/^%PDF-1\.7/)
  expect(pdf).toContain('/Type /Pages /Count 2')
  expect(pdf.match(/\/MediaBox \[0 0 595\.27559 841\.88976\]/g)).toHaveLength(2)
  expect(pdf).toContain('/Map ')
  expect(pdf).toContain('/Subtype /Form')
  expect(pdf).not.toContain('/Subtype /Image')
  expect([...blocks].some(path => path.endsWith('/94.json.gz'))).toBe(true)
  expect(blocks.size).toBeLessThan(30)
  await expect(dialog.getByText('PDF 已下载', { exact: true })).toBeVisible()
  await file.saveAs(info.outputPath('vector-map.pdf'))
})

test('recovers the latest valid RAILX save without replacing the current map until confirmed', async ({ page }, info) => {
  await start(page)
  async function rename(name: string) {
    await titleInput(page).fill(name)
    await titleInput(page).press('Enter')
    await expect(title(page).getByTitle('未保存', { exact: true })).toBeVisible()
  }
  async function save() {
    const pending = page.waitForEvent('download')
    await button(page, '保存').click()
    const bytes = await readFile((await (await pending).path())!)
    await expect(title(page).getByTitle('未保存', { exact: true })).toHaveCount(0)
    return bytes
  }
  await rename('恢复测试第一版')
  await save()
  await rename('恢复测试第二版')
  const newest = await save()
  const broken = newest.subarray(0, -7)
  const source = { name: 'broken.railx', mimeType: 'application/octet-stream', buffer: broken }
  await button(page, '文件').click()
  const chooser = page.waitForEvent('filechooser')
  await menu(page, '恢复 RAILX 文件').click()
  await (await chooser).setFiles(source)
  const manualRestore = page.getByRole('dialog', { name: '恢复最近一次有效保存？', exact: true })
  await expect(manualRestore).toContainText('恢复测试第一版')
  await manualRestore.getByRole('button', { name: '取消', exact: true }).click()
  await expect(titleInput(page)).toHaveValue('恢复测试第二版')

  const repairDialog = page.getByRole('dialog', { name: '文件已损坏，是否恢复最近一次有效保存？' })
  await page.getByTestId('open-project').setInputFiles(source)
  await expect(repairDialog).toBeVisible()
  await expect(repairDialog).toContainText('恢复测试第一版')
  await expect(repairDialog).toContainText('#1')
  await page.screenshot({ path: info.outputPath('railx-candidate.png') })
  await repairDialog.getByRole('button', { name: '取消', exact: true }).click()
  await expect(titleInput(page)).toHaveValue('恢复测试第二版')
  await rename('当前未保存的地图')
  await page.getByTestId('open-project').setInputFiles(source)
  const confirm = page.getByRole('dialog', { name: '地图有未保存的修改，继续？' })
  await confirm.getByRole('button', { name: '继续', exact: true }).click()
  await expect(repairDialog).toBeVisible()
  await repairDialog.getByRole('button', { name: '恢复', exact: true }).click()
  await expect(repairDialog).toBeHidden()
  await expect(titleInput(page)).toHaveValue('恢复测试第一版')
  await expect(title(page).getByTitle('未保存', { exact: true })).toBeVisible()
  await expect(undo(page)).toBeDisabled()
  const recovered = await save()
  expect((await readNativeProject(page, recovered)).metadata?.name).toBe('恢复测试第一版')
})

test('floating content and map settings follow the pointer without selecting text or animating moves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await start(page)
  const content = page.locator('.workspace-panel').filter({ has: page.locator('.content-panel') })
  const inspector = page.locator('.workspace-panel').filter({ has: page.locator('.inspector-panel') })
  const query = content.getByRole('textbox', { name: '搜索对象' })
  await query.fill('浮动窗口筛选')
  for (const [panel, dx] of [[content, 95], [inspector, -95]] as const) {
    await panel.getByRole('button', { name: '面板布局' }).click()
    await panel.getByRole('menuitemradio', { name: '浮动面板' }).click()
    await expect(panel).toHaveAttribute('data-dock', 'float')
    await panel.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)))
    const before = (await panel.boundingBox())!
    const heading = (await panel.locator('.panel-heading strong').boundingBox())!
    const x = heading.x + 6
    const y = heading.y + heading.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + 45, { steps: 5 })
    await expect.poll(async () => (await panel.boundingBox())!.x).toBeCloseTo(before.x + dx, 0)
    await expect.poll(async () => (await panel.boundingBox())!.y).toBeCloseTo(before.y + 45, 0)
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('')
    expect(await panel.evaluate(el => el.getAnimations().length)).toBe(0)
    await page.mouse.up()
    expect(await panel.evaluate(el => el.getAnimations().length)).toBe(0)
  }
  await button(page, '样式').click()
  await expect(content).toHaveAttribute('data-dock', 'float')
  await expect(page.locator('.style-panel')).toBeVisible()
  await expect(query).toHaveValue('浮动窗口筛选')
  await button(page, '工具箱').click()
  await expect(page.locator('.toolbox-panel')).toBeVisible()
  await expect(query).toHaveValue('浮动窗口筛选')
})

test('moves, resizes and docks desktop panels without losing their inputs', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  const content = page.locator('.workspace-panel').filter({ has: page.locator('.content-panel') })
  const inspector = page.locator('.workspace-panel').filter({ has: page.locator('.inspector-panel') })
  const grip = content.getByRole('button', { name: '移动面板' })
  const resize = content.getByRole('button', { name: '调整面板大小' })
  const clear = content.getByRole('button', { name: '面板布局' })
  const search = content.getByRole('textbox', { name: '搜索对象' })
  await search.fill('保留的内容筛选')
  const initial = (await content.boundingBox())!
  const handle = (await grip.boundingBox())!
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
  await page.mouse.down()
  await page.mouse.move(620, 205, { steps: 8 })
  await expect(content).toHaveAttribute('data-dock', 'float')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(content).toHaveAttribute('data-dock', 'left')
  expect((await content.boundingBox())!.x).toBe(initial.x)
  await grip.press('ArrowRight')
  await expect(content).toHaveAttribute('data-dock', 'float')
  await expect(resize).toBeVisible()
  const floated = (await content.boundingBox())!
  await resize.press('ArrowRight')
  await resize.press('ArrowDown')
  await expect.poll(async () => (await content.boundingBox())!.width).toBeGreaterThan(floated.width)
  await expect.poll(async () => (await content.boundingBox())!.height).toBeGreaterThan(floated.height)
  await expect(search).toHaveValue('保留的内容筛选')
  const draggable = (await grip.boundingBox())!
  await page.mouse.move(draggable.x + draggable.width / 2, draggable.y + draggable.height / 2)
  await page.mouse.down()
  await page.mouse.move(1412, 254, { steps: 10 })
  const preview = page.locator('.panel-dock-preview')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveCSS('animation-name', 'none')
  await page.mouse.up()
  await expect(content).toHaveAttribute('data-dock', 'right')
  const [contentBox, inspectorBox] = await Promise.all([content.boundingBox(), inspector.boundingBox()])
  expect(Math.abs(contentBox!.x - inspectorBox!.x)).toBeLessThan(2)
  expect(contentBox!.y + contentBox!.height).toBeLessThanOrEqual(inspectorBox!.y + 1)
  await expect(undo(page)).toBeDisabled()
  await expect(title(page)).not.toContainText('*')
  await page.reload()
  await expect(content).toHaveAttribute('data-dock', 'right')
  await clear.click()
  await expect(content.getByRole('menuitemradio', { name: '固定在右侧' })).toHaveAttribute('aria-checked', 'true')
  await content.getByRole('menuitemradio', { name: '浮动面板' }).click()
  await expect(content).toHaveAttribute('data-dock', 'float')
  await page.screenshot({ path: info.outputPath('floating-panel.png') })
  await clear.click()
  await menu(page, '恢复默认布局').click()
  await expect(content).toHaveAttribute('data-dock', 'left')
  await expect(inspector).toHaveAttribute('data-dock', 'right')
})

test('imports selected RAILS styles atomically and exports portable packages', async ({ page }, info) => {
  await start(page)
  await button(page, '样式').click()
  await page.locator('.style-panel').getByRole('button', { name: '导入样式包' }).first().click()
  const dialog = page.getByRole('dialog', { name: '导入样式包' })
  const payload = {
    schema: 'railx.styles', version: 2, meta: { packageName: 'test.city', version: '1.0' }, name: '城市样式包',
    pathStyles: [
      { name: '城市线路', layers: [{ width: 10, color: '#2563eb', cap: 'round' }] },
      { name: '排除线路', layers: [{ width: 4, color: '#010203' }] },
    ],
    stationStyles: [{
      name: '城市车站', schema: 2, context: true,
      collections: [{ name: 'routes', from: 'lines', sortBy: 'item.name', value: 'item.width' }],
      clusterOrigin: ['=cluster.circle.x', '=cluster.circle.y'],
      layers: [
        { id: 'base', shape: 'ellipse', width: '=26+2*cluster.radius', height: 26, fill: '#ffffff' },
        { id: 'dot', shape: 'ellipse', repeat: { over: 'routes', count: 8 }, width: 4, height: 4,
          x: '=distribute(-8,8,i,count)', fill: '=item.color' },
      ],
    }],
    defaults: { settings: { stationNameSize: 26 } },
  }
  const input = page.getByTestId('open-style-package')
  await input.setInputFiles({ name: 'invalid.rails', mimeType: 'application/json', buffer: Buffer.from('{"incomplete":') })
  await expect(dialog.getByRole('alert')).toContainText('样式包损坏')
  await expect(undo(page)).toBeDisabled()
  const brokenStation = {
    schema: 2, name: '格式错误的车站', layers: [{ shape: 'ellipse' }],
    params: [{ key: 'size', type: 'number' }, { key: 'size', type: 'number' }],
  }
  await input.setInputFiles({ name: 'invalid-station.rails', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...payload, stationStyles: [brokenStation] })) })
  await expect(dialog.getByRole('alert')).toContainText('车站样式参数或变体定义无效')
  await expect(dialog.getByRole('button', { name: '导入所选样式' })).toBeDisabled()
  await expect(undo(page)).toBeDisabled()
  await expect(dialog.getByRole('button', { name: /城市线路/ })).toHaveCount(0)
  await input.setInputFiles({ name: 'city.rails', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) })
  await expect(dialog.getByText('城市样式包', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: /城市线路/, pressed: true })).toBeVisible()
  await dialog.getByRole('button', { name: /排除线路/, pressed: true }).click()
  await expect(dialog.getByRole('button', { name: /排除线路/, pressed: false })).toBeVisible()
  await dialog.getByRole('button', { name: /^车站样式( \(1\))?$/ }).click()
  await expect(dialog.getByRole('button', { name: /城市车站/, pressed: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('rails-preview.png') })
  await dialog.getByRole('button', { name: '导入所选样式' }).click()
  await expect(dialog).toBeHidden()
  await expect(undo(page)).toBeEnabled()
  async function save() {
    const pending = page.waitForEvent('download')
    await button(page, '保存').click()
    const download = await pending
    await expect(button(page, '保存')).toBeEnabled()
    return readNativeProject(page, await readFile((await download.path())!))
  }
  const manager = page.getByRole('dialog', { name: '样式管理' })
  await manager.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(page.locator('.vl-dialog-overlay')).toHaveCount(0)
  await undo(page).press('Enter', { delay: 45 })
  await expect(undo(page)).toBeDisabled()
  await expect(redo(page)).toBeEnabled()
  const undone = await save()
  expect(undone.pathStyles?.some(style => style.name === '城市线路')).toBe(false)
  expect(undone.stationStyles?.some(style => style.name === '城市车站')).toBe(false)
  await redo(page).press('Enter', { delay: 45 })
  await expect(redo(page)).toBeDisabled()
  await expect(undo(page)).toBeEnabled()
  const project = await save()
  const imported = project.pathStyles?.find(style => style.name === '城市线路')
  expect(imported?.stylePackage).toMatchObject({ name: '城市样式包' })
  expect(project.pathStyles?.some(style => style.name === '排除线路')).toBe(false)
  expect(project.stationStyles?.find(style => style.name === '城市车站')).toMatchObject(payload.stationStyles[0])
  expect(project.settings?.stationNameSize).not.toBe(26)
  await button(page, '样式').click()
  await expect(manager.getByRole('option', { name: /城市样式包/ })).toBeVisible()
  await manager.getByRole('button', { name: '导出样式包' }).first().click()
  const exportDialog = page.getByRole('dialog', { name: '导出样式包' })
  await exportDialog.getByRole('textbox', { name: '样式包名称' }).fill('样式副本')
  await exportDialog.getByRole('textbox', { name: '搜索样式' }).fill('城市线路')
  await exportDialog.getByRole('button', { name: /城市线路/, pressed: false }).click()
  const exported = page.waitForEvent('download')
  await exportDialog.getByRole('button', { name: '下载 RAILS' }).click()
  const packageFile = await exported
  expect(packageFile.suggestedFilename()).toBe('样式副本.rails')
  const decoded = JSON.parse(await readFile((await packageFile.path())!, 'utf8'))
  expect(decoded).toMatchObject({ schema: 'railx.styles', version: 2, build: expect.any(Number), name: '样式副本', stationStyles: [] })
  expect(decoded.pathStyles).toHaveLength(1)
  expect(decoded.pathStyles[0]).toMatchObject({ name: '城市线路', layers: [{ width: 10, color: '#2563eb' }] })
  await expect(title(page)).not.toContainText('*')
})

test('the first-visit guide pauses for drawing and resumes the same chapter', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page, false)
  const guide = page.getByRole('dialog', { name: '新手教程' })
  const next = guide.getByRole('button', { name: '下一步', exact: true })
  await expect(guide.getByText('1 / 12', { exact: true })).toBeVisible()
  await next.click()
  await expect(guide.getByText('2 / 12', { exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('guide-first-drawing.png') })
  await guide.getByRole('button', { name: '动手试试' }).click()
  await expect(guide).toBeHidden()
  await expect(undo(page)).toBeDisabled()
  await completedDrawing(page)
  await page.getByRole('button', { name: '继续教程 · 2 / 12', exact: true }).click()
  await expect(guide.getByText('2 / 12', { exact: true })).toBeVisible()
  await expect(title(page)).toContainText('*')
  await guide.getByRole('button', { name: '结束教程' }).click()
  await expect(guide).toBeHidden()
  await expect(undo(page)).toBeEnabled()
  const download = page.waitForEvent('download')
  await button(page, '保存').click()
  await download
  await expect(title(page)).not.toContainText('*')
  await page.reload()
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await expect(guide).toBeHidden()
  await button(page, '帮助').click()
  await page.getByRole('dialog', { name: '帮助' }).getByRole('button', { name: '新手教程' }).click()
  await expect(guide.getByText('1 / 12', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 740, height: 320 })
  await expect(guide.getByRole('button', { name: '下一步' })).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(guide).toBeHidden()
  await expect(undo(page)).toBeDisabled()
})

test('style preview moves layers and undoes a draft without changing the map until save', async ({ page }, info) => {
  await start(page)
  await button(page, '样式').click()
  await button(page, '新建样式').click()
  const style = page.locator('.style-panel')
  await style.getByRole('textbox', { name: '样式名称' }).fill('位置草稿')
  const canvas = style.locator('.style-preview')
  const offset = style.getByRole('textbox', { name: '偏移', exact: true })
  async function moveLayer(by: number, cancel = false) {
    const rect = (await canvas.boundingBox())!
    const x = rect.x + rect.width / 2 - 25
    const y = rect.y + rect.height / 2 + 10 + Number(await offset.inputValue())
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + by, { steps: 8 })
    if (cancel) await page.keyboard.press('Escape')
    await page.mouse.up()
  }
  await expect(offset).toHaveValue('0')
  await moveLayer(15)
  await expect(offset).toHaveValue('15')
  await moveLayer(10, true)
  await expect(offset).toHaveValue('15')
  await canvas.press('Control+z')
  await expect(offset).toHaveValue('0')
  await style.getByRole('button', { name: '重做样式修改' }).click()
  await expect(offset).toHaveValue('15')
  await style.getByRole('button', { name: '重置位置' }).click()
  await expect(offset).toHaveValue('0')
  await canvas.press('ArrowDown')
  await expect(offset).toHaveValue('1')
  await expect(undo(page)).toBeDisabled()
  await expect(title(page)).not.toContainText('*')
  await page.screenshot({ path: info.outputPath('style-preview.png') })
  await style.getByRole('button', { name: '保存样式' }).click()
  await expect(undo(page)).toBeEnabled()
  await page.getByRole('dialog', { name: '样式管理' }).getByRole('button', { name: '关闭' }).click()
  await expect(page.getByRole('dialog', { name: '样式管理' })).toBeHidden()
  const pending = page.waitForEvent('download')
  await button(page, '保存').click()
  const download = await pending
  const project = await readNativeProject(page, await readFile((await download.path())!))
  expect(project.pathStyles?.find(style => style.name === '位置草稿')?.layers[0].offset).toBe(1)
})

test('line style hatches preview natively and preserve invalid draft inputs across layers', async ({ page }) => {
  await start(page)
  await button(page, '样式').click()
  await button(page, '新建样式').click()
  const panel = page.locator('.style-panel')
  const preview = panel.locator('.style-preview')
  const patterns = await preview.evaluateHandle(canvas => {
    const count = { paints: 0 }
    const stroke = CanvasRenderingContext2D.prototype.stroke
    CanvasRenderingContext2D.prototype.stroke = function (...args) {
      if (this.canvas === canvas && this.strokeStyle instanceof CanvasPattern) count.paints++
      return stroke.apply(this, args)
    }
    return count
  })
  await panel.getByRole('textbox', { name: '样式名称' }).fill('图案样式')
  await panel.getByRole('combobox', { name: '图案' }).click()
  await page.getByRole('option', { name: '交叉网纹', exact: true }).click()
  await expect.poll(() => patterns.evaluate(count => count.paints)).toBeGreaterThan(0)
  const width = panel.getByRole('textbox', { name: '图案宽度' })
  await width.fill('0')
  await panel.getByRole('button', { name: '添加图层', exact: true }).click()
  await panel.getByRole('button', { name: '图层 1', exact: true }).click()
  await expect(width).toHaveValue('0')
  await panel.getByRole('button', { name: '保存样式' }).click()
  await expect(panel.getByRole('alert').filter({ hasText: '请检查线条图案' })).toBeVisible()
  await expect(undo(page)).toBeDisabled()
  await width.fill('9')
  await panel.getByRole('button', { name: '添加角度' }).click()
  await panel.getByRole('textbox', { name: '图案角度 3' }).fill('37')
  await panel.getByRole('button', { name: '保存样式' }).click()
  await expect(undo(page)).toBeEnabled()
  await page.getByRole('dialog', { name: '样式管理' }).getByRole('button', { name: '关闭' }).click()
  await expect(page.getByRole('dialog', { name: '样式管理' })).toBeHidden()
  const project = await savedProject(page)
  expect(project.pathStyles?.find(style => style.name === '图案样式')?.layers[0].hatch)
    .toMatchObject({ width: 9, height: 4, angles: [45, -45, 37] })
  await patterns.dispose()
})

test('station parameter reset uses every selected station and respects locks', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station overrides', {
    nodes: ['Alpha', 'Beta', 'Gamma'].map((name, index) => ({
      id: index + 1, name, position: [index * 120, 0], station: true, locked: index === 2,
      stationStyleId: 'builtin:jr', styleParams: index ? { gap: 20 + index, subSize: 9 } : {},
    })),
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  for (const name of ['Beta', 'Gamma', 'Alpha']) {
    await content.getByRole('button', { name, exact: true }).click({ modifiers: name === 'Beta' ? [] : ['Control'] })
  }
  const panel = page.locator('.inspector-panel .style-section-card')
  await expect(panel).toContainText('可编辑 2 站，已锁定 1 站')
  const row = panel.locator('.style-param-item').filter({ hasText: '站外文字间距' })
  await expect(row).toContainText('已覆盖 2 站')
  await row.getByRole('button', { name: '恢复继承' }).click()
  await expect(row).toContainText('已覆盖 1 站')
  await expect(row.getByRole('button', { name: '恢复继承' })).toBeDisabled()
  const slider = row.getByRole('slider')
  await slider.dispatchEvent('pointerdown', { pointerId: 7, button: 0 })
  await slider.fill('33')
  await expect(row).toContainText('已覆盖 3 站')
  await expect(row).toContainText('混合')
  await slider.dispatchEvent('pointerup', { pointerId: 7 })
  await expect(row).toContainText('已覆盖 3 站')
  await undo(page).click()
  await expect(row).toContainText('已覆盖 1 站')
  const saved = await savedProject(page)
  expect(saved.nodes!.find(n => n.id === 2)?.styleParams).toEqual({ subSize: 9 })
  expect(saved.nodes!.find(n => n.id === 3)?.styleParams).toEqual({ gap: 22, subSize: 9 })
})

test('the line context menu creates a linked badge at the clicked point and supports undo', async ({ page }) => {
  await start(page)
  await expect(page.locator('[data-editor-tool="lineCode"]')).toHaveCount(0)
  await openCanvasFixture(page, 'Direct line badge', {
    nodes: [{ id: 1, position: [-220, 0] }, { id: 2, position: [220, 0] }],
    mapLayers: [{ id: 4, name: 'Line layer' }],
    paths: [{ id: 3, name: 'Main line', secondaryName: 'Line subtitle', nodeIds: [1, 2], mapLayerId: 4 }],
    annotations: [{ id: 5, kind: 'lineBadge', text: 'Legacy badge', position: [-130, 0] }],
  })
  const point = await position(page, .56, .5)
  await page.mouse.click(point.x, point.y, { button: 'right' })
  await menu(page, '添加线路标识').click()
  await expect(undo(page)).toBeEnabled()
  const badge = (await savedProject(page)).annotations!.find(item => item.id !== 5)!
  expect(badge).toMatchObject({ kind: 'lineBadge', targetId: 3, mapLayerId: 4 })
  expect(badge.position![0]).toBeGreaterThan(0)
  expect(Math.abs(badge.position![1])).toBeLessThan(2)
  expect(badge.text).toBeUndefined()
  await undo(page).click()
  expect((await savedProject(page)).annotations).toEqual([
    expect.objectContaining({ id: 5, kind: 'lineBadge', text: 'Legacy badge' }),
  ])
})

test('interchange takes only station markers, resets the first click and reuses an existing connection', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Interchange creation', {
    nodes: [
      { id: 1, station: true, position: [-100, 0] },
      { id: 2, station: true, position: [0, 0] },
      { id: 3, station: true, position: [100, 0] },
      { id: 4, position: [0, 0] },
    ],
    interchanges: [{ id: 12, nodeIds: [2, 1], connectionType: 2 }],
  })
  await button(page, '缩放比例').click()
  const startTool = () => page.locator('.rail-bar').getByRole('button', { name: '换乘', exact: true }).click()
  const prompt = page.locator('.draft-bar').getByRole('status')
  const atStation = async (offset: number) => {
    const center = await position(page, .5, .5)
    return { x: center.x + offset, y: center.y }
  }
  const clickStation = async (offset: number) => {
    const point = await atStation(offset)
    await page.mouse.click(point.x, point.y)
  }
  await startTool()
  await expect(prompt).toHaveText('点击第一个车站')
  await clickStation(-100)
  await expect(prompt).toHaveText('点击第二个车站')
  await clickStation(-100)
  await expect(prompt).toHaveText('点击第二个车站')
  const center = await atStation(0)
  await page.mouse.move(center.x, center.y)
  const preview = await atStation(-50)
  await expect.poll(() => overlayAt(page, preview.x, preview.y)).toBe(true)
  await page.keyboard.press('Backspace')
  await expect(prompt).toHaveText('点击第一个车站')
  await expect(undo(page)).toBeDisabled()

  await clickStation(0)
  await expect(prompt).toHaveText('点击第二个车站')
  await clickStation(-100)
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')
  await expect(undo(page)).toBeDisabled()
  expect((await savedProject(page)).interchanges).toEqual([
    expect.objectContaining({ id: 12, nodeIds: [2, 1], connectionType: 2 }),
  ])

  await startTool()
  await clickStation(-100)
  await clickStation(100)
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).interchanges).toContainEqual(expect.objectContaining({ nodeIds: [1, 3] }))
  await undo(page).click()
  expect((await savedProject(page)).interchanges?.map(link => link.id)).toEqual([12])
})

test('a non-cluster interchange can be created, deleted with Delete and removed from the canvas menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  const nodes = [
    { id: 1, station: true, position: [-150, 0] },
    { id: 2, station: true, position: [150, 0] },
  ]
  await openCanvasFixture(page, '删除非站簇换乘', { nodes })
  await button(page, '缩放比例').click()
  await page.locator('.rail-bar:visible').getByRole('button', { name: '换乘', exact: true }).click()
  const selector = page.locator('.inspector-panel').getByRole('combobox', { name: '换乘类型', exact: true })
  await selector.click()
  await page.getByRole('option', { name: '站外换乘 · 虚线', exact: true }).click()
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x - 150, center.y)
  await page.mouse.click(center.x + 150, center.y)
  const added = await savedProject(page)
  expect(added.interchanges).toEqual([expect.objectContaining({ nodeIds: [1, 2], connectionType: 2 })])

  await page.locator('.map-host').locator('.surface').press('Delete')
  const deleted = await savedProject(page)
  expect(deleted.interchanges).toEqual([])
  expect(deleted.nodes).toEqual(added.nodes)
  await undo(page).click()
  expect((await savedProject(page)).interchanges).toEqual(added.interchanges)
  await redo(page).click()
  expect((await savedProject(page)).interchanges).toEqual([])
  await undo(page).click()

  await page.mouse.click(center.x, center.y, { button: 'right' })
  await menu(page, '删除').click()
  const fromMenu = await savedProject(page)
  expect(fromMenu.interchanges).toEqual([])
  expect(fromMenu.nodes).toEqual(added.nodes)

  await page.locator('.rail-bar:visible').getByRole('button', { name: '换乘', exact: true }).click()
  await selector.click()
  await page.getByRole('option', { name: '换乘站标记', exact: true }).click()
  await page.mouse.click(center.x - 150, center.y)
  await page.mouse.click(center.x + 150, center.y)
  expect((await savedProject(page)).interchanges).toEqual([
    expect.objectContaining({ nodeIds: [1, 2], connectionType: 3 }),
  ])
})

test('large-map deletion handles a cluster and unused resources atomically and respects locks and references', async ({ page }) => {
  const { benchmarkProject } = await import('./sample')
  await page.goto('/railability/asset-manifest.json')
  const result = await page.evaluate(async fixture => {
    const { RailMap } = await import(new URL('./map.js', location.href).href) as typeof import('@railability/editor-sdk')
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false })
    const cluster = { collection: 'interchanges', id: 6001 } as const
    const locked = { collection: 'interchanges', id: 6002 } as const
    const group = { collection: 'groups', id: 6003 } as const
    const usedStyle = { collection: 'pathStyles', id: 6004 } as const
    const unusedStyle = { collection: 'pathStyles', id: 6005 } as const
    const remove = (...targets: (typeof cluster | typeof locked | typeof group | typeof usedStyle | typeof unusedStyle)[]) =>
      map.editWithTool({ op: 'deleteSelection', targets })
    try {
      await map.loadProject({
        ...fixture,
        paths: fixture.paths.map((path, i) => i ? path : { ...path, styleId: usedStyle.id }),
        interchanges: [
          { id: cluster.id, nodeIds: [1, 2], connectionType: 4 },
          { id: locked.id, nodeIds: [3, 4], connectionType: 2, locked: true },
        ],
        groups: [{ id: group.id, name: 'Empty group' }],
        pathStyles: [
          { id: usedStyle.id, name: 'In use', layers: [{ width: 1 }] },
          { id: unusedStyle.id, name: 'Unused', layers: [{ width: 1 }] },
        ],
      })
      const rejected = [
        await remove(locked, group).then(() => false, () => true),
        await remove(cluster, usedStyle).then(() => false, () => true),
      ]
      const current = () => [cluster, locked, group, usedStyle, unusedStyle].map(target => !!map.get(target))
      const before = current()
      await remove(cluster, group, unusedStyle)
      const after = current()
      const nodes = map.getInfo().counts.nodes
      await map.undo()
      const undone = { items: current(), canUndo: map.getInfo().canUndo }
      await map.redo()
      return { before, after, undone, redone: current(), nodes, rejected }
    } finally { map.destroy() }
  }, benchmarkProject(5200))
  expect(result.rejected).toEqual([true, true])
  expect(result.before).toEqual([true, true, true, true, true])
  expect(result.after).toEqual([false, true, false, true, false])
  expect(result.undone).toEqual({ items: result.before, canUndo: false })
  expect(result.redone).toEqual(result.after)
  expect(result.nodes).toBe(5200)
})

test('deleting a line keeps its explicitly selected shared station selected', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '删除线路保留共用站', {
    nodes: [
      { id: 1, position: [-100, 0] },
      { id: 2, position: [0, 0], station: true, name: '共用站' },
      { id: 3, position: [100, 0] },
    ],
    paths: [
      { id: 4, name: '待删除线路', nodeIds: [1, 2] },
      { id: 5, name: '保留线路', nodeIds: [2, 3] },
    ],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: '待删除线路', exact: true }).click()
  await content.getByRole('button', { name: '沿线车站与节点 · 待删除线路', exact: true }).click()
  await content.locator('.line-outline').getByRole('button', { name: '共用站', exact: true }).click({ modifiers: ['Control'] })
  await page.locator('.map-host').locator('.surface').press('Delete')
  await expect(page.locator('.inspector-panel .panel-heading strong')).toHaveText('共用站')
  const project = await savedProject(page)
  expect(project.paths?.map(path => path.id)).toEqual([5])
  expect(project.nodes?.map(node => node.id)).toEqual([2, 3])
})

test('dragging a station onto another updates its line intervals and interchange members in one edit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openCanvasFixture(page, '合并带换乘的车站', {
    nodes: [
      { id: 1, station: true, position: [-120, 0] },
      { id: 2, station: true, position: [0, 0] },
      { id: 3, station: true, position: [120, 0] },
      { id: 4, position: [-240, 0] },
      { id: 5, position: [240, 0] },
    ],
    paths: [{ id: 10, nodeIds: [4, 1], geometry: { kind: 'polyline' } }],
    pathOverrides: [{ id: 11, pathId: 10, startNodeId: 4, endNodeId: 1, color: '#327abc' }],
    interchanges: [{ id: 12, nodeIds: [1, 3], connectionType: 2 }],
  })
  await button(page, '缩放比例').click()
  const center = await position(page, .5, .5)
  await page.mouse.move(center.x - 120, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x, center.y, { steps: 8 })
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  const merged = await savedProject(page)
  expect(merged.nodes?.map(node => node.id)).toEqual([2, 3, 4, 5])
  expect(merged.paths).toEqual([expect.objectContaining({ id: 10, nodeIds: [4, 2], vertexIds: [1, 2] })])
  expect(merged.pathOverrides).toEqual([
    expect.objectContaining({ id: 11, endNodeId: 2, endVertexId: 2, color: '#327abc' }),
  ])
  expect(merged.interchanges).toEqual([expect.objectContaining({ id: 12, nodeIds: [2, 3], connectionType: 2 })])
  await undo(page).click()
  expect((await savedProject(page)).interchanges).toEqual([expect.objectContaining({ id: 12, nodeIds: [1, 3] })])
  await expect(undo(page)).toBeDisabled()
})

test('the mobile tools omit the standalone badge and the interchange draft can be cancelled by touch', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await openCanvasFixture(page, 'Touch interchange', {
      nodes: [{ id: 1, station: true, position: [-70, 0] }, { id: 2, station: true, position: [70, 0] }],
    })
    await button(page, '缩放比例').tap()
    await page.locator('.editor-mobile-dock').getByRole('button', { name: '工具', exact: true }).tap()
    const tools = page.locator('.drawer-content')
    await expect(tools.getByRole('button', { name: '线路标识', exact: true })).toHaveCount(0)
    await tools.getByRole('button', { name: '换乘', exact: true }).tap()
    const prompt = page.locator('.draft-bar').getByRole('status')
    await expect(prompt).toHaveText('点击第一个车站')
    await expect(canvas(page)).toBeInViewport({ ratio: .99 })
    await expect.poll(() => page.locator('.editor-push-drawer').evaluate(element => element.scrollLeft)).toBe(0)
    const center = await position(page, .5, .5)
    await page.touchscreen.tap(center.x - 70, center.y)
    await expect(prompt).toHaveText('点击第二个车站')
    await button(page, '取消换乘').tap()
    await expect(prompt).toHaveCount(0)
    await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')
    await expect(undo(page)).toBeDisabled()
  } finally { await context.close() }
})

async function openSelectionPanMap(page: Page) {
  await page.getByTestId('open-project').setInputFiles({
    name: 'select-pan.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '平移测试' },
      nodes: [
        { id: 1, name: '西站', station: true, position: [0, 0] },
        { id: 2, name: '中央站', station: true, position: [200, 0] },
        { id: 3, name: '东站', station: true, position: [400, 0] },
      ],
      paths: [{ id: 4, name: '测试线', nodeIds: [1, 2, 3], color: '#d54e37' }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('平移测试')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
}

test('Select pans empty canvas and still moves a station on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openSelectionPanMap(page)
  await button(page, '小地图').press('Enter')
  const viewport = page.locator<SVGPolygonElement>('.minimap-viewport polygon')
  await expect(viewport).toHaveAttribute('points', /\S/)
  const left = () => viewport.evaluate(element => element.points.getItem(0).x)
  const original = await left()
  const empty = await position(page, .25, .33)
  await page.mouse.move(empty.x, empty.y)
  await page.mouse.down()
  await page.mouse.move(empty.x + 80, empty.y + 36, { steps: 8 })
  await expect.poll(left).toBeLessThan(original - .02)
  await page.mouse.up()
  await expect(page.locator('.mode-controls').getByRole('button', { name: '选择' })).toHaveAttribute('aria-pressed', 'true')
  await expect(undo(page)).toBeDisabled()
  await expect(title(page)).not.toContainText('*')
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站 / }).click()
  await content.locator('.object-results > li').filter({ has: button(page, '中央站') })
    .getByRole('button', { name: '定位', exact: true }).click()
  await expect(page.locator('.inspector-panel .panel-heading strong')).toHaveText('中央站')
  const center = await position(page, .5, .5)
  const beforeObjectDrag = await left()
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 50, center.y + 30, { steps: 8 })
  expect(await left()).toBeCloseTo(beforeObjectDrag)
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  const pending = page.waitForEvent('download')
  await button(page, '保存').click()
  const download = await pending
  const project = await readNativeProject(page, await readFile((await download.path())!))
  expect(project.nodes?.find(node => node.id === 2)?.position).not.toEqual([200, 0])
})

test('Select pans empty canvas by touch and still supports two-finger zoom', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await openSelectionPanMap(page)
    await page.locator('.stage-bottom-bar').getByRole('button', { name: '小地图' }).tap()
    const viewport = page.locator<SVGPolygonElement>('.minimap-viewport polygon')
    await expect(viewport).toHaveAttribute('points', /\S/)
    const left = () => viewport.evaluate(element => element.points.getItem(0).x)
    const original = await left()
    const point = await position(page, .25, .33)
    const cdp = await context.newCDPSession(page)
    const input = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await input('touchStart', [{ ...point, id: 0 }])
    await input('touchMove', [{ x: point.x + 50, y: point.y + 22, id: 0 }])
    await expect.poll(left).toBeLessThan(original - .02)
    await input('touchEnd', [])
    const zoom = page.locator('.zoom-readout')
    const initialZoom = parseInt(await zoom.innerText())
    const first = await position(page, .37, .32)
    const second = await position(page, .67, .32)
    await input('touchStart', [{ ...first, id: 0 }])
    await input('touchStart', [{ ...first, id: 0 }, { ...second, id: 1 }])
    await input('touchMove', [{ x: first.x - 36, y: first.y, id: 0 }, { x: second.x + 36, y: second.y, id: 1 }])
    await input('touchEnd', [])
    await expect.poll(async () => parseInt(await zoom.innerText())).toBeGreaterThan(initialZoom)
    await expect(page.locator('.mode-controls').getByRole('button', { name: '选择' })).toHaveAttribute('aria-pressed', 'true')
    await expect(undo(page)).toBeDisabled()
    await expect(title(page)).not.toContainText('*')
  } finally { await context.close() }
})

test('worksheet pastes bilingual rows as a draft and navigates the same column', async ({ page }) => {
  await start(page)
  await button(page, '工具箱').click()
  await button(page, '站序工作表').click()
  const names = page.getByRole('textbox', { name: '主站名', exact: true })
  const secondary = page.getByRole('textbox', { name: '副站名', exact: true })
  await names.first().evaluate(input => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', '海边\tSeaside\r\n山间\tHills\r\n')
    input.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
  })
  await expect(names.first()).toHaveValue('海边')
  await expect(secondary.nth(1)).toHaveValue('Hills')
  await expect(page.getByText('已修改 2 站', { exact: true })).toBeVisible()
  const startNode = page.getByRole('spinbutton', { name: '起始节点序号' })
  await startNode.fill('2')
  await expect(page.getByText('已修改 1 站', { exact: true })).toBeVisible()
  await startNode.fill('1')
  await expect(page.getByText('已修改 2 站', { exact: true })).toBeVisible()
  await secondary.first().press('Enter')
  await expect(secondary.nth(1)).toBeFocused()
  await secondary.nth(1).press('Shift+Enter')
  await expect(secondary.first()).toBeFocused()
  await button(page, '预览工作表修改').click()
  await expect(page.locator('.tool-result-row').first()).toContainText('海边 / Seaside')
  await expect(undo(page)).toBeDisabled()
  await button(page, '取消预览').click()
  await expect(names.first()).toHaveValue('海边')
  await button(page, '预览工作表修改').click()
  await button(page, '应用修改').click()
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: '海边', secondaryName: 'Seaside' }),
    expect.objectContaining({ name: '山间', secondaryName: 'Hills' }),
  ]))
  await undo(page).press('Enter', { delay: 45 })
  await expect(names.first()).not.toHaveValue('海边')
})

test('line tools inherit an existing section and only commit after preview', async ({ page }) => {
  await start(page)
  const original = { kind: 'quadratic', along: .37, normal: 0, followDirections: false }
  await openCanvasFixture(page, '区间批量编辑', {
    settings: { pathSelectionMode: 'section' },
    nodes: [-300, -180, -80, 180, 300].map((x, i) => ({
      id: i + 1, station: true, name: '原站 ' + (i + 1), position: [x, 0],
    })),
    paths: [{ id: 6, name: '工作线', nodeIds: [1, 2, 3, 4, 5], geometry: { kind: 'polyline' } }],
    pathOverrides: [{ id: 7, name: '工作区间', pathId: 6, startNodeId: 2, endNodeId: 4, geometry: original }],
  })
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  const toolbox = page.locator('.toolbox-panel')
  const scope = async () => {
    await expect(toolbox.getByRole('spinbutton', { name: '起始节点序号' })).toHaveValue('2')
    await expect(toolbox.getByRole('spinbutton', { name: '结束节点序号' })).toHaveValue('4')
  }
  async function openSectionTool(name: string) {
    await page.mouse.click(center.x + 40, center.y, { button: 'right' })
    await menu(page, name).click()
    await scope()
  }
  await openSectionTool('站序工作表')
  const names = toolbox.getByRole('textbox', { name: '主站名', exact: true })
  await expect(names).toHaveCount(3)
  await expect(names.first()).toHaveValue('原站 2')
  await toolbox.getByRole('button', { name: '整条线路', exact: true }).click()
  await expect(names).toHaveCount(5)
  await openSectionTool('等距整理')
  await toolbox.getByRole('button', { name: '预览沿线等距分布' }).click()
  await expect(toolbox.getByRole('button', { name: '应用修改', exact: true })).toBeEnabled()
  await expect(undo(page)).toBeDisabled()
  await toolbox.getByRole('button', { name: '应用修改', exact: true }).click()
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes?.map(node => node.position)).toEqual([[-300, 0], [-180, 0], [0, 0], [180, 0], [300, 0]])
  await undo(page).press('Enter', { delay: 45 })
  await openSectionTool('区间走线')
  await expect(toolbox.getByRole('textbox', { name: '沿线位置' })).toHaveValue('0.37')
  await toolbox.getByRole('textbox', { name: '曲线弯曲度' }).fill('0.45')
  await toolbox.getByRole('button', { name: '预览', exact: true }).click()
  await expect(toolbox.getByRole('button', { name: '应用修改', exact: true })).toBeEnabled()
  await expect(undo(page)).toBeDisabled()
  await expect.poll(() => page.locator<HTMLCanvasElement>('.editor-overlay-canvas').evaluate(layer => {
    const sample = document.createElement('canvas').getContext('2d')!
    sample.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent-danger').trim()
    sample.fillRect(0, 0, 1, 1)
    const [red, green, blue] = sample.getImageData(0, 0, 1, 1).data
    const pixels = layer.getContext('2d')!.getImageData(0, 0, layer.width, layer.height).data
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === red && pixels[i + 1] === green && pixels[i + 2] === blue && pixels[i + 3] > 128) return true
    }
    return false
  })).toBe(true)
  await toolbox.getByRole('button', { name: '应用修改', exact: true }).click()
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).pathOverrides).toEqual(expect.arrayContaining([expect.objectContaining({
    pathId: 6, startNodeId: 2, endNodeId: 4, geometry: { ...original, normal: .45 },
  })]))
  await undo(page).press('Enter', { delay: 45 })
  expect((await savedProject(page)).pathOverrides).toEqual([expect.objectContaining({ id: 7, geometry: original })])
})

test('drawing tools reuse saved legacy colors without editing the map', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.colors.v1', JSON.stringify({ saved: ['#abc'], recent: [] })))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await start(page)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  const library = page.locator('.field-color-library:visible').first()
  const trigger = library.getByRole('button', { name: '选择颜色' })
  const collapse = library.locator('.vl-collapse')
  const heightIsAnimating = () => collapse.evaluate(element => element.getAnimations()
    .some(animation => animation instanceof CSSTransition && animation.transitionProperty === 'grid-template-rows'))
  await trigger.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(heightIsAnimating).toBe(true)
  await library.getByRole('group', { name: '收藏颜色' }).getByRole('button', { name: '#aabbcc' }).click()
  await expect(page.locator('.editor-color input:visible').first()).toHaveValue('#aabbcc')
  await expect(library.getByRole('group', { name: '近期使用' }).getByRole('button', { name: '#aabbcc' })).toBeVisible()
  await library.getByRole('button', { name: '取消收藏颜色' }).click()
  await expect(library.getByRole('group', { name: '收藏颜色' })).toHaveCount(0)
  await trigger.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(heightIsAnimating).toBe(true)
  await expect(library.getByRole('group', { name: '常用颜色' })).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await trigger.press('Enter')
  await expect(collapse).toHaveCSS('transition-duration', '0s')
  await expect(library.getByRole('group', { name: '常用颜色' })).toBeVisible()
  await expect(undo(page)).toBeDisabled()
})

test('find and replace shortcut preserves the search draft across tool changes', async ({ page }) => {
  await start(page)
  await page.keyboard.press('Control+h')
  const find = page.getByRole('textbox', { name: '查找', exact: true })
  await find.fill('秋洲')
  await button(page, '返回').click()
  await page.keyboard.press('Control+h')
  await expect(find).toHaveValue('秋洲')
  await expect(undo(page)).toBeDisabled()
})

test('embedded conversion opens a native file only from the active converter frame', async ({ page, baseURL }) => {
  const local = new URL(baseURL!)
  local.hostname = 'localhost'
  await page.route(local.origin + '/**', async route => {
    const path = new URL(route.request().url()).pathname
    await route.fulfill({ response: await page.request.get(new URL(path, baseURL).href) })
  })
  await page.route('https://railab.cc/x2/**', route => route.fulfill({ contentType: 'text/html', body: '<title>Converter fixture</title>' }))
  await page.addInitScript(() => localStorage.setItem('railx.tutorialSeen', '1'))
  await page.goto(local.href)
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await button(page, '文件').click()
  await menu(page, '导入其他编辑器项目').click()
  const dialog = page.getByRole('dialog', { name: '导入其他编辑器项目' })
  const iframe = dialog.locator('iframe')
  await expect(iframe).toHaveAttribute('src', new RegExp(encodeURIComponent(local.origin)))
  const bytes = [...await readFile('public/default.railx')]
  await page.evaluate(bytes => {
    const buffer = Uint8Array.from(bytes).buffer
    window.parent.postMessage({ type: 'x2railx:result:v1', name: 'fixture.railx', bytes: buffer }, location.origin, [buffer])
  }, bytes)
  await expect(dialog).toBeVisible()
  const frame = iframe.contentFrame().locator('html')
  await frame.evaluate((_, { values, origin }) => {
    const buffer = Uint8Array.from(values).buffer
    parent.postMessage({ type: 'x2railx:result:v1', name: 'fixture.railx', bytes: buffer }, origin, [buffer])
  }, { values: bytes, origin: local.origin })
  await expect(dialog).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()
})

test('x2railx converts a dropped source and opens results from the dialog and standalone site', async ({ page, context, baseURL }) => {
  const converter = resolve('../x2railx/dist')
  test.skip(!await access(resolve(converter, 'index.html')).then(() => true, () => false), 'Build the sibling x2railx site first')
  const headers = await readFile('../Railability-Website/docs/public/_headers', 'utf8')
  const csp = headers.match(/^\s*Content-Security-Policy: (.+)$/m)![1]
  await context.route('https://railab.cc/x2/**', route => {
    const path = new URL(route.request().url()).pathname.slice('/x2/'.length) || 'index.html'
    return route.fulfill({ path: resolve(converter, path), headers: { 'Content-Security-Policy': csp } })
  })
  await context.route('https://preview.railab.cc/**', async route => {
    const local = new URL(new URL(route.request().url()).pathname, baseURL).href
    await route.fulfill({ response: await page.request.get(local) })
  })
  await start(page)
  const rmp = JSON.stringify({
    version: 78,
    graph: {
      attributes: { name: 'x2railx 地图' },
      nodes: [
        { key: 'a', attributes: { x: 200, y: 200, type: 'jr-east-basic', 'jr-east-basic': { names: ['中央站'] } } },
        { key: 'b', attributes: { x: 500, y: 200, type: 'jr-east-basic', 'jr-east-basic': { names: ['终点站'] } } },
      ],
      edges: [{ key: 'line', source: 'a', target: 'b', attributes: { type: 'simple', style: 'single-color', 'single-color': { color: ['test', '1', '#2255aa', '#ffffff'] } } }],
    },
  })
  await titleInput(page).fill('未保存的地图')
  await titleInput(page).press('Enter')
  await expect(title(page).getByTitle('未保存', { exact: true })).toBeVisible()
  await page.evaluate(source => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([source], '转换来源.json', { type: 'application/json' }))
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, cancelable: true }))
  }, rmp)
  const dialog = page.getByRole('dialog', { name: '导入其他编辑器项目' })
  const open = dialog.frameLocator('iframe').getByRole('button', { name: '在编辑器中打开' })
  await expect(open).toBeVisible()
  await open.click()
  const confirm = page.getByRole('dialog', { name: '地图有未保存的修改，继续？' })
  await confirm.getByRole('button', { name: '取消', exact: true }).click()
  await expect(titleInput(page)).toHaveValue('未保存的地图')
  await open.click()
  await confirm.getByRole('button', { name: '继续', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(titleInput(page)).toHaveValue('x2railx 地图')
  await expect(undo(page)).toBeDisabled()

  await page.goto('https://railab.cc/x2/?editorOrigin=https%3A%2F%2Fpreview.railab.cc')
  await page.locator('#fileInput').setInputFiles({ name: '独立转换.json', mimeType: 'application/json', buffer: Buffer.from(rmp) })
  const popup = page.waitForEvent('popup')
  await button(page, '在编辑器中打开').click()
  const editor = await popup
  await expect(titleInput(editor)).toHaveValue('x2railx 地图')
  await expect(undo(editor)).toBeDisabled()
  await button(editor, '文件').click()
  await menu(editor, '导入其他编辑器项目').click()
  await expect(editor.frameLocator('.converter-frame').getByText('选择地图文件')).toBeVisible()
})

test('downloads a compact copy without marking the current map as saved', async ({ page }) => {
  await start(page)
  await titleInput(page).fill('副本测试')
  await titleInput(page).press('Enter')
  await expect(title(page).getByTitle('未保存', { exact: true })).toBeVisible()
  await button(page, '文件').click()
  const pending = page.waitForEvent('download')
  await menu(page, '下载 RAILX 副本').click()
  const bytes = await readFile((await (await pending).path())!)
  expect((await readNativeProject(page, bytes)).metadata?.name).toBe('副本测试')
  await expect(title(page).getByTitle('未保存', { exact: true })).toBeVisible()
  await expect(undo(page)).toBeEnabled()
})

test('group filters find groups beyond the first page and reset on project change', async ({ page }) => {
  await start(page)
  const project = {
    schema: 'railx.project', version: 4, metadata: { name: '分组分页' },
    nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [200, 0] }],
    groups: Array.from({ length: 125 }, (_, i) => ({ id: 100 + i, name: 'Group ' + i })),
    paths: [{ id: 3, name: 'A', nodeIds: [1, 2], groupId: 224 }, { id: 4, name: 'B', nodeIds: [2, 1] }],
  }
  const open = page.getByTestId('open-project')
  const file = { name: 'groups.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) }
  await open.setInputFiles(file)
  const content = page.locator('.content-panel')
  await content.getByRole('textbox', { name: '搜索分组' }).fill('Group 124')
  await content.getByRole('combobox', { name: '按分组筛选' }).press('Enter')
  await page.getByRole('option', { name: 'Group 124', exact: true }).click()
  await expect(content.locator('.object-results .outline-label')).toHaveText(['A'])
  await open.setInputFiles(file)
  await expect(content.locator('.object-results .outline-label')).toHaveText(['A', 'B'])
  await expect(content.getByRole('textbox', { name: '搜索分组' })).toHaveValue('')
})

test('map search locates an annotation by secondary text or exact ID', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'search.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '双语文字' },
      annotations: [{ id: 425, text: '海峡', secondaryText: 'Strait', position: [20, 40] }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('双语文字')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  const input = search.getByRole('combobox')
  const result = search.getByRole('option').locator('.search-result-label')
  await input.fill('strait')
  await expect(result).toHaveText('海峡')
  await input.fill('#425')
  await expect(result).toHaveText('海峡')
  await input.press('Enter')
  await expect(search).toHaveCount(0)
  await expect(undo(page)).toBeDisabled()
})

test('SDK search and filtered outline refresh cached text after edits, history and project reload', async ({ page }) => {
  await page.goto('/railability/asset-manifest.json')
  const result = await page.evaluate(async () => {
    const { RailMap } = await import(new URL('./map.js', location.href).href) as typeof import('@railability/editor-sdk')
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false })
    const load = (name: string) => map.loadProject({
      schema: 'railx.project', version: 4,
      nodes: [{ id: 1, station: true, position: [0, 0], name }],
      annotations: [{ id: 2, text: 'X'.repeat(300) + ' ÉCHANGE', position: [20, 40] }],
    })
    const read = (text: string) => ({
      search: map.inspect({ op: 'searchObjects', text, includeNotes: true }).items.map(item => item.id),
      count: map.inspect({ op: 'outlineCounts', text })['nodes:stations'],
      outline: map.inspect({ op: 'outlineRows', collection: 'nodes', offset: 0, limit: 1, text, kind: 'stations' }).map(row => row.id),
    })
    try {
      await load('Échange')
      const before = read('échange')
      await map.edit([{ op: 'set', target: { collection: 'nodes', id: 1 }, field: '/name', value: '新站' }])
      const edited = [read('échange'), read('新站')]
      await map.undo()
      const undone = read('ÉCHANGE')
      await map.redo()
      const redone = read('新站')
      await load('Terminus')
      return { before, edited, undone, redone, reloaded: [read('新站'), read('terminus')] }
    } finally {
      map.destroy()
    }
  })
  const exchange = { search: [1, 2], count: 1, outline: [1] }
  const station = { search: [1], count: 1, outline: [1] }
  expect(result).toEqual({
    before: exchange,
    edited: [{ search: [2], count: 0, outline: [] }, station],
    undone: exchange,
    redone: station,
    reloaded: [{ search: [], count: 0, outline: [] }, station],
  })
})

test('map search ranks later exact matches above prefixes and hides notes in Browse', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '搜索排序', {
    nodes: [
      ...Array.from({ length: 55 }, (_, i) => ({ id: i + 1, station: true, name: '环线站 ' + i, position: [i * 15, 0] })),
      { id: 157, station: true, name: '环线站', secondaryName: 'Loop', position: [100, 100], locked: true },
    ],
    annotations: [{ id: 57, kind: 'note', text: '环线站', position: [200, 200] }],
  })
  const search = page.getByRole('dialog', { name: '搜索全图' })
  const input = search.getByRole('combobox')
  const options = search.getByRole('option')
  await page.keyboard.press('Control+k')
  await input.fill('环线站')
  await expect(options).toHaveCount(50)
  await expect(search.getByRole('status')).toHaveText('找到 57 项，显示前 50 项')
  await expect(options.first()).toContainText('Loop')
  await expect(options.first()).toContainText('已锁定')
  await input.fill('#57')
  await expect(options).toHaveCount(2)
  await expect(options.first()).toContainText('注释 · #57')
  await input.press('Escape')
  await chooseMode(page, '浏览模式')
  await page.keyboard.press('Control+k')
  await input.fill('#57')
  await expect(options).toHaveCount(1)
  await expect(options.first()).toContainText('车站 · #157')
  await expect(title(page)).not.toContainText('*')
})

test('Content selects every match across pages while keeping category and text filters', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '分页选择', {
    nodes: [
      ...Array.from({ length: 56 }, (_, i) => ({ id: i + 1, station: true, name: '换乘站 ' + i, position: [i * 15, 0] })),
      { id: 57, station: true, name: '别的车站', position: [100, 100] },
      { id: 58, station: false, name: '换乘站控制点', position: [200, 100] },
    ],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站\s/ }).click()
  await content.getByRole('textbox', { name: '搜索对象' }).fill('换乘站')
  await expect(content.locator('.object-results .outline-label')).toHaveCount(45)
  await content.getByRole('button', { name: '选择结果', exact: true }).click()
  await expect(page.locator('.status-items').filter({ hasText: '所选对象' })).toContainText('56')
  await expect(undo(page)).toBeDisabled()
})

test('large Content searches select only the latest matching objects', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '大型筛选测试', {
    nodes: Array.from({ length: 5200 }, (_, index) => ({
      id: index + 1, position: [index % 100 * 20, Math.floor(index / 100) * 20],
    })),
    paths: [
      { id: 6001, name: '筛选甲线路', nodeIds: [1, 2] },
      { id: 6002, name: '筛选乙线路', nodeIds: [3, 4] },
    ],
  })
  const content = page.locator('.content-panel')
  const search = content.getByRole('textbox', { name: '搜索对象', exact: true })
  await search.fill('甲线路')
  await search.fill('乙线路')
  const list = content.locator('.object-results')
  await expect(list.getByRole('button', { name: '筛选甲线路', exact: true })).toHaveCount(0)
  await expect(list.getByRole('button', { name: '筛选乙线路', exact: true })).toBeVisible()
  await content.getByRole('button', { name: '选择结果', exact: true }).click()
  await expect(page.locator('.inspector-panel .panel-heading')).toContainText('筛选乙线路')
  await search.fill('甲线路')
  await search.clear()
  await expect(list.locator('.outline-name')).toHaveCount(2)
  await expect(undo(page)).toBeDisabled()
})

test('a loop section can be created, restyled, reselected and deleted independently', async ({ page }) => {
  await start(page)
  const project = {
    schema: 'railx.project', version: 4, metadata: { name: '区间测试' },
    nodes: [
      { id: 1, name: '甲站', station: true, position: [0, 0] },
      { id: 2, name: '乙站', station: true, position: [500, 0] },
      { id: 3, name: '丙站', station: true, position: [200, 400] },
    ],
    paths: [{ id: 4, name: '环线', nodeIds: [1, 2, 3, 1], vertexIds: [11, 12, 13, 14], nextVertexId: 15 }],
  }
  await page.getByTestId('open-project').setInputFiles({
    name: 'sections.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)),
  })
  await expect(titleInput(page)).toHaveValue('区间测试')
  await page.locator('.object-results .outline-name').press('Enter', { delay: 45 })
  const inspector = page.locator('.inspector-panel')
  const header = inspector.getByRole('button', { name: '线路区间', exact: true })
  const panel = inspector.locator('.panel-section').filter({ has: page.getByRole('button', { name: '线路区间', exact: true }) })
  const expand = () => header.press('Enter', { delay: 45 })
  const choose = async (label: string, name: string) => {
    await inspector.getByRole('combobox', { name: label, exact: true }).press('Enter', { delay: 45 })
    await page.getByRole('option', { name, exact: true }).click({ delay: 45 })
  }
  await expand()
  await panel.getByRole('button', { name: '新增区间' }).press('Enter', { delay: 45 })
  await choose('区间起点', '3 · 丙站')
  await choose('区间终点', '4 · 甲站')
  await panel.getByRole('button', { name: '应用' }).press('Enter', { delay: 45 })
  const parent = inspector.getByRole('button', { name: '选择区间所属整线' })
  await expect(parent).toBeVisible()
  await choose('颜色模式', '线性渐变')
  await expect(inspector.getByRole('textbox', { name: '结束颜色', exact: true })).toBeVisible()
  await parent.press('Enter', { delay: 45 })
  await expand()
  await panel.getByRole('button', { name: '3 · 丙站 → 4 · 甲站' }).press('Enter', { delay: 45 })
  await expect(parent).toBeVisible()
  await expand()
  await panel.getByRole('button', { name: '调整区间起止点' }).press('Enter', { delay: 45 })
  await choose('区间终点', '2 · 乙站')
  await panel.getByRole('button', { name: '应用' }).press('Enter', { delay: 45 })
  await expect(panel.getByRole('button', { name: '调整区间起止点' })).toBeVisible()
  const save = page.waitForEvent('download')
  await button(page, '保存').press('Enter', { delay: 45 })
  const file = await save
  const serialized = await readNativeProject(page, await readFile((await file.path())!))
  expect(serialized.pathOverrides).toEqual([
    expect.objectContaining({ pathId: 4, startNodeId: 3, endNodeId: 2, startVertexId: 13, endVertexId: 12, paint: expect.objectContaining({ kind: 'linear' }) }),
  ])
  await inspector.getByRole('button', { name: '更多操作', exact: true }).press('Enter')
  await inspector.getByRole('button', { name: '删除', exact: true }).press('Enter', { delay: 45 })
  await expect(parent).toHaveCount(0)
  await page.locator('.object-results .outline-name').press('Enter', { delay: 45 })
  await expand()
  await expect(panel.getByRole('button', { name: '3 · 丙站 → 2 · 乙站' })).toHaveCount(0)
  await undo(page).press('Enter', { delay: 45 })
  await expect(panel.getByRole('button', { name: '3 · 丙站 → 2 · 乙站' })).toBeVisible()
})

test('station placement keeps independent typography and can be undone in one step', async ({ page }) => {
  await start(page)
  const labelLayout = {
    main: { offset: [12, 30], size: 21 },
    secondary: { offset: [-15, 10], size: 12 },
  }
  const project = {
    schema: 'railx.project', version: 4, metadata: { name: '站名位置测试' }, nodes: [{
      id: 1, station: true, name: '自定义车站', secondaryName: 'Custom station', position: [200, 200],
      labelLayout, labelOffset: [0, -32],
    }],
  }
  await page.getByTestId('open-project').setInputFiles({
    name: 'station.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)),
  })
  await expect(titleInput(page)).toHaveValue('站名位置测试')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('自定义车站')
  await search.getByRole('option', { name: '自定义车站' }).press('Enter', { delay: 45 })
  const inspector = page.locator('.inspector-panel')
  await inspector.getByRole('button', { name: '站名位置', exact: true }).press('Enter', { delay: 45 })
  const above = inspector.getByRole('button', { name: '上方', exact: true })
  await expect(above).toHaveAttribute('aria-pressed', 'false')
  await above.press('Enter', { delay: 45 })
  await expect(above).toHaveAttribute('aria-pressed', 'true')
  const save = page.waitForEvent('download')
  await button(page, '保存').press('Enter', { delay: 45 })
  const file = await save
  const serialized = await readNativeProject(page, await readFile((await file.path())!))
  expect(serialized.nodes?.[0]).toMatchObject({
    anchor: [0, -1], labelOffset: [0, -32], labelLayout: { ...labelLayout, alignToStation: true },
  })
  await undo(page).press('Enter', { delay: 45 })
  await expect(above).toHaveAttribute('aria-pressed', 'false')
  await expect(undo(page)).toBeDisabled()
})

for (const { touch, large } of [{ touch: false, large: false }, { touch: true, large: false }, { touch: false, large: true }]) {
  test(`dragging a saved line with ${touch ? 'touch' : 'a mouse'} previews, cancels and snaps in one undo step${large ? ' on a large map' : ''}`, async ({ browser }) => {
    const context = await browser.newContext(touch
      ? { locale: 'zh-CN', viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }
      : { locale: 'zh-CN' })
    const page = await context.newPage()
  try {
      await start(page)
      const data = {
        schema: 'railx.project', version: 4, metadata: { name: '端点延长' },
        nodes: [
          { id: 1, name: '起点', station: true, position: [100, 200] },
          { id: 2, name: '延长端', station: true, position: [400, 200] },
          { id: 3, name: '接续站', station: true, position: [520, 320] },
        ],
        paths: [{ id: 4, name: '延长测试线', nodeIds: [1, 2], color: '#c71962', geometry: { kind: 'orthogonal', corner: 0 } }],
      }
      if (large) {
        const { benchmarkProject } = await import('./sample')
        data.nodes.push(...benchmarkProject(5200).nodes.map(node => ({
          ...node, id: node.id + 100, position: [node.position[0] + 3000, node.position[1] + 3000],
        })))
      }
      await page.getByTestId('open-project').setInputFiles({
        name: 'extensions.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
      })
      await expect(titleInput(page)).toHaveValue('端点延长')
      const loc = async (name: string) => {
        await page.keyboard.press('Control+k')
        const search = page.getByRole('dialog', { name: '搜索全图' })
        await search.getByRole('combobox').fill(name)
        await search.getByRole('option').filter({ has: page.getByText(name, { exact: true }) }).press('Enter', { delay: 45 })
        await expect(search).toHaveCount(0)
      }
      await loc('延长端')
      const overlay = page.locator<HTMLCanvasElement>('.editor-overlay-canvas')
      async function plus() {
        return overlay.evaluate(canvas => {
          const bounds = canvas.getBoundingClientRect()
          const ctx = canvas.getContext('2d')!
          const { width, height } = canvas
          const { data } = ctx.getImageData(0, 0, width, height)
          let right = -1, top = height, bottom = 0
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const i = (y * width + x) * 4
              if (data[i] === 199 && data[i + 1] === 25 && data[i + 2] === 98 && data[i + 3] === 255) {
                right = Math.max(right, x)
                top = Math.min(top, y)
                bottom = Math.max(bottom, y)
              }
            }
          }
          return right < 0 ? null : { x: bounds.left + right * bounds.width / width - 7, y: bounds.top + (top + bottom) / 2 * bounds.height / height }
        })
      }
      await expect.poll(plus).not.toBeNull()
      const handle = (await plus())!
      const stage = (await canvas(page).boundingBox())!
      const zoom = parseFloat(await page.locator('.zoom-readout').innerText()) / 100
      const target = { x: stage.x + stage.width / 2 + 120 * zoom, y: stage.y + stage.height / 2 + 120 * zoom }
      const image = await overlay.evaluate(canvas => canvas.toDataURL())
      const cdp = touch ? await context.newCDPSession(page) : undefined
      const drag = async () => {
        if (!cdp) {
          await page.mouse.move(handle.x, handle.y)
          await page.mouse.down()
          await page.mouse.move(target.x, target.y, { steps: 8 })
          return
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [handle] })
        for (let i = 1; i <= 8; i++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
            x: handle.x + (target.x - handle.x) * i / 8, y: handle.y + (target.y - handle.y) * i / 8,
          }] })
        }
      }
      await drag()
      await expect.poll(() => overlay.evaluate(canvas => canvas.toDataURL())).not.toBe(image)
      await expect(undo(page)).toBeDisabled()
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
      else {
        await page.keyboard.press('Escape')
        await page.mouse.up()
      }
      await expect(undo(page)).toBeDisabled()
      await drag()
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await page.mouse.up()
      await expect(undo(page)).toBeEnabled()
      const download = page.waitForEvent('download')
      await page.keyboard.press('Control+s')
      const result = await readNativeProject(page, await readFile((await (await download).path())!))
      expect(result.paths?.[0].nodeIds).toEqual([1, 2, 3])
      expect(result.nodes).toHaveLength(data.nodes.length)
      await undo(page).press('Enter', { delay: 45 })
      await expect(undo(page)).toBeDisabled()
      await expect(redo(page)).toBeEnabled()
    } finally { await context.close() }
  })
}

test('drawing inherits full project geometry and can return to it within a draft', async ({ page }) => {
  await start(page)
  const preset = { kind: 'orthogonal', corner: 12, reverse: true }
  await page.getByTestId('open-project').setInputFiles({
    name: 'defaults.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '走线默认值' }, settings: { defaultPathGeometry: preset },
    })),
  })
  await expect(titleInput(page)).toHaveValue('走线默认值')
  await page.keyboard.press('l')
  await page.locator('.snap-bar-label').press('Enter', { delay: 45 })
  const geometry = button(page, '绘线走线')
  await expect(geometry).toHaveText('直角走线')
  await clickMap(page, .23, .45)
  await clickMap(page, .37, .61)
  await geometry.press('Enter', { delay: 45 })
  await expect(page.getByRole('menuitemradio', { name: '跟随项目默认' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('menuitemradio', { name: '不规则折线' }).press('Enter', { delay: 45 })
  await clickMap(page, .55, .68)
  await geometry.press('Enter', { delay: 45 })
  await page.getByRole('menuitemradio', { name: '跟随项目默认' }).press('Enter', { delay: 45 })
  await clickMap(page, .71, .79)
  await button(page, '完成绘线').press('Enter', { delay: 45 })
  await expect(undo(page)).toBeEnabled()
  const pending = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await pending).path())!))
  expect(project.settings?.defaultPathGeometry).toMatchObject(preset)
  const path = project.paths![0]
  expect(path.nodeIds).toHaveLength(4)
  expect(path.geometry).toMatchObject(preset)
  expect(project.pathOverrides).toEqual([expect.objectContaining({
    pathId: path.id, startNodeId: path.nodeIds[1], endNodeId: path.nodeIds[2], geometry: { kind: 'polyline' },
  })])
})

test('reversed clicks on the same existing span preserve both lines and reuse revisited junctions', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'junctions.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '共用连接点' },
      settings: { defaultPathGeometry: { kind: 'polyline' } },
      nodes: [{ id: 1, position: [0, 0], station: true }, { id: 2, position: [1000, 0], station: true }],
      paths: [{ id: 3, name: '横向线路', nodeIds: [1, 2], geometry: { kind: 'polyline' } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('共用连接点')
  await page.locator('.object-results > li').filter({ has: button(page, '横向线路') })
    .getByRole('button', { name: '定位', exact: true }).press('Enter', { delay: 45 })
  await page.keyboard.press('l')
  const stage = (await canvas(page).boundingBox())!
  const left: [number, number] = [stage.x + stage.width * .34, stage.y + stage.height / 2]
  const right: [number, number] = [stage.x + stage.width * .66, stage.y + stage.height / 2]
  await page.mouse.click(...right)
  await page.mouse.click(...left)
  await clickMap(page, .48, .7)
  await page.mouse.click(...right)
  await button(page, '完成绘线').press('Enter', { delay: 45 })
  await expect(undo(page)).toBeEnabled()
  const pending = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await pending).path())!))
  expect(project.paths).toHaveLength(2)
  const [original, created] = project.paths!
  expect(original.nodeIds).toEqual([1, created.nodeIds[1], created.nodeIds[0], 2])
  expect(created.nodeIds).toHaveLength(4)
  expect(created.nodeIds[0]).toBe(created.nodeIds[3])
  expect(project.nodes).toHaveLength(5)
  await undo(page).press('Enter', { delay: 45 })
  await expect(undo(page)).toBeDisabled()
  await expect(page.locator('.object-results .outline-label')).toHaveText(['横向线路'])
})

test('clicking an adjacent interval creates no override until a property changes', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'pick-interval.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '区间选择' },
      settings: { pathSelectionMode: 'interval' },
      nodes: [
        { id: 1, name: '甲站', station: true, position: [-400, 0] },
        { id: 2, name: '乙站', station: true, position: [400, 0] },
      ],
      paths: [{
        id: 3, name: '测试线路', nodeIds: [1, 2], color: '#487ad9',
        geometry: { kind: 'polyline' }, vertexIds: [10, 11], nextVertexId: 12,
      }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('区间选择')
  const content = page.locator('.content-panel')
  await content.locator('.object-results > li').filter({ has: button(page, '测试线路') })
    .getByRole('button', { name: '定位', exact: true }).press('Enter', { delay: 45 })
  async function expectIntervalCount(count: number) {
    const category = content.getByRole('combobox', { name: '更多类别' })
    await category.click()
    await expect(page.getByRole('option', { name: /^区间样式/ })).toHaveText(new RegExp('区间样式\\s*' + count))
    await category.press('Escape')
  }
  await clickMap(page, .5, .5)
  const inspector = page.locator('.inspector-panel')
  await expect(inspector.locator('.panel-heading strong')).toHaveText('甲站 → 乙站')
  await expect(page.locator('.status-items').first()).toContainText('节点区间')
  await expect(inspector.getByRole('textbox', { name: '颜色（留空跟随整线）', exact: true })).toHaveValue('#487ad9')
  await expect(undo(page)).toBeDisabled()
  await expectIntervalCount(0)
  const middle = await position(page, .5, .5)
  await page.mouse.click(middle.x, middle.y, { button: 'right' })
  await expect(menu(page, '属性')).toBeVisible()
  await expect(menu(page, '删除')).toHaveCount(0)
  await menu(page, '属性').press('Enter', { delay: 45 })
  await expect(inspector.locator('.panel-heading strong')).toHaveText('甲站 → 乙站')
  await inspector.getByRole('combobox', { name: '颜色模式', exact: true }).press('Enter', { delay: 45 })
  await page.getByRole('option', { name: '线性渐变', exact: true }).click({ delay: 45 })
  await expectIntervalCount(1)
  const pending = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await pending).path())!))
  expect(project.pathOverrides).toEqual([expect.objectContaining({
    pathId: 3, startVertexId: 10, endVertexId: 11, paint: expect.objectContaining({ kind: 'linear' }),
  })])
  expect(project.pathOverrides?.[0].color).toBeUndefined()
  await undo(page).press('Enter', { delay: 45 })
  await expectIntervalCount(0)
  await expect(undo(page)).toBeDisabled()
})

test('hovering adjacent intervals follows the underlying line section without selecting it', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'hover-intervals.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '悬停区间测试' },
      settings: { pathSelectionMode: 'interval' },
      nodes: [-500, 0, 500].map((x, i) => ({ id: i + 1, station: false, position: [x, 0] })),
      paths: [{ id: 4, name: '悬停线路', nodeIds: [1, 2, 3], geometry: { kind: 'polyline' } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('悬停区间测试')
  await page.locator('.content-panel .object-results > li').filter({ has: button(page, '悬停线路') })
    .getByRole('button', { name: '定位', exact: true }).press('Enter', { delay: 45 })
  await clickMap(page, .32, .72)
  const status = page.locator('.status-items').first()
  await expect(status).toContainText('未选择对象')
  const center = await position(page, .5, .5)
  const offset = 225 * Number.parseFloat(await page.locator('.zoom-readout').innerText()) / 100
  const left = center.x - offset
  const right = center.x + offset
  await page.mouse.move(left, center.y)
  await expect.poll(() => Promise.all([overlayAt(page, left, center.y), overlayAt(page, right, center.y)])).toEqual([true, false])
  await page.mouse.move(right, center.y)
  await expect.poll(() => Promise.all([overlayAt(page, left, center.y), overlayAt(page, right, center.y)])).toEqual([false, true])
  await page.mouse.move(0, 0)
  await expect.poll(() => overlayAt(page, right, center.y)).toBe(false)
  await expect(status).toContainText('未选择对象')
  await expect(undo(page)).toBeDisabled()
})

test('canvas selection uses the last existing section and falls back to the line', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'pick-section.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '已有区间选择' },
      settings: { pathSelectionMode: 'section' },
      nodes: [-450, -150, 150, 450].map((x, i) => ({ id: i + 1, station: true, position: [x, 0] })),
      paths: [{ id: 5, name: '测试线路', nodeIds: [1, 2, 3, 4], geometry: { kind: 'polyline' } }],
      pathOverrides: [
        { id: 6, name: '底层区间', pathId: 5, startNodeId: 1, endNodeId: 3, color: '#2563eb' },
        { id: 7, name: '上层区间', pathId: 5, startNodeId: 2, endNodeId: 3, color: '#c71962' },
      ],
    })),
  })
  await expect(titleInput(page)).toHaveValue('已有区间选择')
  await page.locator('.object-results > li').filter({ has: button(page, '测试线路') })
    .getByRole('button', { name: '定位', exact: true }).press('Enter', { delay: 45 })
  await clickMap(page, .5, .5)
  const heading = page.locator('.inspector-panel .panel-heading strong')
  await expect(heading).toHaveText('上层区间')
  const bounds = (await canvas(page).boundingBox())!
  const zoom = Number.parseFloat(await page.locator('.zoom-readout').innerText()) / 100
  await page.mouse.click(bounds.x + bounds.width / 2 + 300 * zoom, bounds.y + bounds.height / 2)
  await expect(heading).toHaveText('测试线路')
  await expect(undo(page)).toBeDisabled()
})

test('Shift-click toggles objects and dragging empty canvas preserves the selection', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'select-multiple.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '选择测试' },
      nodes: [
        { id: 1, name: '中心站', station: true, position: [0, 0] },
        { id: 2, name: '东站', station: true, position: [90, 0] },
        { id: 3, name: '西站', station: true, position: [-90, 0] },
      ],
    })),
  })
  await expect(titleInput(page)).toHaveValue('选择测试')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('中心站')
  await search.getByRole('option', { name: '中心站' }).press('Enter', { delay: 45 })
  const bounds = (await canvas(page).boundingBox())!
  const zoom = Number.parseFloat(await page.locator('.zoom-readout').innerText()) / 100
  const x = bounds.x + bounds.width / 2 + 90 * zoom
  const y = bounds.y + bounds.height / 2
  await page.keyboard.down('Shift')
  await page.mouse.click(x, y)
  await page.keyboard.up('Shift')
  const bar = page.getByRole('group', { name: '选区操作' })
  await expect(bar).toContainText('2')
  const multi = page.locator('.content-panel').getByRole('button', { name: '多选', exact: true })
  await multi.press('Enter', { delay: 45 })
  await page.mouse.click(bounds.x + bounds.width / 2 - 90 * zoom, y)
  await expect(bar).toContainText('3')
  await page.mouse.click(x, y)
  await expect(bar).toContainText('2')
  await multi.press('Enter', { delay: 45 })
  const empty = await position(page, .18, .65)
  await page.mouse.move(empty.x, empty.y)
  await page.mouse.down()
  await page.mouse.move(empty.x + 45, empty.y + 40, { steps: 8 })
  await page.mouse.up()
  await expect(bar).toContainText('2')
  await expect(undo(page)).toBeDisabled()
  await page.mouse.click(empty.x, empty.y)
  await expect(bar).toHaveCount(0)
})

test('overview clicks select a saved combination while dragging across it pans', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'overview-selection.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '概览选择测试' },
      nodes: [
        { id: 1, name: '中心站', station: true, position: [0, 0], combinationId: 10 },
        { id: 2, name: '组合站', station: true, position: [600, 0], combinationId: 10 },
        { id: 3, position: [-4000, 0] }, { id: 4, position: [4000, 0] },
      ],
      paths: [{ id: 5, nodeIds: [3, 1, 2, 4], geometry: { kind: 'polyline' } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('概览选择测试')
  await expect.poll(async () => Number.parseFloat(await page.locator('.zoom-readout').innerText())).toBeLessThan(25)
  await clickMap(page, .5, .5)
  const bar = page.getByRole('group', { name: '选区操作' })
  await expect(bar).toContainText('2')
  const center = await position(page, .5, .5)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await expect(page.locator('.railability-map')).toHaveClass(/is-select-panning/)
  await page.mouse.move(center.x - 60, center.y + 45, { steps: 8 })
  await page.mouse.up()
  await expect(bar).toContainText('2')
  await expect(undo(page)).toBeDisabled()
})

test('moving an existing station previews its own marker and leaves the document intact until release', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.snap', JSON.stringify({
      station: false, node: false, alignment: false, parallel: false, length: false, grid: false,
    }))
  })
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'station-drag-preview.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '已有车站拖动' },
      settings: { stationFill: '#7c18a3' },
      nodes: [
        { id: 1, station: true, name: '迁移车站', position: [0, 0], labelOffset: [0, -65] },
        { id: 2, position: [-330, 50] }, { id: 3, position: [330, 50] },
      ],
      paths: [{ id: 4, nodeIds: [2, 1, 3], color: '#d53b22', geometry: { kind: 'quadratic', normal: .3 } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('已有车站拖动')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('迁移车站')
  await search.getByRole('option', { name: '迁移车站' }).press('Enter', { delay: 45 })
  await expect(search).toHaveCount(0)
  const startAt = await position(page, .5, .5)
  const finishAt = { x: startAt.x + 120, y: startAt.y + 85 }
  const scene = canvas(page).locator('#mapCanvas')
  const overlay = page.locator('.editor-overlay-canvas')
  const color = [124, 24, 163]
  await expect.poll(() => colorAt(scene, startAt, color)).toBe(true)
  await clickMap(page, .24, .24)
  await expect(page.locator('.status-items').first()).toContainText('未选择对象')
  await page.mouse.move(startAt.x, startAt.y)
  await expect.poll(() => overlayAt(page, startAt.x + 11, startAt.y)).toBe(true)
  await page.mouse.down()
  await page.mouse.move(finishAt.x, finishAt.y, { steps: 5 })
  await expect.poll(() => colorAt(overlay, finishAt, color)).toBe(true)
  await expect.poll(() => colorAt(scene, startAt, color)).toBe(false)
  await expect(undo(page)).toBeDisabled()
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  await expect.poll(() => colorAt(scene, finishAt, color)).toBe(true)
  await undo(page).press('Enter', { delay: 45 })
  await expect.poll(() => colorAt(scene, startAt, color)).toBe(true)
  await expect(undo(page)).toBeDisabled()
})

test('dragging a node replaces its complete connected path and restores it on Escape', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Connected path drag', {
    nodes: [
      { id: 1, station: true, name: 'Drag station', position: [0, 0], labelOffset: [0, -55] },
      ...[-360, -240, -120, 120, 240, 360].map((x, i) => ({ id: i + 2, position: [x, 0] })),
      { id: 8, position: [-320, -120] }, { id: 9, position: [320, -120] },
    ],
    paths: [
      { id: 10, nodeIds: [2, 3, 4, 1, 5, 6, 7], color: '#d53b22', geometry: { kind: 'polyline' } },
      { id: 11, nodeIds: [8, 9], color: '#237e6d', geometry: { kind: 'polyline' } },
    ],
  })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog').filter({ has: page.getByRole('combobox') })
  await search.getByRole('combobox').fill('Drag station')
  await search.getByRole('option', { name: 'Drag station' }).press('Enter', { delay: 45 })
  await expect(search).toHaveCount(0)
  // The search may already zoom to 100%, so only use the reset control when needed.
  if (await page.locator('.zoom-readout').textContent() !== '100%') {
    await page.locator('.zoom-readout').click()
  }
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  const old = { x: center.x + 60, y: center.y }
  const moved = { x: old.x, y: old.y + 48 }
  const farEnd = { x: center.x + 265, y: center.y }
  const unrelated = { x: center.x + 30, y: center.y - 120 }
  const scene = canvas(page).locator('#mapCanvas')
  const overlay = page.locator('.editor-overlay-canvas')
  const rail = [213, 59, 34]
  const other = [35, 126, 109]
  await expect.poll(() => colorAt(scene, old, rail)).toBe(true)
  await expect.poll(() => colorAt(scene, farEnd, rail)).toBe(true)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x, center.y + 96, { steps: 6 })
  await expect.poll(() => colorAt(scene, old, rail)).toBe(false)
  await expect.poll(() => colorAt(overlay, moved, rail)).toBe(true)
  await expect.poll(() => colorAt(overlay, farEnd, rail)).toBe(true)
  await expect.poll(() => colorAt(scene, unrelated, other)).toBe(true)
  await expect(undo(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect.poll(() => colorAt(scene, old, rail)).toBe(true)
  await expect.poll(() => colorAt(overlay, moved, rail)).toBe(false)
  await expect(undo(page)).toBeDisabled()
})

test('the long-polyline drag preview clips offscreen geometry and preserves visible strokes', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 480 })
  await page.goto('/railability/asset-manifest.json')
  const samples = await page.evaluate(async () => {
    const { RailMap } = await import(new URL('./map.js', location.href).href) as typeof import('@railability/editor-sdk')
    type Point = [number, number]
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0'
    document.body.append(host)
    const nodes = Array.from({ length: 1600 }, (_, i) => ({ id: i + 1, position: [i * 5, i % 2 * 25] as Point }))
    const map = await RailMap.create(host, { editable: true, controls: false })
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 480
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const lineTo = Path2D.prototype.lineTo
    let segments = 0
    Path2D.prototype.lineTo = function (x: number, y: number) {
      segments++
      lineTo.call(this, x, y)
    }
    const paint = (point: Point, clip: boolean) => {
      ctx.resetTransform()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const [x, y] = map.project([0, 0])
      const [xx, xy] = map.project([256, 0])
      const [yx, yy] = map.project([0, 256])
      ctx.setTransform((xx - x) / 256, (xy - y) / 256, (yx - x) / 256, (yy - y) / 256, x, y)
      segments = 0
      map.drawEditorNodeDrag(ctx, point, clip)
      return { pixels: ctx.getImageData(0, 0, canvas.width, canvas.height).data, segments }
    }
    const compare = (point: Point) => {
      const full = paint(point, false)
      const clipped = paint(point, true)
      let painted = 0
      let different = 0
      for (let i = 0; i < full.pixels.length; i += 4) {
        if (!full.pixels[i + 3] && !clipped.pixels[i + 3]) continue
        painted++
        if ([0, 1, 2, 3].some(c => Math.abs(full.pixels[i + c] - clipped.pixels[i + c]) > 24)) different++
      }
      return { painted, ratio: different / painted, full: full.segments, clipped: clipped.segments }
    }
    try {
      const load = (corner: number) => map.loadProject({
        schema: 'railx.project', version: 4, nodes,
        paths: [{ id: 2000, kind: 'rail', nodeIds: nodes.map(node => node.id), color: '#bd293f',
          cap: 'square', geometry: { kind: 'polyline', corner } }],
      })
      await load(0)
      map.setCenter([4000, 15], 1)
      map.setEditorDragTarget({ collection: 'nodes', id: 801 }, false, true)
      const flat = compare([4000, 65])
      map.setRotation(30)
      map.setCenter([4350, 15], 1.4)
      const rotated = compare([4000, 65])
      map.setEditorDragTarget({ collection: 'nodes', id: 1600 }, false, true)
      const movedIntoView = compare([4300, 90])
      map.setEditorDragTarget()
      await load(8)
      map.setCenter([4000, 15], 1)
      map.setEditorDragTarget({ collection: 'nodes', id: 801 }, false, true)
      const rounded = compare([4000, 65])
      return { flat, rotated, movedIntoView, rounded }
    } finally {
      Path2D.prototype.lineTo = lineTo
      map.destroy()
    }
  })
  for (const result of [samples.flat, samples.rotated, samples.movedIntoView]) {
    expect(result.painted).toBeGreaterThan(1000)
    expect(result.ratio).toBeLessThan(0.01)
    expect(result.full).toBeGreaterThan(1500)
    expect(result.clipped).toBeLessThan(400)
  }
  expect(samples.rounded.painted).toBeGreaterThan(1000)
  expect(samples.rounded.ratio).toBe(0)
})

test('undo and redo repaint local annotation, node and path changes without resetting the scene', async ({ page }) => {
  await start(page)
  const result = await page.evaluate(async () => {
    const module = new URL('railability/map.js', document.baseURI).href
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(module)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false, attribution: false, background: false,
      project: {
        schema: 'railx.project', version: 4,
        nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [110, 40] },
          { id: 5, position: [260, 120], locked: true }],
        paths: [{ id: 3, nodeIds: [1, 2], width: 6, geometry: { kind: 'polyline' } }],
        annotations: [{ id: 4, text: 'Original', position: [40, 80] }],
      },
    })
    const scene = host.querySelector('.railability-map')!.shadowRoot!.querySelector('#mapCanvas')!
    const observer = new MutationObserver(records => { resets += records.length })
    let frames = 0
    let resets = 0
    const painted = () => new Promise<void>(resolve => {
      const off = map.on('render', () => { off(); frames++; resolve() })
    })
    const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const cycle = async (read: () => unknown) => {
      await settle()
      const undone = painted()
      await map.undo()
      const previous = read()
      await undone
      const redone = painted()
      await map.redo()
      const current = read()
      await redone
      return [previous, current]
    }
    try {
      map.setCenter([40, 40], 1)
      await settle()
      observer.observe(scene, { attributeFilter: ['width'] })
      const label = { collection: 'annotations', id: 4 } as const
      await map.edit([{ op: 'set', target: label, field: '/text', value: 'Updated' }])
      await settle()
      resets = 0
      const text = await cycle(() => map.get(label)?.text)
      const textResets = resets
      const point = await map.create('nodes', { position: [40, 30], station: false })
      await settle()
      resets = 0
      const nodes = await cycle(() => map.get({ collection: 'nodes', id: point.id })?.position ?? null)
      const nodeResets = resets
      const target = { collection: 'paths', id: 3 } as const
      await map.edit([{ op: 'set', target, field: '/width', value: 10 }])
      await settle()
      resets = 0
      const widths = await cycle(() => map.get(target)?.width)
      return { text, nodes, widths, frames, textResets, nodeResets, pathResets: resets }
    } finally {
      observer.disconnect()
      map.destroy()
      host.remove()
    }
  })
  expect(result).toEqual({
    text: ['Original', 'Updated'], nodes: [null, [40, 30]], widths: [6, 10], frames: 6,
    textResets: 0, nodeResets: 0, pathResets: 0,
  })
})

test('undo and redo preserve imported object order and the active line isolation', async ({ page }) => {
  await start(page)
  const result = await page.evaluate(async () => {
    const module = new URL('railability/map.js', document.baseURI).href
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(module)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, {
      editable: true, controls: false, attribution: false, background: false,
      project: {
        schema: 'railx.project', version: 4,
        nodes: [
          { id: 4, position: [150, 140] }, { id: 2, position: [150, 0] },
          { id: 1, position: [0, 0], station: true, name: 'Original' }, { id: 3, position: [0, 140] },
        ],
        paths: [
          { id: 20, nodeIds: [3, 4], color: '#be341a', geometry: { kind: 'polyline' } },
          { id: 10, nodeIds: [1, 2], color: '#0857c1', geometry: { kind: 'polyline' } },
        ],
      },
    })
    const scene = host.querySelector('.railability-map')!.shadowRoot!.querySelector<HTMLCanvasElement>('#mapCanvas')!
    let resets = 0
    const observer = new MutationObserver(records => { resets += records.length })
    const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const hasOtherLine = () => {
      const [x, y] = map.project([70, 140])
      const rect = scene.getBoundingClientRect()
      const left = Math.round((x - rect.left) * scene.width / rect.width)
      const top = Math.round((y - rect.top) * scene.height / rect.height)
      const rgb = scene.getContext('2d')!.getImageData(left, top, 1, 1).data
      return rgb[0] === 190 && rgb[1] === 52 && rgb[2] === 26
    }
    const target = { collection: 'nodes', id: 1 } as const
    const rename = (name: string) => map.edit([{ op: 'set', target, field: '/name', value: name }])
    async function cycle() {
      resets = 0
      await map.undo()
      await settle()
      const undo = [map.get(target)?.name, hasOtherLine()]
      await map.redo()
      await settle()
      const redo = [map.get(target)?.name, hasOtherLine()]
      return { undo, redo, resets }
    }
    try {
      map.setCenter([75, 70], 1)
      await settle()
      observer.observe(scene, { attributeFilter: ['width'] })
      await rename('In map')
      await settle()
      const fullMap = await cycle()
      await map.setOverrides([{ target: { collection: 'paths', id: 10 }, fields: { '/isolateLine': true } }])
      await settle()
      await rename('In isolation')
      await settle()
      const isolated = await cycle()
      const project = map.exportProject()
      await map.setOverrides([])
      await settle()
      return { fullMap, isolated, nodes: project.nodes?.map(node => node.id),
        paths: project.paths?.map(path => path.id), otherLineAfterExit: hasOtherLine() }
    } finally {
      observer.disconnect()
      map.destroy()
      host.remove()
    }
  })
  expect(result).toEqual({
    fullMap: { undo: ['Original', true], redo: ['In map', true], resets: 0 },
    isolated: { undo: ['In map', false], redo: ['In isolation', false], resets: 0 },
    nodes: [4, 2, 1, 3], paths: [20, 10], otherLineAfterExit: true,
  })
})

test('moving filled terrain reuses the retained scene until commit and restores it on Escape', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.snap', JSON.stringify({
    station: false, node: false, alignment: false, parallel: false, length: false, grid: false,
  })))
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'terrain-drag-preview.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '地形拖动预览' },
      nodes: [[-84, -52], [84, -52], [84, 52], [-84, 52]].map((position, i) => ({ id: i + 1, position })),
      paths: [{ id: 5, name: '湖面', kind: 'terrain', filled: true, nodeIds: [1, 2, 3, 4],
        color: '#237e6d', geometry: { kind: 'polyline', corner: 12 } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('地形拖动预览')
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const startAt = await position(page, .5, .5)
  const finishAt = { x: startAt.x + 185, y: startAt.y + 38 }
  const scene = canvas(page).locator('#mapCanvas')
  const overlay = page.locator('.editor-overlay-canvas')
  const color = [35, 126, 109]
  await expect.poll(() => colorAt(scene, startAt, color)).toBe(true)
  const dragTo = async () => {
    await page.mouse.move(startAt.x, startAt.y)
    await page.mouse.down()
    await page.mouse.move(finishAt.x, finishAt.y, { steps: 6 })
    await expect.poll(() => colorAt(overlay, finishAt, color)).toBe(true)
    await expect.poll(() => colorAt(scene, startAt, color)).toBe(false)
    await expect(undo(page)).toBeDisabled()
  }
  await dragTo()
  const paintCount = await scene.evaluateHandle(element => {
    const state = { count: 0 }
    const observer = new MutationObserver(changes => { state.count += changes.length })
    observer.observe(element, { attributeFilter: ['width'] })
    return { state, observer }
  })
  await page.mouse.move(finishAt.x - 35, finishAt.y + 30, { steps: 9 })
  await page.mouse.move(finishAt.x, finishAt.y, { steps: 9 })
  expect(await paintCount.evaluate(({ state, observer }) => { observer.disconnect(); return state.count })).toBe(0)
  await paintCount.dispose()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect.poll(() => colorAt(scene, startAt, color)).toBe(true)
  await expect.poll(() => colorAt(overlay, finishAt, color)).toBe(false)
  await expect(undo(page)).toBeDisabled()
  await dragTo()
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  await expect.poll(() => colorAt(scene, finishAt, color)).toBe(true)
  const pending = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await pending).path())!))
  expect(project.nodes?.map(node => node.position)).toEqual([
    [101, -14], [269, -14], [269, 90], [101, 90],
  ])
  await undo(page).press('Enter', { delay: 45 })
  await expect.poll(() => colorAt(scene, startAt, color)).toBe(true)
  await expect(undo(page)).toBeDisabled()
})

test('selected filled terrain can be moved at overview zoom', async ({ page }) => {
  await start(page)
  const nodes = [[-4000, 0], [4000, 0], [-360, -260], [360, -260], [360, 260], [-360, 260]]
    .map((position, i) => ({ id: i + 1, position }))
  await page.getByTestId('open-project').setInputFiles({
    name: 'terrain-overview.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '地形概览拖动' }, nodes,
      paths: [{ id: 7, kind: 'terrain', filled: true, nodeIds: [3, 4, 5, 6], color: '#237e6d' }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('地形概览拖动')
  await expect.poll(async () => Number.parseFloat(await page.locator('.zoom-readout').innerText())).toBeLessThan(25)
  const from = await position(page, .5, .5)
  const to = { x: from.x + 133, y: from.y + 73 }
  const scene = canvas(page).locator('#mapCanvas')
  const overlay = page.locator('.editor-overlay-canvas')
  const color = [35, 126, 109]
  await expect.poll(() => colorAt(scene, from, color)).toBe(true)
  await page.mouse.click(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await expect.poll(() => colorAt(overlay, to, color)).toBe(true)
  await expect.poll(() => colorAt(scene, from, color)).toBe(false)
  await page.mouse.up()
  await expect.poll(() => colorAt(scene, to, color)).toBe(true)
  await expect(undo(page)).toBeEnabled()
})

test('unselected control nodes are visible in edit mode', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'control-markers.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '节点标记' },
      nodes: [{ id: 1, position: [0, 0] }, { id: 2, position: [64, 0], visible: false }, { id: 3, position: [-64, 0], visible: false }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('节点标记')
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const scene = canvas(page).locator('#mapCanvas')
  const markerWidth = () => scene.evaluate((layer: HTMLCanvasElement) => {
    const { width, height } = layer
    const { data } = layer.getContext('2d')!.getImageData(0, 0, width, height)
    let left = width
    let right = -1
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 82 || data[i + 1] !== 101 || data[i + 2] !== 115) continue
      const x = i / 4 % width
      left = Math.min(left, x)
      right = Math.max(right, x)
    }
    return right < 0 ? 0 : (right - left + 1) * layer.getBoundingClientRect().width / width
  })
  await expect.poll(markerWidth).toBeGreaterThan(1)
  expect(await markerWidth()).toBeLessThan(12)
  await expect(page.locator('.status-items').first()).toContainText('未选择对象')
  await chooseMode(page, '浏览模式')
  await expect.poll(markerWidth).toBe(0)
  await expect(title(page)).not.toContainText('*')
})

for (const extraNodes of [0, 5200]) test(`dragging the visible station name previews and changes only its offset (${extraNodes + 3} nodes)`, async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'label-drag.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '拖动站名' },
      nodes: [
        { id: 1, station: true, name: '远处站名', position: [0, 0], labelOffset: [140, -130], stationNameColor: '#c71962' },
        { id: 2, position: [-500, 0] }, { id: 3, position: [500, 0] },
        ...Array.from({ length: extraNodes }, (_, i) => ({
          id: i + 5, station: true, name: 'Station ' + i,
          position: [(i % 100 - 50) * 35, (i < extraNodes / 2 ? -1 : 1) * (320 + Math.floor(i % (extraNodes / 2) / 100) * 35)],
        })),
      ],
      paths: [{ id: 4, nodeIds: [2, 1, 3] }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('拖动站名')
  if (extraNodes) {
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: '搜索全图' })
    await search.getByRole('combobox').fill('远处站名')
    await search.getByRole('option', { name: '远处站名' }).press('Enter', { delay: 45 })
    await expect(search).toHaveCount(0)
  }
  const center = (layer: Locator) => layer.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element
    if (!width || !height) return null
    const data = element.getContext('2d')!.getImageData(0, 0, width, height).data
    let left = width, right = -1, top = height, bottom = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 199 || data[i + 1] !== 25 || data[i + 2] !== 98 || data[i + 3] < 220) continue
      const x = i / 4 % width
      const y = Math.floor(i / 4 / width)
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
    if (right < 0) return null
    const rect = element.getBoundingClientRect()
    return { x: rect.left + (left + right) * rect.width / width / 2, y: rect.top + (top + bottom) * rect.height / height / 2 }
  })
  const scene = canvas(page).locator('#mapCanvas')
  const overlay = page.locator('.editor-overlay-canvas')
  await expect.poll(() => center(scene)).not.toBeNull()
  const point = (await center(scene))!
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.mouse.move(point.x + 45, point.y + 35, { steps: 8 })
  await expect.poll(() => center(overlay)).not.toBeNull()
  const preview = (await center(overlay))!
  expect(Math.abs(preview.x - point.x - 45)).toBeLessThan(3)
  expect(Math.abs(preview.y - point.y - 35)).toBeLessThan(3)
  await expect.poll(() => center(scene)).toBeNull()
  await expect(undo(page)).toBeDisabled()
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  await expect.poll(() => center(scene)).not.toBeNull()
  const committed = (await center(scene))!
  expect(Math.abs(committed.x - preview.x)).toBeLessThan(2)
  expect(Math.abs(committed.y - preview.y)).toBeLessThan(2)
  const pending = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await pending).path())!))
  const station = project.nodes?.find(node => node.id === 1)
  expect(station?.position).toEqual([0, 0])
  expect(station?.labelOffset?.[0]).toBeGreaterThan(140)
  expect(station?.labelOffset?.[1]).toBeGreaterThan(-130)
  await undo(page).press('Enter', { delay: 45 })
  await expect(undo(page)).toBeDisabled()
})

for (const kind of ['text', 'badge'] as const) test(`moving a ${kind} replaces its saved drawing and can be cancelled`, async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '注记拖动测试', {
    ...(kind === 'badge' ? {
      nodes: [{ id: 1, position: [-100, 0] }, { id: 2, position: [100, 0] }],
      paths: [{ id: 3, name: '支线', nodeIds: [1, 2] }],
    } : {}),
    annotations: [{ id: 4, position: [0, 0], text: 'MOVE LABEL', ...(kind === 'badge'
      ? { kind: 'lineBadge', targetId: 3, badge: { fill: '#c71962' } }
      : { style: { color: '#c71962', size: 1.8 } }) }],
  })
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('MOVE LABEL')
  await search.getByRole('option', { name: 'MOVE LABEL' }).press('Enter', { delay: 45 })
  await expect(search).toHaveCount(0)
  const point = await position(page, .5, .5)
  const drag = async () => {
    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    await page.mouse.move(point.x + 106, point.y - 66, { steps: 8 })
  }
  const overlay = page.locator<HTMLCanvasElement>('.editor-overlay-canvas')
  const retained = canvas(page).locator<HTMLCanvasElement>('#mapCanvas')
  const hasColor = (layer: Locator) => layerHasColor(layer, [199, 25, 98])
  await expect.poll(() => hasColor(retained)).toBe(true)
  await drag()
  await expect.poll(() => hasColor(overlay)).toBe(true)
  await expect.poll(() => hasColor(retained)).toBe(false)
  await expect(undo(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect.poll(() => hasColor(overlay)).toBe(false)
  await expect.poll(() => hasColor(retained)).toBe(true)
  await expect(undo(page)).toBeDisabled()
  await drag()
  await page.mouse.up()
  await expect(undo(page)).toBeEnabled()
  await expect.poll(() => hasColor(overlay)).toBe(false)
  await expect.poll(() => hasColor(retained)).toBe(true)
  const saving = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await saving).path())!))
  expect(project.annotations?.[0].position?.[0]).toBeGreaterThan(0)
  expect(project.annotations?.[0].position?.[1]).toBeLessThan(0)
  await page.keyboard.press('Control+z')
  await expect(undo(page)).toBeDisabled()
})

test('moving multiple annotations hides the originals until the gesture ends', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '批量拖动注记', {
    annotations: [
      { id: 1, position: [-95, 0], text: 'FIRST', style: { color: '#c71962', size: 1.8 } },
      { id: 2, position: [95, 0], text: 'SECOND', style: { color: '#b36119', size: 1.8 } },
    ],
  })
  await button(page, '缩放比例').click()
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const center = await position(page, .5, .5)
  await page.mouse.click(center.x - 95, center.y)
  await page.keyboard.down('Shift')
  await page.mouse.click(center.x + 95, center.y)
  await page.keyboard.up('Shift')
  await expect(page.locator('.selection-count')).toHaveAttribute('aria-label', '所选对象 · 2')
  const overlay = page.locator('.editor-overlay-canvas')
  const retained = canvas(page).locator('#mapCanvas')
  const colors = [[199, 25, 98], [179, 97, 25]]
  const rendered = (layer: Locator) => Promise.all(colors.map(color => layerHasColor(layer, color)))
  await expect.poll(() => rendered(retained)).toEqual([true, true])
  await page.mouse.move(center.x - 95, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x - 53, center.y - 80, { steps: 6 })
  await expect.poll(() => rendered(overlay)).toEqual([true, true])
  await expect.poll(() => rendered(retained)).toEqual([false, false])
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect.poll(() => rendered(retained)).toEqual([true, true])
  await expect.poll(() => rendered(overlay)).toEqual([false, false])
  await expect(undo(page)).toBeDisabled()
})

test('hovering a rotated image shows its oriented outline without selecting it', async ({ page }) => {
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'hover-image.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '图片悬停测试' },
    })),
  })
  await expect(titleInput(page)).toHaveValue('图片悬停测试')
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const anchor = await position(page, .48, .42)
  await page.evaluate(async at => {
    const bitmap = new OffscreenCanvas(160, 80)
    const context = bitmap.getContext('2d')!
    context.fillStyle = '#c71962'
    context.fillRect(0, 0, 160, 80)
    const transfer = new DataTransfer()
    transfer.items.add(new File([await bitmap.convertToBlob()], '悬停图片.png', { type: 'image/png' }))
    document.querySelector('.map-host')!.dispatchEvent(new DragEvent('drop', {
      bubbles: true, cancelable: true, dataTransfer: transfer, clientX: at.x, clientY: at.y,
    }))
  }, anchor)
  const inspector = page.locator('.inspector-panel')
  await expect(inspector.locator('.panel-heading strong')).toContainText('悬停图片')
  await inspector.getByRole('textbox', { name: '搜索属性' }).fill('旋转')
  const rotation = inspector.getByRole('textbox', { name: '旋转（°）', exact: true })
  await rotation.fill('45')
  await rotation.press('Enter')
  await clickMap(page, .24, .7)
  const status = page.locator('.status-items').first()
  await expect(status).toContainText('未选择对象')
  const edgeOffset = 44 / Math.sqrt(2)
  const edge = { x: anchor.x + edgeOffset, y: anchor.y - edgeOffset }
  await page.mouse.move(anchor.x, anchor.y)
  await expect.poll(() => overlayAt(page, edge.x, edge.y)).toBe(true)
  expect(await overlayAt(page, anchor.x + 89, anchor.y)).toBe(false)
  await expect(status).toContainText('未选择对象')
  await page.mouse.move(0, 0)
  await expect.poll(() => overlayAt(page, edge.x, edge.y)).toBe(false)
})

test('hovering rotated text follows its angled bounds in the dark canvas', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => localStorage.setItem('railx.theme', 'system'))
  await start(page)
  await page.getByTestId('open-project').setInputFiles({
    name: 'hover-rotated-label.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 'railx.project', version: 4, metadata: { name: '悬停旋转文字' },
      settings: { labelSize: 30 },
      annotations: [{ id: 1, position: [0, 0], anchor: [0, 0], rotation: 45,
        text: 'ROTATED LABEL', style: { size: 1, lineHeight: 40 } }],
    })),
  })
  await expect(titleInput(page)).toHaveValue('悬停旋转文字')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('dialog', { name: '搜索全图' })
  await search.getByRole('combobox').fill('ROTATED LABEL')
  await search.getByRole('option', { name: 'ROTATED LABEL' }).press('Enter', { delay: 45 })
  await expect(search).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('.status-items').first()).toContainText('未选择对象')
  const center = await position(page, .5, .5)
  const zoom = Number.parseFloat(await page.locator('.zoom-readout').innerText()) / 100
  const offset = (20 * zoom + 4) / Math.sqrt(2)
  await page.mouse.move(center.x, center.y)
  await expect.poll(() => overlayAt(page, center.x + offset, center.y - offset)).toBe(true)
  await expect(page.locator('.status-items').first()).toContainText('未选择对象')
  await expect(undo(page)).toBeDisabled()
})

test('image handles share the inspector aspect lock and rotate with Shift snapping', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '图片手柄测试', {})
  await button(page, '缩放比例').press('Enter', { delay: 45 })
  await expect(page.locator('.zoom-readout')).toHaveText('100%')
  const anchor = await position(page, .48, .42)
  await page.evaluate(async at => {
    const bitmap = new OffscreenCanvas(160, 80)
    const context = bitmap.getContext('2d')!
    context.fillStyle = '#c71962'
    context.fillRect(0, 0, 160, 80)
    const transfer = new DataTransfer()
    transfer.items.add(new File([await bitmap.convertToBlob()], '手柄图片.png', { type: 'image/png' }))
    document.querySelector('.map-host')!.dispatchEvent(new DragEvent('drop', {
      bubbles: true, cancelable: true, dataTransfer: transfer, clientX: at.x, clientY: at.y,
    }))
  }, anchor)
  const inspector = page.locator('.inspector-panel')
  await expect(inspector.locator('.panel-heading strong')).toContainText('手柄图片')
  const header = inspector.getByRole('button', { name: '图片尺寸', exact: true })
  if (await header.getAttribute('aria-expanded') !== 'true') await header.click({ delay: 45 })
  const width = inspector.getByRole('textbox', { name: '宽度', exact: true })
  const height = inspector.getByRole('textbox', { name: '高度', exact: true })
  await expect(width).toHaveValue('160')
  await width.fill('240')
  await width.press('Enter')
  await expect(height).toHaveValue('120')
  await undo(page).press('Enter', { delay: 45 })
  await expect(width).toHaveValue('160')
  await expect(height).toHaveValue('80')
  const zoom = Number.parseFloat(await page.locator('.zoom-readout').innerText()) / 100
  const corner = { x: anchor.x + Math.max(24, 80 * zoom + 4), y: anchor.y + Math.max(24, 40 * zoom + 4) }
  await page.mouse.move(corner.x, corner.y)
  await page.mouse.down()
  await page.mouse.move(corner.x + 65, corner.y + 32, { steps: 8 })
  await page.mouse.up()
  await expect(width).not.toHaveValue('160')
  const resizedWidth = Number(await width.inputValue())
  const resizedHeight = Number(await height.inputValue())
  expect(resizedWidth / resizedHeight).toBeCloseTo(2)
  const center = { x: anchor.x + (resizedWidth - 160) * zoom / 2, y: anchor.y + (resizedHeight - 80) * zoom / 2 }
  const rotateY = center.y - Math.max(24, resizedHeight * zoom / 2 + 4) - 36
  await page.keyboard.down('Shift')
  await page.mouse.move(center.x, rotateY)
  await page.mouse.down()
  await page.mouse.move(center.x + 100, center.y, { steps: 8 })
  await page.mouse.up()
  await page.keyboard.up('Shift')
  const saving = page.waitForEvent('download')
  await page.keyboard.press('Control+s')
  const project = await readNativeProject(page, await readFile((await (await saving).path())!))
  const image = project.annotations?.find(item => item.image)
  expect(image?.rotation).toBe(90)
  expect(image?.image?.width).toBeGreaterThan(160)
  expect(image?.image?.width! / image?.image?.height!).toBeCloseTo(2)
})

test('the Copyright tab loads bundled notices on demand and downloads the full text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page)
  const requested: string[] = []
  page.on('request', request => { requested.push(new URL(request.url()).pathname) })
  await button(page, '关于 Railability').press('Enter', { delay: 45 })
  const about = page.getByRole('dialog', { name: '关于', exact: true })
  await expect(about.getByRole('heading', { name: 'Railability', exact: true })).toBeVisible()
  const repository = about.getByRole('button', { name: '在 GitHub 查看源码', exact: true })
  await expect(repository).toBeInViewport()
  const visual = repository.locator('.vl-icon-btn-visual')
  await expect(repository).toHaveCSS('border-top-width', '0px')
  await expect(visual).toHaveCSS('border-top-width', '1px')
  await repository.hover()
  await page.mouse.down()
  await expect(visual).toHaveCSS('border-top-left-radius', ((await visual.boundingBox())!.height / 2) + 'px')
  await about.getByRole('heading', { name: 'Railability', exact: true }).hover()
  await page.mouse.up()
  await expect(visual).toHaveCSS('border-top-left-radius', '0px')
  const repositoryUrl = 'https://github.com/JasonXu134590/railability-editor'
  await page.context().route(repositoryUrl, route => route.fulfill({ status: 200, body: 'Railability Editor' }))
  const [repositoryPage] = await Promise.all([page.context().waitForEvent('page'), repository.press('Enter')])
  await expect(repositoryPage).toHaveURL(repositoryUrl)
  await repositoryPage.close()
  await expect(about.locator('.brand-mark')).toBeVisible()
  const bounds = await about.boundingBox()
  await about.getByRole('button', { name: '更新日志', exact: true }).click()
  const viewport = about.locator('.about-scroll > .vl-csa-viewport')
  await expect(about.locator('.changelog-list').first()).toBeVisible()
  const scroll = await viewport.evaluate(el => { el.scrollTop = 180; return el.scrollTop })
  expect(scroll).toBeGreaterThan(0)
  await about.getByRole('button', { name: '版权', exact: true }).press('Enter', { delay: 45 })
  expect(await about.boundingBox()).toEqual(bounds)
  expect(await viewport.evaluate(el => el.scrollTop)).toBe(0)
  await expect(about.getByRole('heading', { name: '版权声明' })).toBeVisible()
  await expect(about.getByRole('link', { name: 'CC BY-NC-SA 4.0', exact: true }))
    .toHaveAttribute('href', 'https://creativecommons.org/licenses/by-nc-sa/4.0/')
  await expect(about.getByRole('link', { name: 'AARC', exact: true })).toBeVisible()
  const fontLicense = await about.getByRole('link', { name: '字体许可' }).getAttribute('href')
  expect(await (await page.request.get(fontLicense!)).text()).toContain('SIL OPEN FONT LICENSE')
  const query = about.getByRole('textbox', { name: '搜索组件或许可证' })
  await query.fill('Vue')
  const vue = about.getByRole('button', { name: /^Vue / })
  await expect(vue).toHaveCount(1)
  expect(requested.filter(url => url.startsWith('/licenses/'))).toEqual(['/licenses/index.json'])
  await vue.click({ delay: 45 })
  await expect(about.locator('pre')).toContainText('MIT License')
  const archive = requested.filter(url => url.startsWith('/licenses/') && url.endsWith('.txt.gz'))
  expect(archive).toHaveLength(1)
  const original = await about.getByRole('link', { name: '打开许可原文' }).getAttribute('href')
  expect(await page.evaluate(async url => (await fetch(url)).text(), original!)).toContain('MIT License')
  await query.fill('Rust Standard Library')
  await about.getByRole('button', { name: /^Rust Standard Library / }).click()
  await expect(about.locator('pre')).toContainText('Rust Standard Library')
  const downloading = page.waitForEvent('download')
  await about.getByRole('link', { name: '下载完整许可清单' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('THIRD-PARTY-LICENSES.txt')
  const notices = await readFile((await download.path())!, 'utf8')
  expect(notices).toContain('Railability Editor Next — Third-party licenses')
  expect(notices).toContain('Rust Standard Library')
  expect(notices).toContain('Copyright (c) 2026 Mizauka / The Valence Project')
  expect(requested.filter(url => url.startsWith('/licenses/'))).toEqual(['/licenses/index.json', ...archive])
  await query.fill('Valance UI')
  await about.getByRole('button', { name: /^Valance UI .*MIT/ }).click()
  await expect(about.locator('pre')).toContainText('Copyright (c) 2026 Mizauka / The Valence Project')
  await about.getByRole('button', { name: '更新日志', exact: true }).click()
  expect(await about.boundingBox()).toEqual(bounds)
  await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBe(scroll)
})

test('a touch resize keeps the SVG artwork and updates the placed icon size once', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'zh-CN' })
  try {
    const page = await context.newPage()
    await start(page)
    await button(page, '缩放比例').tap()
    await expect(page.locator('.zoom-readout')).toHaveText('100%')
    const anchor = await position(page, .47, .43)
    await page.evaluate(at => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40" viewBox="0 0 100 40"><rect width="100" height="40" fill="#c71962"/></svg>'
      const transfer = new DataTransfer()
      transfer.items.add(new File([svg], '触屏图标.svg', { type: 'image/svg+xml' }))
      document.querySelector('.map-host')!.dispatchEvent(new DragEvent('drop', {
        bubbles: true, cancelable: true, dataTransfer: transfer, clientX: at.x, clientY: at.y,
      }))
    }, anchor)
    await expect(undo(page)).toBeEnabled()
    const read = async () => {
      const saving = page.waitForEvent('download')
      await page.keyboard.press('Control+s')
      return readNativeProject(page, await readFile((await (await saving).path())!))
    }
    const before = await read()
    const original = before.annotations!.find(item => item.iconId != null)!
    const icon = before.icons!.find(item => item.id === original.iconId)!
    const size = original.iconSize ?? Number(icon.width)
    const aspect = Number(icon.height) / Number(icon.width)
    const cdp = await context.newCDPSession(page)
    const corner = { x: anchor.x + Math.max(24, size / 2 + 4), y: anchor.y + Math.max(24, size * aspect / 2 + 4) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [corner] })
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: corner.x + 5 * i, y: corner.y + 2 * i }] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(title(page)).toContainText('*')
    const after = await read()
    const resized = after.annotations!.find(item => item.id === original.id)!
    expect(resized.iconId).toBe(original.iconId)
    expect(resized.iconSize).toBeGreaterThan(size)
    expect(after.icons!.find(item => item.id === icon.id)).toEqual(icon)
    await page.keyboard.press('Control+z')
    await expect(redo(page)).toBeEnabled()
    const reverted = await read()
    expect(reverted.annotations!.find(item => item.id === original.id)).toEqual(original)
  } finally { await context.close() }
})

test('drawing terrain closes its loop on finish and when clicking back on the starting vertex', async ({ page }) => {
  await start(page)
  const saveProject = async () => {
    const downloading = page.waitForEvent('download')
    await page.keyboard.press('Control+s')
    return readNativeProject(page, await readFile((await (await downloading).path())!))
  }

  // 1. Filled terrain with default geometry closes automatically on finish (no missing edge in preview or saved path)
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'line')
  const inspector = page.locator('.inspector-panel')
  await inspector.getByRole('combobox', { name: '线路类型' }).click()
  await page.getByRole('option', { name: '地形', exact: true }).click()

  const a = await position(page, .35, .35)
  const b = await position(page, .55, .35)
  const c = await position(page, .55, .55)
  const d = await position(page, .35, .55)
  await page.mouse.click(a.x, a.y)
  await page.mouse.click(b.x, b.y)
  await page.mouse.click(c.x, c.y)
  await page.mouse.move(d.x, d.y)
  // The closing edge from d back to a should already be drawn on the overlay canvas.
  await expect.poll(() => overlayAt(page, a.x, (a.y + d.y) / 2)).toBe(true)
  await page.mouse.click(d.x, d.y)
  await button(page, '完成绘线').click()
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')

  const filledProject = await saveProject()
  const filledTerrain = filledProject.paths!.at(-1)!
  expect(filledTerrain).toMatchObject({ kind: 'terrain', filled: true })
  expect(filledTerrain.nodeIds).toHaveLength(5)
  expect(filledTerrain.nodeIds![0]).toBe(filledTerrain.nodeIds!.at(-1))
  expect(new Set(filledTerrain.nodeIds).size).toBe(4)

  // 2. Unfilled terrain closes and finishes when clicking back on its starting vertex
  await page.locator('.rail-bar:visible').getByRole('button', { name: '绘线', exact: true }).click()
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'line')
  await inspector.getByRole('switch', { name: '填充区域' }).click()

  const p1 = await position(page, .62, .35)
  const p2 = await position(page, .76, .35)
  const p3 = await position(page, .76, .55)
  await page.mouse.click(p1.x, p1.y)
  await page.mouse.click(p2.x, p2.y)
  await page.mouse.click(p3.x, p3.y)
  await page.mouse.move(p1.x + 4, p1.y + 4)
  await expect(page.locator('.status-items').last()).toContainText('闭合')
  await page.mouse.click(p1.x + 4, p1.y + 4)
  await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')

  const unfilledProject = await saveProject()
  const unfilledTerrain = unfilledProject.paths!.at(-1)!
  expect(unfilledTerrain).toMatchObject({ kind: 'terrain', filled: false })
  expect(unfilledTerrain.nodeIds).toHaveLength(4)
  expect(unfilledTerrain.nodeIds![0]).toBe(unfilledTerrain.nodeIds!.at(-1))
  expect(new Set(unfilledTerrain.nodeIds).size).toBe(3)
})

test('mobile toolbar includes pan mode and keeps the file menu compact with grouped secondary actions', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    const segments = page.locator('.mode-segments')
    const pan = segments.getByRole('button', { name: '拖动视图', exact: true })
    await expect(pan).toBeVisible()
    await pan.tap()
    await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'pan')
    await segments.getByRole('button', { name: '选择', exact: true }).tap()
    await expect(page.locator('.canvas-stage')).toHaveAttribute('data-tool', 'select')

    await button(page, '文件').tap()
    const dropdown = page.locator('.top-bar .vl-dropdown-menu')
    await expect(dropdown).toBeVisible()
    expect(await dropdown.getByRole('menuitem').count()).toBeLessThanOrEqual(9)
    await expect(menu(page, '导入其他编辑器项目')).toBeVisible()
    const rect = (await dropdown.boundingBox())!
    expect(rect.y + rect.height).toBeLessThanOrEqual(568)

    await menu(page, '更多文件操作').tap()
    const dialog = page.getByRole('dialog', { name: '更多文件操作', exact: true })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: '导入合并', exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '本地恢复副本', exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: '关闭', exact: true }).tap()
    await expect(dialog).toHaveCount(0)
  } finally { await context.close() }
})

// An explicit document style keeps variant and migration tests independent of built-in recipes.
const paddingFixture = {
  id: 51, name: 'Test plate', schema: 2,
  params: [
    { key: 'padX', semanticId: 'station.padX', label: '水平内边距', type: 'number', min: 0, max: 60, default: 10 },
    { key: 'bgColor', semanticId: 'station.bgColor', label: '底色', type: 'color', default: '#111111' },
  ],
  label: { bound: true, lock: true, offset: [0, 0], anchor: [0, 0], color: '#ffffff' },
  layers: [{ id: 'bg', shape: 'roundedRect', sizing: { mode: 'fitName', padX: '=padX' }, fill: '=bgColor', strokeWidth: 0 }],
  variants: [{ id: 'interchange', title: '换乘站', when: 'isInterchange', layerPatches: { bg: { stroke: '#ffffff', strokeWidth: 2 } } }],
}

test('multi-selected stations batch-assign styles, clean stale adaptive overrides, show mixed badges, and disable locked label placement', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station style fixes', {
    stationStyles: [paddingFixture],
    nodes: [
      {
        id: 1,
        name: 'Alpha',
        position: [-120, 0],
        station: true,
        stationStyleId: 51,
        styleParams: { padX: 20, bgColor: '#112233' },
        styleVariants: { interchange: true },
      },
      {
        id: 2,
        name: 'Beta',
        position: [120, 0],
        station: true,
        stationStyleId: 51,
        styleParams: { padX: 10 },
      },
    ],
    paths: [{ id: 10, name: 'Line 1', nodeIds: [1, 2] }],
  })

  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()

  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '车站样式参数', exact: true }).click()
  // Active variant badge uses human-readable title ("换乘站") rather than raw id ("interchange").
  await expect(panel.locator('.style-chip-row')).toContainText('换乘站')
  await expect(panel.locator('.style-chip-row')).not.toContainText('interchange')

  // Locked label placement disables the 9-way station position buttons.
  await panel.getByRole('button', { name: '站名位置', exact: true }).click()
  await expect(panel.getByRole('group', { name: '站名方位' }).getByRole('button', { name: '上方', exact: true })).toBeDisabled()

  // Multi-select both stations via Ctrl+click in outline.
  await content.getByRole('button', { name: 'Beta', exact: true }).click({ modifiers: ['Control'] })
  await panel.getByRole('button', { name: '车站样式参数（批量 2 站）' }).click()
  await expect(panel.locator('.style-param-group').getByText('混合', { exact: true }).first()).toBeVisible()

  // Batch-assign a non-adaptive style to both stations and verify stale schema-2 overrides are cleaned.
  if (!await panel.getByRole('combobox', { name: '车站样式' }).isVisible()) {
    await panel.getByRole('button', { name: '车站样式（批量 2 站）', exact: true }).click()
  }
  await expect(panel.locator('.style-select-thumb svg').first()).toBeVisible()
  await panel.getByRole('combobox', { name: '车站样式' }).click()
  await page.getByRole('option', { name: '菱形', exact: true }).click()

  await expect(panel.getByText(/未沿用/)).toBeVisible()
  await panel.getByRole('button', { name: '应用', exact: true }).click()
  const saved = await savedProject(page)
  const alpha = saved.nodes!.find(n => n.id === 1) as Record<string, unknown>
  const beta = saved.nodes!.find(n => n.id === 2) as Record<string, unknown>
  expect(alpha.stationStyleId).toBe('builtin:diamond')
  expect(beta.stationStyleId).toBe('builtin:diamond')
  expect(alpha.styleParams).toBeUndefined()
  expect(alpha.styleVariants).toBeUndefined()
  expect(beta.styleParams).toBeUndefined()
})

test('station parameter drag spanning multiple debounce intervals undoes in one step', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station drag', {
    nodes: [{ id: 1, name: 'Alpha', position: [0, 0], station: true, stationStyleId: 'builtin:jr' }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  const row = page.locator('.style-param-item').filter({ hasText: '站外文字间距' })
  const slider = row.getByRole('slider')
  await slider.dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch', button: 0 })
  await slider.fill('22')
  await slider.dispatchEvent('pointercancel', { pointerId: 8, pointerType: 'touch' })
  await expect(slider).toHaveValue('3')
  await expect(undo(page)).toBeDisabled()
  await slider.dispatchEvent('pointerdown', { pointerId: 7, button: 0 })
  await slider.fill('18')
  await page.waitForTimeout(180)
  await slider.fill('25')
  await page.waitForTimeout(180)
  await expect(undo(page)).toBeDisabled()
  await slider.dispatchEvent('pointerup', { pointerId: 7 })
  await expect(undo(page)).toBeEnabled()
  await undo(page).click()
  await expect(slider).toHaveValue('3')
  await expect(undo(page)).toBeDisabled()
})

test('station parameter previews explain variant order without editing the shared style', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.developerMode', '1'))
  await start(page)
  await openCanvasFixture(page, 'Station variants', {
    stationStyles: [paddingFixture],
    nodes: [{ id: 1, name: 'Alpha', station: true, position: [0, 0], stationStyleId: 51 }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  const card = page.locator('.style-section-card')
  await card.getByRole('button', { name: '车站预览与变体顺序' }).click()
  const scenes = card.locator('.station-scenes')
  await expect(scenes.locator('strong')).toHaveCount(4)
  await expect(scenes.locator('div').filter({ hasText: '换乘站' }).first().locator('span')).toHaveText('换乘站')
  if (Number(sdkBuild) >= 1260) {
    const images = scenes.locator('img')
    await expect(images).toHaveCount(4)
    await expect.poll(() => images.evaluateAll(list => list.every(img => (img as HTMLImageElement).naturalWidth > 0))).toBe(true)
    expect(await images.nth(1).getAttribute('src')).not.toBe(await images.nth(2).getAttribute('src'))
  }
  await expect(undo(page)).toBeDisabled()
  await card.getByRole('switch', { name: '高级参数' }).click()
  await card.getByText('启用', { exact: true }).click()
  await expect(scenes.locator('.source').filter({ hasText: '描边宽度' })).toContainText('换乘站')
  await expect(undo(page)).toBeEnabled()
  await undo(page).click()
  await expect(scenes.locator('.source')).toHaveCount(0)
})

test('station scope keeps cluster overrides separate and shares compatible parameters across styles', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station scopes', {
    stationStyles: [paddingFixture],
    nodes: [
      { id: 1, name: 'First', station: true, position: [0, 0], stationStyleId: 51,
        clusterStyleId: 'builtin:adaptive-pill', styleParams: { padX: 16 } },
      { id: 2, name: 'Second', station: true, position: [160, 0], stationStyleId: 'builtin:adaptive-pill' },
    ],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'First', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  const pad = panel.getByRole('textbox', { name: '水平内边距' })
  await panel.getByText('换乘组合', { exact: true }).click()
  await expect(pad).toHaveValue('16')
  await pad.fill('23')
  await panel.getByText('站点符号', { exact: true }).click()
  await expect(pad).toHaveValue('16')
  await content.getByRole('button', { name: 'Second', exact: true }).click({ modifiers: ['Control'] })
  await expect(panel.getByText('公共参数', { exact: true })).toBeVisible()
  await expect(panel.locator('.style-param-item')).toHaveCount(2)
  await pad.fill('28')
  await pad.blur()
  const data = await savedProject(page)
  expect(data.nodes?.map(n => n.styleParams)).toEqual([{ padX: 28 }, { padX: 28 }])
  expect(data.nodes?.[0].clusterAppearance).toMatchObject({ styleParams: { padX: 23 } })
})

test('station scope restores overrides after saving and reopening a different style', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Before switch', {
    nodes: [{ id: 1, name: 'Alpha', position: [0,0], station: true, stationStyleId: 'builtin:jr', styleParams: { gap: 37 } }],
  })
  async function choose(name: string) {
    const content = page.locator('.content-panel')
    await content.getByRole('button', { name: /^车站/ }).click()
    await content.getByRole('button', { name: 'Alpha', exact: true }).click()
    const panel = page.locator('.inspector-panel')
    if (!await panel.getByRole('combobox', { name: '车站样式' }).isVisible()) await panel.getByRole('button', { name: '样式', exact: true }).click()
    await panel.getByRole('combobox', { name: '车站样式' }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  await choose('菱形')
  await page.locator('.inspector-panel').getByRole('button', { name: '应用', exact: true }).click()
  const saved = await savedProject(page)
  await openCanvasFixture(page, 'After switch', { nodes: saved.nodes })
  await choose('JR 东日本')
  await expect(page.getByRole('textbox', { name: '站外文字间距' })).toHaveValue('37')
})

test('station scope preview is non-destructive until applied and reports layer sources', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.developerMode', '1'))
  await start(page)
  await openCanvasFixture(page, 'Preview', {
    nodes: [{ id: 1, name: 'Alpha', position: [0,0], station: true, stationStyleId: 'builtin:jr' }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '车站预览与变体顺序' }).click()
  await panel.getByRole('switch', { name: '更多预览场景' }).click()
  await expect(panel.locator('.station-scenes img')).toHaveCount(7)
  const sources = panel.getByRole('switch', { name: '查看属性来源' })
  await sources.click()
  await expect(panel.locator('.station-scenes .binding').first()).toContainText('填充')
  await toggleStationDeveloperMode(page)
  await expect(sources).toHaveCount(0)
  await expect(panel.locator('.station-scenes-diagnostics, .station-scenes .source')).toHaveCount(0)
  await expect(panel.locator('.station-scenes img')).toHaveCount(7)
  await toggleStationDeveloperMode(page)
  await expect(sources).toBeVisible()
  await expect(sources).not.toBeChecked()
  await expect(panel.locator('.station-scenes .binding')).toHaveCount(0)
  if (!await panel.getByRole('switch', { name: '先预览再应用' }).isVisible()) {
    await panel.getByRole('button', { name: '样式', exact: true }).click()
  }
  await panel.getByRole('switch', { name: '先预览再应用' }).click()
  for (const action of ['取消', '应用']) {
    await panel.getByRole('combobox', { name: '车站样式' }).click()
    await page.getByRole('option', { name: '菱形', exact: true }).click()
    await expect.poll(() => panel.locator<HTMLImageElement>('.station-trial').evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
    await expect(undo(page)).toBeDisabled()
    await panel.getByRole('button', { name: action, exact: true }).click()
    await expect(panel.locator('.station-trial')).toHaveCount(0)
  }
  await expect(undo(page)).toBeEnabled()
  await undo(page).click()
  await expect(panel.locator('.style-section-card')).toBeVisible()
})

test('station scope inherits the default on canvas, in the inspector and SVG export', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Inherited station', {
    settings: { defaultStationStyleId: 'builtin:jr' },
    nodes: [{ id: 1, name: 'Alpha', station: true, position: [0,0], styleParams: { kind: 'transfer', gap: 22, ink: '#c71962' } }],
  })
  await expect.poll(() => layerHasColor(canvas(page).locator('#mapCanvas'), [199,25,98])).toBe(true)
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  const inspector = page.locator('.inspector-panel')
  await inspector.getByRole('button', { name: '车站样式参数', exact: true }).click()
  await expect(inspector.getByRole('textbox', { name: '站外文字间距' })).toHaveValue('22')
  await page.keyboard.press('Control+Shift+p')
  const commands = page.getByPlaceholder('搜索编辑命令')
  await commands.fill('导出 SVG')
  await commands.press('Enter')
  const svgDialog = page.getByRole('dialog', { name: '导出 SVG' })
  const download = page.waitForEvent('download')
  await svgDialog.getByRole('button', { name: '导出', exact: true }).click()
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  const svg = await readFile((await (await download).path())!, 'utf8')
  expect(svg.toLowerCase()).toContain('#c71962')
})

test('station scope warns about an unselected default station style package dependency', async ({ page }) => {
  await start(page)
  await button(page, '样式').click()
  await page.locator('.style-panel').getByRole('button', { name: '导入样式包' }).first().click()
  const dialog = page.getByRole('dialog', { name: '导入样式包' })
  await page.getByTestId('open-style-package').setInputFiles({
    name: 'stations.rails', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema:'railx.styles', version:2, meta:{packageName:'test.station',version:'1'}, name:'Station defaults', pathStyles:[],
      stationStyles:[{ name:'Custom Station', layers:[{ shape:'ellipse',width:24,height:24,fill:'#ffffff' }] }],
      defaults:{defaultStationStyle:'Custom Station'},
    })),
  })
  await dialog.getByRole('combobox', { name: '导入范围' }).click()
  await page.getByRole('option', { name: '设置为项目默认' }).click()
  const row = dialog.getByRole('button', { name: /Custom Station/ })
  await row.click()
  await expect(dialog.getByText(/缺少默认车站样式/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: '导入所选样式' })).toBeDisabled()
  await row.click()
  await expect(dialog.getByRole('button', { name: '导入所选样式' })).toBeEnabled()
})

test('station appearance edits a shared cluster across mixed marker coverage and cancels slider drafts', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Shared clusters', { nodes: [
    { id: 1, position: [0, 0], name: 'One', station: true, clusterStyleId: 'builtin:jr' },
    { id: 2, position: [120, 0], name: 'Two', station: true, clusterStyleId: 'builtin:jr', stationStyleId: 'builtin:adaptive-pill' },
  ] })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'One', exact: true }).click()
  await content.getByRole('button', { name: 'Two', exact: true }).click({ modifiers: ['Control'] })
  const panel = page.locator('.inspector-panel')
  await page.getByRole('button', { name: '车站样式参数' }).click()
  const pad = panel.getByRole('textbox', { name: '站外文字间距' })
  await expect(pad).toHaveValue('3')
  const slider = panel.locator('.style-param-item').filter({ hasText: '站外文字间距' }).getByRole('slider')
  await slider.dispatchEvent('pointerdown', { pointerId: 7, button: 0 })
  await slider.fill('29')
  await expect(pad).toHaveValue('29')
  await page.keyboard.press('Escape')
  await slider.dispatchEvent('pointerup', { pointerId: 7 })
  await expect(pad).toHaveValue('3')
  await expect(undo(page)).toBeDisabled()
  await pad.fill('22')
  await pad.blur()
  const saved = await savedProject(page)
  for (const node of saved.nodes!) {
    expect(node.clusterAppearance).toMatchObject({ styleParams: { gap: 22 } })
    expect(node.styleParams).toBeUndefined()
  }
})

test('station appearance inherits a contextual line default and saves only the station override', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station defaults', {
    stationStyles: [{ id: 9, name: 'Route marker', schema: 2, context: true,
      params: [{ key: 'gap', label: '站外文字间距', type: 'number', default: 3, min: 0, max: 50 }],
      layers: [{ id: 'base', shape: 'ellipse', width: '=10+gap+lines.count', height: 20, fill: '#335588' }],
    }],
    nodes: [{ id: 1, position: [0, 0], name: 'One', station: true }, { id: 2, position: [120, 0], name: 'Two', station: true }],
    paths: [{ id: 3, name: 'Line A', nodeIds: [1, 2] }],
  })
  const panel = page.locator('.inspector-panel')
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: 'Line A', exact: true }).click()
  await panel.getByRole('button', { name: '样式', exact: true, expanded: false }).click()
  await panel.getByRole('combobox', { name: '线路默认车站样式' }).click()
  await page.getByRole('option', { name: 'Route marker', exact: true }).click()
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'One', exact: true }).click()
  await panel.getByRole('button', { name: '车站样式参数' }).click()
  const field = panel.getByRole('textbox', { name: '站外文字间距' })
  await expect(field).toHaveValue('3')
  await field.fill('27')
  await field.blur()
  const saved = await savedProject(page)
  expect(saved.paths![0].defaultStationStyleId).toBe(9)
  expect(saved.nodes![0].stationStyleId).toBeUndefined()
  expect(saved.nodes![0].styleParams).toEqual({ gap: 27 })
  expect(saved.nodes![1].styleParams).toBeUndefined()
  expect(saved.stationStyles).toHaveLength(1)
  expect(saved.stationStyles?.[0]).toMatchObject({
    context: true, params: [expect.objectContaining({ key: 'gap', default: 3 })],
    layers: [expect.objectContaining({ width: '=10+gap+lines.count' })],
  })
})

test('station appearance draws adaptive cluster layers and live parameter drafts on the canvas', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Adaptive cluster', {
    settings: { defaultClusterStyleId: 'builtin:jr' },
    nodes: [1,2].map(id => ({ id, name: 'Node ' + id, position: [id * 35, 0], station: true,
      clusterAppearance: { styleParams: { ink: '#c71962' } } })),
    interchanges: [{ id: 3, nodeIds: [1,2], connectionType: 4 }],
  })
  const layer = canvas(page).locator('#mapCanvas')
  await expect.poll(() => layerHasColor(layer, [199,25,98])).toBe(true)
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Node 1', exact: true }).click()
  await page.getByRole('button', { name: '车站样式参数' }).click()
  const slider = page.locator('.style-param-item').filter({ hasText: '底板加长' }).getByRole('slider')
  await slider.dispatchEvent('pointerdown', { pointerId: 7, button: 0 })
  await slider.fill('29')
  await expect.poll(() => layerHasColor(page.locator('.editor-overlay-canvas'), [199,25,98])).toBe(true)
  await page.keyboard.press('Escape')
  await expect.poll(() => layerHasColor(layer, [199,25,98])).toBe(true)
  await expect(undo(page)).toBeDisabled()
})

test('station appearance merges parameter defaults, retains manual variants and replaces both references', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station resources', {
    stationStyles: [{ id: 8, name: 'Adaptive A', schema: 2, layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
      params: [{ key: 'size', label: 'Size', type: 'number', min: 1, max: 40, default: 10 }],
      variants: [{ id: 'special', title: 'Special', when: 'isTerminal', layerPatches: { base: { fill: '#112233' } } }] }],
    nodes: [{ id: 1, position: [0,0], name: 'One', station: true, stationStyleId: 8, clusterStyleId: 8,
      styleParams: { size: 26 }, styleVariants: { special: true } }],
  })
  const content = page.locator('.content-panel')
  const panel = page.locator('.inspector-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'One', exact: true }).click()
  if (!await panel.getByRole('button', { name: '车站样式管理' }).isVisible()) {
    await panel.getByRole('button', { name: '样式', exact: true }).click()
  }
  await panel.getByRole('button', { name: '车站样式管理' }).click()
  await panel.getByRole('switch', { name: '将参数覆盖合并到共享样式' }).click()
  await panel.getByRole('button', { name: '更新共享样式' }).click()
  await expect(panel.getByText('已更新共享样式')).toBeVisible()
  const merged = await savedProject(page)
  expect(merged.stationStyles![0].params).toMatchObject([{ default: 26 }])
  expect(merged.nodes![0].styleParams).toBeUndefined()
  expect(merged.nodes![0].styleVariants).toMatchObject({ special: true })
  await chooseContentCategory(page, '车站样式')
  await content.getByRole('button', { name: 'Adaptive A', exact: true }).click()
  await panel.getByRole('button', { name: '车站样式管理' }).click()
  await panel.getByRole('combobox', { name: '替换为' }).click()
  await page.getByRole('option', { name: '菱形', exact: true }).click()
  await panel.getByRole('button', { name: '替换引用' }).click()
  await expect(panel.getByText('已替换可编辑引用')).toBeVisible()
  const saved = await savedProject(page)
  expect(saved.nodes![0]).toMatchObject({ stationStyleId: 'builtin:diamond', clusterStyleId: 'builtin:diamond' })
  await undo(page).click()
  expect((await savedProject(page)).nodes![0]).toMatchObject({ stationStyleId: 8, clusterStyleId: 8 })
})

test('station appearance trial skips a locked primary and discloses incompatible parameters', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Trial selection', {
    nodes: [{ id: 1, name: 'Editable', station: true, position: [-80,0], stationStyleId: 'builtin:jr', styleParams: { gap: 35 } },
      { id: 2, name: 'Locked', station: true, locked: true, position: [80,0], stationStyleId: 'builtin:jr' }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Editable', exact: true }).click()
  await content.getByRole('button', { name: 'Locked', exact: true }).click({ modifiers: ['Control'] })
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '车站样式（批量 2 站）' }).click()
  await panel.getByRole('combobox', { name: '车站样式' }).click()
  await page.getByRole('option', { name: '菱形', exact: true }).click()
  await expect(panel.getByText('将修改 1 站 · 已锁定 1 站')).toBeVisible()
  await expect(panel.getByText('Editable · 共 1 站')).toBeVisible()
  await expect(panel.getByText('gap', { exact: true })).toHaveCount(0)
  await expect(panel.locator('.station-trial-card')).toContainText('未沿用 1 项参数')
  await toggleStationDeveloperMode(page)
  await expect(panel.getByText('gap', { exact: true })).toBeVisible()
  await expect(undo(page)).toBeDisabled()
  await panel.getByRole('button', { name: '应用', exact: true }).click()
  await expect(undo(page)).toBeEnabled()
  expect((await savedProject(page)).nodes!.map(n => n.stationStyleId)).toEqual(['builtin:diamond','builtin:jr'])
})

test('station style regressions: cluster isolation, color validation, favorites persistence, and unused cleanup', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station style regressions', {
    stationStyles: [
      { id: 10, name: 'Unused Station Style', layers: [{ shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }] },
      {
        id: 11, name: 'Open Bound Style', schema: 2,
        layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
        params: [
          { key: 'pad', label: '内距', type: 'number', min: 5, default: 10 },
          { key: 'bg', label: '底色', type: 'color', default: '#ffffff' },
        ],
      },
    ],
    nodes: [
      { id: 1, name: 'Alpha', station: true, position: [0, 0], stationStyleId: 11, clusterStyleId: 'builtin:adaptive-pill', styleParams: { bg: '#FFFFFF' } },
      { id: 2, name: 'Beta', station: true, position: [120, 0], stationStyleId: 11, styleParams: { bg: '#ffffff' } },
    ],
  })
  const content = page.locator('.content-panel')
  const panel = page.locator('.inspector-panel')

  // Legacy shared keys outside the cluster definition must not be reset as visible parameters.
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  await panel.getByText('换乘组合', { exact: true }).click()
  await expect(panel.getByText('沿用旧版共享配置，首次修改后独立保存')).toBeVisible()
  await expect(panel.getByRole('button', { name: '重置可编辑参数' })).toHaveCount(0)

  // 2. Unbounded max numeric error must not expose "Infinity", and invalid color must not commit.
  await panel.getByText('站点符号', { exact: true }).click()
  const padInput = panel.getByRole('textbox', { name: '内距' })
  await padInput.fill('2')
  await expect(panel.getByText('数值需 ≥ 5')).toBeVisible()
  await expect(panel.getByText(/Infinity/)).toHaveCount(0)

  const colorInput = panel.getByRole('textbox', { name: '底色', exact: true })
  await colorInput.fill('#12')
  await expect(panel.getByText('请输入 #RRGGBB 或 #RGB 颜色值')).toBeVisible()
  await page.waitForTimeout(160)
  await expect(undo(page)).toBeDisabled()

  // 3. Case-insensitive color equality does not report false "混合" across Alpha (#FFFFFF) and Beta (#ffffff).
  await content.getByRole('button', { name: 'Beta', exact: true }).click({ modifiers: ['Control'] })
  await expect(panel.locator('.style-section-card').getByText('混合', { exact: true })).toHaveCount(0)

  // 4. Visual picker search + favorite star persists across page reload.
  await panel.getByRole('combobox', { name: '车站样式' }).click()
  await page.getByRole('textbox', { name: '搜索车站样式' }).fill('菱形')
  await page.getByRole('button', { name: '菱形 · 收藏样式' }).click()
  await page.keyboard.press('Escape')
  const storedFavorites = await page.evaluate(() => JSON.parse(localStorage.getItem('railx.stationStyleFavorites.v1') || '[]'))
  expect(storedFavorites).toContain('builtin:diamond')

  // 5. Unused station style cleanup in ContentPanel deletes unused style in one undoable step.
  await chooseContentCategory(page, '车站样式')
  await content.getByRole('button', { name: '清理未使用' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '清理', exact: true }).click()
  await expect(content.getByRole('button', { name: 'Unused Station Style' })).toHaveCount(0)
  await expect(content.getByRole('button', { name: 'Open Bound Style' })).toBeVisible()
})

test('station reset maps aliases, protects hidden overrides and confirms full removal', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Scoped reset', {
    stationStyles: [10, 11].map(id => ({
      id, name: 'Style ' + id, schema: 2,
      layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
      params: [
        { key: 'size' + id, semanticId: 'station.size', label: 'Size', type: 'number', default: 10 },
        { key: 'private', label: 'Private', type: 'number', default: 2 },
      ],
      variants: [{ id: 'custom', when: 'isTerminal' }],
    })),
    nodes: [1, 2, 3].map(id => ({
      id, name: 'Stop ' + id, station: true, position: [id * 140, 0], locked: id === 3,
      stationStyleId: id === 2 ? 11 : 10,
      styleParams: { [id === 2 ? 'size11' : 'size10']: 22, private: 7 }, styleVariants: { custom: true },
    })),
  })
  const content = page.locator('.content-panel')
  const panel = page.locator('.inspector-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  for (const id of [1, 2, 3]) await content.getByRole('button', { name: 'Stop ' + id, exact: true }).click({ modifiers: id === 1 ? [] : ['Control'] })
  await panel.getByRole('button', { name: '重置公共参数' }).click()
  const data = await savedProject(page)
  expect(data.nodes?.map(n => n.styleParams)).toEqual([{ private: 7 }, { private: 7 }, { size10: 22, private: 7 }])
  expect(data.nodes?.every(n => (n.styleVariants as Record<string, boolean>)?.custom)).toBe(true)
  await panel.getByRole('button', { name: '清除全部实例配置' }).click()
  await expect(panel.getByText('可编辑参数 0 项 · 其他参数 2 项 · 变体 2 项')).toBeVisible()
  await panel.getByRole('button', { name: '取消', exact: true }).click()
  expect((await savedProject(page)).nodes).toEqual(data.nodes)
  await panel.getByRole('button', { name: '清除全部实例配置' }).click()
  await panel.getByRole('button', { name: '确认清除' }).click()
  const cleared = await savedProject(page)
  expect(cleared.nodes?.slice(0, 2).every(n => !n.styleParams && !n.styleVariants)).toBe(true)
  expect(cleared.nodes?.[2]).toEqual(data.nodes?.[2])
  await undo(page).click()
  expect((await savedProject(page)).nodes).toEqual(data.nodes)
})

test('station controls honor metadata, preserve future fields and remember the selected scope', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Conditional parameters', {
    stationStyles: [{ id: 10, name: 'Custom', schema: 2,
      layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
      params: [
        { key: 'size', label: 'Size', type: 'number', default: 10 },
        { key: 'expert', label: 'Expert', type: 'number', group: 'Fine tuning', advanced: true, default: 0 },
        { key: 'large', label: 'Large', type: 'number', visibleWhen: 'size > 12', default: 4 },
        { key: 'fixed', label: 'Fixed', type: 'number', enabledWhen: false, default: 4 },
        { key: 'future', label: 'Future', type: 'vector', default: [2, 3] },
      ] }],
    nodes: [1, 2].map(id => ({ id, name: 'Stop ' + id, station: true, position: [id * 140, 0],
      stationStyleId: 10, clusterStyleId: 'builtin:jr', styleParams: { future: [4, 5], expert: 8 } })),
  })
  const content = page.locator('.content-panel')
  const panel = page.locator('.inspector-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Stop 1', exact: true }).click()
  const field = (name: string) => panel.getByRole('textbox', { name, exact: true })
  await expect(panel.locator('.style-param-group').filter({ hasText: 'Size' }).locator('.style-section-title')).toHaveText('尺寸')
  await expect(field('Future')).toHaveCount(0)
  await expect(panel.getByText(/暂不支持此参数/)).toBeVisible()
  await expect(field('Fixed')).toBeDisabled()
  await expect(field('Large')).toHaveCount(0)
  await expect(field('Expert')).toHaveCount(0)
  await field('Size').fill('16')
  await expect(field('Large')).toBeVisible()
  await panel.getByRole('button', { name: '重置可编辑参数' }).click()
  await expect(field('Large')).toHaveCount(0)
  await panel.getByRole('switch', { name: '高级参数' }).click()
  await expect(field('Expert')).toHaveValue('8')
  await expect(panel.getByText('Fine tuning')).toBeVisible()
  await panel.getByText('换乘组合', { exact: true }).click()
  await content.getByRole('button', { name: 'Stop 2', exact: true }).click({ modifiers: ['Control'] })
  await expect(field('站外文字间距')).toBeVisible()
  expect((await savedProject(page)).nodes?.[0].styleParams).toEqual({ future: [4, 5], expert: 8 })
})

test('station style default migration warns before dropping inherited overrides', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Default migration', {
    nodes: [{ id: 1, position: [0, 0], name: 'One', station: true, styleParams: { gap: 20 } },
      { id: 2, position: [120, 0], name: 'Two', station: true }],
    paths: [{ id: 3, name: 'Line A', nodeIds: [1, 2], defaultStationStyleId: 'builtin:jr' }],
  })
  const panel = page.locator('.inspector-panel')
  await page.locator('.content-panel').getByRole('button', { name: 'Line A', exact: true }).click()
  await panel.getByRole('button', { name: '样式', exact: true, expanded: false }).click()
  await panel.getByRole('combobox', { name: '线路默认车站样式' }).click()
  await page.getByRole('option', { name: '菱形', exact: true }).click()
  await expect(panel.getByText('未沿用 1 项参数和 0 项变体')).toBeVisible()
  await expect(undo(page)).toBeDisabled()
  await panel.getByRole('button', { name: '应用', exact: true }).click()
  await expect(undo(page)).toBeEnabled()
  const saved = await savedProject(page)
  expect(saved.paths?.[0].defaultStationStyleId).toBe('builtin:diamond')
  expect(saved.nodes?.[0].styleParams).toBeUndefined()
  await undo(page).click()
  expect((await savedProject(page)).nodes?.[0].styleParams).toEqual({ gap: 20 })
})

test('station controls fit 320px touch screens and cancel without clearing overrides', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  try {
    await start(page)
    await openCanvasFixture(page, 'Phone station', {
      nodes: [{ id: 1, name: 'Station', station: true, position: [0, 0],
        stationStyleId: 'builtin:jr', styleParams: { kind: 'transfer', gap: 22 } }],
    })
    const center = await position(page, .5, .5)
    await page.touchscreen.tap(center.x, center.y)
    await button(page, '属性').first().tap()
    const card = page.locator('.style-section-card')
    await expect(card).toBeVisible()
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await card.getByRole('button', { name: '清除全部实例配置' }).tap()
    await card.getByRole('button', { name: '取消', exact: true }).tap()
    await expect(card.getByRole('textbox', { name: '站外文字间距' })).toHaveValue('22')
  } finally { await context.close() }
})

test('station picker searches beyond the first page and previews inherited changes consistently', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Paged styles', {
    settings: { defaultStationStyleId: 'builtin:jr' },
    stationStyles: Array.from({ length: 1000 }, (_, i) => ({ id: i + 10, name: 'Symbol ' + (100 + i),
      layers: [{ shape: 'ellipse', width: 20, height: 20, fill: '#123456' }] })),
    nodes: [{ id: 1, name: 'Alpha', position: [0, 0], station: true }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  const picker = panel.getByRole('combobox', { name: '车站样式', exact: true })
  if (!await picker.isVisible()) await panel.getByRole('button', { name: '样式', exact: true }).click()
  await panel.getByRole('switch', { name: '先预览再应用' }).click()
  const thumb = picker.locator('.style-select-thumb')
  const before = await thumb.innerHTML()
  await picker.click()
  await expect(page.getByRole('option', { name: /^Symbol/ })).toHaveCount(20)
  await page.getByPlaceholder('搜索车站样式').fill('Symbol 1099')
  const option = page.getByRole('option', { name: 'Symbol 1099' })
  const expected = await option.locator('.station-style-option-thumb').innerHTML()
  await option.click()
  await expect(picker).toContainText('Symbol 1099')
  expect(await thumb.innerHTML()).toBe(expected)
  expect(expected).not.toBe(before)
  await panel.locator('.station-trial-card').getByRole('button', { name: '取消' }).click()
  expect(await thumb.innerHTML()).toBe(before)
  await expect(undo(page)).toBeDisabled()
})

test('station trial bounds samples but applies the whole reviewed line in one undo', async ({ page }) => {
  await start(page)
  const nodes = Array.from({ length: 30 }, (_, index) => ({
    id: index + 1, name: 'Stop ' + index, position: [index * 50, 0], station: true,
    stationStyleId: 'builtin:adaptive-pill',
    styleHistory: { [JSON.stringify('builtin:jr')]: { styleParams: { gap: index === 26 ? 24 : 10 } } },
  }))
  await openCanvasFixture(page, 'Sampled stations', {
    nodes, paths: [{ id: 31, name: 'Sample line', nodeIds: nodes.map(n => n.id) }],
  })
  await page.locator('.content-panel').getByRole('button', { name: 'Sample line', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '样式', exact: true, expanded: false }).click()
  await panel.getByRole('combobox', { name: '沿线站点样式' }).click()
  await page.getByRole('option', { name: 'JR 东日本', exact: true }).click()
  await expect(panel.getByText('抽样预览 8 / 30 站')).toBeVisible()
  await expect(panel.locator('.station-trial-caption').filter({ hasText: 'Stop 26' })).toBeVisible()
  expect(await panel.locator('.station-trial').count()).toBeLessThanOrEqual(8)
  await expect(undo(page)).toBeDisabled()
  await panel.getByRole('button', { name: '应用到沿途车站' }).click()
  await expect(panel.getByRole('status')).toContainText('已更新 30 个车站')
  expect((await savedProject(page)).nodes!.every(n => n.stationStyleId === 'builtin:jr')).toBe(true)
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
})

async function toggleStationDeveloperMode(page: Page) {
  await button(page, '关于 Railability').press('Enter', { delay: 45 })
  const about = page.getByRole('dialog', { name: '关于', exact: true })
  await about.getByRole('switch', { name: '开发者模式' }).press('Space')
  await page.keyboard.press('Escape')
  await expect(about).toBeHidden()
}

test('station developer mode hides technical settings and retains advanced design inputs and JSON drafts', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Station visibility', {
    stationStyles: [{ id: 8, name: 'Local style', schema: 2,
      layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
      params: [
        { key: 'customSize', semanticId: 'station.size', label: 'Size', type: 'number', default: 10 },
        { key: 'expertWidth', type: 'number', default: 1, advanced: true },
      ],
      variants: [{ id: 'internalVariant', priority: 7, when: 'isTerminal' }],
    }],
    nodes: [{ id: 1, position: [0,0], name: 'One', station: true, stationStyleId: 8 }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'One', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  const card = panel.locator('.style-section-card')
  const advanced = card.getByRole('switch', { name: '高级参数' })
  await expect(card.locator('.style-variant-item')).toHaveCount(0)
  await advanced.click()
  await expect(card.getByRole('textbox', { name: '参数 2' })).toBeVisible()
  await expect(card.locator('.style-variant-item')).toContainText('变体 1')
  await expect(card).not.toContainText(/customSize|expertWidth|internalVariant|station\.size/)
  const size = card.getByRole('textbox', { name: 'Size', exact: true })
  await size.fill('-')
  await toggleStationDeveloperMode(page)
  await expect(size).toHaveValue('-')
  await expect(card).toContainText('station.size')
  await expect(card).toContainText('internalVariant')
  await expect(card).toContainText('优先级 7')
  await toggleStationDeveloperMode(page)
  await expect(size).toHaveValue('-')
  await expect(card).not.toContainText(/customSize|expertWidth|internalVariant|station\.size/)
  await toggleStationDeveloperMode(page)
  await panel.getByRole('button', { name: 'JSON', exact: true }).click()
  const raw = panel.getByRole('textbox', { name: 'JSON' })
  await raw.fill('{"unfinished":')
  await toggleStationDeveloperMode(page)
  await expect(raw).toHaveCount(0)
  await expect(panel.getByRole('button', { name: 'JSON' })).toHaveCount(0)
  await toggleStationDeveloperMode(page)
  await expect(raw).toHaveValue('{"unfinished":')
  await expect(undo(page)).toBeDisabled()
})

test('station typography binds a custom choice to both labels and resets individual overrides', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Style typography', {
    stationStyles: [{ id: 9, name: 'Dynamic', schema: 2,
      layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
      params: [{ key: 'mode', label: 'Layout', type: 'choice', default: 'small',
        options: [{ value: 'small', label: 'Compact' }, { value: 'large', label: 'Wide' }] }],
      label: { bound: true, main: { font: 'serif', size: "=mode == 'large' ? 36 : 20", offset: [0, -30] },
        secondary: { font: "=mode == 'large' ? 'monospace' : 'serif'", size: 14, color: '#ae1524', offset: [4, 20] } },
      variants: [{ id: 'wide', title: 'Wide labels', when: "mode == 'large'", label: { secondary: { size: 18 } } }],
    }],
    nodes: [{ id: 1, name: 'Alpha', secondaryName: 'Bravo', position: [0,0], station: true, stationStyleId: 9 }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).press('Enter')
  const panel = page.locator('.inspector-panel')
  const group = (label: string) => panel.locator('.panel-section').filter({ has: page.getByRole('button', { name: label, exact: true }) })
  const main = group('主站名排版')
  const secondary = group('副站名排版')
  const input = (scope: Locator, name: string) => scope.getByRole('textbox', { name, exact: true })
  for (const label of ['主站名排版', '副站名排版']) {
    const head = panel.getByRole('button', { name: label, exact: true })
    if (await head.getAttribute('aria-expanded') !== 'true') await head.press('Enter')
  }
  await expect(input(main, '字号')).toHaveValue('20')
  await expect(input(secondary, '字号')).toHaveValue('14')
  await secondary.getByRole('switch', { name: '高级排版' }).click()
  await expect(input(secondary, '水平偏移')).toHaveValue('4')
  await input(secondary, '水平偏移').fill('9')
  await input(secondary, '水平偏移').press('Enter')
  await expect(input(secondary, '垂直偏移')).toHaveValue('20')
  await secondary.getByRole('button', { name: '水平偏移 · 恢复继承' }).click()
  await expect(input(secondary, '水平偏移')).toHaveValue('4')
  await panel.getByRole('button', { name: '车站样式参数', exact: true }).click()
  // The live canvas now shows the selected station instead of a separate preview grid.
  const painted = await page.evaluateHandle(() => {
    const labels = new Set<string>()
    const paint = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.font.includes('monospace')) labels.add(args[0])
      return paint.apply(this, args)
    }
    return labels
  })
  await panel.getByRole('combobox', { name: 'Layout', exact: true }).click()
  await page.getByRole('option', { name: 'Wide', exact: true }).click()
  await expect(input(main, '字号')).toHaveValue('36')
  await expect(input(secondary, '字体')).toHaveValue('monospace')
  await expect(input(secondary, '字号')).toHaveValue('18')
  await expect.poll(() => painted.evaluate(labels => labels.has('Bravo'))).toBe(true)
  await painted.dispose()
  await input(secondary, '字号').fill('22')
  await input(secondary, '字号').press('Enter')
  const reset = secondary.getByRole('button', { name: '字号 · 恢复继承' })
  await expect(reset).toBeVisible()
  const saved = await savedProject(page)
  expect(saved.nodes![0].stationLabelOverrides).toEqual({ 'secondary/size': 22 })
  expect(saved.nodes![0].labelLayout).toBeUndefined()
  await panel.getByRole('combobox', { name: 'Layout', exact: true }).click()
  await page.getByRole('option', { name: 'Compact', exact: true }).click()
  await expect(input(main, '字号')).toHaveValue('20')
  await expect(input(secondary, '字号')).toHaveValue('22')
  await reset.click()
  await expect(input(secondary, '字号')).toHaveValue('14')
  await undo(page).click()
  await expect(input(secondary, '字号')).toHaveValue('22')
  await redo(page).click()
  await expect(input(secondary, '字号')).toHaveValue('14')
  // Resetting a local override must preserve the shared expressions in the saved project.
  const restored = await savedProject(page)
  expect(restored.nodes![0].stationLabelOverrides).toBeUndefined()
  expect(restored.stationStyles?.find(style => style.name === 'Dynamic')?.label).toMatchObject({
    main: { size: "=mode == 'large' ? 36 : 20" },
    secondary: { size: 14, font: "=mode == 'large' ? 'monospace' : 'serif'", offset: [4, 20] },
  })
  await page.keyboard.press('Control+Shift+p')
  const commands = page.getByPlaceholder('搜索编辑命令')
  await commands.fill('导出 SVG')
  await commands.press('Enter')
  const svgDialog = page.getByRole('dialog', { name: '导出 SVG' })
  const download = page.waitForEvent('download')
  await svgDialog.getByRole('button', { name: '导出', exact: true }).click()
  await page.getByRole('dialog', { name: '导出版权与免责声明' }).getByRole('button', { name: '我已阅读并同意，继续导出' }).click()
  expect((await readFile((await (await download).path())!, 'utf8')).toLowerCase()).toContain('#ae1524')
})

test('station typography respects partial bindings, parameter edits and original independent layouts', async ({ page }) => {
  await start(page)
  const labelLayout = { main: { font: 'serif', size: 31, offset: [2, -10] },
    secondary: { font: 'monospace', size: 11, offset: [0, 10] } }
  await openCanvasFixture(page, 'Partial typography', {
    stationStyles: [{ id: 9, name: 'Partial', schema: 2,
      layers: [{ shape: 'ellipse', width: 24, height: 24, fill: '#ffffff' }],
      params: [{ key: 'dy', label: 'Displacement', type: 'number', default: 20, min: -80, max: 80 },
        { key: 'upright', label: 'Upright', type: 'bool', default: false }],
      label: { secondary: { offset: [6, '=dy'], vertical: '=upright' } },
    }],
    nodes: [{ id: 1, name: 'Text A', secondaryName: 'Text B', position: [0, 0], station: true, stationStyleId: 9, labelLayout }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Text A', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  const heading = panel.getByRole('button', { name: '副站名排版', exact: true })
  if (await heading.getAttribute('aria-expanded') !== 'true') await heading.click()
  const part = panel.locator('.panel-section').filter({ has: page.getByRole('button', { name: '副站名排版', exact: true }) })
  await part.getByRole('switch', { name: '高级排版' }).click()
  const y = part.getByRole('textbox', { name: '垂直偏移', exact: true })
  await expect(y).toHaveValue('20')
  await expect(part.getByRole('textbox', { name: '字体', exact: true })).toHaveValue('monospace')
  await panel.getByRole('button', { name: '车站样式参数', exact: true }).click()
  await panel.getByRole('textbox', { name: 'Displacement', exact: true }).fill('32')
  await expect(y).toHaveValue('32')
  await panel.getByRole('switch', { name: 'Upright', exact: true }).click()
  await expect(part.getByRole('switch', { name: '逐字直立竖排' })).toBeChecked()
  await expect(undo(page)).toBeEnabled()
  const project = await savedProject(page)
  expect(project.nodes![0].labelLayout).toMatchObject(labelLayout)
  expect(project.nodes![0].styleParams).toEqual({ dy: 32, upright: true })
  expect(project.nodes![0].stationLabelOverrides).toBeUndefined()
})

test('station parameter edits batch shared aliases by style across the SDK boundary', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Shared aliases', {
    stationStyles: [10, 11].map(id => ({
      id, name: 'Style ' + id, schema: 2,
      layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
      params: [{ key: 'size' + id, semanticId: 'station.size', label: 'Size', type: 'number', default: 10 }],
    })),
    nodes: [1, 2, 3, 4].map(id => ({
      id, name: 'Stop ' + id, station: true, position: [id * 100, 0],
      stationStyleId: 10 + id % 2, styleParams: { ['size' + (10 + id % 2)]: 22 },
    })),
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  for (const id of [1, 2, 3, 4]) {
    await content.getByRole('button', { name: 'Stop ' + id, exact: true }).click({ modifiers: id === 1 ? [] : ['Control'] })
  }
  await page.locator('.inspector-panel').getByRole('button', { name: '公共参数', exact: true }).click()
  // Count only serialized SDK requests during the edit. Restore the encoder before saving.
  await page.evaluate(() => {
    const original = JSON.stringify
    const groups: number[][] = []
    Object.assign(window, { finishStationCount: () => { JSON.stringify = original; return groups } })
    JSON.stringify = new Proxy(original, {
      apply(target, receiver, args) {
        if (args[0]?.op === 'stationStyleCommands') groups.push(args[0].ids)
        return Reflect.apply(target, receiver, args)
      },
    })
  })
  await page.locator('.inspector-panel').getByRole('button', { name: '重置公共参数' }).click()
  const groups = await page.evaluate(() => (window as any).finishStationCount() as number[][])
  expect(groups.map(ids => ids.sort().join(',')).sort()).toEqual(['1,3', '2,4'])
  expect((await savedProject(page)).nodes?.every(n => !n.styleParams)).toBe(true)
  await undo(page).click()
  expect((await savedProject(page)).nodes?.every(n => n.styleParams)).toBe(true)
})

test('station property sources stay hidden by default and follow developer mode across tabs', async ({ page, context }) => {
  await start(page)
  await openCanvasFixture(page, 'Ordinary station preview', {
    nodes: [{ id: 1, name: 'Alpha', position: [0, 0], station: true, stationStyleId: 'builtin:jr' }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Alpha', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '车站预览', exact: true }).click()
  await expect(panel.locator('.station-scenes img')).toHaveCount(4)
  const sources = panel.getByRole('switch', { name: '查看属性来源' })
  await expect(sources).toHaveCount(0)
  await toggleStationDeveloperMode(page)
  await sources.click()
  await expect(panel.locator('.binding').first()).toBeVisible()
  const other = await context.newPage()
  await start(other)
  await toggleStationDeveloperMode(other)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('railx.developerMode'))).toBe('0')
  await expect(sources).toHaveCount(0)
  await expect(panel.locator('.station-scenes-diagnostics')).toHaveCount(0)
  await expect(panel.locator('.station-scenes img')).toHaveCount(4)
})

test('JR East offers one station recipe and switches orientation without changing the reference', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'JR East', {
    nodes: [{ id: 1, position: [0, 0], name: '静林', secondaryName: 'Quiet Grove', station: true,
      stationStyleId: 'builtin:jr', styleParams: { kind: 'transfer', direction: 'h' } }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: '静林', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '车站样式参数' }).click()
  for (const [label, value] of [['站点类型', '主要枢纽'], ['主站名方向', '竖排']]) {
    await panel.getByRole('combobox', { name: label, exact: true }).click()
    await page.getByRole('option', { name: value, exact: true }).click()
  }
  await expect(panel.getByText('竖排字距（%）', { exact: true }).first()).toBeVisible()
  const saved = await savedProject(page)
  expect(saved.nodes![0]).toMatchObject({ stationStyleId: 'builtin:jr', styleParams: { kind: 'hub', direction: 'v' } })
  const subSide = panel.getByRole('combobox', { name: '副站名位置', exact: true })
  await expect(subSide).toHaveCount(0)
  await panel.getByRole('combobox', { name: '站点类型', exact: true }).click()
  await page.getByRole('option', { name: '普通站', exact: true }).click()
  for (const [label, value] of [['右侧', 'right'], ['左侧', 'left']]) {
    await subSide.click()
    await page.getByRole('option', { name: label, exact: true }).click()
    expect((await savedProject(page)).nodes![0]).toMatchObject({
      stationStyleId: 'builtin:jr', styleParams: { kind: 'local', direction: 'v', subSide: value },
    })
  }
  await page.locator('[data-guide="styles"]').click()
  await page.locator('.style-panel').getByRole('button', { name: '导入样式包' }).first().click()
  const dialog = page.getByRole('dialog', { name: '导入样式包' })
  await dialog.getByRole('combobox', { name: '内置样式包' }).click()
  await expect(page.getByRole('option', { name: 'JR 东日本', exact: true })).toBeVisible()
  await expect(page.getByRole('option', { name: /东京地铁|Tokyo Metro/ })).toHaveCount(0)
  await page.getByRole('option', { name: 'JR 东日本', exact: true }).click()
  await expect(dialog).toContainText('普通站上下竖排时，副站名旋转 270°')
  await expect(dialog).toContainText('线路样式 5 · 车站样式 1')
  await expect(dialog.getByRole('button', { name: /东海道新干线/, pressed: true })).toBeVisible()
  await dialog.getByRole('button', { name: '车站样式', exact: true }).click()
  await expect(dialog.getByRole('button', { name: /JR 东日本/, pressed: true })).toBeVisible()
})

test('inspector removes preview/save-as/clear-all, shows label offset sliders by default, and manages styles by package', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '属性与样式包优化', {
    pathStyles: [{
      id: 30, name: '都市快线', stylePackage: { id: 'pkg-city', name: '都市交通包' },
      layers: [{ colorMode: 'line', width: 1.2, cap: 'round' }],
    }],
    stationStyles: [{
      id: 31, schema: 2, name: '都市站标', stylePackage: { id: 'pkg-city', name: '都市交通包' },
      params: [{ key: 'size', type: 'number', default: 16 }],
      layers: [{ id: 'base', shape: 'ellipse', width: '=size', height: '=size', fill: '#ffffff' }],
    }],
    nodes: [{
      id: 1, station: true, name: '中心站', secondaryName: 'Central', position: [0, 0],
      stationStyleId: 31, styleParams: { size: 22 },
      labelLayout: { main: { offset: [12, -8] }, secondary: { offset: [4, 10] } },
    }],
    paths: [{ id: 10, kind: 'rail', name: '快线', nodeIds: [1], styleId: 30 }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: '中心站', exact: true }).click()
  const panel = page.locator('.inspector-panel')

  // 1. Removed features are absent; all station property accordions start collapsed; node actions are on top
  await expect(panel.getByRole('button', { name: '转为控制点', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: '转向', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: '创建副本', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: '隐藏', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: '更多操作', exact: true })).toHaveCount(0)
  await expect(panel.locator('.vl-accordion-head').filter({ hasText: /^显示$/ })).toHaveCount(0)
  await expect(panel.getByRole('switch', { name: '先预览再应用' })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: '清除全部实例配置' })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: /车站预览/ })).toHaveCount(0)
  await expect(panel.getByText(/样式来源/)).toHaveCount(0)
  await expect(panel.getByRole('button', { name: '叠放层级', exact: true })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: '关联对象', exact: true })).toHaveCount(0)
  await expect(panel.locator('.vl-accordion-head').filter({ hasText: /^锁定$/ })).toHaveCount(0)
  await expect(panel.locator('.vl-accordion-head[aria-expanded="true"]')).toHaveCount(0)
  const adaptiveToggle = panel.getByRole('button', { name: '车站样式参数' })
  await expect(adaptiveToggle).toHaveAttribute('aria-expanded', 'false')
  await adaptiveToggle.click()
  await expect(adaptiveToggle).toHaveAttribute('aria-expanded', 'true')
  await panel.getByRole('button', { name: '样式', exact: true }).click()
  await panel.getByRole('button', { name: '车站样式管理' }).click()
  await expect(panel.getByRole('button', { name: '另存为样式' })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: '复制原样式' })).toHaveCount(0)

  // 2. Main & secondary label horizontal/vertical offsets are visible by default with sliders and live preview
  await panel.getByRole('button', { name: '主站名排版' }).click()
  const offsetXInput = panel.getByRole('textbox', { name: '水平偏移' }).first()
  const offsetXSlider = panel.getByRole('slider', { name: '水平偏移 · 滑杆' }).first()
  await expect(offsetXInput).toBeVisible()
  await expect(panel.getByRole('textbox', { name: '垂直偏移' }).first()).toBeVisible()
  await expect(offsetXSlider).toBeVisible()
  await expect(panel.getByRole('slider', { name: '垂直偏移 · 滑杆' }).first()).toBeVisible()
  await offsetXSlider.evaluate((el: HTMLInputElement) => {
    el.value = '48'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(offsetXInput).toHaveValue('48')
  await expect(undo(page)).toBeDisabled()
  await offsetXSlider.evaluate((el: HTMLInputElement) => {
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await expect(undo(page)).toBeEnabled()
  expect(((await savedProject(page)).nodes![0] as Record<string, any>).labelLayout.main.offset[0]).toBe(48)

  // 3. Style manager opens as 样式管理 organized by style packages including 自带
  await page.locator('[data-guide="styles"]').click()
  const manager = page.getByRole('dialog', { name: '样式管理' })
  await expect(manager).toBeVisible()
  await expect(manager.getByRole('option', { name: /自带/ })).toBeVisible()
  await expect(manager.getByRole('option', { name: /都市交通包/ })).toBeVisible()
  await manager.getByRole('option', { name: /都市交通包/ }).click()
  await expect(manager.getByRole('option', { name: /都市快线/ })).toBeVisible()
  await expect(manager.getByRole('option', { name: /都市站标/ })).toBeVisible()
  await manager.getByRole('option', { name: /自带/ }).click()
  await expect(manager.getByRole('listbox', { name: '线路样式' })).toBeVisible()
  const builtinStations = manager.getByRole('listbox', { name: '车站样式' })
  await expect(builtinStations).toBeVisible()
  for (const removed of ['自适应站牌', '方向箭头站点', '换乘胶囊', '编号圆标', '圆形站点', 'JR 东日本']) {
    await expect(builtinStations.getByRole('option', { name: removed, exact: true })).toHaveCount(0)
  }
})

test('RAILS translates station controls live without changing project data', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, '语言测试', {
    nodes: [{ id: 1, position: [0, 0], station: true, name: '静林', secondaryName: 'Quiet Grove',
      stationStyleId: 'builtin:jr', styleParams: { kind: 'local', direction: 'v', subSide: 'right' } }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: '静林', exact: true }).click()
  const panel = page.locator('.inspector-panel')
  await panel.getByRole('button', { name: '车站样式参数' }).click()
  await expect(panel.getByRole('combobox', { name: '副站名位置' })).toBeVisible()
  await button(page, '关于 Railability').click()
  await page.getByRole('dialog', { name: '关于', exact: true }).getByRole('combobox', { name: '语言' }).click()
  await page.getByRole('option', { name: 'English', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.keyboard.press('Escape')
  const side = panel.getByRole('combobox', { name: 'Secondary name position' })
  await expect(side).toBeVisible()
  await side.click()
  await expect(page.getByRole('option', { name: 'Right', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  expect((await savedProject(page)).nodes![0]).toMatchObject({
    name: '静林', secondaryName: 'Quiet Grove', styleParams: { kind: 'local', direction: 'v', subSide: 'right' },
  })
})

test('RAILS translates package preview and exports optional translations', async ({ page }) => {
  await start(page)
  await button(page, '样式').click()
  const panel = page.locator('.style-panel')
  await panel.getByRole('button', { name: '导入样式包' }).first().click()
  const payload = {
    schema: 'railx.styles', version: 2, name: 'City', meta: { packageName: 'test.city', version: '1', description: 'Fallback' },
    i18n: { 'zh-CN': { name: '城市包', description: ' ' }, en: { name: 'City pack' } },
    pathStyles: [{ name: 'Blue', i18n: { 'zh-CN': { name: '蓝线' }, ja: { name: '青線' } }, layers: [{ width: 4 }] }],
    stationStyles: [],
  }
  const input = page.getByTestId('open-style-package')
  await input.setInputFiles({ name: 'city.rails', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) })
  const dialog = page.getByRole('dialog', { name: '导入样式包' })
  await expect(dialog.getByText('城市包', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Fallback', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: /蓝线/ })).toBeVisible()
  await dialog.getByRole('button', { name: '导入所选样式' }).click()
  await expect(dialog).toBeHidden()
  await panel.getByRole('option', { name: /城市包/ }).click()
  await expect(panel.getByText('Fallback', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: '导出样式包' }).first().click()
  const out = page.getByRole('dialog', { name: '导出样式包' })
  await out.getByRole('textbox', { name: '样式包名称' }).fill('City')
  await out.getByRole('textbox', { name: '包名', exact: true }).fill('test.city.copy')
  await out.getByRole('textbox', { name: '说明', exact: true }).fill('Base description')
  await out.getByRole('combobox', { name: '样式包翻译' }).click()
  await page.getByRole('option', { name: '简体中文', exact: true }).click()
  await out.getByRole('textbox', { name: '名称译文' }).fill('城市副本')
  await out.getByRole('textbox', { name: '说明译文' }).fill('中文说明')
  await out.getByRole('textbox', { name: '搜索样式' }).fill('蓝线')
  await out.getByRole('button', { name: /蓝线/, pressed: false }).click()
  const download = page.waitForEvent('download')
  await out.getByRole('button', { name: '下载 RAILS' }).click()
  const path = (await (await download).path())!
  const data = JSON.parse(await readFile(path, 'utf8'))
  expect(data).toMatchObject({ name: 'City', meta: { description: 'Base description' },
    i18n: { 'zh-CN': { name: '城市副本', description: '中文说明' } }, pathStyles: payload.pathStyles })
  await panel.getByRole('button', { name: '导入样式包' }).first().click()
  await input.setInputFiles(path)
  await expect(dialog.getByText('中文说明')).toBeVisible()
  await expect(dialog.getByText('城市副本')).toBeVisible()
  await dialog.getByRole('button', { name: '导入所选样式' }).click()
  await panel.getByRole('option', { name: /城市副本/ }).click()
  await expect(panel.getByText('中文说明', { exact: true })).toBeVisible()
})

test('structured station context draws filtered routes and a custom enclosing circle', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Context geometry', {
    settings: { automaticStationClusters: false, defaultClusterStyleId: 9 },
    stationStyles: [{
      id: 9, schema: 2, name: 'Disk', context: true,
      collections: [{ name: 'routes', from: 'lines', where: "item.name == 'Blue'", value: 'item.width' }],
      clusterOrigin: ['=cluster.circle.x', '=cluster.circle.y'],
      layers: [
        { id: 'mark', shape: 'ellipse', repeat: { over: 'routes' }, width: 12, height: 12,
          fill: "=routes.sum > 0 && item.hasOutgoing ? '#21b576' : '#ffffff'", strokeWidth: 0 },
        { id: 'ring', shape: 'ellipse', width: '=2*cluster.radius+30', height: '=2*cluster.radius+30',
          fill: "=cluster.radius == 30 ? '#c71962' : '#ffffff'", strokeWidth: 0 },
      ],
    }],
    nodes: [0, 60, 180].map((x, i) => ({ id: i + 1, position: [x, 0], station: true })),
    paths: [{ id: 4, name: 'Blue', kind: 'rail', nodeIds: [2, 3], color: '#335588' }],
    interchanges: [{ id: 5, nodeIds: [1, 2], connectionType: 4 }],
  })
  const map = canvas(page).locator('#mapCanvas')
  await expect.poll(() => layerHasColor(map, [199, 25, 98])).toBe(true)
  await expect.poll(() => layerHasColor(map, [33, 181, 118])).toBe(true)
})

test('numbered markers match each code to the selected route on a shared station and a cluster', async ({ page }) => {
  await start(page)
  const drawn = await page.evaluateHandle(() => {
    const codes = new Set<string>()
    const paint = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      codes.add(args[0])
      return paint.apply(this, args)
    }
    return codes
  })
  await openCanvasFixture(page, 'Per-line codes', {
    settings: { automaticStationClusters: false, defaultStationStyleId: 9, defaultClusterStyleId: 9 },
    stationStyles: [{
      id: 9, name: 'Code', schema: 2, context: true, clusterOrigin: ['=cluster.center.x', '=cluster.center.y'],
      layers: [
        { shape: 'stationNumber', codePathId: '=item.id', repeat: { over: 'selected' }, width: 30, height: 18, fill: '#222222' },
        { shape: 'lineCode', codePathId: '=item.id', repeat: { over: 'selected' }, x: -24, width: 24, height: 18, fill: '#222222' },
        { shape: 'roundedRect', width: 80, height: 22, fill: '#ffffff' },
      ],
      collections: [{ name: 'selected', from: 'lines', where: "item.name == 'Show'" }],
    }],
    nodes: [0, 140, 180].map((x, i) => ({ id: i + 1, position: [x, 0], station: true })),
    paths: [
      { id: 10, kind: 'rail', name: 'Hide', nodeIds: [1, 2], numbering: { enabled: true, prefix: 'GF', numbers: { 1: '24', 2: '23' } } },
      { id: 11, kind: 'rail', name: 'Show', nodeIds: [1, 3], numbering: { enabled: true, prefix: 'APM', numbers: { 1: '08', 3: '09' } } },
    ],
    interchanges: [{ id: 12, nodeIds: [2, 3], connectionType: 4 }],
  })
  await expect.poll(() => drawn.evaluate(codes => [...codes])).toEqual(expect.arrayContaining(['APM', '08', '09']))
  expect(await drawn.evaluate(codes => [...codes].join(' '))).not.toMatch(/GF|24|23/)
  await drawn.dispose()
})

for (const cluster of [false, true]) {
  test(`two routes with the same station number keep separate rows on a ${cluster ? 'cluster' : 'shared station'}`, async ({ page }) => {
    await start(page)
    const rows = await page.evaluateHandle(() => {
      const cells = new Map<string, Map<number, string>>()
      const paint = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        const text = args[0]
        if (/^0[123]/.test(text)) {
          const { e, f } = this.getTransform()
          const key = String(f)
          const row = cells.get(key) ?? new Map<number, string>()
          row.set(e, text)
          cells.set(key, row)
        }
        return paint.apply(this, args)
      }
      return cells
    })
    const second = cluster ? 4 : 2
    await openCanvasFixture(page, 'Numbered interchange', {
      settings: { automaticStationClusters: false, defaultStationStyleId: 9, defaultClusterStyleId: 9 },
      stationStyles: [{
        id: 9, name: 'Two columns', schema: 2, context: true, clusterOrigin: ['=cluster.center.x', '=cluster.center.y'],
        layers: [
          ...['lineCode', 'stationNumber'].map((shape, i) => ({
            shape, codePathId: '=item.id', repeat: { over: 'lines' }, x: i ? 10 : -10, y: '=(i-0.5)*20',
            width: 18, height: 16, fontSize: 12, fill: i ? '#21b576' : '#c71962', strokeWidth: 0,
          })),
          { shape: 'roundedRect', width: 48, height: 44, fill: '#ffffff' },
        ],
      }],
      nodes: [[-80, 0], [0, 0], [0, 80], ...(cluster ? [[0, 12]] : [])]
        .map((position, i) => ({ id: i + 1, position, station: i === 1 || i === 3 })),
      paths: [
        { id: 10, kind: 'rail', nodeIds: [1, 2], numbering: { enabled: true, prefix: '01', numbers: { 2: '03' } } },
        { id: 11, kind: 'rail', nodeIds: [second, 3], numbering: { enabled: true, prefix: '02', numbers: { [second]: '03' } } },
      ],
      interchanges: cluster ? [{ id: 12, nodeIds: [2, 4], connectionType: 4 }] : [],
    })
    await expect.poll(() => rows.evaluate(cells => [...new Set([...cells.values()].map(row =>
      [...row].sort(([x], [y]) => x - y).map(([, text]) => text).join('|'),
    ))].sort())).toEqual(['01|03', '02|03'])
    await rows.dispose()

    // Text calls alone cannot catch a background painted over the code cells.
    await button(page, '视角').click()
    await button(page, '2.5D 视图').click()
    const rotation = page.locator('.angle-controls').getByRole('slider', { name: '旋转角度' })
    const scene = canvas(page).locator('#mapCanvas')
    for (const angle of ['60', '135']) {
      await rotation.fill(angle)
      await expect(rotation).toHaveValue(angle)
      await expect(page.locator('.canvas-stage')).toHaveAttribute('data-angle-preview', 'false')
      await expect.poll(() => layerHasColor(scene, [199, 25, 98])).toBe(true)
      await expect.poll(() => layerHasColor(scene, [33, 181, 118])).toBe(true)
    }
  })
}

test('custom stations can leave and rejoin a nearby automatic cluster', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Automatic cluster', {
    stationStyles: [{ id: 9, name: 'Group', schema: 2, context: true, clusterFallback: true,
      layers: [{ shape: 'ellipse', width: 16, height: 16 }] }],
    nodes: ['First', 'Second'].map((name, i) => ({ id: i + 1, name, station: true, stationStyleId: 9, position: [20 * i, 0] })),
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'First', exact: true }).click()
  await button(page, '脱离站簇').click()
  await button(page, '允许自动成簇').click()
  await expect(button(page, '脱离站簇')).toBeVisible()
})

test('manual station clusters support removing one member and undoing the change', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Manual cluster', {
    nodes: ['First', 'Second', 'Third'].map((name, i) => ({ id: i + 1, name, station: true, position: [20 * i, 0] })),
    interchanges: [{ id: 10, connectionType: 4, nodeIds: [1, 2, 3] }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('button', { name: /^车站/ }).click()
  await content.getByRole('button', { name: 'Second', exact: true }).click()
  await button(page, '脱离站簇').click()
  await expect(button(page, '允许自动成簇')).toBeVisible()
  const result = await savedProject(page)
  expect(result.interchanges).toMatchObject([{ id: 10, nodeIds: [1, 3] }])
  expect(result.nodes).toHaveLength(3)
  await undo(page).click()
  expect((await savedProject(page)).interchanges).toMatchObject([{ id: 10, nodeIds: [1, 2, 3] }])
})

test('dissolving a cluster keeps its stations and allows reconnecting them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await openCanvasFixture(page, 'Connect stations', {
    nodes: [{ id: 1, station: true, position: [-150, 0] }, { id: 2, station: true, position: [150, 0] }],
  })
  await button(page, '缩放比例').click()
  const center = await position(page, .5, .5)
  for (let i = 0; i < 2; ++i) {
    await page.locator('.rail-bar:visible').getByRole('button', { name: '换乘', exact: true }).click()
    await page.locator('.inspector-panel').getByRole('combobox', { name: '换乘类型', exact: true }).click()
    await page.getByRole('option', { name: '换乘站簇', exact: true }).click()
    await page.mouse.click(center.x - 150, center.y)
    await page.mouse.click(center.x + 150, center.y)
    await expect(button(page, '解散站簇')).toBeVisible()
    if (!i) {
      await button(page, '解散站簇').click()
      const data = await savedProject(page)
      expect(data.nodes).toHaveLength(2)
      expect(data.interchanges).toEqual([])
    }
  }
  const data = await savedProject(page)
  expect(data.interchanges).toMatchObject([{ nodeIds: [1, 2], connectionType: 4 }])
  expect(data.nodes).toMatchObject([{ separateCluster: false }, { separateCluster: false }])
})

test('dissolving a cluster preserves another cluster sharing its middle station', async ({ page }) => {
  await start(page)
  await openCanvasFixture(page, 'Shared station', {
    nodes: [1, 2, 3].map(id => ({ id, station: true, position: [id * 20, 0] })),
    interchanges: [{ id: 10, connectionType: 4, nodeIds: [1, 2] }, { id: 11, connectionType: 4, nodeIds: [2, 3] }],
  })
  const content = page.locator('.content-panel')
  await content.getByRole('combobox', { name: '更多类别' }).click()
  await page.getByRole('option', { name: /^换乘/ }).click()
  await expect(content.locator('.object-results .outline-name')).toHaveCount(2)
  await content.locator('.object-results .outline-name').first().click()
  await button(page, '解散站簇').click()
  const data = await savedProject(page)
  expect(data.interchanges).toHaveLength(1)
  expect(data.interchanges![0].nodeIds).toContain(2)
  expect(data.nodes!.find(node => node.id === 2)?.separateCluster).not.toBe(true)
})

test('RAILS SVG icons support standalone export and version checks', async ({ page }) => {
  await start(page)
  await button(page, '样式').click()
  const panel = page.locator('.style-panel')
  const dialog = page.getByRole('dialog', { name: '导入样式包' })
  const apply = dialog.getByRole('button', { name: '导入所选样式' })
  async function preview(version: string) {
    const payload = {
      schema: 'railx.styles', version: 2, name: '城市交通', meta: { packageName: 'test.icons', version },
      pathStyles: [], stationStyles: [],
      icons: [{ name: '换乘标志', resourceKey: 'transfer',
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/></svg>' }],
    }
    await page.getByTestId('open-style-package').setInputFiles({
      name: 'city.rails', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)),
    })
    await expect(dialog.locator('.style-package-thumb img')).toBeVisible()
  }
  const open = panel.getByRole('button', { name: '导入样式包' }).first()
  await open.click()
  await preview('1.9')
  await apply.click()
  await expect(dialog).toBeHidden()
  await open.click()
  await preview('1.9')
  await expect(apply).toBeDisabled()
  await preview('1.10')
  await expect(dialog.getByText('升级', { exact: true })).toBeVisible()
  await apply.click()
  await expect(dialog).toBeHidden()
  await open.click()
  await preview('1.9')
  await expect(dialog.getByText('项目中已有更高版本，无法降级')).toBeVisible()
  await expect(apply).toBeDisabled()
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await panel.getByRole('button', { name: '导出样式包' }).first().click()
  const out = page.getByRole('dialog', { name: '导出样式包' })
  await out.getByRole('button', { name: '图标', exact: true }).click()
  await out.getByRole('textbox', { name: '搜索样式' }).fill('换乘标志')
  await out.getByRole('button', { name: /换乘标志/ }).click()
  const download = page.waitForEvent('download')
  await out.getByRole('button', { name: '下载 RAILS' }).click()
  const data = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  expect(data.meta).toMatchObject({ packageName: "test.icons", version: "1.10" })
  expect(data.icons).toEqual([expect.objectContaining({ resourceKey: 'transfer', svg: expect.stringContaining('<circle') })])
  expect(data.icons[0]).not.toHaveProperty('assetId')
})

test('Style Store iframe installs a .rails package directly into the editor', async ({ page }) => {
  const pkg = {
    schema: 'railx.styles', version: 2, name: '商店示例包', meta: { packageName: 'store.demo', version: '1.0.0' },
    pathStyles: [], stationStyles: [],
    icons: [{ name: '商店图标', resourceKey: 'shop', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" fill="#5364d9"/></svg>' }],
  }
  await page.route('**/mock-store/**', route => {
    const body = `<!doctype html><html><body><button id="install">安装</button><script>
      const params = new URLSearchParams(location.search);
      const editorOrigin = params.get('editorOrigin');
      window.addEventListener('message', e => {
        if (e.data?.type === 'railx-store:init:v1') e.source.postMessage({ type: 'railx-store:ready:v1' }, e.origin);
      });
      document.getElementById('install').addEventListener('click', () => {
        const bytes = new TextEncoder().encode(${JSON.stringify(JSON.stringify(pkg))}).buffer;
        window.parent.postMessage({ type: 'railx-store:install:v1', name: 'store-demo.rails', bytes }, editorOrigin, [bytes]);
      });
    </script></body></html>`
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body })
  })
  await start(page)
  await openCanvasFixture(page, 'Style store install', {})
  await page.evaluate(() => { (window as unknown as { __RAILX_STYLE_STORE_URL__?: string }).__RAILX_STYLE_STORE_URL__ = location.origin + '/mock-store/' })
  await button(page, '样式').click()
  await page.locator('.style-panel').getByRole('button', { name: '样式商店', exact: true }).click()
  const storeDialog = page.getByRole('dialog', { name: '样式商店' })
  await expect(storeDialog).toBeVisible()
  const frame = storeDialog.frameLocator('iframe.style-store-frame')
  await frame.getByRole('button', { name: '安装' }).click()
  await expect(storeDialog).toBeHidden()
  const importDialog = page.getByRole('dialog', { name: '导入样式包' })
  await expect(importDialog).toBeVisible()
  await expect(importDialog.getByRole('button', { name: '选择 RAILS 文件' })).toHaveCount(0)
  await expect(importDialog.getByText('已缓存样式包')).toHaveCount(0)
  await expect(importDialog.getByText('商店示例包', { exact: true })).toBeVisible()
  await importDialog.getByRole('button', { name: '导入所选样式' }).click()
  await expect(importDialog).toBeHidden()
  await page.keyboard.press('Escape')
  const saved = await savedProject(page)
  expect(saved.icons).toEqual([expect.objectContaining({ name: '商店图标' })])
})

test('style library default change migrates inherited label overrides in one undo', async ({ page }) => {
  await start(page)
  const labelOffset = [-60, 0]
  const stationLabelOverrides = { 'main/offset/0': 42 }
  await openCanvasFixture(page, 'Station name placement', {
    settings: { defaultStationStyleId: 'builtin:jr' },
    nodes: [
      { id: 1, position: [0, 0], name: 'West', station: true, labelOffset, stationLabelOverrides },
      { id: 2, position: [160, 0], name: 'East', station: true, stationStyleId: 'builtin:jr', stationLabelOverrides },
    ],
  })
  await button(page, '样式').click()
  const panel = page.locator('.style-panel')
  await panel.getByRole('option', { name: '菱形', exact: true }).click()
  const change = panel.getByRole('button', { name: '设为默认车站样式' })
  await change.click()
  const confirm = page.getByRole('dialog', { name: '设为默认车站样式' })
  await confirm.getByRole('button', { name: '取消', exact: true }).click()
  await change.click()
  await confirm.getByRole('button', { name: '应用', exact: true }).click()
  await page.getByRole('dialog', { name: '样式管理' }).getByRole('button', { name: '关闭', exact: true }).click()
  await expect(undo(page)).toBeEnabled()
  const saved = await savedProject(page)
  expect(saved.settings?.defaultStationStyleId).toBe('builtin:diamond')
  expect(saved.nodes![0].labelOffset).toEqual(labelOffset)
  expect(saved.nodes![0].stationLabelOverrides).toBeUndefined()
  expect(saved.nodes![0].stationStyleId).toBeUndefined()
  expect(saved.nodes![1].stationLabelOverrides).toEqual(stationLabelOverrides)
  await undo(page).click()
  const restored = await savedProject(page)
  expect(restored.settings?.defaultStationStyleId).toBe('builtin:jr')
  expect(restored.nodes![0]).toMatchObject({ labelOffset, stationLabelOverrides })
})

test('switching station styles preserves implicit and computed name placement globally and individually', async ({ page }) => {
  await start(page)
  const results = await page.evaluate(async () => {
    const { RailMap }: typeof import('@railability/editor-sdk') = await import(new URL('railability/map.js', document.baseURI).href)
    const host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    document.body.append(host)
    const map = await RailMap.create(host, { editable: true, controls: false, attribution: false })
    const style = (id: number, x: number) => ({
      id, name: 'Style ' + id, schema: 2, layers: [{ shape: 'ellipse', width: 12, height: 12 }],
      label: { bound: true, main: { size: 20, anchor: [Math.sign(x), 0], offset: [x, 0] } },
    })
    const rows = []
    try {
      for (const global of [false, true]) for (const from of [null, 11]) {
        const doc = {
          schema: 'railx.project', version: 4, settings: from ? { defaultStationStyleId: from } : {},
          stationStyles: [style(11, -60), style(12, 50)],
          nodes: [{ id: 1, station: true, name: 'West', position: [0, 0] }], paths: [],
        }
        await map.load(new TextEncoder().encode(JSON.stringify(doc)), { fit: false })
        const hit = () => map.inspect({ op: 'stationLabelHit', id: 1, point: map.project(from ? [-70, 0] : [0, -24]) })
        const before = hit()
        const { commands } = global ? map.inspect({ op: 'stationStyleDefaults', target: 12 })
          : map.inspect({ op: 'stationStyleSwitch', target: 12, ids: [1] })
        if (global) commands.push({ op: 'root', root: 'settings', value: { ...map.getRoot('settings'), defaultStationStyleId: 12 } })
        await map.edit(commands)
        const after = hit()
        const node = map.get({ collection: 'nodes', id: 1 })
        await map.undo()
        const undone = hit()
        await map.redo()
        rows.push({ from, global, before, after, undone, redone: hit(), node })
      }
      return rows
    } finally { map.destroy(); host.remove() }
  })
  for (const row of results) {
    expect(row.before).not.toBeNull()
    expect(row.after).not.toBeNull()
    expect(row.node?.stationStyleId).toBe(row.global ? undefined : 12)
    if (row.from) expect(row.after).toEqual(row.before)
    else expect(row.node?.labelOffset).toEqual([0, -18])
    expect(row.undone).toEqual(row.before)
    expect(row.redone).toEqual(row.after)
  }
})
