<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { VlButton, VlPopover, VlScrollArea, type IconName } from '@mizauka/valance-ui-vue'

const { checkRole = 'menuitemradio', keepOpen } = defineProps<{
  label: string
  caption?: string
  icon?: IconName
  caret?: boolean
  size?: 'xs' | 'sm'
  variant?: 'primary' | 'secondary' | 'neutral' | 'outline' | 'ghost' | 'danger'
  shape?: 'morph' | 'rect' | 'pill' | 'circle'
  placement?: 'bottom-start' | 'bottom-end'
  checkRole?: 'menuitemradio' | 'menuitemcheckbox'
  keepOpen?: boolean
  active?: boolean
  items: { id: string; label: string; checked?: boolean; sample?: string }[]
}>()
const emit = defineEmits<{ select: [id: string] }>()
const trigger = ref<InstanceType<typeof VlButton>>()
const menu = ref<HTMLElement>()

function focusTrigger() {
  ;(trigger.value?.$el as HTMLButtonElement | undefined)?.focus({ preventScroll: true })
}

async function openWithArrow(event: KeyboardEvent, last = false) {
  const button = event.currentTarget as HTMLButtonElement
  if (button.getAttribute('aria-expanded') === 'false') button.click()
  await nextTick()
  const options = menu.value?.querySelectorAll<HTMLButtonElement>('button')
  const selected = menu.value?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
  ;(selected ?? options?.[last ? options.length - 1 : 0])?.focus()
}

function menuKeys(event: KeyboardEvent, close: () => void) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    focusTrigger()
    return
  }
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const options = Array.from(menu.value?.querySelectorAll<HTMLButtonElement>('button') ?? [])
  if (!options.length) return
  const index = options.indexOf(event.target as HTMLButtonElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
    : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
  options[next]?.focus()
}

function select(id: string, close: () => void) {
  if (!keepOpen) {
    close()
    focusTrigger()
  }
  emit('select', id)
}
</script>

<template>
  <VlPopover class="choice-menu" :placement="placement" width="max-content">
    <template #trigger="{ open }">
      <VlButton ref="trigger" :size="size ?? 'sm'" :variant="variant ?? 'neutral'" :shape="shape ?? 'morph'"
        :icon="icon" :icon-right="caret ? 'chevron-down' : undefined"
        :title="label" :aria-label="label" :active="active || open" aria-haspopup="menu" :aria-expanded="open"
        @keydown.down.prevent="openWithArrow($event)" @keydown.up.prevent="openWithArrow($event, true)"
        @keydown.esc="open && $event.preventDefault()">
        <template v-if="caption" #default>{{ caption }}</template>
      </VlButton>
    </template>
    <template #default="{ close }">
      <VlScrollArea class="choice-menu-scroll">
        <div ref="menu" class="choice-menu-items" role="menu" :aria-label="label" @keydown="menuKeys($event, close)">
          <VlButton v-for="item in items" :key="item.id" variant="ghost" shape="rect" block class="choice-menu-item" :title="item.label"
            :active="item.checked === true" :icon-right="item.checked ? 'check' : undefined"
            :role="item.checked === undefined ? 'menuitem' : checkRole" :aria-checked="item.checked"
            @click="select(item.id, close)">
            <svg v-if="item.sample" width="30" height="20" viewBox="0 0 42 28" aria-hidden="true"
              fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path :d="item.sample" />
            </svg>
            {{ item.label }}
          </VlButton>
        </div>
      </VlScrollArea>
    </template>
  </VlPopover>
</template>
