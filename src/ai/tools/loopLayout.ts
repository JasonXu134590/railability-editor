import type { Point } from '@railability/editor-sdk'

// For an auto-routed loop, a final row that passes the start column can
// retrace itself on closure. Only reflow new, unshared, straight runs.
// Keep the starting side fixed so parallel stations on it stay aligned.
export function fitLoopClosure(positions: Point[]): Point[] | undefined {
  const last = positions.length - 2
  if (last < 5) return
  for (const axis of [0, 1]) {
    const cross = 1 - axis
    const start = positions[0]
    const end = positions[last]
    if (start[axis] !== positions[1][axis] || start[cross] === end[cross]) continue
    const step = positions[last - 1][axis] - end[axis]
    if (!step || (end[axis] - start[axis]) * step >= 0) continue
    let row = last
    while (
      row > 0 &&
      positions[row - 1][cross] === end[cross] &&
      (positions[row - 1][axis] - positions[row][axis]) * step > 0
    )
      row--
    if (row < 3 || last - row < 2 || (positions[row][axis] - start[axis]) * step <= 0) continue
    let column = row - 1
    const edge = positions[column][axis]
    if ((edge - positions[row][axis]) * step < 0) continue
    while (column > 0 && positions[column - 1][axis] === edge) column--
    if (column < 1 || column === row - 1 || positions[column - 1][cross] !== positions[column][cross]) continue
    const pitch = Math.sign(step) * Math.max(144, Math.abs(step))
    const newEdge = start[axis] + pitch * (last - row + 2)
    const result = positions.map((p) => [p[0], p[1]] as [number, number])
    for (let i = column; i < row; i++) result[i][axis] = newEdge
    for (let i = row; i <= last; i++) result[i][axis] = start[axis] + pitch * (last - i + 1)
    // Do not leave the widened side empty. Redistribute stops around its
    // corner while retaining the same path order and the same two axes.
    const from = positions[column - 1]
    const width = newEdge - from[axis],
      height = end[cross] - from[cross]
    const count = row - column
    if (Math.abs(width) > 2 * Math.abs(pitch) && count >= 4 && Math.abs(height) > 0) {
      const across = Math.max(
        1,
        Math.min(count - 1, Math.round(((count + 1) * Math.abs(width)) / (Math.abs(width) + Math.abs(height)))),
      )
      for (let k = 1; k <= count; k++) {
        const point = result[column + k - 1]
        point[axis] = k <= across ? from[axis] + (width * k) / across : newEdge
        point[cross] = k <= across ? from[cross] : from[cross] + (height * (k - across)) / (count - across + 1)
      }
    }
    return result
  }
}

export function countBacktracks(runs: Point[][]) {
  let count = 0
  for (const run of runs) {
    let previous: Point | undefined
    let direction: Point | undefined
    for (const point of run) {
      if (previous) {
        const x = point[0] - previous[0],
          y = point[1] - previous[1]
        const length = Math.hypot(x, y)
        if (length < 0.01) continue
        if (direction && (direction[0] * x + direction[1] * y) / length < -0.995) count++
        direction = [x / length, y / length]
      }
      previous = point
    }
  }
  return count
}
