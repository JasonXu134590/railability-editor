<script setup lang="ts">
import { VlDialog, VlScrollArea } from '@mizauka/valance-ui-vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  open: boolean
  title: string
  description?: string
  width?: string
  closeOnBackdrop?: boolean
  scrollable?: boolean
}>(), { closeOnBackdrop: true, scrollable: true })
</script>

<template>
  <VlDialog :open="props.open" :title="props.title" :description="props.description" :width="props.width"
    :close-on-backdrop="props.closeOnBackdrop" v-bind="$attrs">
    <template v-if="$slots.default" #default>
      <VlScrollArea v-if="props.scrollable" class="editor-dialog-scroll">
        <div class="editor-dialog-content" tabindex="0">
          <slot />
        </div>
      </VlScrollArea>
      <slot v-else />
    </template>
    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </VlDialog>
</template>
