<script setup lang="ts">
import { actionLabel } from './actionLabel'
import { computed } from 'vue'
import { VlBadge, VlCard, VlIcon, VlTag } from '@mizauka/valance-ui-vue'
import type { Point } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import type { AiToolCallRecord, Target } from '@/ai/types'
import { prepareSchematic } from '@/ai/tools/schematic'
import { prepareReflow } from '@/ai/tools/reflowCorridor'
import { t } from '@/core/i18n'

const props = defineProps<{ store: EditorStore; call: AiToolCallRecord }>()

const preview = computed(() => {
  const { store, call } = props
  const map = store.map.value
  if (!map) return
  const args = call.arguments
  const paths: { points: Point[]; kind: string }[] = []
  const labels: string[] = []
  const refs: Target[] = []
  for (const item of Array.isArray(args.targets) ? args.targets : Array.isArray(args.updates) ? args.updates : []) {
    if (item) refs.push({ collection: item.collection, id: item.id })
  }
  for (const id of [args.pathId, args.otherPathId, ...(Array.isArray(args.pathIds) ? args.pathIds : [])]) {
    if (typeof id === 'number') refs.push({ collection: 'paths', id })
  }
  for (const id of [args.source, args.target, args.sourceNodeId, args.targetNodeId]) {
    if (typeof id === 'number') refs.push({ collection: 'nodes', id })
  }
  try {
    if (call.name === 'run_map_script' && typeof args.summary === 'string' && args.summary.trim()) {
      labels.push(store.developer.value ? args.summary.trim() : actionLabel(call))
    }
    if (call.name === 'reflow_network') {
      const { plans } = prepareSchematic(map, store, args.routes)
      for (const plan of plans) {
        refs.push({ collection: 'paths', id: plan.pathId })
        paths.push({ points: plan.points, kind: 'modified' })
      }
    }
    const proposals = Array.isArray(args.lines) ? args.lines : args.stations ? [args] : []
    for (const line of proposals) {
      if (!Array.isArray(line?.stations)) continue
      const points = line.stations
        .map((s: { position?: Point }) => s?.position)
        .filter((p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
      labels.push(String(line.name || '') + ' · ' + line.stations.length)
      if (points.length) paths.push({ points, kind: 'added' })
    }
    const remove = call.name === 'delete_objects'
    for (const ref of refs.slice(0, 100)) {
      let e: ReturnType<typeof map.get>
      try {
        e = map.get(ref)
      } catch {
        continue
      }
      if (!e) continue
      labels.push(`${e.name || ref.collection} #${ref.id}`)
      const kind = remove ? 'deleted' : 'old'
      const runs =
        ref.collection === 'paths'
          ? map.inspect({ op: 'pathOutline', id: ref.id, limit: 512 })
          : Array.isArray(e.position)
            ? [[e.position as Point]]
            : []
      for (const points of runs) {
        paths.push({ points, kind })
        if (Array.isArray(args.delta) && args.delta.length === 2) {
          const [dx, dy] = args.delta.map(Number)
          if (Number.isFinite(dx) && Number.isFinite(dy)) {
            paths.push({ points: points.map(([x, y]) => [x + dx, y + dy]), kind: 'modified' })
          }
        }
      }
      if (Array.isArray(args.updates)) {
        const fields = args.updates.find((u) => u.id === ref.id && u.collection === ref.collection)?.fields
        if (fields?.name) labels.push('→ ' + String(fields.name))
        if (fields?.color) labels.push('→ ' + String(fields.color))
        if (Array.isArray(e.position) && (fields?.x != null || fields?.y != null)) {
          const nx = Number(fields.x != null ? fields.x : e.position[0])
          const ny = Number(fields.y != null ? fields.y : e.position[1])
          if (Number.isFinite(nx) && Number.isFinite(ny)) {
            paths.push({ points: [[nx, ny]], kind: 'modified' })
          }
        }
        if (
          Array.isArray(fields?.position) &&
          fields.position.length === 2 &&
          fields.position.every((n: unknown) => Number.isFinite(Number(n)))
        ) {
          paths.push({ points: [[Number(fields.position[0]), Number(fields.position[1])]], kind: 'modified' })
        }
      }
    }
    if (args.action === 'composeRing' && Array.isArray(args.pathIds)) {
      const { plans, loop } = prepareReflow(map, store, args.pathIds)
      plans.forEach((plan, i) => {
        const points = plan.map((v) => v.position)
        if (i === loop) points.push(points[0])
        paths.push({ points, kind: 'modified' })
      })
    }
  } catch {
    return
  }
  const all = paths.flatMap((p) => p.points)
  if (!all.length) return { labels, paths: [], view: '' }
  const [l, b, r, h] = all.reduce(
    ([l, b, r, h], [x, y]) => [Math.min(l, x), Math.min(b, y), Math.max(r, x), Math.max(h, y)],
    [Infinity, Infinity, -Infinity, -Infinity],
  )
  const pad = Math.max(10, (r - l + h - b) * 0.07)
  return { labels, paths, view: [l - pad, b - pad, r - l + 2 * pad, h - b + 2 * pad].join(' ') }
})
</script>

<template>
  <VlCard v-if="preview?.labels.length" surface="base" bordered padding="sm" class="ai-preview-card">
    <template #header>
      <span class="ai-card-title">
        <VlIcon name="layers" :size="13" />
        <span>{{ t('影响范围') }}</span>
      </span>
    </template>
    <template #extra>
      <VlBadge tone="neutral" size="xs">{{ preview.labels.length }}</VlBadge>
    </template>

    <div class="ai-preview-body">
      <div v-if="preview.view" class="ai-preview-canvas">
        <svg :viewBox="preview.view" width="100%" height="120">
          <g v-for="(run, i) of preview.paths" :key="i" :class="`ai-${run.kind}`" stroke="currentColor" fill="none">
            <polyline
              v-if="run.points.length > 1"
              :points="run.points.join(' ')"
              vector-effect="non-scaling-stroke"
              stroke-width="2"
            />
            <circle
              v-else-if="run.points.length"
              :cx="run.points[0][0]"
              :cy="run.points[0][1]"
              r=".5%"
              vector-effect="non-scaling-stroke"
              stroke-width="4"
            />
          </g>
        </svg>
      </div>
      <div class="ai-preview-chips">
        <VlTag v-for="(label, idx) in preview.labels.slice(0, 12)" :key="idx" shape="rect" size="sm">
          {{ label }}
        </VlTag>
        <VlTag v-if="preview.labels.length > 12" shape="rect" size="sm"> +{{ preview.labels.length - 12 }} </VlTag>
      </div>
    </div>
  </VlCard>
</template>
