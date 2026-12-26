<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlAccordion, VlButton } from '@mizauka/valance-ui-vue'
import { colorLibrary, normalizeColor, updateColor } from '@/core/colorLibrary'
import { t } from '@/core/i18n'

const props = defineProps<{ value: string; disabled?: boolean; inline?: boolean }>()
const emit = defineEmits<{ pick: [color: string] }>()
const open = ref(false)
const opened = ref(Boolean(props.inline))
const managingSaved = ref(false)
watch(() => colorLibrary.value.saved.length, count => { if (!count) managingSaved.value = false })
const current = computed(() => normalizeColor(props.value))
const saved = computed(() => colorLibrary.value.saved.includes(current.value))
const groups = computed(() => [
  { key: 'recent', label: '近期使用', colors: colorLibrary.value.recent },
  { key: 'saved', label: '收藏颜色', colors: colorLibrary.value.saved },
  { key: 'preset', label: '常用颜色', colors: [
    '#dc2626', '#ea580c', '#d97706', '#eab308', '#65a30d', '#16a34a', '#0d9488', '#0891b2',
    '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#9333ea', '#c026d3', '#db2777', '#e11d48',
    '#7db9d5', '#a7d7c5', '#ffffff', '#e5e7eb', '#9ca3af', '#64748b', '#374151', '#000000',
  ] },
])

function setOpen(value: boolean) {
  open.value = value
  opened.value ||= value
  if (!value) managingSaved.value = false
}

function clickSwatch(groupKey: string, hex: string) {
  if (groupKey === 'saved' && managingSaved.value) {
    updateColor(hex, 'saved')
    if (!colorLibrary.value.saved.length) managingSaved.value = false
    return
  }
  emit('pick', hex)
}
</script>

<template>
  <div v-if="inline" class="color-library-inline field-stack">
    <div class="color-library-bar">
      <VlButton size="xs" variant="outline" :icon="saved ? 'star' : 'plus'" :disabled="disabled || !current" :aria-pressed="saved"
        @click="updateColor(current, 'saved')">{{ t(saved ? '取消收藏颜色' : '收藏当前颜色') }}</VlButton>
      <VlButton v-if="colorLibrary.saved.length" size="xs" variant="ghost" :active="managingSaved" :disabled="disabled"
        @click="managingSaved = !managingSaved">{{ t(managingSaved ? '完成' : '管理收藏') }}</VlButton>
    </div>
    <template v-for="group in groups" :key="group.key">
      <div v-if="group.colors.length" class="color-library-group">
        <span class="color-library-group-label">{{ t(group.label) }}<template v-if="group.key === 'saved' && managingSaved"> · {{ t('点击删除') }}</template></span>
        <div class="color-presets" :class="{ 'is-managing': group.key === 'saved' && managingSaved }" role="group" :aria-label="t(group.label)">
          <VlButton v-for="hex in group.colors" :key="hex" variant="outline" size="xs" class="color-preset-btn"
            :style="{ '--swatch-color': hex }" :aria-label="group.key === 'saved' && managingSaved ? t('删除') + ' ' + hex : hex"
            :title="group.key === 'saved' && managingSaved ? t('点击删除') + ' ' + hex : hex"
            :active="current === hex" :aria-pressed="current === hex"
            :disabled="disabled" @click="clickSwatch(group.key, hex)" />
        </div>
      </div>
    </template>
  </div>
  <VlAccordion v-else class="field-color-library" :title="t('选择颜色')" :model-value="open" bordered @update:model-value="setOpen">
    <div v-if="opened" class="field-stack" :inert="!open" :aria-hidden="!open">
      <div class="color-library-bar">
        <VlButton size="xs" variant="outline" :icon="saved ? 'star' : 'plus'" :disabled="disabled || !current" :aria-pressed="saved"
          @click="updateColor(current, 'saved')">{{ t(saved ? '取消收藏颜色' : '收藏当前颜色') }}</VlButton>
        <VlButton v-if="colorLibrary.saved.length" size="xs" variant="ghost" :active="managingSaved" :disabled="disabled"
          @click="managingSaved = !managingSaved">{{ t(managingSaved ? '完成' : '管理收藏') }}</VlButton>
      </div>
      <template v-for="group in groups" :key="group.key">
        <div v-if="group.colors.length" class="color-library-group">
          <span class="color-library-group-label">{{ t(group.label) }}<template v-if="group.key === 'saved' && managingSaved"> · {{ t('点击删除') }}</template></span>
          <div class="color-presets" :class="{ 'is-managing': group.key === 'saved' && managingSaved }" role="group" :aria-label="t(group.label)">
            <VlButton v-for="hex in group.colors" :key="hex" variant="outline" size="xs" class="color-preset-btn"
              :style="{ '--swatch-color': hex }" :aria-label="group.key === 'saved' && managingSaved ? t('删除') + ' ' + hex : hex"
              :title="group.key === 'saved' && managingSaved ? t('点击删除') + ' ' + hex : hex"
              :active="current === hex" :aria-pressed="current === hex"
              :disabled="disabled" @click="clickSwatch(group.key, hex)" />
          </div>
        </div>
      </template>
    </div>
  </VlAccordion>
</template>
