/// <reference lib="webworker" />

interface WorkerRequest {
  id: number
  wasmUrl: string
  tool: string
  language: string
  payload: Record<string, unknown>
}

let modulePromise: Promise<{
  default: (arg?: unknown) => Promise<unknown>
  set_ui_language?: (language: string) => void
  runToolbox?: (tool: string, input: string) => string
}> | null = null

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

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, wasmUrl, tool, payload, language } = event.data
  try {
    const mod = await loadCore(wasmUrl)
    if (typeof mod.runToolbox !== 'function') {
      throw new Error('Core WASM was built without runToolbox export')
    }
    mod.set_ui_language?.(language)
    const output = mod.runToolbox(tool, JSON.stringify(payload))
    self.postMessage({ id, output: JSON.parse(output || '{}') })
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
