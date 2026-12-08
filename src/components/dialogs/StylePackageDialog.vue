<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { VlAlert, VlBadge, VlButton, VlEmptyState, VlInput, VlPagination, VlScrollArea, VlSegmentedControl, VlSelect, VlSwitch, VlTag, useToast } from '@valance-ui/vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { BUILD, type ObjectRef, type StylePackageKind, type StylePackagePreview } from '@railability/editor-sdk'
import { useConfirmation } from '@/core/confirmation'
import type { EditorStore } from '@/core/editorStore'
import { t, useEditorI18n } from '@/core/i18n'
import { objectLabel, options } from '@/core/labels'
import { downloadBlob, sanitizeFilename } from '@/core/storage'

interface CachedStylePack { id: string; name: string; content: string; savedAt: number }
const PACK_CACHE_KEY = 'railx.localStylePacks.v1'
function loadCachedPacks(): CachedStylePack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PACK_CACHE_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.content === 'string') : []
  } catch { return [] }
}
function saveCachedPack(name: string, content: string): CachedStylePack[] {
  if (content.length > 512 * 1024) return loadCachedPacks()
  const list = loadCachedPacks().filter(item => item.name !== name)
  list.unshift({ id: 'local:' + Date.now(), name, content, savedAt: Date.now() })
  let total = 0
  const kept: CachedStylePack[] = []
  for (const item of list.slice(0, 12)) {
    if (total + item.content.length > 1.5 * 1024 * 1024) break
    total += item.content.length
    kept.push(item)
  }
  try { localStorage.setItem(PACK_CACHE_KEY, JSON.stringify(kept)) } catch { /* quota */ }
  return kept
}
function removeCachedPack(id: string): CachedStylePack[] {
  const next = loadCachedPacks().filter(item => item.id !== id)
  try { localStorage.setItem(PACK_CACHE_KEY, JSON.stringify(next)) } catch { /* quota */ }
  return next
}

const { mode, store } = defineProps<{ mode: 'import' | 'export' | null; store: EditorStore }>()
const emit = defineEmits<{ close: [] }>()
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
    else stations++
  }
  return { paths, stations }
})
const scope = ref<'styles' | 'defaults' | 'existing'>('styles')
const name = ref('')
const description = ref('')
const settings = ref(false)
const kind = ref<StylePackageKind>('pathStyles')
const query = ref('')
const offset = ref(0)
const error = ref('')
const pending = ref(false)
type Selection = [StylePackageKind, number]
type Row = { kind: StylePackageKind; index: number; name: string; layers: number; importName?: string }
const selected = shallowRef<Map<string, Selection>>(new Map())
const pageSize = 12
const key = (row: Row) => row.kind + '/' + row.index
const importRows = computed(() => (preview.value?.rows ?? []).filter(row =>
  row.kind === kind.value && row.name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())))
const projectRows = computed(() => mode === 'export' && store.info.value ? store.map.value?.list(kind.value, {
  text: query.value.trim(), limit: pageSize, offset: offset.value * pageSize,
}) : undefined)
const rows = computed<Row[]>(() => mode === 'import'
  ? importRows.value.slice(offset.value * pageSize, (offset.value + 1) * pageSize)
  : (projectRows.value?.items ?? []).map(style => ({
    kind: kind.value, index: style.id, name: objectLabel(style, kind.value), layers: style.layers.length,
  })))
const count = computed(() => mode === 'import' ? importRows.value.length : projectRows.value?.total ?? 0)
const canApply = computed(() => !pending.value && !store.busy.value && (mode === 'import'
  ? preview.value && (selected.value.size > 0 || preview.value.hasDefaults && scope.value !== 'styles')
  : !!name.value.trim() && (selected.value.size > 0 || settings.value) && selected.value.size <= 512))
let controller: AbortController | undefined

watch(() => mode, () => {
  controller?.abort()
  file.value = undefined
  builtin.value = ''
  preview.value = undefined
  previewRevision.value = undefined
  selected.value = new Map()
  kind.value = 'pathStyles'
  query.value = ''
  offset.value = 0
  name.value = store.name.value
  description.value = ''
  settings.value = false
  error.value = ''
  pending.value = false
}, { immediate: true })
watch([kind, query], () => { offset.value = 0 })
watch(store.generation, () => emit('close'))
onBeforeUnmount(() => controller?.abort())

function selectRows(items: Row[], include?: boolean) {
  const next = new Map(selected.value)
  for (const row of items) {
    const id = key(row)
    if (include ?? !next.has(id)) next.set(id, [row.kind, row.index])
    else next.delete(id)
  }
  selected.value = next
}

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
    kind.value = result.rows.some(row => row.kind === 'pathStyles') ? 'pathStyles' : 'stationStyles'
    scope.value = result.rows.length || !result.hasDefaults ? 'styles' : 'defaults'
    selectRows(result.rows, true)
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
        title: t('此文件由更新版本创建，继续打开？'), description: preview.value.name || file.value?.name, accept: t('继续'),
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
      const packName = preview.value.name || activeFile?.name || ''
      const result = await store.editTool({
        op: 'importStylePackage', builtin: builtin.value || undefined, selection, scope: scope.value, locale: locale.value, allowNewerBuild: newer,
      }, activeFile)
      if (result) {
        if (activeFile && activeFile.size <= 512 * 1024) {
          const text = await activeFile.text().catch(() => '')
          if (text) cachedPacks.value = saveCachedPack(packName, text)
        }
        toast.success(t('已导入 {0} 项样式', selection.length))
        if (!signal.aborted) emit('close')
      }
      else error.value = store.error.value
    } else if (mode === 'export') {
      const targets: ObjectRef[] = selection.map(([collection, id]) => ({ collection, id }))
      const result = await map.inspectInWorker({
        op: 'stylePackageExport', targets, name: name.value.trim(), includeDefaults: settings.value, description: description.value.trim(), locale: locale.value,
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
        <div class="button-row">
          <VlButton variant="secondary" icon="folder" :disabled="pending" @click="filePicker?.click()">{{ t('选择 RAILS 文件') }}</VlButton>
          <span v-if="file" class="recovery-filename">{{ file.name }}</span>
        </div>
        <VlSelect :model-value="builtin" :label="t('内置样式包')" :disabled="pending"
          :options="[{ value: '', label: t('选择') }, ...options([['builtin-pack:jr-east', 'JR East'], ['builtin-pack:tokyo-metro', '东京地铁']])]"
          @update:model-value="chooseBuiltin" />
        <div v-if="cachedPacks.length" class="field-stack">
          <small class="inline-hint">{{ t('已缓存样式包') }}</small>
          <div class="button-row">
            <VlTag v-for="pack in cachedPacks" :key="pack.id" size="sm" clickable closable
              @click="!pending && chooseCachedPack(pack)" @close="deleteCachedPack(pack.id)">{{ pack.name }}</VlTag>
          </div>
        </div>
        <template v-if="preview">
          <strong>{{ preview.name || file?.name }}</strong>
          <small class="inline-hint">{{ t('线路样式 {0} · 车站样式 {1}', previewCounts.paths, previewCounts.stations) }}<template v-if="preview.hasDefaults"> · {{ t('含默认设置') }}</template></small>
          <small v-if="preview.description" class="inline-hint">{{ preview.description }}</small>
          <VlSelect v-if="preview.hasDefaults" v-model="scope" :label="t('导入范围')" :disabled="pending"
            :options="options([['styles', '仅导入样式'], ['defaults', '设置为项目默认'], ['existing', '同时应用到现有线路和车站']])" />
        </template>
      </template>
      <template v-else>
        <VlInput v-model="name" :label="t('样式包名称')" :disabled="pending" maxlength="120" />
        <VlSwitch v-model="settings" :label="t('包含项目默认样式与设置')" :disabled="pending" />
        <VlInput v-model="description" :label="t('说明')" :disabled="pending" maxlength="400" />
      </template>
      <template v-if="mode === 'export' || preview?.rows.length">
        <VlSegmentedControl v-model="kind" size="sm" full-width surface="activity" :aria-label="t('样式')"
          :options="[{ value: 'pathStyles', label: t('线路样式') }, { value: 'stationStyles', label: t('车站样式') }]" />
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
              <VlButton class="style-package-row" size="sm" block :disabled="pending" :active="selected.has(key(row))"
                :shape="selected.has(key(row)) ? 'pill' : 'rect'" :aria-pressed="selected.has(key(row))" @click="selectRows([row])">
                <span>{{ row.name }}<small v-if="row.importName && row.name !== row.importName"> → {{ row.importName }}</small></span>
                <small>{{ t('图层') }} · {{ row.layers }}</small>
              </VlButton>
            </li>
          </ul>
        </VlScrollArea>
        <VlEmptyState v-else compact :title="t('没有匹配的样式')" />
        <VlPagination v-if="count > pageSize" :page="offset + 1" :total-pages="Math.ceil(count / pageSize)"
          :max-visible="3" @update:page="offset = $event - 1" />
      </template>
      <VlAlert v-if="mode === 'export' && selected.size > 512" tone="danger" role="alert">{{ t('样式包须包含 1～512 个样式') }}</VlAlert>
      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    </div>
    <template #footer>
      <VlButton :disabled="store.busy.value" @click="emit('close')">{{ t('取消') }}</VlButton>
      <VlButton variant="primary" :disabled="!canApply" :loading="pending" @click="apply()">{{ t(mode === 'import' ? '导入所选样式' : '下载 RAILS') }}</VlButton>
    </template>
  </EditorDialog>
</template>
