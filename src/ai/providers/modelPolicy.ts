import type { AiProviderConfig } from '../types'

// Normalize gateway namespaces and routing tags for matching only. Send the original ID unchanged.
export function modelPolicy(config: Pick<AiProviderConfig, 'model' | 'maxTokens'>, connectionTest = false) {
  const model = config.model.trim().toLowerCase().split('/').pop()!.split(':')[0]
  const kimi3 = /^kimi-k3(?:\.1-pro)?(?:-highspeed)?$/.test(model)
  const kimi = kimi3 || /^kimi-k2\.(?:5|6|7-code)(?:-highspeed)?$/.test(model)
  const glm = /^glm-[45]/.test(model)
  const ds = /^deepseek-(?:flash|v4-flash|v4-pro|reasoner)$/.test(model)
  const reasoningGPT = /^(?:o[134](?:-|$)|gpt-5(?:\.\d+-pro|-|$))/.test(model)
  const openai = reasoningGPT || /^gpt-[345](?:[.\-]|o(?:-|$)|$)/.test(model)
  const params: Record<string, unknown> = {}

  // Kimi fixes sampling by mode. In particular K2.6 uses 1.0 or 0.6.
  // https://platform.kimi.com/docs/api/models-overview
  if (!kimi && !reasoningGPT && !ds) params.temperature = 0.2
  if (config.maxTokens && config.maxTokens > 0)
    params[openai ? 'max_completion_tokens' : 'max_tokens'] = config.maxTokens
  if (kimi || openai) params.stream_options = { include_usage: true }

  // Use lower reasoning effort only for connection tests.
  if (connectionTest) {
    if (kimi3) params.reasoning_effort = 'low'
    else if (
      /^kimi-k2\.[56]$/.test(model) ||
      (ds && model !== 'deepseek-reasoner') ||
      /^glm-(?:4\.[567]|5(?:\.[12])?)(?:-flash|-turbo)?$/.test(model)
    ) params.thinking = { type: 'disabled' }
  }

  return { params, replayReasoning: kimi || ds || glm }
}
