<script setup lang="ts">
import { styleText } from '@/core/styleText'
import { computed, ref } from 'vue'
import { VlAccordion, VlAlert, VlBadge, VlButton, VlDivider, VlSwitch } from '@mizauka/valance-ui-vue'
import type { Command, JsonObject, StationStyle, StyleReference } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import StationStylePicker from './StationStylePicker.vue'
import { stationDefinitions } from '@/core/stationStyleTypes'
import { stationEditPlan } from '@/core/stationEditPlan'
import { t, useEditorI18n } from '@/core/i18n'
import { renderStationStyleThumbSvg } from '../style-editor/styleThumb'

const props = defineProps<{ store: EditorStore; reference: StyleReference; node?: JsonObject; params?: JsonObject; cluster?: boolean }>()
const { locale } = useEditorI18n()
const favorite = computed({
  get: () => props.store.stationFavorites.value.has(props.reference),
  set: value => props.store.toggleStationFavorite(props.reference, value),
})
const open = ref(false)
const confirmMerge = ref(false)
const replacement = ref<StyleReference>()
const message = ref('')
const resource = computed(() => {
  const { store, reference } = props
  const map = store.map.value
  if (!map || !open.value || !store.info.value) return
  const impact = map.inspect({ op: 'stationResource', reference })
  const style = typeof reference === 'number' ? map.inspect({ op: 'stationStyleDraft', id: reference })
    : map.inspect({ op: 'styleRecipe', station: true, key: reference.slice(8) })
  if (!style) return
  const settings = store.projectSettings.value
  const defaults = ['defaultStationStyleId', 'defaultClusterStyleId'].filter(key => settings?.[key] === reference)
  const refs = typeof reference === 'number' ? map.inspect({ op: 'styleReferences', station: true, id: reference }) : []
  const cacheVersion = `${store.generation.value}:${store.styleCatalogVersion.value}`
  return { ...impact, defaults, refs, style, thumb: renderStationStyleThumbSvg(map, reference, store.color.value, locale.value, cacheVersion) }
})
const alternatives = computed(() => (props.store.creationCatalog.value?.stations ?? []).map(([key, label]) =>
  ({ value: `builtin:${key}` as const, label, kind: 'builtin' as const })))
function findStations() {
  if (resource.value?.stations.length) props.store.select(resource.value.stations.map(id => ({ collection: 'nodes', id })))
}
async function mergeToShared() {
  const { store, reference, params, node, cluster } = props
  if (!resource.value || !node || typeof reference !== 'number') return
  const base = resource.value.style
  const keys = stationDefinitions(base.params).filter(d =>
    d.type !== 'unsupported' && Object.hasOwn(params ?? {}, d.key)).map(d => d.key)
  if (!keys.length) return
  const pending = store.stationParams.draft.value
  const singleNodeDraft = !!pending && pending.map === store.map.value && pending.targets.length === 1 &&
    pending.targets[0].id === Number(node.id) && pending.cluster === Boolean(cluster)
  const restore = singleNodeDraft && pending ? store.stationParams.detachSingle(pending) : undefined
  if (pending && !restore && !await store.flushStationParams()) return
  const saved = await store.perform(async map => {
    if (store.isLocked({ collection: 'stationStyles', id: reference })) return
    const style: JsonObject = { ...base, id: Number(reference) }
    if (Array.isArray(base.params)) {
      style.params = (base.params as JsonObject[]).map(def => params && keys.includes(String(def.key))
        ? { ...def, default: params[String(def.key)] } : def)
    }
    const valid = map.inspect({ op: 'validateStationStyle', style, locale: locale.value })
    if (!valid.ok) throw new Error(valid.error)
    const commands: Command[] = [{ op: 'put', collection: 'stationStyles', value: style as StationStyle }]
    const raw = map.get({ collection: 'nodes', id: Number(node.id) })
    if (!raw || store.isLocked({ collection: 'nodes', id: raw.id })) return
    commands.push(...map.inspect({ op: 'stationStyleCommands', ids: [raw.id], cluster, change: { kind: 'clearParams', keys } }))
    await stationEditPlan(map, commands).commit(map)
    return true
  })
  if (!saved && pending?.map === store.map.value) restore?.()
  if (saved) {
    store.invalidateStyleCatalog()
    message.value = t('已更新共享样式')
    confirmMerge.value = false
  }
}
const replacementPlan = computed(() => {
  const map = props.store.map.value
  const target = replacement.value
  if (!map || !resource.value || typeof props.reference !== 'number' || target === undefined) return
  const result = map.inspect({ op: 'stationReferencePlan', replace: props.reference, target })
  if (!result.missing) return { ...stationEditPlan(map, result.commands), impact: result.impact }
})
async function replace() {
  const { store } = props
  const plan = replacementPlan.value
  if (!plan?.commands.length) return
  const done = await store.perform(plan.commit)
  if (done) {
    store.invalidateStyleCatalog()
    message.value = t('已替换可编辑引用')
    replacement.value = undefined
  }
}
</script>

<template>
  <VlAccordion v-model="open" :title="t('车站样式管理')" bordered>
    <div v-if="resource" class="panel-section-body field-stack">
      <!-- Resource Summary Header -->
      <div class="station-resource-head">
        <div class="style-select-thumb" v-html="resource.thumb"></div>
        <div class="station-resource-meta">
          <div class="station-resource-title">
            <strong>{{ styleText(resource.style, 'name') }}</strong>
            <VlBadge tone="neutral" size="xs">
              {{ typeof reference === 'string' ? t('内置样式') : resource.style.stylePackage ? t('已导入样式') : t('项目样式') }}
            </VlBadge>
          </div>
          <small class="style-helper-note">
            {{ t('共 {0} 站', resource.stations.length) }}<template v-if="resource.defaults.length"> · {{ t('项目默认') }}</template>
          </small>
        </div>
      </div>

      <div class="station-resource-bar">
        <VlSwitch v-model="favorite" :label="t('收藏样式')" />
        <VlButton size="xs" variant="outline" :disabled="!resource.stations.length" @click="findStations">{{ t('选择引用车站') }}</VlButton>
      </div>

      <VlAlert v-if="resource.issues.length" tone="warning">
        {{ t('失效参数或变体') }}
        <div v-for="issue in resource.issues.slice(0, 8)" :key="issue.id + String(issue.cluster)">
          {{ store.map.value?.get({ collection: 'nodes', id: issue.id })?.name || t('车站') }} · {{ issue.cluster ? t('换乘组合') : t('站点符号') }}
          <template v-if="store.developer.value"> · #{{ issue.id }} · {{ issue.keys.join(', ') }}</template>
        </div>
      </VlAlert>

      <!-- Merge Overrides to Shared Style -->
      <template v-if="node && typeof reference === 'number' && resource.style.schema === 2 && !store.isLocked({ collection: 'stationStyles', id: reference }) && !store.isLocked({ collection: 'nodes', id: Number(node.id) }) && Object.keys(params ?? {}).length">
        <VlDivider />
        <div class="field-stack">
          <VlSwitch v-model="confirmMerge" :label="t('将参数覆盖合并到共享样式')" />
          <VlAlert v-if="confirmMerge" tone="warning">{{ t('将影响引用该样式的 {0} 站', resource.stations.length) }}</VlAlert>
          <VlButton v-if="confirmMerge" size="xs" variant="primary" :disabled="store.busy.value" @click="mergeToShared">{{ t('更新共享样式') }}</VlButton>
        </div>
      </template>

      <!-- Replace References -->
      <template v-else-if="!node && (resource.refs.length || resource.defaults.length)">
        <VlDivider />
        <div class="field-stack">
          <StationStylePicker :store="store" :label="t('替换为')" :placeholder="t('替换为')" :model-value="replacement"
            :exclude="reference" :options="alternatives" :disabled="store.busy.value" @update:model-value="replacement = $event" />
          <p class="style-helper-note">{{ t('直接引用 {0} 项，锁定对象将跳过', resource.refs.length) }}</p>
          <VlAlert v-if="replacementPlan" tone="warning">
            {{ t('全项目替换将写入 {0} 项，其中车站 {1} 个', replacementPlan.commands.length, replacementPlan.affected.length) }}
            <template v-if="replacementPlan.impact">
              <div>{{ t('涉及 {0} 站，其中已锁定 {1} 站', replacementPlan.impact.stations, replacementPlan.impact.locked) }}</div>
              <div>{{ t('未沿用 {0} 项参数和 {1} 项变体', replacementPlan.impact.incompatible, replacementPlan.impact.removedVariants) }}</div>
            </template>
          </VlAlert>
          <VlButton size="xs" variant="primary" :disabled="!replacementPlan?.commands.length || store.busy.value" @click="replace">{{ t('替换引用') }}</VlButton>
        </div>
      </template>

      <VlAlert v-if="message" tone="info" role="status">{{ message }}</VlAlert>
    </div>
  </VlAccordion>
</template>
