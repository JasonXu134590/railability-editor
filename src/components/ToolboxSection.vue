<script setup lang="ts">
import { ref, watch } from 'vue'
import { VlButton, VlCard } from '@mizauka/valance-ui-vue'
import { t } from '@/core/i18n'
import type { ToolboxResponse } from '@/core/toolboxWorker'

const props = defineProps<{ section: NonNullable<ToolboxResponse['sections']>[number]; current: boolean }>()
defineEmits<{ locate: [id: number] }>()
const expanded = ref(false)
watch(() => props.section, () => { expanded.value = false })
</script>

<template>
  <VlCard class="tool-output" :title="section.title" bordered padding="sm">
    <ul>
      <li v-for="(item, i) in (expanded ? section.items : section.items.slice(0, 8))" :key="i">
        <VlButton v-if="item.node !== undefined" size="xs" :disabled="!current"
          @click="$emit('locate', item.node)">{{ item.text }}</VlButton>
        <template v-else>{{ item.text }}</template>
      </li>
    </ul>
    <VlButton v-if="section.items.length > 8" size="xs" :aria-expanded="expanded"
      @click="expanded = !expanded">{{ t(expanded ? '收起' : '展开') }} · {{ section.items.length }}</VlButton>
  </VlCard>
</template>
