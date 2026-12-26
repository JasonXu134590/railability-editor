import { expect, test } from '@playwright/test'
import { autosaveInterval, loadSnapSettings, sanitizeFilename } from '../src/core/storage'
import { loadCanvasPreferences } from '../src/core/canvasPreferences'
import { isConvertibleMap } from '../src/core/converter'

test('autosave clamps zero and rejects invalid values', () => {
  expect([0, '0', '', 'Infinity', null, 86401].map(autosaveInterval)).toEqual([1, 1, 300, 300, 300, 86400])
})

test('long Unicode downloads retain the extension and complete characters', () => {
  const name = sanitizeFilename('🚇站'.repeat(100) + '.RAILX', 'railx')
  expect(Buffer.byteLength(name)).toBeLessThanOrEqual(255)
  expect(name).toMatch(/^(🚇站)+(🚇)?\.railx$/)
  expect(sanitizeFilename('CON', 'railx')).toBe('_CON.railx')
})

test('invalid stored preferences do not disable touch or bypass precision limits', () => {
  const saved = new Map([
    ['railx.snap', '{"node":false,"grid":"false","station":null,"unknown":true}'],
    ['railx.exp.touchRotate', 'broken'], ['railx.exp.precisionZoom', ' '],
  ])
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => saved.get(key) ?? null } })
  try {
    expect(loadSnapSettings()).toEqual({ node: false, grid: true, station: true, alignment: true, parallel: true, length: true })
    expect(loadCanvasPreferences()).toMatchObject({ touchRotate: true, precisionZoom: .25 })
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('CSL and gzip files require conversion', async () => {
  for (const name of ['map.cslmap', 'map.CSLMAP.GZ', 'map.gz']) {
    expect(await isConvertibleMap(new File([], name))).toBe(true)
  }
  expect(await isConvertibleMap(new File([], 'map.railx'))).toBe(false)
})

test('empty language list uses navigator.language', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: [] })
    Object.defineProperty(navigator, 'language', { value: 'ja-JP' })
  })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
})

test('canvas ignores IME, Alt+Space and repeated cancellation keys', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.tutorialSeen', '1'))
  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await page.keyboard.press('l')
  const bar = page.locator('.draft-bar')
  await expect(bar).toBeVisible()
  const results = await page.evaluate(() => [
    { key: 'Escape', isComposing: true },
    { key: ' ', code: 'Space', altKey: true },
    { key: 'Escape', repeat: true },
    { key: 'Backspace', repeat: true },
  ].map(init => window.dispatchEvent(new KeyboardEvent('keydown', { ...init, cancelable: true }))))
  expect(results).toEqual([true, true, false, false])
  await expect(bar).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(bar).toBeHidden()
})
