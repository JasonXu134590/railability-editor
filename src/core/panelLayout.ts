import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'

export type LayoutPanel = 'content' | 'inspector'
export type DockSide = 'left' | 'right'
export type PanelDock = DockSide | 'float'
type Rect = { x: number; y: number; width: number; height: number }
type Placement = Rect & { dock: PanelDock }
type Layout = Record<LayoutPanel, Placement>
type Point = [number, number]
type PanelGesture = {
  panel: LayoutPanel; pointer: number; kind: 'move' | 'resize'; start: Point; point: Point
  origin: Rect; area: Rect; offset: Point; dock: PanelDock; blockedSide?: DockSide; next?: Rect; target: PanelDock
}

const key = 'railx.next.panelLayout'
const defaults: Layout = {
  content: { dock: 'left', x: 90, y: 100, width: 272, height: 480 },
  inspector: { dock: 'right', x: 430, y: 100, width: 312, height: 520 },
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function readLayout(): Layout {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null')
    const read = (panel: LayoutPanel): Placement => {
      const saved = stored?.[panel]
      if (!saved || !['left', 'right', 'float'].includes(saved.dock)) return defaults[panel]
      const value = (field: keyof Rect) => Number.isFinite(saved[field])
        ? clamp(saved[field], 0, 10_000) : defaults[panel][field]
      return { dock: saved.dock, x: value('x'), y: value('y'), width: value('width'), height: value('height') }
    }
    return { content: read('content'), inspector: read('inspector') }
  } catch { return defaults }
}

function fit(rect: Rect, area: Rect): Rect {
  const width = clamp(rect.width, 240, Math.max(240, area.width - 16))
  const height = clamp(rect.height, 180, Math.max(180, area.height - 16))
  return {
    width, height,
    x: clamp(rect.x, area.x + 8, area.x + area.width - width - 8),
    y: clamp(rect.y, area.y + 8, area.y + area.height - height - 8),
  }
}

function writeRect(element: HTMLElement, rect: Rect) {
  element.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`
  element.style.width = rect.width + 'px'
  element.style.height = rect.height + 'px'
}

function clearRect(element?: HTMLElement) {
  if (!element) return
  element.style.removeProperty('transform')
  element.style.removeProperty('width')
  element.style.removeProperty('height')
}

export function usePanelLayout(
  workspace: Ref<HTMLElement | undefined>, enabled: Ref<boolean>,
  dockTarget: (side: DockSide, panel: LayoutPanel, area: Rect) => Rect,
) {
  const layout = shallowRef<Layout>(readLayout())
  const preview = ref<HTMLElement>()
  const moving = ref<LayoutPanel>()
  const front = ref<LayoutPanel>('inspector')
  const area = shallowRef<Rect>({ x: 58, y: 44, width: window.innerWidth - 58, height: window.innerHeight - 68 })
  const windows: Partial<Record<LayoutPanel, HTMLElement>> = {}
  const dockingEffects: Partial<Record<LayoutPanel, Animation>> = {}
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let gesture: PanelGesture | undefined
  let frame = 0
  let observer: ResizeObserver | undefined

  function bounds() {
    const root = workspace.value
    const stage = root?.querySelector('.canvas-stage')
    if (!root || !stage) return area.value
    const outer = root.getBoundingClientRect()
    const map = stage.getBoundingClientRect()
    const rail = root.querySelector('.rail-bar')?.getBoundingClientRect().right ?? outer.left
    return { x: rail - outer.left, y: map.top - outer.top, width: outer.right - rail, height: map.height }
  }

  function refresh() {
    const next = bounds()
    const current = area.value
    if (next.x !== current.x || next.y !== current.y || next.width !== current.width || next.height !== current.height) area.value = next
  }

  function panelRect(panel: LayoutPanel) {
    const panelBox = windows[panel]?.getBoundingClientRect()
    const rootBox = workspace.value?.getBoundingClientRect()
    if (!panelBox || !rootBox) return fit(layout.value[panel], bounds())
    return { x: panelBox.left - rootBox.left, y: panelBox.top - rootBox.top, width: panelBox.width, height: panelBox.height }
  }

  function save(value: Layout) {
    layout.value = value
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* unavailable */ }
  }

  function animateDock(panel: LayoutPanel) {
    dockingEffects[panel]?.cancel()
    if (reducedMotion.matches) return
    dockingEffects[panel] = windows[panel]?.animate([{ opacity: 0.9 }, { opacity: 1 }], {
      duration: 140, easing: 'ease-out',
    })
  }

  function dock(panel: LayoutPanel, side: PanelDock) {
    const placement = layout.value[panel]
    if (placement.dock === side) return
    front.value = panel
    const rect = panelRect(panel)
    const next = side === 'float'
      ? fit({ ...placement, x: rect.x + 24, y: Math.max(placement.y, rect.y + 56) }, bounds())
      : placement
    save({ ...layout.value, [panel]: { ...next, dock: side } })
    animateDock(panel)
  }

  function style(panel: LayoutPanel) {
    const rect = fit(layout.value[panel], area.value)
    return { '--panel-x': rect.x + 'px', '--panel-y': rect.y + 'px', '--panel-width': rect.width + 'px', '--panel-height': rect.height + 'px' }
  }

  function begin(event: PointerEvent, panel: LayoutPanel, kind: PanelGesture['kind'], placement: PanelDock) {
    if (!enabled.value || gesture || event.button !== 0 || !event.isPrimary) return
    if (!(event.target instanceof Element) || !workspace.value) return
    const target = event.target
    if (kind === 'move' && (!target.closest('.panel-heading') || target.closest('button:not(.panel-grip), input, select, textarea, a, summary'))) return
    const workspaceElement = workspace.value
    event.preventDefault()
    target.closest<HTMLButtonElement>('.panel-grip, .panel-resize')?.focus({ preventScroll: true })
    front.value = panel
    dockingEffects[panel]?.cancel()
    const root = workspaceElement.getBoundingClientRect()
    const rect = panelRect(panel)
    const area = bounds()
    const start: Point = [event.clientX - root.left, event.clientY - root.top]
    const floating = fit(layout.value[panel], area)
    const origin = placement === 'float' ? rect : {
      ...floating,
      x: start[0] - clamp((start[0] - rect.x) / rect.width, 0, 1) * floating.width,
      y: start[1] - (start[1] - rect.y),
    }
    gesture = {
      panel, kind, pointer: event.pointerId, start, point: start, origin, area, offset: [root.left, root.top],
      dock: placement, blockedSide: placement === 'float' ? undefined : placement, target: 'float',
    }
    workspaceElement.classList.add('panel-gesture-active')
    attachGestureListeners()
    if (event.isTrusted) {
      try { workspaceElement.setPointerCapture(event.pointerId) } catch { /* pointer no longer active */ }
    }
  }

  function paint() {
    frame = 0
    const current = gesture
    if (!current?.next) return
    const { area, origin, kind, point, start, panel } = current
    const dx = point[0] - start[0]
    const dy = point[1] - start[1]
    if (kind === 'resize') {
      current.next = {
        ...origin,
        width: clamp(origin.width + dx, 240, area.x + area.width - origin.x - 8),
        height: clamp(origin.height + dy, 180, area.y + area.height - origin.y - 8),
      }
    } else {
      current.next = fit({ ...origin, x: origin.x + dx, y: origin.y + dy }, area)
      const right = area.x + area.width
      const atSide: PanelDock = point[0] <= area.x + 68 ? 'left' : point[0] >= right - 68 ? 'right' : 'float'
      if (current.blockedSide && atSide !== current.blockedSide) current.blockedSide = undefined
      const movingAway = atSide === 'left' ? dx > 0 : dx < 0
      current.target = point[1] >= area.y && point[1] <= area.y + area.height &&
        atSide !== 'float' && atSide !== current.blockedSide && (atSide !== current.dock || !movingAway) ? atSide : 'float'
      if (preview.value) {
        preview.value.hidden = current.target === 'float'
        if (current.target !== 'float') writeRect(preview.value, dockTarget(current.target, panel, area))
      }
    }
    const element = windows[panel]
    if (element) writeRect(element, current.next)
  }

  function move(event: PointerEvent) {
    if (!gesture || gesture.pointer !== event.pointerId) return
    gesture.point = [event.clientX - gesture.offset[0], event.clientY - gesture.offset[1]]
    if (!gesture.next && Math.hypot(gesture.point[0] - gesture.start[0], gesture.point[1] - gesture.start[1]) < 4) return
    event.preventDefault()
    if (!gesture.next) {
      gesture.next = gesture.origin
      paint()
      if (gesture.kind === 'move') {
        moving.value = gesture.panel
        if (gesture.dock !== 'float') animateDock(gesture.panel)
      }
      return
    }
    if (!frame) frame = requestAnimationFrame(paint)
  }

  function finish(cancel = true, event?: PointerEvent) {
    if (!gesture || event && gesture.pointer !== event.pointerId) return
    if (event && !cancel && gesture.next) move(event)
    cancelAnimationFrame(frame)
    frame = 0
    const current = gesture
    if (!cancel && current.next) {
      paint()
      const { panel, target, next } = current
      const rect = target === 'float' ? next : layout.value[panel]
      save({ ...layout.value, [panel]: { ...rect, dock: target } })
      if (current.kind === 'move' && target !== 'float') animateDock(panel)
    }
    gesture = undefined
    detachGestureListeners()
    moving.value = undefined
    clearRect(windows[current.panel])
    const workspaceElement = workspace.value
    workspaceElement?.classList.remove('panel-gesture-active')
    if (workspaceElement?.hasPointerCapture(current.pointer)) workspaceElement.releasePointerCapture(current.pointer)
    if (preview.value) preview.value.hidden = true
    refresh()
  }

  function nudge(event: KeyboardEvent, panel: LayoutPanel, resize = false) {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!enabled.value || !delta) return
    event.preventDefault()
    event.stopPropagation()
    const placement = layout.value[panel]
    const area = bounds()
    const rect = placement.dock === 'float' ? fit(placement, area) : panelRect(panel)
    const amount = event.shiftKey ? 40 : resize ? 16 : 10
    const [dx, dy] = delta.map(value => value * amount)
    const next = resize ? {
      ...rect,
      width: clamp(rect.width + dx, 240, area.x + area.width - rect.x - 8),
      height: clamp(rect.height + dy, 180, area.y + area.height - rect.y - 8),
    } : fit({ ...placement, x: rect.x + dx, y: rect.y + dy }, area)
    save({ ...layout.value, [panel]: { ...next, dock: 'float' } })
    if (placement.dock !== 'float') {
      animateDock(panel)
      void nextTick(() => windows[panel]?.querySelector<HTMLElement>('.panel-grip')?.focus())
    }
  }

  const up = (event: PointerEvent) => finish(false, event)
  const cancel = (event: PointerEvent) => finish(true, event)
  const blur = () => finish()
  function escape(event: KeyboardEvent) {
    if (!gesture || event.key !== 'Escape') return
    event.preventDefault()
    event.stopImmediatePropagation()
    finish()
  }

  let listenersAttached = false
  function attachGestureListeners() {
    if (listenersAttached) return
    listenersAttached = true
    window.addEventListener('pointermove', move, { capture: true, passive: false })
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', cancel, true)
    window.addEventListener('keydown', escape, true)
    window.addEventListener('blur', blur)
  }
  function detachGestureListeners() {
    if (!listenersAttached) return
    listenersAttached = false
    window.removeEventListener('pointermove', move, true)
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', cancel, true)
    window.removeEventListener('keydown', escape, true)
    window.removeEventListener('blur', blur)
  }

  watch(enabled, active => {
    if (active) refresh()
    else finish()
  }, { flush: 'post' })
  onMounted(() => {
    refresh()
    observer = new ResizeObserver(() => { if (!gesture) refresh() })
    if (workspace.value) observer.observe(workspace.value)
  })
  onBeforeUnmount(() => {
    finish()
    detachGestureListeners()
    observer?.disconnect()
  })

  function reset() {
    const previous = layout.value
    save(defaults)
    for (const panel of ['content', 'inspector'] as const) {
      if (previous[panel].dock !== defaults[panel].dock) animateDock(panel)
    }
  }

  return { layout, preview, moving, front, windows, dock, style, begin, nudge, refresh, reset }
}
