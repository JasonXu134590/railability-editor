<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import { VlTextarea } from '@mizauka/valance-ui-vue'

defineProps<{ label: string }>()
const field = ref<InstanceType<typeof VlTextarea>>()
const id = useId()

onMounted(() => {
  const root = field.value?.$el as HTMLElement | undefined
  const label = root?.querySelector('label')
  const input = root?.querySelector('textarea')
  if (!label || !input) return
  // ValanceUI 1.0 renders the label and textarea without associating them.
  label.htmlFor = id
  input.id = id
})
</script>

<template>
  <VlTextarea ref="field" :label="label" />
</template>
