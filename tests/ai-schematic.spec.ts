import { test, expect } from '@playwright/test'
import { distributeAnchors, prepareSchematic } from '../src/ai/tools/schematic'
import { stationFootprint, legendAudit, evaluateAesthetics } from '../src/ai/tools/composition'
import { solveNetworkCandidates } from '../src/ai/tools/octilinearSolver'
import { computeVisualScale, CARTOGRAPHIC_PRESETS, findDensestHubBounds } from '../src/ai/tools/networkSolverTool'
import { networkPreview } from '../src/ai/tools/networkPreview'
import type { Point } from '@railability/editor-sdk'

test('network anchors reserve station slots and reject invalid spans', () => {
  expect(
    distributeAnchors(
      [true, false, true, true, true],
      [
        [0, 0, 0],
        [3, 200, 0],
        [4, 300, 100],
      ],
    ),
  ).toEqual([
    [0, 0],
    [50, 0],
    [100, 0],
    [200, 0],
    [300, 100],
  ])
  expect(() =>
    distributeAnchors(
      [true, true],
      [
        [0, 0, 0],
        [1, 3, 5],
      ],
    ),
  ).toThrow(/45 degree/)
  expect(() =>
    distributeAnchors(
      [true, true, true],
      [
        [0, 0, 0],
        [1, 100, 0],
        [2, 50, 0],
      ],
    ),
  ).toThrow(/reversing/)
})
test('missing keys and a long sparse arm are independent of label overlap', () => {
  const points: Point[] = Array.from({ length: 20 }, (_, i) => [0, 10 * i])
  for (let y = 200; y <= 300; y += 50) for (let x = -150; x <= 150; x += 25) points.push([x, y])
  expect(stationFootprint(points).oneSided).toBe(true)
  const legend = legendAudit(
    {
      list: () => ({
        total: 2,
        items: [
          { kind: 'lineBadge', targetId: 1 },
          { text: '上海地铁 1、2 号线', id: 5 },
        ],
      }),
    } as any,
    [1, 2],
  )
  expect(legend.missing).toEqual([2])
  expect(legend.titles).toHaveLength(1)
})
test('network reflow refuses conflicting shared anchors and omitted neighbours', () => {
  const store = { isLocked: () => false } as any
  const map = {
    get: ({ collection, id }: any) =>
      collection === 'paths' ? { nodeIds: id === 10 ? [1, 2] : [2, 3] } : { id, position: [0, 0], station: true },
    inspect: () => ({ links: [] }),
    connectedPaths: (id: number) => (id === 2 ? [10, 11] : [id === 1 ? 10 : 11]),
  } as any
  const first = {
    pathId: 10,
    anchors: [
      [0, 0, 0],
      [1, 100, 0],
    ],
  }
  expect(() => prepareSchematic(map, store, [first])).toThrow(/shared outside/)
  expect(() =>
    prepareSchematic(map, store, [
      first,
      {
        pathId: 11,
        anchors: [
          [0, 0, 0],
          [1, 0, 100],
        ],
      },
    ]),
  ).toThrow(/disagrees/)
  const result = prepareSchematic(map, store, [
    first,
    {
      pathId: 11,
      anchors: [
        [0, 100, 0],
        [1, 100, 100],
      ],
    },
  ])
  expect(result.plans[0].points[1]).toEqual(result.plans[1].points[0])
})

test('evaluateAesthetics detects non-transfer crossings, non-octilinear angles, and label side consistency', () => {
  const clean = evaluateAesthetics([
    {
      points: [
        [0, 0],
        [160, 0],
        [320, 0],
      ],
      nodeIds: ['A', 'B', 'C'],
      labelOffsets: [
        [0, -34],
        [0, -34],
        [0, -34],
      ],
    },
    {
      points: [
        [160, -160],
        [160, 0],
        [160, 160],
      ],
      nodeIds: ['D', 'B', 'E'],
      labelOffsets: [
        [36, 0],
        [36, 0],
        [36, 0],
      ],
    },
  ])
  expect(clean.nonTransferCrossings).toBe(0)
  expect(clean.octilinearityViolations).toBe(0)
  expect(clean.labelSideConsistency).toBe(1)
  expect(clean.score).toBeGreaterThanOrEqual(85)

  const messy = evaluateAesthetics([
    {
      points: [
        [0, 0],
        [200, 35],
      ],
      nodeIds: ['A', 'B'],
    },
    {
      points: [
        [100, -100],
        [100, 120],
      ],
      nodeIds: ['C', 'D'],
    },
  ])
  expect(messy.nonTransferCrossings).toBe(1)
  expect(messy.octilinearityViolations).toBe(1)
  expect(messy.score).toBeLessThan(clean.score)
})

test('octilinear solver builds multi-line ring + corridor network with zero non-octilinear segments', () => {
  const best = solveNetworkCandidates({
    lines: [
      {
        name: 'Line 1',
        orientation: 'E-W',
        stations: ['West1', 'West2', 'HubA', 'Corridor1', 'Corridor2', 'East1', 'East2'],
      },
      {
        name: 'Line 2',
        orientation: 'N-S',
        stations: ['North1', 'North2', 'HubA', 'Corridor1', 'Corridor2', 'South1', 'South2'],
      },
      {
        name: 'Ring Line',
        closed: true,
        stations: ['North1', 'NE1', 'East1', 'SE1', 'South1', 'SW1', 'West1', 'NW1'],
      },
    ],
    hints: { centerStation: 'HubA', spacing: 160 },
  })[0]
  expect(best.lines).toHaveLength(3)
  expect(best.aesthetics.octilinearityViolations).toBe(0)
  // Corridor stations shared consecutively by Line 1 and Line 2 should be bundled into station clusters
  expect(best.clusters.map((c) => c.name)).toEqual(expect.arrayContaining(['HubA', 'Corridor1', 'Corridor2']))
  expect(best.aesthetics.aspectRatio).toBeLessThanOrEqual(1.6)
  expect(best.aesthetics.labelSideConsistency).toBeGreaterThanOrEqual(0.85)
  expect(best.aesthetics.score).toBeGreaterThanOrEqual(50)

  const candidates = solveNetworkCandidates({
    lines: [
      { name: 'L1', orientation: 'E-W', stations: ['A', 'B', 'C', 'D', 'E'] },
      { name: 'L2', orientation: 'N-S', stations: ['F', 'G', 'C', 'H', 'I'] },
    ],
  })
  expect(candidates).toHaveLength(3)
  expect(candidates[0].aesthetics.score).toBeGreaterThanOrEqual(85)
  expect(candidates[0].aesthetics.score).toBeGreaterThanOrEqual(candidates[1].aesthetics.score)
})

test('preview_network runs declarative solver when coordinates are omitted', async () => {
  const res = await networkPreview.execute(
    {
      title: 'Two-line cross',
      lines: [
        { name: 'L1', orientation: 'E-W', stations: ['A', 'B', 'C', 'D'] },
        { name: 'L2', orientation: 'N-S', stations: ['X', 'B', 'Y', 'Z'] },
      ],
    },
    {} as any,
  )
  expect(res.ok).toBe(true)
  const data = res.data as any
  expect(data.candidates).toHaveLength(3)
  expect(data.transfers).toEqual([{ name: 'B', lines: ['L1', 'L2'] }])
  expect(data.candidates[0].aesthetics.score).toBeGreaterThanOrEqual(80)
})

for (const size of [2, 3, 4, 5, 6, 7]) {
  test('cartography: ordered grid ' + size + 'x' + size, () => {
    const lines = Array.from({ length: size * 2 }, (_, i) => ({
      name: 'L' + i,
      orientation: i < size ? ('E-W' as const) : ('N-S' as const),
      stations: Array.from({ length: size + 2 }, (_, j) =>
        j === 0 || j === size + 1
          ? '端' + i + '-' + j
          : i < size
            ? '站' + i + '-' + (j - 1)
            : '站' + (j - 1) + '-' + (i - size),
      ),
    }))
    const results = solveNetworkCandidates({ lines: lines.reverse() })
    expect(new Set(results.map((r) => r.bounds.join())).size).toBe(3)
    for (const c of results) {
      expect(c.aesthetics).toMatchObject({
        overlaps: 0,
        bends: 0,
        stationCollisions: 0,
        labelConflicts: 0,
        nonTransferCrossings: 0,
        backtracks: 0,
        octilinearityViolations: 0,
      })
      c.lines.forEach((l, i) => expect(l.vertices.map((v) => v.name)).toEqual(lines[i].stations))
    }
  })
}

test('cartography: anchors, long bilingual names, geography and contradictory orders', () => {
  const solve = (stations: any[]) =>
    solveNetworkCandidates({ lines: [{ name: 'main', orientation: 'E-W', stations }] })[0]
  const anchored = solve([{ name: '西', anchor: [110, 99] }, '中', '东'])
  expect(anchored.lines[0].vertices[0].position).toEqual([110, 99])
  const wide = solve(['西', { name: '中', secondaryName: 'Extremely Long International Convention Centre' }, '东'])
  expect(wide.bounds[2] - wide.bounds[0]).toBeGreaterThan(anchored.bounds[2] - anchored.bounds[0])
  const geo = solve([
    { name: '西', geo: [103, 1.2] },
    { name: '东', geo: [104, 1.2] },
    { name: '北', geo: [104, 1.3] },
  ])
  expect(geo.variant).toContain('geographic')
  const [a, b, c] = geo.lines[0].vertices.filter((v) => v.station).map((v) => v.position)
  expect(b[0]).toBeGreaterThan(a[0])
  expect(c[1]).toBeLessThan(b[1])
  expect(() => solve([{ name: 'A', geo: [190, 30] }, 'B'])).toThrow()
  expect(() =>
    solveNetworkCandidates({
      hints: { strategy: 'grid' },
      lines: [
        { name: 'A', orientation: 'E-W', stations: ['AX', 'AY'] },
        { name: 'B', orientation: 'E-W', stations: ['BY', 'BX'] },
        { name: 'X', orientation: 'N-S', stations: ['AX', 'BX'] },
        { name: 'Y', orientation: 'N-S', stations: ['AY', 'BY'] },
      ],
    }),
  ).toThrow(/Grid/)
})

test('cartography: high costs retain rank and irregular bends are penalized', () => {
  const line = {
    points: [
      [0, 0],
      [100, 0],
      [200, 0],
    ] as Point[],
  }
  const a = evaluateAesthetics([line], { labelConflicts: 150 })
  const b = evaluateAesthetics([line], { labelConflicts: 200 })
  expect(b.cost).toBeGreaterThan(a.cost)
  expect(
    evaluateAesthetics([
      {
        points: [
          [0, 0],
          [100, 0],
          [100, 40],
          [200, 40],
        ],
      },
    ]),
  ).toMatchObject({ shortZigzags: 1, bends: 2 })
  expect(
    evaluateAesthetics([
      {
        points: [
          [0, 0],
          [100, 0],
          [0, 0],
        ],
      },
    ]),
  ).toMatchObject({ overlaps: 1, backtracks: 1 })
})

test('cartography P0-P2: detached label penalty, adaptive visual scaling, declarative segments, and hub review bounds', () => {
  const tight = evaluateAesthetics([
    {
      points: [
        [0, 0],
        [160, 0],
        [320, 0],
      ],
      labelOffsets: [
        [0, -32],
        [0, -32],
        [0, -32],
      ],
    },
  ])
  const floating = evaluateAesthetics([
    {
      points: [
        [0, 0],
        [160, 0],
        [320, 0],
      ],
      labelOffsets: [
        [0, -96],
        [0, -96],
        [0, -96],
      ],
    },
  ])
  expect(floating.avgLabelDistance).toBeGreaterThan(tight.avgLabelDistance)
  expect(floating.cost).toBeGreaterThan(tight.cost)
  expect(tight.bendsPerLine).toBe(0)

  const smallScale = computeVisualScale([0, 0, 1200, 800], CARTOGRAPHIC_PRESETS.metro, 160)
  const largeScale = computeVisualScale([0, 0, 7200, 5400], CARTOGRAPHIC_PRESETS.metro, 260)
  expect(smallScale.lineWidth).toBe(1)
  expect(largeScale.lineWidth).toBeGreaterThan(1.5)
  expect(largeScale.stationNameSize).toBeGreaterThan(22)
  expect(largeScale.titleFontSize).toBeGreaterThan(smallScale.titleFontSize)

  const solved = solveNetworkCandidates({
    lines: [
      {
        name: 'L-Shape Trunk',
        segments: [
          { from: 'W1', to: 'Hub', orientation: 'E-W' },
          { from: 'Hub', to: 'S3', orientation: 'N-S' },
        ],
        stations: ['W1', 'W2', 'W3', 'Hub', 'S1', 'S2', 'S3'],
      },
      {
        name: 'Cross Line',
        orientation: 'E-W',
        northOf: 'South Line',
        stations: ['CW1', 'CW2', 'Hub', 'CE1', 'CE2'],
      },
      {
        name: 'South Line',
        orientation: 'E-W',
        southOf: 'Cross Line',
        stations: ['SW1', 'SW2', 'S2', 'SE1', 'SE2'],
      },
      {
        name: 'Ring',
        closed: true,
        stations: ['W2', 'R1', 'CW2', 'R2', 'CE1', 'R3', 'SE1', 'R4', 'SW2', 'R5'],
      },
    ],
    hints: { centerStation: 'Hub' },
  })[0]
  expect(solved.aesthetics.octilinearityViolations).toBe(0)
  expect(solved.aesthetics.stationCollisions).toBe(0)
  expect(solved.aesthetics.avgLabelDistance).toBeLessThanOrEqual(46)
  const hubBounds = findDensestHubBounds(solved.lines, [0, 0, 3000, 2400])
  expect(hubBounds).toBeDefined()
  expect(hubBounds![2] - hubBounds![0]).toBeGreaterThan(0)
})
