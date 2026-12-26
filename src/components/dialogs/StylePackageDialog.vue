<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { styleText } from '@/core/styleText'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { VlAlert, VlBadge, VlButton, VlEmptyState, VlInput, VlPagination, VlScrollArea, VlSegmentedControl, VlSelect, VlSwitch, VlTag, useToast } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import type { JsonObject, Locale, ObjectRef, StylePackageKind, StylePackagePreview } from '@railability/editor-sdk'
import { BUILD } from '@railability/editor-sdk'
import { useConfirmation } from '@/core/confirmation'
import type { EditorStore } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { objectLabel, options } from '@/core/labels'
import { downloadBlob, sanitizeFilename } from '@/core/storage'
import { renderStationStyleThumbSvg, renderStyleThumbSvg } from '@/components/style-editor/styleThumb'

interface CachedStylePack { packageName?: string | null; version?: string | null; i18n?: JsonObject | null; id: string; name: string; content: string; savedAt: number }
const PACK_CACHE_KEY = 'railx.localStylePacks.v1'
function loadCachedPacks(): CachedStylePack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PACK_CACHE_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.content === 'string') : []
  } catch { return [] }
}
function saveCachedPack(name: string, content: string, { packageName, version, i18n }: StylePackagePreview): CachedStylePack[] {
  if (content.length > 512 * 1024) return loadCachedPacks()
  const list = loadCachedPacks().filter(item => packageName ? item.packageName !== packageName : item.content !== content)
  list.unshift({ id: 'local:' + Date.now(), name, content, i18n, packageName, version, savedAt: Date.now() })
  let total = 0
  const kept: CachedStylePack[] = []
  for (const item of list.slice(0, 12)) {
    if (total + item.content.length > 1.5 * 1024 * 1024) break
    total += item.content.length
    kept.push(item)
  }
  while (kept.length) {
    try {
      localStorage.setItem(PACK_CACHE_KEY, JSON.stringify(kept))
      return kept
    } catch {
      kept.pop()
    }
  }
  return loadCachedPacks()
}
function removeCachedPack(id: string): CachedStylePack[] {
  const next = loadCachedPacks().filter(item => item.id !== id)
  try { localStorage.setItem(PACK_CACHE_KEY, JSON.stringify(next)) } catch { /* quota */ }
  return next
}

const { mode, store, initialFile } = defineProps<{ mode: 'import' | 'export' | null; store: EditorStore; initialFile?: File }>()
const emit = defineEmits<{ close: []; 'open-store': [] }>()
const { locale } = useEditorI18n()
const confirm = useConfirmation()
const toast = useToast()
const filePicker = ref<HTMLInputElement>()
const file = shallowRef<File>()
const builtin = ref('')
const cachedPacks = ref<CachedStylePack[]>(loadCachedPacks())
const preview = shallowRef<StylePackagePreview>()
const previewRevision = ref<number>()
const previewCounts = computed(() => {
  const rows = preview.value?.rows ?? []
  let paths = 0, stations = 0
  for (const r of rows) {
    if (r.kind === 'pathStyles') paths++
    else if (r.kind === 'stationStyles') stations++
  }
  return { paths, stations, icons: rows.length - paths - stations }
})
const scope = ref<'styles' | 'defaults' | 'existing'>('styles')
const name = ref('')
const packageName = ref('')
const version = ref('')
let newPackageName = ''
let identityEdited = false
type Origin = { packageName: string; version: string }
const origins = new Map<string, Origin>()
const validIdentity = computed(() => /^[\w-]+(?:\.[\w-]+)*$/.test(packageName.value) && packageName.value.length <= 128
  && /^\d+(?:\.\d+){0,2}$/.test(version.value) && version.value.split('.').every(n => Number(n) <= 4294967295))
const description = ref('')
const translationLanguage = ref<Locale | ''>('')
const languageOptions = computed(() => [
  { value: '', label: t('默认文案') }, { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' }, { value: 'en', label: 'English' }, { value: 'ja', label: '日本語' },
])
function blankTranslations() {
  return Object.fromEntries(languageOptions.value.slice(1).map(({ value }) => [value, { name: '', description: '' }]))
}
const translations = ref(blankTranslations())
function exportTranslations() {
  const result: JsonObject = {}
  for (const [lang, entry] of Object.entries(translations.value)) {
    const fields = Object.fromEntries(Object.entries(entry).filter(([, value]) => value.trim()).map(([key, value]) => [key, value.trim()]))
    if (Object.keys(fields).length) result[lang] = fields
  }
  return Object.keys(result).length ? result : undefined
}
const settings = ref(false)
const kind = ref<StylePackageKind>('pathStyles')
const query = ref('')
const offset = ref(0)
const error = ref('')
const pending = ref(false)
type Selection = [StylePackageKind, number]
type Row = { origin?: Origin; installed?: boolean; updating?: boolean; image?: string; description?: string; references?: number; required?: boolean; kind: StylePackageKind; index: number; name: string; layers: number; importName?: string; adaptive?: boolean; variants?: number; thumb?: string }
const selected = shallowRef<Map<string, Selection>>(new Map())
const pageSize = 12
const key = (row: Row) => row.kind + '/' + row.index
const translatedRows = computed(() => (preview.value?.rows ?? []).map(row => {
  const name = styleText(row, 'name')
  return { ...row, name, original: row.name, description: styleText(row, 'description'),
    importName: row.importName.startsWith(row.name) ? name + row.importName.slice(row.name.length) : row.importName }
}))
const importRows = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  return translatedRows.value.filter(row => row.kind === kind.value &&
    (row.name.toLocaleLowerCase().includes(term) || row.original.toLocaleLowerCase().includes(term)))
})
const projectRows = computed(() => mode === 'export' && store.info.value ? store.map.value?.list(kind.value, {
  text: query.value.trim(), limit: pageSize, offset: offset.value * pageSize,
}) : undefined)
const rows = computed<Row[]>(() => {
  if (mode === 'import') {
    return importRows.value.slice(offset.value * pageSize, (offset.value + 1) * pageSize).map(row => {
      if (!row.iconSvg) return row
      try {
        const safe = store.map.value!.inspect({ op: 'stationStyleSvg', svg: row.iconSvg, locale: locale.value })
        return { ...row, image: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(safe.svg) }
      } catch { return row }
    })
  }
  const counts = kind.value === 'stationStyles' && store.info.value
    ? store.map.value?.inspect({ op: 'stationStyleUsage' }) : undefined
  const previewColor = store.color.value || '#3674D5'
  return (projectRows.value?.items ?? []).map(style => {
    const raw = style as unknown as JsonObject
    const adaptive = raw.schema === 2
    const variantList = Array.isArray(raw.variants) ? raw.variants as JsonObject[] : []
    const layers = Array.isArray(raw.layers) ? raw.layers.length : 0
    const thumb = kind.value === 'icons'
      ? store.map.value?.inspect({ op: 'iconPreview', id: style.id }) ?? undefined
      : kind.value === 'stationStyles'
      ? renderStationStyleThumbSvg(store.map.value!, style.id, previewColor, locale.value, `${store.generation.value}:${store.styleCatalogVersion.value}`)
      : renderStyleThumbSvg(raw, previewColor, `pkg-pa-${style.id}`)
    return {
      kind: kind.value,
      index: style.id,
      origin: raw.stylePackage as Origin | undefined,
      references: counts ? counts[style.id] ?? 0 : undefined,
      name: objectLabel(style, kind.value),
      layers,
      adaptive,
      variants: variantList.length,
      thumb,
    }
  })
})
const count = computed(() => mode === 'import' ? importRows.value.length : projectRows.value?.total ?? 0)
const missingDependency = computed(() => mode === 'import' && scope.value !== 'styles'
  ? preview.value?.missingStation || translatedRows.value.find(row => row.required && !selected.value.has(key(row)))?.name
  : undefined)
const canApply = computed(() => !missingDependency.value && !pending.value && !store.busy.value && (mode === 'import'
  ? preview.value && !preview.value.downgrade && (selected.value.size > 0 || preview.value.hasDefaults && scope.value !== 'styles')
  : validIdentity.value && !!name.value.trim() && (selected.value.size > 0 || settings.value) && selected.value.size <= 512))
let controller: AbortController | undefined

watch([() => mode, () => initialFile], ([nextMode, nextFile]) => {
  controller?.abort()
  file.value = undefined
  builtin.value = ''
  cachedPacks.value = loadCachedPacks()
  preview.value = undefined
  previewRevision.value = undefined
  selected.value = new Map()
  kind.value = 'pathStyles'
  query.value = ''
  offset.value = 0
  name.value = store.name.value
  origins.clear()
  identityEdited = false
  newPackageName = packageName.value = 'local.' + Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-')
  version.value = '1.0.0'
  description.value = ''
  translationLanguage.value = ''
  translations.value = blankTranslations()
  settings.value = false
  error.value = ''
  pending.value = false
  if (nextMode === 'import' && nextFile) {
    file.value = nextFile
    void readPackage()
  }
}, { immediate: true })
watch([kind, query], () => { offset.value = 0 })
watch(store.generation, () => emit('close'))
onBeforeUnmount(() => controller?.abort())

function selectRows(items: Row[], include?: boolean) {
  const next = new Map(selected.value)
  for (const row of items) {
    if (row.installed || preview.value?.downgrade) continue
    const id = key(row)
    if (row.origin?.packageName && row.origin.version) origins.set(id, row.origin)
    if (include ?? !next.has(id)) next.set(id, [row.kind, row.index])
    else next.delete(id)
  }
  selected.value = next
}

// Keep an existing identity only for an unmixed selection. Respect manual edits.
watch(selected, items => {
  if (mode !== 'export' || identityEdited) return
  const keys = [...items.keys()]
  const source = keys.length ? origins.get(keys[0]) : undefined
  const common = source && keys.every(k => origins.get(k)?.packageName === source.packageName
    && origins.get(k)?.version === source.version)
  packageName.value = common ? source.packageName : newPackageName
  version.value = common ? source.version : '1.0.0'
})

async function readPackage() {
  const map = store.map.value
  if (!map || !file.value && !builtin.value) return
  controller?.abort()
  controller = new AbortController()
  const { signal } = controller
  const revision = store.info.value?.revision
  error.value = ''
  preview.value = undefined
  previewRevision.value = undefined
  selected.value = new Map()
  query.value = ''
  offset.value = 0
  pending.value = true
  try {
    const result = await map.inspectInWorker({ op: 'stylePackagePreview', locale: locale.value, builtin: builtin.value || undefined }, signal, file.value)
    if (signal.aborted || mode !== 'import') return
    if (revision !== store.info.value?.revision) { error.value = t('项目已变化，请重新选择样式包'); return }
    preview.value = result
    previewRevision.value = revision
    kind.value = result.rows.some(row => row.kind === 'pathStyles') ? 'pathStyles' : result.rows.some(row => row.kind === 'stationStyles') ? 'stationStyles' : 'icons'
    scope.value = result.rows.length || !result.hasDefaults ? 'styles' : 'defaults'
    selectRows(translatedRows.value, true)
  } catch (reason) {
    if (!signal.aborted) error.value = reason instanceof Error ? reason.message : String(reason)
  } finally { if (!signal.aborted) pending.value = false }
}

function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = input.files?.[0]
  input.value = ''
  if (!picked) return
  if (picked.size > 16 * 1024 * 1024) {
    controller?.abort()
    pending.value = false
    file.value = undefined
    builtin.value = ''
    preview.value = undefined
    previewRevision.value = undefined
    selected.value = new Map()
    error.value = t('样式包不能超过 16 MiB')
    return
  }
  file.value = picked
  builtin.value = ''
  void readPackage()
}

function chooseBuiltin(value: string | number | null) {
  if (!value) return
  builtin.value = String(value)
  file.value = undefined
  void readPackage()
}

function chooseCachedPack(pack: CachedStylePack) {
  builtin.value = ''
  file.value = new File([pack.content], pack.name, { type: 'application/json' })
  void readPackage()
}

function deleteCachedPack(id: string) {
  cachedPacks.value = removeCachedPack(id)
}

async function apply() {
  const map = store.map.value
  if (!canApply.value || !map) return
  if (mode === 'import' && previewRevision.value !== store.info.value?.revision) {
    error.value = t('项目已变化，请重新选择样式包')
    return
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  const { signal } = current
  const generation = store.generation.value
  const selection = [...selected.value.values()]
  pending.value = true
  error.value = ''
  try {
    if (mode === 'import' && preview.value) {
      const build = preview.value.build
      const newer = build !== null && build > BUILD
      if (newer && !await confirm({
        title: t('此文件由更新版本创建，继续打开？'), description: styleText(preview.value, 'name') || file.value?.name, accept: t('继续'),
      })) return
      if (scope.value === 'existing' && !await confirm({
        title: t('应用到现有线路和车站？'), accept: t('应用'),
      })) return
      if (signal.aborted || generation !== store.generation.value) return
      if (previewRevision.value !== store.info.value?.revision) {
        error.value = t('项目已变化，请重新选择样式包')
        return
      }
      const activeFile = file.value
      const pack = preview.value
      const packName = preview.value.name || activeFile?.name || ''
      const result = await store.editTool({
        op: 'importStylePackage', builtin: builtin.value || undefined, selection, scope: scope.value, locale: locale.value, allowNewerBuild: newer,
      }, activeFile)
      if (result) {
        if (activeFile && activeFile.size <= 512 * 1024) {
          const text = await activeFile.text().catch(() => '')
          if (text) cachedPacks.value = saveCachedPack(packName, text, pack)
        }
        toast.success(t('已导入 {0} 项样式', selection.length))
        if (!signal.aborted) emit('close')
      }
      else error.value = store.error.value
    } else if (mode === 'export') {
      const targets: ObjectRef[] = selection.map(([collection, id]) => ({ collection, id }))
      const result = await map.inspectInWorker({
        op: 'stylePackageExport', packageName: packageName.value, version: version.value, targets, i18n: exportTranslations(), name: name.value.trim(), includeDefaults: settings.value, description: description.value.trim(), locale: locale.value,
      }, signal)
      if (signal.aborted || generation !== store.generation.value) return
      downloadBlob(new Blob([result], { type: 'application/json' }), sanitizeFilename(name.value, 'rails'))
      emit('close')
    }
  } catch (reason) {
    if (!signal.aborted) error.value = reason instanceof Error ? reason.message : String(reason)
  } finally { if (!signal.aborted) pending.value = false }
}
</script>

<template>
  <input ref="filePicker" data-testid="open-style-package" type="file" accept=".rails" hidden @change="chooseFile">
  <EditorDialog :open="mode !== null" :title="t(mode === 'import' ? '导入样式包' : '导出样式包')" @close="!store.busy.value && emit('close')">
    <div class="field-stack">
      <template v-if="mode === 'import'">
        <template v-if="!initialFile">
          <div class="button-row">
            <VlButton variant="secondary" icon="folder" :disabled="pending" @click="filePicker?.click()">{{ t('选择 RAILS 文件') }}</VlButton>
            <VlButton variant="outline" :disabled="pending" @click="emit('open-store')">{{ t('样式商店') }}</VlButton>
            <span v-if="file" class="recovery-filename">{{ file.name }}</span>
          </div>
          <VlAlert v-if="!builtin" tone="warning" data-testid="local-style-package-warning">
            {{ t('请仅从可信来源导入本地样式包。来源不明的 RAILS 文件可能包含异常样式、表达式或 SVG 资源，存在安全隐患。') }}
          </VlAlert>
          <VlSelect :model-value="builtin" :label="t('内置样式包')" :disabled="pending"
            :options="[{ value: '', label: t('选择') }, { value: 'builtin-pack:jr-east', label: t('JR 东日本') }]"
            @update:model-value="chooseBuiltin" />
          <div v-if="cachedPacks.length" class="field-stack">
            <small class="inline-hint">{{ t('已缓存样式包') }}</small>
            <div class="button-row">
              <VlTag v-for="pack in cachedPacks" :key="pack.id" size="sm" clickable closable
                @click="!pending && chooseCachedPack(pack)" @close="deleteCachedPack(pack.id)">{{ styleText(pack, 'name') }} {{ pack.version }}</VlTag>
            </div>
          </div>
        </template>
        <template v-if="preview">
          <strong>{{ styleText(preview, 'name') || file?.name }}</strong>
          <small v-if="preview.packageName" class="inline-hint">{{ preview.packageName }} · <template v-if="preview.installedVersion">{{ preview.installedVersion }} → </template>{{ preview.version }}</small>
          <VlAlert v-if="preview.downgrade" tone="danger">{{ t('项目中已有更高版本，无法降级') }}</VlAlert>
          <small class="inline-hint">{{ t('线路样式 {0} · 车站样式 {1}', previewCounts.paths, previewCounts.stations) }} · {{ t('图标') }} {{ previewCounts.icons }}<template v-if="preview.hasDefaults"> · {{ t('含默认设置') }}</template></small>
          <small v-if="styleText(preview, 'description')" class="inline-hint">{{ styleText(preview, 'description') }}</small>
          <VlSelect v-if="preview.hasDefaults" v-model="scope" :label="t('导入范围')" :disabled="pending"
            :options="options([['styles', '仅导入样式'], ['defaults', '设置为项目默认'], ['existing', '同时应用到现有线路和车站']])" />
        </template>
      </template>
      <template v-else>
        <VlInput v-model="name" :label="t('样式包名称')" :disabled="pending" maxlength="120" />
        <VlInput v-model="packageName" @update:model-value="identityEdited = true" :label="t('包名')" :disabled="pending" maxlength="128" />
        <VlInput v-model="version" @update:model-value="identityEdited = true" :label="t('包版本')" :disabled="pending" placeholder="1.0.0" />
        <small v-if="!validIdentity" class="inline-hint">{{ t('包名可用英文字母、数字、点、横线和下划线，版本示例 1.0.0') }}</small>
        <VlSwitch v-model="settings" :label="t('包含项目默认样式与设置')" :disabled="pending" />
        <VlInput v-model="description" :label="t('说明')" :disabled="pending" maxlength="400" />
        <VlSelect v-model="translationLanguage" :label="t('样式包翻译')" :options="languageOptions" :disabled="pending" />
        <template v-if="translationLanguage">
          <VlInput v-model="translations[translationLanguage].name" :label="t('名称译文')" :disabled="pending" maxlength="120" />
          <VlInput v-model="translations[translationLanguage].description" :label="t('说明译文')" :disabled="pending" maxlength="400" />
        </template>
      </template>
      <template v-if="mode === 'export' || preview?.rows.length">
        <VlSegmentedControl v-segment-accessibility v-model="kind" size="sm" full-width surface="activity" :aria-label="t('样式')"
          :options="[{ value: 'pathStyles', label: t('线路样式') }, { value: 'stationStyles', label: t('车站样式') }, { value: 'icons', label: t('图标') }]" />
        <VlInput v-model="query" prefix-icon="search" :aria-label="t('搜索样式')" :placeholder="t('搜索样式')" clearable />
        <div class="button-row">
          <VlButton size="sm" variant="secondary" :disabled="pending || !rows.length" @click="selectRows(mode === 'import' ? importRows : rows, true)">
            {{ t(mode === 'import' ? '选择筛选结果' : '选择本页') }}
          </VlButton>
          <VlButton size="sm" :disabled="pending || !selected.size" @click="selected = new Map()">{{ t('取消选择') }}</VlButton>
          <VlBadge tone="neutral">{{ t('所选对象') }} · {{ selected.size }}</VlBadge>
        </div>
        <VlScrollArea v-if="rows.length" class="style-package-scroll">
          <ul class="outline-list style-package-list">
            <li v-for="row in rows" :key="key(row)">
              <VlButton class="style-package-row" size="sm" block :disabled="pending || row.installed || preview?.downgrade" :active="selected.has(key(row))"
                :shape="selected.has(key(row)) ? 'pill' : 'rect'" :aria-pressed="selected.has(key(row))" @click="selectRows([row])">
                <span class="style-package-row-main">
                  <span v-if="row.image" class="style-package-thumb"><img :src="row.image" alt=""></span>
                  <span v-else-if="row.thumb" class="style-package-thumb" v-html="row.thumb"></span>
                  <span>{{ row.name }}<small v-if="row.importName && row.name !== row.importName"> → {{ row.importName }}</small></span>
                  <VlBadge v-if="row.adaptive" tone="info" size="xs">{{ t('自适应') }}</VlBadge>
                </span>
                <small v-if="row.description">{{ row.description }}</small>
                <small v-if="row.references !== undefined">{{ t('引用对象 {0} 个', row.references) }}</small>
                <small v-if="row.required">{{ t('默认站点样式') }}</small>
                <small v-if="row.installed">{{ t('已安装') }}</small>
                <small v-else-if="row.updating">{{ t('升级') }}</small>
                <small v-else-if="row.kind !== 'icons'">{{ row.variants ? t('图层 {0} · 变体 {1}', row.layers, row.variants) : t('图层') + ' · ' + row.layers }}</small>
              </VlButton>
            </li>
          </ul>
        </VlScrollArea>
        <VlEmptyState v-else compact :title="t('没有匹配的样式')" />
        <VlPagination v-if="count > pageSize" :page="offset + 1" :total-pages="Math.ceil(count / pageSize)"
          :max-visible="3" @update:page="offset = $event - 1" />
      </template>
      <VlAlert v-if="mode === 'export' && selected.size > 512" tone="danger" role="alert">{{ t('样式包须包含 1～512 个样式') }}</VlAlert>
      <VlAlert v-if="missingDependency" tone="warning">{{ t('缺少默认车站样式 {0}，请选中该样式或仅导入资源', missingDependency) }}</VlAlert>
      <VlAlert v-if="error"  tone="danger" role="alert">{{ error }}</VlAlert>
    </div>
    <template #footer>
      <VlButton :disabled="store.busy.value" @click="emit('close')">{{ t('取消') }}</VlButton>
      <VlButton variant="primary" :disabled="!canApply" :loading="pending" @click="apply()">{{ t(mode === 'import' ? '导入所选样式' : '下载 RAILS') }}</VlButton>
    </template>
  </EditorDialog>
</template>
