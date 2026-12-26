<script setup lang="ts">
import { vSegmentAccessibility } from '@/core/segmentAccessibility'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { VlButton, VlEmptyState, VlIconButton, VlInput, VlPagination, VlScrollArea, VlSegmentedControl } from '@mizauka/valance-ui-vue'
import type { StyleReference } from '@railability/editor-sdk'
import { objectLabel } from '@/core/labels'
import type { EditorStore } from '@/core/editorStore'
import type { StationStyleOption } from '@/core/stationStyleTypes'
import { t, useEditorI18n } from '@/core/i18n'
import { renderStationStyleThumbSvg } from '../style-editor/styleThumb'

export type StationPickerValue = StyleReference | -1 | '__mixed__' | undefined

const props = defineProps<{
  store: EditorStore
  label: string
  modelValue: StationPickerValue
  options: StationStyleOption[]
  exclude?: StyleReference
  disabled?: boolean
  previewReference?: StyleReference | -1
  placeholder?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: StyleReference | -1]
}>()

const { locale } = useEditorI18n()
const open = ref(false)
const query = ref('')
const tab = ref<'all' | 'favorite' | 'project' | 'builtin'>('all')
const trigger = ref<InstanceType<typeof VlButton>>()
const popover = ref<HTMLDivElement>()
const searchInput = ref<InstanceType<typeof VlInput>>()
const popoverStyle = ref<Record<string, string>>({})

function triggerEl(): HTMLButtonElement | undefined {
  return trigger.value?.$el as HTMLButtonElement | undefined
}

const favorites = computed(() => props.store.stationFavorites.value)
const previewColor = computed(() => props.store.color.value || '#3674D5')
const cacheVersion = computed(() => `${props.store.generation.value}:${props.store.styleCatalogVersion.value}`)

function projectOption(id: number): StationStyleOption | undefined {
  const item = props.store.map.value?.get({ collection: 'stationStyles', id })
  if (item) return { value: id, label: objectLabel(item, 'stationStyles'), kind: 'project' }
}

const selectedOption = computed(() => {
  if (props.modelValue === '__mixed__') return { label: t('多个值（保持各自样式）'), mixed: true }
  void cacheVersion.value
  const found = typeof props.modelValue === 'number' && props.modelValue !== -1
    ? projectOption(props.modelValue) : props.options.find(opt => opt.value === props.modelValue)
  if (found) return { label: found.label, mixed: false }
  return { label: props.placeholder ?? t('跟随默认'), mixed: false }
})

const triggerThumb = computed(() => {
  const map = props.store.map.value
  if (!map || props.modelValue === '__mixed__') return ''
  const refVal = props.previewReference !== undefined ? props.previewReference : props.modelValue
  if (refVal === undefined) return ''
  return renderStationStyleThumbSvg(map, refVal === -1 ? undefined : refVal, previewColor.value, locale.value, cacheVersion.value)
})

const tabOptions = computed(() => [
  { value: 'all', label: t('全部') },
  { value: 'favorite', label: t('收藏') },
  { value: 'project', label: t('项目') },
  { value: 'builtin', label: t('内置') },
])

const page = ref(1)
const pageSize = 20
watch([query, tab, open, cacheVersion], () => { page.value = 1 }, { flush: 'sync' })
const projects = computed(() => {
  void cacheVersion.value
  if (!open.value || tab.value === 'builtin' || tab.value === 'favorite') return
  return props.store.map.value?.list('stationStyles', {
    offset: (page.value - 1) * pageSize, limit: pageSize, text: query.value.trim(),
  })
})
const pages = computed(() => Math.ceil((projects.value?.total ?? 0) / pageSize))
const filteredOptions = computed(() => {
  const q = query.value.trim().toLocaleLowerCase()
  const fav = favorites.value
  const list: StationStyleOption[] = []
  if (page.value === 1 && tab.value !== 'project') {
    for (const opt of props.options) {
      if (opt.value === props.exclude) continue
      if (tab.value === 'favorite' && !fav.has(opt.value)) continue
      if (tab.value === 'builtin' && opt.kind !== 'builtin') continue
      if (opt.label.toLocaleLowerCase().includes(q)) list.push(opt)
    }
  }
  if (tab.value !== 'builtin') {
    if (page.value === 1) for (const id of fav) {
      if (typeof id !== 'number' || id === props.exclude) continue
      const opt = projectOption(id)
      if (opt?.label.toLocaleLowerCase().includes(q)) list.push(opt)
    }
    for (const item of projects.value?.items ?? []) {
      if (item.id !== props.exclude && !fav.has(item.id)) {
        list.push({ value: item.id, label: objectLabel(item, 'stationStyles'), kind: 'project' })
      }
    }
  }
  const rank = (opt: StationStyleOption) => opt.kind === 'default' ? 0 : fav.has(opt.value) ? 1 : 2
  return list.sort((a, b) => rank(a) - rank(b))
})

function optionThumb(opt: StationStyleOption): string {
  const map = props.store.map.value
  if (!map || !open.value) return ''
  return renderStationStyleThumbSvg(map, opt.value === -1 ? undefined : opt.value, previewColor.value, locale.value, cacheVersion.value)
}

function updatePosition() {
  const el = triggerEl()
  if (!el) return
  const rect = el.getBoundingClientRect()
  const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16)
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
  const spaceBelow = window.innerHeight - rect.bottom - 12
  const spaceAbove = rect.top - 12
  const placeAbove = spaceBelow < 380 && spaceAbove > spaceBelow
  // Reserve space on the side actually used, even while the inspector scrolls.
  const maxHeight = Math.min(380, window.innerHeight - 16, Math.max(180, placeAbove ? spaceAbove : spaceBelow))
  const top = placeAbove ? rect.top - 4 - maxHeight : rect.bottom + 4
  const boundedTop = Math.max(8, Math.min(top, window.innerHeight - 8 - maxHeight))
  popoverStyle.value = {
    position: 'fixed',
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${maxHeight}px`,
    ...(placeAbove
      ? { bottom: `${window.innerHeight - boundedTop - maxHeight}px` }
      : { top: `${boundedTop}px` }),
  }
}

function close() {
  if (!open.value) return
  open.value = false
  query.value = ''
}

function toggle() {
  if (props.disabled) return
  if (open.value) {
    close()
  } else {
    open.value = true
    void nextTick(() => {
      updatePosition()
      searchInput.value?.focus()
    })
  }
}

function pick(opt: StationStyleOption) {
  emit('update:modelValue', opt.value)
  close()
  triggerEl()?.focus()
}

function toggleFavorite(opt: StationStyleOption) {
  if (opt.value === -1) return
  props.store.toggleStationFavorite(opt.value)
}

function onPointerDown(event: PointerEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && (triggerEl()?.contains(target) || popover.value?.contains(target))) return
  close()
}

function onKeyDown(event: KeyboardEvent) {
  if (!open.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    triggerEl()?.focus()
  }
}

watch(open, isOpen => {
  if (isOpen) {
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
  } else {
    window.removeEventListener('pointerdown', onPointerDown, true)
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('resize', updatePosition)
    window.removeEventListener('scroll', updatePosition, true)
  }
})

watch(() => props.disabled, isDisabled => { if (isDisabled) close() })

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('keydown', onKeyDown, true)
  window.removeEventListener('resize', updatePosition)
  window.removeEventListener('scroll', updatePosition, true)
})
</script>

<template>
  <div class="station-style-picker">
    <span class="station-style-picker-label">{{ label }}</span>
    <VlButton
      ref="trigger"
      variant="outline"
      shape="rect"
      block
      icon-right="chevron-down"
      class="station-style-picker-trigger"
      role="combobox"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="label"
      :active="open"
      :disabled="disabled"
      @click="toggle"
      @keydown.down.prevent="!open && toggle()"
    >
      <span v-if="triggerThumb" class="style-select-thumb" v-html="triggerThumb"></span>
      <span class="station-style-picker-value" :class="{ 'is-mixed': selectedOption.mixed }">{{ selectedOption.label }}</span>
    </VlButton>

    <Teleport to="body">
      <div v-if="open" ref="popover" class="station-style-popover" :style="popoverStyle">
        <div class="station-style-popover-head">
          <VlInput
            ref="searchInput"
            v-model="query"
            clearable
            prefix-icon="search"
            :aria-label="t('搜索车站样式')"
            :placeholder="t('搜索车站样式')"
          />
          <VlSegmentedControl v-segment-accessibility
            v-model="tab"
            size="sm"
            full-width
            surface="activity"
            :aria-label="t('样式分类')"
            :options="tabOptions"
          />
        </div>
        <VlScrollArea :key="page" class="station-style-popover-scroll">
          <div class="station-style-popover-list" role="listbox" :aria-label="label">
            <VlEmptyState v-if="!filteredOptions.length" compact :title="t('没有匹配的样式')" />
            <div
              v-for="opt in filteredOptions"
              :key="String(opt.value)"
              class="station-style-option-card"
              :class="{ 'is-selected': modelValue === opt.value }"
            >
              <VlButton
                variant="ghost"
                shape="rect"
                class="station-style-option-btn"
                role="option"
                :aria-selected="modelValue === opt.value"
                @click="pick(opt)"
              >
                <span class="station-style-option-thumb" v-html="optionThumb(opt)"></span>
                <span class="station-style-option-name">{{ opt.label }}</span>
              </VlButton>
              <VlIconButton
                v-if="opt.value !== -1"
                size="xs"
                icon="star"
                surface="transparent"
                class="station-style-fav-btn"
                :class="{ 'is-favorite': favorites.has(opt.value) }"
                :active="favorites.has(opt.value)"
                :aria-pressed="favorites.has(opt.value)"
                :title="favorites.has(opt.value) ? t('取消收藏') : t('收藏样式')"
                :aria-label="opt.label + ' · ' + (favorites.has(opt.value) ? t('取消收藏') : t('收藏样式'))"
                @click.stop="toggleFavorite(opt)"
              />
            </div>
          </div>
        </VlScrollArea>
        <VlPagination v-if="pages > 1" v-model:page="page" :total-pages="pages" :max-visible="3" />
      </div>
    </Teleport>
  </div>
</template>
