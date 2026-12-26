import { legendAudit } from './tools/composition'
import { parseTask } from './taskSpec'
import type { AiToolCallRecord, AiToolDefinition, Target, TaskIssue, TaskReport } from './types'
import { EditGroup, key } from './editGroup'
import { corridor, inspectLayout, resolveLabels } from './tools/stationLayout'

type Goal = { name: string; stations?: string[]; closed?: boolean; color?: string }
const lineRef = (id: number): Target & { collection: 'paths' } => ({ collection: 'paths', id })
const nodeRef = (id: number): Target => ({ collection: 'nodes', id })
export class Task {
  readonly spec: ReturnType<typeof parseTask>
  goals: Goal[] = []
  plan: string[] = []
  repairs = 0
  expectedLines?: number
  expectedStops?: number
  ring: boolean
  spacing?: number
  readonly selected: Target[]
  readonly drawing: boolean
  private planned = false
  private completed = 0

  progress(records: AiToolCallRecord[], checking = false) {
    if (this.planned) return { steps: this.plan, completed: this.completed }
    const editing = records.some((r) => r.mutates)
    return { steps: this.plan, completed: checking && this.group.steps ? 2 : editing ? 1 : 0 }
  }
  constructor(
    readonly group: EditGroup,
    readonly prompt: string,
  ) {
    this.selected = [...group.store.selection.value]
    const spec = (this.spec = parseTask(prompt, this.selected))
    this.drawing = spec.drawing
    this.expectedLines = spec.lines
    this.expectedStops = spec.total
    this.ring = spec.ring
    group.preserveExisting = spec.preserve
    const expand = (items: Target[]) => {
      const keys = new Set(items.map(key))
      for (const ref of items) {
        if (ref.collection !== 'paths' || ref.id >= group.firstNewId || ref.id <= 0) continue
        for (const id of group.map.get(lineRef(ref.id))?.nodeIds ?? []) keys.add(key(nodeRef(id)))
      }
      return keys
    }
    if (spec.selectionOnly) group.allowed = expand(this.selected)
    if (spec.exclusive) {
      const ids = expand(spec.targets)
      group.allowed = group.allowed ? new Set([...ids].filter((id) => group.allowed!.has(id))) : ids
    }
    for (const id of expand(spec.sources)) group.protected.add(id)
    const spacing = prompt.match(/(?:间距|spacing)\s*(?:为|=|of)?\s*(\d+(?:\.\d+)?)/i)
    if (spacing && /平行|共线|parallel/i.test(prompt)) this.spacing = Number(spacing[1])
    if (this.expectedLines || this.ring || /换乘|共线|重排|parallel|transfer/i.test(prompt))
      this.plan = ['定位对象', '执行编辑', '检查结果']
  }

  tools(): AiToolDefinition[] {
    return [
      {
        name: 'plan_task',
        mutates: false,
        description:
          'Before complex writes, register ordered steps, final line requirements and protected existing objects. Use exact user requirements only. Read-only.',
        parameters: {
          type: 'object',
          required: ['steps'],
          properties: {
            steps: { type: 'array', items: { type: 'string' }, maxItems: 12 },
            lines: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string' },
                  closed: { type: 'boolean' },
                  color: { type: 'string' },
                  stations: { type: 'array', items: { type: 'string' } },
                },
              },
            },
            protected: {
              type: 'array',
              items: {
                type: 'object',
                required: ['collection', 'id'],
                properties: {
                  collection: { type: 'string', enum: ['paths', 'nodes', 'interchanges', 'annotations'] },
                  id: { type: 'integer' },
                },
              },
            },
          },
        },
        execute: async (args) => {
          if (this.planned || this.group.steps)
            return {
              ok: true,
              summary: 'Original constraints retained. Use get_task_diff to update remainingSteps.',
              data: {
                accepted: false,
                plan: this.plan,
                lines: this.goals,
                protected: [...this.group.protected].slice(0, 80),
              },
            }
          if (!Array.isArray(args.steps) || !args.steps.length || args.steps.some((s) => typeof s !== 'string'))
            throw new Error('Expected steps')
          const goals = args.lines ?? []
          if (
            !Array.isArray(goals) ||
            goals.some((g) => !g || typeof g.name !== 'string' || (g.stations && !Array.isArray(g.stations)))
          )
            throw new Error('Invalid goals')
          if (
            goals.length > 24 ||
            goals.some(
              (g) =>
                g.stations?.some((s: unknown) => typeof s !== 'string') ||
                (g.color !== undefined && typeof g.color !== 'string') ||
                (g.closed !== undefined && typeof g.closed !== 'boolean'),
            )
          )
            throw new Error('Invalid line requirements')
          this.planned = true
          this.goals = goals
          this.plan = args.steps.slice(0, 12).map((s) => s.slice(0, 150))
          for (const ref of Array.isArray(args.protected) ? args.protected : []) {
            if (!ref) continue
            this.group.protected.add(key(ref))
            if (ref.collection === 'paths')
              for (const id of this.group.map.get(lineRef(ref.id))?.nodeIds ?? [])
                this.group.protected.add(key(nodeRef(id)))
          }
          return { ok: true, summary: this.plan.join(' → '), data: { steps: this.plan, lines: this.goals } }
        },
      },
      {
        name: 'get_task_diff',
        mutates: false,
        description:
          'Read net edits and the current plan. After completing sequential steps, optionally set completedSteps to their cumulative count and replace only remaining steps. Goals and protected objects remain fixed.',
        parameters: {
          type: 'object',
          properties: {
            offset: { type: 'integer' },
            completedSteps: { type: 'integer', minimum: 0 },
            remainingSteps: { type: 'array', items: { type: 'string' }, maxItems: 12 },
          },
        },
        execute: async (args) => {
          if (args.completedSteps !== undefined || args.remainingSteps !== undefined) {
            const completed = Number(args.completedSteps ?? this.completed)
            if (
              !this.planned ||
              !Number.isInteger(completed) ||
              completed < this.completed ||
              completed > this.plan.length
            )
              throw new Error('Invalid plan progress')
            const rest = args.remainingSteps ?? this.plan.slice(completed)
            if (!Array.isArray(rest) || rest.some((s) => typeof s !== 'string') || rest.length + completed > 12)
              throw new Error('Invalid plan revision')
            this.plan = [...this.plan.slice(0, completed), ...rest.map((s) => s.slice(0, 150))]
            this.completed = completed
          }
          const changes = this.group.changes(),
            offset = Math.max(0, Number(args.offset) || 0)
          return {
            ok: true,
            summary: changes.length + ' changes',
            data: {
              plan: this.plan,
              completedSteps: this.completed,
              goals: this.goals,
              protected: [...this.group.protected].slice(0, 80),
              total: changes.length,
              changes: changes.slice(offset, offset + 80),
            },
          }
        },
      },
    ]
  }

  context() {
    const { map, store } = this.group
    const refs = new Map<string, Target>()

    for (const m of this.prompt.matchAll(/@(paths|nodes|interchanges|annotations):(\d+)/g)) {
      const r = { collection: m[1], id: Number(m[2]) } as Target
      if (Number.isSafeInteger(r.id) && r.id > 0 && r.id < map.getInfo().nextId && map.get(r)) refs.set(key(r), r)
    }
    for (const m of [...this.prompt.matchAll(/@([^\s，。,:：@]+)/g)].slice(0, 6)) {
      if (/^(paths|nodes|interchanges|annotations)$/.test(m[1])) continue
      for (const r of map.inspect({ op: 'searchObjects', text: m[1], includeNotes: false }).items.slice(0, 6))
        refs.set(key(r), { collection: r.collection, id: r.id })
    }
    // Resolve named routes beyond the first page, without scanning the full project.
    for (const name of new Set(
      this.prompt
        .match(/(?:[0-9一二三四五六七八九十]+[号號]線|[0-9一二三四五六七八九十]+号线|线路\d+|line\s+\d+)/gi)
        ?.slice(0, 6),
    )) {
      for (const r of map.inspect({ op: 'searchObjects', text: name, includeNotes: false }).items.slice(0, 8))
        if (r.collection === 'paths') refs.set(key(r), { collection: 'paths', id: r.id })
    }
    let remaining = 96
    for (const r of this.selected.slice(0, 12)) refs.set(key(r), r)
    const local = [...refs.values()].slice(0, 18).map((r) => {
      const entity = map.get(r)
      const ids = r.collection === 'nodes' ? map.connectedPaths(r.id) : r.collection === 'paths' ? [r.id] : []
      const routes = ids.slice(0, 6).map((id) => {
        const p = map.get({ collection: 'paths', id })!
        const i = Math.max(0, p.nodeIds.indexOf(r.id) - 2)
        const budget = r.collection === 'paths' ? Math.min(32, remaining) : Math.min(6, remaining)
        const from = r.collection === 'paths' ? 0 : i
        const nearby = p.nodeIds.slice(from, from + budget).map((id) => {
          const n = map.get({ collection: 'nodes', id })
          return [id, n?.name, n?.position, n?.stationStyleId]
        })
        remaining -= nearby.length
        return {
          id,
          total: p.nodeIds.length,
          offset: from,
          name: p.name,
          style: p.styleId,
          nearby,
          closed: p.nodeIds[0] === p.nodeIds.at(-1),
        }
      })
      return {
        ref: r,
        name: entity?.name,
        locked: store.isLocked(r),
        routes,
        cluster: r.collection === 'nodes' ? map.inspect({ op: 'stationCluster', id: r.id }) : undefined,
      }
    })
    const bounds = refs.size
      ? map.inspect({ op: 'selectionBounds', targets: [...refs.values()].slice(0, 18) })
      : undefined
    const region = bounds
      ? ([bounds[0] - 180, bounds[1] - 180, bounds[2] + 180, bounds[3] + 180] as [number, number, number, number])
      : map.getViewportBounds()
    const surrounding =
      bounds || /@当前视口|@viewport/.test(this.prompt)
        ? map
            .inspect({ op: 'select', bounds: region, filters: 15 })
            .filter((ref) => !refs.has(key(ref)))
            .slice(0, 24)
            .map((ref) => {
              const e = map.get(ref)
              return { ref, name: e?.name, position: e?.position, locked: store.isLocked(ref) }
            })
        : undefined
    return {
      spec: {
        ...this.spec,
        routes: this.spec.routes.map((l) => l.name),
        targets: this.spec.targets.slice(0, 32),
        sources: this.spec.sources.slice(0, 32),
        requirements: this.spec.requirements.slice(0, 32),
      },
      local,
      surrounding,
      selectionCount: this.selected.length,
      plan: this.plan,
      expectedLines: this.expectedLines,
      expectedStops: this.expectedStops,
    }
  }

  async verify(records: AiToolCallRecord[], repair = true): Promise<TaskReport> {
    const { map, steps } = this.group
    const changes = this.group.unsafe || this.group.stale() ? [] : this.group.changes()
    const totals = { added: 0, modified: 0, deleted: 0 }
    const issues: TaskIssue[] = []
    const categories = new Map<string, boolean>()
    let quality: TaskReport['quality']
    let checks = 0
    const check = (ok: unknown, reason: string, target?: Target) => {
      checks++
      categories.set(reason, Boolean(ok) && categories.get(reason) !== false)
      if (!ok && issues.length < 40) issues.push({ reason, target })
    }
    const pathIds = new Set<number>(),
      newNodes = new Set<number>()
    let addedStations = 0
    for (const c of changes) {
      totals[c.kind]++
      if (c.kind === 'deleted') continue
      const entity = map.get({ collection: c.collection, id: c.id })
      if (c.collection === 'paths') pathIds.add(c.id)
      if (c.collection === 'nodes') {
        if (c.kind === 'added') {
          newNodes.add(c.id)
          if (entity?.station) addedStations++
        }
        for (const id of map.connectedPaths(c.id)) pathIds.add(id)
      }
      if (c.collection === 'nodes' || c.collection === 'annotations')
        check(Array.isArray(entity?.position) && entity.position.every(Number.isFinite), '坐标异常', c)
      if (c.collection === 'interchanges')
        check(
          Array.isArray(entity?.nodeIds) &&
            entity.nodeIds.length >= 2 &&
            entity.nodeIds.every((id) => map.get(nodeRef(Number(id)))?.station),
          '换乘引用异常',
          c,
        )
    }
    const added = changes.filter((c) => c.kind === 'added' && c.collection === 'paths')
    if (this.group.unsafe || this.group.stale())
      return { outcome: 'unverified', checks: 0, issues, plan: this.plan, changes: [], totals, repairs: this.repairs }
    if (this.drawing && !added.length && this.spec.perLine) check(false, '每条线路站数不符')
    if (this.drawing && !steps && !this.group.signal.aborted && !records.some((r) => r.arguments.preview === true))
      check(false, '未检测到地图修改')
    for (const r of records) {
      if (r.status !== 'success' || !r.mutates) continue
      if (r.name === 'create_parallel_corridor') pathIds.add(Number(r.arguments.referencePathId))
      if (Array.isArray(r.arguments.pathIds)) for (const id of r.arguments.pathIds) pathIds.add(Number(id))
    }
    if (this.expectedLines != null) check(added.length === this.expectedLines, '线路数量不符')
    const paths = [...pathIds].map((id) => map.get({ collection: 'paths', id })).filter((p) => !!p)
    const closed = (ids: number[]) => ids.length > 2 && ids[0] === ids.at(-1)
    if (this.ring && steps)
      check(
        paths.some((p) => closed(p.nodeIds)),
        '环线未闭合',
      )
    let stops = 0
    const stopCounts: number[] = []
    for (const { target, field, value } of this.spec.requirements) {
      const actual = map.get(target)?.[field]
      check(
        field === 'color'
          ? String(actual).toLowerCase() === String(value).toLowerCase()
          : JSON.stringify(actual) === JSON.stringify(value),
        '未满足用户指定属性',
        target,
      )
    }
    const goals = [...this.goals]
    const writes = records.filter((r) => r.mutates)
    const fields = new Map<string, { target: Target; field: string; value: unknown }>()
    for (const r of writes) {
      if (r.status !== 'success') continue
      const args = r.arguments
      if (
        r.name === 'create_line_with_stations' ||
        r.name === 'create_lines_batch' ||
        r.name === 'solve_network_layout'
      ) {
        for (const spec of Array.isArray(args.lines) ? args.lines : [args]) {
          const stations = spec.stations
            ?.filter((s: { station?: boolean }) => s.station !== false)
            .map((s: { name?: string } | string) => (typeof s === 'string' ? s : s.name))
          if (stations?.every(Boolean))
            goals.push({
              name: spec.name,
              stations,
              closed:
                spec.closed === true || (stations.length > 2 && stations[0] === stations.at(-1)) ? true : undefined,
            })
        }
      }
      if (r.name === 'delete_objects' && Array.isArray(args.targets))
        for (const ref of args.targets) check(!map.get({ collection: ref.collection, id: ref.id }), '对象未删除', ref)
      if (r.name === 'update_objects' && Array.isArray(args.updates))
        for (const u of args.updates) {
          const target: Target = { collection: u.collection, id: u.id }
          for (const [name, value] of Object.entries(u.fields ?? {})) {
            const field = name
              .replace(/^\//, '')
              .replace(/^pos$/, 'position')
              .replace(/^x$/, 'position/0')
              .replace(/^y$/, 'position/1')
            fields.set(key(target) + '/' + field, { target, field, value })
          }
        }
    }
    for (const { target, field, value } of fields.values()) {
      const actual = field
        .split('/')
        .reduce<unknown>((item, k) => (item as Record<string, unknown>)?.[k], map.get(target))
      check(
        JSON.stringify(actual) === JSON.stringify(value) ||
          (field === 'color' && String(actual).toLowerCase() === String(value).toLowerCase()),
        '属性不符',
        target,
      )
    }
    if (/换乘|transfer/i.test(this.prompt) && added.length >= 2) {
      const routeIds = new Set(added.map((p) => p.id))
      const ids = paths.filter((p) => routeIds.has(p.id)).flatMap((p) => p.nodeIds)
      const linked = ids.some(
        (id) =>
          !!map.get(nodeRef(id))?.station &&
          (map.connectedPaths(id).filter((p) => routeIds.has(p)).length > 1 ||
            map
              .inspect({ op: 'stationCluster', id })
              .links.some((link) =>
                map
                  .get({ collection: 'interchanges', id: link })
                  ?.nodeIds.some(
                    (n) =>
                      n !== id &&
                      ids.includes(n) &&
                      map.connectedPaths(n).some((pid) => routeIds.has(pid) && !map.connectedPaths(id).includes(pid)),
                  ),
              )),
      )
      check(linked, '未找到换乘关系')
    }
    for (const path of paths) {
      const ref = lineRef(path.id)
      const nodes = path.nodeIds.map((id) => map.get({ collection: 'nodes', id }))
      check(nodes.length >= 2 && nodes.every((n) => n?.position?.every(Number.isFinite)), '线路引用异常', ref)
      const names = nodes.filter((n) => n?.station).map((n) => n?.name?.trim())
      if (added.some((c) => c.id === path.id)) {
        const count = names.length - Number(closed(path.nodeIds) && !!nodes[0]?.station)
        stops += count
        stopCounts.push(count)
        if (this.spec.perLine) check(count === this.spec.perLine, '每条线路站数不符', ref)
      }
      for (const goal of goals.filter((g) => g.name === path.name)) {
        if (goal.closed != null) check(closed(path.nodeIds) === goal.closed, '闭环状态不符', ref)
        if (goal.color) check(path.color?.toLowerCase() === goal.color.toLowerCase(), '属性不符', ref)
        if (goal.stations) {
          const wanted = goal.stations
          const order = closed(path.nodeIds) ? names.slice(0, -1) : names
          const expected = closed(path.nodeIds) && wanted[0] === wanted.at(-1) ? wanted.slice(0, -1) : wanted
          const start = closed(path.nodeIds) ? order.indexOf(expected[0]) : 0
          check(
            order.length === expected.length && expected.every((n, i) => n === order[(start + i) % order.length]),
            '站序不符',
            ref,
          )
        }
      }
    }
    const hubs = new Map<string, number>()
    for (const route of this.spec.routes) {
      const path = paths.find((p) => p.name === route.name && added.some((a) => a.id === p.id))
      if (!path) {
        check(false, '缺少目标线路')
        continue
      }
      const ok =
        path.nodeIds.length === route.stations.length &&
        route.stations.every((wanted, i) => {
          const id = path.nodeIds[i]
          const node = map.get(nodeRef(id))
          if (!node?.station || node.name !== wanted.name || String(node.position) !== String(wanted.position))
            return false
          const shared = hubs.get(wanted.name)
          hubs.set(wanted.name, id)
          return shared == null || shared === id
        })
      check(ok, '方案站序或坐标不符', lineRef(path.id))
    }
    for (const g of this.goals)
      check(
        paths.some((p) => p.name === g.name),
        '缺少目标线路',
      )
    if (this.spec.distribution) {
      const sorted = (values: number[]) => [...values].sort((a, b) => a - b).join(',')
      check(sorted(stopCounts) === sorted(this.spec.distribution), '每条线路站数不符')
    }
    if (this.expectedStops != null) check(stops === this.expectedStops, '站数不符')
    const hasUnrecoveredWriteFailure = writes.some(
      (r, i) =>
        r.status === 'rejected' ||
        (r.status === 'error' &&
          !writes.slice(i + 1).some((next) => next.name === r.name && next.status === 'success')),
    )
    if (writes.length && (this.drawing || changes.length > 0 || hasUnrecoveredWriteFailure))
      check(!hasUnrecoveredWriteFailure, '操作未完成')
    const ids = paths.filter((p) => !p.kind || p.kind === 'rail').map((p) => p.id)
    // Include references and unaffected neighbours for small maps; do not broaden repair permissions.
    const audited = records.filter((r) => r.name === 'inspect_label_layout' && r.status === 'success').at(-1)
    const auditIds = Array.isArray(audited?.arguments.pathIds) ? (audited.arguments.pathIds as number[]) : []
    if (ids.length && !this.group.stale()) {
      const allIds = [...new Set([...ids, ...auditIds.filter((id) => map.get(lineRef(id)))])]
      const keys = legendAudit(map, allIds)
      const layout = inspectLayout(map, allIds)
      quality = {
        paths: allIds.length,
        occupied: layout.footprint.occupied,
        unbalanced: layout.footprint.oneSided,
        missingKeys: keys.missing.length,
        reviewTitle: keys.titles.length > 0 && added.length > 0,
        aestheticScore: layout.aesthetics?.score,
        aestheticGrade: layout.aesthetics?.grade,
        crossings: layout.aesthetics?.nonTransferCrossings,
        octiViolations: layout.aesthetics?.octilinearityViolations,
        bends: layout.aesthetics?.bends,
        overlaps: layout.aesthetics?.overlaps,
        stationCollisions: layout.aesthetics?.stationCollisions,
        labels: layout.issueCount ?? 0,
        reversals: layout.backtracks.reduce((n, b) => n + b.count, 0),
        spacing: layout.compositionWarnings.length,
      }
      if (writes.some((r) => r.status === 'success' && ['solve_network_layout', 'optimize_network'].includes(r.name))) {
        check(!quality.stationCollisions, '线路穿过无关车站')
        check(!quality.overlaps, '轨道重叠')
        check(!quality.octiViolations, '线路偏离八方向')
      }
      if (added.length || writes.some((r) => r.name === 'reflow_network'))
        for (const warning of layout.compositionWarnings)
          check(false, warning.startsWith('Path ') ? '站距异常' : '线路布局过窄')
      if (!layout.backtracks.length) check(true, '线路折返')
      for (const b of layout.backtracks) check(false, '线路折返', lineRef(b.pathId))
      if (
        layout.issueCount &&
        repair &&
        !this.spec.readOnly &&
        this.spec.mode !== 'optimize' &&
        newNodes.size &&
        this.repairs < 2 &&
        !this.group.unsafe &&
        !/不要调整|保持原样|preserve labels/i.test(this.prompt) &&
        !writes.some(
          (r) =>
            (Array.isArray(r.arguments.lines) && r.arguments.lines.some((l) => l?.autoLayout === false)) ||
            r.arguments.autoLayout === false ||
            r.status === 'rejected',
        )
      ) {
        this.repairs++
        const result = await this.group.scoped.perform((m) =>
          resolveLabels(m, this.group.scoped, allIds, undefined, newNodes),
        )
        if (result?.steps) return this.verify(records, this.repairs < 2)
      }
      if (!layout.issueCount) {
        check(true, '站名重叠')
        check(true, '线路可能穿过站名')
      }
      for (const item of layout.issues)
        check(false, item.reason === 'labelOverlap' ? '站名重叠' : '线路可能穿过站名', nodeRef(item.id))
      if (ids.length === 2 && (/共线|parallel|平行/.test(this.prompt) || this.spacing)) {
        const pairs = corridor(map, ids)
        for (const pair of pairs) {
          if (/站名|共享|去重/.test(this.prompt))
            check(
              map.inspect({ op: 'stationCluster', id: pair.nodeIds[0] }).clustered,
              '共线站名未合并',
              nodeRef(pair.nodeIds[0]),
            )
          if (this.spacing) check(Math.abs(pair.gap - this.spacing) <= 1, '间距不符', nodeRef(pair.nodeIds[0]))
        }
        if (/间距一致|均匀间距|uniform spacing/i.test(this.prompt) && pairs.length >= 2)
          check(Math.max(...pairs.map((p) => p.gap)) - Math.min(...pairs.map((p) => p.gap)) <= 2, '间距不符')
        if (this.spacing || /间距一致|均匀间距/.test(this.prompt)) check(pairs.length, '未找到共线区间')
      }
    }
    const outcome = this.group.signal.aborted
      ? 'cancelled'
      : this.group.unsafe || this.group.stale()
        ? 'unverified'
        : issues.length
          ? steps
            ? 'partial'
            : 'failed'
          : checks && steps && changes.length
            ? 'verified'
            : 'unverified'
    return {
      outcome,
      quality,
      categories: [...categories].map(([reason, passed]) => ({ reason, passed })),
      issues,
      totals,
      addedMapObjects: { lines: added.length, stations: addedStations },
      changes: changes.slice(0, 100),
      checks,
      repairs: this.repairs,
      plan: this.plan,
    }
  }
}
