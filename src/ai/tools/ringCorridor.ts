import type { Point } from '@railability/editor-sdk'

type Spec = Record<string, unknown>
type Stop = { name: string; secondaryName?: string; stationStyleId?: unknown }
type Vertex = Partial<Stop> & { position: Point; station?: boolean; labelOffset?: Point }

function stops(spec: Spec): Stop[] {
  if (!Array.isArray(spec.stations)) throw new Error('Expected ordered station names.')
  return spec.stations.flatMap((item): Stop[] => {
    if (item?.existingId != null) throw new Error('Use independent new platforms for a ring corridor.')
    if (item?.station === false) return []
    const name = (typeof item === 'string' ? item : item?.name)?.trim()
    if (!name) throw new Error('Each stop must have a name.')
    return [{ name, secondaryName: item.secondaryName, stationStyleId: item.stationStyleId }]
  })
}

// Design one continuous outer route and an inner ring from ordered stop lists.
// Reserve separate bend vertices so no station sits on a rounded turn.
export function planRingCorridor(specs: Spec[], origin: Point = [0, 0]) {
  if (specs.length !== 2) throw new Error('Expected a loop and a through line.')
  const lists = specs.map(stops)
  const loop = lists.findIndex((s) => s.length > 1 && s[0].name === s.at(-1)?.name)
  if (loop < 0) throw new Error('Close the ring by repeating its first station.')
  const through = 1 - loop
  const ring = lists[loop].slice(0, -1)
  const line = lists[through]
  const ringNames = new Set(ring.map((s) => s.name))
  const first = line.findIndex((s) => ringNames.has(s.name))
  const common = line.filter((s) => ringNames.has(s.name))
  const count = common.length
  const rest = ring.length - count
  if (
    count < 3 ||
    rest < 4 ||
    first < 0 ||
    new Set(line.map((s) => s.name)).size !== line.length ||
    ringNames.size !== ring.length ||
    !common.every((s, i) => s === line[first + i])
  ) {
    throw new Error('Need one continuous shared section (3+ stops) and 4+ other loop stops.')
  }
  const start = ring.findIndex((s) => s.name === common[0].name)
  const forward = ring[(start + 1) % ring.length].name === common[1].name
  const ordered = ring.map((_, i) => ring[(start + (forward ? i : -i) + ring.length) % ring.length])
  if (!common.every((s, i) => s.name === ordered[i].name)) {
    throw new Error('Shared stops must be consecutive on both routes.')
  }

  const west = Math.max(1, Math.floor(count / 2))
  const top = count - west
  const bottom = Math.max(1, Math.round(rest * 0.5))
  const east = Math.max(1, Math.round(rest * 0.31))
  const upper = Math.max(0, rest - bottom - east)
  const effectiveBottom = bottom + Math.min(0, rest - bottom - east)

  const pitch = 170
  const rise = 110
  const gap = 26
  const bevel = 140
  const lastX = 240 + Math.max(0, top - 1) * pitch
  const right = Math.max(lastX + (upper + 1) * pitch + bevel, 2 * bevel + (effectiveBottom + 1) * pitch)
  const base = Math.max(2 * bevel + (east + 1) * rise, 240 + Math.max(1, west - 1) * rise + 230)
  const yStart = base - 230
  const outer: Vertex[] = []
  const inner: Vertex[] = []
  const place = (array: Vertex[], x: number, y: number, stop?: Stop, labelOffset?: Point) => {
    const position: Point = [origin[0] + x, origin[1] + y]
    array.push(stop ? { ...stop, position, labelOffset } : { station: false, position })
  }

  // Optional approach tail from the southwest before entering the shared corridor.
  if (first > 0) {
    const split = Math.max(1, Math.floor(first / 2))
    const approachY = yStart + (split + 0.5) * rise
    const diagonal = (first - split) * 82
    for (let i = 0; i < first - split; i++) {
      if (i === 0) {
        place(outer, -diagonal - 126, approachY + diagonal, line[i], [0, 28])
        place(outer, -diagonal, approachY + diagonal)
      } else {
        place(outer, -diagonal + i * 82, approachY + diagonal - i * 82, line[i], [-32, -12])
      }
    }
    if (first > split) place(outer, 0, approachY)
    for (let i = first - split; i < first; i++) {
      place(outer, 0, yStart + (first - i) * rise, line[i], [-30, 0])
    }
  }

  for (let i = 0; i < west; i++) {
    const y = west > 1 ? yStart - (i * (yStart - 230)) / (west - 1) : (yStart + 230) / 2
    place(outer, 0, y, common[i], [-30, 0])
    place(inner, gap, y, ordered[i], [-56, 0])
  }
  place(outer, 0, bevel)
  place(outer, bevel, 0)
  const inset = bevel + (Math.SQRT2 - 1) * gap
  place(inner, gap, inset)
  place(inner, inset, gap)
  for (let i = 0; i < top; i++) {
    const x = 240 + i * pitch
    place(outer, x, 0, common[west + i], [0, -30])
    place(inner, x, gap, ordered[west + i], [0, -56])
  }

  // Optional departure tail after leaving the shared corridor.
  const tail = line.slice(first + count)
  if (tail.length > 0) {
    const a = tail.length < 4 ? tail.length : Math.round(tail.length * 0.33)
    const b = Math.round(tail.length * 0.27)
    const c = Math.round(tail.length * 0.14)
    let x = lastX + 90
    let y = 0
    place(outer, x, y)
    x += 105
    y -= 105
    place(outer, x, y)
    tail.forEach((stop, i) => {
      if (i < a) {
        y -= 94
        place(outer, x, y, stop, [30, 0])
      } else if (i < a + b) {
        if (i === a) {
          y -= 55
          place(outer, x, y)
        }
        x += 76
        y -= 76
        place(outer, x, y, stop, [30, 10])
      } else if (i < a + b + c) {
        if (i === a + b) {
          x += 54
          y -= 54
          place(outer, x, y)
        }
        y -= 102
        place(outer, x, y, stop, [30, 0])
      } else {
        if (i === a + b + c) {
          y -= 55
          place(outer, x, y)
        }
        x -= 84
        y -= 84
        place(outer, x, y, stop, [30, -10])
      }
    })
  }

  const other = ordered.slice(count)
  for (let i = 0; i < upper; i++) {
    place(inner, lastX + ((right - bevel - lastX) * (i + 1)) / (upper + 1), gap, other[i], [0, 30])
  }
  place(inner, right - bevel, gap)
  place(inner, right, gap + bevel)
  for (let i = 0; i < east; i++) {
    place(inner, right, bevel + gap + ((base - gap - 2 * bevel) * (i + 1)) / (east + 1), other[upper + i], [30, 0])
  }
  place(inner, right, base - bevel)
  place(inner, right - bevel, base)
  for (let i = 0; i < effectiveBottom; i++) {
    place(
      inner,
      right - bevel - ((right - gap - 2 * bevel) * (i + 1)) / (effectiveBottom + 1),
      base,
      other[upper + east + i],
      [0, 30],
    )
  }
  place(inner, gap + bevel, base)
  place(inner, gap, base - bevel)
  if (!forward) inner.splice(1, inner.length - 1, ...inner.slice(1).reverse())
  // Preserve the chosen starting stop when the input ring starts partway around the arc.
  const rotation = inner.findIndex((v) => v.name === ring[0].name)
  inner.push(...inner.splice(0, rotation))
  const plans = [outer, inner]
  if (loop === 0) plans.reverse()
  const lines = specs.map((s, i) => ({
    ...s,
    kind: 'rail',
    geometryKind: 'polyline',
    corner: 32,
    autoLayout: false,
    reuseStationByName: false,
    stations: i === loop ? [...plans[i], plans[i][0].name!] : plans[i],
  }))
  return { lines, plans, through, loop, common, base, right }
}
