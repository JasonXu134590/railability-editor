<script setup lang="ts">
import { computed, inject, ref, shallowRef, watch } from 'vue'
import { VlAlert, VlBadge, VlButton, VlEmptyState, VlInput, VlPagination, VlProgress } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { confirmationKey } from '@/core/confirmation'
import { t, useEditorI18n } from '@/core/i18n'
import { clearRecoverySnapshot, downloadBlob, listRecoverySnapshots, sanitizeFilename, type RecoveryRecord } from '@/core/storage'

const { busy, restoreError } = defineProps<{ busy: boolean; restoreError: string }>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ restore: [record: RecoveryRecord] }>()
const confirm = inject(confirmationKey)!
const { locale } = useEditorI18n()
const records = shallowRef<RecoveryRecord[]>([])
const selected = shallowRef(new Set<string>())
const query = ref('')
const multiple = ref(false)
const loading = ref(false)
const error = ref('')
const offset = ref(0)
const pageSize = 8
const filtered = computed(() => records.value.filter(record => record.name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())))
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const page = computed(() => filtered.value.slice(offset.value * pageSize, (offset.value + 1) * pageSize))
const active = computed(() => selected.value.size === 1 ? records.value.find(record => selected.value.has(record.id)) : undefined)
const latestId = computed(() => records.value[0]?.id)
const totalBytes = computed(() => records.value.reduce((sum, record) => sum + record.blob.size, 0))
const formatBytes = (bytes: number) => bytes >= 1024 * 1024
  ? (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  : Math.max(1, Math.round(bytes / 1024)) + ' KB'
const date = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'short', timeStyle: 'short' }))

let refreshToken = 0
const removing = ref(false)

async function refresh() {
  const token = ++refreshToken
  loading.value = true
  error.value = ''
  try {
    const list = await listRecoverySnapshots()
    if (token !== refreshToken) return
    records.value = list
    selected.value = new Set(list.filter(record => selected.value.has(record.id)).map(record => record.id))
    offset.value = Math.min(offset.value, pages.value - 1)
  } catch {
    if (token === refreshToken) error.value = t('本地恢复副本不可用')
  } finally {
    if (token === refreshToken) loading.value = false
  }
}

watch(open, visible => {
  if (!visible) return
  query.value = ''
  multiple.value = false
  offset.value = 0
  selected.value = new Set()
  void refresh()
}, { immediate: true })
watch(query, () => { offset.value = 0 })

function choose(id: string) {
  if (!multiple.value) { selected.value = new Set([id]); return }
  const next = new Set(selected.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selected.value = next
}

async function remove() {
  const ids = [...selected.value]
  if (removing.value || !ids.length || !await confirm({ title: t('删除所选副本？'), accept: t('删除'), danger: true })) return
  removing.value = true
  let failed = false
  try {
    await Promise.all(ids.map(clearRecoverySnapshot))
  } catch {
    failed = true
  } finally {
    await refresh()
    if (failed && !error.value) error.value = t('本地恢复存储失败')
    removing.value = false
  }
}
</script>

<template>
  <EditorDialog :open="open" :title="t('本地恢复副本')" @close="open = false">
    <div class="field-stack">
      <div class="recovery-controls">
        <VlInput v-model="query" :aria-label="t('搜索项目名称')" :placeholder="t('搜索项目名称')" clearable />
        <VlButton :active="multiple" @click="multiple = !multiple; selected = new Set()">{{ t('批量管理') }}</VlButton>
      </div>
      <div v-if="multiple" class="button-row">
        <VlButton size="sm" :disabled="!filtered.length" @click="selected = new Set(filtered.map(record => record.id))">{{ t('选择筛选结果') }}</VlButton>
        <VlButton size="sm" :disabled="!selected.size" @click="selected = new Set()">{{ t('取消选择') }}</VlButton>
        <VlBadge v-if="selected.size" tone="primary" size="xs">{{ t('已选 {0} 项', selected.size) }}</VlBadge>
      </div>
      <p v-if="records.length && !loading" class="inline-hint">
        {{ t('共 {0} 个副本，占用 {1}', records.length, formatBytes(totalBytes)) }}
      </p>
      <div v-if="loading" class="field-stack" role="status">
        <small class="inline-hint">{{ t('正在加载副本…') }}</small>
        <VlProgress indeterminate :aria-label="t('正在加载副本…')" />
      </div>
      <ul v-else-if="page.length" class="outline-list recovery-list">
        <li v-for="record in page" :key="record.id">
          <VlButton variant="outline" block class="recovery-row" :active="selected.has(record.id)"
            :aria-pressed="selected.has(record.id)" @click="choose(record.id)">
            <span>{{ record.name }} <VlBadge v-if="record.id === latestId" tone="primary" size="xs">{{ t('最新副本') }}</VlBadge></span>
            <small>{{ date.format(record.savedAt) }} · {{ formatBytes(record.blob.size) }}</small>
          </VlButton>
        </li>
      </ul>
      <VlEmptyState v-else-if="!error" compact :title="t(query ? '没有匹配的副本' : '暂无本地恢复副本')"
        :cta-label="query ? t('清除搜索') : undefined" @action="query = ''" />
      <VlPagination v-if="pages > 1" :page="offset + 1" :total-pages="pages" @update:page="offset = $event - 1" />
      <VlAlert v-if="error || restoreError" tone="danger" role="alert">{{ error || restoreError }}</VlAlert>
    </div>
    <template #footer>
      <VlButton variant="danger" :disabled="busy || loading || removing || !selected.size" @click="remove()">{{ t('删除所选副本') }}</VlButton>
      <VlButton variant="secondary" :disabled="busy || loading || removing || !active" @click="active && downloadBlob(active.blob, sanitizeFilename(active.name + '-' + t('恢复副本'), 'railx'))">{{ t('下载副本') }}</VlButton>
      <VlButton variant="primary" :disabled="busy || loading || removing || !active" @click="active && emit('restore', active)">{{ t('恢复') }}</VlButton>
    </template>
  </EditorDialog>
</template>
