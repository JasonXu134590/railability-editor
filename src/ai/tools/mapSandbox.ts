import ScriptWorker from './mapScript.worker?worker'

const collections = new Set([
  'nodes',
  'paths',
  'annotations',
  'interchanges',
  'mapLayers',
  'stationStyles',
  'pathStyles',
  'pathOverrides',
  'groups',
  'icons',
])

export async function runSandbox(
  code: string,
  signal: AbortSignal,
  timeout: number,
  map: object,
  helpers: object,
): Promise<{ result?: unknown; logs: string[] }> {
  signal.throwIfAborted()
  const worker = new ScriptWorker()
  const controller = new AbortController()
  let calls = 0,
    volume = 0,
    entries = 0
  const stop = () => controller.abort(new Error('Script aborted'))
  const timer = setTimeout(() => controller.abort(new Error('Script timed out')), timeout)
  signal.addEventListener('abort', stop, { once: true })
  const cancel = controller.signal
  try {
    return await new Promise((resolve, reject) => {
      let busy = false
      function abort() {
        worker.terminate()
        // Drain an already dispatched SDK write before the edit group rolls back.
        if (!busy) reject(cancel.reason)
      }
      cancel.addEventListener('abort', abort, { once: true })
      worker.onerror = (e) => controller.abort(new Error(e.message))
      worker.onmessageerror = () => controller.abort(new Error('Invalid worker message'))
      worker.onmessage = async ({ data }) => {
        if (cancel.aborted) return
        if (busy) return controller.abort(new Error('Concurrent script request'))
        busy = true
        try {
          if (data.error) throw Error(String(data.error))
          if (data.done) {
            if (!Array.isArray(data.logs) || data.logs.length > 40 || JSON.stringify(data).length > 65536)
              throw Error('Invalid script output')
            resolve(data)
            return
          }
          if (++calls > 512 || !Array.isArray(data.args) || data.args.length > 8) throw Error('Script call limit')
          const [scope, name, extra] = String(data.method).split('.')
          const api = scope === 'map' ? map : scope === 'helpers' ? helpers : null
          if (!api || extra !== undefined || !Object.hasOwn(api, name)) throw Error('Unknown script method')
          const args = data.args
          if (['get', 'getMany', 'list', 'update'].includes(name) && !collections.has(args[0]))
            throw Error('Unknown map collection')
          if (name === 'remove' || name === 'updateMany') {
            if (
              !Array.isArray(args[0]) ||
              args[0].some((ref: { collection: string }) => !collections.has(ref?.collection))
            )
              throw Error('Unknown map collection')
          }
          entries += Math.max(
            1,
            args[0]?.stations?.length || args[0]?.nodeIds?.length || (Array.isArray(args[0]) ? args[0].length : 0),
          )
          if (!Number.isFinite(entries) || entries > 6000) throw Error('Script item limit')
          if (
            name === 'solveOctilinear' &&
            (!Array.isArray(args[0]?.lines) ||
              args[0].lines.length > 16 ||
              args[0].lines.some(
                (l: unknown) => !l || typeof l !== 'object' || !Array.isArray((l as { stations?: unknown }).stations),
              ) ||
              args[0].lines.reduce((n: number, l: { stations: unknown[] }) => n + l.stations.length, 0) > 600)
          )
            throw Error('Network too large')
          let value: unknown
          try {
            value = await Reflect.apply(
              Reflect.get(api, name),
              undefined,
              name === 'solveOctilinear' ? [args[0], cancel] : args,
            )
          } catch (callError) {
            if (cancel.aborted) throw callError
            const msg = callError instanceof Error ? callError.message : String(callError)
            throw msg.includes(name) ? callError : new Error(`${scope}.${name}: ${msg}`)
          }
          cancel.throwIfAborted()
          const reply = JSON.stringify(value ?? null)
          volume += reply.length + JSON.stringify(data).length
          if (volume > 8_000_000) throw Error('Script data limit')
          worker.postMessage(reply)
        } catch (error) {
          reject(error)
        } finally {
          busy = false
        }
      }
      worker.postMessage({ code, timeout, methods: Object.keys(map) })
    })
  } finally {
    worker.terminate()
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
  }
}
