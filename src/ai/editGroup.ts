import type { RailMap, Collection } from '@railability/editor-sdk'
import type { EditorStore } from '@/core/editorStore'
import type { Target, TaskReport } from './types'

const scopes = new WeakMap<EditorStore, EditGroup>()
export function writable(store: EditorStore, ref: Target) {
  const group = scopes.get(store)
  if (store.isLocked(ref)) return false
  if (!group) return true
  return (
    !group.protected.has(key(ref)) &&
    (ref.id >= group.firstNewId || (!group.preserveExisting && (!group.allowed || group.allowed.has(key(ref)))))
  )
}

const writes = new Set([
  'edit',
  'editWithTool',
  'patch',
  'createMany',
  'addPath',
  'addLayer',
  'remove',
  'splitPath',
  'mergePaths',
  'reversePath',
  'undo',
])
export const key = (r: Target) => r.collection + ':' + r.id

// Watch just the operands of SDK mutations, including indirect geometry changes.
// Compare with their original values so speculative layout edits that roll back disappear.
export class EditGroup {
  readonly owner = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  readonly map: RailMap
  readonly generation: number
  readonly firstNewId: number
  readonly initial: number
  expected: number
  unsafe = false
  steps = 0
  private before = new Map<string, { ref: Target; value?: string; name?: string }>()
  readonly scoped: EditorStore
  allowed?: Set<string>
  preserveExisting = false
  readonly protected = new Set<string>()

  constructor(
    readonly store: EditorStore,
    readonly signal: AbortSignal,
  ) {
    this.map = store.map.value!
    this.generation = store.generation.value
    this.firstNewId = this.map.getInfo().nextId
    this.initial = this.expected = this.map.getInfo().revision
    this.scoped = {
      ...store,
      perform: (run) =>
        store.performGroup(this.owner, this.expected, async (map) => {
          this.guard()
          const start = this.steps
          const scopedMap = new Proxy(map, {
            get: (target, prop) => {
              const fn = Reflect.get(target, prop)
              if (typeof fn !== 'function') return fn
              if (!writes.has(String(prop))) return fn.bind(target)
              return async (...args: unknown[]) => {
                if (prop === 'undo') return this.rollbackOne(start)
                this.guard()
                if (this.allowed && ['createMany', 'addPath', 'addLayer'].includes(String(prop)))
                  throw new Error('Creation outside requested scope')
                this.observe(String(prop), args)
                const next = map.getInfo().nextId
                const value = await fn.apply(map, args)
                const info = map.getInfo()
                if (info.revision !== this.expected) {
                  this.steps++
                  this.expected = info.revision
                  if (!store.ownsSteps(this.owner, this.steps)) this.unsafe = true
                  for (let id = next; id < info.nextId && id < next + 10000; id++) {
                    for (const collection of ['nodes', 'paths', 'annotations', 'interchanges', 'mapLayers'] as const) {
                      const ref = { collection, id }
                      if (map.get(ref)) {
                        this.before.set(key(ref), { ref })
                        break
                      }
                    }
                  }
                }
                return value
              }
            },
          })
          try {
            const result = await run(scopedMap)
            this.guard()
            return result
          } catch (error) {
            while (this.steps > start) await this.rollbackOne(start)
            throw error
          }
        }),
    }
    scopes.set(this.scoped, this)
  }

  stale() {
    return (
      this.map !== this.store.map.value ||
      this.generation !== this.store.generation.value ||
      this.map.getInfo().revision !== this.expected
    )
  }
  guard() {
    if (this.stale()) {
      this.unsafe = true
      throw new Error('Map changed during edit')
    }
    this.signal.throwIfAborted()
  }
  async restoreCheckpoint(steps: number) {
    const delta = this.steps - steps
    if (delta <= 0 || this.unsafe || this.stale() || !this.store.ownsSteps(this.owner, delta)) return false
    const undone = await this.store.rollbackSteps(delta, this.owner, this.expected)
    this.steps -= undone ?? 0
    if (undone !== delta) {
      this.unsafe = true
      return false
    }
    this.expected = this.map.getInfo().revision
    return true
  }

  private async rollbackOne(start: number) {
    if (this.steps <= start || this.stale()) throw new Error('Unsafe rollback')
    const info = await this.store.undoWithinGroup(this.map, this.owner)
    this.expected = info.revision
    this.steps--
    return info
  }

  private observe(method: string, args: unknown[]) {
    const watch = (collection: Collection, id: number, direct = true) => {
      const ref = { collection, id }
      const entity = this.map.get(ref)
      if (!entity) return
      if (direct && id < this.firstNewId && (this.preserveExisting || (this.allowed && !this.allowed.has(key(ref)))))
        throw new Error('Edit outside requested scope: ' + key(ref))
      if (direct && (this.protected.has(key(ref)) || this.store.isLocked(ref))) throw new Error('Protected ' + key(ref))
      if (!this.before.has(key(ref)))
        this.before.set(key(ref), { ref, value: JSON.stringify(entity), name: entity.name })
    }
    const path = (id: number, children = false) => {
      watch('paths', id)
      if (children) for (const node of this.map.get({ collection: 'paths', id })?.nodeIds ?? []) watch('nodes', node)
    }
    if (method === 'mergePaths') path(Number(args[1]))
    if (['splitPath', 'mergePaths', 'reversePath'].includes(method)) path(Number(args[0]))
    if (method === 'patch') {
      const ref = args[0] as Target
      watch(ref.collection, ref.id)
    }
    if (method === 'remove') {
      const targets = Array.isArray(args[0]) ? (args[0] as Target[]) : [args[0] as Target]
      for (const ref of targets) {
        if (ref && typeof ref === 'object') watch(ref.collection, ref.id)
      }
    }
    if (method !== 'edit' && method !== 'editWithTool') return
    const commands = method === 'edit' ? (args[0] as unknown[]) : [args[0]]
    for (const c of commands) {
      const cmd = c as {
        op: string
        id: number
        path: number
        source: number
        target: Target | number
        targets: Target[]
        collection: Collection
        value: { id: number }
      }
      if (this.allowed && cmd.op === 'put' && !this.map.get({ collection: cmd.collection, id: cmd.value.id }))
        throw new Error('Creation outside requested scope')
      if (cmd.op === 'put') watch(cmd.collection, cmd.value.id)
      if (typeof cmd.target === 'object') watch(cmd.target.collection, cmd.target.id)
      if (cmd.op === 'mergeNodes')
        for (const id of [cmd.source, Number(cmd.target)]) {
          watch('nodes', id)
          for (const pid of this.map.connectedPaths(id)) path(pid)
        }
      if (cmd.path != null) path(cmd.path)
      if (cmd.id != null) path(cmd.id, ['distribute', 'movePath'].includes(cmd.op))
      for (const ref of cmd.targets ?? []) {
        if (ref.collection === 'paths') path(ref.id, true)
        else watch(ref.collection, ref.id)
        if (ref.collection === 'nodes' && cmd.op === 'deleteSelection') {
          for (const pid of this.map.connectedPaths(ref.id)) path(pid)
        }
      }
    }
  }

  changes() {
    const changes: TaskReport['changes'] = []
    for (const { ref, value, name } of this.before.values()) {
      const now = this.map.get(ref)
      if (JSON.stringify(now ?? undefined) === value) continue
      changes.push({ ...ref, name: now?.name || name, kind: !now ? 'deleted' : value ? 'modified' : 'added' })
    }
    return changes
  }
}
