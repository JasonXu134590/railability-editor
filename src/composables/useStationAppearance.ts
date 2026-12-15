import { displayParameter, styleText } from '@/core/styleText'
import { useStationParamDraft } from './useStationParamDraft'
import { useStationInputs } from './useStationInputs'
import { computed, ref } from 'vue'
import type { JsonObject, ObjectRef } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import { stationChangePlan, stationResetImpact } from '@/core/stationStyleSdk'
import {
  paramValuesEqual,
  type AdaptiveStationStyle, type StationAppearanceOverride, type StationNodeData, type StationParamDef, type StationVariantDef,
} from '@/core/stationStyleTypes'
import { t } from '@/core/i18n'
import { useStationSelection } from './useStationSelection'

export function useStationAppearance(store: EditorStore, isVisible: () => boolean = () => true) {
  const { map, primary } = store
  const scope = useStationSelection(store, isVisible)
  const { stationRows, selectedStations, editableStations, stationReadOnly, clusterScope,
    markerCount, clusterCount, bothScopes, completeSelection, sourceRefs, stationOnlySelection } = scope
  type Row = (typeof stationRows.value)[number]
  function scopedAppearance({ node, context }: Row): StationAppearanceOverride {
    return clusterScope.value && !context?.legacyShared ? node.clusterAppearance ?? {} : node
  }
  // The SDK shares context objects for identical marker and cluster inputs.
  // Keep one representative for variant checks and weight badges by group size.
  const contextGroups = computed(() => {
    const groups = new Map<Row['context'], { row: Row; count: number }>()
    for (const row of stationRows.value) {
      const existing = groups.get(row.context)
      if (existing) existing.count++
      else groups.set(row.context, { row, count: 1 })
    }
    return groups
  })
  const primaryIndex = computed(() => selectedStations.value.findIndex(ref => ref.id === primaryStationRef.value?.id))
  const allSelectedAreStations = computed(() =>
    stationOnlySelection.value && completeSelection.value.length > 0 && completeSelection.value.length === sourceRefs.value.length,
  )
  const multiStationSelection = computed(() => completeSelection.value.length > 1 && allSelectedAreStations.value)

  const primaryStationRef = computed<ObjectRef | null>(() => {
    if (primary.value?.collection === 'nodes' && selectedStations.value.some(row => row.id === primary.value?.id)) return primary.value
    return allSelectedAreStations.value ? (selectedStations.value[0] ?? null) : null
  })
  const primaryRow = computed(() => stationRows.value[primaryIndex.value])
  const primaryStationNode = computed<StationNodeData | undefined>(() => {
    const row = primaryRow.value
    if (!row) return
    const { node, markerKeys, clusterKeys } = row
    const scope = scopedAppearance(row)
    const aliases = clusterScope.value ? clusterKeys : markerKeys
    if (!aliases && scope === node) return node
    const raw = scope.styleParams
    const styleParams = aliases && raw ? Object.fromEntries(Object.entries(aliases).filter(([, key]) =>
      Object.hasOwn(raw, key)).map(([key, local]) => [key, raw[local]])) : raw
    return { ...node, styleParams, styleVariants: scope.styleVariants, styleState: scope.styleState }
  })
  const primaryNodeStyleCtx = computed(() => {
    const context = primaryRow.value?.context
    return clusterScope.value && context
      ? { ...context, style: null, activeVariants: context.clusterVariants ?? [] } : context
  })

  const sameStationStyle = computed(() => {
    const field = clusterScope.value ? 'cluster' : 'marker'
    return stationRows.value.every(row => row[field] === stationRows.value[0][field])
  })
  const stationAdaptiveStyle = computed<AdaptiveStationStyle | null>(() => {
    if (!allSelectedAreStations.value) return null
    const context = primaryNodeStyleCtx.value
    const primary = clusterScope.value ? context?.clusterStyle : context?.style
    if (!primary || primary.schema !== 2) return null
    if (sameStationStyle.value) return primary
    const common = clusterScope.value ? stationRows.value[0].clusterParams : stationRows.value[0].markerParams
    const defaults = new Map(primary.params?.map(p => [p.semanticId, p.default]))
    const params = common.map(def => ({ ...def, default: defaults.get(def.semanticId) }))
    return { params } as AdaptiveStationStyle
  })
  const adaptiveVariants = computed<{ id: string; title?: string; priority?: number }[]>(() =>
    ((stationAdaptiveStyle.value?.variants as StationVariantDef[] | undefined) ?? [])
      .map(v => ({ id: String(v.id || ''), priority: v.priority, title: styleText(v, 'title') }))
      .filter(v => v.id),
  )

  const variantPositions = computed(() => new Map(adaptiveVariants.value.map((v, index) => [v.id, index])))
  function variantLabel(id: string) {
    const index = variantPositions.value.get(id) ?? -1
    return adaptiveVariants.value[index]?.title || (store.developer.value ? id
      : index < 0 ? t('变体状态') : t('变体 {0}', index + 1))
  }

  const activeNodeVariantBadges = computed(() => {
    const counts = new Map<string, number>()
    if (!sameStationStyle.value) return []
    for (const [ctx, { count }] of contextGroups.value) {
      const variants = clusterScope.value ? ctx?.clusterVariants : ctx?.activeVariants
      for (const id of variants ?? []) counts.set(id, (counts.get(id) ?? 0) + count)
    }
    return [...counts].map(([id, count]) => ({
      id, label: variantLabel(id) + (stationRows.value.length > 1 ? ' · ' + count + '/' + stationRows.value.length : ''),
    }))
  })

  const adaptiveParams = computed<StationParamDef[]>(() =>
    stationAdaptiveStyle.value?.params?.map(displayParameter) ?? [],
  )

  const stationLabelLocked = computed(() => Boolean(stationRows.value[primaryIndex.value]?.capabilities.labelLocked))

  function nodeVariantMode(node: JsonObject | null | undefined, id: string): 'auto' | 'on' | 'off' {
    const raw = node?.styleVariants
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const v = (raw as JsonObject)[id]
      if (v === true) return 'on'
      if (v === false) return 'off'
    }
    if (typeof node?.styleState === 'string' && node.styleState === id) return 'on'
    return 'auto'
  }

  const mixedVariantIds = computed<Set<string>>(() => {
    const mixed = new Set<string>()
    if (selectedStations.value.length <= 1 || !map.value || !adaptiveVariants.value.length) return mixed
    if (contextGroups.value.size <= 1) return mixed
    const nodes = Array.from(contextGroups.value.values(), ({ row }) => scopedAppearance(row))
    for (const v of adaptiveVariants.value) {
      const first = nodeVariantMode(nodes[0], v.id)
      if (nodes.some(node => nodeVariantMode(node, v.id) !== first)) mixed.add(v.id)
    }
    return mixed
  })

  const stats = computed(() => {
    const first = stationRows.value[0]
    return (clusterScope.value ? first?.clusterStats : first?.markerStats) ?? {}
  })
  const mixedParamKeys = computed(() => {
    const mixed = new Set<string>()
    for (const def of adaptiveParams.value) {
      const item = stats.value[def.key]
      if (!item) continue
      const patch = pendingParamPatch.value
      if (Object.hasOwn(patch, def.key)
        ? item.lockedMixed || (item.lockedValue != null && !paramValuesEqual(item.lockedValue, patch[def.key], def.type))
        : item.mixed) mixed.add(def.key)
    }
    return mixed
  })
  const advanced = ref(false)
  const editableKeys = computed(() => adaptiveParams.value.filter(def => {
    const stat = stats.value[def.key]
    return (!def.advanced || advanced.value) && def.type !== 'unsupported' && stat && !stat.invalid && stat.enabled === editableStations.value.length && stat.visible > 0
  }).map(d => d.key))

  const variantModeOptions = computed(() => [
    { value: 'auto', label: t('自动') },
    { value: 'on', label: t('启用') },
    { value: 'off', label: t('禁用') },
  ])
  function variantOverrideMode(id: string): 'auto' | 'on' | 'off' {
    return nodeVariantMode(primaryStationNode.value, id)
  }
  const stationSelectionKey = computed(() => JSON.stringify([store.generation.value, store.projectSettings.value?.defaultStationStyleId, clusterScope.value, primaryStationRef.value?.id,
    completeSelection.value.map(({ ref, node, locked, context }) => [ref.id, node.stationStyleId, node.clusterStyleId, context?.markerRef, context?.clusterRef, locked])]))
  const { paramInputDrafts, paramErrors, openColorPalettes, localStyleParams, pendingParamPatch,
    startStationDrag, flushStationStyleParams, setStationStyleParam } =
    useStationParamDraft(store, scope, stationSelectionKey, primaryStationNode, editableKeys)
  const overrideCounts = computed(() => {
    const counts = new Map<string, number>()
    for (const [key, stat] of Object.entries(stats.value)) {
      const n = Object.hasOwn(pendingParamPatch.value, key)
        ? editableStations.value.length + stat.lockedOverrides : stat.overrides
      if (n) counts.set(key, n)
    }
    return counts
  })
  const resettable = computed(() => editableKeys.value.filter(key =>
    (overrideCounts.value.get(key) ?? 0) > stats.value[key].lockedOverrides))
  const noImpact = { total: 0, affected: 0, visible: 0, hidden: 0, variants: 0, locked: 0, legacy: 0 }
  const impact = computed(() => map.value ? stationResetImpact(map.value, stationRows.value.map(row => row.ref.id), clusterScope.value, editableKeys.value) : noImpact)

  async function setStationStyleVariant(variantId: string, mode: 'auto' | 'on' | 'off') {
    const targets = editableStations.value
    const cluster = clusterScope.value
    if (!targets.length || !map.value) return
    const original = stationSelectionKey.value
    if (!await flushStationStyleParams() || original !== stationSelectionKey.value) return
    await store.perform(async instance => {
      const plan = stationChangePlan(instance, targets, { kind: 'variant', id: variantId, enabled: mode === 'auto' ? undefined : mode === 'on' }, cluster)
      await plan.commit(instance)
    })
  }

  async function resetStationStyleParam(key?: string) {
    const targets = editableStations.value
    const cluster = clusterScope.value
    const original = stationSelectionKey.value
    if (!targets.length || !map.value || !await flushStationStyleParams()) return
    if (original !== stationSelectionKey.value) return
    const keys = resettable.value.filter(k => key === undefined || k === key)
    if (!keys.length) return
    const success = await store.perform(async instance => {
      const plan = stationChangePlan(instance, targets, { kind: 'clearParams', keys }, cluster)
      await plan.commit(instance)
      return true
    })
    if (!success || original !== stationSelectionKey.value) return
    for (const k of keys) {
      delete paramInputDrafts.value[k]
      delete paramErrors.value[k]
      delete openColorPalettes.value[k]
    }
  }

  const { paramStep, setStationNumberParam, setStationColorParam, colorParamHex, toggleColorPalette } =
    useStationInputs(paramInputDrafts, paramErrors, openColorPalettes, localStyleParams, setStationStyleParam)
  return { stationRows, selectedStations, editableStations, stationReadOnly, clusterScope,
    markerCount, clusterCount, bothScopes, completeSelection, primaryIndex, allSelectedAreStations,
    multiStationSelection, primaryStationNode, primaryNodeStyleCtx, sameStationStyle,
    stationAdaptiveStyle, adaptiveVariants, activeNodeVariantBadges, adaptiveParams,
    advanced, variantLabel, stats, editableKeys, impact, resettable, stationLabelLocked, mixedVariantIds, mixedParamKeys, paramInputDrafts,
    paramErrors, openColorPalettes, variantModeOptions, variantOverrideMode, localStyleParams,
    startStationDrag, stationSelectionKey, pendingParamPatch, overrideCounts, flushStationStyleParams,
    setStationStyleVariant, resetStationStyleParam, setStationStyleParam, paramStep,
    setStationNumberParam, setStationColorParam, colorParamHex, toggleColorPalette }
}
