import type { MediaFrame, Point } from '@railability/editor-sdk'

export function mediaCorners(frame: MediaFrame, padding = 0, minimum = 0): [Point, Point, Point, Point] {
  const angle = frame.rotation * Math.PI / 180
  const sine = Math.sin(angle)
  const cosine = Math.cos(angle)
  const width = Math.max(frame.width / 2 + padding, minimum)
  const height = Math.max(frame.height / 2 + padding, minimum)
  const point = (x: number, y: number): Point => [
    frame.center[0] + x * cosine - y * sine,
    frame.center[1] + x * sine + y * cosine,
  ]
  return [point(-width, -height), point(width, -height), point(width, height), point(-width, height)]
}

export function mediaHandles(frame: MediaFrame, zoom: number): [Point, Point, Point, Point, Point] {
  const corners = mediaCorners(frame, 4 / zoom, 24 / zoom)
  const angle = frame.rotation * Math.PI / 180
  const center: Point = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2]
  return [...corners, [center[0] + Math.sin(angle) * 36 / zoom, center[1] - Math.cos(angle) * 36 / zoom]]
}
