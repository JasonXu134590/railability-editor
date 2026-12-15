<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VlAlert, VlAccordion, VlBadge, VlButton, VlDivider, VlDropdown, VlIconButton, VlInput, VlProgress, VlSelect, VlSwitch, VlTitleBar, type DropdownItem } from '@valance-ui/vue'
import BrandMark from '@/components/BrandMark.vue'
import EditorDialog from '@/components/EditorDialog.vue'
import type { EditorStore } from '@/core/editorStore'
import { imageExportBounds, validPngScale, type ImageExportPreferences } from '@/core/imageExport'
import { t } from '@/core/i18n'
import { canLinkOpen, canLinkSave } from '@/core/localDocument'
import { useModalFocus } from '@/core/modalFocus'
import { downloadBlob, sanitizeFilename, type WorkspaceMode } from '@/core/storage'

const { store, mobile, exportPreferences, searchOpen } = defineProps<{ store: EditorStore; mobile: boolean; exportPreferences: ImageExportPreferences; searchOpen: boolean }>()
const emit = defineEmits<{ action: [action: string]; about: [] }>()
const { name, dirty, mode, editing, info, busy, saving } = store
const { scale, manual, basemap, legend, recommendation } = exportPreferences
const modes: [WorkspaceMode, string][] = [['edit', '编辑模式'], ['browse', '浏览模式']]
const draft = ref(name.value)
const editingTitle = ref(false)
const exportOpen = ref(false)
const exportSettings = ref<HTMLElement>()
useModalFocus(() => exportOpen.value, exportSettings)
const moreFileActionsOpen = ref(false)
const moreFileActionsRef = ref<HTMLElement>()
useModalFocus(() => moreFileActionsOpen.value, moreFileActionsRef)
const exporting = ref<'png' | 'svg'>()
const exportProgress = ref<number>()
const exportError = ref('')
let exportController: AbortController | undefined
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'

const items = (entries: [string, string][]) => entries.map(([id, label]) => ({ id, label: t(label) }))
const divider = (id: string): DropdownItem => ({ id, label: '', divider: true })
const helpItems = computed(() => items([['preferences', '偏好设置'], ['help', '帮助'], ['about', '关于']]))
const projectShortcuts: Record<string, string> = { open: `${mod}+O`, save: `${mod}+S` }
const projectItems = computed(() => [
  ...items([['new', '新建地图'], ['open', '打开 RAILX'], ...(canLinkOpen ? [['open-linked', '打开并关联本地文件'] as [string, string]] : []),
    ['save', '保存 RAILX'], ...(canLinkSave ? [['save-linked', '另存并关联本地文件'] as [string, string]] : []),
  ]).map(item => ({ ...item, shortcut: projectShortcuts[item.id], disabled: busy.value || saving.value || (!item.id.startsWith('open') && !editing.value) })),
])
const recoveryItems = computed(() => [
  { id: 'save-copy', label: t('下载 RAILX 副本'), disabled: !info.value || busy.value || saving.value },
  { id: 'recover-file', label: t('恢复 RAILX 文件'), disabled: !info.value || busy.value || saving.value },
  { id: 'recovery', label: t('本地恢复副本'), disabled: busy.value || saving.value },
])
const exchangeItems = computed(() => [
  ...items([['merge', '导入合并'], ['extract', '局部提取']]).map(item => ({ ...item, disabled: !editing.value || busy.value })),
  ...(store.developer.value ? [{ id: 'export-source-json', label: t('导出 RAILX 源 JSON'), disabled: !info.value }] : []),
  { id: 'converter', label: t('导入其他编辑器项目'), disabled: busy.value || saving.value },
])
const fileUtilities = computed(() => [
  divider('exchange-divider'), ...exchangeItems.value,
  divider('recovery-divider'), ...recoveryItems.value,
])
const fileItems = computed(() => [...projectItems.value, ...fileUtilities.value, divider('help-divider'), ...helpItems.value])
const editShortcuts: Record<string, string> = { undo: `${mod}+Z`, redo: `${mod}+Shift+Z`, delete: 'Del' }
const undoLabel = computed(() => {
  const entry = store.history.value[store.historyIndex.value - 1]
  return entry?.title ? `${t('撤销')}：${t(entry.title)}` : t('撤销')
})
const redoLabel = computed(() => {
  const entry = store.history.value[store.historyIndex.value]
  return entry?.title ? `${t('重做')}：${t(entry.title)}` : t('重做')
})
const editItems = computed(() => [
  { id: 'undo', label: undoLabel.value, shortcut: editShortcuts.undo, disabled: busy.value || (!info.value?.canUndo && !store.drawingCount.value) },
  { id: 'redo', label: redoLabel.value, shortcut: editShortcuts.redo, disabled: busy.value || !info.value?.canRedo },
  { id: 'delete', label: t('删除所选对象'), shortcut: editShortcuts.delete, danger: true, disabled: busy.value || !store.hasEditableSelection.value },
  divider('clipboard-divider'),
  { id: 'copy-objects', label: t('复制对象'), shortcut: `${mod}+C`, disabled: busy.value || !store.selection.value.length || !!store.drawingCount.value },
  { id: 'paste-objects', label: t('粘贴对象'), shortcut: `${mod}+V`, disabled: busy.value || !!store.drawingCount.value },
  { id: 'paste-in-place', label: t('原位粘贴'), disabled: busy.value || !!store.drawingCount.value },
  divider('selection-divider'),
  ...items([
    ['path-scope:path', '选择整条线路'], ['path-scope:section', '选择已有区间'], ['path-scope:interval', '选择相邻节点区间'],
  ]).map(item => ({ ...item, disabled: busy.value || !!store.drawingCount.value,
    icon: item.id.endsWith(':' + store.pathSelectionMode.value) ? 'check' as const : undefined })),
  divider('tools-divider'),
  { id: 'toolbox:replace', label: t('查找替换'), shortcut: mod + '+H' },
  ...items([['toolbox:align', '对齐与分布'], ['toolbox:labels', '站名排版'], ['toolbox:worksheet', '站序工作表'],
    ['toolbox:spacing', '等距整理'], ['toolbox:geometry', '区间走线']]),
  ...items([['manage-basemap', '底图管理']]),
  { id: 'commands', label: t('命令面板'), shortcut: `${mod}+Shift+P` },
])
const modeOptions = computed(() => modes.map(([value, label]) => ({ value, label: t(label) })))
const modeLabel = computed(() => modeOptions.value.find(option => option.value === mode.value)?.label)
const mobilePrimaryProjectItems = computed(() =>
  items([['new', '新建地图'], ['open', '打开 RAILX'], ['save', '保存 RAILX']]).map(item => ({
    ...item, disabled: busy.value || saving.value || (item.id !== 'open' && !editing.value),
  })),
)
const mobileLinkedProjectItems = computed(() =>
  items([
    ...(canLinkOpen ? [['open-linked', '打开并关联本地文件'] as [string, string]] : []),
    ...(canLinkSave ? [['save-linked', '另存并关联本地文件'] as [string, string]] : []),
  ]).map(item => ({
    ...item, disabled: busy.value || saving.value || (!item.id.startsWith('open') && !editing.value),
  })),
)
const mobileExchangeItems = computed(() => [
  ...items([['merge', '导入合并'], ['extract', '局部提取']]).map(item => ({ ...item, disabled: !editing.value || busy.value })),
  ...(store.developer.value ? [{ id: 'export-source-json', label: t('导出 RAILX 源 JSON'), disabled: !info.value }] : []),
])
const mobileMoreSections = computed(() => [
  ...(mobileLinkedProjectItems.value.length ? [{ title: '本地关联', items: mobileLinkedProjectItems.value }] : []),
  { title: '导入与提取', items: mobileExchangeItems.value },
  { title: '备份与恢复', items: recoveryItems.value },
  { title: '其他', items: [{ id: 'commands', label: t('命令面板'), disabled: false }, { id: 'about', label: t('关于'), disabled: false }] },
])
const mobileFileItems = computed<DropdownItem[]>(() => {
  const nextMode = modeOptions.value.find(option => option.value !== mode.value)
  return [
    ...mobilePrimaryProjectItems.value,
    { id: 'export-options', label: t('导出'), icon: 'download', disabled: !info.value },
    { id: 'converter', label: t('导入其他编辑器项目'), disabled: busy.value || saving.value },
    divider('mode-divider'),
    ...(nextMode ? [{ id: 'mode:' + nextMode.value, label: nextMode.label }] : []),
    { id: 'more-file-actions', label: t('更多文件操作') },
    divider('help-divider'),
    ...items([['preferences', '偏好设置'], ['help', '帮助']]),
  ]
})

function fileAction(id: string) {
  const workspaceMode = modes.find(([value]) => id === 'mode:' + value)?.[0]
  if (workspaceMode) mode.value = workspaceMode
  else if (id === 'export-options') openExport()
  else if (id === 'more-file-actions') moreFileActionsOpen.value = true
  else emit('action', id)
}

function moreFileAction(id: string) {
  moreFileActionsOpen.value = false
  if (id === 'about') emit('about')
  else emit('action', id)
}

watch(() => mobile, value => { if (!value) moreFileActionsOpen.value = false })

watch(name, value => { if (!editingTitle.value) draft.value = value })
watch([store.generation, () => info.value?.revision], () => { exportController?.abort() })
async function commitTitle() {
  if (!editingTitle.value) return
  editingTitle.value = false
  if (!editing.value || busy.value || !info.value) { draft.value = name.value; return }
  await store.renameDocument(draft.value)
  if (!editingTitle.value) draft.value = name.value
}
function titleKeys(event: KeyboardEvent) {
  if (event.isComposing || !['Escape', 'Enter'].includes(event.key)) return
  event.preventDefault()
  event.stopPropagation()
  if (event.key === 'Escape') {
    editingTitle.value = false
    draft.value = name.value
  }
  ;(event.target as HTMLInputElement).blur()
}

function activateTitleButton(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || !(event.target instanceof HTMLButtonElement)) return
  event.preventDefault()
  if (!event.repeat) event.target.click()
}

function openExport() {
  exportOpen.value = true
  exportError.value = ''
  exportPreferences.recommend(imageExportBounds(store))
}
function closeExport() {
  exportController?.abort()
  exportOpen.value = false
}
onBeforeUnmount(() => exportController?.abort())

async function exportImage(format: 'png' | 'svg') {
  const map = store.map.value
  if (!map || exporting.value || (format === 'png' && !validPngScale(scale.value))) return
  exporting.value = format
  exportProgress.value = undefined
  exportError.value = ''
  const current = new AbortController()
  exportController = current
  try {
    const filename = sanitizeFilename(name.value, format)
    const blob = await map.exportImage({
      format, scale: format === 'png' ? Number(scale.value) : 1, basemap: basemap.value, legend: legend.value,
      cropToContent: true,
      projected: format === 'png' && store.canvasPreferences.value.export25dPng && map.getProjection() === '2.5d',
    }, current.signal, percent => { if (!current.signal.aborted) exportProgress.value = percent })
    if (exportController !== current || current.signal.aborted) return
    downloadBlob(blob, filename)
    exportOpen.value = false
  } catch (error) {
    if (exportController === current && !current.signal.aborted) {
      exportError.value = error instanceof Error ? error.message : String(error)
      if (!exportOpen.value) store.setError(error)
    }
  } finally {
    if (exportController === current) exporting.value = undefined
  }
}

function exportDialog(id: string) {
  exportOpen.value = false
  emit('action', id)
}
</script>

<template>
  <VlTitleBar class="top-bar" :mode="mobile ? 'mobile' : 'desktop'" :show-left-toggle="false" :show-right-toggle="false">
    <template #left>
      <div class="top-brand">
        <VlButton variant="ghost" class="brand-btn" :title="t('关于') + ' Railability'" :aria-label="t('关于') + ' Railability'" @click="emit('about')">
          <BrandMark />
          <span>Railability</span>
        </VlButton>
      </div>
    </template>
    <template #center>
      <div class="top-center-group">
        <div class="doc-title-stack">
          <div class="doc-title-wrap document-title">
            <input v-model="draft" class="document-title-input" :aria-label="t('地图名称')" :title="editing ? `${name} · ${t('点击重命名地图')}` : name" maxlength="120"
              :readonly="!editing || busy || !info" @focus="editing && !busy && info && (editingTitle = true)" @blur="commitTitle" @keydown="titleKeys">
            <VlBadge v-if="dirty" class="dirty-dot" tone="warning" size="xs" :aria-label="t('未保存')" :title="t('未保存')">*</VlBadge>
          </div>
          <small v-if="!mobile && info" class="doc-source-label" :title="store.linkedName.value || t('本地编辑')">{{ store.linkedName.value || t('本地编辑') }}</small>
        </div>
        <VlButton v-if="!mobile" id="map-search-trigger" shape="pill" icon="search" variant="outline" :active="searchOpen"
          class="top-search-trigger" :aria-label="t('搜索全图')" :title="`${t('搜索全图')} (${mod}+K)`" aria-haspopup="dialog" :aria-expanded="searchOpen"
          aria-controls="map-search-panel" @click="emit('action', 'search')">
          <span>{{ t('搜索全图') }}</span>
        </VlButton>
      </div>
    </template>
    <template #right>
      <div class="title-actions" @keydown.enter="activateTitleButton">
        <VlIconButton v-if="mobile" id="map-search-trigger" icon="search" surface="transparent" :title="t('搜索全图')" :aria-label="t('搜索全图')"
          aria-haspopup="dialog" :aria-expanded="searchOpen" aria-controls="map-search-panel"
          :active="searchOpen" @click="emit('action', 'search')" />
        <VlSelect v-else v-model="mode" class="workspace-mode" :options="modeOptions" :aria-label="t('工作模式')"
          :title="modeLabel" :teleport="false" @keydown.esc.stop />
        <VlDropdown align="right" :items="mobile ? mobileFileItems : fileItems" @select="item => fileAction(item.id)">
          <template #trigger="{ open }">
            <VlIconButton v-if="mobile" icon="folder" surface="transparent" :title="t('文件')" :aria-label="t('文件')" data-guide="files"
              :active="open" aria-haspopup="menu" :aria-expanded="open" />
            <VlButton v-else size="sm" :aria-label="t('文件')" data-guide="files" aria-haspopup="menu" :aria-expanded="open">{{ t('文件') }}</VlButton>
          </template>
        </VlDropdown>
        <template v-if="!mobile">
          <VlDropdown v-if="editing" align="right" :items="editItems" @select="item => emit('action', item.id)">
            <template #trigger="{ open }"><VlButton size="sm" aria-haspopup="menu" :aria-expanded="open">{{ t('编辑') }}</VlButton></template>
          </VlDropdown>
          <VlButton size="sm" :title="`${t('打开')} (${mod}+O)`" :disabled="busy || saving" @click="emit('action', 'open')">{{ t('打开') }}</VlButton>
          <VlButton v-if="editing" size="sm" variant="primary" :loading="saving" :disabled="busy || !info"
            :title="`${t('保存')} (${mod}+S)`" data-guide="save" @click="emit('action', 'save')">{{ t('保存') }}</VlButton>
          <VlButton icon="download" size="sm" :disabled="!info" :aria-expanded="exportOpen" aria-haspopup="dialog"
            data-guide="export" @click="openExport">{{ t('导出') }}</VlButton>
        </template>
      </div>
    </template>
  </VlTitleBar>
  <EditorDialog :open="exportOpen" :title="t('导出')" width="480px" @close="closeExport">
    <div ref="exportSettings" class="field-stack export-settings" tabindex="-1">
      <div class="field-stack">
        <VlInput :model-value="scale" :label="t('PNG 倍率')" inputmode="decimal" :hint="t('倍率范围：0.25～4')"
          :disabled="!!exporting"
          :error="scale && !validPngScale(scale) ? t('请输入有效的 PNG 倍率') : ''" @update:model-value="exportPreferences.setScale" />
        <div class="export-scale-presets" role="group" :aria-label="t('PNG 倍率')">
          <VlButton v-for="value in [0.5, 1, 2, 3, 4]" :key="value" size="xs"
            :active="Number(scale) === value" :aria-pressed="Number(scale) === value" :disabled="!!exporting"
            @click="exportPreferences.setScale(String(value))">{{ value }}×</VlButton>
        </div>
        <VlSwitch :model-value="!manual" :label="t('自动推荐倍率')" :disabled="!!exporting"
          @update:model-value="exportPreferences.setAuto($event, imageExportBounds(store))" />
        <VlButton v-if="manual" size="sm" :disabled="!!exporting" @click="exportPreferences.recommend(imageExportBounds(store), true)">
          {{ t('使用推荐倍率') }} · {{ recommendation }}×
        </VlButton>
      </div>
      <VlDivider spacing="sm" />
      <div class="export-inclusions">
        <VlSwitch v-model="basemap" :label="t('包含底图')" :disabled="!!exporting" />
        <VlSwitch v-model="legend" :label="t('包含图例')" :disabled="!!exporting" />
      </div>
      <div class="button-row">
        <VlButton v-if="store.selection.value.length" size="sm" variant="outline" :disabled="!!exporting" @click="exportDialog('export-selection')">{{ t('导出所选对象') }}</VlButton>
        <VlButton v-if="store.region.value" size="sm" variant="outline" :disabled="!!exporting" @click="exportDialog('export-region')">{{ t('导出框选区域') }}</VlButton>
        <VlButton size="sm" variant="outline" :disabled="!!exporting" @click="exportDialog('print')">{{ t('印刷排版 / PDF') }}</VlButton>
      </div>
      <VlAlert v-if="exportError" tone="danger">{{ exportError }}</VlAlert>
      <VlProgress v-if="exporting === 'png'" show-label :indeterminate="exportProgress === undefined"
        :value="exportProgress ?? 0" :aria-label="t('正在导出 PNG…')" />
    </div>
    <template #footer>
      <VlButton v-if="exporting" variant="secondary" @click="closeExport">{{ t('取消') }}</VlButton>
      <VlButton variant="secondary" :loading="exporting === 'svg'" :disabled="!!exporting" @click="exportImage('svg')">{{ t('导出 SVG') }}</VlButton>
      <VlButton variant="primary" :loading="exporting === 'png'" :disabled="!!exporting || !validPngScale(scale)" @click="exportImage('png')">{{ t('导出 PNG') }}</VlButton>
    </template>
  </EditorDialog>
  <EditorDialog :open="moreFileActionsOpen" :title="t('更多文件操作')" width="380px" @close="moreFileActionsOpen = false">
    <div ref="moreFileActionsRef" class="mobile-file-more" tabindex="-1">
      <VlAccordion v-for="section in mobileMoreSections" :key="section.title" class="panel-section" bordered :default-open="true" :title="t(section.title)">
        <div class="panel-section-body mobile-file-more-list">
          <VlButton v-for="item in section.items" :key="item.id" variant="outline" shape="rect" block class="mobile-file-more-btn"
            :disabled="item.disabled" @click="moreFileAction(item.id)">
            {{ item.label }}
          </VlButton>
        </div>
      </VlAccordion>
    </div>
  </EditorDialog>
</template>
