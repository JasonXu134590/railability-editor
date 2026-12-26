<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlButton, VlEmptyState, VlInput, VlKbd } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { t } from '@/core/i18n'

const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ guide: [] }>()
const query = ref('')
watch(open, visible => { if (!visible) query.value = '' })

const groups: { title: string; items: [string, string][] }[] = [
  {
    title: '工具与绘制',
    items: [
      ['V / H / B', '选择／拖动／框选'], ['L / G', '绘线／形状'], ['S / N', '车站／控制点'], ['T / I', '文字／图标图片'], ['C / P', '换乘／格式刷'],
      ['Enter', '完成绘线或编辑所选站名与文字'], ['Backspace', '退回一点'], ['右键', '绘线时放置控制点'],
      ['R / Tab', '拖动延长手柄时切换端点方向'], ['双击 / 长按', '选择模式下双击线路插入控制点，触屏可长按线路使用菜单'],
    ],
  },
  {
    title: '视图与导航',
    items: [
      ['F', '显示全图'], ['+ / = / −', '缩放'], ['Space', '按住后临时平移'], ['Ctrl / ⌘ + 0', '重置为 100%'],
    ],
  },
  {
    title: '选择与编辑',
    items: [
      ['↑ ↓ ← → / Shift', '方向键微调所选对象，按住 Shift 移动十倍距离'],
      ['Ctrl / ⌘ + A', '选择全部可见对象'], ['Ctrl / ⌘ + D', '复制所选内容'], ['Ctrl / ⌘ + Shift + D', '原位复制'],
      ['Ctrl / ⌘ + C', '复制对象'], ['Ctrl / ⌘ + V', '粘贴对象'],
      ['Ctrl / ⌘ + Z', '撤销'], ['Ctrl / ⌘ + Shift + Z', '重做'],
      ['Delete / Backspace', '删除所选对象'], ['Ctrl / ⌘ + Enter', '保存主副文本'], ['Esc', '退出当前操作'],
    ],
  },
  {
    title: '文件与全局',
    items: [
      ['Ctrl / ⌘ + O', '打开 RAILX'], ['Ctrl / ⌘ + S', '保存 RAILX'],
      ['Ctrl / ⌘ + K / F', '搜索全图'], ['Ctrl / ⌘ + H', '查找替换'], ['Ctrl / ⌘ + Shift + P', '命令面板'],
    ],
  },
]

const filteredGroups = computed(() => {
  const q = query.value.trim().toLocaleLowerCase()
  if (!q) return groups
  return groups
    .map(group => ({
      title: group.title,
      items: group.items.filter(([key, label]) =>
        t(key).toLocaleLowerCase().includes(q) || t(label).toLocaleLowerCase().includes(q)),
    }))
    .filter(group => group.items.length > 0)
})
</script>

<template>
  <EditorDialog :open="open" :title="t('帮助')" @close="open = false">
    <div class="field-stack">
      <VlInput v-model="query" clearable prefix-icon="search" :placeholder="t('搜索快捷键')" :aria-label="t('搜索快捷键')" />
      <template v-if="filteredGroups.length">
        <section v-for="group in filteredGroups" :key="group.title" class="field-stack">
          <h4 class="export-section-heading">{{ t(group.title) }}</h4>
          <dl class="shortcut-list">
            <template v-for="[key, label] in group.items" :key="key">
              <dt>{{ t(label.trim()) }}</dt><dd><VlKbd>{{ t(key) }}</VlKbd></dd>
            </template>
          </dl>
        </section>
      </template>
      <VlEmptyState v-else compact :title="t('没有匹配的快捷键')" :cta-label="query ? t('清除搜索') : undefined" @action="query = ''" />
    </div>
    <template #footer>
      <VlButton @click="open = false; emit('guide')">{{ t('新手教程') }}</VlButton>
    </template>
  </EditorDialog>
</template>
