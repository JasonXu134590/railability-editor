<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import {
  VlAlert, VlBottomDock, VlButton, VlCheckbox, VlDivider, VlDockSheet, VlEmptyState, VlIconButton, VlInput, VlPagination, VlPanel, VlPushDrawer, VlSelect, VlStatusBar, VlToast, VlWorkbenchShell,
  useBackHandler, useThemeMode, useToast,
} from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import type { Annotation, ObjectRef, Point } from '@railability/editor-sdk'
import CanvasStage from '@/canvas/CanvasStage.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import ContentPanel from '@/components/ContentPanel.vue'
import EditorGuide from '@/components/EditorGuide.vue'
import InspectorPanel from '@/components/InspectorPanel.vue'
import LayersPanel from '@/components/LayersPanel.vue'
import PanelLayoutButtons from '@/components/PanelLayoutButtons.vue'
import ToolboxPanel from '@/components/ToolboxPanel.vue'
import ToolRail from '@/components/ToolRail.vue'
import TopBar from '@/components/TopBar.vue'
import ConverterDialog from '@/components/dialogs/ConverterDialog.vue'
import HelpDialog from '@/components/dialogs/HelpDialog.vue'
import type { ExportAction } from '@/components/dialogs/PrintDialog.vue'
import { confirmationKey, type Confirmation } from '@/core/confirmation'
import { convertedFile, embeddedConverterUrl, externalConverter, isConvertibleMap } from '@/core/converter'
import { createImageExportPreferences } from '@/core/imageExport'
import { createEditorStore, type Panel, type Tool } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { addMedia, canvasCenter } from '@/core/media'
import { hasModalDialog } from '@/core/modalFocus'
import { canStackObject, objectLabel, toolHints, toolItems } from '@/core/labels'
import { lineNodes } from '@/core/lineNodes'
import { useObjectClipboard } from '@/core/objectClipboard'
import { community } from '@/core/community'
import { pickLinkedFile, pickSaveFile, type ConflictChoice, type LocalHandle } from '@/core/localDocument'
import { usePanelLayout, type DockSide, type LayoutPanel, type PanelDock } from '@/core/panelLayout'
import { downloadBlob, loadPanelWidths, sanitizeFilename, savePanelWidths, type RecoveryRecord } from '@/core/storage'
import { embeddedStyleStoreUrl, externalStyleStore } from '@/core/styleStore'

const AboutDialog = defineAsyncComponent(() => import('@/components/dialogs/AboutDialog.vue'))
const CommunityPublishDialog = defineAsyncComponent(() => import('@/components/dialogs/CommunityPublishDialog.vue'))
const NumberingDialog = defineAsyncComponent(() => import('@/components/dialogs/NumberingDialog.vue'))
const PartialProjectDialog = defineAsyncComponent(() => import('@/components/dialogs/PartialProjectDialog.vue'))
const PrintDialog = defineAsyncComponent(() => import('@/components/dialogs/PrintDialog.vue'))
const RecoveryDialog = defineAsyncComponent(() => import('@/components/dialogs/RecoveryDialog.vue'))
const StyleEditorPanel = defineAsyncComponent(() => import('@/components/StyleEditorPanel.vue'))
const AiPanel = defineAsyncComponent(() => import('@/components/ai/AiPanel.vue'))
const StylePackageDialog = defineAsyncComponent(() => import('@/components/dialogs/StylePackageDialog.vue'))
const StyleStoreDialog = defineAsyncComponent(() => import('@/components/dialogs/StyleStoreDialog.vue'))

const { resolvedTheme, setThemePreference } = useThemeMode()
const store = createEditorStore()
const toast = useToast()
const { success } = toast
const objectClipboard = useObjectClipboard(store, success)
const { dirty, loading, mode, editing, primary, selection, busy, saving, tool, panel, propertiesOpen, info, map, pendingRecovery } = store
const exportPreferences = createImageExportPreferences()
const file = ref<HTMLInputElement>()
const recoveryFile = ref<HTMLInputElement>()
const mediaFile = ref<HTMLInputElement>()
const svgIconFile = ref<HTMLInputElement>()
let svgIconRequest: { replace?: number; generation: number; revision?: number } | undefined
const about = ref(false)
const publishDialog = ref(false)
const remixConfirmOpen = ref(false)
const remixTitle = ref('')
const remixAgreed = ref(false)

function openRemixConfirm() {
  const src = store.remixSource.value
  if (!src) return
  const base = store.name.value.replace(/\.railx$/i, '').trim()
  const raw = base && base !== src.title ? base : `${src.title} 改编`
  remixTitle.value = Array.from(raw).slice(0, 20).join('')
  remixAgreed.value = false
  remixConfirmOpen.value = true
}

async function confirmRemixSave() {
  if (!remixAgreed.value || !remixTitle.value.trim() || saving.value) return
  await store.save({ remixTitle: remixTitle.value.trim() })
  if (!store.remixSource.value) {
    remixConfirmOpen.value = false
  }
}
const aboutTab = ref<'settings' | 'log' | 'license'>('settings')
const help = ref(false)
const guideOpen = ref(false)
const guidePractice = ref(false)
const firstVisit = ref(true)
try { firstVisit.value = localStorage.getItem('railx.tutorialSeen') !== '1' } catch { /* unavailable */ }
const numbering = ref(false)
const partial = ref<'merge' | 'extract' | null>(null)
const palette = ref<'commands' | 'search' | null>(null)
const exportOperation = ref<ExportAction | null>(null)
const stylePackageOperation = ref<'import' | 'export' | null>(null)
const pendingStylePackageFile = shallowRef<File>()
const styleStoreUrl = shallowRef<URL>()
const recoveryOpen = ref(false)
const recoveryError = ref('')
const basemapDialog = ref(false)
let basemapRequest: { replace?: number; current: () => boolean } | undefined
const confirmation = shallowRef<Confirmation & { resolve(value: boolean): void }>()
const fileConflict = shallowRef<{ name: string; resolve(value: ConflictChoice): void }>()
type SplitOption = { value: string; label: string; nodeId: number }
const editDialog = shallowRef<{ type: 'rotate'; targets: ObjectRef[] } | { type: 'split'; id: number; options: Map<string, SplitOption> }>()
const operationValue = ref('')
const splitName = ref('')
const splitSearch = ref('')
const splitPage = ref(1)
const splitPageSize = 50
const splitOptions = computed(() => editDialog.value?.type === 'split' ? editDialog.value.options : undefined)
const filteredSplitOptions = computed(() => {
  const options = splitOptions.value
  if (!options) return []
  const text = splitSearch.value.trim().toLocaleLowerCase()
  const ordered = [...options.values()]
  return text ? ordered.filter(option => option.label.toLocaleLowerCase().includes(text) || String(option.nodeId) === text) : ordered
})
const splitPages = computed(() => Math.max(1, Math.ceil(filteredSplitOptions.value.length / splitPageSize)))
const splitPageOptions = computed(() => {
  const options = filteredSplitOptions.value.slice((splitPage.value - 1) * splitPageSize, splitPage.value * splitPageSize)
  const selected = splitOptions.value?.get(operationValue.value)
  if (selected && !options.includes(selected)) options.unshift(selected)
  return options
})
watch(splitSearch, () => { splitPage.value = 1 }, { flush: 'sync' })
const operationError = ref('')
const coordinates = ref<HTMLElement>()
const workspace = ref<HTMLElement>()
// Mount on demand and retain panel and dialog state for the session.
const afterOpen = (open: () => boolean) => computed<boolean>(opened => opened || open())
const mountStyles = afterOpen(() => editing.value && panel.value === 'styles')
const mountAi = afterOpen(() => editing.value && panel.value === 'ai')
const mountAbout = afterOpen(() => about.value)
const mountNumbering = afterOpen(() => numbering.value)
const mountPartial = afterOpen(() => partial.value !== null)
const mountPrint = afterOpen(() => exportOperation.value !== null)
const mountRecovery = afterOpen(() => recoveryOpen.value)
const mountStylePackage = afterOpen(() => stylePackageOperation.value !== null)

function confirm(request: Confirmation): Promise<boolean> {
  if (confirmation.value) return Promise.resolve(false)
  return new Promise(resolve => { confirmation.value = { ...request, resolve } })
}
function settleConfirmation(accepted: boolean) {
  const current = confirmation.value
  confirmation.value = undefined
  current?.resolve(accepted)
}
function resolveFileConflict(name: string): Promise<ConflictChoice> {
  return new Promise(resolve => { fileConflict.value = { name, resolve } })
}
function settleFileConflict(choice: ConflictChoice) {
  const current = fileConflict.value
  fileConflict.value = undefined
  current?.resolve(choice)
}
provide(confirmationKey, confirm)
const savedWidths = loadPanelWidths()
const leftWidth = ref(savedWidths.left)
const rightWidth = ref(savedWidths.right)
let widthTimeout: ReturnType<typeof setTimeout> | undefined
watch([leftWidth, rightWidth], ([left, right]) => {
  clearTimeout(widthTimeout)
  widthTimeout = setTimeout(() => savePanelWidths(left, right), 140)
})
const leftContent = ref<HTMLElement>()
const rightContent = ref<HTMLElement>()
const leftAuxiliary = ref<HTMLElement>()
const rightAuxiliary = ref<HTMLElement>()
const leftInspector = ref<HTMLElement>()
const rightInspector = ref<HTMLElement>()
const floatHost = ref<HTMLElement>()
const converterUrl = embeddedConverterUrl()
const converter = shallowRef<{ url: URL; input?: File }>()
const stylePanel = ref<InstanceType<typeof StyleEditorPanel>>()
const toolboxPanel = ref<InstanceType<typeof ToolboxPanel>>()
const drawerHost = ref<HTMLElement>()
const sheetHost = ref<HTMLElement>()
const landscapeHost = ref<HTMLElement>()
const drawerOpen = ref(false)
const widthMedia = window.matchMedia('(max-width: 720px), (max-height: 460px) and (max-width: 900px) and (orientation: landscape)')
const landscapeMedia = window.matchMedia('(max-height: 460px) and (orientation: landscape)')
const mobile = ref(widthMedia.matches)
const landscape = ref(landscapeMedia.matches)
const viewportWidth = ref(document.documentElement.clientWidth || window.innerWidth)
const drawerWidth = computed(() => landscape.value ? 304 : Math.min(320, viewportWidth.value - 36))
watch(mobile, active => {
  if (!active) return
  try {
    const themeMigrationKey = 'railx.mobileLightDefault'
    if (!localStorage.getItem(themeMigrationKey)) {
      if (resolvedTheme.value === 'dark') setThemePreference('light')
      localStorage.setItem(themeMigrationKey, '1')
    }
  } catch { /* storage unavailable */ }
}, { immediate: true })
watch(coordinates, (output, _, cleanup) => {
  if (!output) return
  cleanup(store.onCursorReadout(text => {
    const shown = text || 'X — · Y —'
    if (output.textContent !== shown) output.textContent = shown
  }))
}, { flush: 'post' })
const primaryLabel = computed(() => {
  const target = primary.value
  if (!target || !map.value || !info.value) return ''
  return objectLabel(store.primaryObject.value ?? { id: target.id }, target.collection)
})
const mobileSheetTitle = computed(() => {
  if (store.pickedInterval.value) return t('节点区间')
  if (!['select', 'pan', 'box', 'brush'].includes(tool.value)) return t('创建设置')
  if (selection.value.length > 1) return t('所选对象') + ' · ' + selection.value.length
  if (primary.value && store.primaryObject.value) return primaryLabel.value
  return t('地图设置')
})
const detent = ref<'docked' | 'half' | 'full'>('half')
const inspectorVisible = computed(() => editing.value && (mobile.value ? propertiesOpen.value : mode.value === 'edit' || propertiesOpen.value))
useBackHandler(computed(() => mobile.value && (drawerOpen.value || inspectorVisible.value)), () => {
  if (inspectorVisible.value) propertiesOpen.value = false
  else drawerOpen.value = false
}, 150)
const desktopContentOpen = ref(panel.value === 'content')
const auxiliaryVisible = computed(() => editing.value && (panel.value === 'layers' || panel.value === 'toolbox' || panel.value === 'ai'))
const layoutEnabled = computed(() => !mobile.value && editing.value)
const compactDocks = window.matchMedia('(max-width: 1120px)')
const sharedDock = ref(compactDocks.matches)
const panelLayout = usePanelLayout(workspace, layoutEnabled, (side, kind, area) => {
  const aboveInspector = Number(kind === 'content' || sideContent(side)) + Number(sideAuxiliary(side))
  const count = aboveInspector + Number(kind === 'inspector' || sideInspector(side))
  const width = side === 'left' ? leftWidth.value : rightWidth.value
  const height = area.height / count
  return { x: side === 'left' ? area.x : area.x + area.width - width, y: area.y + (kind === 'inspector' ? aboveInspector * height : 0), width, height }
})
const { layout, preview: dockPreview, moving, front, windows } = panelLayout
const inspectorDock = computed(() => layout.value.inspector.dock)
const sharedSide = computed(() => sharedDock.value && inspectorVisible.value && inspectorDock.value !== 'float' ? inspectorDock.value : undefined)
const contentDock = computed(() => {
  const side = layout.value.content.dock
  return side === 'float' ? side : (sharedSide.value ?? side)
})
const auxiliaryDock = computed(() => panel.value === 'ai' ? 'left' : sharedSide.value ?? 'left')
// Keep the user's content preference intact while the assistant occupies its dock.
const aiReplacesContent = computed(() => panel.value === 'ai' && layout.value.content.dock === 'left')
const contentVisible = computed(() => editing.value && (mobile.value
  ? panel.value === 'content'
  : desktopContentOpen.value && !aiReplacesContent.value))
const contentFloating = computed(() => !mobile.value && (contentDock.value === 'float' || moving.value === 'content'))
const inspectorFloating = computed(() => !mobile.value && (inspectorDock.value === 'float' || moving.value === 'inspector'))
const sideContent = (side: DockSide) => contentVisible.value && contentDock.value === side
const sideInspector = (side: DockSide) => inspectorVisible.value && inspectorDock.value === side
const sideAuxiliary = (side: DockSide) => auxiliaryVisible.value && auxiliaryDock.value === side
const contentTarget = computed(() => (mobile.value ? drawerHost.value : contentFloating.value ? floatHost.value
  : contentDock.value === 'left' ? leftContent.value : rightContent.value) ?? 'body')
const inspectorTarget = computed(() => (mobile.value ? landscape.value ? landscapeHost.value : sheetHost.value : inspectorFloating.value ? floatHost.value
  : inspectorDock.value === 'left' ? leftInspector.value : rightInspector.value) ?? 'body')
const auxiliaryTarget = computed(() => (mobile.value ? drawerHost.value : auxiliaryDock.value === 'left' ? leftAuxiliary.value : rightAuxiliary.value) ?? 'body')

function panelPointer(event: PointerEvent, kind: LayoutPanel, placement: PanelDock) {
  if (!layoutEnabled.value) return
  front.value = kind
  panelLayout.begin(event, kind, 'move', placement)
}
function rememberWindow(kind: LayoutPanel, element: unknown) {
  windows[kind] = element instanceof HTMLElement ? element : undefined
}
const panelOrder: readonly Panel[] = ['content', 'layers', 'styles', 'toolbox', 'ai']
const panelDirection = ref<'next' | 'prev'>('next')
const panelTransition = computed(() => mobile.value ? 'vl-fade' : 'vl-slide-fade-h-' + panelDirection.value)
const dockItems = computed(() => [
  { id: 'tools', label: t('工具'), icon: 'rail-line' },
  { id: 'properties', label: t('属性'), icon: 'sliders' },
  { id: 'content', label: t('内容'), icon: 'list' },
  { id: 'layers', label: t('图层'), icon: 'rail-layers' },
  { id: 'styles', label: t('样式'), icon: 'rail-styles' },
  { id: 'toolbox', label: t('工具箱'), icon: 'rail-toolbox' },
  { id: 'ai', label: t('AI 助手'), icon: 'rail-ai' },
])
const basemaps = computed(() => basemapDialog.value && info.value && map.value ? map.value.inspect({
  op: 'outline', collection: 'annotations', kind: 'basemaps', offset: 0, limit: 200, text: '',
}).items as Annotation[] : [])
const commandItems = computed(() => ([
  ['search', '搜索全图'], ['open', '打开 RAILX', 'Ctrl / ⌘ + O'],
  ['converter', '导入其他编辑器项目'], ['recovery', '本地恢复副本'],
  ['recover-file', '恢复 RAILX 文件'], ['save-copy', '下载 RAILX 副本'],
  ['export-png', '导出 PNG'], ['export-svg', '导出 SVG'], ['print', '印刷排版 / PDF'],
  ['preferences', '偏好设置'], ['about', '关于'], ['help', '帮助'],
  ...(editing.value ? [
    ['new', '新建地图'], ['save', community ? '保存到社区' : '保存 RAILX', 'Ctrl / ⌘ + S'],
    ['undo', '撤销', 'Ctrl / ⌘ + Z'], ['redo', '重做', 'Ctrl / ⌘ + Shift + Z'],
    ['delete', '删除所选对象', 'Delete'], ['select-all', '选择全部可见对象', 'Ctrl / ⌘ + A'],
    ['copy-objects', '复制对象', 'Ctrl / ⌘ + C'], ['paste-objects', '粘贴对象', 'Ctrl / ⌘ + V'], ['paste-in-place', '原位粘贴'],
    ['duplicate', '复制所选内容', 'Ctrl / ⌘ + D'], ['duplicate-here', '原位复制', 'Ctrl / ⌘ + Shift + D'], ['properties', '属性'], ['content', '内容'], ['layers', '图层与方案'], ['styles', '样式'], ['toolbox', '工具箱'], ['ai', 'AI 助手'],
    ['manage-basemap', '底图管理'], ['add-basemap', '添加底图'], ['merge', '导入合并'], ['extract', '局部提取'],
    ['export-selection', '导出所选对象'], ['export-region', '导出框选区域'], ['number-line', '整线编号'],
    ['split-line', '拆分线路'], ['merge-lines', '合并线路'], ['reverse-line', '反转线路'],
    ['isolate-line', '隔离线路'], ['exit-line-isolation', '退出线路隔离'], ['select-line-stations', '选择线路车站'],
    ['combine', '组合所选对象'], ['uncombine', '拆分组合'],
    ['stack-up', '上移', 'Ctrl / ⌘ + ]'], ['stack-down', '下移', 'Ctrl / ⌘ + ['],
    ['stack-top', '置顶', 'Ctrl / ⌘ + Shift + ]'], ['stack-bottom', '置底', 'Ctrl / ⌘ + Shift + ['],
    ['fit-selection', '缩放到所选对象'], ['toolbox:align', '对齐与分布'],
    ['toolbox:replace', '查找替换', 'Ctrl / ⌘ + H'], ['toolbox:names', '随机地名'], ['toolbox:pinyin', '批量拼音'],
    ['toolbox:worksheet', '站序工作表'], ['toolbox:spacing', '等距整理'], ['toolbox:geometry', '区间走线'],
    ['toolbox:mileage', '里程与票价'], ['toolbox:routes', '路线查询'], ['toolbox:audit', '项目检查'], ['toolbox:history', '操作历史'],
    ['style-store', '样式商店'], ['import-styles', '导入样式包'], ['export-styles', '导出样式包'],
  ] : []),
]) as [string, string, string?][])

watch(editing, value => {
  if (!value) {
    drawerOpen.value = false
    partial.value = null
    editDialog.value = undefined
    basemapDialog.value = false
    numbering.value = false
  }
})
watch(propertiesOpen, value => { if (value) { detent.value = 'half'; drawerOpen.value = false } })
watch(detent, value => { if (value === 'docked') propertiesOpen.value = false })
watch(panel, (next, previous) => {
  if (!next) return
  panelDirection.value = previous && panelOrder.indexOf(next) < panelOrder.indexOf(previous) ? 'prev' : 'next'
  if (mobile.value) { drawerOpen.value = true; propertiesOpen.value = false }
})
watch([mode, mobile], ([, mobileNow]) => {
  if (mobileNow) propertiesOpen.value = false
  if (!mobileNow) drawerOpen.value = false
})
watch([loading, info, pendingRecovery, help, guideOpen], () => {
  if (!firstVisit.value || loading.value || !info.value || pendingRecovery.value || help.value) return
  firstVisit.value = false
  guideOpen.value = true
}, { flush: 'post' })

function showDock(id: string) {
  if (id === 'properties') {
    drawerOpen.value = false
    propertiesOpen.value = !propertiesOpen.value
    return
  }
  propertiesOpen.value = false
  if (id === 'tools') {
    if (drawerOpen.value && !panel.value) drawerOpen.value = false
    else { panel.value = null; drawerOpen.value = true }
    return
  }
  if (id === 'content' || id === 'layers' || id === 'styles' || id === 'toolbox' || id === 'ai') {
    if (drawerOpen.value && panel.value === id) drawerOpen.value = false
    else { panel.value = id; drawerOpen.value = true }
  }
}
function closePanel(kind: Panel) {
  if (!mobile.value && kind === 'content') {
    desktopContentOpen.value = false
    return
  }
  if (panel.value === kind) panel.value = null
  if (mobile.value) drawerOpen.value = false
}
const hasUnsavedWork = computed(() => {
  const draft = store.inline.value
  const inlineChanged = !!draft && (draft.value !== draft.initialValue || draft.secondaryValue !== draft.initialSecondaryValue)
  return dirty.value || store.drawingCount.value > 0 || inlineChanged ||
    !!stylePanel.value?.hasUnsavedChanges() || !!toolboxPanel.value?.mileageDirty
})
const canReplaceDocument = async () => !loading.value && !busy.value && !saving.value && (!hasUnsavedWork.value || await confirm({
  title: t('地图有未保存的修改，继续？'), accept: t('继续'), danger: true,
}))

function activateTool(id: Tool) {
  store.setTool(id)
  if (id === 'media') {
    drawerOpen.value = false
    propertiesOpen.value = true
    return
  }
  if (mobile.value) {
    drawerOpen.value = false
    propertiesOpen.value = false
  } else if (mode.value === 'edit' && id === 'line' && !contentVisible.value && !auxiliaryVisible.value) desktopContentOpen.value = true
}
const { locale } = useEditorI18n()
async function action(id: string, point?: Point) {
  if (loading.value) return
  if (id === 'search' || id === 'commands') { palette.value = palette.value === id ? null : id; return }
  if (id === 'converter') {
    if (busy.value || saving.value) return
    if (converterUrl) converter.value = { url: converterUrl }
    else window.open(externalConverter.href, '_blank', 'noopener,noreferrer')
    return
  }
  if (id === 'about') { aboutTab.value = 'log'; about.value = true; return }
  if (id === 'preferences') { aboutTab.value = 'settings'; about.value = true; return }
  if (id === 'help') { help.value = true; return }
  if (id === 'open') { if (!busy.value && !saving.value) file.value?.click(); return }
  if (id === 'open-linked') { if (!busy.value && !saving.value) await openLinked(); return }
  if (id === 'save-copy') { await store.save({ copy: true }); return }
  if (id === 'recover-file') { if (!busy.value && !saving.value) recoveryFile.value?.click(); return }
  if (id === 'recovery') { recoveryError.value = ''; recoveryOpen.value = true; return }
  if (id === 'print' || id === 'export-png' || id === 'export-svg' || id === 'export-selection' || id === 'export-region') {
    if ((id === 'export-selection' && !selection.value.length) || (id === 'export-region' && !store.region.value)) return
    exportOperation.value = id
    return
  }
  if (!editing.value) return
  if (id === 'style-store') {
    openStyleStore()
    return
  }
  if (id === 'import-styles' || id === 'export-styles') {
    pendingStylePackageFile.value = undefined
    stylePackageOperation.value = id === 'import-styles' ? 'import' : 'export'
    return
  }
  if (id.startsWith('path-scope:')) {
    if (!store.drawingCount.value) {
      await store.editTool({ op: 'settings', field: '/pathSelectionMode', value: id.slice(11), locale: locale.value })
    }
    return
  }
  if (id.startsWith('tool:')) {
    activateTool(id.slice(5) as Tool)
    return
  }
  switch (id) {
    case 'save':
      if (community && store.remixSource.value && !store.cloudSave.value) {
        openRemixConfirm()
      } else {
        await store.save({ conflict: resolveFileConflict })
      }
      break
    case 'publish': if (store.cloudSave.value) publishDialog.value = true; break
    case 'save-linked': await saveLinked(); break
    case 'new': if (await canReplaceDocument()) await store.newProject(); break
    case 'undo':
      if (tool.value === 'line' && store.drawingCount.value) store.undoDrawingPoint.value?.()
      else if (info.value?.canUndo) await store.undo()
      break
    case 'redo': if (!store.drawingCount.value && info.value?.canRedo) await store.redo(); break
    case 'delete': {
      if (!selection.value.some(target => !store.isLocked(target))) break
      await store.deleteSelected()
      break
    }
    case 'select-all':
      if (map.value && !store.drawingCount.value) {
        store.setTool('select')
        store.select(map.value.inspect({ op: 'selectAll' }))
      }
      break
    case 'merge': partial.value = id; break
    case 'extract':
      if (selection.value.length || store.region.value) partial.value = id
      else store.setError(t('请先选择对象或框选区域'))
      break
    case 'properties': propertiesOpen.value = !propertiesOpen.value; break
    case 'fit': store.fitMap(); break
    case 'fit-selection': store.fitSelection(); break
    case 'isolate-line':
    case 'select-line-stations': {
      const line = primary.value?.collection === 'paths' ? primary.value.id : store.pickedInterval.value?.interval.pathId
      if (line !== undefined) {
        if (id === 'isolate-line') await store.isolateLine(line)
        else store.selectLineStations(line)
      }
      break
    }
    case 'exit-line-isolation':
      if (store.isolatedPath.value !== undefined) await store.isolateLine()
      break
    case 'stack-up':
    case 'stack-down':
    case 'stack-top':
    case 'stack-bottom': {
      const targets = selection.value.filter(canStackObject)
      if (targets.length) await store.editTool({ op: 'stack', targets, up: id === 'stack-up' || id === 'stack-top', extreme: id === 'stack-top' || id === 'stack-bottom' })
      break
    }
    case 'clear-selection': store.select([]); break
    case 'rotate-left': await store.rotateSelection(-90); break
    case 'rotate-right': await store.rotateSelection(90); break
    case 'toolbox:routes':
    case 'toolbox:replace':
    case 'toolbox:spacing':
    case 'toolbox:geometry':
    case 'toolbox:worksheet':
    case 'toolbox:align':
    case 'toolbox:names':
    case 'toolbox:pinyin':
    case 'toolbox:mileage':
    case 'toolbox:audit':
    case 'toolbox:history': {
      const targetTool = id.slice(8) as Parameters<NonNullable<typeof toolboxPanel.value>['switchTool']>[0]
      if (toolboxPanel.value && !await toolboxPanel.value.switchTool(targetTool)) break
      panel.value = 'toolbox'
      if (mobile.value) { propertiesOpen.value = false; drawerOpen.value = true }
      break
    }
    case 'make-cluster': {
      const stationIds = selection.value
        .filter(item => item.collection === 'nodes' && map.value?.get(item)?.station === true)
        .map(item => item.id)
      if (stationIds.length < 2) { store.setError(t('请至少选择两个车站')); break }
      const result = await store.connectStations(stationIds, 4)
      if (result) {
        store.select([{ collection: 'interchanges', id: result.id }])
        toast.success(t('已合并为站簇'))
      }
      break
    }
    case 'content':
    case 'layers':
    case 'toolbox':
    case 'styles':
    case 'ai':
      if (id === 'styles') store.styleTarget.value = undefined
      if (mobile.value) showDock(id)
      else if (id === 'content') {
        if (aiReplacesContent.value) {
          panel.value = null
          desktopContentOpen.value = true
        } else desktopContentOpen.value = !desktopContentOpen.value
        if (desktopContentOpen.value) front.value = 'content'
      }
      else panel.value = panel.value === id ? null : id
      break
    case 'add-media':
      if (map.value) store.mediaPoint.value = canvasCenter(map.value)
      break
    case 'add-svg-icon':
    case 'replace-svg-icon':
      if (!store.drawingCount.value && !busy.value) {
        svgIconRequest = {
          replace: id === 'replace-svg-icon' && primary.value?.collection === 'icons' ? primary.value.id : undefined,
          generation: store.generation.value, revision: info.value?.revision,
        }
        svgIconFile.value?.click()
      }
      break
    case 'focus-placement':
      if (mobile.value) { propertiesOpen.value = false; drawerOpen.value = false }
      map.value?.element.shadowRoot?.querySelector<HTMLElement>('.surface')?.focus({ preventScroll: true })
      break
    case 'export-source-json':
      if (map.value) {
        const blob = new Blob([JSON.stringify(map.value.exportProject(), null, 2)], { type: 'application/json' })
        downloadBlob(blob, sanitizeFilename(store.name.value, 'json'))
      }
      break
    case 'add-basemap': pickBasemap(); break
    case 'manage-basemap': basemapDialog.value = true; break
    case 'add-line-badge': {
      const target = primary.value
      if (target?.collection === 'paths') {
        const floating = store.floating.value
        await store.addLineBadge(target.id, floating?.target.id === target.id ? floating.point : undefined)
      }
      break
    }
    case 'number-line':
      if (primary.value?.collection === 'paths') {
        if (store.isLocked(primary.value)) toast.info(t('对象已锁定，请先解锁'))
        else numbering.value = true
      }
      break
    case 'split-line':
      if (primary.value?.collection === 'paths') splitLine(primary.value.id)
      break
    case 'merge-lines':
      await mergeLines()
      break
    case 'reverse-line': {
      const target = primary.value
      if (target?.collection === 'paths') await store.perform(instance => instance.reversePath(target.id))
      break
    }
    case 'combine':
    case 'uncombine':
      if (selection.value.length) await store.editTool({ op: 'combine', targets: selection.value, combine: id === 'combine' })
      break
    case 'copy-objects': objectClipboard.copy(selection.value); break
    case 'paste-objects': await objectClipboard.pasteFromClipboard(point); break
    case 'paste-in-place': await objectClipboard.pasteFromClipboard(null); break
    case 'duplicate':
    case 'duplicate-here': {
      const targets = selection.value.filter(target => !store.isLocked(target))
      if (!targets.length || store.drawingCount.value) break
      const result = await store.editTool({ op: 'duplicate', targets, delta: id === 'duplicate-here' ? [0, 0] : [18, 18] })
      if (result?.length) store.select(result)
      break
    }
    case 'rotate':
      if (selection.value.length) {
        operationValue.value = '90'
        operationError.value = ''
        editDialog.value = { type: 'rotate', targets: [...selection.value] }
      }
      break
  }
}

async function routeEndpoint(side: 'start' | 'end', id: number) {
  if (toolboxPanel.value && !await toolboxPanel.value.switchTool('routes')) return
  panel.value = 'toolbox'
  if (mobile.value) { propertiesOpen.value = false; drawerOpen.value = true }
  toolboxPanel.value?.setRouteEndpoint(side, id)
}

function splitLine(id: number) {
  const instance = map.value
  const path = instance?.get({ collection: 'paths', id })
  if (!instance || !path) return
  if (store.isLocked({ collection: 'paths', id })) { toast.info(t('对象已锁定，请先解锁')); return }
  if (path.nodeIds.length < 3) { toast.info(t('线路至少需要 3 个节点才能拆分')); return }
  const options = new Map<string, SplitOption>()
  for (const { index, node } of lineNodes(instance, path)) {
    if (index === 0 || index === path.nodeIds.length - 1 || node.station !== true) continue
    const pos = index + 1
    const name = typeof node.name === 'string' && node.name.trim()
      ? node.name.trim()
      : t('未命名车站')
    const value = String(pos)
    options.set(value, { value, label: `${name} · ${t('第 {0} 个节点', pos)}`, nodeId: node.id })
  }
  const first = options.keys().next().value
  if (first === undefined) { toast.info(t('请选择线路中间的车站')); return }
  operationValue.value = first
  splitSearch.value = ''
  splitPage.value = 1
  const baseName = (path.name || t('新线路')).trim()
  splitName.value = `${baseName}（${t('后段')}）`
  operationError.value = ''
  editDialog.value = { type: 'split', id, options }
}

async function commitOperation() {
  const current = editDialog.value
  const number = Number(operationValue.value)
  if (!current || !operationValue.value.trim() || !Number.isFinite(number)) {
    operationError.value = t('请输入有效数值')
    return
  }
  if (current.type === 'split') {
    if (!current.options.has(String(number))) {
      operationError.value = t('请选择有效的起止节点')
      return
    }
    const result = await store.perform(map => map.splitPath(current.id, number - 1, splitName.value.trim()))
    if (result) editDialog.value = undefined
  } else {
    if (await store.rotateSelection(number, current.targets)) editDialog.value = undefined
  }
  if (editDialog.value) operationError.value = store.error.value
}

async function mergeLines() {
  const instance = map.value
  const targets = selection.value.filter(object => object.collection === 'paths')
  if (!instance || targets.length !== 2) { store.setError(t('请选择两条线路')); return }
  const [first, second] = targets.map(target => instance.get({ collection: 'paths', id: target.id }))
  if (!first || !second) return
  const joins = [first.nodeIds[0], first.nodeIds.at(-1)].filter((id): id is number =>
    id !== undefined && (id === second.nodeIds[0] || id === second.nodeIds.at(-1)),
  )
  if (!joins.length) { store.setError(t('两条线路需有共同端点')); return }
  if (!await confirm({
    title: t('合并线路'), description: t('合并将采用首选线路的名称、样式、分组和票价规则。继续？'), accept: t('合并'),
  })) return
  const result = await store.perform(current => current.mergePaths(first.id, second.id, joins[0]))
  if (result) store.select([{ collection: 'paths', id: first.id }])
}

async function openDocument(picked: File, handle?: LocalHandle) {
  const current = documentIsCurrent()
  if (!await canReplaceDocument() || !current()) return false
  store.error.value = ''
  let result = await store.open(picked, false, handle)
  if (!result && store.errorCode.value === 'NEWER_BUILD') {
    if (!await confirm({
      title: t('此文件由更新版本创建，继续打开？'), description: picked.name, accept: t('继续'),
    }) || !current()) { store.error.value = ''; return false }
    result = await store.open(picked, true, handle)
  }
  if (!result && current() && /\.railx$/i.test(picked.name)) result = await recoverRailxCommit(picked, true)
  if (!result && current() && !converter.value && store.error.value) toast.error(t('打开失败：{0}', store.error.value), 5000)
  return !!result
}

function documentIsCurrent() {
  const generation = store.generation.value
  const revision = info.value?.revision
  return () => generation === store.generation.value && revision === info.value?.revision
}

async function recoverRailxCommit(picked: File, damaged: boolean) {
  const instance = map.value
  if (!instance || loading.value || busy.value || saving.value) return false
  const current = documentIsCurrent()
  const commit = await instance.scanRailxRecovery(picked).catch(() => null)
  if (!current()) return false
  if (!commit) {
    if (!damaged) toast.warning(t('未找到可恢复的 RAILX 保存记录'))
    return false
  }
  const accepted = await confirm({
    title: t(damaged ? '文件已损坏，是否恢复最近一次有效保存？' : '恢复最近一次有效保存？'),
    description: `${commit.name || picked.name} (#${commit.sequence} · Build ${commit.build})`,
    accept: t('恢复'),
  })
  if (!accepted || !current()) {
    if (damaged && current()) store.error.value = ''
    return false
  }
  if (!damaged && (!await canReplaceDocument() || !current())) return false
  let result = await store.restoreDamagedFile(picked, commit.end)
  if (!result && store.errorCode.value === 'NEWER_BUILD') {
    if (!await confirm({ title: t('此文件由更新版本创建，继续打开？'), description: picked.name, accept: t('继续') })) {
      store.error.value = ''
      return false
    }
    if (!current()) return false
    result = await store.restoreDamagedFile(picked, commit.end, true)
  }
  if (result) toast.success(t(damaged
    ? '已从损坏文件恢复最近一次有效保存，请另存为新文件'
    : '已恢复最近一次有效保存，请另存为新文件'))
  else if (!damaged && current() && store.error.value) toast.error(t('打开失败：{0}', store.error.value))
  return !!result
}

async function recoverPicked(event: Event) {
  const element = event.target as HTMLInputElement
  const picked = element.files?.[0]
  element.value = ''
  if (picked) await recoverRailxCommit(picked, false)
}

async function openConverted(picked: File) {
  store.error.value = ''
  const opened = await openDocument(picked)
  if (!opened && store.error.value) throw new Error(store.error.value)
  return opened
}

async function openSelectedFile(picked: File, handle?: LocalHandle) {
  if (busy.value || loading.value || saving.value) return
  const current = documentIsCurrent()
  let external: boolean
  try { external = await isConvertibleMap(picked) }
  catch (reason) {
    if (current()) store.setError(reason)
    return
  }
  if (!current()) return
  if (!external) { await openDocument(picked, handle); return }
  if (converterUrl) converter.value = { url: converterUrl, input: picked }
  else toast.info(t('请通过 x2railx 转换此文件，再打开生成的 RAILX。'))
}

const converterOpener = converterUrl && location.hash === '#x2railx' ? window.opener as Window | null : null
let waitingForConversion = !!converterOpener
if (converterOpener) {
  history.replaceState(history.state, '', location.pathname + location.search)
  const stop = watch([map, loading], ([instance, isLoading]) => {
    if (!instance || isLoading) return
    stop()
    converterOpener.postMessage({ type: 'x2railx:ready:v1' }, externalConverter.origin)
  })
}
function receiveStandaloneConversion(event: MessageEvent) {
  if (!waitingForConversion || event.source !== converterOpener || event.origin !== externalConverter.origin) return
  const picked = convertedFile(event.data)
  if (!picked) return
  waitingForConversion = false
  window.removeEventListener('message', receiveStandaloneConversion)
  window.opener = null
  firstVisit.value = false
  guideOpen.value = false
  pendingRecovery.value = null
  void openDocument(picked)
}

async function openPicked(event: Event) {
  const element = event.target as HTMLInputElement
  const picked = element.files?.[0]
  element.value = ''
  if (picked) await openSelectedFile(picked)
}

async function openLinked() {
  const generation = store.generation.value
  try {
    const handle = await pickLinkedFile()
    const picked = await handle?.getFile()
    if (generation !== store.generation.value) return
    if (picked) await openSelectedFile(picked, handle)
    else file.value?.click()
  } catch (reason) {
    if (reason instanceof DOMException && ['SecurityError', 'NotSupportedError'].includes(reason.name)) file.value?.click()
    else store.setError(reason)
  }
}

async function saveLinked() {
  if (busy.value || saving.value) return
  const generation = store.generation.value
  try {
    const handle = await pickSaveFile(sanitizeFilename(store.name.value, 'railx'))
    if (handle && generation === store.generation.value) await store.save({ handle, conflict: resolveFileConflict })
  } catch (reason) { store.setError(reason) }
}

async function restoreLocal(record: RecoveryRecord) {
  recoveryError.value = ''
  if (!await canReplaceDocument()) return
  if (await store.acceptRecovery(record)) recoveryOpen.value = false
  else recoveryError.value = store.error.value
}

function allowFileDrop(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  event.dataTransfer.dropEffect = busy.value || loading.value || saving.value ? 'none' : 'copy'
}

async function dropFile(event: DragEvent) {
  const files = event.dataTransfer?.files
  const dropped = files?.[0]
  if (!dropped) return
  event.preventDefault()
  if (busy.value || loading.value || saving.value || hasModalDialog()) return
  if (store.drawingCount.value > 0) {
    toast.warning(t('请先完成或取消绘线'))
    return
  }
  if (files && files.length > 1) {
    toast.info(t('每次仅支持拖入一个文件，已使用第一个文件'))
  }
  if (/\.(railx|json|geojson|txt|cslmap|gz)$/i.test(dropped.name)) {
    await openSelectedFile(dropped)
  } else if (/\.(svg|png|jpe?g|webp)$/i.test(dropped.name) || dropped.type.startsWith('image/')) {
    if (!editing.value || !map.value) {
      toast.info(t('请切换到编辑模式后再拖入图片'))
      return
    }
    const instance = map.value
    const bounds = instance.element.getBoundingClientRect()
    const position = event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom
      ? instance.unproject([event.clientX - bounds.left, event.clientY - bounds.top]) : canvasCenter(instance)
    await addMedia(store, dropped, position, false)
  } else {
    toast.warning(t('不支持的文件格式：{0}', dropped.name))
  }
}

function openMedia(event: Event) {
  const element = event.target as HTMLInputElement
  const picked = element.files?.[0]
  const request = basemapRequest
  basemapRequest = undefined
  element.value = ''
  if (!picked || !request || !map.value) return
  if (!request.current()) { store.setError(t('项目已变化，请重新选择图片')); return }
  void addMedia(store, picked, canvasCenter(map.value), true, request.replace)
}

async function openSvgIcon(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const request = svgIconRequest
  svgIconRequest = undefined
  if (!file || !request || !editing.value) return
  try {
    if (file.size > 256 * 1024) throw new Error(t('SVG 文件不能超过 256 KiB'))
    const svg = await file.text()
    if (!editing.value || store.generation.value !== request.generation || info.value?.revision !== request.revision) {
      throw new Error(t('项目已变化，请重新选择 SVG'))
    }
    const targets = await store.editTool({
      op: 'importSvgIcon', name: file.name.replace(/\.svg$/i, ''), svg, replace: request.replace,
    })
    if (targets?.length) {
      const open = propertiesOpen.value
      store.setTool('select')
      store.select(targets)
      propertiesOpen.value = open
    }
  } catch (reason) { store.setError(reason) }
}

function basemapTarget(item: Annotation): ObjectRef<'annotations'> {
  return { collection: 'annotations', id: item.id }
}
function basemapLock(item: Annotation) {
  return store.setLocked(basemapTarget(item), item.locked === false)
}
function pickBasemap(replace?: number) {
  basemapRequest = { replace, current: documentIsCurrent() }
  mediaFile.value?.click()
}
async function removeBasemap(item: Annotation) {
  if (await confirm({ title: t('删除底图？'), description: item.name, accept: t('删除'), danger: true })) {
    await store.editTool({ op: 'deleteSelection', targets: [basemapTarget(item)] })
  }
}

function railPanel(id: Panel) {
  void action(id)
}

const bareKeys: Record<string, Tool> = {
  v: 'select', h: 'pan', b: 'box', l: 'line', g: 'shape', s: 'station', t: 'text', c: 'connect', n: 'node', i: 'media', p: 'brush',
}
function textTarget(event: Event) {
  return event.composedPath().some(target => target instanceof HTMLElement &&
    target.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))
}
function clipboardEvent(event: ClipboardEvent) {
  if (loading.value || event.defaultPrevented || textTarget(event) || hasModalDialog()) return
  if (event.type === 'copy') objectClipboard.nativeCopy(event)
  else objectClipboard.nativePaste(event)
}
function openStyleStore() {
  const url = embeddedStyleStoreUrl({ theme: resolvedTheme.value === 'dark' ? 'dark' : 'light', locale: locale.value })
  if (url) {
    stylePackageOperation.value = null
    styleStoreUrl.value = url
    return
  }
  const website = new URL(externalStyleStore)
  website.searchParams.set('lang', locale.value)
  website.searchParams.set('theme', resolvedTheme.value === 'dark' ? 'dark' : 'light')
  window.open(website.href, '_blank', 'noopener,noreferrer')
}
function handleStylePackage(mode: 'import' | 'export' | 'store') {
  if (mode === 'store') {
    openStyleStore()
    return
  }
  pendingStylePackageFile.value = undefined
  stylePackageOperation.value = mode
}
function installStorePackage(picked: File) {
  styleStoreUrl.value = undefined
  pendingStylePackageFile.value = picked
  stylePackageOperation.value = 'import'
}
function closeStylePackageDialog() {
  stylePackageOperation.value = null
  pendingStylePackageFile.value = undefined
}
function shortcuts(event: KeyboardEvent) {
  if (loading.value || event.defaultPrevented || event.isComposing || hasModalDialog()) return
  const key = event.key.toLowerCase()
  if (event.repeat && (key === 'escape' || key === 'delete' || key === 'backspace') && !textTarget(event)) {
    event.preventDefault()
    return
  }
  const typing = textTarget(event)
  if (converter.value || styleStoreUrl.value || confirmation.value || fileConflict.value || editDialog.value || about.value || help.value || guideOpen.value || numbering.value || partial.value || exportOperation.value || stylePackageOperation.value || basemapDialog.value || recoveryOpen.value || pendingRecovery.value) return
  if (palette.value) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      if (key === 'p' && event.shiftKey) {
        event.preventDefault()
        void action('commands')
      } else if (key === 'f' || key === 'k') {
        event.preventDefault()
        void action('search')
      }
    }
    return
  }
  if (event.key === 'Escape' && !typing) {
    if (mobile.value && propertiesOpen.value) propertiesOpen.value = false
    else if (drawerOpen.value) drawerOpen.value = false
    else return
    event.preventDefault()
    return
  }
  let command = ''
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    if (key === 'p' && event.shiftKey) command = 'commands'
    else if (key === 'f' || key === 'k') command = 'search'
    else if (key === 'h' && editing.value && !event.shiftKey) command = 'toolbox:replace'
    else if (key === 'o') command = 'open'
    else if (key === 's' && editing.value) command = 'save'
    else if (!typing && map.value && ['+', '=', '-', '0'].includes(key)) {
      if (key === '0') map.value.setZoom(1)
      else map.value.stepZoom(key !== '-')
      event.preventDefault()
      return
    }
    else if (!typing && editing.value) {
      if (key === 'z') command = event.shiftKey ? 'redo' : 'undo'
      else if (key === 'y') command = 'redo'
      else if (key === 'd') command = event.shiftKey ? 'duplicate-here' : 'duplicate'
      else if (key === 'a') command = 'select-all'
      else if (event.code === 'BracketRight' || key === ']' || key === '}') command = event.shiftKey ? 'stack-top' : 'stack-up'
      else if (event.code === 'BracketLeft' || key === '[' || key === '{') command = event.shiftKey ? 'stack-bottom' : 'stack-down'
    }
  } else if (!typing && !event.altKey) {
    if (key === 'f') { store.fitMap(); event.preventDefault(); return }
    if (['+', '=', '-'].includes(key)) { map.value?.stepZoom(key !== '-'); event.preventDefault(); return }
    if (editing.value) {
      if (['backspace', 'delete'].includes(key) && ((tool.value === 'line' && store.drawingCount.value > 0) || tool.value === 'connect')) {
        event.preventDefault()
        if (tool.value === 'line') store.undoDrawingPoint.value?.()
        else store.cancelDrawing.value?.()
        return
      }
      if (key === 'delete' || key === 'backspace') command = 'delete'
      else if (bareKeys[key]) command = 'tool:' + bareKeys[key]
    }
  }
  if (command) { event.preventDefault(); void action(command) }
}

function beforeUnload(event: BeforeUnloadEvent) {
  if (hasUnsavedWork.value) { event.preventDefault(); event.returnValue = '' }
}
function viewport() {
  mobile.value = widthMedia.matches
  landscape.value = landscapeMedia.matches
  sharedDock.value = compactDocks.matches
  viewportWidth.value = document.documentElement.clientWidth || window.innerWidth
  const visual = window.visualViewport
  const style = document.documentElement.style
  if (mobile.value && visual) {
    style.setProperty('--editor-visual-height', Math.floor(visual.height) + 'px')
    style.setProperty('--editor-visual-top', visual.offsetTop + 'px')
  } else {
    style.removeProperty('--editor-visual-height')
    style.removeProperty('--editor-visual-top')
  }
}
onMounted(() => {
  viewport()
  window.visualViewport?.addEventListener('resize', viewport)
  window.visualViewport?.addEventListener('scroll', viewport)
  window.addEventListener('resize', viewport)
  widthMedia.addEventListener('change', viewport)
  landscapeMedia.addEventListener('change', viewport)
  compactDocks.addEventListener('change', viewport)
  window.addEventListener('keydown', shortcuts)
  window.addEventListener('copy', clipboardEvent)
  window.addEventListener('paste', clipboardEvent)
  window.addEventListener('beforeunload', beforeUnload)
  window.addEventListener('dragover', allowFileDrop)
  window.addEventListener('drop', dropFile)
  if (converterOpener) window.addEventListener('message', receiveStandaloneConversion)
})
onBeforeUnmount(() => {
  clearTimeout(widthTimeout)
  settleConfirmation(false)
  settleFileConflict('cancel')
  window.visualViewport?.removeEventListener('resize', viewport)
  window.visualViewport?.removeEventListener('scroll', viewport)
  window.removeEventListener('resize', viewport)
  widthMedia.removeEventListener('change', viewport)
  landscapeMedia.removeEventListener('change', viewport)
  compactDocks.removeEventListener('change', viewport)
  window.removeEventListener('keydown', shortcuts)
  window.removeEventListener('copy', clipboardEvent)
  window.removeEventListener('paste', clipboardEvent)
  window.removeEventListener('beforeunload', beforeUnload)
  window.removeEventListener('dragover', allowFileDrop)
  window.removeEventListener('drop', dropFile)
  window.removeEventListener('message', receiveStandaloneConversion)
})
</script>

<template>
  <div ref="workspace" class="editor-workbench" :class="{ 'is-mobile': mobile, 'is-landscape': landscape, 'has-mobile-dock': mobile && editing }">
    <VlPushDrawer class="editor-push-drawer" v-model:open="drawerOpen" :right-open="mobile && landscape && inspectorVisible"
      :disabled="!mobile || !editing" ignore-selector="button,input,textarea,select,label,[role=menu],.drawer-content,.workspace-panel,.map-host"
      :drawer-width="drawerWidth" :right-drawer-width="288" :scrim-opacity="0.12"
      contained :aria-label="t('工具')" :right-aria-label="t('属性')"
      @update:right-open="propertiesOpen = $event">
      <template #drawer>
        <div class="drawer-content" :inert="!mobile || !drawerOpen">
          <VlPanel v-if="mobile && !panel" class="mobile-tools-panel" :title="t('编辑工具')" header-border>
            <template #header-right>
              <VlIconButton icon="close" :title="t('关闭')" :aria-label="t('关闭')" surface="transparent" @click="drawerOpen = false" />
            </template>
            <ToolRail :store="store" mobile @tool="activateTool" />
          </VlPanel>
          <div ref="drawerHost" class="panel-host" v-show="panel"></div>
        </div>
      </template>
      <template #right-drawer>
        <div ref="landscapeHost" class="panel-host" :inert="!mobile || !landscape || !inspectorVisible"></div>
      </template>
      <VlWorkbenchShell :has-left="!mobile" :has-right="!mobile" :left-visible="!mobile && (sideContent('left') || sideAuxiliary('left') || sideInspector('left'))"
        :right-visible="!mobile && (sideContent('right') || sideAuxiliary('right') || sideInspector('right'))" v-model:left-width="leftWidth" v-model:right-width="rightWidth">
        <template #titlebar><TopBar :store="store" :mobile="mobile" :search-open="palette === 'search'" :export-preferences="exportPreferences" @action="action" @about="aboutTab = 'settings'; about = true" /></template>
        <template #activity><ToolRail v-if="!mobile && editing" :store="store" :content-open="contentVisible" @tool="activateTool" @panel="railPanel" @help="help = true" @preferences="aboutTab = 'settings'; about = true" /></template>
        <template #left>
          <div class="panel-column">
            <div ref="leftContent" v-show="sideContent('left')" class="panel-host"></div>
            <div ref="leftAuxiliary" v-show="sideAuxiliary('left')" class="panel-host"></div>
            <div ref="leftInspector" v-show="sideInspector('left')" class="panel-host"></div>
          </div>
        </template>
        <template #center><CanvasStage :store="store" :mobile="mobile" @action="action" @route-endpoint="routeEndpoint" /></template>
        <template #right>
          <div class="panel-column">
            <div ref="rightContent" v-show="sideContent('right')" class="panel-host"></div>
            <div ref="rightAuxiliary" v-show="sideAuxiliary('right')" class="panel-host"></div>
            <div ref="rightInspector" v-show="sideInspector('right')" class="panel-host"></div>
          </div>
        </template>
        <template #statusbar v-if="!mobile">
          <VlStatusBar brand="Railability">
            <template #left>
              <div class="status-items">
                <span>{{ loading ? t('正在加载地图…') : editing ? t(toolItems.find(item => item.id === tool)?.label ?? (tool === 'box' ? '框选' : '拖动视图')) : t('浏览模式') }}</span>
                <VlDivider v-if="editing && !loading" class="status-sep" orientation="vertical" />
                <span v-if="editing && !loading">{{ t('绘制图层') }} · {{ store.activeLayerName.value }}</span>
                <VlDivider v-if="editing && !loading" class="status-sep" orientation="vertical" />
                <span v-if="editing && !loading">
                  <template v-if="primaryLabel">{{ primaryLabel }}<template v-if="store.primary.value && store.isLocked(store.primary.value)"> · {{ t('已锁定') }}</template></template>
                  <template v-else-if="selection.length > 1">{{ t('所选对象') }} · {{ selection.length }}</template>
                  <template v-else-if="store.pickedInterval.value">{{ t('节点区间') }}</template>
                  <template v-else>{{ t('未选择对象') }}</template>
                </span>
                <VlDivider v-if="store.autosaveStatus.value" class="status-sep" orientation="vertical" />
                <span v-if="store.autosaveStatus.value" role="status">{{ store.autosaveStatus.value }}</span>
                <VlDivider v-if="editing && !loading" class="status-sep status-hint-sep" orientation="vertical" />
                <span v-if="editing && !loading" class="status-hint" :title="t(toolHints[tool])">{{ t(toolHints[tool]) }}</span>
              </div>
            </template>
            <template v-if="editing || store.developer.value" #right>
              <div class="status-items"><span ref="coordinates"></span></div>
            </template>
          </VlStatusBar>
        </template>
      </VlWorkbenchShell>
    </VlPushDrawer>
    <div v-if="mobile && editing" class="editor-mobile-footer" :style="{ backgroundColor: store.canvasBackground.value }">
      <VlBottomDock class="editor-mobile-dock" :class="{ 'has-open-drawer': drawerOpen || propertiesOpen }" variant="capsule" width="min(360px, calc(100vw - 12px))" contained
        :items="dockItems" :model-value="propertiesOpen ? 'properties' : drawerOpen ? panel ?? 'tools' : ''" :aria-label="t('编辑工具')" @update:model-value="showDock" />
    </div>
    <VlToast position="top" />
    <Transition name="vl-fade">
      <div v-if="mobile && !landscape" v-show="inspectorVisible" :inert="!inspectorVisible" class="editor-sheet">
        <VlDockSheet v-model:detent="detent" :title="mobileSheetTitle" :aria-label="t('属性')" icon="sliders" floating contained
          :dock-height="52" :half-ratio=".44" :full-ratio=".86">
          <template #dock-right>
            <VlIconButton v-if="selection.length || store.pickedInterval.value" icon="rail-locate" :title="t('定位')" :aria-label="t('定位')" surface="transparent" @click="store.fitSelection()" />
            <VlIconButton icon="close" :title="t('关闭')" :aria-label="t('关闭')" surface="transparent" @click="propertiesOpen = false" />
          </template>
          <div ref="sheetHost" class="panel-host"></div>
        </VlDockSheet>
      </div>
    </Transition>
    <div ref="floatHost" class="panel-float-layer">
      <div ref="dockPreview" class="panel-dock-preview" aria-hidden="true" hidden></div>
    </div>
    <Teleport :to="contentTarget" :disabled="contentTarget === 'body'">
      <div :ref="element => rememberWindow('content', element)" v-show="contentVisible && contentTarget !== 'body'" class="workspace-panel"
        :data-dock="mobile ? 'mobile' : contentFloating ? 'float' : contentDock"
        :class="{ 'panel-front': front === 'content', 'panel-moving': moving === 'content' }" :style="contentFloating ? panelLayout.style('content') : undefined"
        @pointerdown="panelPointer($event, 'content', contentDock)" @focusin="front = 'content'">
        <ContentPanel :store="store" :visible="contentVisible" :mobile="mobile" :reveal-selection="mobile && drawerOpen && panel === 'content'"
          @close="closePanel('content')" @action="action" @focus-map="drawerOpen = false">
          <template v-if="layoutEnabled" #layout>
            <PanelLayoutButtons :dock="contentDock" @dock="panelLayout.dock('content', $event)" @reset="panelLayout.reset" @nudge="panelLayout.nudge($event, 'content')" />
          </template>
        </ContentPanel>
        <VlButton v-if="contentFloating && moving !== 'content'" class="panel-resize" shape="rect" size="xs" icon="rail-panel-resize"
          :title="t('调整面板大小')" :aria-label="t('调整面板大小')"
          @pointerdown.stop="panelLayout.begin($event, 'content', 'resize', 'float')" @keydown="panelLayout.nudge($event, 'content', true)" />
      </div>
    </Teleport>
    <Teleport :to="auxiliaryTarget" :disabled="auxiliaryTarget === 'body'">
      <div v-show="auxiliaryVisible && auxiliaryTarget !== 'body'" class="panel-stack">
        <Transition :name="panelTransition">
          <LayersPanel v-show="panel === 'layers'" :inert="panel !== 'layers'" :store="store" :visible="auxiliaryVisible && panel === 'layers'" @close="closePanel('layers')" @action="action" />
        </Transition>
        <Transition :name="panelTransition">
          <ToolboxPanel ref="toolboxPanel" v-show="panel === 'toolbox'" :inert="panel !== 'toolbox'"
            :store="store" :visible="auxiliaryVisible && panel === 'toolbox'" @close="closePanel('toolbox')" @focus-map="drawerOpen = false" />
        </Transition>
        <Transition :name="panelTransition">
          <AiPanel v-if="mountAi" v-show="panel === 'ai'" :inert="panel !== 'ai'"
            :store="store" :visible="auxiliaryVisible && panel === 'ai'" @close="closePanel('ai')" />
        </Transition>
      </div>
    </Teleport>
    <StyleEditorPanel v-if="mountStyles" ref="stylePanel" :store="store" :visible="editing && panel === 'styles'" @close="closePanel('styles')"
      @package="handleStylePackage" />
    <Teleport :to="inspectorTarget" :disabled="inspectorTarget === 'body'">
      <div :ref="element => rememberWindow('inspector', element)" v-show="(inspectorVisible || mobile && !landscape) && inspectorTarget !== 'body'"
        class="workspace-panel" :data-dock="mobile ? 'mobile' : inspectorFloating ? 'float' : inspectorDock"
        :class="{ 'panel-front': front === 'inspector', 'panel-moving': moving === 'inspector' }" :style="inspectorFloating ? panelLayout.style('inspector') : undefined"
        @pointerdown="panelPointer($event, 'inspector', inspectorDock)" @focusin="front = 'inspector'">
        <InspectorPanel :store="store" :visible="inspectorVisible" :embedded="mobile && !landscape" :closable="mobile" @action="action">
          <template v-if="layoutEnabled" #layout>
            <PanelLayoutButtons :dock="inspectorDock" @dock="panelLayout.dock('inspector', $event)" @reset="panelLayout.reset" @nudge="panelLayout.nudge($event, 'inspector')" />
          </template>
        </InspectorPanel>
        <VlButton v-if="inspectorFloating && moving !== 'inspector'" class="panel-resize" shape="rect" size="xs" icon="rail-panel-resize"
          :title="t('调整面板大小')" :aria-label="t('调整面板大小')"
          @pointerdown.stop="panelLayout.begin($event, 'inspector', 'resize', 'float')" @keydown="panelLayout.nudge($event, 'inspector', true)" />
      </div>
    </Teleport>
    <input ref="file" data-testid="open-project" type="file" accept=".railx,.json,.geojson,.txt,.cslmap,.gz" hidden @change="openPicked">
    <input ref="recoveryFile" type="file" accept=".railx" hidden @change="recoverPicked">
    <input ref="mediaFile" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="openMedia">
    <input ref="svgIconFile" data-testid="svg-icon-upload" type="file" accept=".svg,image/svg+xml" hidden @change="openSvgIcon">
    <CommandPalette v-model="palette" :store="store" :actions="commandItems" @action="action" />
    <AboutDialog v-if="mountAbout" v-model="about" :store="store" :initial-tab="aboutTab" />
    <CommunityPublishDialog v-if="community" v-model="publishDialog" :store="store" />
    <EditorDialog
      v-if="community && store.remixSource.value"
      :open="remixConfirmOpen"
      :title="t('确认保存为改编作品')"
      :description="`${t('改编自')} #${store.remixSource.value.id} · ${store.remixSource.value.title}`"
      width="480px"
      @close="remixConfirmOpen = false"
    >
      <div class="field-stack">
        <VlAlert tone="info">
          {{ t('改编的目的是在原作品基础上继续创作发展，请勿直接搬运或抄袭。保存后将在「我的作品」中创建新草稿并自动标注改编来源。') }}
        </VlAlert>
        <p v-if="store.remixSource.value.terms" class="inline-hint" style="white-space:pre-wrap;overflow-wrap:anywhere">{{ store.remixSource.value.terms }}</p>
        <VlInput v-model="remixTitle" :label="t('改编作品名称')" :hint="t('最多 20 字')" :maxlength="20" :disabled="saving" />
        <VlCheckbox v-model="remixAgreed" :label="t('我已做出实质性改编，并尊重原作者署名')" :disabled="saving" />
        <VlAlert v-if="store.error.value" tone="danger" role="alert">{{ store.error.value }}</VlAlert>
      </div>
      <template #footer>
        <VlButton :disabled="saving" @click="remixConfirmOpen = false">{{ t('取消') }}</VlButton>
        <VlButton variant="primary" :loading="saving" :disabled="saving || !remixAgreed || !remixTitle.trim()" @click="confirmRemixSave">
          {{ t('确认保存改编') }}
        </VlButton>
      </template>
    </EditorDialog>
    <HelpDialog v-model="help" @guide="guideOpen = true" />
    <EditorGuide v-model="guideOpen" v-model:practicing="guidePractice" :mobile="mobile" />
    <NumberingDialog v-if="mountNumbering" v-model="numbering" :store="store" />
    <PartialProjectDialog v-if="mountPartial" :store="store" :operation="partial" @close="partial = null" />
    <PrintDialog v-if="mountPrint" :store="store" :operation="exportOperation" :preferences="exportPreferences" @close="exportOperation = null" />
    <StylePackageDialog v-if="mountStylePackage" :store="store" :mode="stylePackageOperation" :initial-file="pendingStylePackageFile"
      @close="closeStylePackageDialog" @open-store="openStyleStore" />
    <StyleStoreDialog v-if="styleStoreUrl" :url="styleStoreUrl" :theme="resolvedTheme === 'dark' ? 'dark' : 'light'"
      @close="styleStoreUrl = undefined" @install="installStorePackage" />
    <RecoveryDialog v-if="mountRecovery" v-model="recoveryOpen" :busy="busy || saving" :restore-error="recoveryError" @restore="restoreLocal" />
    <ConverterDialog v-if="converter" :url="converter.url" :input="converter.input" :open-file="openConverted" @close="converter = undefined" />
    <EditorDialog v-if="confirmation" :open="true" :title="confirmation.title" :description="confirmation.description"
      :close-on-backdrop="false" @close="settleConfirmation(false)">
      <template #footer>
        <VlButton autofocus @click="settleConfirmation(false)">{{ t('取消') }}</VlButton>
        <VlButton :variant="confirmation.danger ? 'danger' : 'primary'" @click="settleConfirmation(true)">{{ confirmation.accept || t('确认') }}</VlButton>
      </template>
    </EditorDialog>
    <EditorDialog v-if="fileConflict" :open="true" :title="t('本地文件已变化')" :description="t('“{0}”已被其他窗口或程序修改。覆盖会替换磁盘上的内容。', fileConflict.name)"
      :close-on-backdrop="false" @close="settleFileConflict('cancel')">
      <template #footer>
        <VlButton @click="settleFileConflict('cancel')">{{ t('取消') }}</VlButton>
        <VlButton @click="settleFileConflict('copy')">{{ t('下载副本') }}</VlButton>
        <VlButton variant="danger" @click="settleFileConflict('overwrite')">{{ t('覆盖文件') }}</VlButton>
      </template>
    </EditorDialog>
    <EditorDialog :open="!!pendingRecovery && !loading" :title="t('恢复自动保存的地图？')" :description="pendingRecovery?.name" @close="pendingRecovery = null">
      <p v-if="pendingRecovery" class="inline-hint">
        {{ new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(pendingRecovery.savedAt) }}
        · {{ pendingRecovery.blob.size >= 1024 * 1024 ? (pendingRecovery.blob.size / (1024 * 1024)).toFixed(2) + ' MB' : Math.max(1, Math.round(pendingRecovery.blob.size / 1024)) + ' KB' }}
      </p>
      <VlAlert v-if="store.error.value" tone="danger" role="alert">{{ store.error.value }}</VlAlert>
      <template #footer>
        <VlButton @click="store.discardRecovery">{{ t('放弃快照') }}</VlButton>
        <VlButton v-if="pendingRecovery" @click="downloadBlob(pendingRecovery.blob, sanitizeFilename(pendingRecovery.name + '-' + t('恢复副本'), 'railx'))">{{ t('下载副本') }}</VlButton>
        <VlButton @click="pendingRecovery = null; recoveryOpen = true">{{ t('查看全部副本') }}</VlButton>
        <VlButton variant="primary" :disabled="busy" @click="store.acceptRecovery()">{{ t('恢复') }}</VlButton>
      </template>
    </EditorDialog>
    <EditorDialog :open="!!editDialog" :title="t(editDialog?.type === 'split' ? '拆分线路' : '旋转所选对象')" @close="editDialog = undefined">
      <form class="field-stack" @submit.prevent="commitOperation">
        <template v-if="editDialog?.type === 'split'">
          <VlInput v-if="editDialog.options.size > splitPageSize" v-model="splitSearch" :label="t('搜索名称或 ID')" clearable
            @keydown.enter="event => { if (!event.isComposing) event.preventDefault() }" />
          <VlSelect v-model="operationValue" :label="t('拆分位置')" :options="splitPageOptions" :error="operationError" />
          <VlPagination v-if="splitPages > 1" v-model:page="splitPage" :total-pages="splitPages" :max-visible="3" />
          <VlEmptyState v-if="!filteredSplitOptions.length" compact :title="t('没有匹配对象')" />
        </template>
        <VlInput v-else v-model="operationValue" :label="t('旋转角度')"
          :error="operationError" inputmode="decimal" autofocus />
        <VlInput v-if="editDialog?.type === 'split'" v-model="splitName" :label="t('新线路名称')" maxlength="120" />
        <button type="submit" hidden></button>
      </form>
      <template #footer>
        <VlButton @click="editDialog = undefined">{{ t('取消') }}</VlButton>
        <VlButton variant="primary" :disabled="busy" @click="commitOperation">{{ t('应用') }}</VlButton>
      </template>
    </EditorDialog>
    <EditorDialog :open="basemapDialog" :title="t('底图管理')" @close="basemapDialog = false">
      <div class="field-stack">
        <VlButton variant="primary" icon="plus" @click="action('add-basemap')">{{ t('添加底图') }}</VlButton>
        <VlEmptyState v-if="!basemaps.length" compact :title="t('还没有底图')" />
        <div v-for="item in basemaps" :key="item.id" class="outline-row">
          <VlButton shape="rect" size="sm" class="outline-name"
            @click="store.locate(basemapTarget(item)); basemapDialog = false; propertiesOpen = true">{{ objectLabel(item, 'annotations') }}</VlButton>
          <VlIconButton size="sm" morph-on-hover :icon="item.locked === false ? 'rail-unlock' : 'rail-lock'"
            :title="t(item.locked === false ? '锁定' : '解锁')" :aria-label="t(item.locked === false ? '锁定' : '解锁')" :disabled="busy" @click="basemapLock(item)" />
          <VlButton size="sm" :disabled="store.isLocked(basemapTarget(item)) || busy" @click="pickBasemap(item.id)">{{ t('替换') }}</VlButton>
          <VlButton size="sm" variant="danger" :disabled="store.isLocked(basemapTarget(item)) || busy" @click="removeBasemap(item)">{{ t('删除') }}</VlButton>
        </div>
      </div>
    </EditorDialog>
  </div>
</template>
