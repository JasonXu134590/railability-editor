<script setup lang="ts">
import { computed } from 'vue'
import { VlIconButton } from '@mizauka/valance-ui-vue'
import ChoiceMenu from '@/components/ChoiceMenu.vue'
import { t } from '@/core/i18n'
import type { PanelDock } from '@/core/panelLayout'

const { dock } = defineProps<{ dock: PanelDock }>()
const emit = defineEmits<{ dock: [dock: PanelDock]; reset: []; nudge: [event: KeyboardEvent] }>()
const positions: [PanelDock, string][] = [['left', '固定在左侧'], ['float', '浮动面板'], ['right', '固定在右侧']]
const items = computed(() => [
  ...positions.map(([id, label]) => ({ id, label: t(label), checked: id === dock })),
  { id: 'reset', label: t('恢复默认布局') },
])
</script>

<template>
  <VlIconButton class="panel-grip" size="xs" icon="rail-panel-grip" surface="transparent" :aria-label="t('移动面板')"
    :title="t('拖动移动面板，方向键微调，Esc 取消')" @keydown="emit('nudge', $event)" />
  <ChoiceMenu class="panel-layout-menu" placement="bottom-end" size="xs" icon="rail-panel-layout" :label="t('面板布局')"
    :items="items" @select="id => id === 'reset' ? emit('reset') : emit('dock', id as PanelDock)" />
</template>
