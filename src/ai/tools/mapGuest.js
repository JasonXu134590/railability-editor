function r1(n) {
  return Math.round(n * 10) / 10
}
function safeSerialize(value, depth = 0) {
  if (value === null || value === void 0) return value
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' || typeof value === 'boolean') return value
  if (depth >= 4) return '[max-depth]'
  if (Array.isArray(value)) return value.slice(0, 120).map((item) => safeSerialize(item, depth + 1))
  if (typeof value === 'object') {
    const out = {}
    const entries = Object.entries(value).slice(0, 60)
    for (const [k, v] of entries) {
      if (typeof v === 'function' || typeof v === 'symbol') continue
      out[k] = safeSerialize(v, depth + 1)
    }
    return out
  }
  return String(value)
}
function octiRoute(from, to, bendFirst = 'horizontal') {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const adx = Math.abs(dx)
  const ady = Math.abs(dy)
  if (adx < 1 || ady < 1 || Math.abs(adx - ady) < 1) return []
  const sx = Math.sign(dx)
  const sy = Math.sign(dy)
  const diag = Math.min(adx, ady)
  if (bendFirst === 'diagonal') return [[r1(from[0] + sx * diag), r1(from[1] + sy * diag)]]
  if (bendFirst === 'vertical') {
    if (ady > adx) return [[r1(from[0]), r1(to[1] - sy * diag)]]
    return [[r1(from[0] + sx * diag), r1(to[1])]]
  }
  if (adx > ady) return [[r1(to[0] - sx * diag), r1(from[1])]]
  return [[r1(from[0]), r1(to[1] - sy * diag)]]
}
function polygonRing(cx, cy, rx, ry, count, chamfer = 0.28) {
  const n = Math.max(4, Math.min(500, Math.round(count)))
  const c = Math.max(0.05, Math.min(0.45, chamfer))
  const cut = Math.min(rx, ry) * c
  const cxOff = rx - cut
  const cyOff = ry - cut
  const corners = [
    [cx - cxOff, cy - ry],
    [cx + cxOff, cy - ry],
    [cx + rx, cy - cyOff],
    [cx + rx, cy + cyOff],
    [cx + cxOff, cy + ry],
    [cx - cxOff, cy + ry],
    [cx - rx, cy + cyOff],
    [cx - rx, cy - cyOff],
  ]
  if (n === 8) return corners.map((p) => p.map(r1))
  const segLens = []
  let perimeter = 0
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % corners.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    segLens.push(len)
    perimeter += len
  }
  const points = []
  for (let k = 0; k < n; k++) {
    let target = (k / n) * perimeter
    let seg = 0
    while (seg < segLens.length - 1 && target > segLens[seg]) {
      target -= segLens[seg]
      seg++
    }
    const a = corners[seg]
    const b = corners[(seg + 1) % corners.length]
    const t = segLens[seg] > 0 ? target / segLens[seg] : 0
    points.push([r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)])
  }
  return points
}
function parallelPoints(points, offset) {
  if (points.length < 2) return points.map(([x, y]) => [r1(x), r1(y)])
  const normals = []
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1][0] - points[i][0]
    const dy = points[i + 1][1] - points[i][1]
    const len = Math.hypot(dx, dy) || 1
    normals.push([-dy / len, dx / len])
  }
  const out = []
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i]
    if (i === 0) {
      const [nx, ny] = normals[0]
      out.push([r1(x + nx * offset), r1(y + ny * offset)])
    } else if (i === points.length - 1) {
      const [nx, ny] = normals[normals.length - 1]
      out.push([r1(x + nx * offset), r1(y + ny * offset)])
    } else {
      const [n1x, n1y] = normals[i - 1]
      const [n2x, n2y] = normals[i]
      const bx = n1x + n2x
      const by = n1y + n2y
      const blen = Math.hypot(bx, by)
      if (blen < 1e-4) {
        out.push([r1(x + n1x * offset), r1(y + n1y * offset)])
      } else {
        const ux = bx / blen
        const uy = by / blen
        const denom = Math.max(0.5, ux * n1x + uy * n1y)
        const scale = Math.min(2, 1 / denom) * offset
        out.push([r1(x + ux * scale), r1(y + uy * scale)])
      }
    }
  }
  return out
}
function interpolatePoints(a, b, count) {
  const n = Math.max(2, Math.min(500, Math.round(count)))
  const out = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    out.push([r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)])
  }
  return out
}

// Runs only inside QuickJS. Internal bridge state stays in a private closure;
// user code receives only frozen map/helpers/console objects via AsyncFunction.
const queue = [],
  logs = []
let finished
function rpc(method, args) {
  return new Promise((resolve) => queue.push({ method, args, resolve }))
}
const rawMap = Object.fromEntries(methods.map((key) => [key, (...args) => rpc('map.' + key, args)]))
// Regex matching stays inside the bounded interpreter.
for (const key of ['findStations', 'findLines']) {
  const read = rawMap[key]
  if (typeof read !== 'function') continue
  rawMap[key] = async (filter) =>
    filter instanceof RegExp
      ? (await read()).filter((item) => {
          filter.lastIndex = 0
          return filter.test(item.name || '')
        })
      : read(filter)
}
const map = Object.freeze(rawMap)
const helpers = Object.freeze({
  octiRoute,
  polygonRing,
  parallelPoints,
  interpolate: interpolatePoints,
  lerp: (a, b, t) => [r1(a[0] + (b[0] - a[0]) * t), r1(a[1] + (b[1] - a[1]) * t)],
  resolveLabels: (...args) => rpc('helpers.resolveLabels', args),
  inspectLayout: (...args) => rpc('helpers.inspectLayout', args),
  solveOctilinear: (...args) => rpc('helpers.solveOctilinear', args),
})
function log(...args) {
  if (logs.length < 40)
    logs.push(
      args
        .map((a) => (typeof a === 'string' ? a : JSON.stringify(safeSerialize(a))))
        .join(' ')
        .slice(0, 400),
    )
}
const consoleObj = Object.freeze({ log, info: log, warn: log })
function nextMessage() {
  if (finished?.error) return JSON.stringify(finished)
  if (queue.length) return JSON.stringify({ method: queue[0].method, args: queue[0].args })
  if (!finished) throw Error('Script stalled. Await each map call.')
  return JSON.stringify(finished)
}
function deliver(reply) {
  const pending = queue.shift()
  if (!pending) throw Error('Unexpected host reply')
  pending.resolve(JSON.parse(reply))
}
function failed(e) {
  finished = { error: String(e?.message || e || 'Script failed').slice(0, 1000) }
}
function complete(result) {
  const data = safeSerialize(result)
  finished = { done: true, logs, result: (JSON.stringify(data)?.length || 0) > 32768 ? { truncated: true } : data }
}
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
function run(code) {
  try {
    const fn = new AsyncFunction('map', 'helpers', 'console', '"use strict";\n' + code)
    Promise.resolve(fn(map, helpers, consoleObj)).then(complete, failed)
  } catch (e) {
    failed(e)
  }
}
return { run, nextMessage, deliver }
