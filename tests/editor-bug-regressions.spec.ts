import { expect, test } from '@playwright/test'
import type { EditorVectorScene } from '@railability/editor-sdk'
import { createPdfSession, type PrintLayout } from '../src/core/pdfExport'
import { sanitizeFilename } from '../src/core/storage'
import { stationParamBuffer } from '../src/core/stationParams'
import type { RailMap } from '@railability/editor-sdk'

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

test('station parameter batches preserve original targets, skip locks and retry failed writes', async () => {
  const pending = stationParamBuffer()
  const nodes = new Map([1, 2, 3].map(id => [id, { id, station: true, styleParams: {} }]))
  const targets = [...nodes.keys()].map(id => ({ collection: 'nodes' as const, id }))
  let fail = true
  const map = {
    getInfo: () => ({ revision: 1 }),
    inspect: ({ ids, change }: { ids: number[]; change: { patch: object } }) =>
      ids.filter(id => id !== 3).map(id => ({ value: { ...nodes.get(id), styleParams: { ...nodes.get(id)?.styleParams, ...change.patch } } })),
    edit: async (commands: { value: { id: number; station: boolean; styleParams: object } }[]) => {
      if (fail) throw new Error('failed')
      for (const { value } of commands) nodes.set(value.id, value)
    },
  } as unknown as RailMap
  pending.stage(map, 'A', targets.slice(0, 1), { padX: 24 })
  pending.stage(map, 'ABC', targets, { padY: 8 })
  await expect(pending.commit(map)).rejects.toThrow('failed')
  expect(pending.draft.value).toBeDefined()
  fail = false
  await pending.commit(map)
  expect(nodes.get(1)?.styleParams).toEqual({ padX: 24, padY: 8 })
  expect(nodes.get(2)?.styleParams).toEqual({ padY: 8 })
  expect(nodes.get(3)?.styleParams).toEqual({})
  expect(pending.draft.value).toBeUndefined()
  pending.stage(map, 'A', targets.slice(0, 1), { padX: 1 })
  await pending.commit({ ...map } as RailMap)
  expect(nodes.get(1)?.styleParams).toEqual({ padX: 24, padY: 8 })
})

test('station parameter drag reuses a 5000-station snapshot and Escape restores pending input', () => {
  const pending = stationParamBuffer()
  const map = {} as RailMap
  const targets = Array.from({ length: 5000 }, (_, i) => ({ id: i + 1, collection: 'nodes' as const }))
  pending.stage(map, 'batch', targets, { padY: 15 })
  const previous = pending.draft.value
  const cancel = pending.checkpoint()
  for (let value = 0; value < 60; value++) pending.stage(map, 'batch', targets, { padX: value })
  expect(pending.draft.value!.targets === previous!.targets).toBe(true)
  expect(pending.draft.value!.patch).toEqual({ padX: 59, padY: 15 })
  cancel()
  expect(pending.draft.value!.patch).toEqual({ padY: 15 })
})
