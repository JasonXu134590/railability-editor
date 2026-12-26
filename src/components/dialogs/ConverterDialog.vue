<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { VlAlert, VlButton, VlProgress } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { convertedFile, externalConverter } from '@/core/converter'
import { t } from '@/core/i18n'

const { openFile, url, input } = defineProps<{
  openFile: (file: File) => Promise<boolean>
  url: URL
  input?: File
}>()
const emit = defineEmits<{ close: [] }>()
const frame = ref<HTMLIFrameElement>()
const pending = ref(false)
const loaded = ref(false)
const error = ref('')
const unavailable = ref(false)
let sent = false
let deadline: ReturnType<typeof setTimeout>

function frameLoaded() {
  loaded.value = true
  frame.value?.contentWindow?.postMessage({ type: 'x2railx:init:v1' }, url.origin)
}

function openWebsite() {
  const website = new URL(externalConverter)
  website.searchParams.set('editorOrigin', location.origin)
  window.open(website.href, '_blank', 'noopener,noreferrer')
}

async function receive(event: MessageEvent) {
  const target = frame.value?.contentWindow
  if (!target || event.origin !== url.origin || event.source !== target) return
  if (event.data?.type === 'x2railx:ready:v1') {
    unavailable.value = false
    clearTimeout(deadline)
    if (input && !sent) {
      sent = true
      target.postMessage({ type: 'x2railx:convert:v1', file: input }, url.origin)
    }
    return
  }
  const file = convertedFile(event.data)
  if (!file || pending.value) return
  pending.value = true
  error.value = ''
  try {
    if (await openFile(file)) emit('close')
  } catch (reason) {
    error.value = t('打开失败：{0}', reason instanceof Error ? reason.message : String(reason))
  } finally { pending.value = false }
}
onMounted(() => {
  window.addEventListener('message', receive)
  deadline = setTimeout(() => { unavailable.value = true }, 5000)
})
onBeforeUnmount(() => {
  window.removeEventListener('message', receive)
  clearTimeout(deadline)
})
</script>

<template>
  <EditorDialog :open="true" :title="t('导入其他编辑器项目')" :description="t('本服务由 x2railx 提供支持')" width="640px"
    :close-on-backdrop="!pending" @close="!pending && emit('close')">
    <VlProgress v-if="!loaded && !unavailable" indeterminate :aria-label="t('正在加载…')" />
    <VlAlert v-if="unavailable" tone="warning">{{ t('未能连接编辑器与转换器。可以在转换器内选择文件，或打开 x2railx 网站。') }}</VlAlert>
    <iframe ref="frame" class="converter-frame" :src="url.href" :inert="pending" tabindex="0"
      sandbox="allow-scripts allow-same-origin allow-downloads" referrerpolicy="no-referrer"
      :title="t('导入其他编辑器项目')" @load="frameLoaded"></iframe>
    <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    <template #footer>
      <VlButton variant="secondary" :disabled="pending" @click="openWebsite">{{ t('打开 x2railx 网站') }}</VlButton>
    </template>
  </EditorDialog>
</template>
