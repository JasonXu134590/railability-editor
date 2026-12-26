<script setup lang="ts">
import { ref, watch } from 'vue'
import { supportsInteractiveRefresh } from '@railability/editor-sdk'
import { VlAccordion, VlButton, VlDivider, VlInput, VlSelect, VlSlider, VlSwitch } from '@mizauka/valance-ui-vue'
import { defaultCanvasPreferences, performanceLabels, rasterScales, type CanvasPreferences, type PerformanceMode, type RasterScale } from '@/core/canvasPreferences'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const { store } = defineProps<{ store: EditorStore }>()
const preferences = store.canvasPreferences
const canvasOpen = ref(false)
const experimentalOpen = ref(false)
function update<K extends keyof CanvasPreferences>(key: K, value: CanvasPreferences[K]) {
  preferences.value = { ...preferences.value, [key]: value }
}
function reset() {
  preferences.value = { ...defaultCanvasPreferences }
}

type ToggleKey = 'basemapFullRes' | 'iosHighRefresh' | 'touchRotate' | 'touchTilt' | 'extendedView' | 'export25dPng' | 'debugDamage' | 'debugViewport'
type NumberKey = 'zoomSettleMs' | 'shearFactor' | 'viewAnimMs' | 'angleDragScale'
type ChoiceKey = 'detailPolicy' | 'sceneBleed' | 'maxZoom' | 'minZoom' | 'panTiles' | 'historyLimit' | 'precisionZoom' | 'snapScale'
type BaseField = { label: string; note?: string }
type Field = BaseField & (
  | { kind: 'toggle'; key: ToggleKey; disabled?: boolean }
  | { kind: 'number'; key: NumberKey; range: [number, number, number]; unit?: string }
  | { kind: 'choice'; key: ChoiceKey; options: [string | number, string][] }
)
const draftNumbers = ref(pickNumbers(preferences.value))
watch(preferences, value => { draftNumbers.value = pickNumbers(value) })
function pickNumbers(value: CanvasPreferences) {
  const { wheelSensitivity, zoomSettleMs, shearFactor, viewAnimMs, angleDragScale } = value
  return { wheelSensitivity, zoomSettleMs, shearFactor, viewAnimMs, angleDragScale }
}
const experimental: { label: string; fields: Field[] }[] = [
  { label: '渲染质量', fields: [
    { kind: 'choice', key: 'detailPolicy', label: '细节与站名显示', note: '调整低缩放下站名、标注显示与站点抽稀阈值', options: [['standard', '标准'], ['high', '高细节'], ['performance', '性能优先']] },
    { kind: 'toggle', key: 'basemapFullRes', label: '关闭强制降低底图分辨率', note: '交互画布以原始分辨率渲染底图，大图缩放可能明显变卡（不影响导出）' },
  ] },
  { label: '缓存与帧率', fields: [
    { kind: 'choice', key: 'sceneBleed', label: '预绘缓冲区', note: '控制屏幕外预渲染边距，权衡内存与平移露边', options: [['auto', '自动'], ['128', '紧凑（128px）'], ['384', '标准（384px）'], ['640', '宽裕（640px）']] },
    { kind: 'number', key: 'zoomSettleMs', label: '缩放清晰化延迟', note: '连续缩放结束后重绘清晰图的等待时间', range: [0, 400, 20], unit: 'ms' },
    { kind: 'choice', key: 'maxZoom', label: '最大缩放倍率', options: [['4', '400%（默认）'], ['8', '800%'], ['16', '1600%'], ['unlimited', '无上限']] },
    { kind: 'choice', key: 'minZoom', label: '最低缩放倍率', options: [[.002, '0.2%（默认）'], [.001, '0.1%'], [.0005, '0.05%']] },
    { kind: 'choice', key: 'panTiles', label: '平移分块补绘', note: '控制大地图平移露边时是否启用后台分块补绘', options: [['auto', '自动'], ['on', '强制开启'], ['off', '关闭']] },
    { kind: 'choice', key: 'historyLimit', label: '撤销历史上限', note: '调整可保留的最大撤销步数，数值越大占用内存越多', options: [16, 32, 64, 100, 128].map(steps => [steps, `${steps}`]) },
    { kind: 'toggle', key: 'iosHighRefresh', label: 'iOS 高刷新率预览', note: '交互时尝试启用设备可用的高刷新率，实际帧率由系统决定', disabled: !supportsInteractiveRefresh() },
  ] },
  { label: '交互与手势', fields: [
    { kind: 'choice', key: 'precisionZoom', label: '概览模式编辑阈值', note: '低于此缩放比例时进入只平移概览模式，设为不限制可随时编辑', options: [[.25, '25%（默认）'], [.1, '10%'], [.05, '5%'], [0, '不限制']] },
    { kind: 'choice', key: 'snapScale', label: '吸附触发半径', note: '调整节点、车站与网格吸附的屏幕触发范围', options: [[.6, '紧凑'], [1, '标准'], [1.5, '宽松'], [2, '超宽松']] },
    { kind: 'toggle', key: 'touchRotate', label: '双指旋转视角' },
    { kind: 'toggle', key: 'touchTilt', label: '双指俯仰视角' },
  ] },
  { label: '2.5D 与导出', fields: [
    { kind: 'number', key: 'shearFactor', label: '2.5D 透视斜切', note: '0 为纯正交俯视压缩，增大则增强斜视立体感', range: [0, .65, .05] },
    { kind: 'number', key: 'viewAnimMs', label: '视角切换动画时长', note: '2D 与 2.5D 切换时的过渡时间，设为 0 关闭动画', range: [0, 500, 20], unit: 'ms' },
    { kind: 'number', key: 'angleDragScale', label: '视角拖拽灵敏度', range: [.4, 2, .1], unit: '×' },
    { kind: 'toggle', key: 'extendedView', label: '放宽俯仰角与站高上限', note: '俯仰角上限提升至 75°，站点高度上限提升至 120' },
    { kind: 'toggle', key: 'export25dPng', label: '2.5D 视角导出 PNG', note: '处于 2.5D 视图时，导出 PNG 保留当前视角与站体高度' },
  ] },
  { label: '诊断', fields: [
    { kind: 'toggle', key: 'debugDamage', label: '重绘区域高亮' },
    { kind: 'toggle', key: 'debugViewport', label: '视口与预绘边界可视化' },
  ] },
]

function selectOptions(field: Extract<Field, { kind: 'choice' }>) {
  const current = preferences.value[field.key]
  const options = field.options.map(([value, label]) => ({
    value: String(value), label: field.key === 'historyLimit' ? t('{0} 步', value) : t(label),
  }))
  if (typeof current === 'number' && !field.options.some(([value]) => value === current)) {
    options.push({ value: String(current), label: field.key === 'historyLimit' ? t('{0} 步', current) : String(current) })
  }
  return options
}
function choose(key: ChoiceKey, selection: string) {
  if (typeof preferences.value[key] === 'number') update(key, Number(selection))
  else update(key, selection as CanvasPreferences[ChoiceKey])
}
function setNumber(key: NumberKey | 'wheelSensitivity', event: Event) {
  const input = event.target as HTMLInputElement
  if (input.validity.valid && Number.isFinite(input.valueAsNumber)) update(key, input.valueAsNumber)
  else input.value = String(preferences.value[key])
}
</script>

<template>
  <VlAccordion v-model="canvasOpen" :title="t('画布与性能')" bordered>
    <div v-if="canvasOpen" class="field-stack preference-body">
      <VlSelect :label="t('画布渲染倍率')" :model-value="preferences.rasterScale" :options="rasterScales.map(value => ({
        value, label: value === 'auto' ? t('自动') : value === 'native' ? t('设备像素比') : value + '×',
      }))" @update:model-value="update('rasterScale', $event as RasterScale)" />
      <VlSlider v-model="draftNumbers.wheelSensitivity" :label="t('滚轮缩放灵敏度')" :min=".4" :max="2.5" :step=".1" unit="×"
        @change="setNumber('wheelSensitivity', $event)" />
      <VlSwitch :label="t('反转滚轮缩放方向')" :model-value="preferences.wheelInverted"
        @update:model-value="update('wheelInverted', $event)" />
      <template v-if="store.developer.value">
        <VlSelect :label="t('性能模式')" :model-value="preferences.mode"
          :options="[{ value: 'auto', label: t('自动') }, ...performanceLabels.map((label, index) => ({ value: String(index), label: t(label) }))]"
          @update:model-value="update('mode', $event as PerformanceMode)" />
        <VlSwitch :label="t('详细性能统计')" :model-value="preferences.detailed" @update:model-value="update('detailed', $event)" />
      </template>
      <VlButton size="sm" variant="secondary" @click="reset">{{ t('恢复画布默认设置') }}</VlButton>
    </div>
  </VlAccordion>
  <VlAccordion v-if="store.developer.value" v-model="experimentalOpen" :title="t('实验性功能')" bordered>
    <div v-if="experimentalOpen" class="field-stack preference-body">
      <div v-for="group in experimental" :key="group.label" class="field-stack" role="group" :aria-label="t(group.label)">
        <VlDivider :label="t(group.label)" spacing="sm" />
        <template v-for="field in group.fields" :key="field.key">
          <VlSelect v-if="field.kind === 'choice'" :label="t(field.label)" :hint="field.note && t(field.note)"
            :model-value="String(preferences[field.key])" :options="selectOptions(field)" @update:model-value="choose(field.key, $event)" />
          <VlSwitch v-else-if="field.kind === 'toggle'" :label="t(field.label)" :description="field.note && t(field.note)" :disabled="field.disabled"
            :model-value="preferences[field.key]" @update:model-value="update(field.key, $event)" />
          <div v-else class="experiment-number">
            <VlSlider v-model="draftNumbers[field.key]" :label="t(field.label)" :unit="field.unit"
              :min="field.range[0]" :max="field.range[1]" :step="field.range[2]" @change="setNumber(field.key, $event)" />
            <VlInput type="number" :aria-label="t('{0}数值', t(field.label))" :min="field.range[0]" :max="field.range[1]"
              :step="field.range[2]" :model-value="draftNumbers[field.key]" @change="setNumber(field.key, $event)" />
            <small v-if="field.note">{{ t(field.note) }}</small>
          </div>
        </template>
      </div>
      <VlButton size="sm" variant="secondary" @click="preferences = { ...defaultCanvasPreferences, mode: preferences.mode }">{{ t('恢复默认') }}</VlButton>
    </div>
  </VlAccordion>
</template>

<style scoped>
.preference-body { padding: 8px var(--pane-pad, 12px) var(--pane-pad, 12px); }
.experiment-number { display: grid; grid-template-columns: minmax(0, 1fr) 72px; align-items: end; gap: 6px; }
.experiment-number small { grid-column: 1 / -1; color: var(--text-secondary); }
</style>
