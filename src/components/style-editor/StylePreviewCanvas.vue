<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { VlButton, VlDivider, VlIconButton } from '@mizauka/valance-ui-vue'
import type { JsonObject, RailMap } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { hatchValue, normalizeHatch } from '@/core/styleHatch'

type PreviewBg = 'auto' | 'light' | 'dark' | 'checker'
type PreviewDrag = {
  pointer: number
  index: number
  x: number
  y: number
  deltaY: number
  moved: boolean
}

const props = defineProps<{
  visible: boolean
  layers: JsonObject[]
  hiddenIndices?: ReadonlySet<number>
  activeIndex: number
  drawBase: boolean
  baseLineWidth?: number
  defaultLineColor: string
  canvasBackground: string
  map?: RailMap | null
  canUndo: boolean
  canRedo: boolean
  hasCurrent: boolean
}>()

const emit = defineEmits<{
  'update:activeIndex': [index: number]
  applyOffsets: [fields: JsonObject]
  undo: []
  redo: []
  resetPosition: []
}>()

const preview = ref<HTMLCanvasElement>()
const previewBg = ref<PreviewBg>('auto')
const previewLineColor = ref('')
const previewStraight = ref(false)
const dragging = ref(false)
const dragReadout = ref('')
const previewSwatches = ['', '#16a34a', '#2563eb', '#dc2626', '#ea580c', '#374151'] as const

const baseLineWidth = computed(() => {
  const w = Number(props.baseLineWidth)
  return Number.isFinite(w) && w > 0 ? w : 14
})

let previewDrag: PreviewDrag | undefined
let previewFrame = 0
let drawPreview: (() => void) | undefined
let cachedCtx: CanvasRenderingContext2D | null = null
let cachedSize = { width: 0, height: 0 }

const previewNumber = (input: unknown, fallback: number) => Number.isFinite(Number(input)) ? Number(input) : fallback
const offsetValue = (value: number) => Math.round(value * 100) / 100

const compiledLayers = computed(() => {
  const unitWidth = baseLineWidth.value
  return props.layers.map(layer => {
    const hatch = hatchValue(layer.hatch)
    const paint = hatch && normalizeHatch(hatch)
    const dash = String(layer.dash ?? '').trim().split(/[ ,]+/).filter(Boolean)
      .map(Number).filter(value => Number.isFinite(value) && value >= 0).map(value => value * unitWidth)
    return { hatch: paint ? JSON.stringify(paint) : undefined, dash }
  })
})

function parallelPoints(points: [number, number][], offset: number): [number, number][] {
  if (!offset || points.length < 2) return points
  const normal = (a: [number, number], b: [number, number]): [number, number] => {
    const d = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), 1e-12)
    return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]
  }
  return points.map((p, i) => {
    const before = i > 0 ? normal(points[i - 1], p) : normal(p, points[1])
    const after = i + 1 < points.length ? normal(p, points[i + 1]) : before
    const denom = 1 + before[0] * after[0] + before[1] * after[1]
    const scale = denom > 0.25 ? offset / denom : offset / 2
    return [p[0] + (before[0] + after[0]) * scale, p[1] + (before[1] + after[1]) * scale]
  })
}

function linePreviewOffset(x: number) {
  if (previewStraight.value) return 0
  const along = Math.max(0, Math.min(1, (x + 20) / 28))
  return 10 - 20 * along
}

function previewOffsets(layer: JsonObject, drag: PreviewDrag): JsonObject {
  return { offset: offsetValue(previewNumber(layer.offset, 0) + drag.deltaY) }
}

function schedulePreview() {
  if (!props.visible || previewFrame) return
  previewFrame = requestAnimationFrame(() => {
    previewFrame = 0
    drawPreview?.()
  })
}

function beginPreview(event: PointerEvent) {
  const canvas = preview.value
  if (!canvas || event.button !== 0 || !event.isPrimary || previewDrag || !props.layers.length) return
  const bounds = canvas.getBoundingClientRect()
  const x = event.clientX - bounds.left - bounds.width / 2
  const y = event.clientY - bounds.top - bounds.height / 2
  let index = -1
  for (let i = 0; i < props.layers.length; i++) {
    if (props.hiddenIndices?.has(i)) continue
    const layer = props.layers[i]
    const width = baseLineWidth.value * previewNumber(layer.width, 1)
    if (Math.abs(y - previewNumber(layer.offset, 0) - linePreviewOffset(x)) <= Math.max(7, width / 2)) {
      index = i
      break
    }
  }
  if (index < 0) return
  emit('update:activeIndex', index)
  previewDrag = { pointer: event.pointerId, index, x: event.clientX, y: event.clientY, deltaY: 0, moved: false }
  dragging.value = true
  canvas.focus({ preventScroll: true })
  canvas.setPointerCapture(event.pointerId)
  event.preventDefault()
}

function movePreview(event: PointerEvent) {
  const drag = previewDrag
  if (!drag || drag.pointer !== event.pointerId) return
  drag.deltaY = event.clientY - drag.y
  drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 3
  if (drag.moved) {
    const layer = props.layers[drag.index]
    if (layer) {
      const next = previewOffsets(layer, drag)
      dragReadout.value = `${t('偏移')} ${next.offset}`
    }
    schedulePreview()
  }
}

function finishPreview(event?: PointerEvent, cancelled = false) {
  const drag = previewDrag
  const canvas = preview.value
  if (!drag || (event && drag.pointer !== event.pointerId)) return
  if (event && !cancelled) movePreview(event)
  previewDrag = undefined
  dragging.value = false
  dragReadout.value = ''
  const layer = props.layers[drag.index]
  if (layer && drag.moved && !cancelled) emit('applyOffsets', previewOffsets(layer, drag))
  if (canvas?.hasPointerCapture(drag.pointer)) canvas.releasePointerCapture(drag.pointer)
  schedulePreview()
}

function previewKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && previewDrag) {
    event.preventDefault()
    event.stopPropagation()
    finishPreview(undefined, true)
    return
  }
  const layer = props.layers[props.activeIndex]
  const deltaY = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
  if (!layer || !deltaY || previewDrag) return
  event.preventDefault()
  event.stopPropagation()
  const step = event.shiftKey ? 10 : 1
  emit('applyOffsets', previewOffsets(layer, { pointer: -1, index: props.activeIndex, x: 0, y: 0, deltaY: deltaY * step, moved: true }))
}

function cycleBg() {
  previewBg.value = previewBg.value === 'auto' ? 'light' : previewBg.value === 'light' ? 'dark' : previewBg.value === 'dark' ? 'checker' : 'auto'
}

watch(preview, (canvas, _, cleanup) => {
  cachedCtx = canvas ? canvas.getContext('2d') : null
  if (!canvas) { previewDrag = undefined; dragging.value = false; dragReadout.value = ''; cachedSize = { width: 0, height: 0 }; return }
  const updateSize = () => {
    const rect = canvas.getBoundingClientRect()
    cachedSize = { width: rect.width, height: rect.height }
    schedulePreview()
  }
  const observer = new ResizeObserver(updateSize)
  observer.observe(canvas)
  updateSize()
  cleanup(() => { observer.disconnect(); cachedCtx = null })
})

const themeTokens = ref({
  accent: getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#2563eb',
})
const tokenObserver = new MutationObserver(() => {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#2563eb'
  if (accent !== themeTokens.value.accent) themeTokens.value = { accent }
})
tokenObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette', 'data-accent', 'style'] })
onBeforeUnmount(() => tokenObserver.disconnect())

watchEffect(clean => {
  const canvas = preview.value
  const visible = props.visible
  if (!canvas || !visible) return
  const layers = props.layers
  const compiled = compiledLayers.value
  const active = props.activeIndex
  const lineColor = previewLineColor.value || props.defaultLineColor
  const bgMode = previewBg.value
  const background = bgMode === 'light' ? '#ffffff' : bgMode === 'dark' ? '#1e2428' : props.canvasBackground
  const straight = previewStraight.value
  const hidden = props.hiddenIndices
  const instance = props.map
  const drawBase = props.drawBase
  const lineWidth = baseLineWidth.value
  const accentColor = themeTokens.value.accent

  drawPreview = () => {
    const context = cachedCtx ?? (cachedCtx = canvas.getContext('2d'))
    if (!context) return
    let widthCss = cachedSize.width
    let heightCss = cachedSize.height
    if (widthCss <= 0 || heightCss <= 0) {
      const bounds = canvas.getBoundingClientRect()
      widthCss = bounds.width
      heightCss = bounds.height
      cachedSize = { width: widthCss, height: heightCss }
    }
    if (widthCss <= 0 || heightCss <= 0) return

    const scale = Math.min(devicePixelRatio || 1, 2)
    const pixelWidth = Math.max(1, Math.round(widthCss * scale))
    const pixelHeight = Math.max(1, Math.round(heightCss * scale))
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight

    context.setTransform(scale, 0, 0, scale, 0, 0)
    context.clearRect(0, 0, widthCss, heightCss)
    if (bgMode === 'checker') {
      const tile = 10
      for (let ty = 0; ty < heightCss; ty += tile) {
        for (let tx = 0; tx < widthCss; tx += tile) {
          context.fillStyle = ((tx / tile + ty / tile) & 1) ? '#e5e7eb' : '#ffffff'
          context.fillRect(tx, ty, tile, tile)
        }
      }
    } else {
      context.fillStyle = background
      context.fillRect(0, 0, widthCss, heightCss)
    }

    const centerX = widthCss / 2
    const centerY = heightCss / 2
    const basePoints: [number, number][] = straight
      ? [[24, centerY], [widthCss - 24, centerY]]
      : [[24, centerY + 10], [centerX - 20, centerY + 10], [centerX + 8, centerY - 10], [widthCss - 24, centerY - 10]]
    const drawLine = (offset: number) => {
      const pts = parallelPoints(basePoints, offset)
      context.beginPath()
      context.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) context.lineTo(pts[i][0], pts[i][1])
      context.stroke()
    }

    if (drawBase) {
      context.globalAlpha = 1
      context.strokeStyle = lineColor
      context.lineWidth = lineWidth
      context.lineCap = 'butt'
      context.lineJoin = 'round'
      context.setLineDash([])
      drawLine(0)
    }

    for (let index = layers.length - 1; index >= 0; index--) {
      if (hidden?.has(index)) continue
      const source = layers[index]
      const drag = previewDrag
      const layer = drag?.moved && drag.index === index ? { ...source, ...previewOffsets(source, drag) } : source
      context.globalAlpha = Math.max(0, Math.min(1, previewNumber(layer.opacity, 1)))
      const layerWidth = previewNumber(layer.width, 1)
      if (layerWidth <= 0 || context.globalAlpha <= 0) continue
      const offset = previewNumber(layer.offset, 0)
      context.strokeStyle = layer.colorMode === 'line' ? lineColor : layer.colorMode === 'background' ? background : String(layer.color || lineColor)
      const hatch = compiled[index]?.hatch
      if (hatch) instance?.applyEditorDraftHatch(context, hatch)
      context.lineWidth = Math.max(0.2, Math.min(widthCss, lineWidth * layerWidth))
      context.lineCap = layer.cap === 'round' || layer.cap === 'square' || layer.cap === 'butt' ? layer.cap : 'butt'
      context.lineJoin = 'round'
      context.setLineDash(compiled[index]?.dash ?? [])
      drawLine(offset)
      if (layers.length > 1 && index === active) {
        context.setLineDash([])
        context.globalAlpha = 1
        context.fillStyle = accentColor
        context.fillRect(centerX - 4, centerY + offset - 4, 8, 8)
      }
    }
  }

  schedulePreview()
  clean(() => {
    drawPreview = undefined
    cancelAnimationFrame(previewFrame)
    previewFrame = 0
  })
})

onBeforeUnmount(() => {
  cancelAnimationFrame(previewFrame)
  previewFrame = 0
})
</script>

<template>
  <div class="style-stage-wrap">
    <div class="style-preview-stage" :class="{ 'is-dragging': dragging }">
      <canvas ref="preview" class="style-preview" tabindex="0" :aria-label="t('预览')" @keydown="previewKey"
        @pointerdown="beginPreview" @pointermove="movePreview" @pointerup="finishPreview($event)"
        @pointercancel="finishPreview($event, true)" @lostpointercapture="finishPreview($event, true)"></canvas>
      <span v-if="dragReadout" class="style-preview-readout" aria-live="polite">{{ dragReadout }}</span>
    </div>

    <div class="style-preview-bar">
      <div class="style-preview-actions">
        <VlIconButton size="xs" icon="rail-undo" :disabled="!canUndo" :aria-label="t('撤销样式修改')" :title="t('撤销样式修改')" @click="emit('undo')" />
        <VlIconButton size="xs" icon="rail-redo" :disabled="!canRedo" :aria-label="t('重做样式修改')" :title="t('重做样式修改')" @click="emit('redo')" />
        <VlDivider orientation="vertical" class="style-toolbar-sep" />
        <VlIconButton size="xs" icon="reset" :disabled="!hasCurrent" :aria-label="t('重置位置')" :title="t('重置位置')" @click="emit('resetPosition')" />
        <VlButton size="xs" variant="ghost" :icon="previewBg === 'light' ? 'sun' : previewBg === 'dark' ? 'moon' : previewBg === 'checker' ? 'grid' : 'monitor'"
          :active="previewBg !== 'auto'" @click="cycleBg">
          {{ t(previewBg === 'light' ? '浅色' : previewBg === 'dark' ? '深色' : previewBg === 'checker' ? '网格' : '画布') }}
        </VlButton>
        <VlButton size="xs" variant="ghost" :icon="previewStraight ? 'minus' : 'curve'"
          :active="previewStraight" @click="previewStraight = !previewStraight">
          {{ t(previewStraight ? '直线' : '折线') }}
        </VlButton>
      </div>
      <div class="color-presets style-preview-swatches" role="group" :aria-label="t('预览线路色')">
        <VlButton v-for="swatch in previewSwatches" :key="swatch || 'default'" variant="outline" size="xs" class="color-preset-btn"
          :style="{ '--swatch-color': swatch || defaultLineColor }"
          :active="previewLineColor === swatch" :aria-pressed="previewLineColor === swatch"
          :title="swatch || t('默认')" :aria-label="swatch || t('默认')"
          @click="previewLineColor = swatch" />
      </div>
    </div>
  </div>
</template>
