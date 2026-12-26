<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import { VlAccordion, VlAlert, VlButton, VlInput, VlPagination } from '@mizauka/valance-ui-vue'
import { t } from '@/core/i18n'
import { downloadBlob } from '@/core/storage'

type TextRange = [number, number]

interface Component {
  name: string
  version?: string
  license?: string
  range?: TextRange
}
interface Inventory {
  archive: string
  length: number
  components: Component[]
}

const licenseUrl = (file: string) => new URL('licenses/' + file, document.baseURI).href
const fontLicenseUrl = new URL(__RAILABILITY_PDF_FONT_DIR__ + 'LICENSE.txt', document.baseURI).href
const inventory = shallowRef<Inventory>()
const search = ref('')
const page = ref(1)
const expandedLicense = ref<number>()
const loading = ref(false)
const failed = ref(false)
const downloading = ref(false)
const downloadFailed = ref(false)
const contents = reactive<Record<number, { text?: string; url?: string; loading: boolean; failed?: boolean }>>({})
const requests = new AbortController()
let archiveRequest: Promise<string> | undefined
const pageSize = 8
const matches = computed(() => {
  const query = search.value.trim().toLowerCase()
  return (inventory.value?.components ?? [])
    .filter(item => [item.name, item.version, item.license].join(' ').toLowerCase().includes(query))
})
const shown = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(search, () => { page.value = 1; expandedLicense.value = undefined })
watch(page, () => { expandedLicense.value = undefined })

async function loadIndex() {
  loading.value = true
  failed.value = false
  try {
    const response = await fetch(licenseUrl('index.json'), { signal: requests.signal })
    if (!response.ok) throw new Error(response.statusText)
    inventory.value = await response.json()
  } catch { failed.value = true }
  finally { loading.value = false }
}

async function fetchArchive({ archive, length }: Inventory) {
  const response = await fetch(licenseUrl(archive), { signal: requests.signal })
  if (!response.ok) throw new Error(response.statusText)
  const bytes = new Uint8Array(await response.arrayBuffer())
  // A static host may already decode the archive through Content-Encoding.
  const text = bytes[0] === 31 && bytes[1] === 139
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
    : new TextDecoder().decode(bytes)
  if (text.length !== length) throw new Error('Incomplete license text')
  return text
}

function loadArchive(index: Inventory) {
  return archiveRequest ??= fetchArchive(index).catch(error => {
    archiveRequest = undefined
    throw error
  })
}

async function loadText([start, end]: TextRange) {
  if (!inventory.value || contents[start]?.text || contents[start]?.loading) return
  contents[start] = { loading: true }
  try {
    const archive = await loadArchive(inventory.value)
    if (requests.signal.aborted) return
    const text = archive.slice(start, end).trimEnd() + '\n'
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    contents[start] = { text, url, loading: false }
  } catch { contents[start] = { failed: true, loading: false } }
}

async function downloadArchive() {
  if (!inventory.value || downloading.value) return
  downloading.value = true
  downloadFailed.value = false
  try {
    const text = await loadArchive(inventory.value)
    if (!requests.signal.aborted) downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'THIRD-PARTY-LICENSES.txt')
  } catch { downloadFailed.value = true }
  finally { downloading.value = false }
}

function expand(open: boolean, range: TextRange) {
  expandedLicense.value = open ? range[0] : undefined
  if (open) void loadText(range)
}
onMounted(loadIndex)
onUnmounted(() => {
  requests.abort()
  for (const { url } of Object.values(contents)) if (url) URL.revokeObjectURL(url)
})
</script>

<template>
  <div class="field-stack license-page">
    <section class="license-section" aria-labelledby="about-rights-title">
      <h3 id="about-rights-title">{{ t('版权声明') }}</h3>
      <p>© Railability Contributors</p>
      <p>{{ t('编辑器许可') }} <a class="editor-link" href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
        target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a></p>
      <p>{{ t('第三方内容与用户作品的权利归各自权利人。') }}</p>
    </section>
    <section class="license-section" aria-labelledby="about-credits-title">
      <h3 id="about-credits-title">{{ t('致谢与配套项目') }}</h3>
      <p>{{ t('感谢 AARC 项目及其贡献者。旧版编辑器参考了 AARC 公开的设计思路。') }}</p>
      <a class="editor-link" href="https://gitee.com/au114514/aarc" target="_blank" rel="noopener noreferrer">AARC</a>
      <p>{{ t('x2railx 是独立的开源转换工具，可将其他格式的线路图转换为 RAILX。') }}</p>
      <a class="editor-link" href="https://railab.cc/x2/" target="_blank" rel="noopener noreferrer">{{ t('x2railx 的许可证与第三方署名') }}</a>
      <p>{{ t('矢量 PDF 的字形使用 Noto Sans CJK，采用 SIL Open Font License 1.1。') }}</p>
      <a class="editor-link" :href="fontLicenseUrl" target="_blank" rel="noopener">{{ t('字体许可') }}</a>
    </section>
    <section class="license-section license-dependencies" aria-labelledby="about-dependencies-title">
      <h3 id="about-dependencies-title">{{ t('第三方依赖许可证') }}</h3>
      <a v-if="inventory" class="editor-link" :href="licenseUrl(inventory.archive)" download
        :aria-busy="downloading" @click.prevent="downloadArchive">{{ t('下载完整许可清单') }}</a>
      <VlAlert v-if="downloadFailed" tone="danger" role="alert">{{ t('无法加载许可原文') }}</VlAlert>
      <p v-if="loading" role="status">{{ t('正在加载…') }}</p>
      <div v-else-if="failed" class="field-stack">
        <VlAlert tone="danger" role="alert">{{ t('无法加载许可清单') }}</VlAlert>
        <div class="button-row">
          <VlButton size="sm" variant="secondary" @click="loadIndex">{{ t('重试') }}</VlButton>
        </div>
      </div>
      <template v-else>
        <VlInput v-model="search" clearable prefix-icon="search" :label="t('搜索组件或许可证')" />
        <small role="status">{{ t('{0} 个组件', matches.length) }}</small>
        <div v-for="item in shown" :key="item.name + item.version">
          <VlAccordion v-if="item.range" class="panel-section" bordered :title="[item.name, item.version].filter(Boolean).join(' ')"
            :count="item.license || t('工具链许可声明')" :model-value="expandedLicense === item.range[0]" @update:model-value="expand($event, item.range)">
            <div class="panel-section-body">
              <pre v-if="contents[item.range[0]]?.text" tabindex="0" lang="en" translate="no">{{ contents[item.range[0]].text }}</pre>
              <div v-else-if="contents[item.range[0]]?.failed" class="field-stack">
                <VlAlert tone="danger" role="alert">{{ t('无法加载许可原文') }}</VlAlert>
                <div class="button-row">
                  <VlButton size="sm" variant="secondary" @click="loadText(item.range)">{{ t('重试') }}</VlButton>
                </div>
              </div>
              <p v-else role="status">{{ t('正在加载…') }}</p>
              <a v-if="contents[item.range[0]]?.url" class="editor-link" :href="contents[item.range[0]].url"
                target="_blank" rel="noopener">{{ t('打开许可原文') }}</a>
            </div>
          </VlAccordion>
          <div v-else class="license-component license-component-static">
            <strong lang="en" translate="no">{{ item.name }} {{ item.version }}</strong>
            <small>{{ item.license || t('许可信息待提供') }}</small>
          </div>
        </div>
        <VlPagination v-if="matches.length > pageSize" v-model:page="page" :total-pages="Math.ceil(matches.length / pageSize)" :max-visible="3" />
      </template>
    </section>
  </div>
</template>

<style scoped>
.license-section { display: grid; gap: 8px; min-width: 0; }
.license-section + .license-section { border-top: 1px solid var(--divider-hairline); padding-top: 12px; }
.license-section h3, .license-section p { margin: 0; }
.license-section h3 { font-size: 1em; }
.license-section .editor-link { justify-self: start; }
.license-component { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; overflow-wrap: anywhere; }
.license-component small { color: var(--text-secondary); }
.license-component-static { padding: 8px 10px; background: var(--bg-base); border: 1px solid var(--divider-hairline); }
.license-section pre {
  margin: 0; padding: 10px; max-block-size: 14rem; overflow: auto;
  white-space: pre-wrap; overflow-wrap: anywhere;
  background: var(--bg-base); border: 1px solid var(--divider-hairline);
  font-family: var(--font-mono); font-size: var(--ui-font-xs); line-height: 1.5;
}
</style>
