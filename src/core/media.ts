import type { Point, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from './editorStore'
import { t } from './i18n'

const mimeTypes: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', webp: 'image/webp' }

function dataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export async function addMedia(store: EditorStore, file: File, position: Point, basemap: boolean, replace?: number) {
  const dot = file.name.lastIndexOf('.')
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : ''
  const mime = (ext && Object.hasOwn(mimeTypes, ext) ? mimeTypes[ext] : undefined) ?? file.type
  const generation = store.generation.value
  const revision = store.info.value?.revision
  const layer = store.layer.value
  if (!store.editing.value) return
  if (file.size > 64 * 1024 * 1024) { store.setError(t('媒体文件不能超过 64 MiB')); return }
  try {
    const data = await dataUrl(file)
    if (store.generation.value !== generation || !store.editing.value) return
    if (replace !== undefined && store.info.value?.revision !== revision) {
      store.setError(t('项目已变化，请重新选择图片'))
      return
    }
    const targets = await store.editTool({
      op: 'media', name: mime === 'image/svg+xml' && !basemap ? file.name.replace(/\.svg$/i, '') : file.name,
      mime, data, position, basemap, replace, layer,
    })
    if (targets?.length) {
      store.setTool('select')
      store.select(targets)
    }
  } catch (reason) { store.setError(reason) }
}

export function canvasCenter(map: RailMap): Point {
  return map.unproject([map.element.clientWidth / 2, map.element.clientHeight / 2])
}
