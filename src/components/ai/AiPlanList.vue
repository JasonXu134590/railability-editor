<script setup lang="ts">
import { VlIcon } from '@mizauka/valance-ui-vue'
import { t } from '@/core/i18n'

const props = defineProps<{
  steps: string[]
  completed: number
}>()

function stepStatus(index: number): 'done' | 'active' | 'pending' {
  if (props.completed > index) return 'done'
  if (props.completed === index) return 'active'
  return 'pending'
}
</script>

<template>
  <ol class="ai-plan-list">
    <li
      v-for="(step, index) in steps"
      :key="index"
      class="ai-plan-row"
      :class="`is-${stepStatus(index)}`"
    >
      <span class="ai-plan-index" aria-hidden="true">
        <VlIcon v-if="stepStatus(index) === 'done'" name="check" :size="12" />
        <VlIcon v-else-if="stepStatus(index) === 'active'" name="arrow-right" :size="12" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      <span class="ai-plan-text">{{ t(step) }}</span>
    </li>
  </ol>
</template>
