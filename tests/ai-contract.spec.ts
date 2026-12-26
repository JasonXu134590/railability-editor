import { networkPreview } from '../src/ai/tools/networkPreview'
import { expect, test } from '@playwright/test'
import { parseTask } from '../src/ai/taskSpec'
import { Task } from '../src/ai/task'
import { streamChatCompletion } from '../src/ai/providers/openaiCompatible'

test('AI counts routes and station occurrences independently across languages', () => {
  for (const prompt of [
    '画两条线，每条5站',
    '畫兩條線，每條5站',
    'Draw 2 lines with 5 stations each',
    '新規路線を2本作成、各路線5駅',
  ]) {
    expect(parseTask(prompt)).toMatchObject({ lines: 2, perLine: 5, drawing: true })
    expect(parseTask(prompt).total).toBeUndefined()
  }
  expect(parseTask('画一条十二站的线')).toMatchObject({ lines: 1, total: 12 })
  expect(parseTask('画一条5站的线，不要移动已有车站')).toMatchObject({ drawing: true, preserve: true, total: 5 })
  expect(parseTask('不要画两条线，只给建议').drawing).toBe(false)
  expect(parseTask('画两条线，分别3站和5站').total).toBeUndefined()
  expect(parseTask('画两条线，分别3站和5站').distribution).toEqual([3, 5])
})
function fixture(prompt: string) {
  const group = {
    store: { selection: { value: [{ collection: 'nodes', id: 1 }] } },
    steps: 1,
    signal: { aborted: false },
    firstNewId: 10,
    protected: new Set(),
    stale: () => false,
    changes: () => [{ collection: 'nodes', id: 1, kind: 'modified' }],
    map: { get: () => ({ position: [0, 0], name: '西站' }), connectedPaths: () => [] },
  }
  return new Task(group as any, prompt)
}
test('AI scope distinguishes source, target and current selection', () => {
  for (const prompt of ['只修改 @nodes:1，参考 @nodes:2 的颜色', '仅对选中的车站改名', '只修改选区，参考 @nodes:2']) {
    expect(fixture(prompt).group.allowed).toEqual(new Set(['nodes:1']))
  }
  expect(fixture('参考 @nodes:2，修改 @nodes:1').group.protected).toContain('nodes:2')
})
test('AI compares result with original request even if model and SDK agree', async () => {
  const task = fixture('将 @nodes:1 改名为东站')
  const result = await task.verify(
    [
      {
        name: 'update_objects',
        status: 'success',
        mutates: true,
        arguments: { updates: [{ collection: 'nodes', id: 1, fields: { name: '西站' } }] },
      } as any,
    ],
    false,
  )
  expect(result.outcome).toBe('partial')
  expect(result.issues.map((i) => i.reason)).toContain('未满足用户指定属性')
})
test('AI rejects truncated, corrupt or filtered completions before dispatch', async () => {
  const original = global.fetch
  const chunk = (reason?: string) =>
    JSON.stringify({
      choices: [
        {
          finish_reason: reason,
          delta: { tool_calls: [{ index: 0, id: 'a', function: { name: 'update_objects', arguments: '{}' } }] },
        },
      ],
    })
  try {
    for (const body of [
      'data: ' + chunk('length') + '\n\ndata: [DONE]',
      'data: ' + chunk(),
      'data: {oops}\n\ndata: [DONE]',
      chunk('content_filter'),
    ]) {
      global.fetch = async () =>
        new Response(body, {
          headers: { 'content-type': body.startsWith('{') ? 'application/json' : 'text/event-stream' },
        })
      await expect(
        streamChatCompletion(
          { baseUrl: 'https://example.org', model: 'test', apiKey: '' } as any,
          [],
          [],
          new AbortController().signal,
        ),
      ).rejects.toMatchObject({ info: { code: 'INVALID_RESPONSE' } })
    }
  } finally {
    global.fetch = original
  }
})

test('AI uses the selected proposal as a separate acceptance contract', async () => {
  const lines = [
    {
      name: '北线',
      stations: [
        { name: '起点', position: [0, 0] },
        { name: '终点', position: [0, 100] },
      ],
    },
  ]
  const spec = parseTask('按以下方案绘制线路 ' + JSON.stringify(lines))
  expect(spec.routes).toEqual(lines)
  expect(spec.lines).toBe(1)
  expect(parseTask('画一条线，共12站，其中1个换乘站').lines).toBe(1)
  expect(parseTask('只将 @nodes:3 改名为「選區」').requirements[0].value).toBe('選區')
  expect(parseTask('删除地图中的车站', [], 'review').readOnly).toBe(true)
  expect(parseTask('删除地图中的车站', [], 'consult').readOnly).toBe(true)
  expect(parseTask('删除地图中的车站', [], 'plan').readOnly).toBe(true)
})

test('AI preview validates hubs across batch boundaries without a writable map', async () => {
  const lines = Array.from({ length: 7 }, (_, i) => ({
    name: '线' + i,
    stations: [
      { name: '共享站', position: [0, 0] },
      { name: '终点' + i, position: [100, 100 * i] },
    ],
  }))
  const proposal = { title: '换乘方案', lines }
  expect(networkPreview.mutates).toBe(false)
  const result = await networkPreview.execute(proposal, {} as any)
  expect(result.data).toMatchObject({
    stations: 8,
    batches: [lines.slice(0, 6).map((l) => l.name), ['线6']],
    transfers: [{ name: '共享站', lines: lines.map((l) => l.name) }],
  })
  lines[6].stations[0].position = [10, 10]
  await expect(networkPreview.execute(proposal, {} as any)).rejects.toThrow('Conflicting shared station')
})

test('AI infers intent anew for each message without a mode picker', () => {
  for (const prompt of ['比较两种换乘布局方案', 'Compare two interchange layouts', '乗換配置を2案比較', '比較兩種轉乘配置方案'])
    expect(parseTask(prompt)).toMatchObject({ mode: 'plan', readOnly: true })
  expect(parseTask('这张图怎么优化？')).toMatchObject({ mode: 'consult', readOnly: true })
  expect(parseTask('检查站名遮挡并给出建议')).toMatchObject({ mode: 'review', readOnly: true })
  expect(parseTask('帮我优化选中线路')).toMatchObject({ mode: 'optimize', readOnly: false })
  for (const prompt of ['按以下方案绘制线路', '画一下4号线', '分析画布并构建平行走廊与局部改线', '检查并修复站名'])
    expect(parseTask(prompt)).toMatchObject({ mode: 'edit', readOnly: false })
})

test('continue fixing the previous audit remains editable, explicit reviews stay read-only', () => {
  expect(parseTask('请仅修复上次检查发现的剩余问题，保留已完成的编辑。').mode).toBe('edit')
  expect(parseTask('检查当前地图的问题并给出修复建议').mode).toBe('review')
  expect(parseTask('只检查，不要修改地图').mode).toBe('review')
})
