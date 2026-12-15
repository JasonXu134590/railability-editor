import type { EditorWorkerResults } from '@railability/editor-sdk'

type NetworkContext = Pick<EditorWorkerResults['toolData'], 'project' | 'data'>

export interface ToolboxWorkerRequest {
  id: number
  wasmUrl: string
  tool: string
  language: string
  payload: Record<string, unknown>
  useNetworkContext: boolean
  networkContext?: NetworkContext
}

export interface ToolboxField {
  id: string
  label: string
  value: string
  kind: 'text' | 'textarea' | 'number' | 'select' | 'multiple'
  options?: { value: string; label: string }[]
  disabledOptions?: string[]
  note?: string
  min?: number
  slider?: { min: number; max: number; step: number }
  max?: number
}

/**
 * Dedicated Web Worker client for Railability-Core's `runToolbox` export.
 * Runs route queries, mileage/fare calculations, place name generation, and pinyin
 * completely off the main thread, with automatic staleness protection.
 */
export interface ToolboxResponse {
  status?: string
  text?: string
  sections?: { title: string; items: { text: string; node?: number }[]; line?: number | null; walking?: boolean }[]
  preview?: { nodes: number[]; spans: { path: number; from: number; to: number }[]; links: { from: number; to: number }[] }
  fields?: ToolboxField[]
  actions?: string[]
  retainInputs?: boolean
  inputs?: Record<string, string>
  nameItems?: string[]
  names?: [string, string][]
  naming?: { ids: number[]; names: [string, string][] }
  state?: Record<string, unknown>
  data?: Record<string, unknown>
  lines?: { id: number; name: string }[]
  list?: string[]
  [key: string]: unknown
}

export class ToolboxWorkerClient {
  private worker: Worker | null = null
  private wasmUrl: string
  private networkContext?: NetworkContext
  private pending = new Map<number, { resolve: (v: ToolboxResponse) => void; reject: (e: Error) => void }>()
  private nextId = 1

  constructor(wasmModuleUrl: string) {
    this.wasmUrl = wasmModuleUrl
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker
    this.worker = new Worker(new URL('../workers/toolbox.worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = (event: MessageEvent<{ id: number; output?: ToolboxResponse; error?: string }>) => {
      const { id, output, error } = event.data
      const entry = this.pending.get(id)
      if (!entry) return
      this.pending.delete(id)
      if (error) entry.reject(new Error(error))
      else entry.resolve(output ?? {})
    }
    const failAll = (message: string) => {
      for (const entry of this.pending.values()) {
        entry.reject(new Error(message))
      }
      this.pending.clear()
      this.worker?.terminate()
      this.worker = null
      this.networkContext = undefined
    }
    this.worker.onerror = (err) => failAll(err.message || 'Toolbox worker error')
    this.worker.onmessageerror = () => failAll('Unable to read toolbox worker response')
    return this.worker
  }

  run(tool: string, payload: Record<string, unknown>, language: string, networkContext?: NetworkContext): Promise<ToolboxResponse> {
    const worker = this.ensureWorker()
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      try {
        const request: ToolboxWorkerRequest = {
          id,
          wasmUrl: this.wasmUrl,
          tool,
          language,
          payload,
          useNetworkContext: !!networkContext,
          networkContext: networkContext !== this.networkContext ? networkContext : undefined,
        }
        worker.postMessage(request)
        if (networkContext) this.networkContext = networkContext
      } catch (err) {
        this.pending.delete(id)
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    })
  }

  destroy(): void {
    this.worker?.terminate()
    this.worker = null
    this.networkContext = undefined
    for (const entry of this.pending.values()) {
      entry.reject(new Error('Toolbox worker terminated'))
    }
    this.pending.clear()
  }
}
