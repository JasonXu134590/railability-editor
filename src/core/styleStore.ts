export const externalStyleStore = new URL('https://railab.cc/store.html')

function configuredStyleStoreBase(locale?: string): URL {
  const override = (globalThis as { __RAILX_STYLE_STORE_URL__?: string }).__RAILX_STYLE_STORE_URL__
    || (import.meta.env.VITE_STYLE_STORE_URL as string | undefined)
  if (override) {
    try { return new URL(override, location.href) } catch { /* fallback */ }
  }
  const lower = (locale || '').toLowerCase()
  if (lower.startsWith('en')) return new URL('https://railab.cc/en/store.html')
  if (lower.startsWith('ja')) return new URL('https://railab.cc/ja/store.html')
  return externalStyleStore
}

export function embeddedStyleStoreUrl(options?: { theme?: 'light' | 'dark'; locale?: string }): URL | undefined {
  const { hostname, origin, protocol } = location
  const allowedHost = (protocol === 'https:' && hostname.endsWith('.railab.cc'))
    || ((protocol === 'http:' || protocol === 'https:') && ['localhost', '127.0.0.1'].includes(hostname))
  if (!allowedHost) return
  const url = new URL(configuredStyleStoreBase(options?.locale).href)
  url.searchParams.set('embed', 'editor')
  url.searchParams.set('editorOrigin', origin)
  if (options?.theme) url.searchParams.set('theme', options.theme)
  if (options?.locale) url.searchParams.set('lang', options.locale)
  return url
}

export function storePackageFile(data: unknown): File | undefined {
  if (typeof data !== 'object' || data === null) return
  const { type, name, bytes } = data as Record<string, unknown>
  if (type !== 'railx-store:install:v1' || typeof name !== 'string' || !/^[^/\\\u0000-\u001f]{1,250}\.(?:rails|json)$/i.test(name)) return
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength < 2 || bytes.byteLength > 16 * 1024 * 1024) return
  return new File([bytes], name, { type: 'application/json' })
}
