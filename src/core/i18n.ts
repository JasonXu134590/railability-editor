import { ref, shallowRef } from 'vue'
import type { Locale } from '@railability/editor-sdk'
import { configureLocale, useLocale } from '@mizauka/valance-ui-vue'

type LanguagePreference = 'auto' | Locale

const inCommunity = typeof window !== 'undefined' && typeof document !== 'undefined'
  && location.pathname === '/editor/' && !!document.querySelector('meta[name="railability-community"]')
const STORAGE_KEY = inCommunity ? 'community.language' : 'railx.language'
const VALANCE_LOCALE_KEY = inCommunity ? 'community.valanceLocale' : 'railx.valanceLocale'
const SUPPORTED: Locale[] = ['zh-CN', 'zh-TW', 'en', 'ja']

const languageChangeNotices: Record<Locale, string> = {
  'zh-CN': '已切换界面语言为简体中文。',
  'zh-TW': '已將介面語言切換為繁體中文。',
  en: 'Interface language switched to English.',
  ja: 'インターフェース言語を日本語に切り替えました。',
}

function detectLocale(): Locale {
  for (const raw of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const [code, ...subtags] = raw.toLowerCase().split(/[-_]/)
    if (code === 'zh') {
      const [script] = subtags
      const traditionalRegion = subtags.some(part => part === 'tw' || part === 'hk' || part === 'mo')
      return script === 'hant' || (script !== 'hans' && traditionalRegion) ? 'zh-TW' : 'zh-CN'
    }
    if (code === 'ja' || code === 'en') return code
  }
  return 'zh-CN'
}

function readLanguagePreference(): LanguagePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'auto' || SUPPORTED.includes(saved as Locale)) {
      return saved as LanguagePreference
    }
  } catch {
    // ignore storage errors
  }
  return inCommunity ? 'zh-CN' : 'auto'
}

const preference = ref<LanguagePreference>(readLanguagePreference())
const activeLocale = ref<Locale>('zh-CN')
const dictionary = shallowRef<Record<string, string>>({})
const statusNotice = ref('')
const dictCache = new Map<Locale, Record<string, string>>()
let requestToken = 0
let storageBound = false

async function loadDictionary(locale: Locale): Promise<{ words: Record<string, string>; ok: boolean }> {
  if (locale === 'zh-CN') return { words: {}, ok: true }
  const cached = dictCache.get(locale)
  if (cached) return { words: cached, ok: true }
  try {
    const res = await fetch(new URL(`locales/${locale}.json`, document.baseURI))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const raw = (await res.json()) as Record<string, unknown>
    const data: Record<string, string> = {}
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string') data[k] = v
    }
    dictCache.set(locale, data)
    return { words: data, ok: true }
  } catch {
    return { words: {}, ok: false }
  }
}

async function applyLanguagePreference(next: LanguagePreference, announce: boolean): Promise<Locale> {
  const token = ++requestToken
  preference.value = next
  const resolved = next === 'auto' ? detectLocale() : next
  const { words, ok } = await loadDictionary(resolved)
  if (token !== requestToken) return activeLocale.value
  const effective: Locale = ok ? resolved : 'zh-CN'
  dictionary.value = words
  activeLocale.value = effective
  document.documentElement.lang = effective
  syncValanceLocale(effective)
  if (announce) {
    statusNotice.value = ok ? languageChangeNotices[resolved] : '语言资源加载失败，暂时使用简体中文。'
  } else if (!ok) {
    statusNotice.value = '语言资源加载失败，暂时使用简体中文。'
  }
  return effective
}

export async function initEditorI18n(): Promise<Locale> {
  configureLocale({ storageKey: VALANCE_LOCALE_KEY, syncHtmlLang: false })
  if (!storageBound && typeof window !== 'undefined') {
    storageBound = true
    window.addEventListener('storage', event => {
      if (event.key !== STORAGE_KEY) return
      const next = readLanguagePreference()
      if (next !== preference.value) {
        void applyLanguagePreference(next, false)
      }
    })
  }
  return applyLanguagePreference(readLanguagePreference(), false)
}

function syncValanceLocale(loc: Locale): void {
  try {
    const vl = useLocale()
    vl.setLocale(loc)
  } catch {
    // ignore if Valance locale is not yet initialized
  }
}

async function setLanguagePreference(next: LanguagePreference): Promise<Locale> {
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // ignore
  }
  return applyLanguagePreference(next, true)
}

/** Translate a Simplified Chinese source string into the active UI locale. */
export function t(source: string, ...args: (string | number)[]): string {
  const dict = dictionary.value
  const base = Object.prototype.hasOwnProperty.call(dict, source) ? dict[source]! : source
  if (args.length === 0) return base
  return base.replace(/\{(\d+)\}/g, (match, index) => {
    const i = Number(index)
    return i < args.length ? String(args[i]) : match
  })
}

export function useEditorI18n() {
  return {
    locale: activeLocale,
    preference,
    statusNotice,
    setLanguagePreference,
  }
}
