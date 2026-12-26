<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { nextTick, ref, watch } from 'vue'
import { VlAccordion, VlAlert, VlButton, VlIconButton, VlInput, VlScrollArea, VlSegmentedControl, VlSelect, VlSlider, VlSwitch } from '@mizauka/valance-ui-vue'
import BrandMark from '@/components/BrandMark.vue'
import EditorDialog from '@/components/EditorDialog.vue'
import AboutLicenses from './AboutLicenses.vue'
import CanvasPreferencesPanel from '@/components/CanvasPreferencesPanel.vue'
import ThemeDialog from '@/components/dialogs/ThemeDialog.vue'
import type { EditorStore } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { options } from '@/core/labels'
import { autosaveInterval } from '@/core/storage'
import release from '../../../BUILD_INFO.json'

const { store, initialTab = 'settings' } = defineProps<{ store: EditorStore; initialTab?: 'settings' | 'log' | 'license' }>()
const open = defineModel<boolean>({ required: true })
const { locale, preference, statusNotice, setLanguagePreference } = useEditorI18n()
const tab = ref<string>(initialTab)
const themeOpen = ref(false)
const themeEntry = ref<InstanceType<typeof VlButton>>()
const scrollArea = ref<InstanceType<typeof VlScrollArea>>()
const tabScroll = new Map<string, number>()
const log = ref<Record<string, unknown>[]>()
const logLoading = ref(false)
const logError = ref('')

function openRepository() {
  window.open('https://github.com/JasonXu134590/railability-editor', '_blank', 'noopener,noreferrer')
}

watch(tab, async (value, previous) => {
  const viewport = scrollArea.value?.getViewport()
  if (!viewport) return
  tabScroll.set(previous, viewport.scrollTop)
  await nextTick()
  if (tab.value === value) viewport.scrollTop = tabScroll.get(value) ?? 0
})
async function loadChangelog() {
  if (logLoading.value) return
  logLoading.value = true
  logError.value = ''
  try {
    const response = await fetch(new URL('changelog.json', document.baseURI))
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    log.value = Array.isArray(data) ? data : data.entries ?? data.releases ?? []
  } catch {
    logError.value = t('更新日志加载失败')
  } finally {
    logLoading.value = false
  }
}
watch(open, value => {
  if (!value) { themeOpen.value = false; tabScroll.clear(); return }
  tab.value = initialTab
  if (!log.value) void loadChangelog()
}, { immediate: true })
async function returnFromTheme() {
  themeOpen.value = false
  await nextTick()
  ;(themeEntry.value?.$el as HTMLButtonElement | undefined)?.focus({ preventScroll: true })
}

const localized = (value: unknown): string => {
  if (typeof value === 'string') return t(value)
  if (value && typeof value === 'object') {
    const entry = value as Record<string, unknown>
    return String(entry[locale.value] ?? entry.zh ?? entry['zh-CN'] ?? '')
  }
  return ''
}
function entries(entry: Record<string, unknown>): string[] {
  const translated = { 'zh-TW': entry.items_zh_tw, en: entry.items_en, ja: entry.items_ja }
  const value = (locale.value === 'zh-CN' ? undefined : translated[locale.value]) ?? entry.changes ?? entry.items ?? entry.notes
  if (Array.isArray(value)) return value.map(localized)
  if (value && typeof value === 'object') {
    const groups = value as Record<string, unknown>
    const items = groups[locale.value] ?? groups.zh ?? groups['zh-CN']
    if (Array.isArray(items)) return items.map(localized)
  }
  return []
}
</script>

<template>
  <EditorDialog v-if="!themeOpen" :open="open" :title="t('关于')" :scrollable="false" width="540px" @close="open = false">
    <div class="about-layout">
      <div class="about-top">
        <div class="about-brand">
          <BrandMark :size="44" />
          <div class="about-brand-info">
            <h2>Railability</h2>
            <span class="about-brand-meta">v{{ release.version }} · {{ release.date }}<small v-if="store.developer.value"> Build{{ release.build }}</small></span>
          </div>
          <VlIconButton class="about-repository" size="lg" tone="neutral" surface="chip" morph-on-hover
            :title="t('在 GitHub 查看源码')" :aria-label="t('在 GitHub 查看源码')" @click="openRepository">
            <span class="about-repository-mark" aria-hidden="true"></span>
          </VlIconButton>
        </div>
        <VlSegmentedControl v-segment-accessibility v-model="tab" full-width size="sm" surface="activity" :aria-label="t('关于')"
          :options="[{ value: 'settings', label: t('偏好设置') }, { value: 'log', label: t('更新日志') }, { value: 'license', label: t('版权') }]" />
      </div>
      <VlScrollArea ref="scrollArea" class="editor-dialog-scroll about-scroll">
        <div class="editor-dialog-content" tabindex="0">
          <div v-show="tab === 'settings'" class="field-stack">
            <VlSelect :model-value="preference" :label="t('语言')" :options="options([['auto', '跟随系统'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['en', 'English'], ['ja', '日本語']])"
              @update:model-value="setLanguagePreference($event)" />
            <VlAlert v-if="statusNotice" tone="info">{{ statusNotice }}</VlAlert>
            <VlButton ref="themeEntry" icon="palette" icon-right="chevron-right" variant="secondary" aria-haspopup="dialog"
              @click="themeOpen = true">{{ t('颜色主题') }}</VlButton>
            <VlSwitch :model-value="store.autosave.value.enabled" :label="t('自动保存')"
              @update:model-value="store.autosave.value = { ...store.autosave.value, enabled: $event }" />
            <div v-if="store.autosave.value.enabled" class="inspector-field-row with-slider">
              <VlInput :model-value="store.autosave.value.intervalSeconds" :label="t('自动保存间隔（秒）')" type="number" min="1" max="86400"
                @change="event => { const input = event.target as HTMLInputElement; const next = autosaveInterval(input.value); store.autosave.value = { ...store.autosave.value, intervalSeconds: next }; input.value = String(next) }" />
              <VlSlider class="compact-slider" :min="10" :max="600" :step="10" :show-value="false"
                :model-value="Math.min(600, Math.max(10, store.autosave.value.intervalSeconds))" :label="t('自动保存间隔（秒）')"
                @update:model-value="store.autosave.value = { ...store.autosave.value, intervalSeconds: autosaveInterval($event) }" />
            </div>
            <VlSwitch v-model="store.developer.value" :label="t('开发者模式')" />
            <CanvasPreferencesPanel :store="store" />
          </div>
          <div v-show="tab === 'log'" class="field-stack">
            <p v-if="logLoading" class="inline-hint" role="status">{{ t('正在加载更新日志…') }}</p>
            <div v-else-if="logError" class="field-stack">
              <VlAlert tone="danger" role="alert">{{ logError }}</VlAlert>
              <div class="button-row"><VlButton size="sm" @click="loadChangelog">{{ t('重试') }}</VlButton></div>
            </div>
            <VlAccordion v-for="(entry, index) in log" :key="index" class="panel-section" bordered :default-open="index === 0"
              :title="String(entry.version ?? release.version).replace(/__BUILD_VERSION__|latest/gi, release.version) + ' · ' + (entry.date === '__BUILD_DATE__' ? release.date : entry.date)">
              <template v-if="store.developer.value && (entry.build || index === 0)" #header-right>
                <small>Build{{ !entry.build || entry.build === '__BUILD_NUMBER__' ? release.build : entry.build }}</small>
              </template>
              <div class="panel-section-body"><ul class="changelog-list"><li v-for="(line, i) in entries(entry)" :key="i">{{ line }}</li></ul></div>
            </VlAccordion>
          </div>
          <AboutLicenses v-show="tab === 'license'" />
        </div>
      </VlScrollArea>
    </div>
  </EditorDialog>
  <ThemeDialog v-else-if="open" @close="returnFromTheme" />
</template>

<style scoped>
.about-layout { display: flex; flex-direction: column; min-block-size: 0; block-size: clamp(32rem, 76dvh, 40rem); }
.about-top {
  flex: none; display: grid; gap: 12px;
  padding: clamp(10px, 4vw, 16px); border-bottom: 1px solid var(--divider-hairline);
}
.about-brand {
  display: grid; grid-template-columns: max-content minmax(0, 1fr) auto;
  column-gap: 12px; align-items: center; line-height: 1.35;
}
.about-brand-info { min-width: 0; }
.about-brand-info h2 { margin: 0 0 2px; color: var(--text-primary); font-size: 21px; }
.about-brand-meta { display: block; color: var(--text-secondary); font-size: var(--ui-font-sm); overflow-wrap: anywhere; }
.about-repository.vl-icon-btn {
  justify-self: end;
}
.about-repository :deep(.vl-icon-btn-visual) {
  border: 1px solid var(--divider-hairline);
}
.about-repository:is(:hover, :focus-visible, :active) :deep(.vl-icon-btn-visual) {
  border-color: var(--divider-strong);
}
.about-repository-mark {
  display: inline-block; flex: none; inline-size: 18px; block-size: 18px;
  background-color: currentColor;
  -webkit-mask: url('../../assets/github-invertocat-black.svg') center / contain no-repeat;
  mask: url('../../assets/github-invertocat-black.svg') center / contain no-repeat;
}
@media (pointer: coarse) {
  .about-repository.vl-icon-btn { --icon-btn-size: 44px; }
}
@container editor-dialog (max-width: 380px) {
  .about-top { gap: 10px; }
  .about-brand { column-gap: 10px; }
}
@container editor-dialog (max-height: 240px) {
  .about-layout { block-size: auto; }
}
</style>
