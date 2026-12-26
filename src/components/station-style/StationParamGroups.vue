<script setup lang="ts">
import { VlDivider, VlSwitch } from '@mizauka/valance-ui-vue'
import { computed } from 'vue'
import type { EditorStore } from '@/core/editorStore'
import type { useStationAppearance } from '@/composables/useStationAppearance'
import type { StationParamDef } from '@/core/stationStyleTypes'
import type { StationControls } from '@railability/editor-sdk'
import { t } from '@/core/i18n'
import StationParamField from './StationParamField.vue'

const props = defineProps<{ store: EditorStore; appearance: ReturnType<typeof useStationAppearance>; controls?: StationControls; busy: boolean }>()
const { adaptiveParams, adaptiveVariants, stats, advanced } = props.appearance
// Presentation only. Explicit author groups win and semantic IDs survive local key aliases.
function designGroup(def: StationParamDef) {
  if (def.group) return def.group
  const id = typeof def.semanticId === 'string' && def.semanticId || def.key
  const tokens = id.replace(/([a-z])([A-Z])/g, '$1.$2').toLowerCase().split(/[.\s_:/-]+/)
  const has = (...names: string[]) => names.some(name => tokens.includes(name))
  if (has('label', 'text', 'font', 'caption')) return t('站名布局')
  if (has('pad', 'padding', 'inset')) return t('内边距')
  if (has('stroke', 'outline', 'border')) return t('描边')
  if (has('fill', 'background', 'bg', 'opacity')) return t('填充')
  if (has('corner', 'rotation', 'angle', 'shape')) return t('形状')
  if (has('size', 'radius', 'width', 'height', 'scale', 'diameter')) return t('尺寸')
  if (has('interchange', 'cluster', 'transfer')) return t('换乘表现')
  if (has('state', 'variant', 'terminal')) return t('状态')
  return def.type === 'color' ? t('颜色') : def.type === 'number' ? t('尺寸与布局') : t('其他参数')
}

const groups = computed(() => {
  const result = new Map<string, StationParamDef[]>()
  const defs = [...adaptiveParams.value].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  for (const def of defs) {
    if (stats.value[def.key]?.visible === 0 || (def.advanced && !advanced.value)) continue
    const group = designGroup(def)
    if (!result.has(group)) result.set(group, [])
    result.get(group)!.push(def)
  }
  return [...result.entries()]
})
</script>

<template>
  <template v-if="adaptiveParams.length || adaptiveVariants.length">
    <div v-for="([group, fields], idx) in groups" :key="group" class="style-param-group">
      <VlDivider v-if="idx > 0" />
      <span class="style-section-title">{{ group }}</span>
      <div class="style-param-list">
        <StationParamField v-for="def in fields" :key="def.key" :def="def" :control="controls?.[def.key]"
          :busy="busy" :developer="store.developer.value" :appearance="appearance" />
      </div>
    </div>
    <div v-if="adaptiveVariants.length || adaptiveParams.some(d => d.advanced)" class="style-advanced-toggle">
      <VlSwitch v-model="advanced" :label="t('高级参数')" />
    </div>
  </template>
</template>
