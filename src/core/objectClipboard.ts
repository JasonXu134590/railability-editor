import type { JsonObject, ObjectRef, Point } from '@railability/editor-sdk'
import type { EditorStore } from './editorStore'
import { t, useEditorI18n } from './i18n'
import { canvasCenter } from './media'

const clipboardLimit = 32 * 1024 * 1024

function decode(text: string): JsonObject | undefined {
  if (text.length > clipboardLimit || !text.includes('railx.clipboard')) return
  // UTF-8 can take up to three bytes per UTF-16 code unit.
  if (text.length > clipboardLimit / 3 && new Blob([text]).size > clipboardLimit) return
  try {
    const payload: JsonObject = JSON.parse(text)
    if (payload.schema === 'railx.clipboard' && payload.version === 1 && payload.project) return payload
  } catch { /* Other applications may put plain text on the clipboard. */ }
}

export function useObjectClipboard(store: EditorStore, feedback: (message: string) => void) {
  const { locale } = useEditorI18n()
  let internal: JsonObject | undefined

  function available() {
    return store.editing.value && !store.loading.value && !store.busy.value && !store.drawingCount.value
  }

  function copy(targets: ObjectRef[]) {
    if (!available() || !targets.length) return
    if (targets.some(target => target.collection === 'pathOverrides')) {
      store.setError(t('请先选择区间所属整线，再复制线路'))
      return
    }
    const text = store.perform(instance => instance.inspectInWorker({ op: 'copyObjects', targets, locale: locale.value })).then(payload => {
      if (!payload) throw new Error('Copy did not complete')
      internal = payload
      feedback(t('已复制对象'))
      return JSON.stringify(payload)
    })
    const clipboard = navigator.clipboard
    if (clipboard?.write && typeof ClipboardItem === 'function') {
      const content = text.then(value => {
        const blob = new Blob([value], { type: 'text/plain' })
        if (blob.size > clipboardLimit) throw new RangeError('Clipboard fragment is too large')
        return blob
      })
      // Start the write during the user gesture. The worker fills in the blob.
      try { void clipboard.write([new ClipboardItem({ 'text/plain': content })]).catch(() => {}) }
      catch { /* The editor copy is still available through the menu. */ }
      void content.catch(() => {})
    } else if (clipboard?.writeText) {
      void text.then(value => {
        if (new Blob([value]).size <= clipboardLimit) return clipboard.writeText(value)
      }).catch(() => {})
    }
    void text.catch(() => {})
  }

  async function paste(payload: JsonObject, point?: Point | null) {
    const instance = store.map.value
    if (!available() || !instance) return
    const targets = await store.editTool({
      op: 'pasteObjects', payload, layer: store.layer.value,
      at: point === null ? undefined : point ?? canvasCenter(instance), locale: locale.value,
    })
    if (targets?.length) {
      internal = payload
      store.setTool('select')
      store.select(targets)
    }
  }

  async function pasteFromClipboard(point?: Point | null) {
    if (!available()) return
    const generation = store.generation.value
    let payload = internal
    try {
      const clipboard = navigator.clipboard
      const text = await clipboard?.readText?.()
      if (text) payload = decode(text)
      else if (payload && clipboard?.read && (await clipboard.read()).length) payload = undefined
    } catch { /* Use the editor clipboard if access is declined. */ }
    if (store.generation.value !== generation || !available()) return
    if (payload) await paste(payload, point)
    else store.setError(t('剪贴板没有可粘贴对象'))
  }

  function nativeCopy(event: ClipboardEvent) {
    if (!available() || !store.selection.value.length || document.getSelection()?.isCollapsed === false) return
    event.preventDefault()
    copy(store.selection.value)
  }

  function nativePaste(event: ClipboardEvent) {
    if (!available()) return
    const data = event.clipboardData
    const payload = data?.types.length ? decode(data.getData('text/plain')) : internal
    if (!payload) return
    event.preventDefault()
    void paste(payload)
  }

  return { copy, pasteFromClipboard, nativeCopy, nativePaste }
}
