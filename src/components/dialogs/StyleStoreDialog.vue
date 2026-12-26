<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { VlAlert, VlButton, VlProgress } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { externalStyleStore, storePackageFile } from '@/core/styleStore'
import { t, useEditorI18n } from '@/core/i18n'

const { url, theme } = defineProps<{
  url: URL
  theme: 'light' | 'dark'
}>()
const emit = defineEmits<{ close: []; install: [file: File] }>()

const { locale } = useEditorI18n()
const frame = ref<HTMLIFrameElement>()
const loaded = ref(false)
const unavailable = ref(false)
let deadline: ReturnType<typeof setTimeout>

function frameLoaded() {
  loaded.value = true
  frame.value?.contentWindow?.postMessage(
    { type: 'railx-store:init:v1', theme, locale: locale.value },
    url.origin,
  )
}

function openWebsite() {
  const website = new URL(externalStyleStore)
  website.searchParams.set('lang', locale.value)
  website.searchParams.set('theme', theme)
  window.open(website.href, '_blank', 'noopener,noreferrer')
}

function receive(event: MessageEvent) {
  const target = frame.value?.contentWindow
  if (!target || event.origin !== url.origin || event.source !== target) return
  if (event.data?.type === 'railx-store:ready:v1') {
    unavailable.value = false
    clearTimeout(deadline)
    return
  }
  const file = storePackageFile(event.data)
  if (!file) return
  emit('install', file)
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
  <EditorDialog :open="true" :title="t('样式商店')" :description="t('浏览并一键安装线路样式、车站样式与图标包')" width="920px"
    @close="emit('close')">
    <VlProgress v-if="!loaded && !unavailable" indeterminate :aria-label="t('正在加载…')" />
    <VlAlert v-if="unavailable" tone="warning">{{ t('未能连接样式商店。可以重试，或直接打开样式商店网站下载样式包。') }}</VlAlert>
    <iframe ref="frame" class="style-store-frame" :src="url.href" tabindex="0"
      sandbox="allow-scripts allow-same-origin allow-downloads" referrerpolicy="no-referrer"
      :title="t('样式商店')" @load="frameLoaded"></iframe>
    <template #footer>
      <VlButton variant="secondary" @click="openWebsite">{{ t('打开样式商店网站') }}</VlButton>
    </template>
  </EditorDialog>
</template>
