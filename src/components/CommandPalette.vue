<script setup lang="ts">
import { computed, nextTick, ref, watch, watchEffect } from 'vue'
import { VlBadge, VlButton, VlCommandPalette, VlEmptyState, VlInput, VlScrollArea } from '@mizauka/valance-ui-vue'
import type { ObjectRef } from '@railability/editor-sdk'
import { objectKey, type EditorStore } from '@/core/editorStore'
import { collectionLabels, toolItems } from '@/core/labels'
import { t } from '@/core/i18n'

const { store, actions } = defineProps<{ store: EditorStore; actions: readonly (readonly [string, string, string?])[] }>()
const open = defineModel<'commands' | 'search' | null>({ required: true })
const emit = defineEmits<{ action: [action: string] }>()
const search = ref('')
const appliedSearch = ref('')
const filtering = computed(() => search.value.trim() !== appliedSearch.value)
const active = ref(-1)
const searchPanel = ref<HTMLElement>()
const searchInput = ref<InstanceType<typeof VlInput>>()
const kinds: Record<string, string> = {
  rail: '线路', terrain: '地形', road: '道路', segment: '普通线段', station: '车站', node: '节点',
  note: '注释', basemap: '底图', badge: '线路标识', text: '文字', image: '图片', icon: '图标',
}
const items = computed(() => [
  ...actions.map(([id, label, shortcut]) => ({ id, label: t(label), shortcut })),
  ...(store.editing.value ? toolItems.map(item => ({ ...item, id: 'tool:' + item.id, label: t(item.label) })) : []),
])
watch([search, open, store.generation], ([value, mode, generation], previous, cleanup) => {
  const text = value.trim()
  const counts = store.info.value?.counts
  const size = counts ? Object.values(counts).reduce((total, count) => total + count, 0) : 0
  if (!text || mode !== 'search' || size <= 5000 || previous?.[2] !== generation) {
    appliedSearch.value = text
    return
  }
  const timer = setTimeout(() => { appliedSearch.value = text }, 120)
  cleanup(() => clearTimeout(timer))
})
const matches = computed(() => {
  if (open.value !== 'search' || filtering.value) return
  const map = store.map.value
  const text = appliedSearch.value
  if (!text || !map || !store.info.value) return
  return map.inspect({ op: 'searchObjects', text, includeNotes: store.editing.value })
})
const results = computed(() => matches.value?.items.map(item => {
  const { collection, id } = item
  const kind = t(kinds[item.kind] ?? collectionLabels[collection])
  return { target: { collection, id }, kind, label: item.label || kind,
    secondary: item.secondary !== item.label ? item.secondary : null, locked: item.locked }
}) ?? [])
const resultId = (target: ObjectRef) => 'map-search-' + target.collection + '-' + target.id
const activeId = computed(() => results.value[active.value] ? resultId(results.value[active.value].target) : undefined)
watchEffect(() => {
  const input = searchInput.value?.getInput()
  if (!input) return
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-controls', 'map-search-results')
  input.setAttribute('aria-expanded', String(results.value.length > 0))
  if (activeId.value) input.setAttribute('aria-activedescendant', activeId.value)
  else input.removeAttribute('aria-activedescendant')
}, { flush: 'post' })
watch(results, () => { active.value = -1 }, { flush: 'sync' })
watch(open, async (value, _, cleanup) => {
  if (!value) return
  if (value === 'search') search.value = ''
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  cleanup(() => lifecycle.abort())
  await nextTick()
  if (signal.aborted) return
  if (value === 'commands') {
    const input = document.querySelector('.vl-cmd-box .vl-cmd-input')
    input?.addEventListener('keydown', async event => {
      if (!(event instanceof KeyboardEvent) || !['ArrowDown', 'ArrowUp'].includes(event.key)) return
      await nextTick()
      input.closest('.vl-cmd-box')?.querySelector('.vl-cmd-row.active')?.scrollIntoView({ block: 'nearest' })
    }, { signal })
    return
  }
  const panel = searchPanel.value
  if (!panel) return
  const trigger = document.getElementById('map-search-trigger')
  function position() {
    if (!panel) return
    const visual = window.visualViewport
    const left = visual?.offsetLeft ?? 0
    const top = visual?.offsetTop ?? 0
    const height = visual?.height ?? innerHeight
    const viewportWidth = visual?.width ?? innerWidth
    const bar = document.querySelector('.top-bar')?.getBoundingClientRect()
    const anchor = trigger?.getBoundingClientRect()
    const width = Math.min(360, viewportWidth - 16)
    const y = Math.max(top + 8, Math.min((bar?.bottom ?? top) + 4, top + height - 140))
    panel.style.width = width + 'px'
    panel.style.left = Math.max(left + 8, Math.min(anchor?.left ?? left, left + viewportWidth - width - 8)) + 'px'
    panel.style.top = y + 'px'
    panel.style.maxHeight = Math.max(0, top + height - y - 8) + 'px'
  }
  position()
  panel.querySelector('input')?.focus()
  window.addEventListener('resize', position, { signal })
  window.visualViewport?.addEventListener('resize', position, { signal })
  window.visualViewport?.addEventListener('scroll', position, { signal })
  window.addEventListener('pointerdown', event => {
    const path = event.composedPath()
    if (!path.includes(panel) && (!trigger || !path.includes(trigger))) open.value = null
  }, { signal, capture: true })
})

function closeSearch(focus = true) {
  open.value = null
  if (focus) document.getElementById('map-search-trigger')?.focus({ preventScroll: true })
}

function searchKeys(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeSearch()
  } else if (!(event.target instanceof HTMLInputElement)) {
    return
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const last = results.value.length - 1
    active.value = event.key === 'ArrowDown' ? Math.min(last, active.value + 1) : active.value < 0 ? last : Math.max(-1, active.value - 1)
    if (activeId.value) document.getElementById(activeId.value)?.scrollIntoView({ block: 'nearest' })
  } else if (event.key === 'Enter') {
    event.preventDefault()
    appliedSearch.value = search.value.trim()
    const result = results.value[Math.max(active.value, 0)]
    if (result) locate(result.target)
  }
}

function locate(target: ObjectRef) {
  const navigateOnly = !!store.drawingCount.value || !['select', 'pan', 'box'].includes(store.tool.value)
  store.locate(target, navigateOnly)
  closeSearch(false)
}
</script>

<template>
  <VlCommandPalette :open="open === 'commands'" :items="items" :placeholder="t('搜索编辑命令')" :enable-hotkey="false"
    @update:open="value => { if (!value && open === 'commands') open = null }" @select="item => { open = null; emit('action', item.id) }" />
  <Teleport to="body">
    <section v-if="open === 'search'" id="map-search-panel" ref="searchPanel" class="map-search-panel" role="dialog" :aria-label="t('搜索全图')" @keydown="searchKeys">
      <VlInput ref="searchInput" v-model="search" prefix-icon="search" :aria-label="t('搜索对象')" :placeholder="t('搜索对象')" clearable />
      <VlScrollArea v-show="results.length" class="search-results">
        <div id="map-search-results" class="search-results-grid" role="listbox" :aria-label="t('搜索对象')">
          <VlButton v-for="(item, index) in results" :id="resultId(item.target)" :key="objectKey(item.target)" role="option" :aria-selected="index === active"
            :shape="index === active ? 'pill' : 'rect'" block size="sm" class="search-result-btn" @click="locate(item.target)">
            <span class="search-result-names">
              <span class="search-result-label">{{ item.label }}</span>
              <small v-if="item.secondary">{{ item.secondary }}</small>
            </span>
            <VlBadge tone="neutral" size="xs" class="search-result-kind">{{ item.kind }} · #{{ item.target.id }}<span v-if="item.locked"> · {{ t('已锁定') }}</span></VlBadge>
          </VlButton>
        </div>
      </VlScrollArea>
      <span v-if="filtering" class="empty-text" role="status">{{ t('正在搜索…') }}</span>
      <VlEmptyState v-else-if="appliedSearch && !results.length" compact :title="t('没有匹配对象')" />
      <span v-else-if="matches && matches.total > results.length" class="empty-text" role="status">
        {{ t('找到 {0} 项，显示前 {1} 项', matches.total, results.length) }}
      </span>
      <span v-else-if="matches && results.length" class="empty-text" role="status">
        {{ t('找到 {0} 项', matches.total) }}
      </span>
    </section>
  </Teleport>
</template>
