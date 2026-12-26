export type WorkspaceMode = 'edit' | 'browse'

export interface SnapSettings {
  station: boolean
  node: boolean
  alignment: boolean
  parallel: boolean
  length: boolean
  grid: boolean
}

interface AutosaveSettings {
  enabled: boolean
  intervalSeconds: number
}

interface BrowserBookmark {
  id: string
  name: string
  x: number
  y: number
  zoom: number
  projection: '2d' | '2.5d'
  rotation?: number
  pitch?: number
  elevation?: number
}

export interface RecoveryRecord {
  id: string
  name: string
  savedAt: number
  blob: Blob
}

type StoredRecoveryRecord = Omit<RecoveryRecord, 'blob'> & { blob?: Blob; bytes?: Uint8Array<ArrayBuffer> }

const MODE_KEY = 'railx.workspaceMode'
const SNAP_KEY = 'railx.snap'
export const DEV_KEY = 'railx.developerMode'
const AUTOSAVE_KEY = 'railx.autosave'
const PANEL_WIDTHS_KEY = 'railx.editorPanelWidths'
const IDB_NAME = 'railability-next-recovery'
const IDB_STORE = 'snapshots'

export function loadWorkspaceMode(): WorkspaceMode {
  try {
    const v = localStorage.getItem(MODE_KEY)
    if (v === 'edit' || v === 'browse') return v
  } catch { /* ignore */ }
  return 'edit'
}

export function saveWorkspaceMode(mode: WorkspaceMode): void {
  try { localStorage.setItem(MODE_KEY, mode) } catch { /* ignore */ }
}

export function loadPanelWidths(): { left: number; right: number } {
  const defaults = { left: 275, right: 300 }
  try {
    const stored = JSON.parse(localStorage.getItem(PANEL_WIDTHS_KEY) ?? 'null')
    const width = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) && value >= 160 && value <= 800 ? value : fallback
    return stored ? { left: width(stored.left, defaults.left), right: width(stored.right, defaults.right) } : defaults
  } catch { return defaults }
}

export function savePanelWidths(left: number, right: number): void {
  try { localStorage.setItem(PANEL_WIDTHS_KEY, JSON.stringify({ left, right })) } catch { /* ignore */ }
}

export function loadSnapSettings(): SnapSettings {
  const defaults: SnapSettings = {
    station: true,
    node: true,
    alignment: true,
    parallel: true,
    length: true,
    grid: true,
  }
  try {
    const raw = localStorage.getItem(SNAP_KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      for (const key of Object.keys(defaults) as (keyof SnapSettings)[]) {
        if (typeof saved?.[key] === 'boolean') defaults[key] = saved[key]
      }
    }
  } catch { /* ignore */ }
  return defaults
}

export function saveSnapSettings(settings: SnapSettings): void {
  try { localStorage.setItem(SNAP_KEY, JSON.stringify(settings)) } catch { /* ignore */ }
}

export function loadDeveloperMode(): boolean {
  try {
    const value = localStorage.getItem(DEV_KEY)
    return value === '1' || value === 'true'
  } catch { return false }
}

export function saveDeveloperMode(enabled: boolean): void {
  try { localStorage.setItem(DEV_KEY, enabled ? '1' : '0') } catch { /* ignore */ }
}

export function loadAutosaveSettings(): AutosaveSettings {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        enabled: parsed.enabled !== false,
        intervalSeconds: autosaveInterval(parsed.intervalSeconds),
      }
    }
  } catch { /* ignore */ }
  return { enabled: true, intervalSeconds: 300 }
}

export function autosaveInterval(value: unknown): number {
  const seconds = typeof value === 'string' && value.trim() ? Number(value) : value
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return 300
  return Math.max(1, Math.min(86400, Math.round(seconds)))
}

export function saveAutosaveSettings(settings: AutosaveSettings): void {
  try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(settings)) } catch { /* ignore */ }
}

export function loadBrowserBookmarks(): BrowserBookmark[] {
  try {
    const stored = JSON.parse(localStorage.getItem('railx.bookmarks') ?? 'null') as BrowserBookmark[] | null
    return Array.isArray(stored) ? stored.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string'
      && Number.isFinite(item.x) && Number.isFinite(item.y) && Number.isFinite(item.zoom) && item.zoom > 0) : []
  } catch { return [] }
}

function openRecoveryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' })
      }
    }
    let blocked = false
    req.onsuccess = () => {
      if (blocked) req.result.close()
      else resolve(req.result)
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () => {
      blocked = true
      reject(new Error('Recovery storage is busy'))
    }
  })
}

async function recoveryTransaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openRecoveryDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, mode)
      const request = operation(tx.objectStore(IDB_STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = tx.onabort = () => reject(tx.error ?? request.error)
    })
  } finally {
    db.close()
  }
}

export async function saveRecoverySnapshot(id: string, name: string, blob: Blob): Promise<void> {
  await recoveryTransaction('readwrite', store => store.put({ id, name, savedAt: Date.now(), blob } satisfies RecoveryRecord))
}

export async function listRecoverySnapshots(): Promise<RecoveryRecord[]> {
  const records = await recoveryTransaction<StoredRecoveryRecord[]>('readonly', store => store.getAll())
  return records.flatMap(({ id, name, savedAt, blob, bytes }) => {
    const snapshot = blob ?? (bytes && new Blob([bytes], { type: 'application/octet-stream' }))
    return snapshot ? [{ id, name, savedAt, blob: snapshot }] : []
  }).sort((a, b) => b.savedAt - a.savedAt)
}

export async function clearRecoverySnapshot(id: string): Promise<void> {
  await recoveryTransaction('readwrite', store => store.delete(id))
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function sanitizeFilename(name: string, ext: string): string {
  const extension = `.${ext}`
  const clean = name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').trim().replace(/[. ]+$/, '') || 'rail-map'
  const stem = clean.toLowerCase().endsWith(extension.toLowerCase()) ? clean.slice(0, -extension.length) : clean
  const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i
  // Keep the extension intact on filesystems with a 255-byte component limit.
  const encoder = new TextEncoder()
  let remaining = 255 - encoder.encode(extension).length
  let result = reserved.test(stem) ? '_' : ''
  remaining -= result.length
  for (const char of stem || 'rail-map') {
    remaining -= encoder.encode(char).length
    if (remaining < 0) break
    result += char
  }
  return result + extension
}
