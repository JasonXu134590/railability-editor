<script setup lang="ts">
import { ref } from 'vue'
import { VlAlert, VlButton, VlIconButton, VlSwitch, VlTag, VlTextarea } from '@mizauka/valance-ui-vue'
import type { AiImageAttachment } from '@/ai/types'
import { t } from '@/core/i18n'

const props = defineProps<{
  draft: string
  configured: boolean
  modelName: string
  running: boolean
  canSend: boolean
  selectionCount: number
  supportsVision: boolean
  includeViewport: boolean
  pendingImages: AiImageAttachment[]
  uploadError: string
}>()

const emit = defineEmits<{
  'update:draft': [value: string]
  'update:includeViewport': [value: boolean]
  citeSelection: []
  pickImages: [files: FileList]
  paste: [event: ClipboardEvent]
  removeImage: [id: string]
  send: []
  stop: []
}>()

const imageInput = ref<HTMLInputElement>()

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files?.length) emit('pickImages', input.files)
  input.value = ''
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    emit('send')
  }
}
</script>

<template>
  <div class="ai-composer">
    <div class="ai-context-bar">
      <div v-if="configured || selectionCount" class="ai-context-left">
        <VlTag v-if="configured" shape="rect" size="sm" class="ai-model-badge" :title="modelName">
          {{ modelName }}
        </VlTag>
        <VlButton
          v-if="selectionCount > 0"
          size="xs"
          variant="outline"
          :disabled="running"
          @click="emit('citeSelection')"
        >
          {{ t('引用选区') }}
        </VlButton>
      </div>
      <slot name="preferences" />
      <VlSwitch
        v-if="supportsVision"
        :model-value="includeViewport"
        :label="t('附带视口截图')"
        data-testid="ai-include-viewport"
        @update:model-value="emit('update:includeViewport', $event)"
      />
    </div>

    <div v-if="pendingImages.length > 0" class="ai-pending-images" data-testid="ai-pending-images">
      <div v-for="img in pendingImages" :key="img.id" class="ai-pending-thumb-wrap">
        <img :src="img.dataUrl" :alt="img.name" class="ai-pending-thumb" />
        <VlIconButton
          icon="close"
          size="xs"
          class="ai-pending-remove"
          :title="t('移除图片')"
          :aria-label="t('移除图片')"
          @click="emit('removeImage', img.id)"
        />
      </div>
    </div>

    <VlAlert v-if="uploadError" tone="warning">{{ uploadError }}</VlAlert>

    <VlTextarea
      :model-value="draft"
      class="ai-textarea"
      :rows="2"
      resize="none"
      :placeholder="configured ? t('输入画图指令，Enter 发送，Shift+Enter 换行…') : t('请先配置 AI 源…')"
      :disabled="running"
      data-testid="ai-prompt-input"
      @update:model-value="emit('update:draft', $event)"
      @keydown="onKeydown"
      @paste="emit('paste', $event)"
    />

    <div class="ai-composer-actions">
      <div class="ai-composer-left">
        <input
          ref="imageInput"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          data-testid="ai-image-upload"
          @change="onFileChange"
        />
        <VlButton
          v-if="supportsVision"
          size="sm"
          variant="outline"
          icon="upload"
          :disabled="running || pendingImages.length >= 4"
          data-testid="ai-upload-btn"
          @click="imageInput?.click()"
        >
          {{ t('上传图片') }}
        </VlButton>
      </div>
      <div class="ai-composer-right">
        <VlButton
          v-if="running"
          size="sm"
          variant="danger"
          icon="close"
          data-testid="ai-stop-btn"
          @click="emit('stop')"
        >
          {{ t('停止') }}
        </VlButton>
        <VlButton
          v-else
          size="sm"
          variant="primary"
          icon="send"
          :disabled="!canSend"
          data-testid="ai-send-btn"
          @click="emit('send')"
        >
          {{ t('发送') }}
        </VlButton>
      </div>
    </div>
  </div>
</template>
