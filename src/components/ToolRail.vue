<script setup lang="ts">
import { VlButton, VlDivider, VlIcon, VlIconButton, VlTooltip } from '@mizauka/valance-ui-vue'
import type { EditorStore, Panel, Tool } from '@/core/editorStore'
import { t } from '@/core/i18n'
import { toolHints, toolItems } from '@/core/labels'

const { store, mobile, contentOpen } = defineProps<{ store: EditorStore; mobile?: boolean; contentOpen?: boolean }>()
const emit = defineEmits<{ tool: [tool: Tool]; panel: [panel: Panel]; help: []; preferences: [] }>()
const panels = [
  { id: 'content', icon: 'list', label: '内容' },
  { id: 'layers', icon: 'rail-layers', label: '图层与方案' },
  { id: 'styles', icon: 'rail-styles', label: '样式' },
  { id: 'toolbox', icon: 'rail-toolbox', label: '工具箱' },
  { id: 'ai', icon: 'rail-ai', label: 'AI 助手' },
] as const
const panelActive = (id: Panel) => id === 'content' ? !!contentOpen : store.panel.value === id
const railTools = toolItems.filter(item => item.id !== 'select')
const toolTooltip = (item: typeof toolItems[number]) =>
  `${t(item.label)}${item.shortcut ? ' (' + item.shortcut + ')' : ''} — ${t(toolHints[item.id])}`
function pickTool(tool: Tool) {
  emit('tool', tool)
  store.map.value?.element.shadowRoot?.querySelector<HTMLElement>('.surface')?.focus({ preventScroll: true })
}
</script>

<template>
  <nav class="editor-tool-rail" :class="mobile ? 'mobile-tool-grid' : 'rail-bar'"
    :aria-label="t('编辑工具')">
    <div v-if="mobile" class="rail-tool-group">
      <VlButton v-for="item in railTools" :key="item.id" variant="outline" shape="rect" class="rail-btn"
        :data-editor-tool="item.id"
        :active="store.tool.value === item.id" :aria-pressed="store.tool.value === item.id"
        :aria-label="t(item.label)" :title="t(item.label) + (item.shortcut ? ' (' + item.shortcut + ')' : '')"
        :disabled="store.loading.value || store.busy.value"
        :aria-keyshortcuts="item.shortcut" @click="emit('tool', item.id)">
        <VlIcon :name="item.icon" :size="20" />
        <span>{{ t(item.label) }}</span>
      </VlButton>
    </div>
    <div v-else class="rail-tool-group">
      <template v-for="item in railTools" :key="item.id">
        <VlDivider v-if="item.id === 'brush'" class="rail-divider" aria-hidden="true" />
        <VlTooltip placement="right" :text="toolTooltip(item)">
          <VlIconButton class="rail-btn" :icon="item.icon" surface="transparent" morph-on-hover
            :data-editor-tool="item.id" :active="store.tool.value === item.id" :aria-pressed="store.tool.value === item.id"
            :aria-label="t(item.label)"
            :disabled="store.loading.value || store.busy.value" :aria-keyshortcuts="item.shortcut" @click="pickTool(item.id)" />
        </VlTooltip>
      </template>
    </div>
    <div v-if="!mobile" class="rail-spacer" aria-hidden="true"></div>
    <div v-if="!mobile" class="rail-panel-group">
      <VlTooltip v-for="item in panels" :key="item.id" placement="right" :text="t(item.label)">
        <VlIconButton class="rail-btn" :icon="item.icon" tone="secondary" surface="transparent" morph-on-hover
          :data-guide="item.id" :active="panelActive(item.id)" :aria-pressed="panelActive(item.id)"
          :aria-label="t(item.label)" @click="emit('panel', item.id)" />
      </VlTooltip>
      <VlDivider class="rail-divider" aria-hidden="true" />
      <VlTooltip placement="right" :text="t('偏好设置')">
        <VlIconButton class="rail-btn" icon="settings" surface="transparent" morph-on-hover
          :aria-label="t('偏好设置')" @click="emit('preferences')" />
      </VlTooltip>
      <VlTooltip placement="right" :text="t('帮助')">
        <VlIconButton class="rail-btn" icon="help-circle" surface="transparent" morph-on-hover
          :aria-label="t('帮助')" @click="emit('help')" />
      </VlTooltip>
    </div>
  </nav>
</template>
