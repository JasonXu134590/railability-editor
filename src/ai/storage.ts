import type { AiMessage, AiProviderConfig, AiProviderPreset } from './types'

const CONFIG_KEY = 'railx.ai.config.v1'
const HISTORY_KEY_PREFIX = 'railx.ai.history.v1'
const MAX_STORED_MESSAGES = 40

function historyStorageKey(docScope?: string): string {
  const normalized = (docScope || '').trim()
  return normalized ? `${HISTORY_KEY_PREFIX}:${normalized}` : HISTORY_KEY_PREFIX
}

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    id: 'openai',
    setupUrl: 'https://platform.openai.com/api-keys',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    supportsVision: true,
    requiresApiKey: true,
  },
  {
    id: 'deepseek',
    setupUrl: 'https://platform.deepseek.com/api_keys',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-flash',
    supportsVision: false,
    requiresApiKey: true,
  },
  {
    id: 'kimi',
    setupUrl: 'https://platform.kimi.com/console/api-keys',
    label: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'kimi-k3',
    supportsVision: true,
    requiresApiKey: true,
  },
  {
    id: 'glm',
    setupUrl: 'https://open.bigmodel.cn/usercenter/proj-mgmt/apikeys',
    label: 'GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4.7',
    supportsVision: false,
    requiresApiKey: true,
  },
  {
    id: 'openrouter',
    setupUrl: 'https://openrouter.ai/settings/keys',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4.1-mini',
    supportsVision: true,
    requiresApiKey: true,
  },
  {
    id: 'siliconflow',
    setupUrl: 'https://cloud.siliconflow.cn/account/ak',
    label: 'SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    supportsVision: false,
    requiresApiKey: true,
  },
  {
    id: 'ollama',
    setupUrl: 'https://ollama.com/download',
    label: 'Ollama (Local)',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:14b',
    supportsVision: false,
    requiresApiKey: false,
  },
  {
    id: 'custom',
    label: 'Custom (OpenAI Compatible)',
    baseUrl: '',
    defaultModel: '',
    supportsVision: true,
    requiresApiKey: true,
  },
]

export function defaultAiProviderConfig(): AiProviderConfig {
  const preset = AI_PROVIDER_PRESETS[0]
  return {
    id: preset.id,
    name: preset.label,
    protocol: 'openai-compatible',
    baseUrl: preset.baseUrl,
    apiKey: '',
    model: preset.defaultModel,
    supportsVision: preset.supportsVision,
    permission: 'relaxed',
  }
}

export function isProviderConfigured(config: AiProviderConfig): boolean {
  if (!config.baseUrl.trim() || !config.model.trim()) return false
  if (!isAllowedBaseUrl(config.baseUrl)) return false
  const preset = AI_PROVIDER_PRESETS.find(item => item.id === config.id)
  if (preset && !preset.requiresApiKey) return true
  if (isLocalUrl(config.baseUrl)) return true
  return config.apiKey.trim().length > 0
}

export function isLocalUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim())
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1' ||
      parsed.hostname === '[::1]'
    )
  } catch {
    return false
  }
}

export function isAllowedBaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim())
    if (parsed.protocol === 'https:') return true
    if (parsed.protocol === 'http:') return isLocalUrl(url)
    return false
  } catch {
    return false
  }
}

export function loadAiProviderConfig(): AiProviderConfig {
  const fallback = defaultAiProviderConfig()
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>
    const maxTokens = typeof parsed.maxTokens === 'number' && Number.isFinite(parsed.maxTokens) && parsed.maxTokens > 0
      ? Math.round(parsed.maxTokens)
      : undefined
    return {
      id: typeof parsed.id === 'string' && parsed.id ? parsed.id : fallback.id,
      name: typeof parsed.name === 'string' ? parsed.name : fallback.name,
      protocol: 'openai-compatible',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : fallback.baseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : fallback.model,
      supportsVision: typeof parsed.supportsVision === 'boolean' ? parsed.supportsVision : fallback.supportsVision,
      permission: parsed.permission === 'strict' || parsed.permission === 'free' ? parsed.permission : 'relaxed',
      maxTokens,
    }
  } catch {
    return fallback
  }
}

export function saveAiProviderConfig(config: AiProviderConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
  } catch {
    // ignore storage quota errors
  }
}

export function loadAiMessages(docScope?: string): AiMessage[] {
  try {
    const raw = localStorage.getItem(historyStorageKey(docScope))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is AiMessage =>
        !!item && typeof item === 'object' && (item.role === 'user' || item.role === 'assistant') && typeof item.id === 'string',
      )
      .map(item => ({
        ...item,
        streaming: false,
        // Strip persisted base64 image blobs if any slipped through to keep localStorage lightweight
        attachments: undefined,
      }))
      .slice(-MAX_STORED_MESSAGES)
  } catch {
    return []
  }
}

export function saveAiMessages(messages: AiMessage[], docScope?: string): void {
  try {
    const compact = messages.slice(-MAX_STORED_MESSAGES).map(item => ({
      ...item,
      streaming: false,
      statusText: undefined,
      attachments: undefined,
      toolCalls: item.toolCalls?.map(({ result: _result, ...rest }) => rest),
    }))
    localStorage.setItem(historyStorageKey(docScope), JSON.stringify(compact))
  } catch {
    // ignore storage quota errors
  }
}

export function clearAiMessages(docScope?: string): void {
  try {
    localStorage.removeItem(historyStorageKey(docScope))
  } catch {
    // ignore
  }
}
