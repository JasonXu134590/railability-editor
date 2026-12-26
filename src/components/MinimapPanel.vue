<script setup lang="ts">
import { VlButton, VlIconButton } from '@mizauka/valance-ui-vue'
import { onBeforeUnmount, ref, watch } from 'vue'
import type { Bounds, Point, RailMap } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store, open } = defineProps<{ store: EditorStore; open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const ready = ref(false)
const aspect = ref(1)
const area = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const viewport = ref<SVGPolygonElement>()
let bounds: Bounds | null = null
let rendered: { map: RailMap; revision: number; dark: boolean } | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let previousViewport = ''
let pointer: number | undefined
let pending: Point | undefined
let dragRect: DOMRect | undefined
let frame = 0

function updateViewport() {
  const map = store.map.value
  const polygon = viewport.value
  if (!open || !map || !polygon || !bounds) return
  const [left, top, right, bottom] = bounds
  const spanX = right - left || 1
  const spanY = bottom - top || 1
  const normalized = map.getViewportCorners().map(([x, y]) => [(x - left) / spanX, (y - top) / spanY] as [number, number])
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const [nx, ny] of normalized) {
    if (nx < minX) minX = nx
    if (ny < minY) minY = ny
    if (nx > maxX) maxX = nx
    if (ny > maxY) maxY = ny
  }
  const minBox = 0.04
  const points = (maxX - minX < minBox && maxY - minY < minBox)
    ? (() => {
        const cx = (minX + maxX) / 2
        const cy = (minY + maxY) / 2
        const half = minBox / 2
        return `${cx - half},${cy - half} ${cx + half},${cy - half} ${cx + half},${cy + half} ${cx - half},${cy + half}`
      })()
    : normalized.map(([nx, ny]) => `${nx},${ny}`).join(' ')
  if (points !== previousViewport) {
    previousViewport = points
    polygon.setAttribute('points', points)
  }
}

function drawNow() {
  const map = store.map.value
  const target = canvas.value
  if (!open || !map || !target) return
  if (store.isInteracting()) {
    schedule(false)
    return
  }
  const revision = map.getEditorMinimapRevision()
  const dark = store.screenDark.value
  if (rendered?.map === map && rendered.revision === revision && rendered.dark === dark) {
    updateViewport()
    return
  }
  try {
    bounds = map.drawEditorMinimap(target, 200, dark)
    rendered = { map, revision, dark }
    ready.value = bounds !== null
    if (bounds) aspect.value = target.width / target.height
    updateViewport()
  } catch (error) { store.setError(error) }
}

function schedule(immediate = false) {
  clearTimeout(timer)
  if (!open || !store.map.value || !canvas.value) return
  if (immediate) { drawNow(); return }
  const counts = store.info.value?.counts
  const size = counts ? Object.values(counts).reduce((total, n) => total + n, 0) : 0
  const delay = size > 2000 ? 800 : 120
  timer = setTimeout(() => {
    if (size > 2000 && typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => drawNow(), { timeout: 1000 })
    } else {
      drawNow()
    }
  }, delay)
}

watch([store.map, () => open], ([map, shown], _, cleanup) => {
  if (!map || !shown) return
  const stopView = map.on('viewchange', updateViewport)
  const stopStyle = map.on('stylechange', () => schedule(false))
  cleanup(() => { stopView(); stopStyle() })
}, { immediate: true })

watch([store.map, () => store.info.value?.revision, store.screenDark, canvas], () => schedule(false))
watch(store.generation, () => {
  stopNavigation()
  rendered = undefined
  bounds = null
  ready.value = false
  schedule(true)
}, { flush: 'post' })
watch(() => open, value => {
  schedule(value)
  if (!value) stopNavigation()
}, { flush: 'post' })

function navigate([clientX, clientY]: Point) {
  const map = store.map.value
  if (!area.value || !map || !bounds) return
  const dimensions = dragRect ?? area.value.getBoundingClientRect()
  if (!dimensions.width || !dimensions.height) return
  const [x, y, right, bottom] = bounds
  map.panTo([
    x + Math.max(0, Math.min(1, (clientX - dimensions.left) / dimensions.width)) * (right - x),
    y + Math.max(0, Math.min(1, (clientY - dimensions.top) / dimensions.height)) * (bottom - y),
  ])
}

function begin(event: PointerEvent) {
  if (event.button !== 0 || pointer !== undefined || !bounds) return
  const button = event.currentTarget as HTMLButtonElement
  button.setPointerCapture(event.pointerId)
  pointer = event.pointerId
  store.setNavigating(true)
  dragRect = area.value?.getBoundingClientRect()
  navigate([event.clientX, event.clientY])
}

function move(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  pending = [event.clientX, event.clientY]
  if (!frame) frame = requestAnimationFrame(() => {
    frame = 0
    if (pending) navigate(pending)
    pending = undefined
  })
}

function stopNavigation() {
  cancelAnimationFrame(frame)
  frame = 0
  if (pointer !== undefined) {
    store.map.value?.finishPan()
    store.setNavigating(false)
  }
  pointer = undefined
  pending = undefined
  dragRect = undefined
}

function end(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  if (event.type === 'pointerup' && pending) navigate([event.clientX, event.clientY])
  stopNavigation()
}

onBeforeUnmount(() => { clearTimeout(timer); stopNavigation() })
</script>

<template>
  <Transition name="vl-fade">
    <div v-show="open" :inert="!open" class="minimap-shell stage-fade" @wheel.stop.prevent>
      <VlButton variant="outline" shape="rect" class="minimap-panel" :title="t('小地图')" :aria-label="t('小地图')"
        @pointerdown="begin" @pointermove="move" @pointerup="end" @pointercancel="end" @lostpointercapture="end"
        @click="event => { if (!event.detail) store.fitMap() }">
        <span ref="area" v-show="ready" class="minimap-image" :style="{ '--minimap-aspect': aspect }">
          <canvas ref="canvas" width="1" height="1" aria-hidden="true"></canvas>
          <svg class="minimap-viewport" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            <polygon ref="viewport" vector-effect="non-scaling-stroke" />
          </svg>
        </span>
      </VlButton>
      <!-- Valance's elastic press temporarily sets position: relative on the button. -->
      <span class="minimap-close-anchor">
        <VlIconButton class="minimap-close" icon="close" size="xs" surface="chip"
          :title="t('关闭小地图')" :aria-label="t('关闭小地图')"
          @pointerdown.stop @click.stop="emit('close')" />
      </span>
    </div>
  </Transition>
</template>
