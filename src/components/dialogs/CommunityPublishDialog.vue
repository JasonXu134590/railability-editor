<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlAlert, VlBadge, VlButton, VlIcon, VlIconButton, VlInput, VlSelect, VlSwitch, VlTextarea } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import {
  fetchCommunityDistricts,
  publishCloudWork,
  unpublishCloudWork,
  updateCloudWorkMeta,
  type CommunityDistrict,
} from '@/core/community'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const open = defineModel<boolean>({ required: true })
const { store } = defineProps<{ store: EditorStore }>()

const title = ref('')
const description = ref('')
const tagsText = ref('')
const regionCode = ref(0)
const districts = ref<CommunityDistrict[]>([])
const regionOpen = ref(false)
const regionSearch = ref('')
const regionProvince = ref<CommunityDistrict | null>(null)
const regionCity = ref<CommunityDistrict | null>(null)
const license = ref<'reserved' | 'attribution' | 'noncommercial' | 'custom'>('attribution')
const terms = ref('')
const allowRemix = ref(true)
const remixConfirmOpen = ref(false)
const commentScope = ref<'open' | 'club' | 'self' | 'closed'>('open')
const commentScopeOptions = [
  { value: 'open', label: '开放评论' },
  { value: 'club', label: '仅允许同社团成员评论' },
  { value: 'self', label: '仅允许自己评论' },
  { value: 'closed', label: '关闭评论' },
]
const licenseOptions = [
  { value: 'attribution', label: '署名二创' },
  { value: 'noncommercial', label: '署名 · 仅限非商业二创' },
  { value: 'custom', label: '自定义授权' },
]
const busy = ref(false)
const error = ref('')
const result = ref<{ id: number; mode: 'published' | 'pending' | 'updated' | 'meta' | 'unpublished' } | null>(null)

const cloudSave = computed(() => store.cloudSave.value)
const work = computed(() => store.cloudPublication.value)
const isRemix = computed(() => Boolean(work.value?.remixFrom))
const isPublished = computed(() => work.value?.state === 'published')
const isPending = computed(() => work.value?.state === 'pending')
const isUpdate = computed(() => isPublished.value && !!cloudSave.value && cloudSave.value.version > (work.value?.publishedVersion ?? 0))
const isSynced = computed(() => (isPublished.value || isPending.value) && !!cloudSave.value && cloudSave.value.version <= (work.value?.publishedVersion ?? 0))

const dialogTitle = computed(() => {
  if (isPending.value) return t('作品待审核')
  if (isUpdate.value) return t('发布作品更新')
  if (isSynced.value) return t('已发布作品')
  return t('发布到社区')
})

function findDistrictLabel(code: number): string {
  if (!code) return ''
  for (const p of districts.value) {
    if (p.code === code) return p.label
    for (const c of p.children || []) {
      if (c.code === code) return p.code === 900000 ? c.label : `${p.label} · ${c.label}`
      for (const a of c.children || []) {
        if (a.code === code) return p.code === 900000 ? `${c.label} · ${a.label}` : `${p.label} · ${c.label} · ${a.label}`
      }
    }
  }
  return `#${code}`
}

function hasDistrictChildren(d?: CommunityDistrict | null): boolean {
  return Boolean(d?.children && d.children.length > 0)
}

const regionLabel = computed(() => findDistrictLabel(regionCode.value))
const regionMatches = computed(() => {
  const q = regionSearch.value.trim().toLowerCase()
  if (!q) return []
  const hits: { code: number; label: string }[] = []
  for (const p of districts.value) {
    if (p.label.toLowerCase().includes(q)) hits.push({ code: p.code, label: p.label })
    for (const c of p.children || []) {
      const clabel = p.code === 900000 ? c.label : `${p.label} · ${c.label}`
      if (clabel.toLowerCase().includes(q)) hits.push({ code: c.code, label: clabel })
      for (const a of c.children || []) {
        const alabel = p.code === 900000 ? `${c.label} · ${a.label}` : `${p.label} · ${c.label} · ${a.label}`
        if (alabel.toLowerCase().includes(q)) hits.push({ code: a.code, label: alabel })
      }
      if (hits.length >= 40) return hits
    }
  }
  return hits
})

function onRegionProvinceClick(prov: CommunityDistrict) {
  if (hasDistrictChildren(prov)) {
    regionProvince.value = prov
    regionCity.value = null
  } else {
    pickRegion(prov.code)
  }
}

function onRegionCityClick(city: CommunityDistrict) {
  if (hasDistrictChildren(city)) {
    regionCity.value = city
  } else {
    pickRegion(city.code)
  }
}

function syncRegionColumns() {
  const code = regionCode.value
  if (code) {
    const prov = districts.value.find(
      p =>
        p.code === code ||
        (p.children || []).some(c => c.code === code || (c.children || []).some(a => a.code === code)),
    )
    if (prov && hasDistrictChildren(prov)) {
      regionProvince.value = prov
      const city = (prov.children || []).find(
        c => c.code === code || (c.children || []).some(a => a.code === code),
      )
      regionCity.value = city && hasDistrictChildren(city) ? city : null
      return
    }
  }
  if ((document.documentElement.lang || '').toLowerCase().startsWith('ja')) {
    const overseas = districts.value.find(p => p.code === 900000)
    const japan = overseas?.children?.find(c => c.code === 901000) || null
    regionProvince.value = overseas || null
    regionCity.value = japan && hasDistrictChildren(japan) ? japan : null
    return
  }
  regionProvince.value = null
  regionCity.value = null
}

watch(regionOpen, isOpen => {
  if (isOpen) syncRegionColumns()
  else regionSearch.value = ''
})

function pickRegion(code: number) {
  regionCode.value = code
  regionOpen.value = false
  regionSearch.value = ''
  regionProvince.value = null
  regionCity.value = null
}

function syncForm() {
  error.value = ''
  result.value = null
  const currentWork = work.value
  const rawTitle = currentWork?.title || store.name.value.replace(/\.railx$/i, '') || t('未命名地图')
  title.value = Array.from(rawTitle).slice(0, 20).join('')
  description.value = currentWork?.description || ''
  tagsText.value = (currentWork?.tags || []).join(', ')
  regionCode.value = currentWork?.regionCode || 0
  regionOpen.value = false
  regionSearch.value = ''
  regionProvince.value = null
  regionCity.value = null
  allowRemix.value = currentWork?.remixFrom ? true : (currentWork?.allowRemix ?? true)
  remixConfirmOpen.value = false
  license.value = currentWork?.license && currentWork.license !== 'reserved' ? currentWork.license : 'attribution'
  terms.value = currentWork?.terms || ''
  commentScope.value = currentWork?.commentScope ?? (currentWork?.commentsClosed ? 'closed' : 'open')
}

watch(open, async value => {
  if (!value) return
  const lang = document.documentElement.lang || 'zh-CN'
  fetchCommunityDistricts(lang)
    .then(list => { districts.value = list })
    .catch(() => {})
  await store.refreshCloudPublication()
  syncForm()
})

function parseTags(): string[] {
  const existing = new Set(work.value?.tags || [])
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of tagsText.value.split(/[,，\n]/)) {
    const clean = part.trim()
    if (!clean || clean.length > 16 || seen.has(clean)) continue
    seen.add(clean)
    out.push(clean)
    if (out.length >= 5) break
  }
  if (out.length > 3 && out.some(tag => !existing.has(tag))) {
    return out.slice(0, 3)
  }
  return out
}

function submit() {
  if (busy.value || !cloudSave.value) return
  const cleanTitle = title.value.trim()
  if (!cleanTitle) {
    error.value = t('请填写作品标题')
    return
  }
  if (!isSynced.value && isRemix.value) {
    remixConfirmOpen.value = true
    return
  }
  void performSubmit()
}

async function performSubmit() {
  if (busy.value || !cloudSave.value) return
  remixConfirmOpen.value = false
  const cleanTitle = title.value.trim()
  if (!cleanTitle) {
    error.value = t('请填写作品标题')
    return
  }
  busy.value = true
  error.value = ''
  try {
    const tags = parseTags()
    const existingColors = work.value?.tagColors || {}
    const tagColors: Record<string, string> = {}
    for (const tag of tags) {
      if (existingColors[tag]) tagColors[tag] = existingColors[tag]
    }
    const effectiveRemix = isRemix.value ? true : allowRemix.value
    const common = {
      title: cleanTitle,
      description: description.value.trim(),
      tags,
      tagColors,
      regionCode: regionCode.value,
      license: effectiveRemix ? license.value : 'reserved',
      terms: effectiveRemix && license.value === 'custom' ? terms.value.trim() : '',
      commentScope: commentScope.value,
      commentsClosed: commentScope.value === 'closed',
      allowRemix: effectiveRemix,
    }
    if (isSynced.value) {
      await updateCloudWorkMeta(cloudSave.value.id, common)
      await store.refreshCloudPublication()
      result.value = { id: cloudSave.value.id, mode: 'meta' }
    } else {
      const res = await publishCloudWork(cloudSave.value.id, {
        version: cloudSave.value.version,
        ...common,
      })
      await store.refreshCloudPublication()
      result.value = {
        id: res.id,
        mode: res.state === 'pending' ? 'pending' : res.updated ? 'updated' : 'published',
      }
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('发布失败，请稍后重试')
  } finally {
    busy.value = false
  }
}

async function unpublish() {
  if (busy.value || !cloudSave.value) return
  busy.value = true
  error.value = ''
  try {
    await unpublishCloudWork(cloudSave.value.id)
    await store.refreshCloudPublication()
    result.value = { id: cloudSave.value.id, mode: 'unpublished' }
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('操作失败，请稍后重试')
  } finally {
    busy.value = false
  }
}

function openWork(id: number) {
  window.open('/works/' + id, '_blank', 'noopener')
}
</script>

<template>
  <EditorDialog
    :open="open"
    :title="dialogTitle"
    :description="cloudSave ? `${t('作品')} #${cloudSave.id} · v${cloudSave.version}` : undefined"
    width="520px"
    @close="open = false"
  >
    <div v-if="result" class="field-stack">
      <VlAlert tone="success">
        {{
          result.mode === 'unpublished'
            ? t('已转为未发布草稿，不再对外展示。作品与草稿完整保留，可随时再次发布。')
            : result.mode === 'pending'
              ? t('作品已提交审核，审核通过后将自动公开发布。')
              : result.mode === 'meta'
                ? t('作品信息已保存。')
                : result.mode === 'updated'
                  ? t('已同步更新公开作品，保留了原有链接、点赞与评论。')
                  : t('作品已公开发布到社区！')
        }}
      </VlAlert>
      <div class="publish-meta">
        <VlBadge tone="primary" variant="soft" size="sm">#{{ result.id }}</VlBadge>
        <span>{{ title }}</span>
      </div>
    </div>

    <form v-else class="field-stack" @submit.prevent="submit">
      <VlAlert v-if="isUpdate && work" tone="info">
        {{ t('将同步更新当前作品') }} #{{ work.id }}（v{{ work.publishedVersion }} → v{{ cloudSave?.version }}）{{ t('的公开地图与缩略图，保留原有链接、点赞与评论。') }}
      </VlAlert>
      <VlAlert v-else-if="isSynced && work" tone="success">
        {{ t('当前草稿已是最新公开版本') }}（#{{ work.id }}）。{{ t('你可以在此修改作品信息、转为未发布草稿或查看公开作品。') }}
      </VlAlert>
      <VlAlert v-else tone="info">
        {{ t('发布后将自动生成 16:10 缩略图并公开展示。后续在编辑器中的保存仅更新草稿，需再次点击「发布更新」才会同步到公开版本。') }}
      </VlAlert>

      <VlInput v-model="title" :label="t('作品标题')" :hint="t('最多 20 字')" :maxlength="20" :disabled="busy" />
      <VlTextarea v-model="description" :label="t('作品简介')" :placeholder="t('支持简单 Markdown 语法')" :maxlength="1500" :rows="4" :disabled="busy" />
      <VlInput v-model="tagsText" :label="t('作品标签')" :placeholder="t('多个标签用逗号分隔，最多 3 个')" :disabled="busy" />
      <div class="region-field">
        <span class="region-field-label">{{ t('所属地区') }}</span>
        <div class="region-trigger-row">
          <button
            type="button"
            class="region-trigger"
            :class="{ 'is-open': regionOpen, 'is-placeholder': !regionLabel, 'is-disabled': busy }"
            :disabled="busy"
            :aria-expanded="regionOpen"
            @click="regionOpen = !regionOpen"
          >
            <span class="region-trigger-text">{{ regionLabel || t('选择所属地区（可选）') }}</span>
            <VlIcon name="chevron-down" :size="13" class="region-caret" :class="{ flipped: regionOpen }" />
          </button>
          <VlIconButton v-if="regionCode && !busy" type="button" size="sm" icon="close" class="region-clear" :title="t('清除地区')" :aria-label="t('清除地区')" @click="pickRegion(0)" />
        </div>
        <Transition name="winui-flyout">
          <div v-if="regionOpen" class="region-dropdown" @click.stop>
            <div class="region-search-row">
              <VlInput v-model="regionSearch" size="sm" :placeholder="t('搜索地区、省市或国家…')" clearable />
            </div>
            <div v-if="regionSearch.trim()" class="region-list">
              <button v-for="hit in regionMatches" :key="hit.code" type="button" class="region-opt" :class="{ selected: hit.code === regionCode }" @click="pickRegion(hit.code)">
                <span class="region-opt-bar" aria-hidden="true" />
                <span class="region-opt-label">{{ hit.label }}</span>
              </button>
              <span v-if="!regionMatches.length" class="region-empty">{{ t('未找到匹配地区') }}</span>
            </div>
            <div v-else class="region-columns">
              <div class="region-col">
                <button
                  v-for="prov in districts"
                  :key="prov.code"
                  type="button"
                  class="region-opt"
                  :class="{ selected: prov.code === regionCode, expanded: regionProvince?.code === prov.code }"
                  @click="onRegionProvinceClick(prov)"
                >
                  <span class="region-opt-bar" aria-hidden="true" />
                  <span class="region-opt-label">{{ prov.label }}</span>
                  <VlIcon v-if="hasDistrictChildren(prov)" name="chevron-right" :size="13" class="region-arrow" />
                </button>
              </div>
              <div v-if="regionProvince && hasDistrictChildren(regionProvince)" class="region-col">
                <button type="button" class="region-opt region-whole" :class="{ selected: regionProvince.code === regionCode }" @click="pickRegion(regionProvince.code)">
                  <span class="region-opt-bar" aria-hidden="true" />
                  <span class="region-opt-label">{{ regionProvince.label }}</span>
                </button>
                <button
                  v-for="city in regionProvince.children || []"
                  :key="city.code"
                  type="button"
                  class="region-opt"
                  :class="{ selected: city.code === regionCode, expanded: regionCity?.code === city.code }"
                  @click="onRegionCityClick(city)"
                >
                  <span class="region-opt-bar" aria-hidden="true" />
                  <span class="region-opt-label">{{ city.label }}</span>
                  <VlIcon v-if="hasDistrictChildren(city)" name="chevron-right" :size="13" class="region-arrow" />
                </button>
              </div>
              <div v-if="regionProvince && regionCity && hasDistrictChildren(regionCity)" class="region-col">
                <button type="button" class="region-opt region-whole" :class="{ selected: regionCity.code === regionCode }" @click="pickRegion(regionCity.code)">
                  <span class="region-opt-bar" aria-hidden="true" />
                  <span class="region-opt-label">{{ regionCity.label }}</span>
                </button>
                <button
                  v-for="area in regionCity.children || []"
                  :key="area.code"
                  type="button"
                  class="region-opt"
                  :class="{ selected: area.code === regionCode }"
                  @click="pickRegion(area.code)"
                >
                  <span class="region-opt-bar" aria-hidden="true" />
                  <span class="region-opt-label">{{ area.label }}</span>
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </div>
      <VlSwitch :model-value="isRemix ? true : allowRemix" :label="t('允许二创')" :disabled="busy || isRemix" @update:model-value="v => { if (!isRemix) allowRemix = v }" />
      <span v-if="isRemix" class="inline-hint">{{ t('二创作品默认强制开启「允许二创」，不可关闭。') }}</span>
      <VlSelect v-if="isRemix || allowRemix" v-model="license" :label="t('作品授权')" :options="licenseOptions" :disabled="busy" />
      <template v-if="(isRemix || allowRemix) && license === 'custom'">
        <VlTextarea v-model="terms" :label="t('授权条款')" :maxlength="500" :rows="3" :disabled="busy" />
      </template>
      <VlSelect
        :model-value="commentScope"
        :label="t('允许评论范围')"
        :options="commentScopeOptions"
        :disabled="busy"
        @update:model-value="v => (commentScope = String(v) as 'open' | 'club' | 'self' | 'closed')"
      />

      <VlAlert v-if="error" tone="danger" role="alert">{{ error }}</VlAlert>
      <button type="submit" hidden></button>
    </form>

    <template #footer>
      <template v-if="result">
        <VlButton @click="open = false">{{ t('继续编辑') }}</VlButton>
        <VlButton v-if="result.mode !== 'unpublished' && result.mode !== 'pending'" variant="primary" @click="openWork(result.id)">{{ t('查看作品') }}</VlButton>
      </template>
      <template v-else>
        <VlButton v-if="(isPublished || isPending) && work" variant="ghost" :disabled="busy" @click="unpublish">{{ isPending ? t('撤回审核') : t('转为未发布') }}</VlButton>
        <VlButton v-if="isPublished && work" variant="outline" :disabled="busy" @click="openWork(work.id)">{{ t('查看作品') }}</VlButton>
        <VlButton :disabled="busy" @click="open = false">{{ t('取消') }}</VlButton>
        <VlButton variant="primary" :loading="busy" :disabled="busy || !title.trim() || !cloudSave || ((isRemix || allowRemix) && license === 'custom' && !terms.trim())" @click="submit">
          {{ isSynced ? t('保存信息') : isUpdate ? t('确认发布更新') : t('确认公开发布') }}
        </VlButton>
      </template>
    </template>
  </EditorDialog>

  <EditorDialog
    :open="remixConfirmOpen"
    :title="t('二创作品发布确认')"
    width="460px"
    @close="remixConfirmOpen = false"
  >
    <VlAlert tone="warning">
      {{ t('发布二创作品前请确认：您已对原作品作出实质性的原创修改或补充，而非直接搬运或仅作微小改动。未作出实际更改的二创作品可能会被隐藏或下架。') }}
    </VlAlert>
    <template #footer>
      <VlButton :disabled="busy" @click="remixConfirmOpen = false">{{ t('返回检查') }}</VlButton>
      <VlButton variant="primary" :loading="busy" @click="performSubmit">{{ t('我已作出实际更改，确认发布') }}</VlButton>
    </template>
  </EditorDialog>
</template>

<style scoped>
.publish-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.region-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.region-field-label {
  font-size: var(--ui-font-sm);
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--text-secondary);
}

.region-trigger-row {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  width: 100%;
}

.region-trigger {
  position: relative;
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  max-width: 100%;
  height: var(--ui-row-height);
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  background-color: var(--bg-elevated);
  border: 1px solid var(--divider-hairline);
  border-bottom: 2px solid var(--divider-strong);
  outline: 2px solid transparent;
  outline-offset: -2px;
  text-align: left;
  color: var(--text-primary);
  cursor: pointer;
  transition:
    background-color 0.14s var(--ease-decel),
    border-color 0.14s var(--ease-decel),
    outline-color 0.14s var(--ease-decel);
}

.region-trigger:not(:disabled):hover {
  background-color: var(--bg-hover);
  border-color: var(--divider-strong);
}

.region-trigger.is-open,
.region-trigger:focus-visible {
  background-color: var(--bg-base);
  border-color: var(--accent-primary);
  border-bottom-color: var(--accent-primary);
  outline-color: transparent;
}

.region-trigger.is-disabled {
  opacity: 0.52;
  cursor: not-allowed;
}

.region-trigger.is-placeholder .region-trigger-text {
  color: var(--text-muted);
  font-weight: 500;
}

.region-trigger-text {
  flex: 1;
  min-width: 0;
  font-size: var(--ui-font-md);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.region-caret {
  color: var(--text-muted);
  flex-shrink: 0;
  transition: transform 0.22s var(--ease-nonlinear), color 0.18s ease;
}

.region-caret.flipped {
  transform: rotate(180deg);
  color: var(--accent-primary-text);
}

.region-clear {
  flex-shrink: 0;
}

.region-dropdown {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--bg-elevated);
  border: 1px solid var(--divider-strong);
}

.region-search-row {
  padding: 7px 8px;
  border-bottom: 1px solid var(--divider-hairline);
  background-color: var(--bg-surface);
}

.region-list {
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding: 5px;
}

.region-columns {
  display: flex;
  align-items: stretch;
  overflow-x: auto;
}

.region-col {
  display: flex;
  flex-direction: column;
  padding: 5px;
  min-width: 140px;
  flex: 1 0 140px;
  max-height: 220px;
  overflow-y: auto;
}

.region-col + .region-col {
  border-left: 1px solid var(--divider-hairline);
}

.region-opt {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: var(--ui-row-height);
  padding: 5px 12px 5px 10px;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: var(--ui-font-md);
  text-align: left;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.12s var(--ease-decel), color 0.12s var(--ease-decel);
}

.region-opt + .region-opt {
  margin-top: 2px;
}

.region-opt-bar {
  width: 3px;
  height: 16px;
  background-color: transparent;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.14s var(--ease-decel), background-color 0.12s var(--ease-decel);
}

.region-opt-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.region-opt:hover,
.region-opt:focus-visible {
  background-color: var(--bg-hover);
  outline: none;
}

.region-opt.expanded {
  background-color: var(--bg-hover);
  color: var(--accent-primary-text);
  font-weight: 600;
}

.region-opt.expanded .region-opt-bar {
  background-color: var(--accent-primary);
  opacity: 0.65;
}

.region-opt.selected {
  background-color: var(--bg-chip);
  color: var(--text-primary);
  font-weight: 600;
}

.region-opt.selected:hover {
  background-color: var(--accent-primary-soft);
  color: var(--accent-primary-text);
}

.region-opt.selected .region-opt-bar {
  background-color: var(--accent-primary);
  opacity: 1;
}

.region-whole {
  color: var(--accent-primary-text);
  font-weight: 600;
}

.region-arrow {
  color: var(--text-muted);
  flex-shrink: 0;
}

.region-empty {
  padding: 18px 12px;
  text-align: center;
  color: var(--text-muted);
  font-size: var(--ui-font-sm);
}
</style>
