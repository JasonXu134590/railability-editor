<script setup lang="ts">
import { computed } from 'vue'
import { VlAccordion, VlAlert, VlButton } from '@mizauka/valance-ui-vue'
import type { AiErrorInfo } from '@/ai/types'
import { t } from '@/core/i18n'

const props = defineProps<{ error: AiErrorInfo; developer: boolean; canRetry?: boolean; canConfigure?: boolean }>()
defineEmits<{ retry: []; configure: [] }>()

const explanation = computed(() => {
  const err = props.error
  switch (err.code) {
    case 'UNDO_FAILED': return t('撤销未全部完成，请检查历史记录')
    case 'ABORTED': return t('已停止')
    case 'CONFIG_MISSING': return t('请先配置 AI 源…')
    case 'CORS_OR_NETWORK': return t('无法连接到 AI 服务。请检查网络或 AI 服务配置。')
    case 'AUTH': return t('无法登录 AI 服务。请检查密钥和模型权限。')
    case 'TIMEOUT': return t('AI 服务响应超时，请重试。')
    case 'RATE_LIMIT': return t('请求过于频繁，请稍后重试。')
    case 'HTTP_ERROR':
      return err.status === 404 ? t('未找到 AI 服务或模型，请检查配置。') : t('AI 服务暂时无法处理请求，请稍后重试。')
    case 'INVALID_RESPONSE':
      if (err.message === t('撤销未全部完成，请检查历史记录')) return err.message
      return err.finishReason === 'length' ? t('回复过长，建议分步提出要求。') : t('未收到有效回复，请重试。')
  }
})
</script>

<template>
  <VlAlert :tone="error.code === 'ABORTED' ? 'info' : 'danger'" role="alert">
    <div class="ai-message-stack">
      <span>{{ explanation }}</span>
      <div v-if="canRetry || canConfigure" class="ai-report-actions">
        <VlButton v-if="canRetry" size="xs" variant="outline" @click="$emit('retry')">{{ t('重试') }}</VlButton>
        <VlButton v-if="canConfigure" size="xs" variant="outline" @click="$emit('configure')">{{ t('检查配置') }}</VlButton>
      </div>
      <VlAccordion v-if="developer" :title="t('技术详情')" bordered>
        <div v-if="error.code === 'CORS_OR_NETWORK'">{{ t('请检查服务地址及浏览器跨域设置（CORS）。') }}</div>
        <pre class="ai-tool-args">{{ error.code }} {{ error.status }}
{{ error.message }}</pre>
      </VlAccordion>
    </div>
  </VlAlert>
</template>
