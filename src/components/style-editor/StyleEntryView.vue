<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlAccordion, VlAlert, VlBadge, VlButton, VlCard, VlDivider, VlEmptyState, VlIconButton, VlInput, VlPagination, VlSelect } from '@valance-ui/vue'
import type { Collections, Entity, JsonObject, ObjectRef, Page } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'
import { objectLabel, options } from '@/core/labels'
import { renderStyleThumbSvg } from './styleThumb'

type Kind = 'pathStyles' | 'stationStyles'

const props = defineProps<{
  store: EditorStore
  visible: boolean
  kind: Kind
  styles: Page<Collections[Kind]> | null
  templates: { value: string; label: string }[]
  selected?: number
  template: string
  librarySearch: string
  page: number
  stationScope: string
  hasDraft: boolean
  draftDirty: boolean
  draftName: string
  styleTarget?: ObjectRef
  targetObject?: Entity | null
  busy: boolean
}>()

const emit = defineEmits<{
  'update:selected': [id: number | undefined]
  'update:template': [value: string]
  'update:librarySearch': [value: string]
  'update:page': [page: number]
  'update:stationScope': [scope: string]
  resumeDraft: []
  start: [which: 'new' | 'existing' | 'template', scope?: 'shared' | 'object']
  setDefault: []
  pruneUnused: []
  package: [mode: 'import' | 'export']
}>()

const referencesOpen = ref(false)
const referencePage = ref(1)
const thumbCache = new Map<string, { sig: string; svg: string }>()
const styleThumbs = computed<Map<number, string>>(previous => {
  if (!props.visible) return previous ?? new Map()
  const map = new Map<number, string>()
  const list = props.styles?.items ?? []
  const isPath = props.kind === 'pathStyles'
  const color = props.store.color.value || '#2563eb'
  for (const item of list) {
    const cacheKey = `${isPath ? 'p' : 's'}:${item.id}`
    const sig = `${color}:${JSON.stringify(item)}`
    const cached = thumbCache.get(cacheKey)
    if (cached && cached.sig === sig) {
      map.set(item.id, cached.svg)
    } else {
      const svg = renderStyleThumbSvg(item as JsonObject, isPath, color, 's' + item.id)
      thumbCache.set(cacheKey, { sig, svg })
      map.set(item.id, svg)
    }
  }
  if (thumbCache.size > 256) thumbCache.clear()
  return map
})
const referenceInput = ref('')
const referenceKind = ref('all')

const { map, info } = props.store

const defaultStyleId = computed(() => {
  const settings = props.store.projectSettings.value
  const raw = props.kind === 'pathStyles' ? settings?.defaultLineStyleId : settings?.defaultStationStyleId
  return typeof raw === 'number' ? raw : undefined
})

const previewColor = computed(() => String(props.targetObject?.color || '#3674D5'))

const templatePreviewSvg = computed(() => {
  if (!props.visible || !map.value) return ''
  const recipe = map.value.inspect({ op: 'styleRecipe', station: props.kind === 'stationStyles', key: props.template })
  if (!recipe) return ''
  return renderStyleThumbSvg(recipe as JsonObject, props.kind === 'pathStyles', previewColor.value, 'tpl-' + props.template)
})

const references = computed<ObjectRef[]>(previous => {
  if (!props.visible) return previous ?? []
  if (!referencesOpen.value || props.selected === undefined || !info.value) return []
  return map.value?.inspect({ op: 'styleReferences', station: props.kind === 'stationStyles', id: props.selected }) ?? []
})

const referenceLabels = computed(() => {
  const instance = map.value
  const objects = new Map<ObjectRef, Entity | null>()
  return {
    targets: references.value,
    label(target: ObjectRef) {
      let entry = objects.get(target)
      if (entry === undefined) {
        const item = instance?.get(target)
        entry = item ? {
          id: item.id, kind: item.kind, name: item.name, text: item.text,
          secondaryName: item.secondaryName, station: item.station,
        } : null
        objects.set(target, entry)
      }
      return entry ? objectLabel(entry, target.collection) : '#' + target.id
    },
  }
})

const referenceKindOptions = computed(() => props.kind === 'pathStyles'
  ? options([['all', '全部类型'], ['paths', '线路'], ['pathOverrides', '区间样式']])
  : options([['all', '全部类型'], ['nodes', '车站'], ['interchanges', '换乘']]))

const matchingReferences = computed<ObjectRef[]>(previous => {
  if (!props.visible) return previous ?? []
  const labels = referenceLabels.value
  const search = referenceInput.value.trim().toLocaleLowerCase()
  return labels.targets.filter(target => {
    if (referenceKind.value !== 'all' && target.collection !== referenceKind.value) return false
    if (!search) return true
    return String(target.id) === search || labels.label(target).toLocaleLowerCase().includes(search)
  })
})

const referenceRows = computed<{ target: ObjectRef; label: string }[]>(previous => {
  if (!props.visible) return previous ?? []
  return matchingReferences.value.slice((referencePage.value - 1) * 20, referencePage.value * 20)
    .map(target => ({ target, label: referenceLabels.value.label(target) }))
})

watch([() => props.kind, () => props.selected], () => {
  referenceInput.value = ''
  referenceKind.value = 'all'
  referencePage.value = 1
})
watch([referenceInput, referenceKind], () => { referencePage.value = 1 }, { flush: 'sync' })
watch(() => matchingReferences.value.length, length => {
  referencePage.value = Math.min(referencePage.value, Math.max(1, Math.ceil(length / 20)))
})

function handleScopeChange(scope: string) {
  emit('update:stationScope', scope)
  const val = props.targetObject?.[scope]
  emit('update:selected', typeof val === 'number' ? Number(val) : undefined)
}

function styleLayerCount(item: JsonObject) {
  return ((item.layers as JsonObject[] | undefined) ?? []).length
}
</script>

<template>
  <div class="field-stack">
    <VlAlert v-if="hasDraft" :tone="draftDirty ? 'warning' : 'info'" icon="edit" class="style-draft-alert">
      <div class="style-draft-alert-body">
        <span class="style-draft-alert-text">{{ draftName || t('未命名草稿') }}</span>
        <VlButton size="xs" variant="primary" @click="emit('resumeDraft')">{{ t('继续编辑草稿') }}</VlButton>
      </div>
    </VlAlert>

    <VlCard v-if="styleTarget && targetObject" class="style-section-card" padding="sm" bordered>
      <div class="style-section-head">
        <span class="style-section-title">{{ t('当前对象') }}</span>
        <VlBadge tone="secondary" size="xs">{{ objectLabel(targetObject, styleTarget.collection) }}</VlBadge>
      </div>
      <VlSelect v-if="styleTarget.collection === 'nodes'" :model-value="stationScope" :label="t('应用范围')"
        :options="options([['stationStyleId', '车站样式'], ['clusterStyleId', '站簇样式']])"
        @update:model-value="handleScopeChange(String($event))" />
    </VlCard>

    <VlCard class="style-section-card" padding="sm" bordered>
      <div class="style-section-head">
        <span class="style-section-title">{{ t('快速创建') }}</span>
      </div>
      <VlButton size="sm" :variant="hasDraft ? 'neutral' : 'primary'" icon="plus" block
        @click="emit('start', 'new', styleTarget ? 'object' : 'shared')">{{ t('新建样式') }}</VlButton>
      <VlDivider />
      <div class="style-template-row">
        <span v-if="templatePreviewSvg" class="style-layer-thumb style-template-thumb" v-html="templatePreviewSvg"></span>
        <VlSelect :model-value="template" :label="t('样式模板')" :options="templates"
          @update:model-value="emit('update:template', String($event))" />
        <VlButton size="sm" variant="secondary" icon="sparkles"
          @click="emit('start', 'template', styleTarget ? 'object' : 'shared')">{{ t('从模板创建') }}</VlButton>
      </div>
    </VlCard>

    <VlCard class="style-section-card" padding="sm" bordered>
      <div class="style-section-head">
        <div class="style-section-title">
          <span>{{ t('已有样式') }}</span>
          <VlBadge v-if="styles" tone="neutral" size="xs">{{ styles.total }}</VlBadge>
        </div>
        <VlButton v-if="styles?.items.length" size="xs" variant="ghost" icon="trash" :disabled="busy"
          @click="emit('pruneUnused')">{{ t('清理未使用') }}</VlButton>
      </div>
      <VlInput :model-value="librarySearch" clearable prefix-icon="search"
        :aria-label="t('搜索样式')" :placeholder="t('搜索样式')"
        @update:model-value="emit('update:librarySearch', String($event))" />
      <VlEmptyState v-if="!styles?.items.length" compact :title="t('暂无已有样式')" />
      <ul v-else class="style-library-list" role="listbox" :aria-label="t('已有样式')">
        <li v-for="item in styles.items" :key="item.id" class="style-library-item" :class="{ 'is-active': selected === item.id }">
          <VlButton size="sm" shape="rect" variant="ghost" class="style-layer-select"
            role="option" :active="selected === item.id" :aria-selected="selected === item.id"
            @click="emit('update:selected', item.id)"
            @dblclick="emit('update:selected', item.id); emit('start', 'existing')">
            <span class="style-layer-thumb" v-html="styleThumbs.get(item.id)"></span>
            <span class="style-layer-info">
              <span class="style-layer-title">
                <span class="outline-label">{{ objectLabel(item, kind) }}</span>
                <VlBadge v-if="defaultStyleId === item.id" tone="primary" size="xs">{{ t('默认') }}</VlBadge>
              </span>
              <span class="style-layer-meta">{{ t('{0} 个图层', styleLayerCount(item as JsonObject)) }}</span>
            </span>
          </VlButton>
          <VlIconButton size="xs" icon="edit" surface="transparent" :title="t('编辑')" :aria-label="t('编辑') + ' · ' + objectLabel(item, kind)"
            @click.stop="emit('update:selected', item.id); emit('start', 'existing')" />
        </li>
      </ul>
      <VlPagination v-if="styles && styles.total > 70" :page="page + 1" :total-pages="Math.ceil(styles.total / 70)"
        :max-visible="3" @update:page="emit('update:page', $event - 1)" />
      <div class="style-entry-actions">
        <VlButton size="sm" variant="secondary" icon="edit" :disabled="selected === undefined"
          @click="emit('start', 'existing')">{{ t(styleTarget ? '编辑共享样式' : '编辑已有') }}</VlButton>
        <VlButton v-if="styleTarget" size="sm" icon="copy" :disabled="selected === undefined"
          @click="emit('start', 'existing', 'object')">{{ t('为此对象创建副本') }}</VlButton>
        <VlButton size="sm" icon="star" :disabled="selected === undefined || busy"
          @click="emit('setDefault')">{{ t('设为默认') }}</VlButton>
      </div>
    </VlCard>

    <VlAccordion v-if="selected !== undefined" v-model="referencesOpen" class="panel-section" bordered
      :title="t('样式引用')" :count="referencesOpen ? references.length : undefined">
      <div v-if="referencesOpen" class="panel-section-body field-stack">
        <div class="style-ref-filters">
          <VlInput v-model="referenceInput" :aria-label="t('搜索引用对象')" :placeholder="t('搜索引用对象')" prefix-icon="search" clearable />
          <VlSelect v-model="referenceKind" :aria-label="t('按对象类型筛选')" :options="referenceKindOptions" />
        </div>
        <VlEmptyState v-if="!referenceRows.length" compact :title="t('没有匹配的引用对象')" />
        <ul v-else class="outline-list">
          <li v-for="{ target, label } in referenceRows" :key="target.collection + target.id" class="outline-row">
            <VlButton size="sm" shape="rect" class="outline-name" :title="label" @click="store.locate(target, true)">
              <span class="outline-label">{{ label }}</span>
            </VlButton>
          </li>
        </ul>
        <VlPagination v-if="matchingReferences.length > 20" v-model:page="referencePage"
          :total-pages="Math.ceil(matchingReferences.length / 20)" :max-visible="3" />
      </div>
    </VlAccordion>

    <VlAccordion class="panel-section" bordered :title="t('样式包')">
      <div class="panel-section-body button-row">
        <VlButton size="sm" icon="download" :disabled="busy" @click="emit('package', 'import')">{{ t('导入样式包') }}</VlButton>
        <VlButton size="sm" icon="upload" :disabled="busy" @click="emit('package', 'export')">{{ t('导出样式包') }}</VlButton>
      </div>
    </VlAccordion>
  </div>
</template>
