import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import type { SolverLineInput } from '../src/ai/tools/octilinearSolver'
import { planRingCorridor } from '../src/ai/tools/ringCorridor'
import { countBacktracks, fitLoopClosure } from '../src/ai/tools/loopLayout'
import { expect, test, type Page } from '@playwright/test'

const MOCK_API_BASE = 'https://mock-ai.railab.test/v1'
const MOCK_CHAT_URL = `${MOCK_API_BASE}/chat/completions`

// 1x1 transparent PNG
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=',
  'base64',
)

function sseChunks(payloads: unknown[]): string {
  return [...payloads.map((item) => `data: ${JSON.stringify(item)}\n\n`), 'data: [DONE]\n\n'].join('')
}

test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('railx.ai.guideSeen.v1','1'))
})

async function start(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('railx.tutorialSeen', '1')
    } catch {
      // ignore
    }
  })
  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await expect(page.locator('.stage-message')).toHaveCount(0)
}

async function openAiPanel(page: Page) {
  const toggle = page.locator('[data-guide="ai"]')
  await expect(page.locator('[data-editor-tool]').first()).toBeEnabled()
  // The editor can take focus back during initial map restoration.
  await expect(async () => {
    if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed','true',{timeout:900})
  }).toPass({timeout:6000})
  await expect(page.getByTestId('ai-panel')).toBeVisible()
  await expect(page.getByTestId('ai-work-mode')).toHaveCount(0)
  // The drawer can still be sliding when its textarea first becomes visible.
  await page.getByTestId('ai-panel').evaluate(async el => {
    await document.fonts.ready
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    const animations = document.getAnimations().filter(animation => {
      const effect = animation.effect
      return effect instanceof KeyframeEffect && effect.target instanceof Element &&
        effect.target.contains(el) && Number.isFinite(effect.getComputedTiming().endTime)
    })
    await Promise.allSettled(animations.map(a => a.finished))
  })
}

async function configureMockProvider(page: Page) {
  await page.getByTestId('ai-panel').getByRole('button', { name: '配置 AI 源' }).click()
  await page.getByTestId('ai-base-url').locator('input').fill(MOCK_API_BASE)
  await page.getByTestId('ai-api-key').locator('input').fill('sk-test-key')
  await page.getByTestId('ai-model').locator('input').fill('mock-vision-model')
  await page.getByTestId('ai-test-btn').click()
  await expect(page.getByTestId('ai-test-result')).toContainText('连接成功')
  await page.getByTestId('ai-save-config-btn').click()
}

test('AI panel: configure provider, draw line via tool calls, and revert turn', async ({ page }) => {
  let callIndex = 0
  await page.route(MOCK_CHAT_URL, async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; content: unknown }> }
    // Connection test request
    if (body.messages.length === 1 && body.messages[0].content === 'Reply with OK.') {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([{ choices: [{ delta: { content: 'OK' }, finish_reason: 'stop' }] }]),
      })
      return
    }

    callIndex += 1
    if (callIndex === 1) {
      // Step 1: call get_editor_context
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [{ index: 0, id: 'call_ctx', function: { name: 'get_editor_context', arguments: '{}' } }],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      })
      return
    }
    if (callIndex === 2) {
      // Step 2: create a new line with 3 stations
      const args = JSON.stringify({
        name: 'AI 测试线',
        color: '#e53935',
        stations: [
          { name: 'AI 起点站', position: [100, 100] },
          { name: 'AI 中心站', position: [220, 100] },
          { name: 'AI 终点站', position: [340, 100] },
        ],
      })
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [
                    { index: 0, id: 'call_draw', function: { name: 'create_line_with_stations', arguments: args } },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      })
      return
    }

    // Step 3: final assistant text
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: sseChunks([
        { choices: [{ delta: { content: '已为你创建「AI 测试线」（共 3 站）。' }, finish_reason: 'stop' }] },
      ]),
    })
  })

  await start(page)
  await openAiPanel(page)
  await configureMockProvider(page)

  // Verify config persisted across reload
  await page.reload()
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await openAiPanel(page)
  await expect(page.getByTestId('ai-panel')).toContainText('mock-vision-model')

  // Send drawing prompt
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('帮我画一条测试线')
  await page.getByTestId('ai-send-btn').click()

  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('已为你创建「AI 测试线」')
  await expect(page.getByTestId('ai-revert-turn')).toBeVisible()

  // Verify the line actually exists in ContentPanel
  await expect(page.locator('.content-panel')).toContainText('AI 测试线')

  // Revert the AI turn and verify the line disappears
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.getByTestId('ai-revert-turn')).toContainText('已撤销本轮修改')
  await expect(page.locator('.content-panel')).not.toContainText('AI 测试线')
})

test('AI panel: supports image upload for vision models and confirmation gate for deletions', async ({ page }) => {
  let receivedImageUrl = false
  let step = 0

  await page.route(MOCK_CHAT_URL, async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; content: unknown }> }
    const lastUser = [...body.messages].reverse().find((m) => m.role === 'user')
    if (Array.isArray(lastUser?.content)) {
      receivedImageUrl = lastUser.content.some(
        (part) => typeof part === 'object' && part !== null && (part as { type?: string }).type === 'image_url',
      )
    }

    step += 1
    if (step === 1) {
      // Request high-risk delete_objects on a path
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_del',
                      function: {
                        name: 'delete_objects',
                        arguments: JSON.stringify({ targets: [{ collection: 'paths', id: 999 }] }),
                      },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: sseChunks([
        { choices: [{ delta: { content: '已收到图片，删除操作已按你的要求取消。' }, finish_reason: 'stop' }] },
      ]),
    })
  })

  await page.addInitScript(
    ({ baseUrl }) => {
      localStorage.setItem('railx.tutorialSeen', '1')
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'OpenAI',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-vision',
          model: 'gpt-4.1-mini',
          supportsVision: true,
          temperature: 0.2,
        }),
      )
    },
    { baseUrl: MOCK_API_BASE },
  )

  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await openAiPanel(page)

  // Upload a reference image
  await page.getByTestId('ai-image-upload').setInputFiles({
    name: 'sketch.png',
    mimeType: 'image/png',
    buffer: TINY_PNG_BUFFER,
  })
  await expect(page.getByTestId('ai-pending-images').locator('img')).toHaveCount(1)

  await page.getByTestId('ai-prompt-input').locator('textarea').fill('参考这张图并尝试删除线路')
  await page.getByTestId('ai-send-btn').click()

  // Confirmation gate must appear for path deletion
  await expect(page.getByTestId('ai-confirm-gate')).toBeVisible()
  await page.getByTestId('ai-confirm-reject').click()

  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('已收到图片')
  expect(receivedImageUrl).toBe(true)
})

test('AI panel: offers a plain-language network error and retry', async ({ page }) => {
  await page.route(MOCK_CHAT_URL, (route) => route.abort('failed'))

  await page.addInitScript(
    ({ baseUrl }) => {
      localStorage.setItem('railx.tutorialSeen', '1')
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'ollama',
          name: 'Ollama',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: '',
          model: 'qwen2.5:14b',
          supportsVision: false,
          temperature: 0.2,
        }),
      )
    },
    { baseUrl: MOCK_API_BASE },
  )

  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await openAiPanel(page)

  await page.getByTestId('ai-prompt-input').locator('textarea').fill('你好')
  await page.getByTestId('ai-send-btn').click()
  const alert = page.getByTestId('ai-error-alert')
  await expect(alert).toContainText('无法连接到 AI 服务')
  await expect(alert).not.toContainText('CORS')
  await alert.getByText('检查配置').click()
  await page.getByTestId('ai-test-btn').click()
  await expect(page.getByTestId('ai-test-result')).toContainText('无法连接到 AI 服务')
  await page.getByTestId('ai-save-config-btn').click()
  await page.route(MOCK_CHAT_URL, route => route.fulfill({
    contentType: 'text/event-stream',
    body: sseChunks([{ choices: [{ delta: { content: '连接已恢复' }, finish_reason: 'stop' }] }]),
  }))
  await alert.getByRole('button', { name: '重试' }).click()
  await expect(page.getByTestId('ai-msg-assistant')).toContainText('连接已恢复')
  await expect(page.getByTestId('ai-msg-user')).toHaveCount(1)
})

test('AI panel: developer mode exports debug chat log without API key', async ({ page }) => {
  await page.route(MOCK_CHAT_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta: { content: '调试回复内容' }, finish_reason: 'stop' }] }]),
    })
  })

  await page.addInitScript(
    ({ baseUrl }) => {
      localStorage.setItem('railx.tutorialSeen', '1')
      localStorage.setItem('railx.developerMode', '1')
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'OpenAI',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-super-secret-do-not-export',
          model: 'gpt-4.1-mini',
          supportsVision: false,
          temperature: 0.2,
        }),
      )
    },
    { baseUrl: MOCK_API_BASE },
  )

  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await openAiPanel(page)

  // Hidden before any messages exist
  await expect(page.getByTestId('ai-export-debug')).toHaveCount(0)

  await page.getByTestId('ai-prompt-input').locator('textarea').fill('测试导出')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('调试回复内容')

  await expect(page.getByTestId('ai-export-debug')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('ai-export-debug').click()])
  expect(download.suggestedFilename()).toMatch(/^ai-chat-debug-.*\.json$/)
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  const text = Buffer.concat(chunks).toString('utf-8')
  expect(text).not.toContain('sk-super-secret-do-not-export')
  const parsed = JSON.parse(text) as {
    schema: string
    messages: Array<{ content: string }>
    provider: { apiKey?: string }
  }
  expect(parsed.schema).toBe('railability.ai.debug-chat.v1')
  expect(parsed.provider.apiKey).toBeUndefined()
  expect(parsed.messages.some((m) => m.content === '测试导出')).toBe(true)
  expect(parsed.messages.some((m) => m.content === '调试回复内容')).toBe(true)
})

test('AI panel: live snapshot injection, batch multi-line creation with shared interchange, and full revert', async ({
  page,
}) => {
  let sawLiveSnapshot = false
  let step = 0

  await page.route(MOCK_CHAT_URL, async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; content: string }> }
    if (body.messages[0]?.role === 'system' && body.messages[0].content.includes('Live map snapshot:')) {
      sawLiveSnapshot = true
    }

    step += 1
    if (step === 1) {
      const args = JSON.stringify({
        lines: [
          {
            name: '批量1号线',
            color: '#e53935',
            stations: [{ name: '西站', position: [100, 200] }, '换乘枢纽', { name: '东站', position: [460, 200] }],
          },
          {
            name: '批量2号线',
            color: '#1e88e5',
            stations: [{ name: '北站', position: [280, 40] }, '换乘枢纽', { name: '南站', position: [280, 360] }],
          },
        ],
      })
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [
                    { index: 0, id: 'call_batch', function: { name: 'create_lines_batch', arguments: args } },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: sseChunks([
        {
          choices: [
            {
              delta: {
                content:
                  '已批量创建 **2 条**换乘线路 (`create_lines_batch`)。\n\n| 线路 | 站数 |\n|---|---|\n| 批量1号线 | 3 |\n| 批量2号线 | 3 |\n\n长链接测试：https://example.com/' +
                  'a'.repeat(60),
              },
              finish_reason: 'stop',
            },
          ],
          usage: { prompt_tokens: 420, completion_tokens: 95, total_tokens: 515 },
        },
      ]),
    })
  })

  await page.addInitScript(
    ({ baseUrl }) => {
      localStorage.setItem('railx.tutorialSeen', '1')
      localStorage.setItem('railx.developerMode', '1')
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'OpenAI',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-batch',
          model: 'gpt-4.1-mini',
          supportsVision: false,
          temperature: 0.2,
        }),
      )
    },
    { baseUrl: MOCK_API_BASE },
  )

  await page.goto('/')
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await openAiPanel(page)

  await page.getByTestId('ai-prompt-input').locator('textarea').fill('直接画两条十字换乘线')
  await page.getByTestId('ai-send-btn').click()

  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('已批量创建 2 条换乘线路')
  await expect(page.getByTestId('ai-report')).toContainText('新增 7')
  await expect(page.getByTestId('ai-msg-assistant').last().locator('.ai-msg-markdown strong')).toContainText('2 条')
  await expect(page.getByTestId('ai-msg-assistant').last().locator('table')).toBeVisible()
  await expect(page.getByTestId('ai-panel')).toContainText('515 tok')
  const noOverflow = await page
    .getByTestId('ai-msg-assistant')
    .last()
    .evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
  expect(noOverflow).toBe(true)
  expect(sawLiveSnapshot).toBe(true)

  // Both lines exist in ContentPanel
  await expect(page.locator('.content-panel')).toContainText('批量1号线')
  await expect(page.locator('.content-panel')).toContainText('批量2号线')

  // Single-click revert removes both lines cleanly
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('批量1号线')
  await expect(page.locator('.content-panel')).not.toContainText('批量2号线')
})

test('AI panel: Shanghai 3/4 corridor keeps both routes, repairs duplicated labels and reverts', async ({ page }) => {
  const at = (name: string, x: number, y: number) => ({ name, position: [x, y] })
  const row = (x: number) => [
    at('宜山路', x, 560),
    '虹桥路',
    '延安西路',
    '中山公园',
    '金沙江路',
    '曹杨路',
    '镇坪路',
    '中潭路',
    '上海火车站',
    at('宝山路', x, -880),
  ]
  const lines = [
    {
      name: '回归4号线',
      color: '#5f259f',
      stations: [
        ...row(-720),
        at('海伦路', -560, -1040),
        '临平路',
        at('大连路', 240, -1040),
        { ...at('转角1', 560, -1040), station: false },
        at('杨树浦路', 720, -880),
        '浦东大道',
        '世纪大道',
        '向城路',
        '蓝村路',
        at('塘桥', 720, -80),
        { ...at('转角2', 720, 400), station: false },
        at('南浦大桥', 560, 560),
        '西藏南路',
        '鲁班路',
        '大木桥路',
        '东安路',
        '上海体育场',
        at('上海体育馆', -400, 560),
        '宜山路',
      ],
    },
    {
      name: '回归3号线',
      autoLayout: false,
      color: '#ffd100',
      reuseStationByName: false,
      stations: [
        at('上海南站', -760, 1200),
        '石龙路',
        '龙漕路',
        '漕溪路',
        ...row(-760),
        '东宝兴路',
        at('虹口足球场', -760, -1200),
        at('赤峰路', -600, -1360),
        '大柏树',
        '江湾镇',
        '殷高西路',
        '长江南路',
        '淞发路',
        '张华浜',
        '淞滨路',
        '水产路',
        '宝杨路',
        '友谊路',
        '铁力路',
        at('江杨北路', 1320, -1360),
      ],
    },
  ]
  await page.addInitScript((baseUrl) => {
    localStorage.setItem(
      'railx.ai.config.v1',
      JSON.stringify({
        id: 'openai',
        name: 'Mock',
        protocol: 'openai-compatible',
        baseUrl,
        apiKey: 'sk-test',
        model: 'mock',
        supportsVision: false,
        temperature: 0.2,
      }),
    )
  }, MOCK_API_BASE)
  const results: any[] = []
  await page.route(MOCK_CHAT_URL, async (route) => {
    const messages = route.request().postDataJSON().messages
    const latest = messages.at(-1)
    if (latest.role === 'tool') results.push(JSON.parse(latest.content))
    const pathIds = results[0]?.data?.lines?.map((l: any) => l.pathId)
    const calls = [
      ['create_lines_batch', { lines }],
      ['connect_interchange', { mode: 'interchange', pathIds, connectionType: 0 }],
      ['connect_interchange', { mode: 'interchange', pathIds }],
      ['layout_and_align', { action: 'resolveLabels', pathIds }],
      ['connect_interchange', { mode: 'interchange', pathIds }],
      ['query_line', { pathId: pathIds?.[0] }],
      ['layout_and_align', { action: 'composeRing', pathIds }],
      ['query_line', { pathId: pathIds?.[0] }],
    ] as const
    const call = calls[results.length]
    const delta = call
      ? {
          tool_calls: [
            { index: 0, id: 'c' + results.length, function: { name: call[0], arguments: JSON.stringify(call[1]) } },
          ],
        }
      : { content: '回放结束' }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }]),
    })
  })
  await start(page)
  await expect(page.locator('[data-editor-tool]').first()).toBeEnabled()
  await expect(page.locator('.content-panel')).toContainText('新线路')
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('画上海3/4号线并整理共线站名')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('回放结束', { timeout: 15000 })
  expect(results.filter((r) => !r.ok)).toEqual([])
  expect(results[0].data.lines.map((l: any) => l.stations)).toEqual([26, 29])
  expect(results[0].data.layout.suggestedInterchanges[0].matchingStops).toBe(10)
  expect(results[2].data.clusters).toBe(10)
  expect(results[2].data.interchangeIds).toEqual(results[1].data.interchangeIds)
  expect(results[4].data.interchangeIds).toEqual(results[1].data.interchangeIds)
  expect(results[2].data.layout.issueCount).toBeGreaterThan(0)
  expect(results[3].data.labelsChecked).toBe(45)
  expect(results[3].data.issues).toEqual([])
  expect(results[5].data.stationCount).toBe(26)
  expect(results[5].data.nodes[0].labelOffset).toEqual([-78, 0])
  expect(results[6].data).toMatchObject({ clusters: 10, layout: { labelsChecked: 45, backtracks: [] } })
  const ids = (data: any) => data.nodes.filter((node: any) => node.station !== false).map((node: any) => node.id)
  expect(ids(results[7].data)).toEqual(ids(results[5].data))
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('回归4号线')
  await expect(page.locator('.content-panel')).not.toContainText('回归3号线')
})

test('AI geometry: distinguish a reversing segment from a normal turn', () => {
  expect(
    countBacktracks([
      [
        [150, 0],
        [10, 0],
        [10, 0],
        [90, 0],
      ],
    ]),
  ).toBe(1)
  expect(
    countBacktracks([
      [
        [150, 0],
        [10, 0],
        [10, 90],
      ],
    ]),
  ).toBe(0)
  expect(
    fitLoopClosure([
      [0, 0],
      [0, -150],
      [250, -150],
      [250, 0],
      [250, 150],
      [120, 150],
      [0, 150],
      [0, 0],
    ]),
  ).toBeUndefined()
})

test('AI batch: align a bent corridor and repair a loop overshoot without follow-up edits', async ({ page }) => {
  const at = (name: string, x: number, y: number) => ({ name, position: [x, y] })
  const lines = [
    {
      name: '上海地铁4号线',
      color: '#5F259F',
      stations: [
        at('宜山路', 200, 0),
        at('虹桥路', 200, -110),
        at('延安西路', 200, -220),
        at('中山公园', 200, -330),
        at('金沙江路', 290, -420),
        at('曹杨路', 380, -510),
        at('镇坪路', 470, -600),
        at('中潭路', 560, -690),
        at('上海火车站', 650, -780),
        at('宝山路', 740, -870),
        at('海伦路', 890, -870),
        at('临平路', 890, -735),
        at('大连路', 890, -600),
        at('杨树浦路', 890, -465),
        at('浦东大道', 890, -330),
        at('世纪大道', 890, -195),
        at('向城路', 890, -57),
        at('蓝村路', 890, 80),
        at('塘桥', 780, 190),
        at('南浦大桥', 670, 190),
        at('西藏南路', 560, 190),
        at('鲁班路', 450, 190),
        at('大木桥路', 340, 190),
        at('东安路', 230, 190),
        at('上海体育场', 120, 190),
        at('上海体育馆', 10, 190),
        at('宜山路', 200, 0),
      ],
    },
    {
      name: '上海地铁3号线',
      color: '#FFD100',
      reuseStationByName: false,
      stations: [
        at('上海南站', -116, 280),
        at('石龙路', -46, 210),
        at('龙漕路', 24, 140),
        at('漕溪路', 94, 70),
        at('宜山路', 164, 0),
        at('虹桥路', 164, -110),
        at('延安西路', 164, -220),
        at('中山公园', 164, -339),
        at('金沙江路', 254, -429),
        at('曹杨路', 344, -519),
        at('镇坪路', 434, -609),
        at('中潭路', 524, -699),
        at('上海火车站', 614, -789),
        at('宝山路', 704, -879),
        at('东宝兴路', 784, -959),
        at('虹口足球场', 864, -1039),
        at('赤峰路', 864, -1139),
        at('大柏树', 864, -1239),
        at('江湾镇', 944, -1319),
        at('殷高西路', 1024, -1399),
        at('长江南路', 1104, -1479),
        at('淞发路', 1104, -1579),
        at('张华浜', 1104, -1679),
        at('淞滨路', 1184, -1759),
        at('水产路', 1264, -1839),
        at('宝杨路', 1344, -1919),
        at('友谊路', 1344, -2019),
        at('铁力路', 1344, -2119),
        at('江杨北路', 1344, -2219),
      ],
    },
  ]
  await page.addInitScript(
    (baseUrl) =>
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'Mock',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-test',
          model: 'mock',
          supportsVision: false,
          temperature: 0.2,
        }),
      ),
    MOCK_API_BASE,
  )
  let result: any
  await page.route(MOCK_CHAT_URL, async (route) => {
    const latest = route.request().postDataJSON().messages.at(-1)
    if (latest.role === 'tool') result = JSON.parse(latest.content)
    const delta = result
      ? { content: '批量绘制完成' }
      : {
          tool_calls: [
            { index: 0, id: 'batch', function: { name: 'create_lines_batch', arguments: JSON.stringify({ lines }) } },
          ],
        }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: result ? 'stop' : 'tool_calls' }] }]),
    })
  })
  await start(page)
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('使用上海地铁样式画一下3/4号线')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('批量绘制完成', { timeout: 15000 })
  expect(result).toMatchObject({
    ok: true,
    data: {
      lines: [
        { stations: 26, closureAdjusted: true },
        { stations: 29, closureAdjusted: false },
      ],
      autoClusters: 10,
      layout: { labelsChecked: 45, backtracks: [] },
    },
  })
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('上海地铁4号线')
  await expect(page.locator('.content-panel')).not.toContainText('上海地铁3号线')
  await expect(page.locator('.content-panel')).toContainText('新线路')
})

test('AI ring planner supports a reversed ring crossing the closure, short tails and sparse input', () => {
  const ring = ['C', 'B', 'A', 'P', 'O', 'N', 'M', 'L', 'K', 'J', 'I', 'H', 'G', 'F', 'E', 'D', 'C']
  const through = ['U', 'A', 'B', 'C', 'D', 'E', 'F', 'V']
  const result = planRingCorridor([{ stations: ring }, { stations: through }])
  expect(result.common).toHaveLength(6)
  for (const [index, plan] of result.plans.entries()) {
    expect(plan.filter((p) => p.name).map((p) => p.name)).toEqual(index === 0 ? ring.slice(0, -1) : through)
    expect(plan[0].name).toBeTruthy()
    for (let i = 1; i < plan.length; i++) {
      const [x, y] = plan[i].position
      const [u, v] = plan[i - 1].position
      expect(Math.min(Math.abs(x - u), Math.abs(y - v), Math.abs(Math.abs(x - u) - Math.abs(y - v)))).toBeCloseTo(0)
    }
  }
  expect(() => planRingCorridor([{ stations: ring }, { stations: ['U', 'A', 'C', 'B', 'D', 'E', 'F', 'V'] }])).toThrow(
    /consecutive/,
  )
})

test('AI panel: generic ringCorridor composition with create_annotations can be undone', async ({ page }) => {
  await page.addInitScript(
    (baseUrl) =>
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'Mock',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-test',
          model: 'mock',
          supportsVision: false,
          temperature: 0.2,
        }),
      ),
    MOCK_API_BASE,
  )
  const responses: any[] = []
  await page.route(MOCK_CHAT_URL, async (route) => {
    const last = route.request().postDataJSON().messages.at(-1)
    if (last.role === 'tool') responses.push(JSON.parse(last.content))
    const lineA = responses[0]?.data?.lines?.[0]?.pathId
    const lineB = responses[0]?.data?.lines?.[1]?.pathId
    const call = [
      [
        'create_lines_batch',
        {
          layout: 'ringCorridor',
          lines: [
            {
              name: '贯通线',
              color: '#FCD600',
              stations: [
                { name: '南端', secondaryName: 'South End' },
                '共站一',
                '共站二',
                '共站三',
                '共站四',
                '北端',
              ],
            },
            {
              name: '环线',
              color: '#461D84',
              stations: ['共站一', '共站二', '共站三', '共站四', '东一', '东二', '南一', '南二', '共站一'],
            },
          ],
        },
      ],
      [
        'create_annotations',
        {
          items: [
            { kind: 'text', text: '通用环线示意', position: [100, -300], size: 2 },
            { kind: 'lineBadge', targetId: lineA, position: [100, -200] },
            { kind: 'lineBadge', targetId: lineB, position: [100, -140] },
          ],
        },
      ],
      ['query_line', { pathId: lineA }],
      ['query_objects', { collection: 'annotations' }],
    ][responses.length]
    const delta = call
      ? {
          tool_calls: [
            {
              index: 0,
              id: 'step' + responses.length,
              function: { name: call[0], arguments: JSON.stringify(call[1]) },
            },
          ],
        }
      : { content: '成图完成' }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }]),
    })
  })
  await start(page)
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('画一组通用环线与贯通线并配图例')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('成图完成', { timeout: 15000 })
  expect(responses[0]).toMatchObject({
    ok: true,
    data: {
      autoClusters: 4,
      lines: [{ stations: 6 }, { stations: 8 }],
      layout: { backtracks: [] },
    },
  })
  expect(responses[1]).toMatchObject({ ok: true, data: { count: 3 } })
  expect(responses[2].data.nodes[0].secondaryName).toBe('South End')
  expect(responses[3].data.items.filter((n: any) => n.targetId)).toHaveLength(2)
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('贯通线')
  await expect(page.locator('.content-panel')).toContainText('新线路')
})

test('AI panel: continues past 16 rounds, preserves tool pairs and stops repeated errors', async ({ page }) => {
  await page.addInitScript(
    (baseUrl) =>
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'Mock',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-test',
          model: 'mock',
          supportsVision: false,
          temperature: 0.2,
        }),
      ),
    MOCK_API_BASE,
  )
  const responses: any[] = []
  await page.route(MOCK_CHAT_URL, async (route) => {
    const {messages,tools} = route.request().postDataJSON()
    const last=messages.find((m:any)=>m.tool_call_id==="step"+responses.length)
    const ids=messages.flatMap((m:any)=>m.tool_calls?.map((c:any)=>c.id)??[])
    expect(messages.filter((m:any)=>m.role==='tool').map((m:any)=>m.tool_call_id)).toEqual(ids)
    expect(messages.some((m:any)=>m.content==='分段读取并连接')).toBeTruthy()
    expect(ids.length).toBeLessThanOrEqual(10)
    if(last)responses.push(JSON.parse(last.content))
    const id=responses[0]?.data?.pathId
    const call=!tools?.length?undefined:[
      ['create_line_with_stations',{name:'原线',color:'#336699',stations:Array.from({length:20},(_,i)=>({name:'沿线'+i,position:[100+i*100,300]}))}],
      ...Array.from({length:20},(_,offset)=>['query_line',{pathId:id,offset,limit:1}]),
      ['connect_stations',{from:'沿线0站',to:'沿线19站',name:'快线',color:'#ff7766'}],
      ...Array.from({length:8},()=>['query_line',{pathId:-1}])
    ][responses.length]
    const delta = call
      ? {
          tool_calls: [
            {
              index: 0,
              id: 'step' + responses.length,
              function: { name: call[0], arguments: JSON.stringify(call[1]) },
            },
          ],
        }
      : { content: '成图完成' }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }]),
    })
  })
  await start(page)
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('分段读取并连接')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('成图完成', { timeout: 15000 })
  expect(responses).toHaveLength(26)
  for(let i=0;i<20;i++){
    const data=responses[i+1].data
    expect(data.nodes).toMatchObject([{name:'沿线'+i,i}])
    expect(data.stationCount).toBe(20)
    expect(data.nextOffset).toBe(i===19?undefined:i+1)
  }
  expect(responses[21]).toMatchObject({ok:true,data:{layout:{backtracks:[]}}})
  expect(responses[21].data.stops.at(-1).name).toBe('沿线19')
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('快线')
  await expect(page.locator('.content-panel')).not.toContainText('原线')
})

test('AI panel: spatial analysis, parallel corridor, path vertex editing, layer mgmt, schema guard, cross-turn memory and safe revert', async ({
  page,
}) => {
  await page.addInitScript(
    (baseUrl) =>
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'Mock',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-test',
          model: 'mock',
          supportsVision: false,
          temperature: 0.2,
        }),
      ),
    MOCK_API_BASE,
  )

  const turn1Results: any[] = []
  let turn2SawPathId = false
  let turn = 1
  let turn2Done = false

  await page.route(MOCK_CHAT_URL, async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; content: string }> }
    if (turn === 1) {
      const last = body.messages.at(-1)
      if (last?.role === 'tool') turn1Results.push(JSON.parse(last.content))
      const basePathId = turn1Results[2]?.data?.pathId
      const baseNodeIds = turn1Results[2]?.data?.nodeIds as number[] | undefined
      const parallelPathId = turn1Results[3]?.data?.pathId
      const calls: Array<[string, Record<string, unknown>]> = [
        ['analyze_canvas_space', {}],
        ['manage_layers', { action: 'create', name: '规划图层' }],
        [
          'create_line_with_stations',
          {
            name: '干线A',
            color: '#1e88e5',
            stations: [
              { name: '甲站', position: [100, 100] },
              '乙站',
              '丙站',
              { name: '丁站', position: [640, 100] },
            ],
          },
        ],
        [
          'create_parallel_corridor',
          {
            referencePathId: basePathId,
            name: '平行线B',
            color: '#43a047',
            fromStation: '甲站',
            toStation: '丙站',
            tailExtensions: ['东延站'],
          },
        ],
        [
          'connect_stations',
          {
            from: baseNodeIds?.[0],
            to: '丁站',
            via: baseNodeIds ? [baseNodeIds[1]] : undefined,
            name: '预览快线',
            color: '#ff5722',
            preview: true,
          },
        ],
        ['edit_path_structure', { action: 'removeVertex', pathId: parallelPathId, vertexIndex: 3 }],
        [
          'edit_path_structure',
          {
            action: 'replaceSegment',
            pathId: basePathId,
            startIndex: 1,
            endIndex: 2,
            stations: [
              { name: '新乙站', position: [280, 100] },
              { name: '新丙站', position: [460, 100] },
            ],
          },
        ],
        [
          'update_objects',
          { updates: [{ collection: 'paths', id: basePathId, fields: { nonexistentField: 123 } }] },
        ],
      ]
      const call = calls[turn1Results.length]
      const delta = call
        ? {
            tool_calls: [
              { index: 0, id: 't1_' + turn1Results.length, function: { name: call[0], arguments: JSON.stringify(call[1]) } },
            ],
          }
        : { content: '第一轮完成' }
      await route.fulfill({
        contentType: 'text/event-stream',
        body: sseChunks([{ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }]),
      })
      return
    }

    // Turn 2: verify compact entity memory from Turn 1 is present in assistant history
    const basePathId = turn1Results[2]?.data?.pathId
    if (body.messages.some((m) => m.role === 'assistant' && String(m.content).includes(`"pathId":${basePathId}`))) {
      turn2SawPathId = true
    }
    const last = body.messages.at(-1)
    if (last?.role === 'tool') turn2Done = true
    const delta = !turn2Done
      ? {
          tool_calls: [
            {
              index: 0,
              id: 't2_0',
              function: {
                name: 'update_objects',
                arguments: JSON.stringify({ updates: [{ collection: 'paths', id: basePathId, fields: { name: '干线A改' } }] }),
              },
            },
          ],
        }
      : { content: '第二轮完成' }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: !turn2Done ? 'tool_calls' : 'stop' }] }]),
    })
  })

  await start(page)
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('分析画布并构建平行走廊与局部改线')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('第一轮完成', { timeout: 15000 })

  expect(turn1Results[0]).toMatchObject({ ok: true, data: { recommendedSpacing: expect.any(Number) } })
  expect(turn1Results[1]).toMatchObject({ ok: true, data: { name: '规划图层', active: true } })
  expect(turn1Results[2]).toMatchObject({ ok: true, data: { stationCount: 4 } })
  expect(turn1Results[3]).toMatchObject({ ok: true, data: { clusters: 3, stationCount: 4 } })
  expect(turn1Results[4]).toMatchObject({ ok: true, data: { preview: true } })
  expect(turn1Results[5]).toMatchObject({ ok: true, data: { vertexCount: 3 } })
  expect(turn1Results[6]).toMatchObject({ ok: true, data: { insertedNodeIds: expect.any(Array) } })
  expect(turn1Results[7]).toMatchObject({ ok: false, error: expect.stringContaining('not supported on paths') })

  // Turn 2 mutates the canvas; Turn 1 revert button must become disabled ("画布已变更")
  turn = 2
  await expect(page.getByTestId('ai-send-btn')).toBeVisible()
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('把刚才的干线改个名字')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('第二轮完成', { timeout: 15000 })
  expect(turn2SawPathId).toBe(true)

  const revertButtons = page.getByTestId('ai-revert-turn')
  await expect(revertButtons).toHaveCount(2)
  await expect(revertButtons.nth(0)).toBeDisabled()
  await expect(revertButtons.nth(0)).toContainText('画布已变更')
  await expect(revertButtons.nth(1)).toBeEnabled()

  // Reverting turn 2 restores revision so turn 1 becomes safely revertable again
  await revertButtons.nth(1).click()
  await expect(revertButtons.nth(1)).toContainText('已撤销本轮修改')
  await expect(revertButtons.nth(0)).toBeEnabled()
})

async function scriptedTask(
  page: Page,
  prompt: string,
  script: (index: number, body: any) => Promise<[string, unknown] | undefined>,
) {
  await page.addInitScript(
    (baseUrl) =>
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'mock',
          name: 'Mock',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'test',
          model: 'mock',
          supportsVision: false,
        }),
      ),
    MOCK_API_BASE,
  )
  let n = 0
  await page.route(MOCK_CHAT_URL, async (route) => {
    const call = await script(n++, route.request().postDataJSON())
    const delta = call
      ? { tool_calls: [{ index: 0, id: 'call' + n, function: { name: call[0], arguments: JSON.stringify(call[1]) } }] }
      : { content: '已完成' }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }]),
    })
  })
  await start(page)
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill(prompt)
  await page.getByTestId('ai-send-btn').click()
}

const sampleLine = {
  name: '回归线',
  stations: [
    { name: '甲站', position: [100, 100] },
    { name: '乙站', position: [500, 100] },
  ],
}

for (const choice of ['继续执行', '中止', '确认期间修改', '最后一次写入后修改']) {
  test('AI ownership guard ' + choice, async ({ page }) => {
    const undo = page.locator('.history-controls').getByRole('button', { name: '撤销', exact: true })
    await scriptedTask(page, '编辑测试', async (i, body) => {
      if (i === 0) return ['create_line_with_stations', sampleLine]
      if (i === 1) {
        if (choice === '确认期间修改')
          return [
            'delete_objects',
            { targets: [{ collection: 'paths', id: JSON.parse(body.messages.at(-1).content).data.pathId }] },
          ]
        await undo.click()
        await expect(page.locator('.content-panel')).not.toContainText('回归线')
        if (choice !== '最后一次写入后修改')
          return ['create_annotations', { items: [{ text: '新增标注', position: [100, 100] }] }]
      }
    })
    if (choice === '确认期间修改') {
      await expect(page.getByTestId('ai-confirm-gate')).toBeVisible()
      await undo.click()
      await expect(page.locator('.content-panel')).not.toContainText('回归线')
      await page.getByTestId('ai-confirm-approve').click()
      await expect(page.getByTestId('ai-msg-assistant')).toContainText('Confirmation expired')
    } else if (choice !== '最后一次写入后修改') {
      await page.getByTestId('ai-conflict-gate').getByRole('button', { name: choice }).click()
    }
    await expect(page.getByTestId('ai-revert-turn')).toBeDisabled()
    await expect(undo).toBeEnabled()
  })
}

test('AI verifies unmet goals and stops retrying after two requests', async ({ page }) => {
  let requests = 0
  await scriptedTask(page, '画两条线路', async (i) => {
    requests++
    if (i === 0) return ['plan_task', { steps: ['创建线路'], lines: [{ name: '回归线' }, { name: '缺失线' }] }]
    if (i === 1) return ['create_line_with_stations', sampleLine]
  })
  await expect(page.getByTestId('ai-report')).toContainText('缺少目标线路')
  await expect(page.getByTestId('ai-report')).toContainText('线路数量不符')
  expect(requests).toBe(5)
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('回归线')
})

test('AI records net changes and checks actual line goals after repair', async ({ page }) => {
  await scriptedTask(page, '画一条线路', async (i, body) => {
    if (i === 0) return ['plan_task', { steps: ['画线'], lines: [{ name: '回归线', stations: ['甲站', '乙站'] }] }]
    if (i === 2) return ['create_line_with_stations', sampleLine]
    if (i === 3) return ['get_task_diff', {}]
    if (i === 4) expect(JSON.parse(body.messages.at(-1).content).data.total).toBe(3)
  })
  await expect(page.getByTestId('ai-report')).toContainText('已通过所列检查')
  await expect(page.getByTestId('ai-report')).toContainText('新增 1 条线路 · 2 个车站')
})

test('AI prevents edits to protected objects and preserves selection context', async ({ page }) => {
  let pathId = 0
  await scriptedTask(page, '保护原线路', async (i, body) => {
    if (i === 0) return ['get_map_summary', {}]
    if (i === 1) {
      pathId = JSON.parse(body.messages.at(-1).content).data.paths[0].id
      return ['plan_task', { steps: ['保留原线路'], protected: [{ collection: 'paths', id: pathId }] }]
    }
    if (i === 2)
      return ['update_objects', { updates: [{ collection: 'paths', id: pathId, fields: { name: '越权操作' } }] }]
  })
  await expect(page.getByTestId('ai-report')).toContainText('操作未完成')
  await expect(page.getByTestId('ai-revert-turn')).toHaveCount(0)
  await expect(page.locator('.content-panel')).not.toContainText('越权操作')
})

test('AI reports an unsupported completion claim without any write', async ({ page }) => {
  await scriptedTask(page, '帮我创建一条线路', async () => undefined)
  await expect(page.getByTestId('ai-report')).toContainText('未检测到地图修改')
  await expect(page.getByTestId('ai-report')).toContainText('检查未通过')
  await expect(page.getByTestId('ai-revert-turn')).toHaveCount(0)
})

test('AI deletes only after preview and reverses the entire edit group', async ({ page }) => {
  await scriptedTask(page, '删除示范线', async (i, body) => {
    if (i === 0) return ['get_map_summary', {}]
    if (i === 1)
      return [
        'delete_objects',
        { targets: [{ collection: 'paths', id: JSON.parse(body.messages.at(-1).content).data.paths[0].id }] },
      ]
  })
  await expect(page.getByTestId('ai-confirm-gate').locator('svg[height="120"]')).toBeVisible()
  await expect(page.locator('.content-panel')).toContainText('新线路')
  await page.getByTestId('ai-confirm-approve').click()
  await expect(page.getByTestId('ai-report')).toContainText('删除 6')
  await expect(page.locator('.content-panel')).not.toContainText('新线路')
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).toContainText('新线路')
})

test('AI confines a named ID edit to its explicit scope', async ({ page }) => {
  await scriptedTask(page, '仅将 @nodes:1 改名', async (i, body) => {
    if (i === 0) return ['get_map_summary', {}]
    if (i === 1) {
      const id = JSON.parse(body.messages.at(-1).content).data.paths[0].id
      return ['update_objects', { updates: [{ collection: 'paths', id, fields: { name: '错误线路' } }] }]
    }
  })
  await expect(page.getByTestId('ai-report')).toContainText('操作未完成')
  await expect(page.getByTestId('ai-revert-turn')).toHaveCount(0)
  await expect(page.locator('.content-panel')).not.toContainText('错误线路')
})

test('AI can revise remaining plan steps while retaining original constraints', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('railx.developerMode', '1'))
  await scriptedTask(page, '画一条线路', async (i, body) => {
    if (i === 0) return ['plan_task', { steps: ['分析', '画线'], lines: [{ name: '回归线' }] }]
    if (i === 1) return ['get_task_diff', { completedSteps: 1, remainingSteps: ['绘制两站', '验收'] }]
    if (i === 2) {
      expect(JSON.parse(body.messages.at(-1).content).data).toMatchObject({
        plan: ['分析', '绘制两站', '验收'], completedSteps: 1, goals: [{ name: '回归线' }],
      })
      return ['create_line_with_stations', sampleLine]
    }
  })
  await expect(page.getByTestId('ai-report')).toContainText('已通过所列检查')
  const report = page.getByTestId('ai-report')
  await report.getByRole('button', { name: /任务计划/ }).press('Enter')
  await expect(report.getByText('绘制两站', { exact: true })).toBeVisible()
})

test('AI read-only requests cannot dispatch writes even if returned by the provider', async ({page}) => {
  let offered:string[] = []
  await scriptedTask(page,'只给建议，不要修改地图',async(i,body)=>{
    if (i===0) {
      offered=body.tools.map((t:any)=>t.function.name)
      return ['create_line_with_stations',sampleLine]
    }
  })
  await expect(page.getByTestId('ai-msg-assistant')).toContainText('已完成')
  expect(offered).toContain('preview_network')
  expect(offered).not.toContain('create_line_with_stations')
  await expect(page.locator('.content-panel')).not.toContainText('回归线')
  await expect(page.getByTestId('ai-revert-turn')).toHaveCount(0)
})

test('AI previews a scheme and uses it as an editable draft without writing', async ({page}) => {
  await scriptedTask(page,'只给建议',async i=>i===0 ? ['preview_network',{title:'横向方案',lines:[sampleLine]}] : undefined)
  const choose=page.getByRole('button',{name:'将方案填入输入框'})
  await expect(choose).toBeEnabled()
  await expect(page.getByTestId('ai-panel').locator('svg[height="120"]')).toBeVisible()
  await choose.click()
  await expect(page.getByTestId('ai-prompt-input').locator('textarea')).toHaveValue(/回归线/)
  await expect(page.locator('.content-panel')).not.toContainText('回归线')
})

test('AI rolls back a non-improving repair while preserving the original line',async({page})=>{
  await scriptedTask(page,'画两条线路',async i=>{
    if(i===0) return ['create_line_with_stations',sampleLine]
    if(i===2) return ['create_annotations',{items:[{text:'无关修复',position:[900,900]}]}]
  })
  await expect(page.getByTestId('ai-report')).toContainText('线路数量不符')
  await expect(page.getByTestId('ai-report')).toContainText('新增 1 条线路 · 2 个车站')
  await expect(page.locator('.content-panel')).toContainText('回归线')
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('回归线')
})

test('AI retries a truncated call once without executing the discarded edit',async({page})=>{
 let n=0
 await page.addInitScript((baseUrl)=>localStorage.setItem('railx.ai.config.v1',JSON.stringify({id:'mock',baseUrl,apiKey:'test',model:'mock',supportsVision:false})),MOCK_API_BASE)
 await page.route(MOCK_CHAT_URL,async route=>{
   const first=++n===1
   const delta=first?{tool_calls:[{index:0,id:'partial',function:{name:'create_line_with_stations',arguments:JSON.stringify(sampleLine)}}]}:{content:'重新规划'}
   await route.fulfill({contentType:'text/event-stream',body:sseChunks([{choices:[{delta,finish_reason:first?'length':'stop'}]}])})
 })
 await start(page)
 await openAiPanel(page)
 const input=page.getByTestId('ai-prompt-input').locator('textarea')
 await input.fill('绘制示意图')
 await input.press('Enter')
 await expect(page.getByTestId('ai-msg-assistant')).toContainText('重新规划')
 expect(n).toBe(2)
 await expect(page.locator('.content-panel')).not.toContainText('回归线')
})

test('AI reflows connected routes only after preview and reverts them together', async ({ page }) => {
  let moved = false
  await scriptedTask(page, '重排两条示范线路', async (i, body) => {
    if (i === 0)
      return ['create_lines_batch', {lines: [sampleLine, {name:'支线', stations:[
        {name:'乙站',position:[500,100]}, {name:'丙站',position:[500,500]},
      ]}]}]
    if (i === 1) {
      const [first, second] = JSON.parse(body.messages.at(-1).content).data.lines
      return ['reflow_network', {routes: [
        {pathId:first.pathId, anchors:[[0,100,100],[1,700,100]]},
        {pathId:second.pathId, anchors:[[0,700,100],[1,700,700]]},
      ]}]
    }
    if (i === 2) moved = JSON.parse(body.messages.at(-1).content).ok
  })
  await expect(page.getByTestId('ai-confirm-gate').locator('svg[height="120"]')).toBeVisible()
  expect(moved).toBe(false)
  await page.getByTestId('ai-confirm-approve').click()
  await expect(page.getByTestId('ai-report')).toBeVisible()
  expect(moved).toBe(true)
  await page.getByTestId('ai-revert-turn').click()
  await expect(page.locator('.content-panel')).not.toContainText('回归线')
  await expect(page.locator('.content-panel')).not.toContainText('支线')
})

async function replayNetwork(page: Page, lines: SolverLineInput[], prompt: string) {
  await page.addInitScript(
    (baseUrl) =>
      localStorage.setItem(
        'railx.ai.config.v1',
        JSON.stringify({
          id: 'openai',
          name: 'Mock',
          protocol: 'openai-compatible',
          baseUrl,
          apiKey: 'sk-test',
          model: 'mock',
          supportsVision: true,
          temperature: 0.2,
        }),
      ),
    MOCK_API_BASE,
  )
  let png: Buffer | undefined
  const results: any[] = []
  await page.route(MOCK_CHAT_URL, async (route) => {
    const messages = route.request().postDataJSON().messages
    const last = messages.findLast((m: any) => m.role === 'tool')
    if (!results.length && last) {
      const url = messages.at(-1).content.find((item: any) => item.image_url)?.image_url.url
      if (url?.startsWith('data:image/png;base64,')) png = Buffer.from(url.split(',')[1], 'base64')
    }
    if (last?.role === 'tool') results.push(JSON.parse(last.content))
    const call = [
      ['solve_network_layout', { lines }],
      ['optimize_network', { pathIds: results[0]?.data?.pathIds, mode: 'labels' }],
    ][results.length]
    const delta = call
      ? {
          tool_calls: [
            {
              index: 0,
              id: 'grid' + results.length,
              function: { name: call[0], arguments: JSON.stringify(call[1]) },
            },
          ],
        }
      : { content: '排版回放完成' }
    await route.fulfill({
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }]),
    })
  })
  await start(page)
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill(prompt)
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('排版回放完成', { timeout: 20000 })
  expect(results.filter((r) => !r.ok)).toEqual([])
  expect(results[0].data.visualReviewAttached).toBe(true)
  expect(results[0].data.reviewIncludesLabels).toBe(true)
  expect(results[1].data.after.labelConflicts).toBe(0)
  await page.getByTestId('ai-revert-turn').click()
  expect(png).toBeDefined()
  return { data: results[0].data, png: png! }
}

for (const n of [4, 7])
  test('cartography: AI creates an ordered grid, audits SDK outlines and reverts the turn ' + n, async ({ page }) => {
    const lines: SolverLineInput[] = Array.from({ length: n * 2 }, (_, i) => ({
      name: '排版测试' + i,
      orientation: i < n ? 'E-W' : 'N-S',
      stations: Array.from({ length: n + 2 }, (_, j) =>
        j === 0 || j === n + 1 ? '端' + i + '-' + j : i < n ? '站' + i + '-' + (j - 1) : '站' + (j - 1) + '-' + (i - n),
      ),
    }))
    const { data } = await replayNetwork(page, lines, '画' + 2 * n + '条线路，每条' + (n + 2) + '站，组成棋盘路网')
    expect(data.layout).toMatchObject({
      labelsChecked: n * n + 4 * n,
      issueCount: 0,
      aesthetics: { bends: 0, stationCollisions: 0, nonTransferCrossings: 0 },
    })
    await expect(page.locator('.content-panel')).not.toContainText('排版测试0')
  })

for (const city of ['beijing', 'chengdu', 'london']) {
  test('cartography: city SDK review ' + city, async ({ page }, info) => {
    const source = '../Examples/rmp_projects/' + city + '.json'
    test.skip(!existsSync(source), 'Optional RMP sample missing')
    const input: SolverLineInput[] = JSON.parse(
      execFileSync('python3', ['scripts/network-input.py', source], { encoding: 'utf8' }),
    ).lines
    const lines = input.sort((a, b) => b.stations.length - a.stations.length).slice(0, 6)
    const { data, png } = await replayNetwork(page, lines, '画6条地铁线路，保留给定站位')
    await info.attach(city + '-sdk.png', { body: png, contentType: 'image/png' })
    expect(Math.max(png.readUInt32BE(16), png.readUInt32BE(20))).toBe(1280)
    expect(data.layout).toMatchObject({
      issueCount: 0,
      aesthetics: { stationCollisions: 0, overlaps: 0, backtracks: 0 },
    })
  })
}

for (const developer of [false, true]) {
  test(`AI activity list respects developer mode (${developer})`, async ({ page }) => {
    await page.addInitScript((dev) => {
      localStorage.setItem('railx.developerMode', dev ? '1' : '0')
      const get = Storage.prototype.getItem
      Storage.prototype.getItem = function (key) {
        if (!key.startsWith('railx.ai.history.v1:')) return get.call(this, key)
        return JSON.stringify([{
          id: 'reply', role: 'assistant', content: '完成', createdAt: Date.now(),
          turn: { undoSteps: 1, report: {
            outcome: 'partial', checks: 5, repairs: 2, rolledBack: 1, changes: [], plan: ['绘制线路'],
            totals: { added: 9, modified: 0, deleted: 0 }, addedMapObjects: { lines: 1, stations: 8 },
            issues: [{ reason: '站序不符' }], quality: { aestheticScore: 90, aestheticGrade: 'A' },
          } },
          error: { code: 'RATE_LIMIT', status: 429, message: 'raw provider error' },
          toolCalls: ['read_map', 'run_map_script', 'inspect_label_layout', 'capture_viewport', 'run_map_script'].map((name, i) => ({
            id: String(i), name, status: i === 2 ? 'error' : 'success', mutates: i === 1,
            summary: name, arguments: { code: 'debug-only', summary: i === 1 ? '调整站距' : 'run_map_script()' },
          })),
        }])
      }
    }, developer)
    await start(page)
    await openAiPanel(page)
    const report = page.getByTestId('ai-report')
    await expect(report).toContainText('站序不符')
    const error = page.getByTestId('ai-error-alert')
    await expect(error).toContainText('请求过于频繁')
    if (developer) {
      await expect(report).toContainText('自动修复尝试')
      await error.getByText('技术详情').click()
      await expect(error).toContainText('raw provider error')
    } else {
      await expect(report).toContainText('新增 1 条线路 · 8 个车站')
      await expect(report).not.toContainText(/自动修复尝试|制图评分|项检查|已撤销未改善/)
      await expect(error).not.toContainText(/raw provider error|429|技术详情/)
    }
    const group = page.locator('.ai-tool-group')
    await group.getByText(developer ? '已执行工具' : '操作记录', { exact: true }).click()
    if (developer) {
      const script = group.locator('.ai-tool-accordion').nth(1)
      await script.getByText('run_map_script').first().click()
      await expect(script.locator('pre')).toContainText('debug-only')
    } else {
      await expect(group.locator('li')).toHaveText(['读取地图已完成', '调整站距已完成', '检查标签布局失败', '截取当前视图已完成', '编辑地图已完成'])
      await expect(group.locator('pre, .ai-tool-accordion')).toHaveCount(0)
      await expect(group).not.toContainText('run_map_script')
    }
  })
}

test('Kimi sampling and tool replay ignore saved temperature', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.developerMode', '1')
    localStorage.setItem('railx.ai.config.v1', JSON.stringify({
      id: 'custom', baseUrl: 'https://gateway.railab.test/v1', apiKey: 'mock',
      model: 'moonshotai/Kimi-K3:free', temperature: 1.8, supportsVision: false,
    }))
  })
  const requests: Array<Record<string, any>> = []
  await page.route('https://gateway.railab.test/v1/chat/completions', async route => {
    requests.push(route.request().postDataJSON())
    const chunks = requests.length === 2 ? [
      { choices: [{ delta: { reasoning_content: 'mock-' } }] },
      { choices: [{ delta: { reasoning_content: 'trace', tool_calls: [
        { index: 0, id: 'read', function: { name: 'read_map', arguments: '{"action":"summary"}' } },
      ] }, finish_reason: 'tool_calls' }] },
    ] : [{ choices: [{ delta: { content: 'OK' }, finish_reason: 'stop' }] }]
    await route.fulfill({ contentType: 'text/event-stream', body: sseChunks(chunks) })
  })
  await start(page)
  await openAiPanel(page)
  const panel = page.getByTestId('ai-panel')
  await expect(panel.locator('.ai-context-bar .ai-model-badge.vl-tag.shape-rect.sz-sm')).toHaveText('moonshotai/Kimi-K3:free')
  await expect(panel.locator('.panel-heading .ai-model-badge')).toHaveCount(0)
  await expect(panel.locator('.ai-context-bar')).not.toContainText('已选对象')
  await page.getByTestId('ai-open-settings').click()
  await expect(page.getByTestId('ai-model')).toBeVisible()
  await expect(page.getByTestId('ai-temperature')).toHaveCount(0)
  await page.getByTestId('ai-test-btn').click()
  await expect(page.getByTestId('ai-test-result')).toContainText('连接成功')
  await page.getByTestId('ai-save-config-btn').click()
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('请检查地图')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('OK')
  expect(requests).toHaveLength(3)
  for (const request of requests) {
    expect(request.model).toBe('moonshotai/Kimi-K3:free')
    expect(request).not.toHaveProperty('temperature')
  }
  expect(requests[0].reasoning_effort).toBe('low')
  expect(requests[0]).not.toHaveProperty('tools')
  expect(requests[1].tools.length).toBeGreaterThan(0)
  expect(requests[1]).not.toHaveProperty('reasoning_effort')
  expect(requests[2].messages.at(-2).reasoning_content).toBe('mock-trace')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('mock-trace')
})
