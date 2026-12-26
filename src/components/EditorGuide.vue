<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VlButton, VlSelect } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { guideChapters } from '@/core/guide'
import { t } from '@/core/i18n'

const { mobile } = defineProps<{ mobile: boolean }>()
const open = defineModel<boolean>({ required: true })
const practicing = defineModel<boolean>('practicing', { required: true })
const chapter = ref(0)
const current = computed(() => guideChapters[chapter.value])
const finished = computed(() => chapter.value === guideChapters.length - 1)
const highlight = ref<HTMLElement>()
const resumeButton = ref<InstanceType<typeof VlButton>>()
let frame = 0

function positionHighlight() {
  frame = 0
  const outline = highlight.value
  if (!outline) return
  const target = current.value.anchors
    .map(selector => document.querySelector(selector))
    .find(element => element?.getClientRects().length && getComputedStyle(element).visibility !== 'hidden')
  outline.hidden = !target
  if (!target) return
  if (target.closest('.rail-bar')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const rect = target.getBoundingClientRect()
  outline.style.left = Math.max(0, rect.left - 3) + 'px'
  outline.style.top = Math.max(0, rect.top - 3) + 'px'
  outline.style.width = Math.min(innerWidth - rect.left + 3, rect.width + 6) + 'px'
  outline.style.height = Math.min(innerHeight - rect.top + 3, rect.height + 6) + 'px'
}

function queueHighlight() {
  if (open.value && !frame) frame = requestAnimationFrame(positionHighlight)
}

function end() {
  open.value = false
  practicing.value = false
  chapter.value = 0
}

function next() {
  if (finished.value) end()
  else chapter.value++
}

function pause() {
  practicing.value = true
  open.value = false
}

function keydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.composedPath().some(item => item instanceof HTMLElement && item.closest('[role="combobox"], [role="listbox"]'))) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  if (event.key === 'ArrowLeft') chapter.value = Math.max(0, chapter.value - 1)
  else next()
}

watch([chapter, () => mobile], queueHighlight, { flush: 'post' })
watch(open, active => {
  if (active) {
    try { localStorage.setItem('railx.tutorialSeen', '1') } catch { /* unavailable */ }
    queueHighlight()
    window.addEventListener('resize', queueHighlight)
    window.visualViewport?.addEventListener('resize', queueHighlight)
  } else removeListeners()
}, { flush: 'post' })

function removeListeners() {
  cancelAnimationFrame(frame)
  frame = 0
  window.removeEventListener('resize', queueHighlight)
  window.visualViewport?.removeEventListener('resize', queueHighlight)
}
onBeforeUnmount(removeListeners)

watch([practicing, open], ([active, showing], _, cleanup) => {
  if (!active || showing) return
  const stage = document.querySelector('.canvas-stage')
  if (!stage) return
  let frame = 0
  const position = () => {
    frame = 0
    const bounds = stage.getBoundingClientRect()
    const button = resumeButton.value?.$el as HTMLButtonElement | undefined
    if (!button) return
    let bottomLimit = Math.min(bounds.bottom, visualViewport?.height ?? innerHeight) - 104
    for (const blocker of stage.querySelectorAll<HTMLElement>('.draft-bar, .stage-bottom-bar, .inline-editor')) {
      const rect = blocker.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0 && rect.left < bounds.left + 260) {
        bottomLimit = Math.min(bottomLimit, rect.top - 52)
      }
    }
    button.style.left = Math.max(8, bounds.left + 10) + 'px'
    button.style.top = Math.max(bounds.top + 76, bottomLimit) + 'px'
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(position) }
  const observer = new ResizeObserver(schedule)
  observer.observe(stage)
  const mutations = new MutationObserver(schedule)
  mutations.observe(stage, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] })
  position()
  window.visualViewport?.addEventListener('resize', schedule)
  cleanup(() => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    mutations.disconnect()
    window.visualViewport?.removeEventListener('resize', schedule)
  })
}, { flush: 'post' })
</script>

<template>
  <Teleport to="body">
    <div v-if="open" ref="highlight" class="editor-guide-highlight" aria-hidden="true" hidden></div>
    <VlButton v-if="practicing && !open" ref="resumeButton" variant="secondary" class="editor-guide-resume"
      :class="{ 'is-touch': mobile }" @click="open = true">
      {{ t('继续教程') }} · {{ chapter + 1 }} / {{ guideChapters.length }}
    </VlButton>
  </Teleport>
  <EditorDialog :open="open" :title="t('新手教程')" :close-on-backdrop="false" @close="end">
    <div class="field-stack editor-guide-content" @keydown="keydown">
      <VlSelect :model-value="chapter" :label="t('教程章节')"
        :options="guideChapters.map((lesson, index) => ({ value: index, label: t(lesson.title) }))"
        @update:model-value="chapter = Number($event)" />
      <div class="editor-guide-lesson">
        <strong>{{ t(current.title) }}</strong><span>{{ chapter + 1 }} / {{ guideChapters.length }}</span>
      </div>
      <ol><li v-for="step in current.steps" :key="step">{{ t(step) }}</li></ol>
    </div>
    <template #footer>
      <div class="editor-guide-actions button-row" @keydown="keydown">
        <VlButton @click="end">{{ t('结束教程') }}</VlButton>
        <VlButton variant="secondary" @click="pause">{{ t('动手试试') }}</VlButton>
        <VlButton :disabled="chapter === 0" @click="chapter--">{{ t('上一步') }}</VlButton>
        <VlButton variant="primary" @click="next">{{ t(finished ? '完成' : '下一步') }}</VlButton>
      </div>
    </template>
  </EditorDialog>
</template>
