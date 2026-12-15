/// <reference lib="webworker" />

import type { ToolboxWorkerRequest } from '@/core/toolboxWorker'

let modulePromise: Promise<{
  default: (arg?: unknown) => Promise<unknown>
  set_ui_language?: (language: string) => void
  runToolbox?: (tool: string, input: string) => string
}> | null = null
let networkFields: string | undefined

async function loadCore(wasmUrl: string) {
  if (!modulePromise) {
    modulePromise = (async () => {
      const mod = await import(/* @vite-ignore */ wasmUrl)
      await mod.default()
      return mod
    })().catch(reason => {
      modulePromise = null
      throw reason
    })
  }
  return modulePromise
}

self.onmessage = async (event: MessageEvent<ToolboxWorkerRequest>) => {
  const { id, wasmUrl, tool, payload, language, useNetworkContext, networkContext } = event.data
  try {
    if (networkContext) {
      const { project, data } = networkContext
      networkFields = JSON.stringify({ project, data: data ?? {} }).slice(1)
    }
    const fields = useNetworkContext ? networkFields : undefined
    if (useNetworkContext && !fields) throw new Error('Toolbox network context unavailable')
    const mod = await loadCore(wasmUrl)
    if (typeof mod.runToolbox !== 'function') {
      throw new Error('Core WASM was built without runToolbox export')
    }
    mod.set_ui_language?.(language)
    // Keep the unchanged project serialized in the worker and attach the
    // current request fields just before calling Core's JSON interface.
    const input = JSON.stringify(payload)
    const output = mod.runToolbox(tool, fields ? input.slice(0, -1) + (input === '{}' ? '' : ',') + fields : input)
    self.postMessage({ id, output: JSON.parse(output || '{}') })
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
