<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import StyleHatchFields from './StyleHatchFields.vue'
import StyleEntryView from './style-editor/StyleEntryView.vue'
import StyleLayerStack from './style-editor/StyleLayerStack.vue'
import StylePreviewCanvas from './style-editor/StylePreviewCanvas.vue'
import StyleColorField from './style-editor/StyleColorField.vue'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  VlAccordion, VlAlert, VlBadge, VlButton, VlDivider, VlEmptyState,
  VlInput, VlPagination, VlScrollArea, VlSegmentedControl, VlSelect, VlSlider, VlSwitch,
} from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import type { Collection, Collections, Command, Entity, JsonObject, JsonValue, ObjectRef, PathStyle } from '@railability/editor-sdk'
import { sameObject, type EditorStore } from '@/core/editorStore'
import { defaultStyleChange, stationEditPlan } from '@/core/stationEditPlan'
import { useConfirmation } from '@/core/confirmation'
import { t } from '@/core/i18n'
import { objectLabel, options } from '@/core/labels'
import { hatchValue, normalizeHatch } from '@/core/styleHatch'

interface Draft {
  initial: string
  initialValue: JsonObject
  value: JsonObject
  target?: ObjectRef
  id?: number
  scope: 'shared' | 'object'
}

const { store, visible } = defineProps<{ store: EditorStore; visible: boolean }>()
const emit = defineEmits<{ close: []; package: [mode: 'import' | 'export' | 'store'] }>()

const draft = shallowRef<Draft>()
const screen = ref<'entry' | 'edit'>('entry')
const selected = ref<number>()
const template = ref('solid')
const layerIndex = ref(0)
const hiddenLayers = ref<Set<number>>(new Set())
const editRefsOpen = ref(false)
const editRefFilter = ref('')
const editRefKind = ref('all')
const editRefPage = ref(1)
const error = ref('')

const undoDraft = shallowRef<{ value: JsonObject; layerIndex: number }[]>([])
const redoDraft = shallowRef<{ value: JsonObject; layerIndex: number }[]>([])
let inputHistoryKey = ''
const librarySearch = ref('')
const pending = shallowRef<() => void>()
let pendingCancel: (() => void) | undefined

const { map, info, busy, styleTarget, generation } = store
const confirm = useConfirmation()

function listAllStyles<C extends 'pathStyles' | 'stationStyles'>(collection: C): Collections[C][] {
  const instance = map.value
  if (!instance) return []
  const items: Collections[C][] = []
  let offset = 0
  for (;;) {
    const batch = instance.list(collection, { limit: 200, offset })
    items.push(...batch.items)
    offset += batch.items.length
    if (batch.items.length === 0 || offset >= batch.total) break
  }
  return items
}

const pathStyles = computed<Collections['pathStyles'][]>(previous => {
  if (!visible) return previous ?? []
  void generation.value
  void store.styleCatalogVersion.value
  return !store.loading.value && map.value ? listAllStyles('pathStyles') : []
})

const stationStyles = computed<Collections['stationStyles'][]>(previous => {
  if (!visible) return previous ?? []
  void generation.value
  void store.styleCatalogVersion.value
  return !store.loading.value && map.value ? listAllStyles('stationStyles') : []
})

const templates = computed(() =>
  store.creationCatalog.value?.lines?.map(([value, label]) => ({ value, label })) ?? [],
)

const builtinStations = computed(() =>
  store.creationCatalog.value?.stations?.map(([value, label]) => ({ value, label })) ?? [],
)

const dirty = computed(() => !!draft.value && draft.value.value !== draft.value.initialValue)
function hasUnsavedChanges() {
  return !!draft.value && draft.value.value !== draft.value.initialValue && JSON.stringify(draft.value.value) !== draft.value.initial
}
defineExpose({ hasUnsavedChanges })

const targetObject = computed(() => info.value && styleTarget.value ? map.value?.get(styleTarget.value) ?? null : null)

function put<C extends Collection>(collection: C, value: Collections[C]): Command {
  return { op: 'put', collection, value } as Command
}

const scopeLabel = computed(() => {
  const target = draft.value?.target
  if (draft.value?.scope === 'shared' || !target) return t('共享线路样式')
  return t(target.collection === 'pathOverrides' ? '区间样式' : '整线样式')
})

const formLayers = computed<JsonObject[]>(() => (draft.value?.value.layers as JsonObject[] | undefined) ?? [])
const current = computed<JsonObject | undefined>(() => formLayers.value[layerIndex.value])

const defaultLineColor = computed(() => String(targetObject.value?.color || '#e85d48'))
const previewLineWidth = computed(() => {
  const base = Number(store.projectSettings.value?.lineWidth)
  const projectWidth = Number.isFinite(base) && base > 0 ? base : 14
  const factor = targetObject.value && Number.isFinite(Number(targetObject.value.width)) && Number(targetObject.value.width) > 0
    ? Number(targetObject.value.width)
    : 1
  return projectWidth * factor
})
const canRemoveLayer = computed(() => formLayers.value.length > 1)

const styleName = computed({
  get: () => String(draft.value?.value.name ?? ''),
  set: value => update('name', value, 'name'),
})

const opacityNumeric = computed(() => {
  const raw = current.value?.opacity
  const n = raw === undefined ? 1 : Number(raw)
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1
})
const opacityPercent = computed(() => Math.round(opacityNumeric.value * 100))

const dashPair = computed<[number, number] | null>(() => {
  if (!current.value) return null
  const parts = String(current.value.dash ?? '').trim().split(/[ ,]+/).filter(Boolean).map(Number)
  if (parts.length !== 2 || parts.some(v => !Number.isFinite(v) || v < 0)) return null
  return [parts[0], parts[1]]
})

const pathColorModes = computed(() => [
  { value: 'line', label: t('线路色') },
  { value: 'background', label: t('背景色') },
  { value: 'custom', label: t('自定义') },
])

const capOptions = computed(() => [
  { value: 'inherit', label: t('跟随') },
  { value: 'round', label: t('圆形') },
  { value: 'butt', label: t('平齐') },
  { value: 'square', label: t('方形') },
])

const dashPresets = [
  { label: '实线', value: '' },
  { label: '短虚线', value: '1 1' },
  { label: '长虚线', value: '2 1' },
  { label: '点划线', value: '2 1 0.5 1' },
] as const

const numeric = [
  { field: 'width', label: '线宽', fallback: 1, min: 0.1, max: 5, step: 0.1 },
  { field: 'offset', label: '偏移', fallback: 0, min: -40, max: 40, step: 0.5 },
] as const

const editRefKindOptions = computed(() =>
  options([['all', '全部类型'], ['paths', '线路'], ['pathOverrides', '区间样式']]),
)

const editReferences = computed(() => {
  const id = draft.value?.id
  if (!visible || screen.value !== 'edit' || !editRefsOpen.value || id === undefined || !info.value) return []
  return map.value?.inspect({ op: 'styleReferences', station: false, id }) ?? []
})

const editReferenceLabels = computed(() => {
  const instance = map.value
  const cache = new Map<ObjectRef, string>()
  return {
    targets: editReferences.value,
    label(target: ObjectRef) {
      let text = cache.get(target)
      if (text === undefined) {
        const item = instance?.get(target)
        text = item ? objectLabel(item as Entity, target.collection) : '#' + target.id
        cache.set(target, text)
      }
      return text
    },
  }
})

const editMatchingReferences = computed(() => {
  if (!visible || screen.value !== 'edit') return []
  const search = editRefFilter.value.trim().toLocaleLowerCase()
  const { targets, label } = editReferenceLabels.value
  return targets.filter(target => {
    if (editRefKind.value !== 'all' && target.collection !== editRefKind.value) return false
    if (!search) return true
    return String(target.id) === search || label(target).toLocaleLowerCase().includes(search)
  })
})

const editReferenceRows = computed(() => {
  const { label } = editReferenceLabels.value
  const filtered = editMatchingReferences.value
  return {
    total: filtered.length,
    items: filtered.slice((editRefPage.value - 1) * 20, editRefPage.value * 20).map(target => ({
      target, label: label(target),
    })),
  }
})
watch([editRefFilter, editRefKind], () => { editRefPage.value = 1 }, { flush: 'sync' })
watch(() => editMatchingReferences.value.length, length => {
  editRefPage.value = Math.min(editRefPage.value, Math.max(1, Math.ceil(length / 20)))
})

function numericSliderValue(field: string, fallback: number, min: number, max: number) {
  const n = Number(current.value?.[field] ?? fallback)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}

function setDashPart(index: 0 | 1, value: number) {
  const pair = dashPair.value ?? [2, 1]
  const next: [number, number] = [pair[0], pair[1]]
  next[index] = Math.round(value * 10) / 10
  setLayer('dash', `${next[0]} ${next[1]}`, true)
}

function toggleLayerHidden(index: number) {
  const next = new Set(hiddenLayers.value)
  if (next.has(index)) next.delete(index)
  else next.add(index)
  hiddenLayers.value = next
}

watch(generation, () => {
  draft.value = undefined
  clearDraftHistory()
  selected.value = undefined
  pending.value = undefined
  screen.value = 'entry'
})

watch(styleTarget, (target, prev) => {
  if (!target) return
  if (target.collection !== 'paths' && target.collection !== 'pathOverrides') {
    styleTarget.value = undefined
    return
  }
  if (sameObject(target, draft.value?.target)) { screen.value = 'edit'; return }
  navigate(() => {
    selected.value = undefined
    const item = targetObject.value
    const reference = item?.styleId
    if (typeof reference === 'number') selected.value = reference
    else if (typeof reference === 'string' && reference.startsWith('builtin:')) template.value = reference.slice(8)
    screen.value = 'entry'
    draft.value = undefined
  }, () => {
    styleTarget.value = prev ?? draft.value?.target
  })
}, { immediate: true })

function navigate(action: () => void, onCancel?: () => void) {
  if (hasUnsavedChanges()) {
    pending.value = action
    pendingCancel = onCancel
  } else {
    action()
  }
}

function cancelPending() {
  const cancel = pendingCancel
  pendingCancel = undefined
  pending.value = undefined
  cancel?.()
}

function acceptPending() {
  const action = pending.value
  pendingCancel = undefined
  pending.value = undefined
  action?.()
}

function firstLayer(): JsonObject {
  return { colorMode: 'line', width: 1, cap: 'round' }
}

function start(which: 'new' | 'existing' | 'template', scope: Draft['scope'] = 'shared') {
  navigate(() => {
    let value: JsonObject
    const id = which === 'existing' ? selected.value : undefined
    const existing = id !== undefined ? map.value?.get({ collection: 'pathStyles', id }) : undefined
    if (existing) value = structuredClone(existing)
    else {
      const recipe = which === 'template' ? map.value?.inspect({
        op: 'styleRecipe', station: false, key: template.value,
      }) : undefined
      value = recipe
        ? { ...recipe, name: String(recipe.name || templates.value.find(item => item.value === template.value)?.label || '') }
        : { name: '', layers: [firstLayer()] }
    }
    if (existing && scope === 'object') {
      delete value.id
      delete value.locked
      value.name = String(value.name || t('样式')) + ' · ' + t('副本')
    }
    const target = styleTarget.value
    draft.value = { value, initial: JSON.stringify(value), initialValue: value, id: scope === 'shared' ? id : undefined, target, scope }
    clearDraftHistory()
    hiddenLayers.value = new Set()
    editRefsOpen.value = false
    editRefFilter.value = ''
    editRefKind.value = 'all'
    editRefPage.value = 1
    screen.value = 'edit'
    layerIndex.value = 0
    error.value = ''
  })
}

function clearDraftHistory() {
  undoDraft.value = []
  redoDraft.value = []
  inputHistoryKey = ''
}

function replaceValue(value: JsonObject, input = '') {
  if (!draft.value || draft.value.value === value) return
  if (!input || inputHistoryKey !== input) {
    undoDraft.value = [...undoDraft.value.slice(-99), {
      value: draft.value.value,
      layerIndex: layerIndex.value,
    }]
  }
  redoDraft.value = []
  inputHistoryKey = input
  draft.value = { ...draft.value, value }
}

function stepHistory(direction: 'undo' | 'redo') {
  if (!draft.value) return
  const from = direction === 'undo' ? undoDraft : redoDraft
  const to = direction === 'undo' ? redoDraft : undoDraft
  const entry = from.value.at(-1)
  if (!entry) return
  to.value = [...to.value, {
    value: draft.value.value,
    layerIndex: layerIndex.value,
  }]
  from.value = from.value.slice(0, -1)
  draft.value = { ...draft.value, value: entry.value }
  layerIndex.value = Math.min(entry.layerIndex, Math.max(0, formLayers.value.length - 1))
  hiddenLayers.value = new Set()
  inputHistoryKey = ''
  error.value = ''
}

function editKey(event: KeyboardEvent) {
  if (!draft.value || screen.value !== 'edit') return
  const key = event.key.toLowerCase()
  if ((event.ctrlKey || event.metaKey) && !event.altKey && key === 's') {
    event.preventDefault()
    event.stopPropagation()
    if (!busy.value) void save()
    return
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || key === 'y') &&
      !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
    event.preventDefault()
    event.stopPropagation()
    stepHistory(event.shiftKey || key === 'y' ? 'redo' : 'undo')
  }
}

async function applyStyleRef(styleRef: number | `builtin:${string}`) {
  const target = styleTarget.value
  if (!target || busy.value) return
  const ok = await store.perform(async instance => {
    const object = instance.get(target)
    if (!object) throw new Error(t('对象已不存在'))
    await instance.edit([put(target.collection, { ...object, styleId: styleRef } as Collections[typeof target.collection])])
    return true
  })
  if (ok) emit('close')
}

async function applySelectedStyle() {
  if (selected.value !== undefined) await applyStyleRef(selected.value)
}

function duplicateLayer() {
  if (!current.value) return
  const copy = structuredClone(current.value)
  const list = [...formLayers.value]
  const at = layerIndex.value
  list.splice(at + 1, 0, copy)
  setLayers(list)
  hiddenLayers.value = new Set([...hiddenLayers.value].map(i => (i > at ? i + 1 : i)))
  layerIndex.value++
}

function addLayer() {
  const layers = formLayers.value
  setLayers([...layers, firstLayer()])
  layerIndex.value = layers.length
}

function reorder(from: number, to: number) {
  if (to < 0 || to >= formLayers.value.length || from === to) return
  const layers = [...formLayers.value]
  layers.splice(to, 0, layers.splice(from, 1)[0])
  setLayers(layers)
  hiddenLayers.value = new Set([...hiddenLayers.value].map(i => {
    if (i === from) return to
    if (from < to && i > from && i <= to) return i - 1
    if (from > to && i >= to && i < from) return i + 1
    return i
  }))
  layerIndex.value = to
}

async function removeLayer() {
  if (!canRemoveLayer.value) return
  if (!await confirm({ title: t('删除所选样式图层？'), accept: t('删除'), danger: true })) return
  const removed = layerIndex.value
  const layers = formLayers.value.filter((_, i) => i !== removed)
  setLayers(layers)
  hiddenLayers.value = new Set([...hiddenLayers.value].filter(i => i !== removed).map(i => (i > removed ? i - 1 : i)))
  layerIndex.value = Math.max(0, removed - 1)
}

async function setDefaultStyle(field: 'defaultLineStyleId' | 'defaultStationStyleId' | 'defaultClusterStyleId', refValue: number | `builtin:${string}`) {
  const pending = await store.perform(async instance => {
    const { commands, impact, cluster } = defaultStyleChange(instance, field, refValue)
    const plan = stationEditPlan(instance, commands, cluster)
    if (impact && (impact.incompatible || impact.removedVariants)) return { plan, impact }
    await plan.commit(instance)
    store.invalidateStyleCatalog()
  })
  if (!pending) return
  const { plan, impact } = pending
  if (await confirm({
    title: t(plan.cluster ? '设为默认换乘样式' : '设为默认车站样式'),
    description: [t('涉及 {0} 站，其中已锁定 {1} 站', impact.stations, impact.locked),
      t('未沿用 {0} 项参数和 {1} 项变体', impact.incompatible, impact.removedVariants)].join(' · '),
    accept: t('应用'),
  })) {
    if (await store.perform(plan.commit)) store.invalidateStyleCatalog()
  }
}

async function setAsDefaultStyle() {
  if (selected.value === undefined) return
  await setDefaultStyle('defaultLineStyleId', selected.value)
}

async function pruneUnusedStyles() {
  const instance = map.value
  if (!instance) return
  // Scan all pages of pathStyles instead of only the current page.
  const allItems: Collections['pathStyles'][] = []
  let offset = 0
  for (;;) {
    const batch = instance.list('pathStyles', { limit: 200, offset })
    allItems.push(...batch.items)
    offset += batch.items.length
    if (batch.items.length === 0 || offset >= batch.total) break
  }
  const unused = allItems.filter(item =>
    !item.locked && instance.inspect({ op: 'styleReferences', station: false, id: item.id }).length === 0,
  )
  if (!unused.length) return
  const ok = await confirm({
    title: t('清理未使用的样式？'),
    description: t('将删除 {0} 个未被引用的样式（支持撤销）', unused.length),
    accept: t('清理'),
    danger: true,
  })
  if (!ok) return
  await store.perform(cur => cur.edit(unused.map(item => ({ op: 'remove' as const, target: { collection: 'pathStyles', id: item.id } }))))
  store.invalidateStyleCatalog()
  if (selected.value !== undefined && unused.some(item => item.id === selected.value)) selected.value = undefined
}

function update(key: string, value: JsonValue, input = '') {
  if (draft.value) replaceValue({ ...draft.value.value, [key]: value }, input)
}

function setLayers(layers: JsonObject[], input = '') {
  update('layers', layers, input)
}

function updateLayer(fields: JsonObject, group = '') {
  setLayers(formLayers.value.map((layer, i) => {
    if (i !== layerIndex.value) return layer
    const next = { ...layer }
    for (const [k, v] of Object.entries(fields)) {
      if (v === undefined) delete next[k]
      else next[k] = v
    }
    return next
  }), group ? layerIndex.value + '/' + group : '')
}

function setLayer(field: string, value: JsonValue, typing = false) {
  updateLayer({ [field]: value }, typing ? field : '')
}

function setHatch(value?: JsonObject, field?: string) {
  updateLayer({ hatch: value }, field && 'hatch/' + field)
}

function invalidNumber(key: string, input: JsonValue | undefined) {
  if (input === undefined) return false
  const number = Number(input)
  return input === '' || input === null || (typeof input === 'string' && !input.trim()) || !Number.isFinite(number) ||
    (['width', 'opacity'].includes(key) && number < 0) ||
    (key === 'opacity' && number > 1)
}

function validated() {
  const value = structuredClone(draft.value!.value)
  if (!String(value.name ?? '').trim()) throw new Error(t('请输入样式名称'))
  const layers = (value.layers as JsonObject[] | undefined) ?? []
  const checkFields = [
    ...numeric.map(spec => [spec.field, spec.label] as const),
    ['opacity', '不透明度'] as const,
  ]
  for (const layer of layers) {
    for (const [key, label] of checkFields) {
      const input = layer[key]
      if (input === undefined) continue
      if (invalidNumber(key, input)) {
        throw new Error(t('请输入有效数值') + ' · ' + t(label))
      }
      layer[key] = Number(input)
    }
    const hatch = hatchValue(layer.hatch)
    if (hatch) {
      const normalized = normalizeHatch(hatch)
      if (!normalized) throw new Error(t('请检查线条图案的尺寸、不透明度和角度'))
      layer.hatch = normalized
    }
  }
  return value
}

async function save() {
  const entry = draft.value
  if (!entry) return
  try {
    const value = validated()
    const result = await store.perform(async instance => {
      const id = entry.id ?? instance.getInfo().nextId
      const commands: Command[] = [put('pathStyles', { ...value, id } as PathStyle)]
      if (entry.target && entry.scope === 'object') {
        const object = instance.get(entry.target)
        if (!object) throw new Error(t('对象已不存在'))
        commands.push(put(entry.target.collection, { ...object, styleId: id } as Collections[typeof entry.target.collection]))
      }
      await instance.edit(commands)
      return id
    })
    if (result === undefined) { error.value = store.error.value; return }
    store.invalidateStyleCatalog()
    draft.value = undefined
    clearDraftHistory()
    selected.value = result
    error.value = ''
    screen.value = 'entry'
  } catch (reason) { error.value = reason instanceof Error ? reason.message : String(reason) }
}
</script>

<template>
  <EditorDialog :open="visible" :title="t(screen === 'edit' ? scopeLabel : '样式管理')" width="min(95vw, 1180px)"
    :scrollable="false" :close-on-backdrop="false" @close="navigate(() => { draft = undefined; clearDraftHistory(); screen = 'entry'; emit('close') })">
    <div class="style-panel style-modal-body" :aria-label="t('样式管理')" @keydown="editKey" @focusout="inputHistoryKey = ''">
      <!-- Top Studio Bar (edit screen only; entry uses dialog title) -->
      <div v-if="screen === 'edit'" class="style-modal-topbar">
        <div class="style-modal-topbar-left">
          <VlButton size="xs" variant="ghost" icon="arrow-left" @click="screen = 'entry'">{{ t('返回列表') }}</VlButton>
          <VlDivider orientation="vertical" class="style-toolbar-sep" />
          <VlInput v-model="styleName" class="style-topbar-name" :aria-label="t('样式名称')" :placeholder="t('输入样式名称')" />
        </div>

        <div class="style-modal-topbar-right">
          <VlBadge v-if="dirty" tone="warning" size="sm">{{ t('未保存') }}</VlBadge>
        </div>
      </div>

      <Transition :name="screen === 'edit' ? 'vl-slide-fade-h-next' : 'vl-slide-fade-h-prev'" mode="out-in">
        <!-- Entry Library & Template Gallery -->
        <div v-if="screen === 'entry'" key="entry" class="style-modal-entry-wrap">
          <StyleEntryView
            :store="store"
            :visible="visible"
            :path-styles="pathStyles"
            :station-styles="stationStyles"
            :templates="templates"
            :builtin-stations="builtinStations"
            :selected="selected"
            :template="template"
            :library-search="librarySearch"
            :has-draft="!!draft"
            :draft-dirty="dirty"
            :draft-name="styleName"
            :style-target="styleTarget"
            :target-object="targetObject"
            :busy="busy"
            @update:selected="selected = $event"
            @update:template="template = $event"
            @update:library-search="librarySearch = $event"
            @resume-draft="screen = 'edit'"
            @start="(which, scope) => start(which, scope)"
            @apply-selected="applySelectedStyle"
            @apply-ref="applyStyleRef"
            @set-default="setAsDefaultStyle"
            @set-default-ref="(field, refVal) => setDefaultStyle(field, refVal)"
            @prune-unused="pruneUnusedStyles"
            @package="emit('package', $event)" />
        </div>

        <!-- 3-Pane Studio Edit View -->
        <div v-else-if="draft" key="edit" class="style-studio style-edit-view">
          <!-- Pane 1: Layer Stack -->
          <aside class="style-studio-layers">
            <StyleLayerStack
              :layers="formLayers"
              :active-index="layerIndex"
              :hidden-indices="hiddenLayers"
              :default-color="defaultLineColor"
              :can-remove="canRemoveLayer"
              @update:active-index="layerIndex = $event"
              @toggle-hidden="toggleLayerHidden"
              @add="addLayer"
              @duplicate="duplicateLayer"
              @remove="removeLayer"
              @reorder="reorder">
              <template #footer-extra>
                <VlSwitch :model-value="draft.value.noBase !== true" :label="t('显示底线')"
                  @update:model-value="update('noBase', !$event)" />
              </template>
            </StyleLayerStack>
          </aside>

          <!-- Pane 2: Center Interactive Preview Stage -->
          <section class="style-studio-stage">
            <StylePreviewCanvas
              :visible="visible && screen === 'edit'"
              :layers="formLayers"
              :hidden-indices="hiddenLayers"
              :active-index="layerIndex"
              :draw-base="draft.value.noBase !== true"
              :base-line-width="previewLineWidth"
              :default-line-color="defaultLineColor"
              :canvas-background="store.canvasBackground.value ?? '#ffffff'"
              :map="map"
              :can-undo="undoDraft.length > 0"
              :can-redo="redoDraft.length > 0"
              :has-current="!!current"
              @update:active-index="layerIndex = $event"
              @apply-offsets="updateLayer($event)"
              @undo="stepHistory('undo')"
              @redo="stepHistory('redo')"
              @reset-position="updateLayer({ offset: 0 })" />

            <VlAlert v-if="error" tone="danger" icon="alert-circle" role="alert">{{ error }}</VlAlert>
          </section>

          <!-- Pane 3: Property Inspector -->
          <aside class="style-studio-inspector">
            <VlScrollArea class="style-inspector-scroll">
              <div class="style-inspector-body">
                <VlEmptyState v-if="!current" compact :title="t('请选择一个图层')" />
                <div v-else class="style-inspector-sections">
                  <section class="style-inspector-group">
                    <div class="style-section-head">
                      <span class="style-section-title">{{ t('外观与颜色') }}</span>
                      <VlBadge tone="neutral" size="xs">{{ t('图层') }} {{ layerIndex + 1 }}</VlBadge>
                    </div>
                    <StyleColorField
                      :label="t('颜色')"
                      :mode="String(current.colorMode || 'custom')"
                      :color="String(current.color ?? '#252525')"
                      fallback="#252525"
                      :mode-options="pathColorModes"
                      @update:mode="setLayer('colorMode', $event)"
                      @update:color="(val, typing) => setLayer('color', val, typing)" />
                  </section>

                  <VlDivider />

                  <section class="style-inspector-group">
                    <div class="style-section-head">
                      <span class="style-section-title">{{ t('尺寸与偏移') }}</span>
                    </div>
                    <div class="style-numeric-stack">
                      <div v-for="spec in numeric" :key="spec.field" class="style-slider-field">
                        <div class="style-param-head">
                          <span class="style-field-label">{{ t(spec.label) }}</span>
                          <VlInput class="style-compact-number" :model-value="String(current[spec.field] ?? spec.fallback)"
                            :aria-label="t(spec.label)" inputmode="decimal"
                            :error="invalidNumber(spec.field, current[spec.field]) ? t('请输入有效数值') : undefined"
                            @update:model-value="setLayer(spec.field, $event, true)" />
                        </div>
                        <VlSlider class="compact-slider"
                          :model-value="numericSliderValue(spec.field, spec.fallback, spec.min, spec.max)"
                          :min="spec.min" :max="spec.max" :step="spec.step" :show-value="false"
                          :aria-label="t(spec.label) + ' · ' + t('滑杆')"
                          @update:model-value="setLayer(spec.field, Number($event), true)" />
                      </div>
                    </div>
                    <VlSlider :model-value="opacityPercent" :min="0" :max="100" :step="5"
                      :label="t('不透明度')" unit="%" :show-value="true"
                      @update:model-value="setLayer('opacity', Math.round(Number($event)) / 100, true)" />
                  </section>

                  <VlDivider />

                  <section class="style-inspector-group">
                    <div class="style-section-head">
                      <span class="style-section-title">{{ t('线型与端点') }}</span>
                    </div>
                    <VlInput :model-value="String(current.dash ?? '')" :label="t('自定义虚线')" placeholder="2 1"
                      @update:model-value="setLayer('dash', $event, true)" />
                    <div class="style-dash-presets" role="group" :aria-label="t('常用虚线')">
                      <VlButton v-for="preset in dashPresets" :key="preset.label" size="xs" variant="outline"
                        :active="String(current.dash ?? '').trim() === preset.value"
                        @click="setLayer('dash', preset.value)">{{ t(preset.label) }}</VlButton>
                    </div>
                    <div v-if="dashPair" class="style-dash-sliders">
                      <VlSlider :model-value="Math.min(12, dashPair[0])" :min="0.1" :max="12" :step="0.1"
                        :label="t('实段长度')" :show-value="true" @update:model-value="setDashPart(0, Number($event))" />
                      <VlSlider :model-value="Math.min(12, dashPair[1])" :min="0.1" :max="12" :step="0.1"
                        :label="t('空白间隔')" :show-value="true" @update:model-value="setDashPart(1, Number($event))" />
                    </div>
                    <div class="style-field-group">
                      <span class="style-field-label">{{ t('端点') }}</span>
                      <VlSegmentedControl v-segment-accessibility :model-value="String(current.cap || 'round')" size="sm" full-width surface="activity"
                        :aria-label="t('端点')" :options="capOptions" @update:model-value="setLayer('cap', $event)" />
                    </div>
                  </section>

                  <VlDivider />

                  <section class="style-inspector-group">
                    <div class="style-section-head">
                      <span class="style-section-title">{{ t('线条图案') }}</span>
                    </div>
                    <StyleHatchFields :key="layerIndex" :hatch="hatchValue(current.hatch)" @change="setHatch" />
                  </section>

                  <VlAccordion v-if="draft.id !== undefined" v-model="editRefsOpen" class="panel-section" bordered
                    :title="t('使用此样式的对象')" :count="editRefsOpen ? editReferences.length : undefined">
                    <div v-if="editRefsOpen" class="panel-section-body field-stack">
                      <div class="style-ref-filters">
                        <VlInput v-model="editRefFilter" :aria-label="t('搜索引用对象')" :placeholder="t('搜索引用对象')" prefix-icon="search" clearable />
                        <VlSelect v-model="editRefKind" :aria-label="t('按对象类型筛选')" :options="editRefKindOptions" />
                      </div>
                      <VlEmptyState v-if="!editReferenceRows.items.length" compact :title="t('没有匹配的引用对象')" />
                      <ul v-else class="outline-list">
                        <li v-for="{ target, label } in editReferenceRows.items" :key="target.collection + target.id" class="outline-row">
                          <VlButton size="sm" shape="rect" class="outline-name" :title="label" @click="store.locate(target, true)">
                            <span class="outline-label">{{ label }}</span>
                          </VlButton>
                        </li>
                      </ul>
                      <VlPagination v-if="editReferenceRows.total > 20" v-model:page="editRefPage"
                        :total-pages="Math.ceil(editReferenceRows.total / 20)" :max-visible="3" />
                    </div>
                  </VlAccordion>
                </div>
              </div>
            </VlScrollArea>
          </aside>
        </div>
      </Transition>

      <div v-if="screen === 'edit'" class="style-modal-footer">
        <div class="button-row">
          <VlButton size="sm" @click="navigate(() => { draft = undefined; clearDraftHistory(); screen = 'entry' })">{{ t('取消') }}</VlButton>
          <VlButton size="sm" variant="primary" icon="check" :disabled="busy" @click="save">{{ t('保存样式') }}</VlButton>
        </div>
      </div>
    </div>
  </EditorDialog>

  <EditorDialog :open="!!pending" :title="t('放弃未保存的修改？')" @close="cancelPending">
    <template #footer>
      <VlButton @click="cancelPending">{{ t('继续编辑') }}</VlButton>
      <VlButton variant="danger" @click="acceptPending">{{ t('放弃修改') }}</VlButton>
    </template>
  </EditorDialog>
</template>
