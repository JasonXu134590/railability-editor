import { test, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { solveNetworkCandidates, type SolverLineInput, type SolvedNetwork } from '../src/ai/tools/octilinearSolver'

function diagnosticSvg(network: SolvedNetwork) {
  const [x, y, r, b] = network.bounds
  const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const markup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - 350} ${y - 150} ${r - x + 700} ${b - y + 300}" style="background:white">`,
  ]
  const seen = new Set<string>()
  for (const line of network.lines) {
    const color = /^#[0-9a-f]{6}$/i.test(line.color ?? '') ? line.color : '#333'
    markup.push(
      `<polyline points="${line.vertices.map((v) => v.position.join(',')).join(' ')}" stroke="${color}" stroke-width="10" fill="none" stroke-linejoin="round"/>`,
    )
  }
  for (const line of network.lines)
    for (const v of line.vertices) {
      if (!v.name || !v.station) continue
      const [px, py] = v.position
      markup.push(`<circle cx="${px}" cy="${py}" r="9" fill="white" stroke="#333" stroke-width="3"/>`)
      if (seen.has(v.name)) continue
      seen.add(v.name)
      const [u, t] = v.labelOffset!
      markup.push(
        `<text x="${px + u}" y="${py + t + (t > 0 ? 18 : 0)}" font-family="sans-serif" font-size="18" text-anchor="${u > 0 ? 'start' : u < 0 ? 'end' : 'middle'}">${escape(v.name)}</text>`,
      )
    }
  return markup.join('') + '</svg>'
}

for (const city of ['beijing', 'chengdu', 'london']) {
  test('cartography: RMP sample ' + city, async ({}, info) => {
    const path = '../Examples/rmp_projects/' + city + '.json'
    test.skip(!existsSync(path), 'Optional RMP sample missing')
    const input: SolverLineInput[] = JSON.parse(
      execFileSync('python3', ['scripts/network-input.py', path], { encoding: 'utf8' }),
    ).lines
    const sample = input.sort((a, b) => b.stations.length - a.stations.length).slice(0, 6)
    expect(sample).toHaveLength(6)
    for (const fixed of [true, false]) {
      const lines = structuredClone(sample)
      if (!fixed) for (const l of lines) for (const s of l.stations) if (typeof s !== 'string') delete s.anchor
      const best = solveNetworkCandidates({ lines })[0]
      const mode = fixed ? 'reference' : 'topology'
      await info.attach(city + '-' + mode + '.svg', { body: diagnosticSvg(best), contentType: 'image/svg+xml' })
      console.log('CARTOGRAPHY', city, mode, JSON.stringify(best.aesthetics))
      expect(Number.isFinite(best.aesthetics.cost)).toBeTruthy()
      expect(best.aesthetics.octilinearityViolations).toBe(0)
      for (const [i, line] of best.lines.entries()) {
        expect(line.vertices.filter((s) => s.station).map((s) => s.name)).toEqual(
          lines[i].stations.map((s) => (typeof s === 'string' ? s : s.name)),
        )
      }
      expect(best.aesthetics).toMatchObject({ stationCollisions: 0, overlaps: 0, backtracks: 0, labelConflicts: 0 })
      if (fixed && city !== 'london')
        expect(best.aesthetics).toMatchObject({
          stationCollisions: 0,
          overlaps: 0,
          nonTransferCrossings: 0,
          labelConflicts: 0,
        })
    }
  })
}
