<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlAlert, VlButton, VlEmptyState, VlInput, VlScrollArea } from '@valance-ui/vue'
import type { JsonObject } from '@railability/editor-sdk'
import EditorDialog from '@/components/EditorDialog.vue'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const open = defineModel<boolean>({ required: true })
const start = ref('1')
const digits = ref('2')
const error = ref('')
const rows = ref<{ id: number; name: string; code: string; initial: string }[]>([])

const path = computed(() => {
  void store.info.value
  const target = store.primary.value
  return target?.collection === 'paths' && store.map.value?.get({ collection: 'paths', id: target.id })
})

function loadStations() {
  error.value = ''
  const instance = store.map.value
  const current = path.value
  if (!instance || !current || !Array.isArray(current.nodeIds)) { rows.value = []; return }
  const numbering = (current.numbering && typeof current.numbering === 'object' ? current.numbering : undefined) as JsonObject | undefined
  const numbers = (numbering?.numbers && typeof numbering.numbers === 'object' ? numbering.numbers : {}) as Record<string, unknown>
  const seen = new Set<number>()
  const list: typeof rows.value = []
  for (const id of current.nodeIds) {
    if (seen.has(id)) continue
    seen.add(id)
    const node = instance.get({ collection: 'nodes', id })
    if (!node || node.station !== true) continue
    const code = String(numbers[String(id)] ?? '')
    list.push({ id, name: String(node.name || '#' + id), code, initial: code })
  }
  rows.value = list
}

watch([open, path], ([visible]) => { if (visible) loadStations() }, { immediate: true })

function generateSequential() {
  const first = Number(start.value)
  const width = Number(digits.value)
  if (!start.value.trim() || !digits.value.trim() || !Number.isSafeInteger(first) || first < 0 || !Number.isInteger(width) || width < 1 || width > 6) {
    error.value = t('请输入有效的起始编号和位数')
    return
  }
  error.value = ''
  rows.value = rows.value.map((row, index) => ({
    ...row,
    code: String(first + index).padStart(width, '0'),
  }))
}

const duplicates = computed(() => {
  const counts = new Map<string, number>()
  for (const row of rows.value) {
    const code = row.code.trim()
    if (!code) continue
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return [...counts.entries()].filter(([, n]) => n > 1).map(([code]) => code)
})

async function apply() {
  const current = path.value
  if (!current) return
  const changed = rows.value.some(row => row.code.trim() !== row.initial)
  if (!changed) {
    const first = Number(start.value)
    const width = Number(digits.value)
    if (!start.value.trim() || !digits.value.trim() || !Number.isSafeInteger(first) || first < 0 || !Number.isInteger(width) || width < 1 || width > 6) {
      error.value = t('请输入有效的起始编号和位数')
      return
    }
    const result = await store.editTool({ op: 'numberLine', id: current.id, start: first, digits: width })
    if (result) { open.value = false; error.value = '' }
    else error.value = store.error.value
    return
  }
  const existingNumbering = (current.numbering && typeof current.numbering === 'object' ? current.numbering : {}) as JsonObject
  const numbers: Record<string, string> = {}
  for (const row of rows.value) {
    const next = row.code.trim()
    if (next) numbers[String(row.id)] = next
  }
  const nextPath = {
    ...current,
    numbering: {
      ...existingNumbering,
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
      <div class="worksheet-row">
        <VlInput v-model="start" :label="t('起始编号')" inputmode="numeric" />
        <VlInput v-model="digits" :label="t('编号位数')" inputmode="numeric" />
      </div>
      <div v-if="rows.length" class="button-row">
        <VlButton size="sm" variant="secondary" @click="generateSequential">{{ t('按顺序生成编号') }}</VlButton>
        <VlButton size="sm" @click="rows = rows.map(row => ({ ...row, code: '' }))">{{ t('清空编号') }}</VlButton>
      </div>
      <VlScrollArea v-if="rows.length" class="style-package-scroll">
        <div class="field-stack numbering-list-body">
          <div v-for="row in rows" :key="row.id" class="worksheet-row">
            <span class="outline-label numbering-station-label">{{ row.name }}</span>
            <VlInput v-model="row.code" :aria-label="row.name" :placeholder="t('编号')" maxlength="24" />
          </div>
        </div>
      </VlScrollArea>
      <VlEmptyState v-else compact :title="t('该线路暂无车站')" />
      <VlAlert v-if="duplicates.length" tone="warning">{{ t('存在重复编号：{0}', duplicates.slice(0, 6).join(', ')) }}</VlAlert>
      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
    </div>
    <template #footer>
      <VlButton @click="open = false">{{ t('取消') }}</VlButton>
      <VlButton variant="primary" :disabled="!path || !rows.length || store.busy.value" @click="apply">{{ t('应用') }}</VlButton>
    </template>
  </EditorDialog>
</template>
