import { expect, test } from '@playwright/test'
import type { EditorVectorScene } from '@railability/editor-sdk'
import { createPdfSession, type PrintLayout } from '../src/core/pdfExport'
import { sanitizeFilename } from '../src/core/storage'

test('bug regression: exported filenames handle Windows devices, controls and mixed case extensions', () => {
  expect(sanitizeFilename('NUL', 'railx')).toBe('_NUL.railx')
  expect(sanitizeFilename('LPT².railx', 'railx')).toBe('_LPT².railx')
  expect(sanitizeFilename('North Line.RAILX', 'railx')).toBe('North Line.railx')
  expect(sanitizeFilename('North\u0000Line.. ', 'railx')).toBe('North_Line.railx')
})

test('bug regression: a superseded PDF job never tears down the replacement worker', async () => {
  class FakeWorker {
    onmessage: ((event: { data: { blob: Blob } }) => void) | null = null
    onerror = null
    onmessageerror = null

    postMessage(message: { plan?: unknown }) {
      if (message.plan) queueMicrotask(() => this.onmessage?.({ data: { blob: new Blob(['pdf']) } }))
    }

    terminate() { this.onmessage = null }
  }

  const globals = { Worker: FakeWorker, document: { baseURI: 'http://localhost/' }, __RAILABILITY_PDF_FONT_DIR__: 'pdf-font/' }
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value })
  const session = createPdfSession()
  try {
    const scene: EditorVectorScene = { width: 100, height: 100, images: [], ops: [] }
    const layout: PrintLayout = { w: 210, h: 297, x: 1, y: 1, width: 190, height: 277, pad: 10, heading: 0, title: 'map' }
    const signal = new AbortController().signal
    const encode = (key: string, getScene = async () => scene) => session.encode(key, getScene, layout, signal, () => {})
    const superseded = encode('first', () => new Promise(() => {})).catch(error => error)
    const replacement = encode('second')
    expect(await superseded).toMatchObject({ name: 'AbortError' })
    expect(await (await replacement).blob.text()).toBe('pdf')

    const reused = encode('second').catch(error => error)
    const concurrent = encode('second')
    expect(await reused).toMatchObject({ name: 'AbortError' })
    expect(await (await concurrent).blob.text()).toBe('pdf')
  } finally {
    session.dispose()
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
