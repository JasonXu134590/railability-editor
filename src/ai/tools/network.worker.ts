import { solveNetworkCandidates, type NetworkLayoutSpec } from './octilinearSolver'

self.onmessage = ({ data }: MessageEvent<NetworkLayoutSpec>) => {
  try {
    self.postMessage({ candidates: solveNetworkCandidates(data) })
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : String(err) })
  }
}
