import type { Bounds, EditorEdit, ObjectRef, Point, RailMap, StyleReference } from '@railability/editor-sdk'
import type { LabelOffsetPreview, TextPreview } from '@/core/editorStore'

export const markerLabelFont = '600 11px system-ui, sans-serif'

export interface OverlayStroke {
  points: Point[]
  offset?: Point
  scale?: number
  color?: string
  width?: number
  fill?: string
  opacity?: number
  dashed?: boolean
  guide?: boolean
  equalLength?: boolean
  hover?: boolean
}

export interface OverlayFrame {
  strokes: OverlayStroke[]
  markers: {
    point: Point
    radius: number
    worldRadius?: number
    square?: boolean
    plus?: boolean
    handle?: 'corner' | 'rotation'
    hover?: boolean
    fill?: string
    color?: string
    strokeWidth?: number
    label?: string
    labelColor?: string
  }[]
  pill?: { point: Point; text: string }
  box?: Bounds
  media?: { image: HTMLImageElement; corners: [Point, Point, Point, Point] }
  objects?: { targets: ObjectRef[]; offset: Point; scale: number; rotation?: number }
  station?: OverlayFrame['objects']
  nodeDrag?: Point
  stationLabel?: Extract<EditorEdit, { op: 'moveStationLabel' }>
  labelOffsetPreview?: LabelOffsetPreview
  stationDraft?: { nodes: { id: number; patch: unknown; name?: string; secondaryName?: string }[]; cluster: boolean }
  textPreview?: TextPreview
  drawing?: { paths: Point[][]; style?: StyleReference; color: string; stationStyle?: StyleReference;
    stations: Float64Array; stationMeta?: boolean }
}

export function createOverlayRenderer(canvas: HTMLCanvasElement, render: (pointerOnly: boolean) => OverlayFrame, map: RailMap,
  diagnostics: { enabled: () => boolean; record: (ms: number) => void; pixelRatio?: () => number;
    debug: () => { viewport: boolean; damage: boolean; cursor?: Point; radius: number } | undefined }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas2D is unavailable')
  const context = ctx
  let frame = 0
  let width = 0
  let height = 0
  const initialStyle = getComputedStyle(document.documentElement)
  canvas.style.visibility = ''
  let color = initialStyle.getPropertyValue('--accent-primary').trim() || '#2563eb'
  let surfaceColor = initialStyle.getPropertyValue('--bg-surface').trim() || '#ffffff'
  let elevatedColor = initialStyle.getPropertyValue('--bg-elevated').trim() || '#ffffff'
  let textColor = initialStyle.getPropertyValue('--text-primary').trim() || '#111827'
  let borderColor = initialStyle.getPropertyValue('--divider-strong').trim() || 'rgba(0, 0, 0, 0.16)'
  let guideColor = initialStyle.getPropertyValue('--accent-danger').trim() || '#e76852'
  let warningColor = initialStyle.getPropertyValue('--accent-warning').trim() || '#d97706'
  let infoColor = initialStyle.getPropertyValue('--accent-info').trim() || '#0284c7'
  let successColor = initialStyle.getPropertyValue('--accent-success').trim() || '#16a34a'
  let visible = true
  let suspended = false
  let painted = false
  let invalidated = true
  let previousFrame: OverlayFrame | undefined
  let previousDebug = false
  let projection: readonly number[] = []
  let projectedPaths = new WeakMap<Point[], { path: Path2D; bounds: Bounds }>()
  const drawingPaths = new Map<Point[], NonNullable<ReturnType<RailMap['prepareEditorDrawingPath']>>>()
  const nativeDrawingPaths: NonNullable<ReturnType<RailMap['prepareEditorDrawingPath']>>[] = []
  let drawingPathCoords = new Float64Array(128)
  const dashPattern = [5, 4]
  const solidPattern: number[] = []
  const damageHistory: { bounds: Bounds; time: number }[] = []
  let lastDamageKey = ''

  function syncThemeColor() {
    const style = getComputedStyle(document.documentElement)
    const next = style.getPropertyValue('--accent-primary').trim() || color
    const surface = style.getPropertyValue('--bg-surface').trim() || surfaceColor
    const elevated = style.getPropertyValue('--bg-elevated').trim() || elevatedColor
    const text = style.getPropertyValue('--text-primary').trim() || textColor
    const border = style.getPropertyValue('--divider-strong').trim() || borderColor
    const guide = style.getPropertyValue('--accent-danger').trim() || guideColor
    const warning = style.getPropertyValue('--accent-warning').trim() || warningColor
    const info = style.getPropertyValue('--accent-info').trim() || infoColor
    const success = style.getPropertyValue('--accent-success').trim() || successColor
    if (guide !== guideColor || warning !== warningColor || info !== infoColor || success !== successColor) {
      guideColor = guide
      warningColor = warning
      infoColor = info
      successColor = success
      invalidate()
    }
    if (next !== color || surface !== surfaceColor || elevated !== elevatedColor || text !== textColor || border !== borderColor) {
      color = next
      surfaceColor = surface
      elevatedColor = elevated
      textColor = text
      borderColor = border
      invalidate()
    }
  }
  const themeObserver = new MutationObserver(syncThemeColor)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-palette', 'data-accent', 'style'] })

  function draw() {
    frame = 0
    const pointerOnly = !invalidated
    invalidated = false
    const started = diagnostics.enabled() ? performance.now() : null
    paint(pointerOnly)
    if (started !== null) diagnostics.record(performance.now() - started)
  }

  function retainDrawingPaths(paths: readonly Point[][]) {
    for (const [points, path] of drawingPaths) {
      if (!paths.includes(points)) {
        path.free()
        drawingPaths.delete(points)
      }
    }
  }

  function paintDrawing(drawing: NonNullable<OverlayFrame['drawing']>) {
    nativeDrawingPaths.length = 0
    for (let p = 0; p < drawing.paths.length; p++) {
      const points = drawing.paths[p]
      let native = drawingPaths.get(points)
      if (!native) {
        const needed = points.length * 2
        if (drawingPathCoords.length < needed) drawingPathCoords = new Float64Array(Math.max(needed, drawingPathCoords.length * 2))
        for (let i = 0; i < points.length; i++) {
          drawingPathCoords[i * 2] = points[i][0]
          drawingPathCoords[i * 2 + 1] = points[i][1]
        }
        native = map.prepareEditorDrawingPath(drawingPathCoords.subarray(0, needed))
        if (!native) continue
        drawingPaths.set(points, native)
      }
      nativeDrawingPaths.push(native)
    }
    if (nativeDrawingPaths.length) {
      map.drawEditorDrawingPaths(context, nativeDrawingPaths, drawing.style, drawing.color)
    }
    if (drawing.stationStyle === undefined || !drawing.stations.length) return
    map.drawEditorDrawingStations(context, drawing.stations, drawing.stationStyle, drawing.color, !!drawing.stationMeta)
  }

  function paint(pointerOnly: boolean) {
    const ratio = diagnostics.pixelRatio?.() ?? Math.min(devicePixelRatio || 1, 2)
    const w = Math.max(1, Math.round(width * ratio))
    const h = Math.max(1, Math.round(height * ratio))
    const resized = canvas.width !== w || canvas.height !== h
    const current = visible ? render(pointerOnly && !resized) : undefined
    const debug = diagnostics.debug()
    if (pointerOnly && !resized && !debug && !previousDebug && current === previousFrame) return
    previousFrame = current
    previousDebug = !!debug
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (painted) {
      if (!resized) context.clearRect(0, 0, width, height)
      painted = false
    }
    if (!current) { retainDrawingPaths([]); return }
    const { strokes, markers, pill, box, media, objects, station, stationLabel, labelOffsetPreview, textPreview, nodeDrag, drawing } = current
    retainDrawingPaths(drawing?.paths ?? [])
    if (!strokes.length && !markers.length && !pill && !box && !media && !objects && !station && !stationLabel && !labelOffsetPreview && !current.stationDraft && !textPreview && !nodeDrag && !drawing && !debug) return
    // Both camera projections are affine. Resolve the transform once per frame
    // to avoid allocating a WASM result for every vertex in the outline.
    const [ox, oy] = map.project([0, 0])
    const [xx, xy] = map.project([256, 0])
    const [yx, yy] = map.project([0, 256])
    const a = (xx - ox) / 256
    const b = (xy - oy) / 256
    const c = (yx - ox) / 256
    const d = (yy - oy) / 256
    const nextProjection = [a, b, c, d]
    // Panning changes the origin only. Keep the projected paths and translate
    // the drawing context so the outline width and dash lengths stay in pixels.
    if (nextProjection.some((value, index) => Math.abs(value - (projection[index] ?? Infinity)) > 1e-10)) {
      projection = nextProjection
      projectedPaths = new WeakMap()
    }
    const markerScale = Math.hypot(a, b)
    const project = ([x, y]: Point) => [ox + a * x + c * y, oy + b * x + d * y] as const
    painted = true
    context.lineJoin = 'round'
    context.lineCap = 'round'
    function drawObjects(preview: NonNullable<OverlayFrame['objects']>) {
      const [x, y] = project(preview.offset)
      const { scale, rotation } = preview
      context.save()
      context.transform(a, b, c, d, x, y)
      if (rotation) context.rotate(rotation)
      if (scale !== 1) context.scale(scale, scale)
      map.drawEditorDragPreview(context, preview.targets, preview.offset, scale)
      context.restore()
    }
    if (objects?.targets.length) drawObjects(objects)
    if (drawing) {
      context.save()
      context.transform(a, b, c, d, ox, oy)
      paintDrawing(drawing)
      context.restore()
    }
    if (nodeDrag) {
      context.save()
      context.transform(a, b, c, d, ox, oy)
      map.drawEditorNodeDrag(context, nodeDrag, true)
      context.restore()
    }
    if (media) {
      const [a, b, , d] = media.corners.map(project)
      context.save()
      context.globalAlpha = 0.75
      context.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1])
      context.drawImage(media.image, 0, 0, 1, 1)
      context.restore()
    }
    context.save()
    context.translate(ox, oy)
    let lastStrokeStyle = ''
    let lastLineWidth = -1
    let lastDashed: boolean | undefined
    for (const stroke of strokes) {
      if (!stroke.points.length) continue
      const dx = stroke.offset?.[0] ?? 0
      const dy = stroke.offset?.[1] ?? 0
      const x = a * dx + c * dy
      const y = b * dx + d * dy
      const scale = stroke.scale ?? 1
      const xx = a * scale
      const xy = b * scale
      const yx = c * scale
      const yy = d * scale
      const retain = scale === 1 && stroke.points.length > 16
      const translatePath = retain && (dx !== 0 || dy !== 0)
      const px0 = retain ? 0 : x
      const py0 = retain ? 0 : y
      const pad = Math.max(8, (stroke.width ?? 2) / 2 + 3)
      let cached = retain ? projectedPaths.get(stroke.points) : undefined
      if (!cached) {
        const pa = retain ? a : xx
        const pb = retain ? b : xy
        const pc = retain ? c : yx
        const pd = retain ? d : yy
        const [startX, startY] = stroke.points[0]
        let left = px0 + pa * startX + pc * startY
        let top = py0 + pb * startX + pd * startY
        let right = left
        let bottom = top
        if (retain) {
          const retained = new Path2D()
          retained.moveTo(left, top)
          for (let i = 1; i < stroke.points.length; i++) {
            const [px, py] = stroke.points[i]
            const sx = pa * px + pc * py
            const sy = pb * px + pd * py
            retained.lineTo(sx, sy)
            if (sx < left) left = sx
            else if (sx > right) right = sx
            if (sy < top) top = sy
            else if (sy > bottom) bottom = sy
          }
          if (stroke.fill) retained.closePath()
          cached = { path: retained, bounds: [left, top, right, bottom] }
          projectedPaths.set(stroke.points, cached)
        } else {
          // Quick bounds check for short strokes (<= 16 pts) to cull off-screen items before stroking
          for (let i = 1; i < stroke.points.length; i++) {
            const [px, py] = stroke.points[i]
            const sx = px0 + pa * px + pc * py
            const sy = py0 + pb * px + pd * py
            if (sx < left) left = sx
            else if (sx > right) right = sx
            if (sy < top) top = sy
            else if (sy > bottom) bottom = sy
          }
          if (right + ox < -pad || left + ox > width + pad || bottom + oy < -pad || top + oy > height + pad) continue
          context.beginPath()
          context.moveTo(px0 + pa * startX + pc * startY, py0 + pb * startX + pd * startY)
          for (let i = 1; i < stroke.points.length; i++) {
            const [px, py] = stroke.points[i]
            context.lineTo(px0 + pa * px + pc * py, py0 + pb * px + pd * py)
          }
          if (stroke.fill) context.closePath()
        }
      }
      const retained = cached?.path
      if (cached) {
        const [left, top, right, bottom] = cached.bounds
        if (right + ox + x < -pad || left + ox + x > width + pad ||
            bottom + oy + y < -pad || top + oy + y > height + pad) continue
      }
      if (translatePath) {
        context.save()
        context.translate(x, y)
      }
      if (stroke.opacity !== undefined) context.globalAlpha = stroke.opacity
      if (stroke.fill) {
        context.fillStyle = stroke.fill
        if (retained) context.fill(retained)
        else context.fill()
      }
      const strokeStyle = stroke.guide ? guideColor : stroke.color || color
      const lineWidth = stroke.width || 2
      const dashed = !!(stroke.dashed || stroke.guide)
      if (translatePath || strokeStyle !== lastStrokeStyle) {
        context.strokeStyle = strokeStyle
        if (!translatePath) lastStrokeStyle = strokeStyle
      }
      if (translatePath || lineWidth !== lastLineWidth) {
        context.lineWidth = lineWidth
        if (!translatePath) lastLineWidth = lineWidth
      }
      if (translatePath || dashed !== lastDashed) {
        context.setLineDash(dashed ? dashPattern : solidPattern)
        if (!translatePath) lastDashed = dashed
      }
      if (stroke.hover) {
        context.strokeStyle = surfaceColor
        context.lineWidth = lineWidth + 2.5
        if (retained) context.stroke(retained)
        else context.stroke()
        context.strokeStyle = stroke.color || color
        context.lineWidth = lineWidth
        if (!translatePath) {
          lastStrokeStyle = stroke.color || color
          lastLineWidth = lineWidth
        }
      }
      if (retained) context.stroke(retained)
      else context.stroke()
      if (stroke.equalLength) {
        // The stroke context already contains the camera translation.
        const [fromX, fromY] = stroke.points[0]
        const [toX, toY] = stroke.points.at(-1)!
        const ax = px0 + xx * fromX + yx * fromY
        const ay = py0 + xy * fromX + yy * fromY
        const bx = px0 + xx * toX + yx * toY
        const by = py0 + xy * toX + yy * toY
        const length = Math.hypot(bx - ax, by - ay)
        if (length > 1e-6) {
          const ux = (bx - ax) / length, uy = (by - ay) / length
          if (dashed) {
            context.setLineDash(solidPattern)
            if (!translatePath) lastDashed = false
          }
          context.beginPath()
          for (const offset of [-2, 2]) {
            const x = (ax + bx) / 2 + ux * offset
            const y = (ay + by) / 2 + uy * offset
            context.moveTo(x - uy * 5, y + ux * 5)
            context.lineTo(x + uy * 5, y - ux * 5)
          }
          context.stroke()
        }
      }
      if (stroke.opacity !== undefined) context.globalAlpha = 1
      if (translatePath) context.restore()
    }
    context.restore()
    if (station) drawObjects(station)
    if (current.stationDraft) {
      context.save()
      context.transform(a, b, c, d, ox, oy)
      map.drawEditorStationPreview(context, current.stationDraft.nodes, current.stationDraft.cluster)
      context.restore()
    }
    if (textPreview) {
      context.save()
      context.transform(a, b, c, d, ox, oy)
      map.drawEditorTextPreview(context, textPreview.target, textPreview.text, textPreview.secondaryText)
      context.restore()
    }
    if (labelOffsetPreview) {
      context.save()
      context.transform(a, b, c, d, ox, oy)
      map.drawEditorStationLabelOffset(context, labelOffsetPreview.target.id, labelOffsetPreview.path, labelOffsetPreview.value)
      context.restore()
    }
    if (stationLabel) {
      context.save()
      context.transform(a, b, c, d, ox, oy)
      const guide = map.drawEditorStationLabel(context, stationLabel)
      context.restore()
      if (guide) {
        const [gx, gy] = project(guide[1])
        context.beginPath()
        context.moveTo(...project(guide[0]))
        context.lineTo(gx, gy)
        context.strokeStyle = guideColor
        context.lineWidth = 1.5
        context.setLineDash(dashPattern)
        context.stroke()
        context.setLineDash(solidPattern)
        context.beginPath()
        context.arc(gx, gy, 7, 0, Math.PI * 2)
        context.save()
        context.globalAlpha = 0.85
        context.fillStyle = surfaceColor
        context.fill()
        context.restore()
        context.strokeStyle = guideColor
        context.lineWidth = 2
        context.stroke()
      }
    }
    context.setLineDash([])
    context.lineWidth = 1.5
    context.strokeStyle = color
    for (const marker of markers) {
      const [x, y] = project(marker.point)
      const r = Math.max(marker.radius, (marker.worldRadius ?? 0) * markerScale)
      if (!marker.label && (x + r + 3 < 0 || x - r - 3 > width || y + r + 3 < 0 || y - r - 3 > height)) continue
      context.beginPath()
      if (marker.square || marker.handle === 'corner') context.rect(x - r, y - r, r * 2, r * 2)
      else context.arc(x, y, r, 0, Math.PI * 2)
      context.strokeStyle = marker.color || color
      context.lineWidth = marker.strokeWidth ?? 1.5
      if (marker.fill || marker.handle) {
        context.fillStyle = marker.fill || surfaceColor
        context.fill()
      }
      if (marker.hover) {
        context.strokeStyle = surfaceColor
        context.lineWidth = (marker.strokeWidth ?? 1.5) + 2.5
        context.stroke()
        context.lineWidth = marker.strokeWidth ?? 1.5
        context.strokeStyle = marker.color || color
      }
      context.stroke()
      context.lineWidth = 1.5
      if (marker.plus) {
        context.beginPath()
        context.moveTo(x - 4, y)
        context.lineTo(x + 4, y)
        context.moveTo(x, y - 4)
        context.lineTo(x, y + 4)
        context.stroke()
      }
      if (marker.handle === 'rotation') {
        context.beginPath()
        context.arc(x, y, 4.5, -2.4, 1.4)
        context.moveTo(x - 2, y + 2)
        context.lineTo(x + 1, y + 4.5)
        context.lineTo(x + 3, y + 1)
        context.stroke()
      }
      if (marker.label) {
        const lx = x + r + 5
        const ly = y - r - 2
        context.save()
        context.font = markerLabelFont
        context.lineWidth = 3
        context.strokeStyle = surfaceColor
        context.strokeText(marker.label, lx, ly)
        context.fillStyle = marker.labelColor || (marker.color && marker.color !== surfaceColor ? marker.color : undefined) || color
        context.fillText(marker.label, lx, ly)
        context.restore()
      }
    }
    if (pill) {
      const [px, py] = project(pill.point)
      context.save()
      context.font = '600 11px system-ui, sans-serif'
      const textWidth = context.measureText(pill.text).width
      const padX = 8
      const pillW = textWidth + padX * 2
      const pillH = 22
      const rx = Math.max(8, Math.min(width - pillW - 8, px - pillW / 2))
      const ry = Math.max(8, Math.min(height - pillH - 8, py - pillH - 12))
      context.beginPath()
      context.roundRect(rx, ry, pillW, pillH, 11)
      context.globalAlpha = 0.92
      context.fillStyle = elevatedColor
      context.fill()
      context.globalAlpha = 1
      context.strokeStyle = borderColor
      context.lineWidth = 1
      context.stroke()
      context.fillStyle = textColor
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(pill.text, rx + pillW / 2, ry + pillH / 2 + 0.5)
      context.restore()
    }
    if (box) {
      const [x, y, maxX, maxY] = box
      context.strokeStyle = color
      context.save()
      context.globalAlpha = 0.12
      context.fillStyle = color
      context.fillRect(x, y, maxX - x, maxY - y)
      context.restore()
      context.setLineDash([5, 4])
      context.strokeRect(x, y, maxX - x, maxY - y)
    }
    if (debug) {
      const stats = map.getEditorRenderStats()
      const trace = ([l, t, r, b]: Bounds) => {
        context.beginPath()
        context.moveTo(...project([l, t]))
        context.lineTo(...project([r, t]))
        context.lineTo(...project([r, b]))
        context.lineTo(...project([l, b]))
        context.closePath()
      }
      if (debug.damage) {
        const now = performance.now()
        if (stats?.damageBounds) {
          const key = stats.damageBounds.join(',')
          if (key !== lastDamageKey) {
            lastDamageKey = key
            damageHistory.push({ bounds: stats.damageBounds, time: now })
            if (damageHistory.length > 24) damageHistory.shift()
          }
        }
        while (damageHistory.length && now - damageHistory[0].time >= 700) damageHistory.shift()
        context.setLineDash(solidPattern)
        for (const entry of damageHistory) {
          const alpha = Math.max(0, 1 - (now - entry.time) / 700)
          trace(entry.bounds)
          context.save()
          context.fillStyle = warningColor
          context.globalAlpha = 0.16 * alpha
          context.fill()
          context.strokeStyle = warningColor
          context.globalAlpha = 0.9 * alpha
          context.stroke()
          context.restore()
        }
        if (damageHistory.length) invalidate()
      } else if (damageHistory.length) {
        damageHistory.length = 0
        lastDamageKey = ''
      }
      if (debug.viewport) {
        context.strokeStyle = infoColor
        context.setLineDash(dashPattern)
        context.strokeRect(2, 2, width - 4, height - 4)
        if (stats?.sceneBounds) {
          context.strokeStyle = successColor
          trace(stats.sceneBounds)
          context.stroke()
        }
        if (debug.cursor) {
          context.strokeStyle = warningColor
          context.beginPath()
          context.arc(...debug.cursor, debug.radius, 0, 2 * Math.PI)
          context.stroke()
        }
      }
    }
  }

  function invalidate() {
    invalidated = true
    updatePointer()
  }

  function updatePointer() {
    if (!suspended && !frame) frame = requestAnimationFrame(draw)
  }

  const observer = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
    invalidate()
  })
  observer.observe(canvas)

  return {
    invalidate,
    updatePointer,
    setVisible(value: boolean) { visible = value; invalidate() },
    setSuspended(value: boolean) {
      if (suspended === value) return
      suspended = value
      canvas.style.visibility = value ? 'hidden' : ''
      if (value) {
        cancelAnimationFrame(frame)
        frame = 0
      } else invalidate()
    },
    destroy() {
      retainDrawingPaths([])
      observer.disconnect()
      themeObserver.disconnect()
      cancelAnimationFrame(frame)
      frame = 0
      canvas.style.visibility = ''
    },
  }
}
