<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VlAlert, VlButton, VlDivider, VlInput, VlSelect, VlSwitch } from '@mizauka/valance-ui-vue'
import { providerOptions } from './providerOptions'
import AiErrorNotice from './AiErrorNotice.vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { t } from '@/core/i18n'
import { AI_PROVIDER_PRESETS, isAllowedBaseUrl, isProviderConfigured } from '@/ai/storage'
import { testProviderConnection } from '@/ai/providers/openaiCompatible'
import type { AiErrorInfo, AiProviderConfig } from '@/ai/types'

const props = defineProps<{
  initialPreset?: string
  developer: boolean
  open: boolean
  config: AiProviderConfig
}>()

const emit = defineEmits<{
  'update:open': [open: boolean]
  save: [config: AiProviderConfig]
  back: []
}>()

const draft = ref<AiProviderConfig>({ ...props.config })
const testing = ref(false)
const testResult = ref<{ ok: true } | { ok: false; error: AiErrorInfo } | null>(null)
let testAbort: AbortController | undefined

watch(
  () => props.open,
  (opened) => {
    if (opened) {
      draft.value = { ...props.config }
      if (props.initialPreset && props.initialPreset !== props.config.id) {
        selectPreset(props.initialPreset)
        draft.value.apiKey = ''
        if (props.initialPreset === 'custom') {
          draft.value.baseUrl = ''
          draft.value.model = ''
        }
      }
      testResult.value = null
    } else {
      testAbort?.abort()
    }
  },
)

watch(() => draft.value.baseUrl, (url, previous) => {
  if (url !== previous && url !== props.config.baseUrl && draft.value.apiKey === props.config.apiKey)
    draft.value.apiKey = ''
})

const permissionOptions = computed(() => [
  { value: 'strict', label: t('严格（每次操作前询问）') },
  { value: 'relaxed', label: t('宽松（仅编辑前询问）') },
  { value: 'free', label: t('自由（自动允许所有操作）') },
])

function selectPreset(presetId: string | number | undefined) {
  const id = String(presetId ?? 'custom')
  const preset = AI_PROVIDER_PRESETS.find((item) => item.id === id)
  if (!preset) return
  draft.value = {
    ...draft.value,
    id: preset.id,
    name: preset.label,
    baseUrl: preset.baseUrl || draft.value.baseUrl,
    model: preset.defaultModel || draft.value.model,
    supportsVision: preset.supportsVision,
  }
  testResult.value = null
}

const canSave = computed(() => isProviderConfigured(draft.value))
const invalidBaseUrl = computed(() => Boolean(draft.value.baseUrl.trim()) && !isAllowedBaseUrl(draft.value.baseUrl))

async function runTest() {
  if (!canSave.value || testing.value) return
  testAbort?.abort()
  const controller = new AbortController()
  testAbort = controller
  testing.value = true
  testResult.value = null
  try {
    const res = await testProviderConnection(draft.value, controller.signal)
    if (controller.signal.aborted || testAbort !== controller) return
    testResult.value = res.ok ? { ok: true } : { ok: false, error: res.error }
  } finally {
    if (testAbort === controller) testing.value = false
  }
}

onBeforeUnmount(() => {
  testAbort?.abort()
})

function submit() {
  if (!canSave.value) return
  emit('save', {
    ...draft.value,
    baseUrl: draft.value.baseUrl.trim(),
    apiKey: draft.value.apiKey.trim(),
    model: draft.value.model.trim(),
  })
  if (!props.initialPreset) emit('update:open', false)
}
</script>

<template>
  <EditorDialog
    :open="open"
    :title="initialPreset ? '2 / 4 · ' + t('连接并测试模型') : t('AI 源设置')"
    width="460px"
    @update:open="emit('update:open', $event)"
  >
    <div class="ai-settings-form">
      <VlAlert v-if="initialPreset" tone="info">
        <strong>{{ draft.name }}</strong>
        {{ draft.id === 'ollama'
          ? t('填入已下载的模型名，点「测试连接」。成功后点「保存设置」。')
          : t('粘贴 API Key，点「测试连接」。连接成功后点「保存设置」。') }}
        {{ t('请选择支持工具调用的模型。') }}
      </VlAlert>
      <VlAlert v-else tone="info">
        {{ t('API Key 与 AI 源配置仅保存在当前浏览器本地，不会写入 RAILX 文件，也不会上传至 Railability 服务器。') }}
      </VlAlert>

      <VlSelect
        v-if="!initialPreset"
        :model-value="draft.id"
        :label="t('服务商预设')"
        :options="providerOptions()"
        @update:model-value="selectPreset"
      />

      <VlInput
        v-model="draft.baseUrl"
        :label="t('接口地址（Base URL）')"
        placeholder="https://api.openai.com/v1"
        data-testid="ai-base-url"
      />

      <VlAlert v-if="invalidBaseUrl" tone="warning">
        {{ t('远端接口地址必须使用 HTTPS；仅本地地址（localhost / 127.0.0.1 / [::1]）允许使用 HTTP。') }}
      </VlAlert>

      <VlInput
        v-if="!initialPreset || draft.id !== 'ollama'"
        v-model="draft.apiKey"
        type="password"
        :label="t('API Key')"
        :placeholder="draft.id === 'ollama' ? t('本地服务通常可留空') : 'sk-...'"
        data-testid="ai-api-key"
      />

      <VlInput
        v-model="draft.model"
        :label="t('模型名称')"
        placeholder="gpt-4.1-mini"
        data-testid="ai-model"
      />

      <VlDivider v-if="!initialPreset" />

      <VlSelect
        v-if="!initialPreset"
        v-model="draft.permission"
        :label="t('AI 操作权限')"
        :options="permissionOptions"
        data-testid="ai-permission"
      />

      <VlAlert v-if="draft.permission === 'free'" tone="warning">
        {{ t('自由模式下 AI 将不经确认直接执行地图修改；打开外部来源的 RAILX 文件时请谨慎使用。') }}
      </VlAlert>

      <VlSwitch
        v-model="draft.supportsVision"
        :label="t('模型支持图像理解（Vision）')"
        :description="t('开启后可在对话中上传参考图或按需附带当前画布截图。')"
        data-testid="ai-supports-vision"
      />

      <VlAlert v-if="testResult?.ok" tone="success" role="alert" data-testid="ai-test-result">
        {{ t('连接成功') }}
      </VlAlert>
      <AiErrorNotice v-else-if="testResult" :error="testResult.error" :developer="developer" data-testid="ai-test-result" />
    </div>

    <template #footer>
      <VlButton
        variant="outline"
        :loading="testing"
        :disabled="!canSave || testing"
        data-testid="ai-test-btn"
        @click="runTest"
      >
        {{ testing ? t('测试中…') : t('测试连接') }}
      </VlButton>
      <VlButton v-if="initialPreset" variant="ghost" @click="emit('back')">{{ t('上一步') }}</VlButton>
      <VlButton v-else variant="ghost" @click="emit('update:open', false)">
        {{ t('取消') }}
      </VlButton>
      <VlButton
        variant="primary"
        :disabled="!canSave || testing"
        data-testid="ai-save-config-btn"
        @click="submit"
      >
        {{ t('保存设置') }}
      </VlButton>
    </template>
  </EditorDialog>
</template>
