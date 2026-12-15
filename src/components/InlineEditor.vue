<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { VlButton, VlIconButton } from '@valance-ui/vue'
import EditorTextarea from './EditorTextarea.vue'
import type { Command, Point } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const { inline, map, editing, info, busy } = store
const card = ref<HTMLElement>()
const target = computed(() => inline.value?.target)
const note = computed(() => info.value && target.value && map.value?.get(target.value)?.kind === 'note')
const stationName = computed(() => inline.value?.field === 'name')
const editorTitle = computed(() => {
  if (note.value) return t('编辑注释')
  return t(stationName.value ? '编辑车站名称' : '编辑文本')
})
const showNoteSecondary = computed(() => !!(note.value && inline.value?.secondaryField && (inline.value.secondaryValue || inline.value.initialSecondaryValue)))
const draft = computed({
  get: () => inline.value?.value ?? '',
  set: value => { if (inline.value) inline.value = { ...inline.value, value } },
})

const secondary = computed({
  get: () => inline.value?.secondaryValue ?? '',
  set: secondaryValue => { if (inline.value) inline.value = { ...inline.value, secondaryValue } },
})

watch([map, target, card], ([instance, target, element], _, cleanup) => {
  if (!instance || !target || !element) return
  function position() {
    if (!instance || !target || !element) return
    const point = instance.get(target)?.position
    if (!Array.isArray(point)) return
    const [x, y] = instance.project(point as unknown as Point)
    const bounds = instance.element.getBoundingClientRect()
    const topClearance = 56
    const bottomClearance = 64
    element.style.maxHeight = Math.max(0, bounds.height - topClearance - bottomClearance) + 'px'
    element.style.left = Math.max(8, Math.min(bounds.width - element.offsetWidth - 8, x + 10)) + 'px'
    element.style.top = Math.max(topClearance, Math.min(bounds.height - element.offsetHeight - bottomClearance, y + 12)) + 'px'
  }
  let frame = 0
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; position() })
  }
  const stopView = instance.on('viewchange', schedule)
  const stopChange = instance.on('change', schedule)
  const observer = new ResizeObserver(schedule)
  observer.observe(element)
  observer.observe(instance.element)
  position()
  cleanup(() => { stopView(); stopChange(); observer.disconnect(); cancelAnimationFrame(frame) })
}, { flush: 'post' })

watch([target, editing], async () => {
  await nextTick()
  const field = card.value?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')
  field?.focus({ preventScroll: true })
  field?.select()
})

store.commitInline.value = () => { void commit() }
onBeforeUnmount(() => { store.commitInline.value = undefined })

function closeInline() {
  inline.value = null
  store.map.value?.element.shadowRoot?.querySelector<HTMLElement>('.surface')?.focus({ preventScroll: true })
}

async function commit() {
  if (busy.value || !editing.value) return
  const current = inline.value
  if (!current || store.isLocked(current.target)) {
    closeInline()
    return
  }
  const { target } = current
  const changes: Command[] = []
  if (current.value !== current.initialValue) {
    changes.push({ op: 'set', target, field: '/' + current.field, value: current.value })
  }
  if (current.secondaryField && current.secondaryValue !== current.initialSecondaryValue) {
    changes.push({ op: 'set', target, field: '/' + current.secondaryField, value: current.secondaryValue ?? '' })
  }
  if (!changes.length) { closeInline(); return }
  const committed = await store.perform(instance => instance.edit(changes))
  const latest = inline.value
  if (!committed || latest?.target !== current.target) return
  if (latest.value === current.value && latest.secondaryValue === current.secondaryValue) {
    closeInline()
  } else {
    inline.value = { ...latest, initialValue: current.value, initialSecondaryValue: current.secondaryValue }
  }
}

function keys(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeInline()
    return
  }
  if (event.key !== 'Enter') return
  if (event.target instanceof HTMLButtonElement) return
  if (event.ctrlKey || event.metaKey || (!stationName.value && !note.value && !event.shiftKey)) {
    event.preventDefault()
    event.stopPropagation()
    void commit()
  }
}

async function remove() {
  const current = inline.value
  if (!current || store.isLocked(current.target)) return
  const result = await store.editTool({ op: 'deleteSelection', targets: [current.target] })
  if (result) {
    closeInline()
    store.select([])
  }
}
</script>

<template>
  <form v-if="inline && editing" ref="card" class="inline-editor" :class="{ 'note-card': note }" @submit.prevent="commit" @keydown="keys">
    <header class="inline-editor-head">
      <strong>{{ editorTitle }}</strong>
      <VlIconButton icon="close" size="xs" surface="transparent" :title="t('取消')" :aria-label="t('取消')" @click="closeInline" />
    </header>
    <template v-if="note">
      <EditorTextarea v-model="draft" :label="t('注释')" :rows="3" />
      <EditorTextarea v-if="showNoteSecondary" v-model="secondary" :label="t('副文本')" :rows="2" />
    </template>
    <template v-else>
      <EditorTextarea v-model="draft" :label="t(stationName ? '主站名' : '主文本')" :rows="stationName ? 2 : 1" />
      <EditorTextarea v-if="inline.secondaryField" v-model="secondary" :label="t(stationName ? '副站名' : '副文本')" :rows="stationName ? 2 : 1" />
    </template>
    <small v-if="stationName" class="inline-hint">{{ t('Enter 换行，Ctrl / ⌘ + Enter 保存') }}</small>
    <div class="button-row">
      <VlButton size="sm" type="submit" variant="primary" :title="t('保存') + ' (Ctrl / ⌘ + Enter)'" :disabled="busy">{{ t('保存') }}</VlButton>
      <VlButton size="sm" @click="closeInline">{{ t('取消') }}</VlButton>
      <VlButton v-if="note" size="sm" variant="danger" :disabled="busy" @click="remove">{{ t('删除注释') }}</VlButton>
    </div>
  </form>
</template>
