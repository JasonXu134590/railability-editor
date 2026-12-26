import { expect, test, type Page } from '@playwright/test'

const MOCK_API_BASE = 'https://mock-ai.railab.test/v1'
const MOCK_CHAT_URL = `${MOCK_API_BASE}/chat/completions`

function sseChunks(payloads: unknown[]): string {
  return [...payloads.map((item) => `data: ${JSON.stringify(item)}\n\n`), 'data: [DONE]\n\n'].join('')
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('railx.ai.guideSeen.v1', '1')
    localStorage.setItem('railx.tutorialSeen', '1')
  })
})

async function openAiPanel(page: Page) {
  await expect(page.locator('.stage-bottom-bar')).toBeVisible()
  await expect(page.locator('.stage-message')).toHaveCount(0)

  const toggle = page.locator('[data-guide="ai"]')
  await expect(page.locator('[data-editor-tool]').first()).toBeEnabled()
  await expect(async () => {
    if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 900 })
  }).toPass({ timeout: 6000 })
  await expect(page.getByTestId('ai-panel')).toBeVisible()
}

async function openAndConfigureAi(page: Page, label: string) {
  await page.goto('/')
  await openAiPanel(page)
  await page.getByTestId('ai-panel').getByRole('button', { name: '配置 AI 源' }).press('Enter')
  await page.getByTestId('ai-base-url').locator('input').fill(MOCK_API_BASE)
  await page.getByTestId('ai-api-key').locator('input').fill('sk-test-key')
  await page.getByTestId('ai-model').locator('input').fill('mock-vision-model')
  const permission = page.getByRole('combobox', { name: 'AI 操作权限' })
  await expect(permission).toBeVisible()
  if (label !== '宽松') {
    await permission.click()
    await page.getByRole('option', { name: new RegExp('^' + label) }).click()
  }
  await page.getByTestId('ai-test-btn').click()
  await expect(page.getByTestId('ai-test-result')).toContainText('连接成功')
  await page.getByTestId('ai-save-config-btn').click()
}

for (const [permission, label] of [
  ['relaxed', '宽松'],
  ['strict', '严格'],
  ['free', '自由'],
] as const) {
  test(`run_map_script: ${permission} permissions, rollback on error, and revert`, async ({ page }) => {
    test.setTimeout(45000)
    const developer = permission === 'strict'
    await page.addInitScript((dev) => localStorage.setItem('railx.developerMode', dev ? '1' : '0'), developer)
    let step = 0
    let offeredTools: string[] = []
    let scriptToolResult: Record<string, unknown> | undefined
    let failedScriptResult: Record<string, unknown> | undefined
    let readSummaryResult: Record<string, unknown> | undefined

    await page.route(MOCK_CHAT_URL, async (route) => {
      expect(route.request().headers().authorization).toBe('Bearer sk-test-key')
      const body = route.request().postDataJSON() as {
        messages: Array<{ role: string; content: unknown }>
        tools?: Array<{ function?: { name?: string } }>
      }

      if (body.messages.length === 1 && body.messages[0].content === 'Reply with OK.') {
        await route.fulfill({
          status: 200,
          contentType: 'text/event-stream',
          body: sseChunks([{ choices: [{ delta: { content: 'OK' }, finish_reason: 'stop' }] }]),
        })
        return
      }

      if (step === 0) {
        offeredTools = (body.tools ?? []).map((t) => t.function?.name || '')
        step++
        // Step 1: test atomic rollback when a script throws midway
        const badArgs = JSON.stringify({
          summary: 'Test rollback on error',
          code: `
          const first = await map.createLine({
            name: "临时失败线",
            color: "#ff0000",
            stations: [{ name: "甲", position: [0, 0] }, { name: "乙", position: [200, 0] }],
          });
          const second = await map.createLine({
            name: "平行线", color: "#00ff00",
            stations: [{name:"甲",position:[0,32]}, {name:"乙",position:[200,32]}],
          });
          const a = first.nodeIds[0], b = second.nodeIds[0];
          if (a === b) throw Error("Parallel platforms merged");
          const c = (await map.createStation({name:"甲",position:[0,64]})).id;
          await map.update("paths", first.pathId, {geometry:{kind:"polyline",corner:42}});
          await map.updateMany([
            {collection:"paths",id:second.pathId,fields:{nodeIds:[c,second.nodeIds[1]]}},
            {collection:"paths",id:second.pathId,fields:{geometry:{kind:"polyline",corner:24}}},
          ]);
          const updated = await map.get("paths",second.pathId);
          if (updated.nodeIds[0] !== c || updated.geometry.corner !== 24) throw Error("Path edit lost");
          await map.createInterchange([a,b],4);
          await map.createInterchange([a,c],4);
          await map.createInterchange([a,b],4);
          const links = (await map.list("interchanges")).filter(l=>l.nodeIds.includes(a));
          if (links.length !== 1 || links[0].nodeIds.length !== 3) throw Error("Cluster extension failed");
          throw new Error("Simulated failure");
        `,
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
                      { index: 0, id: 'call_fail', function: { name: 'run_map_script', arguments: badArgs } },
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

      if (step === 1) {
        const lastTool = body.messages[body.messages.length - 1]
        failedScriptResult = JSON.parse(String(lastTool.content))
        step++
        // Step 2: create a clean ring + cross-town line + title + resolveLabels
        const drawArgs = JSON.stringify({
          summary: '绘制环线与东西干线',
          code: `
          await map.clearDefaultSample();
          const pts = helpers.polygonRing(0, 0, 360, 260, 6, 0.28);
          const names = ["北门", "东门", "东南", "南门", "西南", "西门"];
          const ring = await map.createLine({
            name: "环线",
            color: "#006098",
            closed: true,
            corner: 32,
            stations: names.map((name, i) => ({ name, position: pts[i] })),
          });
          const cross = await map.createLine({
            name: "东西线",
            color: "#c23a30",
            corner: 32,
            stations: [
              { name: "西郊", position: [-620, 0] },
              { name: "西门" },
              { name: "市中心", position: [0, 0] },
              { name: "东门" },
              { name: "东郊", position: [620, 0] },
            ],
          });
          const title = await map.createAnnotation({ text: "测试线网", position: [-100, -380], fontSize: 36, color:"#2167ab" });
          if (title.style.color !== "#2167ab" || title.style.size !== 1.2) throw Error("Incorrect text style");
          if (typeof fetch !== "undefined" || typeof localStorage !== "undefined" || typeof postMessage !== "undefined" || typeof document !== "undefined") throw Error("Browser API exposed");
          if (await map.clearDefaultSample()) throw Error("Removed user content");
          const id = cross.nodeIds[2];
          await map.updateMany([{collection:"nodes",id,fields:{position:[10,10],labelOffset:[22,0],noLeader:true}}]);
          const check = await map.get("nodes",id);
          if (check.position[0] !== 10 || check.labelOffset[0] !== 22 || !check.noLeader) throw Error("Node edits lost");
          await helpers.resolveLabels();
          await map.fitView(60);
          return { ringId: ring.pathId, crossId: cross.pathId };
        `,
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
                      { index: 0, id: 'call_draw', function: { name: 'run_map_script', arguments: drawArgs } },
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

      if (step === 2) {
        const lastTool = body.messages[body.messages.length - 1]
        scriptToolResult = JSON.parse(String(lastTool.content))
        step++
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
                        id: 'call_read',
                        function: { name: 'read_map', arguments: JSON.stringify({ action: 'summary' }) },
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

      const lastTool = body.messages[body.messages.length - 1]
      readSummaryResult = JSON.parse(String(lastTool.content))
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([{ choices: [{ delta: { content: '已完成环线与东西线绘制。' }, finish_reason: 'stop' }] }]),
      })
    })

    await openAndConfigureAi(page, label)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('railx.ai.config.v1')!).permission)).toBe(
      permission,
    )
    expect(await page.evaluate(() => localStorage.getItem('railx.ai.config.v1'))).toContain('sk-test-key')
    await page.reload()
    await openAiPanel(page)
    await expect(page.getByTestId('ai-prompt-input').locator('textarea')).toBeEnabled()

    await page.getByTestId('ai-prompt-input').locator('textarea').fill('画两条线：一条环线和一条东西线')
    await page.evaluate(() => {
      new MutationObserver(() => {
        if (document.querySelector('.stage-error-alert')) document.body.dataset.sawCanvasError = 'yes'
        if (document.querySelector('[data-testid="ai-confirm-gate"]')) document.body.dataset.sawGate = 'yes'
      }).observe(document.body, { subtree: true, childList: true })
    })
    await page.getByTestId('ai-send-btn').click()
    if (permission !== 'free') {
      for (const summary of ['Test rollback on error', '绘制环线与东西干线']) {
        await expect(page.getByTestId('ai-confirm-gate')).toContainText(summary, { timeout: 8000 })
        await expect(page.getByTestId('ai-live-status')).toContainText('等待你的确认')
        if (developer) await page.getByTestId('ai-confirm-approve').press('Enter')
        else await page.getByTestId('ai-confirm-approve').click()
      }
    }
    if (permission === 'strict') {
      await expect(page.getByTestId('ai-confirm-gate')).toContainText('是否允许读取地图数据')
      await page.getByTestId('ai-confirm-approve').click()
    }

    await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('已完成环线与东西线绘制', {
      timeout: 15000,
    })

    expect(await page.locator('body').getAttribute('data-saw-canvas-error')).toBe(developer ? 'yes' : null)
    expect(await page.locator('body').getAttribute('data-saw-gate')).toBe(permission === 'free' ? null : 'yes')

    // 1. Streamlined toolset exposed (4 core tools + 2 task tools = 6 total, no 26-tool bloat)
    expect(offeredTools).toContain('run_map_script')
    expect(offeredTools).toContain('read_map')
    expect(offeredTools).toContain('inspect_label_layout')
    expect(offeredTools).toContain('capture_viewport')
    expect(offeredTools).not.toContain('solve_network_layout')
    expect(offeredTools).not.toContain('create_line_with_stations')
    expect(offeredTools.length).toBeLessThanOrEqual(6)

    // 2. Failed script rolled back cleanly
    expect(failedScriptResult?.ok).toBe(false)
    expect(String(failedScriptResult?.error)).toContain('Simulated failure')

    // 3. Successful script created both lines, annotation, and returned structured result
    expect(scriptToolResult?.ok).toBe(true)
    const drawData = scriptToolResult?.data as {
      created: { paths: number; annotations: number }
      result: { ringId: number; crossId: number }
    }
    expect(drawData.created.paths).toBe(2)
    expect(drawData.created.annotations).toBe(1)
    expect(drawData.result.ringId).toBeGreaterThan(0)
    expect(drawData.result.crossId).toBeGreaterThan(0)

    // 4. read_map summary confirms failed line was NOT persisted and only the 2 new lines exist
    expect(readSummaryResult?.ok).toBe(true)
    const summaryData = readSummaryResult?.data as {
      paths: Array<{ name: string; closed: boolean }>
    }
    expect(summaryData.paths.map((p) => p.name).sort()).toEqual(['东西线', '环线'])
    expect(summaryData.paths.find((p) => p.name === '环线')?.closed).toBe(true)

    // 5. Revert button undoes the entire turn
    const revertBtn = page.getByTestId('ai-revert-turn')
    await expect(revertBtn).toBeVisible()
    await revertBtn.click()
    await expect(revertBtn).toContainText('已撤销本轮修改')
  })
}

test('strict mode refuses a read without returning any map data', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'railx.ai.config.v1',
      JSON.stringify({
        id: 'custom',
        baseUrl: 'https://mock-ai.railab.test/v1',
        apiKey: 'sk-test-key',
        model: 'mock',
        permission: 'strict',
      }),
    )
  })
  let result: unknown
  await page.route(MOCK_CHAT_URL, async (route) => {
    const last = route.request().postDataJSON().messages.at(-1)
    if (last.role === 'tool') result = JSON.parse(last.content)
    const choice = result
      ? { delta: { content: '读取已取消。' }, finish_reason: 'stop' }
      : {
          delta: {
            tool_calls: [{ index: 0, id: 'read', function: { name: 'read_map', arguments: '{"action":"summary"}' } }],
          },
          finish_reason: 'tool_calls',
        }
    await route.fulfill({ status: 200, contentType: 'text/event-stream', body: sseChunks([{ choices: [choice] }]) })
  })
  await page.goto('/')
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('查看线路列表')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-confirm-gate')).toContainText('是否允许读取地图数据')
  await page.getByTestId('ai-confirm-reject').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('读取已取消')
  expect(result).toEqual({ ok: false, error: 'Operation rejected by user.' })
})

test('run_map_script accepts node objects from createNodes in createPath, honors layerId, and reports invalid nodeIds clearly', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'railx.ai.config.v1',
      JSON.stringify({
        id: 'custom',
        baseUrl: 'https://mock-ai.railab.test/v1',
        apiKey: 'sk-test-key',
        model: 'mock',
        permission: 'free',
      }),
    )
  })
  let step = 0
  let badResult: Record<string, unknown> | undefined
  let okResult: Record<string, unknown> | undefined

  await page.route(MOCK_CHAT_URL, async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; content: unknown }> }
    if (step === 0) {
      step++
      const badArgs = JSON.stringify({
        summary: 'Test invalid nodeIds error message',
        code: `
          await map.createPath({ name: "坏路径", nodeIds: ["oops", {}] });
        `,
      })
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [{ index: 0, id: 'call_bad', function: { name: 'run_map_script', arguments: badArgs } }],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      })
      return
    }
    if (step === 1) {
      badResult = JSON.parse(String(body.messages.at(-1)?.content))
      step++
      const okArgs = JSON.stringify({
        summary: 'Create terrain path from createNodes result and annotation with layerId',
        code: `
          await map.clearDefaultSample();
          const riverNodes = await map.createNodes([
            { position: [-210, -600], station: false, layerId: 0 },
            { position: [-210, 600], station: false, layerId: 0 },
          ]);
          const river = await map.createPath({
            name: "湘江",
            kind: "terrain",
            layerId: 0,
            color: "#CFE7F5",
            width: 3.5,
            geometry: { kind: "auto", corner: 120 },
            nodeIds: riverNodes,
          });
          const [title] = await map.createAnnotations([
            { text: "长沙轨道交通线网图", position: [-100, -400], fontSize: 40, layerId: 2 },
          ]);
          return {
            riverId: river.id,
            riverLayerId: river.mapLayerId,
            riverNodeIds: river.nodeIds,
            titleLayerId: title.mapLayerId,
          };
        `,
      })
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseChunks([
          {
            choices: [
              {
                delta: {
                  tool_calls: [{ index: 0, id: 'call_ok', function: { name: 'run_map_script', arguments: okArgs } }],
                },
                finish_reason: 'tool_calls',
              },
            ],
          },
        ]),
      })
      return
    }
    okResult = JSON.parse(String(body.messages.at(-1)?.content))
    await route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: sseChunks([{ choices: [{ delta: { content: '湘江与标题已创建。' }, finish_reason: 'stop' }] }]),
    })
  })

  await page.goto('/')
  await openAiPanel(page)
  await page.getByTestId('ai-prompt-input').locator('textarea').fill('绘制湘江与标题')
  await page.getByTestId('ai-send-btn').click()
  await expect(page.getByTestId('ai-msg-assistant').last()).toContainText('湘江与标题已创建', { timeout: 15000 })

  expect(badResult?.ok).toBe(false)
  expect(String(badResult?.error)).toContain('createPath')
  expect(String(badResult?.error)).toContain('nodeIds[0]')
  expect(String(badResult?.error)).not.toContain('JSON numbers must be finite')

  expect(okResult?.ok).toBe(true)
  const payload = (okResult?.data as { result: Record<string, unknown> }).result
  expect(payload.riverLayerId).toBe(0)
  expect(payload.titleLayerId).toBe(2)
  expect(Array.isArray(payload.riverNodeIds)).toBe(true)
  expect((payload.riverNodeIds as number[]).length).toBe(2)
})
