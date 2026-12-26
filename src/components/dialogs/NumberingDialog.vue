<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { VlAlert, VlButton, VlEmptyState, VlInput, VlPagination, VlScrollArea } from '@mizauka/valance-ui-vue'
import type { JsonObject } from '@railability/editor-sdk'
import EditorDialog from '@/components/EditorDialog.vue'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'
import { lineNodes } from '@/core/lineNodes'

const { store } = defineProps<{ store: EditorStore }>()
const open = defineModel<boolean>({ required: true })
const prefix = ref('')
const start = ref('1')
const digits = ref('2')
const error = ref('')
type NumberingRow = { id: number; name: string; code: string; initial: string }
const rows = ref<NumberingRow[]>([])
const pageSize = 30
const page = ref(1)
const search = ref('')
const matchedRows = computed(() => {
  const text = search.value.trim().toLocaleLowerCase()
  if (!text) return rows.value
  return rows.value.filter(row => row.name.toLocaleLowerCase().includes(text) || String(row.id) === text)
})
const pages = computed(() => Math.max(1, Math.ceil(matchedRows.value.length / pageSize)))
const pageRows = computed(() => matchedRows.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(search, () => { page.value = 1 }, { flush: 'sync' })
watch(pages, count => { page.value = Math.min(page.value, count) })
const codeCounts = new Map<string, number>()
const duplicateCodes = reactive(new Set<string>())
const duplicateExamples = computed(() => {
  const examples: string[] = []
  for (const code of duplicateCodes) {
    examples.push(code)
    if (examples.length === 6) break
  }
  return examples
})

function countCode(value: string, change: 1 | -1) {
  const code = value.trim()
  if (!code) return
  const count = (codeCounts.get(code) ?? 0) + change
  if (count === 0) codeCounts.delete(code)
  else codeCounts.set(code, count)
  if (count === 2 && change > 0) duplicateCodes.add(code)
  else if (count === 1 && change < 0) duplicateCodes.delete(code)
}

function fillCodes(list: NumberingRow[]) {
  rows.value = list
  codeCounts.clear()
  duplicateCodes.clear()
  for (const row of list) countCode(row.code, 1)
}

function updateCode(row: NumberingRow, code: string) {
  if (row.code.trim() !== code.trim()) {
    countCode(row.code, -1)
    countCode(code, 1)
  }
  row.code = code
}

const path = computed(() => {
  void store.info.value
  const target = store.primary.value
  return target?.collection === 'paths' && store.map.value?.get({ collection: 'paths', id: target.id })
})

function loadStations() {
  error.value = ''
  search.value = ''
  page.value = 1
  const instance = store.map.value
  const current = path.value
  if (!instance || !current || !Array.isArray(current.nodeIds)) { fillCodes([]); return }
  const numbering = (current.numbering && typeof current.numbering === 'object' ? current.numbering : undefined) as JsonObject | undefined
  prefix.value = String(numbering?.prefix ?? '')
  const numbers = (numbering?.numbers && typeof numbering.numbers === 'object' ? numbering.numbers : {}) as Record<string, unknown>
  const seen = new Set<number>()
  const list: NumberingRow[] = []
  for (const { node } of lineNodes(instance, current)) {
    const id = node.id
    if (node.station !== true || seen.has(id)) continue
    seen.add(id)
    const code = String(numbers[String(id)] ?? '')
    list.push({ id, name: String(node.name || '#' + id), code, initial: code })
  }
  fillCodes(list)
}

watch([open, path], ([visible]) => { if (visible) loadStations() }, { immediate: true })

function sequenceOptions() {
  const first = Number(start.value)
  const width = Number(digits.value)
  if (!start.value.trim() || !digits.value.trim() || !Number.isSafeInteger(first) || first < 0 || first > 999999 || !Number.isInteger(width) || width < 1 || width > 6) {
    error.value = t('请输入有效的起始编号和位数')
    return
  }
  error.value = ''
  return { first, width }
}

function generateSequential() {
  const options = sequenceOptions()
  if (!options || !path.value) return
  const skip = (path.value.numbering as JsonObject | undefined)?.skip as JsonObject | undefined
  let next = options.first
  fillCodes(rows.value.map(row => ({
    ...row,
    code: skip?.[String(row.id)] === true ? '' : String(next++).padStart(options.width, '0'),
  })))
}

async function apply() {
  const current = path.value
  if (!current) return
  const existingNumbering = (current.numbering && typeof current.numbering === 'object' ? current.numbering : {}) as JsonObject
  const changed = rows.value.some(row => row.code.trim() !== row.initial)
  const nextPrefix = prefix.value.trim()
  const prefixChanged = nextPrefix !== (existingNumbering.prefix ?? '')
  if (!changed && !prefixChanged) {
    const options = sequenceOptions()
    if (!options) return
    const result = await store.editTool({ op: 'numberLine', id: current.id, start: options.first, digits: options.width })
    if (result) open.value = false
    else error.value = store.error.value
    return
  }
  // Preserve existing manual codes on prefix-only edits, including gaps.
  if (!changed && !rows.value.some(row => row.initial)) {
    generateSequential()
    if (error.value) return
  }
  const numbers: Record<string, string> = {}
  for (const row of rows.value) {
    const next = row.code.trim()
    if (next) numbers[String(row.id)] = next
  }
  const nextPath = {
    ...current,
    numbering: {
      ...existingNumbering,
      ...(prefixChanged ? { prefix: nextPrefix } : {}),
      enabled: Object.keys(numbers).length > 0 ? true : existingNumbering.enabled ?? false,
      numbers,
    },
  }
  const result = await store.perform(instance => instance.edit([{ op: 'put', collection: 'paths', value: nextPath }]))
  if (result) { open.value = false; error.value = '' }
  else error.value = store.error.value
}
</script>

<template>
  <EditorDialog :open="open" :title="t('整线编号')" @close="open = false">
    <div class="field-stack">
      <div v-if="path" class="dialog-target-badge">
        <span class="line-color-bar" :style="{ backgroundColor: String(path.color || '#64748b') }"></span>
        <strong>{{ path.name || '#' + path.id }}</strong>
      </div>
      <VlInput v-model="prefix" :label="t('线路简称')" maxlength="16" placeholder="3 / GF / APM" />
      <div class="worksheet-row">
        <VlInput v-model="start" :label="t('起始编号')" inputmode="numeric" />
        <VlInput v-model="digits" :label="t('编号位数')" inputmode="numeric" />
      </div>
      <div v-if="rows.length" class="button-row">
        <VlButton size="sm" variant="secondary" @click="generateSequential">{{ t('按顺序生成编号') }}</VlButton>
        <VlButton size="sm" @click="fillCodes(rows.map(row => ({ ...row, code: '' })))">{{ t('清空编号') }}</VlButton>
      </div>
      <VlInput v-if="rows.length > pageSize" v-model="search" :label="t('搜索名称或 ID')" clearable />
      <VlScrollArea v-if="pageRows.length" class="style-package-scroll">
        <div class="field-stack numbering-list-body">
          <div v-for="row in pageRows" :key="row.id" class="worksheet-row">
            <span class="outline-label numbering-station-label">{{ row.name }}</span>
            <VlInput :model-value="row.code" :aria-label="row.name" :placeholder="t('编号')" maxlength="24" @update:model-value="updateCode(row, $event)" />
          </div>
        </div>
      </VlScrollArea>
      <VlEmptyState v-else compact :title="t(rows.length ? '没有匹配对象' : '该线路暂无车站')" />
      <VlPagination v-if="pages > 1" v-model:page="page" :total-pages="pages" :max-visible="3" />
      <VlAlert v-if="duplicateExamples.length" tone="warning">{{ t('存在重复编号：{0}', duplicateExamples.join(', ')) }}</VlAlert>
      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    </div>
    <template #footer>
      <VlButton @click="open = false">{{ t('取消') }}</VlButton>
      <VlButton variant="primary" :disabled="!path || !rows.length || store.busy.value" @click="apply">{{ t('应用') }}</VlButton>
    </template>
  </EditorDialog>
</template>
