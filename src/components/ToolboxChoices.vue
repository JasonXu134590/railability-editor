<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlButton, VlCard, VlEmptyState, VlInput, VlPagination, VlScrollArea, VlSwitch } from '@mizauka/valance-ui-vue'
import type { ToolboxField } from '@/core/toolboxWorker'
import { t } from '@/core/i18n'

const props = defineProps<{ field: ToolboxField }>()
const model = defineModel<string>()
const search = ref('')
const selectedOnly = ref(false)
const page = ref(0)
const size = 30
const selected = computed<Set<string>>(() => {
  try {
    const parsed = JSON.parse(model.value || '[]')
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch { return new Set() }
})
const matches = computed(() => {
  const text = search.value.trim().toLocaleLowerCase()
  return (props.field.options ?? []).filter(option =>
    (!selectedOnly.value || selected.value.has(option.value)) &&
    (!text || option.label.toLocaleLowerCase().includes(text) || option.value.includes(text)))
})
const pages = computed(() => Math.max(1, Math.ceil(matches.value.length / size)))
const hasUnselectedMatches = computed(() => matches.value.some(option => !selected.value.has(option.value)))
watch([search, selectedOnly], () => { page.value = 0 })
watch(pages, count => { page.value = Math.min(page.value, count - 1) })
function choose(value: string, on: boolean) {
  const next = new Set(selected.value)
  if (on) next.add(value)
  else next.delete(value)
  model.value = JSON.stringify([...next])
}
function selectAllMatches() {
  const next = new Set(selected.value)
  for (const option of matches.value) next.add(option.value)
  model.value = JSON.stringify([...next])
}
</script>

<template>
  <VlCard class="multi-options" :title="t(field.label)" bordered padding="sm">
    <VlScrollArea class="multi-options-scroll">
      <div class="multi-options-content">
        <template v-if="(field.options?.length ?? 0) > 1 || search || selectedOnly">
          <VlInput v-model="search" :label="t('搜索选项')" clearable />
          <div class="button-row">
            <VlSwitch v-model="selectedOnly" :label="t('仅看已选')" />
            <VlButton v-if="hasUnselectedMatches" size="xs" @click="selectAllMatches">{{ t('全选') }}</VlButton>
            <VlButton v-if="selected.size" size="xs" @click="model = '[]'">{{ t('清空已选') }}</VlButton>
          </div>
        </template>
        <VlButton v-for="option in matches.slice(page * size, (page + 1) * size)" :key="option.value" block size="sm"
          class="multi-option" shape="rect" :icon="selected.has(option.value) ? 'check' : undefined" :active="selected.has(option.value)"
          :aria-pressed="selected.has(option.value)" @click="choose(option.value, !selected.has(option.value))">{{ option.label }}</VlButton>
        <VlEmptyState v-if="!matches.length" compact :title="t(search || selectedOnly ? '没有匹配对象' : '暂无可选项')" />
        <VlPagination v-if="pages > 1" :page="page + 1" :total-pages="pages" :max-visible="3" @update:page="page = $event - 1" />
      </div>
    </VlScrollArea>
  </VlCard>
</template>
