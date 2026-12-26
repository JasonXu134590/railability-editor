<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { VlAlert, VlButton, VlInput, VlProgress, VlSelect, VlSwitch, useToast } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { RailMap, type DocumentInfo, type JsonObject } from '@railability/editor-sdk'
import { markRaw } from 'vue'
import { useConfirmation } from '@/core/confirmation'
import type { EditorStore } from '@/core/editorStore'
import { canvasCenter } from '@/core/media'
import { t } from '@/core/i18n'
import { options } from '@/core/labels'
import { downloadBlob, sanitizeFilename } from '@/core/storage'

const { store, operation } = defineProps<{ store: EditorStore; operation: 'merge' | 'extract' | null }>()
const emit = defineEmits<{ close: [] }>()
const confirm = useConfirmation()
const toast = useToast()
const name = ref('')
const fileInput = ref<HTMLInputElement>()
const pickedName = ref('')
const scope = ref<'selection' | 'region'>('selection')
const recenter = ref(true)
const error = ref('')
const preparing = ref(false)
const nameField = ref('')
const groupField = ref('')
const lineKind = ref<'rail' | 'road'>('rail')
const stations = ref(true)
const align = ref(false)
const prepared = shallowRef<{ map: RailMap; host: HTMLElement; info: DocumentInfo; geo?: JsonObject; generation: number; revision?: number }>()
let controller: AbortController | undefined
const on = computed(() => operation !== null)
const geo = computed(() => prepared.value?.geo)
const fields = computed(() => Array.isArray(geo.value?.fields) ? geo.value.fields.filter(field => typeof field === 'string') : [])
const canAlign = computed(() => store.layers.value.some(layer => {
  const reference = layer.geoReference as JsonObject | undefined
  return reference?.projection === 'EPSG:3857' && Array.isArray(reference.offset)
}))
watch(() => operation, value => {
  releaseImport()
  if (fileInput.value) fileInput.value.value = ''
  pickedName.value = ''
  error.value = ''
  if (value === 'extract') {
    scope.value = store.region.value ? 'region' : 'selection'
    name.value = store.name.value
  }
}, { immediate: true })
onBeforeUnmount(releaseImport)

function releaseImport() {
  controller?.abort()
  controller = undefined
  preparing.value = false
  prepared.value?.map.destroy()
  prepared.value?.host.remove()
  prepared.value = undefined
}

function scratchHost() {
  const host = document.createElement('div')
  host.hidden = true
  document.body.append(host)
  return host
}

function openScratch(host: HTMLElement, map: RailMap, signal?: AbortSignal) {
  return RailMap.create(host, { background: true, prepareFileThreshold: 256 * 1024, controls: false, attribution: false, assetsUrl: map.assetsUrl, signal })
}

async function prepareImport(event: Event) {
  const input = event.target as HTMLInputElement
  const source = input.files?.[0]
  input.value = ''
  const map = store.map.value
  releaseImport()
  pickedName.value = source?.name ?? ''
  error.value = ''
  if (!source || !map) return
  nameField.value = ''
  groupField.value = ''
  lineKind.value = 'rail'
  stations.value = true
  align.value = false
  recenter.value = true
  preparing.value = true
  const task = new AbortController()
  controller = task
  const host = scratchHost()
  let scratch: RailMap | undefined
  const docGen = store.generation.value
  const docRev = store.info.value?.revision
  try {
    scratch = markRaw(await openScratch(host, map, task.signal))
    try {
      await scratch.load(source, { fit: false, signal: task.signal })
    } catch (loadErr) {
      if (!task.signal.aborted && (loadErr as { code?: string })?.code === 'NEWER_BUILD') {
        const allow = await confirm({
          title: t('此文件由更新版本创建，继续打开？'), description: source.name, accept: t('继续'),
        })
        if (!allow || controller !== task) return
        await scratch.load(source, { fit: false, allowNewerBuild: true, signal: task.signal })
      } else throw loadErr
    }
    if (controller !== task) return
    const info = scratch.getInfo()
    const details = info.metadata.geoImport as JsonObject | undefined
    const importedGeoJson = !/\.railx(?:\.json)?$/i.test(source.name) && details?.source === source.name
    prepared.value = { map: scratch, host, info, geo: importedGeoJson ? details : undefined, generation: docGen, revision: docRev }
  } catch (reason) {
    if (!task.signal.aborted) error.value = reason instanceof Error ? reason.message : String(reason)
  } finally {
    if (prepared.value?.host !== host) { scratch?.destroy(); host.remove() }
    if (controller === task) { controller = undefined; preparing.value = false }
  }
}

async function run() {
  const current = operation
  const source = prepared.value
  error.value = ''
  const result = await store.perform(async map => {
    if (current === 'merge' && source) {
      if (source.generation !== store.generation.value) {
        throw new Error(t('当前项目已切换，请重新选择待合并文件'))
      }
      const targets = await map.editWithTool({ op: 'mergeProject', source: source.map.exportProject(), center: !align.value && recenter.value ? canvasCenter(map) : undefined,
        geojson: source.geo ? { nameField: nameField.value, groupField: groupField.value, lineKind: lineKind.value, stations: stations.value, align: align.value } : undefined,
      })
      store.select(targets)
      store.fitSelection()
      return true
    }
    if (current !== 'extract') return false
    const title = name.value.trim() || store.name.value
    const project = await map.inspectInWorker({ op: 'extract', name: title,
      targets: scope.value === 'selection' ? store.selection.value : [],
      bounds: scope.value === 'region' ? store.region.value ?? undefined : undefined })
    const host = scratchHost()
    let scratch: RailMap | undefined
    try {
      scratch = markRaw(await openScratch(host, map))
      await scratch.loadProject(project, { fit: false })
      const extracted = scratch.getInfo().counts
      const saved = await scratch.save()
      downloadBlob(saved.blob, sanitizeFilename(title, 'railx'))
      toast.success(t('已提取 {0} 条路径 · {1} 个节点 · {2} 条注记', extracted.paths, extracted.nodes, extracted.annotations))
      return true
    } finally { scratch?.destroy(); host.remove() }
  })
  if (operation !== current) return
  if (result) emit('close')
  else error.value = store.error.value
}
</script>

<template>
  <EditorDialog :open="on" :title="t(operation === 'merge' ? '导入合并' : '局部提取')" @close="!store.busy.value && emit('close')">
    <div class="field-stack">
      <template v-if="operation === 'merge'">
        <input ref="fileInput" type="file" accept=".railx,.json,.geojson,.txt" hidden :disabled="store.busy.value" @change="prepareImport">
        <div class="button-row">
          <VlButton variant="secondary" icon="folder" :disabled="store.busy.value || preparing" @click="fileInput?.click()">{{ t('线路图项目') }}</VlButton>
          <span v-if="pickedName" class="recovery-filename">{{ pickedName }}</span>
        </div>
        <div v-if="preparing" class="field-stack" role="status">
          <small class="inline-hint">{{ t('正在加载地图…') }}</small>
          <VlProgress indeterminate :aria-label="t('正在加载地图…')" />
        </div>
        <template v-if="prepared">
          <p class="inline-hint" role="status">{{ t('{0} 条路径 · {1} 个节点 · {2} 条注记', prepared.info.counts.paths, prepared.info.counts.nodes, prepared.info.counts.annotations) }}</p>
          <template v-if="geo">
            <p class="inline-hint">
              {{ Number(geo.skippedEmpty) > 0
                ? t('{0} 个要素 · {1} 个坐标 · 跳过 {2} 个空几何', Number(geo.features), Number(geo.positions), Number(geo.skippedEmpty))
                : t('{0} 个要素 · {1} 个坐标', Number(geo.features), Number(geo.positions)) }}
            </p>
            <VlSelect v-model="nameField" :label="t('名称字段')" :options="[{ value: '', label: t('自动') }, ...fields.map(value => ({ value, label: value }))]" />
            <VlSelect v-model="groupField" :label="t('分组字段')" :options="[{ value: '', label: t('无') }, ...fields.map(value => ({ value, label: value }))]" />
            <VlSelect v-model="lineKind" :label="t('线路类型')" :options="options([['rail', '客运线路'], ['road', '道路']])" />
            <VlSwitch v-model="stations" :label="t('点要素转为车站')" />
            <VlSwitch v-if="canAlign" v-model="align" :label="t('对齐已有地理图层')" />
          </template>
          <VlSwitch v-if="!align" v-model="recenter" :label="t('放到当前视图中心')" />
        </template>
      </template>
      <template v-if="operation === 'extract'">
        <VlAlert v-if="!store.selection.value.length && !store.region.value" tone="info">{{ t('请先在画布中选择对象或框选区域') }}</VlAlert>
        <VlSelect v-model="scope" :label="t('提取范围')" :options="options([['selection', '所选对象'], ['region', '框选区域']]).map(item => ({ ...item, disabled: item.value === 'selection' ? !store.selection.value.length : !store.region.value }))" />
        <VlInput v-model="name" :label="t('地图名称')" />
      </template>
      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    </div>
    <template #footer>
      <VlButton :disabled="store.busy.value" @click="emit('close')">{{ t('取消') }}</VlButton>
      <VlButton variant="primary" :disabled="store.busy.value || (operation === 'merge' ? !prepared : scope === 'selection' ? !store.selection.value.length : !store.region.value)" @click="run">{{ t('确认') }}</VlButton>
    </template>
  </EditorDialog>
</template>
