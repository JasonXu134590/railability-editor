<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { VlButton, VlIconButton } from '@mizauka/valance-ui-vue'
import EditorTextarea from './EditorTextarea.vue'
import type { Command, Point } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const { inline, map, editing, busy } = store
const card = ref<HTMLElement>()
const target = computed(() => inline.value?.target)
const note = computed(() => inline.value?.note)
const stationName = computed(() => inline.value?.field === 'name')
const editorTitle = computed(() => t(stationName.value ? '编辑车站名称' : '编辑文本'))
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
  const isNote = note.value
  const readCorners = () => isNote ? instance.inspect({ op: 'annotationOutline', id: target.id, padding: 0 }) : null
  let corners = readCorners()
  // Cache the SDK outline across camera frames. Text changes never affect note bounds.
  function position() {
    if (!instance || !target || !element) return
    const point = corners?.[0] ?? instance.get(target)?.position
    if (!Array.isArray(point)) return
    const [x, y] = instance.project(point as unknown as Point)
    if (corners) {
      const right = instance.project(corners[1])
      const bottom = instance.project(corners[3])
      element.style.setProperty('--note-width', Math.hypot(right[0] - x, right[1] - y) + 'px')
      element.style.setProperty('--note-height', Math.hypot(bottom[0] - x, bottom[1] - y) + 'px')
    }
    const bounds = instance.element.getBoundingClientRect()
    const topClearance = 56
    const bottomClearance = 64
    element.style.maxHeight = Math.max(0, bounds.height - topClearance - bottomClearance) + 'px'
    element.style.left = Math.max(8, Math.min(bounds.width - element.offsetWidth - 8, isNote ? x : x + 10)) + 'px'
    element.style.top = Math.max(topClearance, Math.min(bounds.height - element.offsetHeight - bottomClearance, isNote ? y : y + 12)) + 'px'
  }
  let frame = 0
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; position() })
  }
  const stopView = instance.on('viewchange', schedule)
  const stopChange = instance.on('change', () => { corners = readCorners(); schedule() })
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
  if (field && note.value) field.setSelectionRange(field.value.length, field.value.length)
  else field?.select()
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
  <form v-if="inline && editing" ref="card" class="inline-editor" :aria-label="note ? t('编辑注释') : editorTitle" :class="{ 'note-card': note }" @submit.prevent="commit" @keydown="keys">
    <header v-if="note" class="inline-editor-head">
      <strong>{{ t('注释') }}</strong>
      <VlIconButton icon="trash" size="sm" tone="danger" surface="transparent" :disabled="busy"
        :title="t('删除注释')" :aria-label="t('删除注释')" @click="remove" />
      <VlIconButton icon="close" size="sm" surface="transparent"
        :title="t('取消')" :aria-label="t('取消')" @click="closeInline" />
      <VlIconButton icon="check" size="sm" surface="transparent" :disabled="busy"
        :title="t('保存') + ' (Ctrl / ⌘ + Enter)'" :aria-label="t('保存')" @click="commit" />
    </header>
    <header v-else class="inline-editor-head">
      <strong>{{ editorTitle }}</strong>
      <VlIconButton icon="close" size="xs" surface="transparent" :title="t('取消')" :aria-label="t('取消')" @click="closeInline" />
    </header>
    <EditorTextarea v-if="note" class="note-body" v-model="draft" :label="t('注释')" :rows="1" resize="none" />
    <template v-else>
      <EditorTextarea v-model="draft" :label="t(stationName ? '主站名' : '主文本')" :rows="stationName ? 2 : 1" />
      <EditorTextarea v-if="inline.secondaryField" v-model="secondary" :label="t(stationName ? '副站名' : '副文本')" :rows="stationName ? 2 : 1" />
    </template>
    <small v-if="stationName" class="inline-hint">{{ t('Enter 换行，Ctrl / ⌘ + Enter 保存') }}</small>
    <div v-if="!note" class="button-row">
      <VlButton size="sm" type="submit" variant="primary" :title="t('保存') + ' (Ctrl / ⌘ + Enter)'" :disabled="busy">{{ t('保存') }}</VlButton>
      <VlButton size="sm" @click="closeInline">{{ t('取消') }}</VlButton>
    </div>
  </form>
</template>
