import { solveNetworkCandidates, type NetworkLayoutSpec, type SolvedNetwork } from './octilinearSolver'

// Keep expensive searches off the editing thread. Every request owns its worker.
export async function planCandidates(
  spec: NetworkLayoutSpec,
  signal?: AbortSignal,
  forceWorker = false,
): Promise<SolvedNetwork[]> {
  signal?.throwIfAborted()
  if (typeof Worker === 'undefined' || (!forceWorker && spec.lines.reduce((n, l) => n + l.stations.length, 0) < 96))
    return solveNetworkCandidates(spec)
  const { default: NetworkWorker } = await import('./network.worker?worker')
  signal?.throwIfAborted()
  const worker = new NetworkWorker()
  return new Promise<SolvedNetwork[]>((resolve, reject) => {
    const dispose = () => {
      signal?.removeEventListener('abort', abort)
      worker.terminate()
    }
    const abort = () => {
      dispose()
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', abort, { once: true })
    worker.onerror = (e) => {
      dispose()
      reject(new Error(e.message))
    }
    worker.onmessage = ({ data }) => {
      dispose()
      if (data.error) reject(Error(data.error))
      else resolve(data.candidates)
    }
    try {
      worker.postMessage(JSON.parse(JSON.stringify(spec)))
    } catch (error) {
      dispose()
      reject(error)
    }
  })
}
