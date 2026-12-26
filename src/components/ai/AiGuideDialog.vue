<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlButton, VlSelect } from '@mizauka/valance-ui-vue'
import type { AiProviderConfig } from '@/ai/types'
import AiSettingsDialog from './AiSettingsDialog.vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { AI_PROVIDER_PRESETS } from '@/ai/storage'
import { t } from '@/core/i18n'
import { providerOptions } from './providerOptions'

const props = defineProps<{ open: boolean; config: AiProviderConfig; developer: boolean }>()
const emit = defineEmits<{ close: []; save: [config: AiProviderConfig] }>()
const step = ref(0)
const selected = ref('')
const preset = computed(() => AI_PROVIDER_PRESETS.find(item => item.id === selected.value) ?? AI_PROVIDER_PRESETS[0])
const titles = ['获取 API Key', '连接并测试模型', '怎样描述绘图要求', '从空白地图开始']
const last = computed(() => step.value === titles.length - 1)
const skippedSetup = ref(false)
watch(() => props.open, open => {
  if (open) {
    step.value = 0
    skippedSetup.value = false
    selected.value = AI_PROVIDER_PRESETS.some(item => item.id === props.config.id) ? props.config.id : 'custom'
  }
}, { immediate: true })

function saved(config: AiProviderConfig) {
  emit('save', config)
  step.value = 2
}

function previous() {
  step.value = step.value === 2 && skippedSetup.value ? 0 : step.value - 1
  if (!step.value) skippedSetup.value = false
}
</script>

<template>
  <AiSettingsDialog :open="open && step === 1" :config="config" :developer="developer"
    :initial-preset="selected" @save="saved" @back="previous" @update:open="!$event && emit('close')" />
  <EditorDialog :open="open && step !== 1" :title="t('AI 助手使用指南')" width="500px"
    @update:open="!$event && emit('close')">
    <div class="ai-guide" data-testid="ai-guide">
      <div class="ai-guide-route" aria-hidden="true">
        <span v-for="(_, i) in titles" :key="i" :class="{ reached: i <= step, current: i === step }" />
      </div>
      <h3 aria-live="polite" aria-atomic="true">
        <small>{{ step + 1 }} / {{ titles.length }}</small>{{ !step && preset.id === 'ollama' ? t('准备本地模型') : t(titles[step]) }}
      </h3>
      <template v-if="step === 0">
        <VlSelect v-model="selected" :label="t('服务商预设')" :options="providerOptions()" data-testid="ai-guide-provider" />
        <p v-if="preset.id === 'ollama'">{{ t('安装并启动 Ollama，下载支持工具调用的模型。记下本地模型名，通常无需密钥。') }}</p>
        <p v-else-if="preset.id === 'custom'">{{ t('向服务商获取兼容 OpenAI 的接口地址、模型名称和 API Key。请先确认接口地址可信。') }}</p>
        <p v-else>{{ t('登录 {0} 的开发者平台，创建并复制 API Key。确认账户可调用所选模型。', preset.label) }}</p>
        <a v-if="preset.setupUrl" class="editor-link" :href="preset.setupUrl" target="_blank" rel="noopener noreferrer">
          {{ preset.id === 'ollama' ? t('下载 Ollama') : t('打开 {0} 密钥管理', preset.label) }} ↗
        </a>
        <p v-if="preset.requiresApiKey" class="ai-guide-note">{{ t('下一步把密钥粘贴到设置中，切勿发到对话里。密钥保存在本机浏览器中。') }}</p>
        <p class="ai-guide-note">{{ t('发送消息时，模型会收到相关地图数据和附图。使用云端服务可能产生 API 费用。') }}</p>
      </template>
      <template v-else-if="step === 2">
        <p>{{ t('新建线路时，先说走向，再按顺序列出站名，最后说明在哪里换乘。') }}</p>
        <blockquote>{{ t('画一条从西向东的蓝线，依次经过西湖、公园、中央站和东门，在中央站与红线换乘。') }}</blockquote>
        <p>{{ t('修改已有线路时，选中对象并点「引用选区」，说明要改什么、保留什么。') }}</p>
        <blockquote>{{ t('把选中的车站等距排列，保留两端车站的位置。') }}</blockquote>
      </template>
      <template v-else>
        <p>{{ t('建议附上清晰的线路图或手绘草图。选择能看图的模型，开启「模型支持图像理解」，再点「上传图片」或直接粘贴。') }}</p>
        <blockquote>{{ t('参考这张草图画两条线') }}</blockquote>
        <p>{{ t('没有参考图时，写明线路走向、沿途站名和换乘站。已有地图可附带视口截图。') }}</p>
      </template>
    </div>
    <template #footer>
      <VlButton v-if="!step" variant="ghost" class="ai-guide-skip" data-testid="ai-guide-examples"
        @click="skippedSetup = true; step = 2">{{ t('先看绘图示例') }}</VlButton>
      <VlButton v-if="step" variant="outline" @click="previous">{{ t('上一步') }}</VlButton>
      <VlButton v-if="last" variant="primary" @click="emit('close')">{{ t('完成') }}</VlButton>
      <VlButton v-else variant="primary" data-testid="ai-guide-next" @click="step++">
        {{ step ? t('下一步') : t('配置 AI 源') }}
      </VlButton>
    </template>
  </EditorDialog>
</template>

<style scoped>
.ai-guide { display: grid; gap: 12px; line-height: 1.65; align-content: start; min-height: min(274px, 55dvh); }
.ai-guide h3 { display: flex; align-items: baseline; gap: 12px; font-size: var(--ui-font-lg); }
.ai-guide h3, .ai-guide p, .ai-guide blockquote { margin: 0; }
.ai-guide small, .ai-guide-note { font-size: var(--ui-font-sm); color: var(--text-secondary); }
.ai-guide blockquote {
  background: var(--bg-chip);
  border-inline-start: 3px solid var(--accent-primary);
  padding: 10px 14px;
}
.ai-guide-route { display: flex; align-items: center; margin: 4px 3px; }
.ai-guide-route span { display: flex; align-items: center; color: var(--divider-strong); }
.ai-guide-route span:not(:first-child) { flex: 1; }
.ai-guide-route span:not(:first-child)::before { content: ''; flex: 1; height: 3px; background: currentColor; }
.ai-guide-route span::after { content: ''; border: 3px solid currentColor; border-radius: 50%; width: 7px; height: 7px; }
.ai-guide-route .reached { color: var(--accent-primary); }
.ai-guide-route .current::after { background: currentColor; box-shadow: 0 0 0 4px var(--bg-chip); }
.ai-guide-skip { margin-inline-end: auto; }
.ai-guide .editor-link { display: inline-flex; align-items: center; min-height: 44px; justify-self: start; }
</style>
