// Run against one or more unpacked editor SDKs. No DOM or canvas painting.
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'

const unique = process.argv.includes('--unique')
const packageFile = process.argv.find(arg => arg.startsWith('--package='))?.slice(10)
const paths = process.argv.slice(2).filter(arg => arg !== '--unique' && !arg.startsWith('--package='))
if (packageFile) {
  assert.ok(!unique, '--unique only applies to the two built-in test styles')
  // The SDK prepares paths during loading. No pixels are drawn by this benchmark.
  globalThis.Path2D = class {
    moveTo() {}
    lineTo() {}
    closePath() {}
    arc() {}
    quadraticCurveTo() {}
    bezierCurveTo() {}
  }
}
if (!paths.length) paths.push('node_modules/@railability/editor-sdk')
const builds = []
for (const path of paths) {
  const load = file => import(pathToFileURL(resolve(path, file)).href)
  const { initSync, SdkEngine } = await load('pkg/railability.js')
  const { BUILD } = await load('build-info.js')
  const assets = join(path, 'assets')
  const wasm = readdirSync(assets).find(name => /^railability_bg.*\.wasm$/.test(name))
  assert.ok(wasm, 'Missing editor WASM in ' + assets)
  initSync({ module: readFileSync(join(assets, wasm)) })
  builds.push({ build: BUILD, engine: new SdkEngine(true, 100), samples: new Map() })
}

const ids = Array.from({ length: 1000 }, (_, i) => i + 1)
const stationStyles = [10, 11].map(id => ({
  id, name: 'Style ' + id, schema: 2,
  layers: [{ id: 'base', shape: 'ellipse', width: 20, height: 20, fill: '#ffffff' }],
  params: Array.from({ length: 10 }, (_, i) => ({
    key: 's' + id + 'p' + i, semanticId: 'size' + i, label: 'Size', type: 'number', default: 10,
  })),
  label: { bound: true, main: { size: '=s' + id + 'p0+4', offset: [0, -5] } },
  variants: [{ id: 't', when: 'isTerminal' }],
}))
const nodes = ids.map(id => ({
  id, station: true, name: 'Test ' + id, position: [(id % 50) * 100, Math.floor(id / 50) * 100],
  stationStyleId: 10 + id % 2, styleParams: { ['s' + (10 + id % 2) + 'p0']: unique ? 12 + id / 1000 : 12 }, styleVariants: { t: true },
}))
function largeProject(file) {
  const style = JSON.parse(readFileSync(file, 'utf8')).stationStyles[0]
  assert.equal(style?.schema, 2, 'Expected a schema-2 style at stationStyles[0]')
  style.id = 20000
  const stations = Array.from({ length: 5000 }, (_, i) => ({
    id: i + 1, station: true, name: '车站' + i, secondaryName: 'Station ' + i,
    position: [(i % 100) * 150, Math.floor(i / 100) * 100],
  }))
  return {
    schema: 'railx.project', version: 4, stationStyles: [style], nodes: stations,
    settings: { automaticStationClusters: false, defaultStationStyleId: style.id, defaultClusterStyleId: style.id },
    paths: Array.from({ length: 50 }, (_, i) => ({
      id: 5001 + i, kind: 'rail', color: '#123456',
      nodeIds: stations.slice(i * 100, i * 100 + 100).map(n => n.id),
    })),
    interchanges: stations.flatMap(({ id }, i) => i % 10 ? [] : [
      { id: 10000 + i, connectionType: 4, nodeIds: [id, id + 1] },
    ]),
  }
}

const data = new TextEncoder().encode(JSON.stringify(packageFile ? largeProject(packageFile) : {
  schema: 'railx.project', version: 4, metadata: { name: 'benchmark' }, stationStyles, nodes,
}))
const queries = [
  { op: 'stationResetImpact', ids, keys: ['s11p0'], cluster: false },
  { op: 'stationStyleSummary', ids },
  { op: 'stationResource', reference: 10 },
  { op: 'stationStyleSwitch', ids, target: 11, cluster: false, policy: 'restore', preview: true },
].filter(query => !packageFile || query.op === 'stationStyleSummary')
  .map(query => [query.op, JSON.stringify(query)])

const batchQuery = JSON.stringify({ op: 'stationStyleBatch', ids })
function expandBatch({ groups, members, markerAliases, clusterAliases, ...summary }) {
  const rows = members.map(([node, slot]) => {
    const group = groups[slot]
    const row = { node, ...group }
    if (markerAliases[group.marker]) row.markerKeys = markerAliases[group.marker]
    if (clusterAliases[group.cluster]) row.clusterKeys = clusterAliases[group.cluster]
    return row
  })
  return { ...summary, rows }
}
for (let pass = 0; pass < 9; pass++) {
  const reference = new Map()
  for (const sdk of builds) {
    const { engine, build, samples } = sdk
    function time(name, run) {
      const start = performance.now()
      const result = run()
      const elapsed = performance.now() - start
      if (pass >= 2) {
        if (!samples.has(name)) samples.set(name, [])
        samples.get(name).push(elapsed)
      }
      return result
    }
    time('load', () => {
      engine.load_start(data, build, true, 'stations.json')
      while (!engine.step()) { /* finish all incremental work */ }
    })
    for (const [name, query] of queries) {
      const useBatch = name === 'stationStyleSummary' && build >= 1290
      const result = time(name, () => engine.editor_query(useBatch ? batchQuery : query))
      if (name === 'stationStyleSummary') {
        sdk.bytes = Buffer.byteLength(result)
        const decoded = JSON.parse(result)
        const summary = useBatch ? expandBatch(decoded) : decoded
        if (pass === 0 && useBatch) assert.deepEqual(summary, JSON.parse(engine.editor_query(query)))
        assert.equal(summary.rows.length, ids.length)
        if (!reference.has(name)) reference.set(name, summary)
        assert.deepEqual(summary, reference.get(name))
        continue
      }
      if (!reference.has(name)) reference.set(name, result)
      assert.ok(result === reference.get(name), 'SDK outputs differ for ' + name)
      if (pass === 0 && name === 'stationResetImpact') assert.equal(JSON.parse(result).affected, ids.length)
    }
    if (packageFile) {
      time('rename100', () => {
        for (let i = 0; i < 100; i++) {
          const target = { collection: 'nodes', id: i + 3 }
          assert.equal(engine.edit_local(JSON.stringify([
            { op: 'set', target, field: '/name', value: '新名称' + i },
          ])), true)
        }
      })
    }
  }
}
console.log('Median milliseconds over 7 runs after 2 warm-ups')
console.table(builds.map(({ build, engine, samples, bytes }) => {
  engine.free()
  return { build, summaryBytes: bytes, ...Object.fromEntries([...samples].map(([name, times]) =>
    [name, Number(times.sort((a, b) => a - b)[3].toFixed(2))])) }
}))
