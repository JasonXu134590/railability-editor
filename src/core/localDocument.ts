import { t } from './i18n'

export interface LocalHandle extends FileSystemFileHandle {
  queryPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>
  requestPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>
}

interface LocalPickers extends Window {
  showOpenFilePicker?(options: OpenFilePickerOptions): Promise<LocalHandle[]>
  showSaveFilePicker?(options: SaveFilePickerOptions): Promise<LocalHandle>
}

interface SaveFilePickerOptions { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }
interface OpenFilePickerOptions { types: SaveFilePickerOptions['types']; multiple: boolean }

const pickers = window as LocalPickers
const openTypes = () => [{
  description: t('RAILX 项目'),
  accept: {
    'application/octet-stream': ['.railx'],
    'application/json': ['.json', '.geojson'],
    'text/plain': ['.txt'],
  },
}]
const railxType = () => [{ description: t('RAILX 项目'), accept: { 'application/octet-stream': ['.railx'] } }]
export const canLinkOpen = typeof pickers.showOpenFilePicker === 'function'
export const canLinkSave = typeof pickers.showSaveFilePicker === 'function'
export const pickLinkedFile = async () => {
  const handle = (await pickers.showOpenFilePicker?.({ multiple: false, types: openTypes() }))?.[0]
  if (handle?.requestPermission) void handle.requestPermission({ mode: 'readwrite' }).catch(() => undefined)
  return handle
}
export const pickSaveFile = (name: string) => pickers.showSaveFilePicker?.({ suggestedName: name, types: railxType() })

export type ConflictChoice = 'cancel' | 'copy' | 'overwrite'
export interface LocalDocument { handle: LocalHandle; stamp: number; bytes: Blob }

async function sameBytes(a: Blob, b: Blob) {
  if (a.size !== b.size) return false
  try {
    const chunk = 1024 * 1024
    for (let offset = 0; offset < a.size; offset += chunk) {
      const checks = [a, b].map(value => value.slice(offset, offset + chunk).arrayBuffer())
      const [left, right] = (await Promise.all(checks)).map(buffer => new Uint8Array(buffer))
      if (left.some((value, index) => value !== right[index])) return false
    }
  } catch { return false }
  return true
}

export async function isNativeFile(file: File) {
  return await file.slice(0, 5).text() === 'RAILX'
}

export async function writeLocalDocument(
  linked: LocalDocument, bytes: Blob, current: () => boolean, conflict?: (name: string) => Promise<ConflictChoice>,
): Promise<LocalDocument | 'copy' | undefined> {
  async function write() {
    if (!current()) return
    const handle = linked.handle
    if (!conflict && handle.queryPermission && await handle.queryPermission({ mode: 'readwrite' }) !== 'granted') return
    const before = await handle.getFile()
    if (before.lastModified !== linked.stamp || !await sameBytes(before, linked.bytes)) {
      const choice = await conflict?.(before.name)
      if (choice !== 'overwrite') return choice === 'copy' ? 'copy' as const : undefined
    }
    if (!current()) return
    const stream = await handle.createWritable()
    try {
      const latest = await handle.getFile()
      if (latest.lastModified !== before.lastModified || !await sameBytes(latest, before)) throw new Error(t('文件再次变化，请重新保存'))
      if (!current()) { await stream.abort(); return }
      await stream.write(bytes)
      if (!current()) { await stream.abort(); return }
      await stream.close()
    } catch (error) {
      await stream.abort().catch(() => {})
      throw error
    }
    const saved = await handle.getFile()
    if (!await sameBytes(saved, bytes)) throw new Error(t('文件在保存期间发生变化，当前修改已保留'))
    return { handle, stamp: saved.lastModified, bytes }
  }
  return navigator.locks ? navigator.locks.request('railability-local-write', write) : write()
}
