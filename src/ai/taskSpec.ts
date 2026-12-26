import type { Target } from './types'

export type WorkMode = 'edit' | 'consult' | 'plan' | 'review' | 'optimize'
export type Requirement = { target: Target; field: 'name' | 'position' | 'color'; value: string | number[] }
const numerals = '零一二三四五六七八九'
const numberPattern = '(?:[0-9]+|[零〇一二两三四五六七八九十百千]+)'
function quantity(raw?: string) {
  if (!raw) return
  if (/^\d+$/.test(raw)) return Number.isSafeInteger(+raw) && +raw > 0 ? +raw : undefined
  let sum = 0,
    digit = 0
  for (const c of raw.replaceAll('两', '二').replaceAll('〇', '零')) {
    const unit = ({ 十: 10, 百: 100, 千: 1000 } as Record<string, number>)[c]
    if (unit) {
      sum += (digit || 1) * unit
      digit = 0
    } else digit = digit * 10 + numerals.indexOf(c)
  }
  return sum + digit || undefined
}
export interface RouteSpec {
  name: string
  stations: { name: string; position: [number, number] }[]
}

// Only a complete, explicitly supplied array can become an independent route contract.
export function requestedRoutes(prompt: string): RouteSpec[] {
  const start = prompt.indexOf('[')
  if (start < 0 || !prompt.trimEnd().endsWith(']')) return []
  try {
    const lines = JSON.parse(prompt.slice(start))
    if (
      !Array.isArray(lines) ||
      lines.length > 24 ||
      !lines.every(
        (l) =>
          typeof l?.name === 'string' &&
          Array.isArray(l.stations) &&
          l.stations.length >= 2 &&
          l.stations.length <= 128 &&
          l.stations.every(
            (s: RouteSpec['stations'][number]) =>
              typeof s?.name === 'string' &&
              Array.isArray(s.position) &&
              s.position.length === 2 &&
              s.position.every(Number.isFinite),
          ),
      )
    )
      return []
    return lines.map((l: RouteSpec) => ({
      name: l.name,
      stations: l.stations.map(({ name, position }) => ({ name, position })),
    }))
  } catch {
    return []
  }
}

const refPattern = /@(nodes|paths|annotations|interchanges|mapLayers):(\d+)/g
const refs = (s: string) => [...s.matchAll(refPattern)].map((m) => ({ collection: m[1], id: Number(m[2]) }) as Target)
const reference =
  /参考|参照|仿照|保护|不要(?:改动|修改|移动|删除)|\b(?:reference|based on|like|protect|do not change)\b/i
const stationPattern = new RegExp(
  '(' + numberPattern + ')\\s*(?:个?(?:车站|站点|站(?!台))|駅|stations?\\b|stops?\\b)',
  'ig',
)

// Resolve each turn independently. A request for advice never authorizes a write.
function inferIntent(text: string): WorkMode {
  const prompt = text.trim()
  const plan = /比较|比較|对比|對比|备选方案|預覽|预览|(?:给|做|出|提供|设计).{0,8}方案|\bcompare\b|alternatives|preview|案を?比較/i.test(prompt)
  const review = /检查|檢查|审查|分析|诊断|診断|排查|\b(audit|inspect|check|analyze)\b/i.test(prompt)
  const advice = /只(?:给|提供|需|要)?(?:建议|分析|规划|检查|预览)|不要(?:实际)?(?:编辑|修改地图|执行|绘制|画(?!布))|不执行|只读|只讀|唯讀|建议即可|先别改|不改图|只看|只问|read.only|do not (?:edit|draw|execute)|提案のみ|変更しない/i.test(prompt)
  const question = /如何|怎么|怎样|怎麼|为什么|哪些|是否|有什么|有沒有|有没有|[?？]$|^(?:how|what|why|where|which)\b|どうすれば/i.test(prompt)
  const apply = /^(?:请|請)?(?:仅|僅)?(?:修复|修復|修正|fix )/i.test(prompt) || /(?:并|再|然后|直接|同时|順便|並|後)(?:帮我|自动|直接)?(?:构建|创建|绘制|画|修复|修改|调整|应用|优化|执行|套用)|\b(?:and|then) (?:fix|apply|edit|draw)\b/i.test(prompt)
  if (advice || question || !apply) {
    if (plan) return 'plan'
    if (review) return 'review'
    if (advice || question || /建议|建議|解释|说明|\bsuggest\b|説明して/i.test(prompt)) return 'consult'
  }
  if (/优化|優化|美化|逐步确认|最適化|\boptimi[sz]e\b/i.test(prompt)) return 'optimize'
  return 'edit'
}

/** Extract only explicit user constraints. Derived tool arguments never enter this object. */
export function parseTask(prompt: string, selected: Target[] = [], requestedMode?: WorkMode) {
  const routes = requestedRoutes(prompt)
  if (routes.length) prompt = prompt.slice(0, prompt.indexOf('['))
  const text = prompt.replace(
    /[畫繪製條線兩個車站選區僅參護動現調刪]/g,
    (c) => '画绘制条线两个车站选区仅参护动现调删'['畫繪製條線兩個車站選區僅參護動現調刪'.indexOf(c)],
  )
  const mode = requestedMode ?? inferIntent(text)
  const readOnly = mode === 'consult' || mode === 'review' || mode === 'plan'
  const drawing = !readOnly && /画(?!布)|绘制|创建|新建|新增|作成|描い|追加|\b(draw|create|add)\b/i.test(text)
  const lineMatches = [
    ...text.matchAll(
      new RegExp(
        '(' +
          numberPattern +
          ')\\s*(?:条(?:地铁|铁路|新|环|放射|市域|换乘|十字换乘)?线|条(?=[^，。；]{1,12}站的线)|lines?\\b|本(?:の路线)?)',
        'ig',
      ),
    ),
  ]
  const lines = drawing && lineMatches.length === 1 ? quantity(lineMatches[0][1]) : undefined
  const counts = drawing
    ? [...text.matchAll(stationPattern)].map((m) => quantity(m[1])).filter((v): v is number => !!v)
    : []
  const each = /每条|各(?:条|路线|线)|それぞれ|\beach\b|per line/i.test(text)
  const ambiguous = /至少|大约|最多|不少于|at least|at most|约\s*\d/i.test(text)
  const distribution =
    !ambiguous && counts.length > 1 && counts.length === lines && /分别|respectively|それぞれ/i.test(text)
      ? counts
      : undefined
  const count = !ambiguous && counts.length === 1 ? counts[0] : undefined
  const selectionOnly =
    /(?:只|仅)(?:对|将|把|修改|移动|调整|编辑|删除|更改|操作)*\s*(?:当前)?选[中区]|selection only|only (?:the )?selected|選択.*のみ/i.test(
      text,
    )
  const exclusive = /(?:仅|只)(?:对|将|把|移动|修改|调整|删除|编辑|更改)*\s*@|\bonly\s+@/i.test(text)
  const targets: Target[] = [],
    sources: Target[] = [],
    requirements: Requirement[] = []
  for (const original of prompt.split(/[，。；;\n]|,(?!\s*-?\d)/)) {
    const clause = original.replace(/[參護動選區僅]/g, (c) => '参护动选区仅'['參護動選區僅'.indexOf(c)])
    const matches = [...clause.matchAll(refPattern)]
    let source = false,
      last = 0
    const local: Target[] = []
    for (const m of matches) {
      const prefix = clause.slice(last, m.index)
      if (reference.test(prefix)) source = true
      else if (/修改|移动|将|把|编辑|rename|update|move/i.test(prefix)) source = false
      const ref = refs(m[0])[0]
      if (/作为参考|作参考|为参考|as (?:a )?reference/i.test(clause.slice(m.index! + m[0].length))) source = true
      if (source) sources.push(ref)
      else {
        targets.push(ref)
        local.push(ref)
      }
      last = m.index! + m[0].length
    }
    const name = original.match(
      /(?:改名为|重命名为|更名为|名称改为|改名為|重新命名為|更名為|rename\s+@\w+:\d+\s+to|を)\s*[「“"']?([^"”'」]+?)[」”"']?(?:に改名)?\s*$/i,
    )
    const color = clause.match(/(?:颜色|顏色|color).*?(#[a-f\d]{6,8})\b/i)
    const point = clause.match(/(?:移动|移至|move).*?\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/i)
    for (const target of local.length ? local : selectionOnly && !matches.length ? selected : []) {
      if (
        name &&
        !/并|然后|以及|\sand\s|@/.test(name[1]) &&
        !/不要|禁止/.test(clause) &&
        (!clause.includes('を') || clause.endsWith('に改名'))
      )
        requirements.push({ target, field: 'name', value: name[1].trim() })
      if (color && target.collection === 'paths') requirements.push({ target, field: 'color', value: color[1] })
      if (point && target.collection === 'nodes')
        requirements.push({ target, field: 'position', value: [+point[1], +point[2]] })
    }
  }
  return {
    mode,
    readOnly,
    drawing,
    routes: drawing ? routes : [],
    lines: ambiguous ? undefined : (lines ?? ((drawing && routes.length) || undefined)),
    perLine: each ? count : undefined,
    total: each ? undefined : count,
    distribution,
    preserve:
      /不(?:要|得)?(?:修改|改动|移动|影响|更改)(?:已有|现有|原有)|保留原图不变|preserve existing|do not (?:move|modify) existing|既存.*変更せず/i.test(
        text,
      ),
    selectionOnly,
    exclusive,
    targets,
    sources,
    requirements,
    ring: /闭环|闭合|环线|closed loop|ring line|環状線/i.test(text) && !/不要闭|非环|取消闭|非閉/.test(text),
  }
}
