<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VlAlert, VlBadge, VlButton, VlCheckbox, VlDivider, VlInput, VlProgress, VlSelect, VlSlider, VlSwitch } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import ExportDisclaimerDialog from '@/components/dialogs/ExportDisclaimerDialog.vue'
import type { EditorImageOptions } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { exportDisclaimerSeen, markExportDisclaimerSeen, type ExportDisclaimerKind } from '@/core/exportDisclaimer'
import { imageExportBounds, validPngScale, type ImageExportPreferences } from '@/core/imageExport'
import { t } from '@/core/i18n'
import { options } from '@/core/labels'
import { createPdfSession, printScale, type PdfProgress, type PrintLayout } from '@/core/pdfExport'
import { downloadBlob, sanitizeFilename } from '@/core/storage'

export type ExportAction = 'export-png' | 'export-svg' | 'export-selection' | 'export-region' | 'print'

const { store, operation, preferences } = defineProps<{ store: EditorStore; operation: ExportAction | null; preferences: ImageExportPreferences }>()
const emit = defineEmits<{ close: [] }>()
const { basemap, legend, scale, recommendation } = preferences
const page = ref('A4')
const orientation = ref('portrait')
const margin = ref('10')
const marginSlider = ref(10)
const columns = ref('1')
const rows = ref('1')
const heading = ref('')
const sizes: Record<string, [number, number]> = { A5: [148, 210], A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189], Letter: [216, 279] }
const layout = computed<PrintLayout | null>(() => {
  const dimensions = sizes[page.value]
  const [w, h] = orientation.value === 'landscape' ? [...dimensions].reverse() : dimensions
  const pad = Number(margin.value)
  const x = Number(columns.value)
  const y = Number(rows.value)
  const width = w - 2 * pad
  const title = heading.value.trim()
  const headingHeight = title ? 10 : 0
  const height = h - 2 * pad - headingHeight - 6
  if (!margin.value.trim() || !Number.isFinite(pad) || pad < 0 || pad > 50 || width <= 0 || height <= 0 ||
    !Number.isInteger(x) || x < 1 || x > 10 || !Number.isInteger(y) || y < 1 || y > 10) return null
  return { x, y, width, height, pad, w, h, title, heading: headingHeight }
})
const error = ref('')
const notice = ref('')
const noticeWarning = ref(false)
const disclaimerAccepted = ref(false)
const disclaimerDialogOpen = ref(false)
const disclaimerKind = ref<ExportDisclaimerKind>('image')
const pendingVector = ref<boolean | null>(null)
const running = ref<'image' | 'print' | 'pdf' | null>(null)
const showCheckbox = computed(() => operation === 'print'
  ? (exportDisclaimerSeen.image || exportDisclaimerSeen.pdf)
  : exportDisclaimerSeen.image)
const progress = ref<PdfProgress>()
const pngProgress = ref<number>()
const format = computed(() => operation === 'export-svg' || operation === 'print' ? 'svg' : 'png')
const scope = computed(() => operation === 'export-region' ? 'region' : operation === 'export-selection' ? 'selection' : 'map')
const scopeAvailable = computed(() => scope.value === 'map' ||
  (scope.value === 'selection' ? store.selection.value.length > 0 : !!store.region.value))
const exportBounds = computed(() => operation && store.info.value ? imageExportBounds(store, scope.value) : null)
const title = computed(() => t({
  'export-png': '导出 PNG', 'export-svg': '导出 SVG', 'export-selection': '导出所选对象',
  'export-region': '导出框选区域', print: '印刷排版 / PDF',
}[operation || 'export-png']))
let controller: AbortController | undefined
const pdfSession = createPdfSession()

watch(() => operation, value => {
  controller?.abort()
  running.value = null
  progress.value = undefined
  if (!value) { pdfSession.dispose(); disclaimerDialogOpen.value = false; pendingVector.value = null; return }
  error.value = ''
  notice.value = ''
  disclaimerAccepted.value = false
  disclaimerDialogOpen.value = false
  pendingVector.value = null
}, { immediate: true })
watch(exportBounds, bounds => { if (operation) preferences.recommend(bounds) }, { immediate: true })

const invalidMargin = computed(() => margin.value.trim() === '' || !Number.isFinite(Number(margin.value)) || Number(margin.value) < 0 || Number(margin.value) > 50)
watch([store.generation, () => store.info.value?.revision], () => {
  controller?.abort()
  pdfSession.dispose()
})
const invalidPagination = (value: string) => value.trim() === '' || !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 10
watch(margin, value => { if (!invalidMargin.value) marginSlider.value = Number(value) })

function close() {
  controller?.abort()
  pdfSession.dispose()
  disclaimerDialogOpen.value = false
  pendingVector.value = null
  emit('close')
}
function openDisclaimerPreview() {
  pendingVector.value = null
  disclaimerKind.value = operation === 'print' ? 'pdf' : 'image'
  disclaimerDialogOpen.value = true
}
function closeDisclaimerDialog() {
  disclaimerDialogOpen.value = false
  pendingVector.value = null
}
function confirmDisclaimerDialog() {
  markExportDisclaimerSeen(disclaimerKind.value)
  disclaimerAccepted.value = true
  disclaimerDialogOpen.value = false
  const vector = pendingVector.value
  pendingVector.value = null
  if (vector !== null) void generate(vector)
}
function requestGenerate(vector = false) {
  const plan = operation === 'print' ? layout.value : null
  if (!store.map.value || !operation || !scopeAvailable.value || running.value || (operation === 'print' && !plan)) return
  if (format.value === 'png' && !validPngScale(scale.value)) {
    error.value = t('请输入有效的 PNG 倍率')
    return
  }
  const kind: ExportDisclaimerKind = vector ? 'pdf' : 'image'
  if (!exportDisclaimerSeen[kind]) {
    disclaimerKind.value = kind
    pendingVector.value = vector
    disclaimerDialogOpen.value = true
    return
  }
  if (!disclaimerAccepted.value) return
  void generate(vector)
}
function stop() {
  controller?.abort()
  notice.value = t('已停止导出')
}
onBeforeUnmount(() => { controller?.abort(); pdfSession.dispose() })

function sliceSvgTile(svgText: string, vx: number, vy: number, vw: number, vh: number, mmW: number, mmH: number) {
  const patched = svgText.replace(/<svg\b[^>]*>/, tag => {
    const cleaned = tag
      .replace(/\sviewBox="[^"]*"/i, '')
      .replace(/\swidth="[^"]*"/i, '')
      .replace(/\sheight="[^"]*"/i, '')
    return cleaned.replace(/>$/, ` viewBox="${vx} ${vy} ${vw} ${vh}" width="${mmW}mm" height="${mmH}mm">`)
  })
  return URL.createObjectURL(new Blob([patched], { type: 'image/svg+xml' }))
}

async function print(blob: Blob, plan: PrintLayout, signal: AbortSignal) {
  const url = URL.createObjectURL(blob)
  const urls = [url]
  let iframe: HTMLIFrameElement | undefined
  const done = () => { for (const item of urls) URL.revokeObjectURL(item); iframe?.remove() }
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    signal.throwIfAborted()
    const scale = printScale(plan, image.naturalWidth, image.naturalHeight)
    if (!image.naturalWidth || !image.naturalHeight || !Number.isFinite(scale) || scale <= 0) {
      throw new Error(t('打印预览图像尺寸无效'))
    }
    const canSliceSvg = blob.type.includes('svg') && plan.x * plan.y > 1
    const svgText = canSliceSvg ? await blob.text() : ''
    signal.throwIfAborted()
    const vbMatch = svgText.match(/\bviewBox="([\d.eE+-]+)[,\s]+([\d.eE+-]+)[,\s]+([\d.eE+-]+)[,\s]+([\d.eE+-]+)"/i)
    const vb = vbMatch ? vbMatch.slice(1, 5).map(Number) as [number, number, number, number] : null
    iframe = document.createElement('iframe')
    iframe.className = 'print-frame'
    iframe.title = t('印刷排版 / PDF')
    document.body.append(iframe)
    const doc = iframe.contentDocument!
    const styles = doc.createElement('style')
    styles.textContent = `@page{size:${plan.w}mm ${plan.h}mm;margin:${plan.pad}mm}
      body{margin:0;font:12pt system-ui}section{break-after:page}section:last-child{break-after:auto}
      h1{margin:0;height:10mm;font-size:12pt;overflow:hidden}
      .tile{position:relative;overflow:hidden;width:${plan.width}mm;height:${plan.height}mm}
      footer{height:6mm;font-size:9pt;line-height:6mm}
      img{position:absolute;max-width:none}`
    doc.head.append(styles)
    const ready: Promise<void>[] = []
    for (let row = 0; row < plan.y; row++) for (let column = 0; column < plan.x; column++) {
      const sheet = doc.createElement('section')
      if (plan.title) {
        const title = doc.createElement('h1')
        title.textContent = plan.title
        sheet.append(title)
      }
      const tile = doc.createElement('div')
      tile.className = 'tile'
      const part = doc.createElement('img')
      if (vb && vb[2] > 0 && vb[3] > 0) {
        const unitX = vb[2] / (image.naturalWidth * scale)
        const unitY = vb[3] / (image.naturalHeight * scale)
        const tileUrl = sliceSvgTile(
          svgText,
          vb[0] + column * plan.width * unitX,
          vb[1] + row * plan.height * unitY,
          plan.width * unitX,
          plan.height * unitY,
          plan.width,
          plan.height,
        )
        urls.push(tileUrl)
        part.src = tileUrl
        part.style.width = plan.width + 'mm'
        part.style.height = plan.height + 'mm'
        part.style.left = '0'
        part.style.top = '0'
      } else {
        part.src = url
        part.style.width = image.naturalWidth * scale + 'mm'
        part.style.height = image.naturalHeight * scale + 'mm'
        part.style.left = -column * plan.width + 'mm'
        part.style.top = -row * plan.height + 'mm'
      }
      tile.append(part)
      const footer = doc.createElement('footer')
      footer.textContent = (row * plan.x + column + 1) + ' / ' + (plan.x * plan.y)
      sheet.append(tile, footer)
      doc.body.append(sheet)
      ready.push(part.decode())
    }
    await Promise.all(ready)
    signal.throwIfAborted()
    iframe.contentWindow?.addEventListener('afterprint', done, { once: true })
    iframe.contentWindow?.print()
    setTimeout(done, 300_000)
  } catch (reason) { done(); throw reason }
}

async function generate(vector = false) {
  const instance = store.map.value
  const factor = Number(scale.value)
  const plan = operation === 'print' ? layout.value : null
  if (!instance || !operation || !scopeAvailable.value || !disclaimerAccepted.value || running.value || (operation === 'print' && !plan)) return
  if (format.value === 'png' && !validPngScale(scale.value)) {
    error.value = t('请输入有效的 PNG 倍率')
    return
  }
  const options: EditorImageOptions = {
    format: format.value, scale: format.value === 'png' ? factor : 1,
    cropToContent: operation === 'export-png' || operation === 'export-svg',
    projected: format.value === 'png' && store.canvasPreferences.value.export25dPng && instance.getProjection() === '2.5d',
    targets: operation === 'export-selection' ? [...store.selection.value] : undefined,
    bounds: operation === 'export-region' ? store.region.value ?? undefined : undefined, basemap: basemap.value, legend: legend.value && operation !== 'export-region',
  }
  const fileName = sanitizeFilename(store.name.value, vector ? 'pdf' : options.format)
  const current = new AbortController()
  controller = current
  const { signal } = current
  running.value = vector ? 'pdf' : plan ? 'print' : 'image'
  error.value = ''
  notice.value = ''
  progress.value = undefined
  pngProgress.value = undefined
  try {
    if (vector && plan) {
      const sceneKey = JSON.stringify([
        store.generation.value, store.info.value?.revision, basemap.value, legend.value,
        options.targets, options.bounds,
      ])
      const result = await pdfSession.encode(
        sceneKey,
        () => instance.exportVectorScene(options, signal),
        plan,
        signal,
        status => { if (!signal.aborted) progress.value = status },
      )
      signal.throwIfAborted()
      downloadBlob(result.blob, fileName)
      const missing = result.warning?.missingGlyphs
      noticeWarning.value = !!missing?.length
      notice.value = missing?.length
        ? t('PDF 已下载，以下字符缺少字形：{0}', missing.slice(0, 12).join(' '))
        : t('PDF 已下载')
    } else {
      const blob = await instance.exportImage(options, signal, percent => { if (!signal.aborted) pngProgress.value = percent })
      signal.throwIfAborted()
      if (plan) await print(blob, plan, signal)
      else downloadBlob(blob, fileName)
    }
    if (!plan) close()
  } catch (reason) {
    if (!signal.aborted) error.value = reason instanceof Error && reason.name === 'PdfFontError'
      ? t('PDF 字形加载失败，请重试。') + ' ' + reason.message
      : reason instanceof Error ? reason.message : String(reason)
  } finally {
    if (controller === current) running.value = null
  }
}
</script>

<template>
  <EditorDialog :open="operation !== null" :title="title" @close="close">
    <div class="field-stack">
      <template v-if="format === 'png'">
        <VlInput :model-value="scale" :label="t('PNG 倍率')" inputmode="decimal" :disabled="!!running" :hint="t('倍率范围：0.25～4')"
          :error="scale && !validPngScale(scale) ? t('请输入有效的 PNG 倍率') : ''" @update:model-value="preferences.setScale" />
        <div class="button-row">
          <VlButton v-for="preset in ['0.5', '1', '2', '3', '4']" :key="preset" size="xs" :active="scale === preset" :disabled="!!running"
            @click="preferences.setScale(preset)">{{ preset }}×</VlButton>
        </div>
        <VlButton size="sm" :disabled="!!running"
          @click="preferences.recommend(exportBounds, true)">{{ t('使用推荐倍率') }} · {{ recommendation }}×</VlButton>
      </template>
      <template v-if="operation === 'print'">
        <div class="print-fields">
          <VlSelect v-model="page" :label="t('纸张')" :disabled="!!running" :options="Object.keys(sizes).map(size => ({ value: size, label: size }))" />
          <VlSelect v-model="orientation" :label="t('方向')" :disabled="!!running" :options="options([['portrait', '纵向'], ['landscape', '横向']])" />
        </div>
        <VlInput v-model="heading" :label="t('打印标题')" :disabled="!!running" maxlength="120" />
        <div class="print-margin">
          <VlInput v-model="margin" :label="t('页边距（毫米）')" :disabled="!!running" type="number" min="0" max="50" step="any"
            :error="invalidMargin ? t('请输入 0～50 的数字') : ''" />
          <VlSlider class="compact-slider print-margin-slider" :max="50" :model-value="marginSlider" :label="t('页边距滑杆')"
            :show-value="false" :disabled="!!running" @update:model-value="margin = String($event)" />
        </div>
        <div class="print-fields">
          <VlInput v-model="columns" :label="t('横向页数')" :disabled="!!running" type="number" min="1" max="10"
            :error="invalidPagination(columns) ? t('请输入 1～10 的整数') : ''" />
          <VlInput v-model="rows" :label="t('纵向页数')" :disabled="!!running" type="number" min="1" max="10"
            :error="invalidPagination(rows) ? t('请输入 1～10 的整数') : ''" />
        </div>
        <VlBadge v-if="layout" tone="neutral">{{ t('页数') }} · {{ layout.x * layout.y }}</VlBadge>
      </template>
      <VlSwitch v-model="basemap" :label="t('包含底图')" :disabled="!!running" />
      <VlSwitch v-if="operation !== 'export-region'" v-model="legend" :label="t('包含图例')" :disabled="!!running" />
      <VlDivider spacing="sm" />
      <div class="export-disclaimer-row">
        <VlCheckbox v-if="showCheckbox" v-model="disclaimerAccepted" class="export-disclaimer" :disabled="!!running"
          :label="t('我已阅读并同意《导出版权与免责声明》')" />
        <small v-else class="inline-hint">{{ t('首次导出需阅读并确认《导出版权与免责声明》') }}</small>
        <VlButton size="xs" variant="ghost" :disabled="!!running" @click="openDisclaimerPreview">{{ t('查看声明') }}</VlButton>
      </div>
      <div v-if="running === 'pdf'" class="field-stack" role="status">
        <small class="inline-hint">{{ t('正在生成矢量 PDF…') }}<template v-if="progress"> · {{ progress.done }} / {{ progress.total }}</template></small>
        <VlProgress :indeterminate="!progress || !progress.total" :value="progress && progress.total ? Math.round(progress.done * 100 / progress.total) : 0" :aria-label="t('正在生成矢量 PDF…')" />
      </div>
      <VlProgress v-if="running === 'image' && format === 'png'" show-label :indeterminate="pngProgress === undefined"
        :value="pngProgress ?? 0" :aria-label="t('正在导出 PNG…')" />
      <VlAlert v-if="notice" :tone="noticeWarning ? 'warning' : 'success'">{{ notice }}</VlAlert>
      <VlAlert v-if="!scopeAvailable" tone="info">{{ t('请先在画布中选择对象或框选区域') }}</VlAlert>
      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    </div>
    <template #footer>
      <VlButton v-if="running" variant="danger" @click="stop">{{ t('停止') }}</VlButton>
      <VlButton v-else @click="close">{{ t('取消') }}</VlButton>
      <template v-if="operation === 'print'">
        <VlButton variant="secondary" :loading="running === 'print'" :disabled="!layout || (exportDisclaimerSeen.image && !disclaimerAccepted) || !!running" @click="requestGenerate()">{{ t('打印') }}</VlButton>
        <VlButton variant="primary" :loading="running === 'pdf'" :disabled="!layout || (exportDisclaimerSeen.pdf && !disclaimerAccepted) || !!running" @click="requestGenerate(true)">{{ t('下载矢量 PDF') }}</VlButton>
      </template>
      <VlButton v-else variant="primary" :loading="running === 'image'" :disabled="!scopeAvailable || (exportDisclaimerSeen.image && !disclaimerAccepted) || !!running || (format === 'png' && !validPngScale(scale))" @click="requestGenerate()">{{ t('导出') }}</VlButton>
    </template>
  </EditorDialog>
  <ExportDisclaimerDialog
    :open="disclaimerDialogOpen"
    :kind="disclaimerKind"
    :confirm-label="pendingVector !== null ? t('我已阅读并同意，继续导出') : t('我已阅读并同意')"
    @close="closeDisclaimerDialog"
    @confirm="confirmDisclaimerDialog"
  />
</template>
