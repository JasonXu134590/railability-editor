import { t } from './i18n'

export const community = location.pathname === '/editor/' && !!document.querySelector('meta[name="railability-community"]')
export type CloudSave = { id: number; version: number }
export type RemixSource = { id: number; title: string; license?: string; terms?: string }
export type CommunityDistrict = {
  code: number
  label: string
  children?: CommunityDistrict[]
}
export type CloudWorkInfo = {
  id: number
  state: 'draft' | 'pending' | 'published'
  title: string
  description: string
  tags?: string[]
  tagColors?: Record<string, string>
  regionCode?: number
  draftVersion: number
  publishedVersion: number
  role?: 'owner' | 'collaborator' | 'club'
  ownerName?: string
  license?: 'reserved' | 'attribution' | 'noncommercial' | 'custom'
  terms?: string
  commentsClosed?: boolean
  commentScope?: 'open' | 'club' | 'self' | 'closed'
  allowRemix?: boolean
  remixFrom?: number
  shareToken?: string
  published: string
  hidden: boolean
}

const params = new URLSearchParams(location.search)
let resolvedAccount: string | null = null
let accountPromise: Promise<string | null> | null = null

async function resolveAccount(): Promise<string> {
  if (resolvedAccount) return resolvedAccount
  if (!accountPromise) {
    accountPromise = fetch('/api/me', { cache: 'no-store' })
      .then(async res => {
        if (!res.ok) return null
        const data = (await res.json().catch(() => null)) as { id?: number } | null
        return data?.id && Number.isSafeInteger(data.id) && data.id > 0 ? String(data.id) : null
      })
      .catch(() => null)
      .finally(() => {
        accountPromise = null
      })
  }
  const id = await accountPromise
  if (!id) throw Error(t('请先登录社区账号后再操作'))
  resolvedAccount = id
  return id
}

async function apiRequest(url: string, init: RequestInit) {
  const account = await resolveAccount()
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { 'X-Community-Request': '1', 'X-Save-Account': account, ...init.headers },
  })
  if (response.status === 401 || response.status === 403) throw Error(t('请重新登录原社区账号后重试'))
  if (response.status === 409) {
    const body = await response.json().catch(() => null)
    throw Error(body?.error || t('作品已有新版本，请下载副本后重新打开'))
  }
  if (!response.ok) throw Error((await response.json().catch(() => null))?.error || t('社区请求失败'))
  return response
}

export async function loadCloudSave(signal: AbortSignal): Promise<{ target?: CloudSave; remix?: RemixSource; blob: Blob } | undefined> {
  const rawRemix = params.get('remix')
  if (rawRemix !== null) {
    const id = Number(rawRemix)
    if (!Number.isSafeInteger(id) || id < 1) throw Error(t('无效的改编来源作品'))
    const metaRes = await apiRequest('/api/works/' + id, { method: 'GET', signal })
    const meta = await metaRes.json()
    if (!meta.allowRemix) throw Error(t('无法加载原作品，可能已被撤回或未开放二创'))
    const dataRes = await apiRequest('/api/works/' + id + '/remix', { method: 'GET', signal })
    return {
      remix: { id, title: meta?.title || '#' + id, license: meta?.license, terms: meta?.terms },
      blob: await dataRes.blob(),
    }
  }
  const raw = params.get('work') ?? params.get('save')
  if (raw === null) return
  const id = Number(raw)
  if (!Number.isSafeInteger(id) || id < 1) throw Error(t('请从社区「我的作品」重新打开'))
  const response = await apiRequest('/api/works/' + id + '/draft', { method: 'GET', signal })
  const version = Number(response.headers.get('X-Work-Version'))
  if (!Number.isSafeInteger(version) || version < 1) throw Error(t('作品读取失败'))
  return { target: { id, version }, blob: await response.blob() }
}

export async function saveRemixWork(sourceId: number, filename: string, body: Blob): Promise<CloudSave> {
  const response = await apiRequest('/api/works/' + sourceId + '/remix?name=' + encodeURIComponent(filename), {
    method: 'POST',
    body,
  })
  const created: CloudSave = await response.json()
  if (!Number.isSafeInteger(created.id) || created.id < 1) throw Error(t('保存改编失败'))
  return { id: created.id, version: created.version || 1 }
}

export async function saveCloud(target: CloudSave | undefined, filename: string, body: Blob): Promise<CloudSave> {
  if (target) {
    const response = await apiRequest('/api/works/' + target.id + '/draft', {
      method: 'PUT',
      body,
      headers: { 'X-Work-Version': String(target.version) },
    })
    const updated: CloudSave = await response.json()
    return { id: updated.id || target.id, version: updated.version || target.version + 1 }
  }
  const response = await apiRequest('/api/works/draft?name=' + encodeURIComponent(filename), { method: 'POST', body })
  const created: CloudSave = await response.json()
  if (!Number.isSafeInteger(created.id) || created.id < 1 || created.version !== 1) throw Error(t('作品保存失败'))
  return created
}

export async function getCloudPublication(workId: number, signal?: AbortSignal): Promise<CloudWorkInfo> {
  const response = await apiRequest('/api/works/' + workId + '/status', { method: 'GET', signal })
  return await response.json()
}

export async function fetchCommunityDistricts(lang: string): Promise<CommunityDistrict[]> {
  const res = await fetch(`/api/districts/all?lang=${encodeURIComponent(lang)}&show_areas=true`, { cache: 'force-cache' })
  if (!res.ok) return []
  const data = (await res.json().catch(() => null)) as unknown
  return Array.isArray(data) ? (data as CommunityDistrict[]) : []
}

export async function publishCloudWork(
  workId: number,
  payload: {
    version: number
    title: string
    description: string
    tags: string[]
    tagColors?: Record<string, string>
    regionCode?: number
    license?: string
    terms?: string
    commentsClosed?: boolean
    commentScope?: 'open' | 'club' | 'self' | 'closed'
    allowRemix?: boolean
  },
): Promise<{ id: number; state?: string; updated: boolean; version: number }> {
  const response = await apiRequest('/api/works/' + workId + '/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return await response.json()
}

export async function unpublishCloudWork(workId: number): Promise<void> {
  await apiRequest('/api/works/' + workId + '/unpublish', { method: 'POST' })
}

export async function updateCloudWorkMeta(
  workId: number,
  payload: {
    title: string
    description: string
    tags: string[]
    tagColors?: Record<string, string>
    regionCode?: number
    license?: string
    terms?: string
    commentsClosed?: boolean
    commentScope?: 'open' | 'club' | 'self' | 'closed'
    allowRemix?: boolean
  },
): Promise<void> {
  await apiRequest('/api/works/' + workId, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function setCloudLocation(target?: CloudSave) {
  const url = new URL(location.href)
  url.searchParams.delete('account')
  url.searchParams.delete('save')
  if (target) {
    url.searchParams.delete('remix')
    url.searchParams.set('work', String(target.id))
  } else {
    url.searchParams.delete('work')
  }
  history.replaceState(history.state, '', url)
}
