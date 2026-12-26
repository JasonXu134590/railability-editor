<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { EditorRenderStats } from '@railability/editor-sdk'
import { performanceLabels } from '@/core/canvasPreferences'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const fps = ref<number | null>(null)
const stats = shallowRef<EditorRenderStats | null>(null)
const overlay = ref<number | null>(null)
const detailed = computed(() => store.canvasPreferences.value.detailed)
const grade = computed(() => fps.value === null ? undefined : fps.value >= 55 ? 'good' : fps.value >= 30 ? 'fair' : 'low')
let request = 0
let start: number | undefined
let last: number | undefined
let frames = 0

function readStats() {
  stats.value = store.map.value?.getEditorRenderStats() ?? null
  overlay.value = store.overlayDiagnostics.milliseconds
}

function sample(now: number) {
  request = 0
  if (document.hidden) return
  if (start === undefined || last === undefined || now - last > 1000 || now < last) {
    start = now
    frames = 0
    fps.value = null
  } else {
    frames++
    const elapsed = now - start
    if (elapsed >= 500) {
      fps.value = Math.round(frames * 1000 / elapsed)
      readStats()
      start = now
      frames = 0
    }
  }
  last = now
  request = requestAnimationFrame(sample)
}

function stop() {
  if (request) cancelAnimationFrame(request)
  request = 0
  start = last = undefined
  frames = 0
  fps.value = null
}

function visibility() {
  if (document.hidden) stop()
  else if (!request) {
    readStats()
    request = requestAnimationFrame(sample)
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', visibility)
  visibility()
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', visibility)
  stop()
})
</script>

<template>
  <div class="canvas-controls canvas-diagnostics" role="group" :aria-label="t('画布性能统计')">
    <span class="canvas-fps" :title="t('浏览器帧回调的实时频率')" :data-grade="grade">
      <b data-testid="frame-rate">{{ fps ?? '—' }}</b> {{ t('帧/秒') }}
    </span>
    <template v-if="stats">
      <span>{{ t('场景 {0} ms', stats.sceneMilliseconds.toFixed(1)) }}</span>
      <span>{{ t('可见 {0}', stats.visible) }}</span>
      <span :title="t('当前性能档位')">{{ t(performanceLabels[stats.level]) }}</span>
      <template v-if="detailed">
        <span>{{ t('叠加层 {0} ms', overlay?.toFixed(1) ?? '—') }}</span>
        <span>{{ t('分块 {0}', stats.tileCount) }}</span>
        <span>{{ t('倍率 {0}×', stats.pixelRatio.toFixed(2)) }}</span>
        <span>{{ t('下次预绘 {0} px', Math.round(stats.nextBuffer)) }}</span>
      </template>
    </template>
  </div>
</template>

<style scoped>
.canvas-diagnostics {
  flex-wrap: wrap;
  gap: 2px 8px;
  padding: 3px 8px;
  color: var(--text-secondary);
  font-size: var(--ui-font-sm);
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  pointer-events: none;
}
.canvas-diagnostics > span { white-space: nowrap; }
.canvas-fps { color: var(--text-primary); }
.canvas-fps b { display: inline-block; min-width: 2ch; text-align: end; }
.canvas-fps[data-grade='good'] { color: var(--accent-secondary-text); }
.canvas-fps[data-grade='fair'] { color: var(--accent-warning-text, var(--text-primary)); }
.canvas-fps[data-grade='low'] { color: var(--accent-danger-text, var(--text-primary)); }
</style>
