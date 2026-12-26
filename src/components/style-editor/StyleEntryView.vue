<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { styleText } from '@/core/styleText'
import { computed, ref, watch } from 'vue'
import {
  VlAccordion, VlAlert, VlBadge, VlButton, VlCard, VlEmptyState,
  VlIconButton, VlInput, VlPagination, VlPanel, VlSegmentedControl, VlSelect,
} from '@mizauka/valance-ui-vue'
import type { Collections, Entity, JsonObject, ObjectRef, StyleReference } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { objectLabel, options } from '@/core/labels'
import { renderStationStyleThumbSvg, renderStyleThumbSvg } from './styleThumb'

interface PackageText {
  packageName?: string
  version?: string
  id: string
  name: string
  description?: string
}

interface StylePackageGroup extends PackageText {
  kind: 'builtin' | 'package' | 'project'
  builtinLines: { key: string; label: string; ref: `builtin:${string}` }[]
  builtinStations: { key: string; label: string; ref: `builtin:${string}` }[]
  pathStyles: Collections['pathStyles'][]
  stationStyles: Collections['stationStyles'][]
}

type SelectedItem =
  | { kind: 'project-line'; id: number }
  | { kind: 'builtin-line'; key: string }
  | { kind: 'project-station'; id: number }
  | { kind: 'builtin-station'; key: string }

const props = defineProps<{
  store: EditorStore
  visible: boolean
  pathStyles: Collections['pathStyles'][]
  stationStyles: Collections['stationStyles'][]
  templates: { value: string; label: string }[]
  builtinStations: { value: string; label: string }[]
  selected?: number
  template: string
  librarySearch: string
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
  resumeDraft: []
  start: [which: 'new' | 'existing' | 'template', scope?: 'shared' | 'object']
  applySelected: []
  applyRef: [styleRef: StyleReference]
  setDefault: []
  setDefaultRef: [field: 'defaultLineStyleId' | 'defaultStationStyleId' | 'defaultClusterStyleId', refValue: StyleReference]
  pruneUnused: []
  package: [mode: 'import' | 'export' | 'store']
}>()

const { locale } = useEditorI18n()
const { map, info } = props.store

const activePackageId = ref('__builtin__')
const kindFilter = ref<'all' | 'line' | 'station'>('all')
const activeItem = ref<SelectedItem | undefined>()
const referencesOpen = ref(false)
const referencePage = ref(1)
const referenceInput = ref('')
const referenceKind = ref('all')

function packageMeta(item: JsonObject): PackageText | undefined {
  const pkg = item.stylePackage as { id?: unknown; name?: unknown; packageName?: unknown; version?: unknown } | undefined
  if (!pkg || typeof pkg !== 'object') return undefined
  const id = typeof pkg.id === 'string' && pkg.id.trim() ? pkg.id.trim() : ''
  const name = styleText(pkg, 'name').trim()
  if (!id && !name) return undefined
  return {
    packageName: typeof pkg.packageName === 'string' ? pkg.packageName : undefined,
    version: typeof pkg.version === 'string' ? pkg.version : undefined,
    id: id || String(pkg.name || name), name: name || id, description: styleText(pkg, 'description') }
}

const packages = computed<StylePackageGroup[]>(() => {
  const builtinGroup: StylePackageGroup = {
    id: '__builtin__',
    name: t('自带'),
    kind: 'builtin',
    builtinLines: props.templates.map(item => ({
      key: item.value,
      label: item.label,
      ref: `builtin:${item.value}` as const,
    })),
    builtinStations: props.builtinStations.map(item => ({
      key: item.value,
      label: item.label,
      ref: `builtin:${item.value}` as const,
    })),
    pathStyles: [],
    stationStyles: [],
  }

  const importedMap = new Map<string, StylePackageGroup>()
  const customPaths: Collections['pathStyles'][] = []
  const customStations: Collections['stationStyles'][] = []

  const ensureImported = (meta: PackageText) => {
    const key = `pkg:${meta.id}`
    let group = importedMap.get(key)
    if (!group) {
      group = {
        ...meta,
        id: key,
        kind: 'package',
        builtinLines: [],
        builtinStations: [],
        pathStyles: [],
        stationStyles: [],
      }
      importedMap.set(key, group)
    }
    if (meta.description) group.description = meta.description
    return group
  }

  for (const item of props.pathStyles) {
    const meta = packageMeta(item as JsonObject)
    if (meta) ensureImported(meta).pathStyles.push(item)
    else customPaths.push(item)
  }

  for (const item of props.stationStyles) {
    const meta = packageMeta(item as JsonObject)
    if (meta) ensureImported(meta).stationStyles.push(item)
    else customStations.push(item)
  }

  const imported = [...importedMap.values()].sort((a, b) => a.name.localeCompare(b.name))
  const list: StylePackageGroup[] = [builtinGroup, ...imported]

  list.push({
    id: '__project__',
    name: t('项目自定义'),
    kind: 'project',
    builtinLines: [],
    builtinStations: [],
    pathStyles: customPaths,
    stationStyles: customStations,
  })
  return list
})

function packageOfPathStyle(id: number): string {
  const item = props.pathStyles.find(entry => entry.id === id)
  if (!item) return '__project__'
  const meta = packageMeta(item as JsonObject)
  return meta ? `pkg:${meta.id}` : '__project__'
}

watch(() => props.selected, id => {
  if (id === undefined) {
    if (activeItem.value?.kind === 'project-line') activeItem.value = undefined
    return
  }
  activePackageId.value = packageOfPathStyle(id)
  activeItem.value = { kind: 'project-line', id }
}, { immediate: true })

watch(packages, list => {
  if (!list.some(pkg => pkg.id === activePackageId.value)) {
    activePackageId.value = '__builtin__'
  }
})

const activePackage = computed(() =>
  packages.value.find(pkg => pkg.id === activePackageId.value) ?? packages.value[0],
)

const query = computed(() => props.librarySearch.trim().toLocaleLowerCase())

const filteredBuiltinLines = computed(() => {
  if (kindFilter.value === 'station') return []
  const items = activePackage.value?.builtinLines ?? []
  if (!query.value) return items
  return items.filter(item => item.label.toLocaleLowerCase().includes(query.value) || item.key.toLocaleLowerCase().includes(query.value))
})

const filteredPathStyles = computed(() => {
  if (kindFilter.value === 'station') return []
  const items = activePackage.value?.pathStyles ?? []
  if (!query.value) return items
  return items.filter(item => objectLabel(item, 'pathStyles').toLocaleLowerCase().includes(query.value))
})

const filteredBuiltinStations = computed(() => {
  if (kindFilter.value === 'line') return []
  const items = activePackage.value?.builtinStations ?? []
  if (!query.value) return items
  return items.filter(item => item.label.toLocaleLowerCase().includes(query.value) || item.key.toLocaleLowerCase().includes(query.value))
})

const filteredStationStyles = computed(() => {
  if (kindFilter.value === 'line') return []
  const items = activePackage.value?.stationStyles ?? []
  if (!query.value) return items
  return items.filter(item => objectLabel(item, 'stationStyles').toLocaleLowerCase().includes(query.value))
})

const hasAnyMatchingStyles = computed(() =>
  filteredBuiltinLines.value.length > 0 ||
  filteredPathStyles.value.length > 0 ||
  filteredBuiltinStations.value.length > 0 ||
  filteredStationStyles.value.length > 0,
)

const lineCountOf = (pkg: StylePackageGroup) => pkg.builtinLines.length + pkg.pathStyles.length
const stationCountOf = (pkg: StylePackageGroup) => pkg.builtinStations.length + pkg.stationStyles.length

const defaultLineStyleId = computed(() => props.store.projectSettings.value?.defaultLineStyleId as StyleReference | undefined)
const defaultStationStyleId = computed(() => props.store.projectSettings.value?.defaultStationStyleId as StyleReference | undefined)
const defaultClusterStyleId = computed(() => props.store.projectSettings.value?.defaultClusterStyleId as StyleReference | undefined)

const previewColor = computed(() => String(props.targetObject?.color || props.store.color.value || '#3674D5'))
const cacheVersion = computed(() => `${props.store.generation.value}:${props.store.styleCatalogVersion.value}`)

const thumbCache = new Map<string, { sig: string; svg: string }>()
const styleThumbs = computed<Map<number, string>>(previous => {
  if (!props.visible) return previous ?? new Map()
  const result = new Map<number, string>()
  const color = previewColor.value
  for (const item of filteredPathStyles.value) {
    const cacheKey = `p:${item.id}`
    const sig = `${color}:${JSON.stringify(item)}`
    const cached = thumbCache.get(cacheKey)
    if (cached && cached.sig === sig) {
      result.set(item.id, cached.svg)
    } else {
      const svg = renderStyleThumbSvg(item as JsonObject, color, 's' + item.id)
      thumbCache.set(cacheKey, { sig, svg })
      result.set(item.id, svg)
    }
  }
  if (thumbCache.size > 256) thumbCache.clear()
  return result
})

const templateCardCache = new Map<string, Map<string, string>>()
const builtinLineThumbs = computed(() => {
  if (!props.visible || !map.value) return new Map<string, string>()
  const cacheKey = `${previewColor.value}:${props.templates.map(item => item.value).join(',')}`
  const cached = templateCardCache.get(cacheKey)
  if (cached) return cached
  const result = new Map<string, string>()
  for (const tpl of props.templates) {
    const recipe = map.value.inspect({ op: 'styleRecipe', station: false, key: tpl.value })
    result.set(tpl.value, recipe ? renderStyleThumbSvg(recipe as JsonObject, previewColor.value, 'tpl-' + tpl.value) : '')
  }
  if (templateCardCache.size > 24) templateCardCache.clear()
  templateCardCache.set(cacheKey, result)
  return result
})

function stationThumb(refValue: StyleReference): string {
  if (!props.visible || !map.value) return ''
  return renderStationStyleThumbSvg(map.value, refValue, previewColor.value, locale.value, cacheVersion.value)
}

function selectPackage(id: string) {
  activePackageId.value = id
  kindFilter.value = 'all'
  activeItem.value = undefined
  emit('update:selected', undefined)
}

function selectProjectLine(id: number) {
  activeItem.value = { kind: 'project-line', id }
  emit('update:selected', id)
}

function selectBuiltinLine(key: string) {
  activeItem.value = { kind: 'builtin-line', key }
  emit('update:selected', undefined)
  emit('update:template', key)
}

function selectProjectStation(id: number) {
  activeItem.value = { kind: 'project-station', id }
  emit('update:selected', undefined)
}

function selectBuiltinStation(key: string) {
  activeItem.value = { kind: 'builtin-station', key }
  emit('update:selected', undefined)
}

const referenceTarget = computed<{ station: boolean; id: number } | undefined>(() => {
  if (activeItem.value?.kind === 'project-line') return { station: false, id: activeItem.value.id }
  if (activeItem.value?.kind === 'project-station') return { station: true, id: activeItem.value.id }
  return undefined
})

const references = computed<ObjectRef[]>(previous => {
  if (!props.visible) return previous ?? []
  if (!referencesOpen.value || !referenceTarget.value || !info.value) return []
  return map.value?.inspect({
    op: 'styleReferences',
    station: referenceTarget.value.station,
    id: referenceTarget.value.id,
  }) ?? []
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

const referenceKindOptions = computed(() =>
  referenceTarget.value?.station
    ? options([['all', '全部类型'], ['nodes', '车站'], ['interchanges', '换乘']])
    : options([['all', '全部类型'], ['paths', '线路'], ['pathOverrides', '区间样式']]),
)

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

watch(referenceTarget, () => {
  referenceInput.value = ''
  referenceKind.value = 'all'
  referencePage.value = 1
})
watch([referenceInput, referenceKind], () => { referencePage.value = 1 }, { flush: 'sync' })
watch(() => matchingReferences.value.length, length => {
  referencePage.value = Math.min(referencePage.value, Math.max(1, Math.ceil(length / 20)))
})

const filterOptions = computed(() => [
  { value: 'all', label: t('全部') },
  { value: 'line', label: t('线路样式') },
  { value: 'station', label: t('车站样式') },
])

function styleLayerCount(item: JsonObject) {
  return ((item.layers as JsonObject[] | undefined) ?? []).length
}
</script>

<template>
  <div class="style-entry-grid style-packages-grid">
    <!-- Left column: Style Packages List -->
    <div class="style-entry-col style-packages-sidebar">
      <VlPanel class="style-entry-vl-panel" :title="t('样式包')" :badge="String(packages.length)" badge-tone="neutral" scrollable :padded="false">
        <template #header-right>
          <VlButton size="sm" variant="primary" :disabled="busy" @click="emit('package', 'store')">{{ t('样式商店') }}</VlButton>
        </template>
        <div class="style-entry-panel-body">
          <ul class="style-library-list style-package-list" role="listbox" :aria-label="t('样式包')">
            <li v-for="pkg in packages" :key="pkg.id" class="style-library-item" :class="{ 'is-active': activePackageId === pkg.id }">
              <VlButton size="sm" shape="rect" variant="ghost" class="style-layer-select style-package-btn"
                role="option" :active="activePackageId === pkg.id" :aria-selected="activePackageId === pkg.id"
                @click="selectPackage(pkg.id)">
                <span class="style-layer-info">
                  <span class="style-layer-title">
                    <span class="outline-label">{{ pkg.name }}</span>
                    <VlBadge v-if="pkg.kind === 'builtin'" tone="info" size="xs">{{ t('内置') }}</VlBadge>
                    <VlBadge v-else-if="pkg.kind === 'package'" tone="secondary" size="xs">{{ t('样式包') }}</VlBadge>
                    <VlBadge v-else tone="neutral" size="xs">{{ t('自定义') }}</VlBadge>
                  </span>
                  <span class="style-layer-meta">
                    {{ t('{0} 条线路 · {1} 个车站', lineCountOf(pkg), stationCountOf(pkg)) }}
                  </span>
                </span>
              </VlButton>
            </li>
          </ul>
        </div>

        <template #footer>
          <div class="style-entry-actions">
            <VlButton size="xs" variant="outline" icon="download" :disabled="busy" @click="emit('package', 'import')">{{ t('导入样式包') }}</VlButton>
            <VlButton size="xs" variant="outline" icon="upload" :disabled="busy" @click="emit('package', 'export')">{{ t('导出样式包') }}</VlButton>
            <VlButton v-if="pathStyles.length" size="xs" variant="ghost" icon="trash" :disabled="busy" @click="emit('pruneUnused')">{{ t('清理未使用') }}</VlButton>
          </div>
        </template>
      </VlPanel>
    </div>

    <!-- Right column: Active Package Contents -->
    <div class="style-entry-col style-packages-content">
      <VlAlert v-if="hasDraft" :tone="draftDirty ? 'warning' : 'info'" icon="edit" class="style-draft-alert">
        <div class="style-draft-alert-body">
          <span class="style-draft-alert-text">{{ draftName || t('未命名草稿') }}</span>
          <VlButton size="xs" variant="primary" @click="emit('resumeDraft')">{{ t('继续编辑草稿') }}</VlButton>
        </div>
      </VlAlert>

      <VlCard v-if="styleTarget && targetObject" surface="activity" accent-side="left" accent-tone="secondary" bordered padding="sm" class="style-entry-target-card">
        <div class="style-section-head">
          <span class="style-section-title">{{ t('当前对象') }}</span>
          <VlBadge tone="secondary" size="xs">{{ objectLabel(targetObject, styleTarget.collection) }}</VlBadge>
        </div>
      </VlCard>

      <VlPanel class="style-entry-vl-panel" :title="activePackage.name"
        :badge="String(lineCountOf(activePackage) + stationCountOf(activePackage))" badge-tone="neutral" scrollable :padded="false">
        <template #header-right>
          <VlButton size="xs" :variant="hasDraft ? 'outline' : 'primary'" icon="plus"
            @click="emit('start', 'new', styleTarget ? 'object' : 'shared')">{{ t('新建样式') }}</VlButton>
        </template>

        <template #toolbar>
          <div class="style-package-toolbar">
            <VlInput :model-value="librarySearch" clearable prefix-icon="search"
              :aria-label="t('搜索样式')" :placeholder="t('搜索样式')"
              @update:model-value="emit('update:librarySearch', String($event))" />
            <VlSegmentedControl v-segment-accessibility v-model="kindFilter" size="sm" :aria-label="t('按样式类型筛选')" :options="filterOptions" />
          </div>
        </template>

        <div class="style-entry-panel-body style-package-body">
          <small v-if="activePackage.packageName" class="inline-hint">{{ activePackage.packageName }} · {{ activePackage.version }}</small>
          <small v-if="activePackage.description" class="inline-hint">{{ activePackage.description }}</small>
          <VlEmptyState v-if="!hasAnyMatchingStyles" compact
            :title="query ? t('没有匹配的样式') : t('暂无已有样式')" />

          <!-- Line Styles Section -->
          <section v-if="filteredBuiltinLines.length || filteredPathStyles.length" class="style-pkg-section">
            <div class="style-pkg-section-head">
              <strong>{{ t('线路样式') }}</strong>
              <VlBadge tone="neutral" size="xs">{{ filteredBuiltinLines.length + filteredPathStyles.length }}</VlBadge>
            </div>

            <div v-if="filteredBuiltinLines.length" class="style-template-gallery" role="listbox" :aria-label="t('线路样式')">
              <VlButton
                v-for="tpl in filteredBuiltinLines"
                :key="tpl.key"
                size="sm"
                shape="rect"
                variant="outline"
                class="style-template-card"
                role="option"
                :active="activeItem?.kind === 'builtin-line' && activeItem.key === tpl.key"
                :aria-selected="activeItem?.kind === 'builtin-line' && activeItem.key === tpl.key"
                @click="selectBuiltinLine(tpl.key)"
                @dblclick="selectBuiltinLine(tpl.key); emit('start', 'template', styleTarget ? 'object' : 'shared')">
                <span class="style-template-card-thumb" v-html="builtinLineThumbs.get(tpl.key)"></span>
                <span class="style-template-card-label">
                  {{ tpl.label }}
                  <VlBadge v-if="defaultLineStyleId === tpl.ref" tone="primary" size="xs">{{ t('默认') }}</VlBadge>
                </span>
              </VlButton>
            </div>

            <ul v-if="filteredPathStyles.length" class="style-library-list" role="listbox" :aria-label="t('线路样式')">
              <li v-for="item in filteredPathStyles" :key="item.id" class="style-library-item"
                :class="{ 'is-active': activeItem?.kind === 'project-line' && activeItem.id === item.id }">
                <VlButton size="sm" shape="rect" variant="ghost" class="style-layer-select"
                  role="option"
                  :active="activeItem?.kind === 'project-line' && activeItem.id === item.id"
                  :aria-selected="activeItem?.kind === 'project-line' && activeItem.id === item.id"
                  @click="selectProjectLine(item.id)"
                  @dblclick="selectProjectLine(item.id); emit('start', 'existing')">
                  <span class="style-layer-thumb style-library-thumb" v-html="styleThumbs.get(item.id)"></span>
                  <span class="style-layer-info">
                    <span class="style-layer-title">
                      <span class="outline-label">{{ objectLabel(item, 'pathStyles') }}</span>
                      <VlBadge v-if="defaultLineStyleId === item.id" tone="primary" size="xs">{{ t('默认') }}</VlBadge>
                    </span>
                    <span class="style-layer-meta">{{ t('{0} 个图层', styleLayerCount(item as JsonObject)) }}</span>
                  </span>
                </VlButton>
                <VlIconButton size="xs" icon="edit" surface="transparent" :title="t('编辑')"
                  :aria-label="t('编辑') + ' · ' + objectLabel(item, 'pathStyles')"
                  @click.stop="selectProjectLine(item.id); emit('start', 'existing')" />
              </li>
            </ul>
          </section>

          <!-- Station Styles Section -->
          <section v-if="filteredBuiltinStations.length || filteredStationStyles.length" class="style-pkg-section">
            <div class="style-pkg-section-head">
              <strong>{{ t('车站样式') }}</strong>
              <VlBadge tone="neutral" size="xs">{{ filteredBuiltinStations.length + filteredStationStyles.length }}</VlBadge>
            </div>

            <div class="style-template-gallery style-station-gallery" role="listbox" :aria-label="t('车站样式')">
              <VlButton
                v-for="st in filteredBuiltinStations"
                :key="st.key"
                size="sm"
                shape="rect"
                variant="outline"
                class="style-template-card"
                role="option"
                :active="activeItem?.kind === 'builtin-station' && activeItem.key === st.key"
                :aria-selected="activeItem?.kind === 'builtin-station' && activeItem.key === st.key"
                @click="selectBuiltinStation(st.key)">
                <span class="style-template-card-thumb style-station-card-thumb" v-html="stationThumb(st.ref)"></span>
                <span class="style-template-card-label">
                  {{ st.label }}
                  <VlBadge v-if="defaultStationStyleId === st.ref" tone="primary" size="xs">{{ t('默认') }}</VlBadge>
                  <VlBadge v-if="defaultClusterStyleId === st.ref" tone="secondary" size="xs">{{ t('换乘') }}</VlBadge>
                </span>
              </VlButton>

              <VlButton
                v-for="item in filteredStationStyles"
                :key="item.id"
                size="sm"
                shape="rect"
                variant="outline"
                class="style-template-card"
                role="option"
                :active="activeItem?.kind === 'project-station' && activeItem.id === item.id"
                :aria-selected="activeItem?.kind === 'project-station' && activeItem.id === item.id"
                @click="selectProjectStation(item.id)">
                <span class="style-template-card-thumb style-station-card-thumb" v-html="stationThumb(item.id)"></span>
                <span class="style-template-card-label">
                  {{ objectLabel(item, 'stationStyles') }}
                  <VlBadge v-if="defaultStationStyleId === item.id" tone="primary" size="xs">{{ t('默认') }}</VlBadge>
                  <VlBadge v-if="defaultClusterStyleId === item.id" tone="secondary" size="xs">{{ t('换乘') }}</VlBadge>
                </span>
              </VlButton>
            </div>
          </section>
        </div>

        <template #footer>
          <div class="style-entry-actions">
            <template v-if="activeItem?.kind === 'project-line'">
              <VlButton v-if="styleTarget" size="sm" variant="primary" icon="check" :disabled="busy"
                @click="emit('applySelected')">{{ t('应用到当前对象') }}</VlButton>
              <VlButton size="sm" variant="outline" icon="edit"
                @click="emit('start', 'existing')">{{ t(styleTarget ? '编辑共享样式' : '编辑已有') }}</VlButton>
              <VlButton v-if="styleTarget" size="sm" variant="outline" icon="copy"
                @click="emit('start', 'existing', 'object')">{{ t('为此对象创建副本') }}</VlButton>
              <VlButton size="sm" variant="ghost" icon="star" :disabled="busy"
                @click="emit('setDefault')">{{ t('设为默认') }}</VlButton>
            </template>

            <template v-else-if="activeItem?.kind === 'builtin-line'">
              <VlButton v-if="styleTarget" size="sm" variant="primary" icon="check" :disabled="busy"
                @click="emit('applyRef', `builtin:${activeItem.key}`)">{{ t('应用到当前对象') }}</VlButton>
              <VlButton size="sm" :variant="styleTarget ? 'outline' : 'primary'" icon="sparkles"
                @click="emit('start', 'template', styleTarget ? 'object' : 'shared')">{{ t('从模板创建') }}</VlButton>
              <VlButton size="sm" variant="ghost" icon="star" :disabled="busy"
                @click="emit('setDefaultRef', 'defaultLineStyleId', `builtin:${activeItem.key}`)">{{ t('设为默认') }}</VlButton>
            </template>

            <template v-else-if="activeItem?.kind === 'builtin-station'">
              <VlButton size="sm" variant="outline" icon="star" :disabled="busy"
                @click="emit('setDefaultRef', 'defaultStationStyleId', `builtin:${activeItem.key}`)">{{ t('设为默认车站样式') }}</VlButton>
              <VlButton size="sm" variant="ghost" icon="star" :disabled="busy"
                @click="emit('setDefaultRef', 'defaultClusterStyleId', `builtin:${activeItem.key}`)">{{ t('设为默认换乘样式') }}</VlButton>
            </template>

            <template v-else-if="activeItem?.kind === 'project-station'">
              <VlButton size="sm" variant="outline" icon="star" :disabled="busy"
                @click="emit('setDefaultRef', 'defaultStationStyleId', activeItem.id)">{{ t('设为默认车站样式') }}</VlButton>
              <VlButton size="sm" variant="ghost" icon="star" :disabled="busy"
                @click="emit('setDefaultRef', 'defaultClusterStyleId', activeItem.id)">{{ t('设为默认换乘样式') }}</VlButton>
            </template>

            <small v-else class="style-helper-note">{{ t('选择左侧样式包中的线路或车站样式进行操作') }}</small>
          </div>
        </template>
      </VlPanel>

      <VlAccordion v-if="referenceTarget" v-model="referencesOpen" class="panel-section" bordered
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
    </div>
  </div>
</template>
