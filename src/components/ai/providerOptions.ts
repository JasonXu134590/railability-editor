import { AI_PROVIDER_PRESETS } from '@/ai/storage'
import { t } from '@/core/i18n'

export function providerOptions() {
  return AI_PROVIDER_PRESETS.map(item => ({
    value: item.id,
    label: item.id === 'custom' ? t('自定义兼容源') : item.id === 'ollama' ? t('Ollama（本地）') : item.label,
  }))
}
