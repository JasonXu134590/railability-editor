import type { EditorVectorScene } from '@railability/editor-sdk'

export interface PrintLayout {
  w: number
  h: number
  x: number
  y: number
  width: number
  height: number
  pad: number
  heading: number
  title: string
}

export interface PdfProgress {
  done: number
  total: number
}

interface PdfResult {
  blob: Blob
  warning?: { missingGlyphs: string[] }
}

export function printScale(layout: PrintLayout, width: number, height: number) {
  return Math.min(layout.width * layout.x / width, layout.height * layout.y / height)
}

export interface PdfSession {
  hasScene(key: string): boolean
  encode(
    key: string,
    getScene: () => Promise<EditorVectorScene>,
    layout: PrintLayout,
    signal: AbortSignal,
    progress: (event: PdfProgress) => void,
  ): Promise<PdfResult>
  dispose(): void
}

export function createPdfSession(): PdfSession {
  let worker: Worker | undefined
  let cachedKey = ''
  let cachedWidth = 0
  let cachedHeight = 0
  let activeReject: ((reason?: unknown) => void) | undefined

  function resetWorker() {
    const reject = activeReject
    activeReject = undefined
    if (worker) {
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
    }
    worker = undefined
    cachedKey = ''
    cachedWidth = 0
    cachedHeight = 0
    reject?.(new DOMException('PDF session reset', 'AbortError'))
  }

  return {
    hasScene: key => !!worker && cachedKey === key,
    async encode(key, getScene, layout, signal, progress) {
      signal.throwIfAborted()
      const reuse = !!worker && !activeReject && cachedKey === key
      if (!reuse) {
        resetWorker()
        worker = new Worker(new URL('./pdf/pdf-worker.js', import.meta.url), { type: 'module' })
      }
      const active = worker!
      let workerFailed = false
      let rejectResult!: (reason?: unknown) => void
      const result = new Promise<PdfResult>((resolve, reject) => {
        rejectResult = reject
        activeReject = reject
        active.onmessage = ({ data }) => {
          if (data.error) {
            const error = new Error(data.error)
            if (data.fontError) error.name = 'PdfFontError'
            reject(error)
          } else if (data.blob) resolve(data)
          else if (data.progress) progress(data.progress)
        }
        active.onerror = event => { workerFailed = true; reject(new Error(event.message)) }
        active.onmessageerror = () => { workerFailed = true; reject(new Error('Unable to read the PDF worker response')) }
      })
      const abort = () => rejectResult(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      const send = async () => {
        if (!reuse) {
          const scene = await getScene()
          signal.throwIfAborted()
          if (worker !== active) return
          const { width, height, images, ops } = scene
          const transfer = [...new Set(images.flatMap(image => image.jpeg ? [image.jpeg.buffer] : image.pixels ? [image.pixels.buffer] : []))]
          active.postMessage({ begin: { width, height, images } }, transfer)
          for (let start = 0; start < ops.length; start += 500) {
            signal.throwIfAborted()
            if (worker !== active) return
            active.postMessage({ ops: ops.slice(start, start + 500) })
            if (start + 500 < ops.length) await new Promise<void>(resolve => setTimeout(resolve, 0))
          }
          if (worker !== active) return
          cachedKey = key
          cachedWidth = width
          cachedHeight = height
        }
        signal.throwIfAborted()
        if (worker !== active) return
        active.postMessage({
          fontBase: new URL(__RAILABILITY_PDF_FONT_DIR__, document.baseURI).href,
          plan: {
            w: layout.w, h: layout.h, columns: layout.x, count: layout.x * layout.y,
            contentW: layout.width, contentH: layout.height, margin: layout.pad, heading: layout.heading,
            scale: printScale(layout, cachedWidth, cachedHeight), title: layout.title,
          },
        })
      }
      try {
        const [pdf] = await Promise.all([result, send()])
        return pdf
      } catch (reason) {
        if (worker === active && (signal.aborted || !reuse || workerFailed)) resetWorker()
        throw reason
      } finally {
        signal.removeEventListener('abort', abort)
        if (activeReject === rejectResult) activeReject = undefined
        if (worker === active) {
          active.onmessage = null
          active.onerror = null
          active.onmessageerror = null
        }
      }
    },
    dispose: resetWorker,
  }
}
