import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { NativeProject } from '@railability/editor-sdk'

const live = process.env.RAIL_AI_BENCH === 'live'
const groups = {
  attribute: 5,
  reference: 5,
  line: 5,
  transfer: 8,
  loop: 7,
  layout: 5,
  large: 5,
  followup: 5,
  rollback: 5,
}
const baseUrl = 'https://benchmark.invalid/v1'
type Call = [string, unknown]
function scenario(group: string, i: number) {
  const n = group === 'large' ? 110 : 5
  const nodes = Array.from({ length: n * 3 }, (_, j) => ({
    id: j + 1,
    name: '站' + (j + 1),
    station: true,
    position: [200 * (j % 3), 200 * Math.floor(j / 3)],
  }))
  const paths = Array.from({ length: n }, (_, j) => ({
    id: 501 + j,
    name: '线路' + (j + 1),
    kind: 'rail',
    color: '#007788',
    nodeIds: [j * 3 + 1, j * 3 + 2, j * 3 + 3],
  }))
  const name = group + '-' + i
  const fixture = { schema: 'railx.project', version: 4, metadata: { name }, nodes, paths }
  const id = group === 'large' ? 301 + i : i + 1
  const color = ['#bb3300', '#118833', '#4455aa', '#883388', '#221177'][i % 5]
  const point = (name: string, x: number, y: number) => ({ name, position: [x, y] })
  const stations = [point('西' + i, 0, -600), point('中心' + i, 300, -600), point('东' + i, 600, -600)]
  const prompts: string[] = [],
    calls: Call[] = []
  function update(prompt: string, collection: string, id: number, fields: unknown) {
    prompts.push(prompt)
    calls.push(['update_objects', { updates: [{ collection, id, fields }] }])
  }
  if (group === 'attribute' || group === 'rollback')
    update('把线路' + (i + 1) + '的颜色改成 ' + color, 'paths', 501 + i, { color })
  if (['large', 'reference', 'followup'].includes(group)) {
    update('仅将 ' + (group === 'large' ? '站' + id : '@nodes:' + id) + ' 改名为新站' + i, 'nodes', id, {
      name: '新站' + i,
    })
    if (group === 'followup') update('刚才改名的站再改为终点' + i, 'nodes', id, { name: '终点' + i })
  }
  if (group === 'layout')
    update('仅移动 @nodes:' + id + ' 到 [' + (100 + i * 30) + ',-200]', 'nodes', id, { position: [100 + i * 30, -200] })
  const lines = [{ name: '东西' + i, stations }]
  if (group === 'transfer')
    lines.push({ name: '南北' + i, stations: [point('北' + i, 300, -900), stations[1], point('南' + i, 300, -300)] })
  if (group === 'loop') stations.push(point('东南' + i, 600, -300), point('西南' + i, 0, -300), stations[0])
  if (['line', 'loop', 'transfer'].includes(group)) {
    prompts.push(
      '按给定站序和坐标绘制' +
        (group === 'loop' ? '闭环线路' : group === 'transfer' ? '两条线路，同名站共用同一节点' : '一条线路') +
        JSON.stringify(lines),
    )
    calls.push(['create_lines_batch', { lines }])
  }
  function verify(p: NativeProject) {
    const current = p.paths ?? [],
      actual = p.nodes ?? []
    const byId = new Map(actual.map((n) => [n.id, n]))
    const expected = group === 'transfer' ? 2 : ['loop', 'line'].includes(group) ? 1 : 0
    const ok =
      current.length === n + expected &&
      lines.slice(0, expected).every((l) => {
        const ids = current.find((v) => v.name === l.name)?.nodeIds ?? []
        return (
          ids.length === l.stations.length &&
          ids.every(
            (id, k) =>
              byId.get(id)?.name === l.stations[k].name &&
              String(byId.get(id)?.position) === String(l.stations[k].position),
          ) &&
          (group !== 'loop' || ids[0] === ids.at(-1))
        )
      }) &&
      (group !== 'transfer' ||
        current.find((v) => v.name === lines[0].name)?.nodeIds[1] ===
          current.find((v) => v.name === lines[1].name)?.nodeIds[1])
    return (
      ok &&
      nodes.every((node) => {
        const a = byId.get(node.id)
        const renamed = id === node.id && ['reference', 'large', 'followup'].includes(group)
        const moved = id === node.id && group === 'layout'
        return (
          a?.name === (renamed ? (group === 'followup' ? '终点' : '新站') + i : node.name) &&
          String(a.position) === String(moved ? [100 + i * 30, -200] : node.position)
        )
      }) &&
      paths.every((path) => {
        const a = current.find((v) => v.id === path.id)
        return (
          a?.name === path.name &&
          String(a.nodeIds) === String(path.nodeIds) &&
          a.color?.toLowerCase() === (group === 'attribute' && path.id === 501 + i ? color : path.color)
        )
      })
    )
  }
  return { fixture, prompts, calls, verify }
}

async function readDocument(page: Page) {
  const pending = page.waitForEvent('download')
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
  await page.keyboard.press('Control+s')
  const data = await readFile(await (await pending).path())
  return page.evaluate(
    async (bytes) => {
      const { RailMap }: typeof import('@railability/editor-sdk') = await import(
        new URL('railability/map.js', document.baseURI).href
      )
      const host = document.createElement('div')
      document.body.append(host)
      const reader = await RailMap.create(host, { controls: false, attribution: false })
      try {
        await reader.load(new Uint8Array(bytes))
        return reader.exportProject()
      } finally {
        reader.destroy()
        host.remove()
      }
    },
    [...data],
  )
}

for (const [group, count] of Object.entries(groups))
  for (let i = 0; i < count; i++) {
    test(group + ' ' + i, async ({ page }, info) => {
      const { fixture, prompts, calls, verify } = scenario(group, i)
      const model = live ? process.env.RAIL_AI_MODEL : 'scripted'
      if (!model || (live && !process.env.RAIL_AI_URL)) throw Error('Set RAIL_AI_MODEL and RAIL_AI_URL')
      await page.addInitScript(
        (config) => {
          localStorage.setItem('railx.tutorialSeen', '1')
          localStorage.setItem('railx.ai.guideSeen.v1', '1')
          localStorage.setItem('railx.ai.config.v1', JSON.stringify(config))
        },
        {
          id: 'bench',
          name: 'bench',
          baseUrl,
          apiKey: 'fixture',
          model,
          temperature: 0,
          protocol: 'openai-compatible',
          supportsVision: false,
        },
      )
      let step = 0
      await page.route(baseUrl + '/chat/completions', async (route) => {
        if (live) {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' }
          if (process.env.RAIL_AI_KEY) headers.Authorization = 'Bearer ' + process.env.RAIL_AI_KEY
          const response = await fetch(process.env.RAIL_AI_URL!, {
            method: 'POST',
            redirect: 'error',
            headers,
            body: route.request().postData(),
            signal: AbortSignal.timeout(90000),
          })
          await route.fulfill({
            status: response.status,
            contentType: response.headers.get('content-type') || 'text/event-stream',
            body: await response.text(),
          })
          return
        }
        const call = step % 2 === 0 ? calls[step / 2] : undefined
        step++
        const delta = call
          ? {
              tool_calls: [
                { index: 0, id: 'c' + step, function: { name: call[0], arguments: JSON.stringify(call[1]) } },
              ],
            }
          : { content: '已完成' }
        await route.fulfill({
          contentType: 'text/event-stream',
          body:
            'data: ' +
            JSON.stringify({ choices: [{ delta, finish_reason: call ? 'tool_calls' : 'stop' }] }) +
            '\n\ndata: [DONE]\n\n',
        })
      })
      // Retry only a failed asset load during initial navigation, before opening
      // the fixture or issuing any request to a model.
      for (let attempt = 0; ; attempt++) {
        try {
          await page.goto('/')
          await expect(page.locator('.stage-message')).toHaveCount(0, { timeout: 8000 })
          break
        } catch (error) {
          const message = await page.locator('.stage-message').allTextContents()
          if (attempt || !/ERR_NETWORK_CHANGED|Cannot load SDK stylesheet/.test(String(error) + message.join(' ')))
            throw error
        }
      }
      await expect(page.locator('[data-editor-tool]').first()).toBeEnabled()
      await page.getByTestId('open-project').setInputFiles({
        name: 'benchmark.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(fixture)),
      })
      await expect(page.getByRole('textbox', { name: '地图名称', exact: true })).toHaveValue(fixture.metadata.name)
      // Restoring a document can reset the active panel after its title updates.
      const toggle = page.locator('[data-guide="ai"]')
      await expect(async () => {
        if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click()
        await expect(page.getByTestId('ai-panel')).toBeVisible({ timeout: 1000 })
      }).toPass({ timeout: 8000 })
      const start = Date.now()
      for (const [index, prompt] of prompts.entries()) {
        await page.getByTestId('ai-prompt-input').locator('textarea').fill(prompt)
        await expect(page.getByTestId('ai-send-btn')).toBeEnabled()
        await page.getByTestId('ai-prompt-input').locator('textarea').press('Enter')
        await expect(page.getByTestId('ai-msg-assistant')).toHaveCount(index + 1)
        await expect(page.getByTestId('ai-live-status')).toHaveCount(0, { timeout: live ? 150000 : 10000 })
      }
      const ms = Date.now() - start
      const messages = await page.evaluate(() =>
        JSON.parse(
          localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('railx.ai.history.v1'))!) || '[]',
        ).filter((m: any) => m.role === 'assistant'),
      )
      if (group === 'rollback') {
        await page.getByTestId('ai-revert-turn').click()
        await expect(page.getByTestId('ai-revert-turn')).toContainText('已撤销')
      }
      const success = verify(await readDocument(page))
      const last = messages.at(-1)
      const result = {
        issues: last?.turn?.report?.issues,
        model,
        group,
        i,
        ms,
        success,
        claimed: /已完成|完成了|completed|done/i.test(last?.content ?? ''),
        outcome: last?.turn?.report?.outcome,
        calls: messages.reduce((sum: number, m: any) => sum + (m.toolCalls?.length || 0), 0),
        tokens: messages.reduce((sum: number, m: any) => sum + (m.turn?.usage?.totalTokens || 0), 0),
      }
      await info.attach('metrics', { body: JSON.stringify(result), contentType: 'application/json' })
      console.log('AI_METRIC ' + JSON.stringify(result))
      expect(success).toBe(true)
      if (!live && group === 'transfer') expect(result.outcome).toBe('verified')
      if (!live && group === 'layout' && i > 0) expect(result.outcome).toBe('partial')
      expect(last?.error).toBeUndefined()
      expect(result.calls).toBeGreaterThan(0)
    })
  }
