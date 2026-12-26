<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getLocalizedPaletteName, PRIDE_PALETTES, VlButton, VlPalettePicker, VlSelect, useThemeMode } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { t } from '@/core/i18n'
import { options } from '@/core/labels'

const emit = defineEmits<{ close: [] }>()
const { paletteId, setPalette, themePreference, setThemePreference } = useThemeMode()
const controls = ref<HTMLElement>()

onMounted(() => controls.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus({ preventScroll: true }))
</script>

<template>
  <EditorDialog :open="true" :title="t('颜色主题')" width="540px" @close="emit('close')">
    <div ref="controls" class="field-stack">
      <VlSelect :model-value="themePreference" :label="t('主题')" :options="options([['system', '跟随系统'], ['light', '浅色'], ['dark', '深色']])"
        @update:model-value="setThemePreference($event)" />
      <VlPalettePicker compact :show-pride="false" />
      <section class="theme-pride" aria-labelledby="theme-pride-title">
        <h3 id="theme-pride-title">Pride</h3>
        <div class="theme-pride-options">
          <VlButton v-for="palette in PRIDE_PALETTES" :key="palette.id" class="theme-pride-option"
            :shape="paletteId === palette.id ? 'pill' : 'rect'" :active="paletteId === palette.id" :aria-pressed="paletteId === palette.id"
            :aria-label="getLocalizedPaletteName(palette.id, palette.name)"
            @click="setPalette(palette.id, $event)">
            <span class="theme-pride-flag" aria-hidden="true">
              <span v-for="(color, index) in palette.swatches" :key="index" :style="{ backgroundColor: color }" />
            </span>
          </VlButton>
        </div>
      </section>
    </div>
    <template #footer>
      <VlButton icon="arrow-left" @click="emit('close')">{{ t('返回') }}</VlButton>
    </template>
  </EditorDialog>
</template>

<style scoped>
.theme-pride { display: grid; gap: 8px; min-width: 0; margin-block-start: 4px; }
.theme-pride h3 { margin: 0; color: var(--text-primary); font-size: var(--ui-font-sm); }
.theme-pride-options { display: grid; grid-template-columns: repeat(auto-fit, minmax(44px, 1fr)); gap: 6px; }
.theme-pride-options .theme-pride-option { --btn-h: 38px; padding: 0 6px; }
.theme-pride-flag { display: flex; flex-direction: column; inline-size: 24px; block-size: 15px; }
.theme-pride-flag > span { flex: 1; }
@media (pointer: coarse) {
  .theme-pride-options .theme-pride-option { --btn-h: 44px; }
}
</style>
