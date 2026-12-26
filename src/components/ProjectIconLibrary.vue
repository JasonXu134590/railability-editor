<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlBadge, VlButton, VlEmptyState, VlInput, VlPagination, VlSelect } from '@mizauka/valance-ui-vue'
import type { Entity, JsonObject } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { objectLabel } from '@/core/labels'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const emit = defineEmits<{ place: [id: number] }>()

const pageSize = 24
const query = ref('')
const sourceFilter = ref('__all__')
const page = ref(1)

interface ProjectIconEntry {
  id: number
  label: string
  sourceKey: string
  sourceLabel: string
}

function iconSource(item: Entity): { key: string; label: string } {
  const pkg = item.stylePackage as JsonObject | undefined
  if (pkg && typeof pkg === 'object') {
    const pkgName = typeof pkg.packageName === 'string' && pkg.packageName.trim() ? pkg.packageName.trim() : ''
    const displayName = typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.trim() : ''
    if (pkgName || displayName) {
      return { key: 'pkg:' + (pkgName || displayName), label: displayName || pkgName }
    }
  }
  return { key: '__custom__', label: t('自定义图标') }
}

const allIcons = computed<ProjectIconEntry[]>(() => {
  void store.info.value?.revision
  void store.generation.value
  const instance = store.map.value
  const totalCount = store.info.value?.counts.icons ?? 0
  if (!instance || totalCount <= 0) return []
  const items: ProjectIconEntry[] = []
  let offset = 0
  for (;;) {
    const batch = instance.list('icons', { limit: 200, offset })
    for (const item of batch.items) {
      if (item.builtin === true) continue
      const source = iconSource(item)
      items.push({
        id: item.id,
        label: objectLabel(item, 'icons'),
        sourceKey: source.key,
        sourceLabel: source.label,
      })
    }
    offset += batch.items.length
    if (!batch.items.length || offset >= batch.total) break
  }
  return items
})

const sourceOptions = computed(() => {
  const map = new Map<string, { label: string; count: number }>()
  for (const icon of allIcons.value) {
    const existing = map.get(icon.sourceKey)
    if (existing) existing.count += 1
    else map.set(icon.sourceKey, { label: icon.sourceLabel, count: 1 })
  }
  if (map.size <= 1) return []
  return [
    { value: '__all__', label: t('全部图标来源') },
    ...[...map.entries()].map(([value, info]) => ({
      value,
      label: info.label,
      badge: String(info.count),
    })),
  ]
})

watch(sourceOptions, options => {
  if (sourceFilter.value !== '__all__' && !options.some(option => option.value === sourceFilter.value)) {
    sourceFilter.value = '__all__'
  }
})

const filteredIcons = computed(() => {
  const needle = query.value.normalize('NFKC').trim().toLocaleLowerCase()
  const source = sourceFilter.value
  return allIcons.value.filter(icon => {
    if (source !== '__all__' && icon.sourceKey !== source) return false
    if (!needle) return true
    return icon.label.normalize('NFKC').toLocaleLowerCase().includes(needle)
      || icon.sourceLabel.normalize('NFKC').toLocaleLowerCase().includes(needle)
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredIcons.value.length / pageSize)))

watch([query, sourceFilter, store.generation], () => {
  page.value = 1
})
watch(store.generation, () => {
  query.value = ''
  sourceFilter.value = '__all__'
})
watch(totalPages, total => {
  if (page.value > total) page.value = total
})

const pagedIcons = computed(() => {
  void store.info.value?.revision
  const instance = store.map.value
  const start = (page.value - 1) * pageSize
  return filteredIcons.value.slice(start, start + pageSize).map(icon => ({
    ...icon,
    preview: instance?.inspect({ op: 'iconPreview', id: icon.id }) ?? null,
  }))
})
</script>

<template>
  <section v-if="allIcons.length" class="project-icon-library" :aria-label="t('项目图标')">
    <div class="project-icon-header">
      <span class="flat-label">{{ t('项目图标') }}</span>
      <VlBadge tone="neutral" size="xs">{{ filteredIcons.length }}</VlBadge>
    </div>
    <VlSelect v-if="sourceOptions.length" v-model="sourceFilter" :options="sourceOptions" :aria-label="t('按来源筛选')" />
    <VlInput v-if="allIcons.length > 8 || query" v-model="query" prefix-icon="search" clearable
      :placeholder="t('筛选项目图标')" :aria-label="t('筛选项目图标')" />
    <div v-if="pagedIcons.length" class="project-icon-grid">
      <VlButton v-for="icon in pagedIcons" :key="icon.id" class="project-icon-choice" variant="outline"
        :title="icon.label"
        :active="store.placementIcon.value === icon.id"
        :aria-pressed="store.placementIcon.value === icon.id"
        :disabled="store.loading.value || store.busy.value || store.drawingCount.value > 0"
        @click="emit('place', icon.id)">
        <span v-if="icon.preview" class="project-icon-art" aria-hidden="true" v-html="icon.preview"></span>
        <span class="project-icon-name">{{ icon.label }}</span>
      </VlButton>
    </div>
    <VlEmptyState v-else compact :title="t('没有匹配的图标')" :cta-label="t('清除筛选')"
      @action="query = ''; sourceFilter = '__all__'" />
    <VlPagination v-if="totalPages > 1" v-model:page="page" :total-pages="totalPages" :max-visible="3" />
  </section>
</template>

<style scoped>
.project-icon-library { display: grid; gap: 6px; }
.project-icon-header { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.project-icon-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 4px; }
.project-icon-grid .project-icon-choice {
  --btn-h: 52px;
  min-width: 0;
  height: auto;
  min-height: var(--btn-h);
  padding: 4px;
  font-size: var(--ui-font-sm);
  white-space: normal;
  overflow-wrap: anywhere;
}
.project-icon-choice :deep(.vl-btn-label) {
  display: grid;
  justify-items: center;
  gap: 3px;
  width: 100%;
}
.project-icon-art {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}
.project-icon-art :deep(:is(svg, img)) {
  width: 22px;
  height: 22px;
  object-fit: contain;
}
.project-icon-name {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.2;
}
</style>
