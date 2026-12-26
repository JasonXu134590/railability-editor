<script setup lang="ts">
import { computed } from 'vue'
import { VlButton, VlCard } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { getExportDisclaimerClauses, type ExportDisclaimerKind } from '@/core/exportDisclaimer'
import { t } from '@/core/i18n'

const { open, kind = 'image', confirmLabel } = defineProps<{
  open: boolean
  kind?: ExportDisclaimerKind
  confirmLabel?: string
}>()

const emit = defineEmits<{
  close: []
  confirm: []
}>()

const clauses = computed(() => getExportDisclaimerClauses(kind))
const title = computed(() => kind === 'pdf' ? t('PDF 导出版权与免责声明') : t('导出版权与免责声明'))
const description = computed(() => kind === 'pdf'
  ? t('在导出矢量 PDF 文件前，请仔细阅读并确认以下条款：')
  : t('在导出图片、SVG 或打印前，请仔细阅读并确认以下条款：'))
</script>

<template>
  <EditorDialog
    :open="open"
    :title="title"
    :description="description"
    width="560px"
    :close-on-backdrop="false"
    @close="emit('close')"
  >
    <ol class="export-disclaimer-list">
      <li v-for="(clause, index) in clauses" :key="clause.title">
        <VlCard class="export-disclaimer-item" :title="`${index + 1}. ${t(clause.title)}`" bordered padding="sm">
          <p class="export-disclaimer-item-body">{{ t(clause.body) }}</p>
        </VlCard>
      </li>
    </ol>
    <template #footer>
      <VlButton variant="secondary" @click="emit('close')">{{ t('取消') }}</VlButton>
      <VlButton variant="primary" @click="emit('confirm')">
        {{ confirmLabel || t('我已阅读并同意，继续导出') }}
      </VlButton>
    </template>
  </EditorDialog>
</template>
