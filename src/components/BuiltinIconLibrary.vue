<script setup lang="ts">
import { VlButton } from '@mizauka/valance-ui-vue'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const emit = defineEmits<{ place: [symbol: string] }>()
</script>

<template>
  <section class="builtin-icon-library" :aria-label="t('内置图标')">
    <span class="flat-label">{{ t('内置图标') }}</span>
    <div class="builtin-icon-grid">
      <VlButton v-for="icon in store.creationCatalog.value?.icons" :key="icon.symbol" class="builtin-icon-choice" variant="outline"
        :active="store.placementIcon.value === icon.symbol"
        :aria-pressed="store.placementIcon.value === icon.symbol"
        :disabled="store.loading.value || store.busy.value || store.drawingCount.value > 0"
        @click="emit('place', icon.symbol)">
        <span class="builtin-icon-art" aria-hidden="true" v-html="icon.svg"></span>
        <span>{{ t(icon.label) }}</span>
      </VlButton>
    </div>
  </section>
</template>

<style scoped>
.builtin-icon-library { display: grid; gap: 6px; }
.builtin-icon-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 4px; }
.builtin-icon-grid .builtin-icon-choice {
  --btn-h: 48px;
  min-width: 0;
  height: auto;
  min-height: var(--btn-h);
  padding: 4px;
  font-size: var(--ui-font-sm);
  white-space: normal;
  overflow-wrap: anywhere;
}
.builtin-icon-choice :deep(.vl-btn-label) {
  display: grid;
  justify-items: center;
  gap: 3px;
}
.builtin-icon-art { display: flex; }
.builtin-icon-art :deep(svg) { width: 22px; height: 22px; }
</style>
