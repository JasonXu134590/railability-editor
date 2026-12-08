<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { VlButton, VlCard, VlDivider, VlIconButton, VlInput } from '@valance-ui/vue'
import type { JsonObject, RailMap } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import { hatchValue, normalizeHatch } from '@/core/styleHatch'

type PreviewBg = 'auto' | 'light' | 'dark' | 'checker'
type PreviewDrag = { pointer: number; index: number; x: number; y: number; deltaX: number; deltaY: number; moved: boolean }

const props = defineProps<{
  visible: boolean
  pathKind: boolean
  layers: JsonObject[]
  fallbackLayers?: JsonObject[]
  hiddenIndices?: ReadonlySet<number>
  activeIndex: number
  drawBase: boolean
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
const previewZoomed = ref(false)
const splitCount = ref<2 | 3 | 4>(2)
const sampleText = ref('')
const dragging = ref(false)
const previewSwatches = ['', '#16a34a', '#2563eb', '#dc2626', '#ea580c', '#374151'] as const
const splitPalette = ['#2563eb', '#16a34a', '#ea580c'] as const

const hasSplitMode = computed(() => !props.pathKind && displayLayers.value.some(l => l.fillMode === 'split' || l.strokeMode === 'split'))
const activeIsCode = computed(() => {
  if (props.pathKind) return false
  const shape = String(props.layers[props.activeIndex]?.shape ?? '')
  return shape === 'lineCode' || shape === 'stationNumber' || shape === 'stationCode'
})

let previewDrag: PreviewDrag | undefined
let previewFrame = 0
let drawPreview: (() => void) | undefined
let cachedCtx: CanvasRenderingContext2D | null = null
let cachedSize = { width: 0, height: 0 }
const svgImages = new Map<string, HTMLImageElement>()

const previewNumber = (input: unknown, fallback: number) => Number.isFinite(Number(input)) ? Number(input) : fallback
const offsetValue = (value: number) => Math.round(value * 100) / 100

const displayLayers = computed(() => props.layers.length ? props.layers : props.fallbackLayers ?? [])

// Precompute hatch JSON strings and parsed dash arrays only when layers change,
// avoiding per-frame allocations during 60fps pointer drags.
const compiledLayers = computed(() => displayLayers.value.map(layer => {
  const hatch = hatchValue(layer.hatch)
  const paint = hatch && normalizeHatch(hatch)
  const dash = props.pathKind
    ? String(layer.dash ?? '').trim().split(/[ ,]+/).filter(Boolean)
        .map(Number).filter(value => Number.isFinite(value) && value >= 0).map(value => value * 8)
    : []
  return { hatch: paint ? JSON.stringify(paint) : undefined, dash }
}))

function linePreviewOffset(x: number) {
  if (previewStraight.value) return 0
  const along = Math.max(0, Math.min(1, (x + 20) / 28))
  return 10 - 20 * along
}

function previewOffsets(layer: JsonObject, dx: number, dy: number): JsonObject {
  if (props.pathKind) return { offset: offsetValue(previewNumber(layer.offset, 0) + dy) }
  return { x: offsetValue(previewNumber(layer.x, 0) + dx), y: offsetValue(previewNumber(layer.y, 0) + dy) }
}

function schedulePreview() {
  if (!props.visible || previewFrame) return
  previewFrame = requestAnimationFrame(() => {
    previewFrame = 0
    drawPreview?.()
  })
}

function previewZoom() {
  return !props.pathKind && previewZoomed.value ? 1.6 : 1
}

function beginPreview(event: PointerEvent) {
  const canvas = preview.value
  if (!canvas || event.button !== 0 || !event.isPrimary || previewDrag || !props.layers.length) return
  const bounds = canvas.getBoundingClientRect()
  const zoom = previewZoom()
  const x = (event.clientX - bounds.left - bounds.width / 2) / zoom
  const y = (event.clientY - bounds.top - bounds.height / 2) / zoom
  const layers = props.layers
  let index = -1
  for (let i = 0; i < layers.length; i++) {
    if (props.hiddenIndices?.has(i)) continue
    const layer = layers[i]
    const width = props.pathKind ? 8 * previewNumber(layer.width, 1) : previewNumber(layer.width, 26)
    const height = previewNumber(layer.height, 26)
    const hit = props.pathKind
      ? Math.abs(y - previewNumber(layer.offset, 0) - linePreviewOffset(x)) <= Math.max(7, width / 2)
      : Math.abs(x - previewNumber(layer.x, 0)) <= width / 2 + 4 && Math.abs(y - previewNumber(layer.y, 0)) <= height / 2 + 4
    if (hit) { index = i; break }
  }
  if (index < 0) return
  emit('update:activeIndex', index)
  previewDrag = { pointer: event.pointerId, index, x: event.clientX, y: event.clientY, deltaX: 0, deltaY: 0, moved: false }
  dragging.value = true
  canvas.focus({ preventScroll: true })
  canvas.setPointerCapture(event.pointerId)
  event.preventDefault()
}

function movePreview(event: PointerEvent) {
  const drag = previewDrag
  if (!drag || drag.pointer !== event.pointerId) return
  const zoom = previewZoom()
  drag.deltaX = (event.clientX - drag.x) / zoom
  drag.deltaY = (event.clientY - drag.y) / zoom
  drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 3
  if (drag.moved) schedulePreview()
}

function finishPreview(event?: PointerEvent, cancelled = false) {
  const drag = previewDrag
  const canvas = preview.value
  if (!drag || (event && drag.pointer !== event.pointerId)) return
  if (event && !cancelled) movePreview(event)
  previewDrag = undefined
  dragging.value = false
  const layer = props.layers[drag.index]
  if (layer && drag.moved && !cancelled) emit('applyOffsets', previewOffsets(layer, drag.deltaX, drag.deltaY))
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
  const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
  if (!layer || !delta || previewDrag || (props.pathKind && delta[1] === 0)) return
  event.preventDefault()
  event.stopPropagation()
  const step = event.shiftKey ? 10 : 1
  emit('applyOffsets', previewOffsets(layer, delta[0] * step, delta[1] * step))
}

function cycleBg() {
  previewBg.value = previewBg.value === 'auto' ? 'light' : previewBg.value === 'light' ? 'dark' : previewBg.value === 'dark' ? 'checker' : 'auto'
}

function cycleSplitCount() {
  splitCount.value = splitCount.value === 2 ? 3 : splitCount.value === 3 ? 4 : 2
}

watch(preview, (canvas, _, cleanup) => {
  cachedCtx = canvas ? canvas.getContext('2d') : null
  if (!canvas) { previewDrag = undefined; dragging.value = false; cachedSize = { width: 0, height: 0 }; return }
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

const accentToken = ref(getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#2563eb')
const accentObserver = new MutationObserver(() => {
  const next = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim()
  if (next && next !== accentToken.value) accentToken.value = next
})
accentObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette', 'data-accent', 'style'] })
onBeforeUnmount(() => accentObserver.disconnect())

watchEffect(clean => {
  const canvas = preview.value
  const visible = props.visible
  if (!canvas || !visible) {
    if (!canvas) svgImages.clear()
    return
  }
  const layers = props.layers
  const display = displayLayers.value
  const compiled = compiledLayers.value
  const path = props.pathKind
  const active = props.activeIndex
  const lineColor = previewLineColor.value || props.defaultLineColor
  const bgMode = previewBg.value
  const background = bgMode === 'light' ? '#ffffff' : bgMode === 'dark' ? '#1e2428' : props.canvasBackground
  const straight = previewStraight.value
  const zoomed = !path && previewZoomed.value
  const splits = splitCount.value
  const customSample = sampleText.value.trim()
  const hidden = props.hiddenIndices
  const instance = props.map
  const drawBase = props.drawBase
  const accentColor = accentToken.value

  const sources = new Set<string>()
  if (!path) {
    for (const layer of display) {
      const source = layer.svg
      if (layer.shape !== 'svg' || typeof source !== 'string' || !source.trim() || source.length > 256 * 1024) continue
      sources.add(source)
      if (svgImages.has(source)) continue
      const image = new Image()
      image.onload = schedulePreview
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source.replace(/[\uD800-\uDFFF]/gu, '\uFFFD'))
      svgImages.set(source, image)
    }
  }
  for (const source of svgImages.keys()) {
    if (!sources.has(source)) svgImages.delete(source)
  }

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
    } else if (bgMode !== 'auto') {
      context.fillStyle = background
      context.fillRect(0, 0, widthCss, heightCss)
    }

    const centerX = widthCss / 2
    const centerY = heightCss / 2
    const drawLine = (y: number) => {
      context.beginPath()
      if (straight) {
        context.moveTo(24, y)
        context.lineTo(widthCss - 24, y)
      } else {
        context.moveTo(24, y + 10)
        context.lineTo(centerX - 20, y + 10)
        context.lineTo(centerX + 8, y - 10)
        context.lineTo(widthCss - 24, y - 10)
      }
      context.stroke()
    }

    if (path && drawBase) {
      context.globalAlpha = 1
      context.strokeStyle = lineColor
      context.lineWidth = 8
      context.lineCap = 'butt'
      context.setLineDash([])
      drawLine(centerY)
    }

    for (let index = display.length - 1; index >= 0; index--) {
      if (hidden?.has(index)) continue
      const source = display[index]
      const drag = previewDrag
      const layer = drag?.moved && drag.index === index ? { ...source, ...previewOffsets(source, drag.deltaX, drag.deltaY) } : source
      context.globalAlpha = Math.max(0, Math.min(1, previewNumber(layer.opacity, 1)))
      const width = Math.max(0.1, Math.min(widthCss, path ? 8 * previewNumber(layer.width, 1) : previewNumber(layer.width, 26)))
      if (path) {
        const y = centerY + previewNumber(layer.offset, 0)
        context.strokeStyle = layer.colorMode === 'line' ? lineColor : layer.colorMode === 'background' ? background : String(layer.color || lineColor)
        const hatch = compiled[index]?.hatch
        if (hatch) instance?.applyEditorDraftHatch(context, hatch)
        context.lineWidth = width
        context.lineCap = layer.cap === 'square' || layer.cap === 'butt' ? layer.cap : 'round'
        context.setLineDash(compiled[index]?.dash ?? [])
        drawLine(y)
        if (layers.length > 1 && index === active) {
          context.setLineDash([])
          context.globalAlpha = 1
          context.fillStyle = accentColor
          context.fillRect(centerX - 4, y - 4, 8, 8)
        }
      } else {
        const height = Math.max(0.1, Math.min(heightCss, previewNumber(layer.height, 26)))
        context.save()
        if (zoomed) {
          context.translate(centerX, centerY)
          context.scale(1.6, 1.6)
          context.translate(previewNumber(layer.x, 0), previewNumber(layer.y, 0))
        } else {
          context.translate(centerX + previewNumber(layer.x, 0), centerY + previewNumber(layer.y, 0))
        }
        context.rotate(previewNumber(layer.rotation, 0) * Math.PI / 180)
        const noFill = layer.fillMode === 'none'
        const noStroke = layer.strokeMode === 'none'
        const makeSplitGradient = () => {
          const grad = context.createLinearGradient(-width / 2, 0, width / 2, 0)
          const colors = [lineColor, ...splitPalette.slice(0, splits - 1)]
          for (let s = 0; s < colors.length; s++) {
            const start = s / colors.length
            const end = (s + 1) / colors.length
            grad.addColorStop(start, colors[s])
            grad.addColorStop(end, colors[s])
          }
          return grad
        }
        const fill = layer.fillMode === 'split' ? makeSplitGradient() : layer.fillMode === 'line' ? lineColor : String(layer.fill || '#ffffff')
        const stroke = layer.strokeMode === 'split' ? makeSplitGradient() : layer.strokeMode === 'line' ? lineColor : String(layer.stroke || '#252525')
        const weight = noStroke ? 0 : Math.max(0, previewNumber(layer.strokeWidth, 2))
        context.fillStyle = fill
        context.strokeStyle = stroke
        if (weight > 0) context.lineWidth = weight
        context.beginPath()
        if (layer.shape === 'svg') {
          const image = typeof layer.svg === 'string' && svgImages.get(layer.svg)
          if (image && image.complete && image.naturalWidth) context.drawImage(image, -width / 2, -height / 2, width, height)
        } else if (layer.shape === 'lineCode' || layer.shape === 'stationNumber' || layer.shape === 'stationCode') {
          const fontSize = Math.max(1, previewNumber(layer.fontSize, 12))
          const fontFamily = String(layer.font || '').trim() || 'system-ui'
          context.font = `${previewNumber(layer.weight, 400)} ${fontSize}px ${fontFamily}`
          const vertical = layer.textOrientation === 'vertical'
          const align = String(layer.align || 'center')
          const sample = customSample || (layer.shape === 'lineCode' ? 'JY' : layer.shape === 'stationNumber' ? '01' : 'JY01')
          if (vertical) {
            const chars = [...sample]
            const step = fontSize * 1.05
            const totalH = step * Math.max(0, chars.length - 1)
            const startY = align === 'start' || align === 'left' ? -height / 2 + fontSize * 0.5
              : align === 'end' || align === 'right' ? height / 2 - fontSize * 0.5 - totalH
              : -totalH / 2
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            chars.forEach((ch, ci) => {
              const cy = startY + ci * step
              if (weight > 0) context.strokeText(ch, 0, cy, width)
              if (!noFill) context.fillText(ch, 0, cy, width)
            })
          } else {
            context.textAlign = align === 'start' || align === 'left' ? 'left' : align === 'end' || align === 'right' ? 'right' : 'center'
            context.textBaseline = 'middle'
            const tx = align === 'start' || align === 'left' ? -width / 2 : align === 'end' || align === 'right' ? width / 2 : 0
            if (weight > 0) context.strokeText(sample, tx, 0, width)
            if (!noFill) context.fillText(sample, tx, 0, width)
          }
        } else if (layer.shape === 'diamond') {
          context.moveTo(0, -height / 2)
          context.lineTo(width / 2, 0)
          context.lineTo(0, height / 2)
          context.lineTo(-width / 2, 0)
          context.closePath()
        } else if (layer.shape === 'roundedRect') {
          context.roundRect(-width / 2, -height / 2, width, height, Math.max(0, Math.min(height / 2, width / 2, previewNumber(layer.radius, 0))))
        } else {
          context.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2)
        }
        if (!noFill) context.fill()
        if (weight > 0) context.stroke()
        if (layers.length > 1 && index === active) {
          context.globalAlpha = 1
          context.strokeStyle = accentColor
          context.lineWidth = 1
          context.strokeRect(-width / 2 - 4, -height / 2 - 4, width + 8, height + 8)
        }
        context.restore()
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
  svgImages.clear()
})
</script>

<template>
  <VlCard class="style-preview-card" padding="sm" bordered>
    <div class="style-preview-stage" :class="{ 'is-dragging': dragging }">
      <canvas ref="preview" class="style-preview" tabindex="0" :aria-label="t('预览')" @keydown="previewKey"
        @pointerdown="beginPreview" @pointermove="movePreview" @pointerup="finishPreview($event)"
        @pointercancel="finishPreview($event, true)" @lostpointercapture="finishPreview($event, true)"></canvas>
      <span class="style-preview-hint" aria-hidden="true">{{ t('拖动调整位置 · 方向键微调') }}</span>
    </div>
    <div class="style-preview-toolbar">
      <div class="style-preview-actions">
        <VlIconButton size="xs" icon="rail-undo" :disabled="!canUndo" :aria-label="t('撤销样式修改')" :title="t('撤销样式修改')" @click="emit('undo')" />
        <VlIconButton size="xs" icon="rail-redo" :disabled="!canRedo" :aria-label="t('重做样式修改')" :title="t('重做样式修改')" @click="emit('redo')" />
        <VlDivider orientation="vertical" class="style-toolbar-sep" />
        <VlButton size="xs" variant="ghost" icon="reset" :disabled="!hasCurrent" @click="emit('resetPosition')">{{ t('重置位置') }}</VlButton>
        <VlButton size="xs" variant="ghost" :icon="previewBg === 'light' ? 'sun' : previewBg === 'dark' ? 'moon' : previewBg === 'checker' ? 'grid' : 'monitor'"
          :active="previewBg !== 'auto'" @click="cycleBg">
          {{ t(previewBg === 'light' ? '浅色背景' : previewBg === 'dark' ? '深色背景' : previewBg === 'checker' ? '透明网格' : '画布背景') }}
        </VlButton>
        <VlButton v-if="pathKind" size="xs" variant="ghost" :icon="previewStraight ? 'minus' : 'curve'"
          :active="previewStraight" @click="previewStraight = !previewStraight">
          {{ t(previewStraight ? '直线' : '折线') }}
        </VlButton>
        <template v-else>
          <VlButton size="xs" variant="ghost" :active="previewZoomed" @click="previewZoomed = !previewZoomed">
            {{ previewZoomed ? t('放大') : '1:1' }}
          </VlButton>
          <VlButton v-if="hasSplitMode" size="xs" variant="ghost" active @click="cycleSplitCount">
            {{ t('{0} 线等分', splitCount) }}
          </VlButton>
        </template>
      </div>
      <div class="color-presets style-preview-swatches" role="group" :aria-label="t('预览线路色')">
        <VlButton v-for="swatch in previewSwatches" :key="swatch || 'default'" variant="outline" size="xs" class="color-preset-btn"
          :style="{ '--swatch-color': swatch || defaultLineColor }"
          :active="previewLineColor === swatch" :aria-pressed="previewLineColor === swatch"
          :title="swatch || t('默认')" :aria-label="swatch || t('默认')"
          @click="previewLineColor = swatch" />
      </div>
    </div>
    <VlInput v-if="activeIsCode" v-model="sampleText" size="sm" clearable
      :aria-label="t('预览示例文字')" :placeholder="t('自定义预览文字（仅预览）')" />
  </VlCard>
</template>
