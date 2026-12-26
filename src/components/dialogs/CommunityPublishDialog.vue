<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VlAlert, VlBadge, VlButton, VlInput, VlSelect, VlSwitch, VlTextarea } from '@mizauka/valance-ui-vue'
import EditorDialog from '@/components/EditorDialog.vue'
import { publishCloudWork, unpublishCloudWork, updateCloudWorkMeta } from '@/core/community'
import type { EditorStore } from '@/core/editorStore'
import { t } from '@/core/i18n'

const open = defineModel<boolean>({ required: true })
const { store } = defineProps<{ store: EditorStore }>()

const title = ref('')
const description = ref('')
const tagsText = ref('')
const license = ref<'reserved' | 'attribution' | 'noncommercial' | 'custom'>('reserved')
const terms = ref('')
const allowDownload = ref(false)
const allowRemix = ref(false)
const commentScope = ref<'open' | 'club' | 'self' | 'closed'>('open')
const commentScopeOptions = [
  { value: 'open', label: '开放评论' },
  { value: 'club', label: '仅允许同社团成员评论' },
  { value: 'self', label: '仅允许自己评论' },
  { value: 'closed', label: '关闭评论' },
]
const licenseOptions = [
  { value: 'reserved', label: '保留所有权利' },
  { value: 'attribution', label: '署名二创' },
  { value: 'noncommercial', label: '署名 · 仅限非商业二创' },
  { value: 'custom', label: '自定义授权' },
]
const busy = ref(false)
const error = ref('')
const result = ref<{ id: number; mode: 'published' | 'pending' | 'updated' | 'meta' | 'unpublished' } | null>(null)

const cloudSave = computed(() => store.cloudSave.value)
const work = computed(() => store.cloudPublication.value)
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

function syncForm() {
  error.value = ''
  result.value = null
  const currentWork = work.value
  const rawTitle = currentWork?.title || store.name.value.replace(/\.railx$/i, '') || t('未命名地图')
  title.value = Array.from(rawTitle).slice(0, 20).join('')
  description.value = currentWork?.description || ''
  tagsText.value = (currentWork?.tags || []).join(', ')
  allowDownload.value = currentWork?.allowDownload ?? false
  allowRemix.value = currentWork?.allowRemix ?? false
  license.value = currentWork?.license ?? (allowRemix.value ? 'attribution' : 'reserved')
  terms.value = currentWork?.terms || ''
  commentScope.value = currentWork?.commentScope ?? (currentWork?.commentsClosed ? 'closed' : 'open')
}

watch(open, async value => {
  if (!value) return
  await store.refreshCloudPublication()
  syncForm()
})

function parseTags(): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of tagsText.value.split(/[,，\n]/)) {
    const clean = part.trim()
    if (!clean || clean.length > 16 || seen.has(clean)) continue
    seen.add(clean)
    out.push(clean)
    if (out.length >= 5) break
  }
  return out
}

async function submit() {
  if (busy.value || !cloudSave.value) return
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
    const effectiveRemix = license.value === 'custom' ? allowRemix.value : license.value !== 'reserved'
    const common = {
      title: cleanTitle,
      description: description.value.trim(),
      tags,
      tagColors,
      license: license.value,
      terms: license.value === 'custom' ? terms.value.trim() : '',
      commentScope: commentScope.value,
      commentsClosed: commentScope.value === 'closed',
      allowDownload: allowDownload.value,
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
      <VlInput v-model="tagsText" :label="t('作品标签')" :placeholder="t('多个标签用逗号分隔，最多 5 个')" :disabled="busy" />
      <VlSelect v-model="license" :label="t('作品授权')" :options="licenseOptions" :disabled="busy" />
      <template v-if="license === 'custom'">
        <VlTextarea v-model="terms" :label="t('授权条款')" :maxlength="500" :rows="3" :disabled="busy" />
        <VlSwitch v-model="allowRemix" :label="t('允许站内二创')" :disabled="busy" />
      </template>
      <VlSwitch v-model="allowDownload" :label="t('显示下载按钮')" :disabled="busy" />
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
        <VlButton variant="primary" :loading="busy" :disabled="busy || !title.trim() || !cloudSave || (license === 'custom' && !terms.trim())" @click="submit">
          {{ isSynced ? t('保存信息') : isUpdate ? t('确认发布更新') : t('确认公开发布') }}
        </VlButton>
      </template>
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
</style>
