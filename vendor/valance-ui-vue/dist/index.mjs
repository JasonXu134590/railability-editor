import { defineComponent as fe, computed as E, openBlock as s, createElementBlock as u, normalizeClass as L, Fragment as ce, renderList as ke, createBlock as be, resolveDynamicComponent as Oa, mergeProps as gl, createCommentVNode as x, renderSlot as ue, ref as M, withKeys as pa, withModifiers as Fe, createElementVNode as f, unref as g, createVNode as Q, toDisplayString as k, useId as Na, watch as Be, onMounted as Ie, onBeforeUnmount as Ae, normalizeStyle as se, withCtx as xe, nextTick as Ue, Teleport as Mt, Transition as Je, withDirectives as tt, vModelText as Ht, vShow as gt, createTextVNode as lt, useSlots as bl, readonly as yl } from "vue";
const ie = (e, i = {}) => ({
  tag: "path",
  attrs: { d: e, stroke: "currentColor", "stroke-width": 1.4, ...i }
}), Ke = (e, i, a, t = {}) => ({
  tag: "circle",
  attrs: { cx: e, cy: i, r: a, stroke: "currentColor", "stroke-width": 1.4, ...t }
}), Re = (e, i, a, t, l = {}) => ({
  tag: "rect",
  attrs: { x: e, y: i, width: a, height: t, stroke: "currentColor", "stroke-width": 1.35, ...l }
}), oe = (e, i, a, t, l = {}) => ({
  tag: "line",
  attrs: { x1: e, y1: i, x2: a, y2: t, stroke: "currentColor", "stroke-width": 1.45, ...l }
}), aa = {
  files: [
    Re(2, 2, 8, 10, { "stroke-width": 1.4 }),
    ie("M10 5H13.5V14H5.5V12")
  ],
  search: [
    Ke(7, 7, 4.5, { "stroke-width": 1.5 }),
    oe(10.4, 10.4, 14, 14, { "stroke-width": 1.6 })
  ],
  folder: [ie("M1.5 3H6.2L7.7 4.8H14.5V13H1.5V3Z", { "stroke-width": 1.35 })],
  "folder-open": [
    ie("M1.5 3H6.2L7.7 4.8H13.5V7H3.2L1.5 13V3Z", { "stroke-width": 1.35 }),
    ie("M1.5 13L3.2 7H14.8L13.1 13H1.5Z", { "stroke-width": 1.35 })
  ],
  doc: [
    ie("M3 1.5H10L13 4.5V14.5H3V1.5Z", { "stroke-width": 1.35 }),
    ie("M10 1.5V4.5H13", { "stroke-width": 1.35 }),
    oe(5.2, 7.5, 10.8, 7.5, { "stroke-width": 1.2 }),
    oe(5.2, 10.5, 9.2, 10.5, { "stroke-width": 1.2 })
  ],
  book: [
    Re(2.2, 2, 11.6, 12),
    oe(5.5, 2, 5.5, 14, { "stroke-width": 1.35 }),
    oe(7.8, 5.5, 11.4, 5.5, { "stroke-width": 1.2 }),
    oe(7.8, 8.5, 11.4, 8.5, { "stroke-width": 1.2 })
  ],
  tree: [
    oe(2, 3.5, 14, 3.5, { "stroke-width": 1.4 }),
    oe(5, 8, 14, 8, { "stroke-width": 1.4 }),
    oe(5, 12.5, 14, 12.5, { "stroke-width": 1.4 }),
    ie("M2.5 5V12.5H4.2", { "stroke-width": 1.2 })
  ],
  tiles: [
    Re(2, 2, 5, 5),
    Re(9, 2, 5, 5),
    Re(2, 9, 5, 5),
    Re(9, 9, 5, 5)
  ],
  "chevron-right": [ie("M6 3.5L10.5 8L6 12.5", { "stroke-width": 1.45 })],
  "chevron-left": [ie("M10 3.5L5.5 8L10 12.5", { "stroke-width": 1.45 })],
  "chevron-down": [ie("M3.5 6L8 10.5L12.5 6", { "stroke-width": 1.45 })],
  "chevron-up": [ie("M3.5 10L8 5.5L12.5 10", { "stroke-width": 1.45 })],
  close: [
    oe(4, 4, 12, 12, { "stroke-width": 1.5 }),
    oe(12, 4, 4, 12, { "stroke-width": 1.5 })
  ],
  "panel-left": [
    Re(1.5, 2.5, 13, 11),
    oe(5.8, 2.5, 5.8, 13.5, { "stroke-width": 1.35 }),
    { tag: "rect", attrs: { x: 2.2, y: 3.2, width: 3, height: 9.6, fill: "currentColor", "fill-opacity": 0.4 } }
  ],
  "panel-right": [
    Re(1.5, 2.5, 13, 11),
    oe(10.2, 2.5, 10.2, 13.5, { "stroke-width": 1.35 }),
    { tag: "rect", attrs: { x: 10.8, y: 3.2, width: 3, height: 9.6, fill: "currentColor", "fill-opacity": 0.4 } }
  ],
  sun: [
    Ke(8, 8, 3, { "stroke-width": 1.45 }),
    oe(8, 1.2, 8, 3),
    oe(8, 13, 8, 14.8),
    oe(1.2, 8, 3, 8),
    oe(13, 8, 14.8, 8),
    oe(3.2, 3.2, 4.5, 4.5),
    oe(11.5, 11.5, 12.8, 12.8),
    oe(12.8, 3.2, 11.5, 4.5),
    oe(4.5, 11.5, 3.2, 12.8)
  ],
  moon: [ie("M12.6 9.8A5.2 5.2 0 0 1 6.2 3.4A5.5 5.5 0 1 0 12.6 9.8Z", { "stroke-width": 1.45 })],
  comment: [
    ie("M2 2.5H14V11H6.5L3 14V11H2V2.5Z", { "stroke-width": 1.35 }),
    oe(5, 5.8, 11, 5.8, { "stroke-width": 1.25 }),
    oe(5, 8.2, 9, 8.2, { "stroke-width": 1.25 })
  ],
  settings: [
    Ke(8, 8, 2.4),
    Ke(8, 8, 5.1, { "stroke-width": 1.35, "stroke-dasharray": "2.4 1.6" })
  ],
  expand: [ie("M4 6L8 2.5L12 6"), ie("M4 10L8 13.5L12 10")],
  collapse: [ie("M4 3L8 6.5L12 3"), ie("M4 13L8 9.5L12 13")],
  "arrow-left": [oe(13, 8, 3.5, 8), ie("M7.5 4L3.5 8L7.5 12", { "stroke-width": 1.45 })],
  "arrow-right": [oe(3, 8, 12.5, 8), ie("M8.5 4L12.5 8L8.5 12", { "stroke-width": 1.45 })],
  "arrow-up": [oe(8, 13, 8, 3.5), ie("M4 7.5L8 3.5L12 7.5", { "stroke-width": 1.45 })],
  "arrow-down": [oe(8, 3, 8, 12.5), ie("M4 8.5L8 12.5L12 8.5", { "stroke-width": 1.45 })],
  reset: [ie("M12.5 8A4.5 4.5 0 1 1 11.2 4.8"), ie("M11.5 2V5.2H8.3")],
  refresh: [ie("M12.5 8A4.5 4.5 0 1 1 11.2 4.8"), ie("M11.5 2V5.2H8.3")],
  curve: [
    ie("M2 13.5H14", { "stroke-width": 1.35 }),
    ie("M2 13.5V2.5", { "stroke-width": 1.35 }),
    ie("M2.5 12C4.2 12 5.2 4 7.2 4C9.2 4 10.6 9.8 14 10.8", { "stroke-width": 1.5 }),
    { tag: "circle", attrs: { cx: 7.2, cy: 4, r: 1.4, fill: "currentColor" } }
  ],
  clock: [Ke(8, 8, 5.6), ie("M8 4.6V8.2L10.6 9.8")],
  flask: [
    ie("M6 2H10M6.8 2V5.8L3 13.2H13L9.2 5.8V2", { "stroke-width": 1.35 }),
    oe(4.8, 10.2, 11.2, 10.2, { "stroke-width": 1.25 })
  ],
  calendar: [
    Re(2, 3.2, 12, 10.6),
    oe(2, 6.4, 14, 6.4, { "stroke-width": 1.35 }),
    oe(5.2, 1.8, 5.2, 4.4, { "stroke-width": 1.4 }),
    oe(10.8, 1.8, 10.8, 4.4, { "stroke-width": 1.4 }),
    { tag: "rect", attrs: { x: 4.8, y: 8.6, width: 2.2, height: 2.2, fill: "currentColor" } },
    { tag: "rect", attrs: { x: 9, y: 8.6, width: 2.2, height: 2.2, fill: "currentColor" } }
  ],
  biotech: [
    Ke(8, 4.2, 2.2, { "stroke-width": 1.35 }),
    ie("M8 6.4V11.2", { "stroke-width": 1.35 }),
    ie("M4.2 13.5H11.8", { "stroke-width": 1.45 }),
    ie("M5.5 9.2H10.5", { "stroke-width": 1.35 })
  ],
  sliders: [
    oe(2, 4.5, 4.2, 4.5, { "stroke-width": 1.35 }),
    oe(7.8, 4.5, 14, 4.5, { "stroke-width": 1.35 }),
    { tag: "circle", attrs: { cx: 6, cy: 4.5, r: 1.7, fill: "none", stroke: "currentColor", "stroke-width": 1.35 } },
    oe(2, 11.5, 8.4, 11.5, { "stroke-width": 1.35 }),
    oe(12, 11.5, 14, 11.5, { "stroke-width": 1.35 }),
    { tag: "circle", attrs: { cx: 10.2, cy: 11.5, r: 1.7, fill: "none", stroke: "currentColor", "stroke-width": 1.35 } }
  ],
  plus: [oe(8, 3, 8, 13, { "stroke-width": 1.6 }), oe(3, 8, 13, 8, { "stroke-width": 1.6 })],
  minus: [oe(3, 8, 13, 8, { "stroke-width": 1.6 })],
  pill: [Re(2.2, 5, 11.6, 6, { rx: 3 }), oe(8, 5, 8, 11, { "stroke-width": 1.35 })],
  edit: [ie("M2.5 13.5H5.5L13 6L10 3L2.5 10.5V13.5Z", { "stroke-width": 1.35 })],
  trash: [
    oe(2.5, 4.2, 13.5, 4.2, { "stroke-width": 1.35 }),
    ie("M5.6 4.2V2.4H10.4V4.2", { "stroke-width": 1.35 }),
    ie("M4.2 4.2L4.8 13.5H11.2L11.8 4.2", { "stroke-width": 1.35 })
  ],
  play: [ie("M4.5 3L13 8L4.5 13V3Z", { "stroke-width": 1.35, fill: "currentColor", "fill-opacity": 0.2 })],
  check: [ie("M3 8.2L6.5 11.7L13 4.5", { "stroke-width": 1.6 })],
  download: [
    oe(8, 2.5, 8, 10.5),
    ie("M4.8 7.5L8 10.7L11.2 7.5", { "stroke-width": 1.45 }),
    oe(2.5, 13.5, 13.5, 13.5)
  ],
  upload: [
    oe(8, 10.5, 8, 2.5),
    ie("M4.8 5.7L8 2.5L11.2 5.7", { "stroke-width": 1.45 }),
    oe(2.5, 13.5, 13.5, 13.5)
  ],
  bell: [
    ie("M4.2 10.5V7.2A3.8 3.8 0 0 1 11.8 7.2V10.5L13.2 12H2.8L4.2 10.5Z", { "stroke-width": 1.35 }),
    ie("M6.5 13.5A1.5 1.5 0 0 0 9.5 13.5", { "stroke-width": 1.35 })
  ],
  home: [
    ie("M2.2 7.6L8 2.5L13.8 7.6V13.8H10V9.6H6V13.8H2.2V7.6Z", { "stroke-width": 1.35 })
  ],
  menu: [
    oe(2.2, 4.2, 13.8, 4.2),
    oe(2.2, 8, 13.8, 8),
    oe(2.2, 11.8, 13.8, 11.8)
  ],
  "external-link": [
    ie("M9.5 2.5H13.5V6.5"),
    oe(13.5, 2.5, 7.5, 8.5),
    ie("M11.5 9V13.5H2.5V4.5H7", { "stroke-width": 1.35 })
  ],
  link: [
    ie("M6.8 9.2L9.2 6.8", { "stroke-width": 1.4 }),
    ie("M5.5 10.5L4.2 11.8A2.4 2.4 0 0 1 4.2 8.4L6.2 6.4A2.4 2.4 0 0 1 9.6 6.4"),
    ie("M10.5 5.5L11.8 4.2A2.4 2.4 0 0 1 11.8 7.6L9.8 9.6A2.4 2.4 0 0 1 6.4 9.6")
  ],
  compass: [
    Ke(8, 8, 6),
    { tag: "polygon", attrs: { points: "10.6,5.4 6.6,6.8 5.4,10.6 9.4,9.2", stroke: "currentColor", "stroke-width": 1.25, fill: "currentColor", "fill-opacity": 0.2 } }
  ],
  copy: [
    Re(5.2, 5.2, 8.3, 8.3),
    ie("M10.8 5.2V2.5H2.5V10.8H5.2", { "stroke-width": 1.35 })
  ],
  share: [
    Ke(12, 3.4, 1.7),
    Ke(4, 8, 1.7),
    Ke(12, 12.6, 1.7),
    oe(5.5, 7.1, 10.5, 4.3, { "stroke-width": 1.3 }),
    oe(5.5, 8.9, 10.5, 11.7, { "stroke-width": 1.3 })
  ],
  filter: [ie("M2 3H14L9.4 8.5V13.2L6.6 11.8V8.5L2 3Z", { "stroke-width": 1.35 })],
  sort: [
    oe(5, 2.8, 5, 13.2),
    ie("M2.6 5.2L5 2.8L7.4 5.2"),
    oe(11, 13.2, 11, 2.8),
    ie("M8.6 10.8L11 13.2L13.4 10.8")
  ],
  "more-horizontal": [
    { tag: "circle", attrs: { cx: 3.5, cy: 8, r: 1.2, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 8, cy: 8, r: 1.2, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 12.5, cy: 8, r: 1.2, fill: "currentColor" } }
  ],
  "more-vertical": [
    { tag: "circle", attrs: { cx: 8, cy: 3.5, r: 1.2, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 8, cy: 8, r: 1.2, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 8, cy: 12.5, r: 1.2, fill: "currentColor" } }
  ],
  eye: [
    ie("M1.6 8C3.1 5 5.4 3.6 8 3.6C10.6 3.6 12.9 5 14.4 8C12.9 11 10.6 12.4 8 12.4C5.4 12.4 3.1 11 1.6 8Z", { "stroke-width": 1.35 }),
    Ke(8, 8, 1.9)
  ],
  "eye-off": [
    ie("M1.6 8C3.1 5 5.4 3.6 8 3.6C10.6 3.6 12.9 5 14.4 8C12.9 11 10.6 12.4 8 12.4C5.4 12.4 3.1 11 1.6 8Z", { "stroke-width": 1.35 }),
    oe(2.5, 2.5, 13.5, 13.5, { "stroke-width": 1.45 })
  ],
  lock: [
    Re(3.2, 7, 9.6, 6.8),
    ie("M5.2 7V4.8A2.8 2.8 0 0 1 10.8 4.8V7", { "stroke-width": 1.35 }),
    { tag: "circle", attrs: { cx: 8, cy: 10.4, r: 1, fill: "currentColor" } }
  ],
  unlock: [
    Re(3.2, 7, 9.6, 6.8),
    ie("M5.2 7V4.8A2.8 2.8 0 0 1 10.4 3.6", { "stroke-width": 1.35 })
  ],
  pin: [
    ie("M5 2.5H11L10.2 7.2L12.5 9.2H3.5L5.8 7.2L5 2.5Z", { "stroke-width": 1.35 }),
    oe(8, 9.2, 8, 14.2)
  ],
  bookmark: [ie("M3.8 2.2H12.2V14L8 11.2L3.8 14V2.2Z", { "stroke-width": 1.35 })],
  heart: [ie("M8 13.4C8 13.4 2.2 9.6 2.2 5.7A3.1 3.1 0 0 1 8 4.2A3.1 3.1 0 0 1 13.8 5.7C13.8 9.6 8 13.4 8 13.4Z", { "stroke-width": 1.35 })],
  star: [
    { tag: "polygon", attrs: { points: "8,1.8 9.9,5.6 14.1,6.2 11,9.2 11.8,13.4 8,11.4 4.2,13.4 5,9.2 1.9,6.2 6.1,5.6", stroke: "currentColor", "stroke-width": 1.3 } }
  ],
  send: [
    ie("M2 8L14 2.5L10.5 14L7.8 9.2L2 8Z", { "stroke-width": 1.35 }),
    oe(7.8, 9.2, 14, 2.5, { "stroke-width": 1.25 })
  ],
  info: [
    Ke(8, 8, 5.8),
    oe(8, 7.2, 8, 11.2, { "stroke-width": 1.5 }),
    { tag: "circle", attrs: { cx: 8, cy: 4.8, r: 0.9, fill: "currentColor" } }
  ],
  warning: [
    { tag: "polygon", attrs: { points: "8,2.2 14.2,13.2 1.8,13.2", stroke: "currentColor", "stroke-width": 1.35 } },
    oe(8, 6.2, 8, 9.6, { "stroke-width": 1.45 }),
    { tag: "circle", attrs: { cx: 8, cy: 11.4, r: 0.85, fill: "currentColor" } }
  ],
  "alert-circle": [
    Ke(8, 8, 5.8),
    oe(8, 4.8, 8, 8.8, { "stroke-width": 1.5 }),
    { tag: "circle", attrs: { cx: 8, cy: 11.1, r: 0.9, fill: "currentColor" } }
  ],
  "check-circle": [
    Ke(8, 8, 5.8),
    ie("M5.3 8.2L7.2 10.1L10.9 6.1", { "stroke-width": 1.45 })
  ],
  "help-circle": [
    Ke(8, 8, 5.8),
    ie("M6.3 6.2A1.8 1.8 0 0 1 9.8 6.8C9.8 8 8 8.3 8 9.5", { "stroke-width": 1.35 }),
    { tag: "circle", attrs: { cx: 8, cy: 11.5, r: 0.85, fill: "currentColor" } }
  ],
  sparkles: [
    ie("M8 2L9.2 6.8L14 8L9.2 9.2L8 14L6.8 9.2L2 8L6.8 6.8L8 2Z", { "stroke-width": 1.25 })
  ],
  code: [
    ie("M5.5 4.5L2 8L5.5 11.5"),
    ie("M10.5 4.5L14 8L10.5 11.5"),
    oe(9, 3.2, 7, 12.8, { "stroke-width": 1.3 })
  ],
  terminal: [
    Re(1.8, 2.5, 12.4, 11),
    ie("M4.5 6L7 8L4.5 10"),
    oe(8.5, 10.5, 11.8, 10.5)
  ],
  tag: [
    ie("M2.5 2.5H7.8L13.5 8.2L8.2 13.5L2.5 7.8V2.5Z", { "stroke-width": 1.35 }),
    { tag: "circle", attrs: { cx: 5.5, cy: 5.5, r: 1, fill: "currentColor" } }
  ],
  hash: [
    oe(5.8, 2.5, 4.4, 13.5),
    oe(11.6, 2.5, 10.2, 13.5),
    oe(2.5, 5.8, 13.8, 5.8),
    oe(2.2, 10.2, 13.5, 10.2)
  ],
  layers: [
    { tag: "polygon", attrs: { points: "8,2.2 14,5.4 8,8.6 2,5.4", stroke: "currentColor", "stroke-width": 1.3 } },
    ie("M2 8.2L8 11.4L14 8.2", { "stroke-width": 1.3 }),
    ie("M2 10.8L8 14L14 10.8", { "stroke-width": 1.3 })
  ],
  palette: [
    Ke(8, 8, 5.8),
    { tag: "circle", attrs: { cx: 6, cy: 6.2, r: 1, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 10, cy: 6.2, r: 1, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 5.6, cy: 9.6, r: 1, fill: "currentColor" } },
    { tag: "circle", attrs: { cx: 10, cy: 10.4, r: 1.3, stroke: "currentColor", "stroke-width": 1.2 } }
  ],
  type: [
    oe(3, 3.2, 13, 3.2, { "stroke-width": 1.5 }),
    oe(8, 3.2, 8, 13.2, { "stroke-width": 1.5 }),
    oe(5.8, 13.2, 10.2, 13.2, { "stroke-width": 1.4 })
  ],
  layout: [
    Re(1.8, 2.2, 12.4, 11.6),
    oe(1.8, 5.6, 14.2, 5.6, { "stroke-width": 1.3 }),
    oe(6, 5.6, 6, 13.8, { "stroke-width": 1.3 })
  ],
  smartphone: [
    Re(4.2, 1.8, 7.6, 12.4),
    oe(6.6, 12.2, 9.4, 12.2, { "stroke-width": 1.4 })
  ],
  tablet: [
    Re(2.6, 1.8, 10.8, 12.4),
    oe(6.6, 12.2, 9.4, 12.2, { "stroke-width": 1.4 })
  ],
  monitor: [
    Re(1.8, 2.5, 12.4, 8.8),
    oe(8, 11.3, 8, 13.6),
    oe(5, 13.6, 11, 13.6)
  ],
  grid: [
    Re(2, 2, 5, 5),
    Re(9, 2, 5, 5),
    Re(2, 9, 5, 5),
    Re(9, 9, 5, 5)
  ],
  list: [
    { tag: "rect", attrs: { x: 2.2, y: 3.1, width: 1.8, height: 1.8, fill: "currentColor" } },
    oe(5.8, 4, 13.8, 4),
    { tag: "rect", attrs: { x: 2.2, y: 7.1, width: 1.8, height: 1.8, fill: "currentColor" } },
    oe(5.8, 8, 13.8, 8),
    { tag: "rect", attrs: { x: 2.2, y: 11.1, width: 1.8, height: 1.8, fill: "currentColor" } },
    oe(5.8, 12, 13.8, 12)
  ],
  user: [
    Ke(8, 5.2, 2.6),
    ie("M3 13.5C3.4 10.7 5.5 9.2 8 9.2C10.5 9.2 12.6 10.7 13 13.5", { "stroke-width": 1.4 })
  ],
  archive: [
    Re(2, 2.4, 12, 3.2),
    ie("M3 5.6V13.4H13V5.6", { "stroke-width": 1.35 }),
    oe(6.2, 8.5, 9.8, 8.5, { "stroke-width": 1.4 })
  ],
  rss: [
    { tag: "circle", attrs: { cx: 3.8, cy: 12.2, r: 1.3, fill: "currentColor" } },
    ie("M2.8 7.5A5.7 5.7 0 0 1 8.5 13.2", { "stroke-width": 1.4 }),
    ie("M2.8 3.2A10 10 0 0 1 12.8 13.2", { "stroke-width": 1.4 })
  ],
  github: [
    ie("M6 13.5V11.2C4.2 11.6 3.7 10.4 3.7 10.4C3.3 9.4 2.7 9.1 2.7 9.1C1.9 8.6 2.8 8.6 2.8 8.6C3.7 8.7 4.2 9.5 4.2 9.5C5 10.8 6.2 10.4 6.6 10.2C6.7 9.6 6.9 9.2 7.2 9C5.5 8.8 3.7 8.1 3.7 5.2C3.7 4.4 4 3.7 4.5 3.2C4.4 3 4.1 2.2 4.6 1.2C4.6 1.2 5.3 1 6.7 2C7.3 1.8 8 1.7 8.7 1.7C9.4 1.7 10.1 1.8 10.7 2C12.1 1 12.8 1.2 12.8 1.2C13.3 2.2 13 3 12.9 3.2C13.4 3.7 13.7 4.4 13.7 5.2C13.7 8.1 11.9 8.8 10.2 9C10.5 9.3 10.8 9.9 10.8 10.8V13.5", { "stroke-width": 1.25 })
  ],
  mail: [
    Re(1.8, 3.2, 12.4, 9.6),
    ie("M2.2 3.8L8 8.6L13.8 3.8", { "stroke-width": 1.35 })
  ],
  globe: [
    Ke(8, 8, 5.8, { "stroke-width": 1.35 }),
    oe(2.2, 8, 13.8, 8, { "stroke-width": 1.25 }),
    ie("M8 2.2C10.1 4.4 10.1 11.6 8 13.8C5.9 11.6 5.9 4.4 8 2.2", { "stroke-width": 1.25 })
  ],
  gesture: [
    Ke(5, 5, 2.2),
    ie("M8.5 5H13.5M11.5 2.8L13.8 5L11.5 7.2"),
    ie("M5 8.8V13.2L8 11.4L11 13.2V8.8", { "stroke-width": 1.3 })
  ]
}, Bh = [
  {
    id: "navigation",
    label: "导航与布局",
    icons: [
      "home",
      "menu",
      "panel-left",
      "panel-right",
      "layout",
      "compass",
      "chevron-right",
      "chevron-left",
      "chevron-down",
      "chevron-up",
      "arrow-right",
      "arrow-left",
      "arrow-up",
      "arrow-down",
      "expand",
      "collapse",
      "external-link",
      "link"
    ]
  },
  {
    id: "files",
    label: "文档与视图",
    icons: [
      "files",
      "folder",
      "folder-open",
      "doc",
      "book",
      "tree",
      "tiles",
      "grid",
      "list",
      "archive",
      "tag",
      "hash",
      "layers",
      "code",
      "terminal"
    ]
  },
  {
    id: "actions",
    label: "操作与交互",
    icons: [
      "search",
      "plus",
      "minus",
      "edit",
      "trash",
      "copy",
      "share",
      "play",
      "check",
      "close",
      "refresh",
      "reset",
      "download",
      "upload",
      "filter",
      "sort",
      "pin",
      "bookmark",
      "send",
      "more-horizontal",
      "more-vertical",
      "gesture"
    ]
  },
  {
    id: "status",
    label: "状态与主题",
    icons: [
      "sun",
      "moon",
      "palette",
      "type",
      "settings",
      "sliders",
      "bell",
      "comment",
      "eye",
      "eye-off",
      "lock",
      "unlock",
      "heart",
      "star",
      "info",
      "warning",
      "alert-circle",
      "check-circle",
      "help-circle",
      "sparkles"
    ]
  },
  {
    id: "domain",
    label: "科学、设备与社交",
    icons: [
      "curve",
      "clock",
      "flask",
      "calendar",
      "biotech",
      "pill",
      "smartphone",
      "tablet",
      "monitor",
      "globe",
      "user",
      "rss",
      "github",
      "mail"
    ]
  }
];
function Eh(e) {
  Object.assign(aa, e);
}
function zh() {
  return Object.keys(aa);
}
const wl = ["width", "height"], kl = /* @__PURE__ */ fe({
  __name: "VlIcon",
  props: {
    name: {},
    size: { default: 16 },
    spin: { type: Boolean, default: !1 }
  },
  setup(e) {
    const i = e, a = E(() => aa[i.name] ?? aa["help-circle"] ?? []);
    return (t, l) => (s(), u("svg", {
      class: L(["vl-icon", { "is-spin": e.spin }]),
      width: e.size,
      height: e.size,
      viewBox: "0 0 16 16",
      fill: "none",
      xmlns: "http://www.w3.org/2000/svg",
      "aria-hidden": "true"
    }, [
      (s(!0), u(ce, null, ke(a.value, (o, n) => (s(), be(Oa(o.tag), gl({ key: n }, { ref_for: !0 }, o.attrs), null, 16))), 128))
    ], 10, wl));
  }
}), he = (e, i) => {
  const a = e.__vccOpts || e;
  for (const [t, l] of i)
    a[t] = l;
  return a;
}, re = /* @__PURE__ */ he(kl, [["__scopeId", "data-v-c3100ca6"]]), xl = ["type", "disabled", "title"], $l = {
  key: 2,
  class: "vl-btn-label"
}, Ml = /* @__PURE__ */ fe({
  __name: "VlButton",
  props: {
    variant: { default: "neutral" },
    shape: { default: "morph" },
    size: { default: "md" },
    icon: {},
    iconRight: {},
    loading: { type: Boolean, default: !1 },
    disabled: { type: Boolean, default: !1 },
    block: { type: Boolean, default: !1 },
    active: { type: Boolean, default: !1 },
    type: { default: "button" },
    title: {}
  },
  setup(e) {
    const i = {
      xs: 11,
      sm: 12,
      md: 14,
      lg: 15
    };
    return (a, t) => (s(), u("button", {
      type: e.type,
      class: L(["vl-btn", [
        `v-${e.variant}`,
        `s-${e.shape}`,
        `sz-${e.size}`,
        { "is-block": e.block, "is-active": e.active, "is-loading": e.loading }
      ]]),
      disabled: e.disabled || e.loading,
      title: e.title
    }, [
      e.loading ? (s(), be(re, {
        key: 0,
        name: "refresh",
        size: i[e.size],
        spin: ""
      }, null, 8, ["size"])) : e.icon ? (s(), be(re, {
        key: 1,
        name: e.icon,
        size: i[e.size]
      }, null, 8, ["name", "size"])) : x("", !0),
      a.$slots.default ? (s(), u("span", $l, [
        ue(a.$slots, "default", {}, void 0, !0)
      ])) : x("", !0),
      e.iconRight && !e.loading ? (s(), be(re, {
        key: 3,
        name: e.iconRight,
        size: i[e.size]
      }, null, 8, ["name", "size"])) : x("", !0)
    ], 10, xl));
  }
}), yt = /* @__PURE__ */ he(Ml, [["__scopeId", "data-v-f50e1386"]]), Sl = ["type", "disabled", "title", "aria-label"], Cl = /* @__PURE__ */ fe({
  __name: "VlIconButton",
  props: {
    icon: {},
    size: { default: "md" },
    tone: { default: "primary" },
    active: { type: Boolean, default: !1 },
    morphOnHover: { type: Boolean, default: !1 },
    surface: { default: "chip" },
    disabled: { type: Boolean, default: !1 },
    title: {},
    ariaLabel: {},
    type: { default: "button" }
  },
  setup(e) {
    const i = {
      xs: 10,
      sm: 13,
      md: 15,
      lg: 18
    };
    return (a, t) => (s(), u("button", {
      type: e.type,
      class: L(["vl-icon-btn", [
        `sz-${e.size}`,
        `t-${e.tone}`,
        `surf-${e.surface}`,
        { "is-active": e.active, "morph-hover": e.morphOnHover }
      ]]),
      disabled: e.disabled,
      title: e.title,
      "aria-label": e.ariaLabel ?? e.title
    }, [
      ue(a.$slots, "default", {}, () => [
        e.icon ? (s(), be(re, {
          key: 0,
          name: e.icon,
          size: i[e.size]
        }, null, 8, ["name", "size"])) : x("", !0)
      ], !0)
    ], 10, Sl));
  }
}), At = /* @__PURE__ */ he(Cl, [["__scopeId", "data-v-69b85547"]]), Ll = {
  key: 0,
  class: "vl-badge-dot shape-circle",
  "aria-hidden": "true"
}, Tl = /* @__PURE__ */ fe({
  __name: "VlBadge",
  props: {
    tone: { default: "primary" },
    variant: { default: "soft" },
    size: { default: "sm" },
    dot: { type: Boolean, default: !1 }
  },
  setup(e) {
    return (i, a) => (s(), u("span", {
      class: L(["vl-badge shape-pill", [`t-${e.tone}`, `v-${e.variant}`, `sz-${e.size}`, { "is-dot": e.dot }]])
    }, [
      e.dot ? (s(), u("span", Ll)) : x("", !0),
      ue(i.$slots, "default", {}, void 0, !0)
    ], 2));
  }
}), ga = /* @__PURE__ */ he(Tl, [["__scopeId", "data-v-1f27bad2"]]), Ya = {
  "zh-CN": {
    localeNames: {
      system: "跟随系统",
      "zh-CN": "简体中文",
      "zh-TW": "繁體中文",
      en: "English",
      ja: "日本語"
    },
    common: {
      close: "关闭",
      clear: "清空",
      confirm: "确认",
      ok: "确定",
      cancel: "取消",
      done: "完成选择",
      now: "此刻",
      today: "今天"
    },
    alert: { closeLabel: "关闭提示" },
    colorSwatch: { copied: (e, i) => `已复制 ${e} (${i})` },
    lineChart: {
      emptyText: "暂无可视化时序数据",
      legendTip: "滚轮缩放 · 拖拽平移 · 双击复原"
    },
    timeline: {
      emptyText: "暂无时间线记录",
      allGroup: "全部记录"
    },
    calendar: {
      ariaLabel: "自绘日历选择器",
      prevYear: "上一年",
      prevMonth: "上一月",
      nextMonth: "下一月",
      nextYear: "下一年",
      formatYearMonth: (e, i) => `${e}年 ${String(i).padStart(2, "0")}月`,
      weekdaysMon: ["一", "二", "三", "四", "五", "六", "日"],
      weekdaysSun: ["日", "一", "二", "三", "四", "五", "六"],
      months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
      unselected: "未选择日期"
    },
    datePicker: {
      placeholder: "选择日期 (YYYY-MM-DD)",
      clearLabel: "清除日期",
      selectDate: "选择日期"
    },
    dateTimePicker: {
      placeholder: "选择日期与时间…",
      selectDateTime: "选择日期与时间"
    },
    timePicker: {
      placeholder: "选择时间…",
      selectTime: "选择时间",
      selectHour: "选择小时",
      selectMinute: "选择分钟",
      dialHourAria: "拨动时针选择小时",
      dialMinuteAria: "拨动分针选择分钟",
      hourLabel: "时 (0–23)",
      minuteLabel: "分 (0–59)",
      switchToInput: "切换数字输入",
      switchToDial: "切换表盘拨动"
    },
    fileDropzone: {
      title: "拖入文件到此处，或点击选择上传",
      subtitle: "支持 JSON、Markdown、CSV 等本地文件导入",
      removeFile: "移除文件"
    },
    palettePicker: {
      standardTitle: "高级协调配色预设",
      standardMeta: "高明度微暖白底 + 矿物冷暖主辅",
      lightPaperBgTitle: "浅色微暖纸白背景",
      monetTitle: "莫奈智能取色（双色和谐对位）",
      monetActive: "当前已启用",
      enableMonet: "启用莫奈色",
      pickSeedTitle: "选择种子颜色",
      pickSeedAria: "选择莫奈取色种子颜色",
      seedLabel: "种子",
      seedHexAria: "种子色十六进制值",
      useSeedTitle: (e) => `使用种子 ${e}`,
      harmonyLabel: "副色策略",
      primaryChip: (e) => `主色 ${e}`,
      secondaryChip: (e) => `和谐副色 ${e}`,
      surfaceChip: (e) => `高明度底 ${e}`,
      prideTitle: "Pride 特殊配色",
      prideMeta: (e) => `${e} 套明亮骄傲旗灵感`,
      harmonies: {
        counterpoint: { label: "冷暖矿石", hint: "以沉稳矿石冷暖副色衬托主色，彻底避开红绿/紫绿俗艳撞色" },
        botanical: { label: "茶木柔搭", hint: "温润低饱和陶杏、雾蓝、鼠尾草搭配，耐看舒缓" },
        prism: { label: "晴空邻阶", hint: "同一清澄象限的阶梯邻色对位，多曲线图表高度协调" }
      },
      palettes: {
        monet: { name: "莫奈动态取色", subtitle: "动态种子协调方案" },
        valance: { name: "暖橙青碧", subtitle: "晴橙 #F9841A × 矿青 #1FA8A0" },
        crimson: { name: "绯樱靛蓝", subtitle: "朱樱 #E35B69 × 晴靛 #3F7FC2" },
        cobalt: { name: "轨道蓝（默认）", subtitle: "轨道蓝 #3674D5 × 暖金 #CE9950" },
        forest: { name: "松林暖杏", subtitle: "雪松 #2F9C76 × 陶杏 #CF8B53" },
        violet: { name: "鸢尾海蓝", subtitle: "鸢尾 #826AE8 × 云蓝 #3B9AD9" },
        rose: { name: "山茶丁香", subtitle: "山茶 #E06388 × 雾紫 #7B72CF" },
        "pride-rainbow": { name: "Rainbow 彩虹", subtitle: "亮虹炽橙 × 晴空海蓝" },
        "pride-trans": { name: "Transgender 跨性别", subtitle: "透亮晴蓝 × 柔润樱粉 × 极轻纸白" },
        "pride-lesbian": { name: "Lesbian 日落", subtitle: "暖阳杏橘 × 晚霞玫紫" },
        "pride-bi": { name: "Bisexual 双性恋", subtitle: "洋红霓粉 × 星蓝靛青" },
        "pride-pan": { name: "Pansexual 泛性恋", subtitle: "洋红桃粉 × 晴空湖蓝" },
        "pride-nonbinary": { name: "Non-Binary 非二元", subtitle: "紫罗兰光 × 向日琥珀" },
        "pride-ace": { name: "Asexual 无性恋", subtitle: "暮兰紫晶 × 青石岩蓝" },
        "pride-aro": { name: "Aromantic 无浪漫", subtitle: "春叶新绿 × 温润海青" },
        "pride-gay": { name: "MLM 海洋青蓝", subtitle: "海盐青碧 × 琉璃靛蓝" }
      }
    },
    radioGroup: { ariaLabel: "单选组" },
    segmentedControl: { ariaLabel: "分段选择" },
    select: {
      placeholder: "请选择…",
      searchPlaceholder: "搜索选项…",
      emptyText: "无匹配选项",
      filterAria: "过滤选项"
    },
    stepper: {
      decTitle: (e) => `减小 (${e})`,
      incTitle: (e) => `增大 (${e})`
    },
    tagInput: {
      placeholder: "输入标签后按 Enter 添加…",
      maxItems: (e) => `最多 ${e} 项`,
      addTagAria: "添加标签"
    },
    tag: { removeAria: "移除标签" },
    pullRefresh: {
      pullLabel: "下拉刷新数据",
      releaseLabel: "松开立即刷新",
      refreshingLabel: "正在同步刷新…"
    },
    pushDrawer: {
      leftAriaLabel: "左侧推挤抽屉",
      rightAriaLabel: "右侧推挤抽屉"
    },
    snapPager: { ariaLabel: "分页视图" },
    splitPane: {
      leftSashTitle: "拖动调整左侧面板宽度 · 双击重置",
      rightSashTitle: "拖动调整右侧面板宽度 · 双击重置"
    },
    nav: {
      activityBarAria: "工作台活动栏",
      backTopAria: "回到顶部",
      bottomDockAria: "底部导航栏",
      breadcrumbsAria: "面包屑导航",
      navRailAria: "竖向手势导航栏",
      paginationAria: "分页导航",
      prevPage: "上一页",
      nextPage: "下一页",
      sideNavAria: "侧边导航菜单",
      tabBarEmpty: "暂无打开的标签页",
      tabBarAria: "工作区标签页",
      closeTabTitle: "关闭标签页",
      tabsAria: "选项卡",
      titleBarLeftTitle: "显示/隐藏左侧面板",
      titleBarRightTitle: "显示/隐藏右侧面板"
    },
    commandPalette: {
      placeholder: "搜索页面、组件、章节或正则模式…",
      ariaLabel: "快捷命令搜索面板",
      toggleRegexTitle: "切换正则匹配",
      regexSyntaxError: "正则语法错误",
      regexErrorPrefix: "正则语法错误：",
      emptyText: "未找到匹配的命令或页面结果",
      navHint: "↑↓ 选择",
      selectHint: "Enter 跳转",
      closeHint: "Esc 关闭"
    },
    dockSheet: {
      defaultTitle: "面板",
      ariaLabel: "底部停靠展开面板",
      expandTitle: "展开面板",
      fullTitle: "全屏展开",
      collapseTitle: "收起",
      expandPill: "展开",
      fullPill: "全屏",
      collapsePill: "收起",
      bottomNavAria: "底部导航"
    },
    sheet: {
      toHalfAria: "切换半屏",
      toFullAria: "切换全高",
      halfLabel: "半屏",
      fullLabel: "全高"
    },
    iconGroups: {
      navigation: "导航与布局",
      files: "文档与视图",
      actions: "操作与交互",
      status: "状态与主题",
      domain: "科学、设备与社交"
    },
    shapes: {
      circle: "正圆",
      square: "M3 方圆",
      slanted: "斜切方",
      arch: "拱门",
      semicircle: "半圆",
      oval: "斜椭圆",
      pill: "斜胶囊",
      triangle: "三角",
      arrow: "箭头三角",
      fan: "折扇",
      diamond: "菱形",
      clamshell: "贝壳",
      pentagon: "五边形",
      gem: "宝石",
      "very-sunny": "八芒晴日",
      sunny: "柔芒太阳",
      "cookie-4": "四瓣曲奇",
      "cookie-6": "六瓣曲奇",
      "cookie-7": "七瓣曲奇",
      "cookie-9": "九瓣曲奇",
      "cookie-12": "十二瓣曲奇",
      "clover-4": "四叶草",
      "clover-8": "八叶草",
      burst: "星芒爆发",
      "soft-burst": "柔角星爆",
      boom: "尖峰辐射",
      "soft-boom": "绒花辐射",
      flower: "繁花",
      puffy: "蓬松云朵",
      "puffy-diamond": "蓬松菱花",
      ghost: "波浪幽灵",
      "pixel-circle": "像素圆",
      "pixel-triangle": "像素三角",
      bun: "双层软包",
      heart: "爱心",
      rect: "标准直角"
    }
  },
  "zh-TW": {
    localeNames: {
      system: "跟隨系統",
      "zh-CN": "简体中文",
      "zh-TW": "繁體中文",
      en: "English",
      ja: "日本語"
    },
    common: {
      close: "關閉",
      clear: "清空",
      confirm: "確認",
      ok: "確定",
      cancel: "取消",
      done: "完成選擇",
      now: "此刻",
      today: "今天"
    },
    alert: { closeLabel: "關閉提示" },
    colorSwatch: { copied: (e, i) => `已複製 ${e} (${i})` },
    lineChart: {
      emptyText: "暫無視覺化時序資料",
      legendTip: "滾輪縮放 · 拖曳平移 · 雙擊還原"
    },
    timeline: {
      emptyText: "暫無時間軸記錄",
      allGroup: "全部記錄"
    },
    calendar: {
      ariaLabel: "自繪日曆選擇器",
      prevYear: "上一年",
      prevMonth: "上一月",
      nextMonth: "下一月",
      nextYear: "下一年",
      formatYearMonth: (e, i) => `${e}年 ${String(i).padStart(2, "0")}月`,
      weekdaysMon: ["一", "二", "三", "四", "五", "六", "日"],
      weekdaysSun: ["日", "一", "二", "三", "四", "五", "六"],
      months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
      unselected: "未選擇日期"
    },
    datePicker: {
      placeholder: "選擇日期 (YYYY-MM-DD)",
      clearLabel: "清除日期",
      selectDate: "選擇日期"
    },
    dateTimePicker: {
      placeholder: "選擇日期與時間…",
      selectDateTime: "選擇日期與時間"
    },
    timePicker: {
      placeholder: "選擇時間…",
      selectTime: "選擇時間",
      selectHour: "選擇小時",
      selectMinute: "選擇分鐘",
      dialHourAria: "撥動時針選擇小時",
      dialMinuteAria: "撥動分針選擇分鐘",
      hourLabel: "時 (0–23)",
      minuteLabel: "分 (0–59)",
      switchToInput: "切換數字輸入",
      switchToDial: "切換錶盤撥動"
    },
    fileDropzone: {
      title: "拖入檔案至此處，或點擊選擇上傳",
      subtitle: "支援 JSON、Markdown、CSV 等本地檔案匯入",
      removeFile: "移除檔案"
    },
    palettePicker: {
      standardTitle: "高階協調配色預設",
      standardMeta: "高明度微暖白底 + 礦物冷暖主輔",
      lightPaperBgTitle: "淺色微暖紙白背景",
      monetTitle: "莫內智慧取色（雙色和諧對位）",
      monetActive: "目前已啟用",
      enableMonet: "啟用莫內色",
      pickSeedTitle: "選擇種子顏色",
      pickSeedAria: "選擇莫內取色種子顏色",
      seedLabel: "種子",
      seedHexAria: "種子色十六進位值",
      useSeedTitle: (e) => `使用種子 ${e}`,
      harmonyLabel: "副色策略",
      primaryChip: (e) => `主色 ${e}`,
      secondaryChip: (e) => `和諧副色 ${e}`,
      surfaceChip: (e) => `高明度底 ${e}`,
      prideTitle: "Pride 特殊配色",
      prideMeta: (e) => `${e} 套明亮驕傲旗靈感`,
      harmonies: {
        counterpoint: { label: "冷暖礦石", hint: "以沉穩礦石冷暖副色襯托主色，徹底避開紅綠/紫綠俗豔撞色" },
        botanical: { label: "茶木柔搭", hint: "溫潤低飽和陶杏、霧藍、鼠尾草搭配，耐看舒緩" },
        prism: { label: "晴空鄰階", hint: "同一清澄象限的階梯鄰色對位，多曲線圖表高度協調" }
      },
      palettes: {
        monet: { name: "莫內動態取色", subtitle: "動態種子協調方案" },
        valance: { name: "暖橙青碧", subtitle: "晴橙 #F9841A × 礦青 #1FA8A0" },
        crimson: { name: "緋櫻靛藍", subtitle: "朱櫻 #E35B69 × 晴靛 #3F7FC2" },
        cobalt: { name: "軌道藍（預設）", subtitle: "軌道藍 #3674D5 × 暖金 #CE9950" },
        forest: { name: "松林暖杏", subtitle: "雪松 #2F9C76 × 陶杏 #CF8B53" },
        violet: { name: "鳶尾海藍", subtitle: "鳶尾 #826AE8 × 雲藍 #3B9AD9" },
        rose: { name: "山茶丁香", subtitle: "山茶 #E06388 × 霧紫 #7B72CF" },
        "pride-rainbow": { name: "Rainbow 彩虹", subtitle: "亮虹熾橙 × 晴空海藍" },
        "pride-trans": { name: "Transgender 跨性別", subtitle: "透亮晴藍 × 柔潤櫻粉 × 極輕紙白" },
        "pride-lesbian": { name: "Lesbian 日落", subtitle: "暖陽杏橘 × 晚霞玫紫" },
        "pride-bi": { name: "Bisexual 雙性戀", subtitle: "洋紅霓粉 × 星藍靛青" },
        "pride-pan": { name: "Pansexual 泛性戀", subtitle: "洋紅桃粉 × 晴空湖藍" },
        "pride-nonbinary": { name: "Non-Binary 非二元", subtitle: "紫羅蘭光 × 向日琥珀" },
        "pride-ace": { name: "Asexual 無性戀", subtitle: "暮蘭紫晶 × 青石岩藍" },
        "pride-aro": { name: "Aromantic 無浪漫", subtitle: "春葉新綠 × 溫潤海青" },
        "pride-gay": { name: "MLM 海洋青藍", subtitle: "海鹽青碧 × 琉璃靛藍" }
      }
    },
    radioGroup: { ariaLabel: "單選組" },
    segmentedControl: { ariaLabel: "分段選擇" },
    select: {
      placeholder: "請選擇…",
      searchPlaceholder: "搜尋選項…",
      emptyText: "無符合選項",
      filterAria: "過濾選項"
    },
    stepper: {
      decTitle: (e) => `減小 (${e})`,
      incTitle: (e) => `增大 (${e})`
    },
    tagInput: {
      placeholder: "輸入標籤後按 Enter 新增…",
      maxItems: (e) => `最多 ${e} 項`,
      addTagAria: "新增標籤"
    },
    tag: { removeAria: "移除標籤" },
    pullRefresh: {
      pullLabel: "下拉重新整理資料",
      releaseLabel: "放開立即重新整理",
      refreshingLabel: "正在同步重新整理…"
    },
    pushDrawer: {
      leftAriaLabel: "左側推擠抽屜",
      rightAriaLabel: "右側推擠抽屜"
    },
    snapPager: { ariaLabel: "分頁檢視" },
    splitPane: {
      leftSashTitle: "拖動調整左側面板寬度 · 雙擊重設",
      rightSashTitle: "拖動調整右側面板寬度 · 雙擊重設"
    },
    nav: {
      activityBarAria: "工作台活動列",
      backTopAria: "回到頂部",
      bottomDockAria: "底部導覽列",
      breadcrumbsAria: "麵包屑導覽",
      navRailAria: "直向手勢導覽列",
      paginationAria: "分頁導覽",
      prevPage: "上一頁",
      nextPage: "下一頁",
      sideNavAria: "側邊導覽選單",
      tabBarEmpty: "暫無開啟的分頁",
      tabBarAria: "工作區分頁",
      closeTabTitle: "關閉分頁",
      tabsAria: "頁籤",
      titleBarLeftTitle: "顯示/隱藏左側面板",
      titleBarRightTitle: "顯示/隱藏右側面板"
    },
    commandPalette: {
      placeholder: "搜尋頁面、元件、章節或正則表達式…",
      ariaLabel: "快捷指令搜尋面板",
      toggleRegexTitle: "切換正則匹配",
      regexSyntaxError: "正則語法錯誤",
      regexErrorPrefix: "正則語法錯誤：",
      emptyText: "找不到符合的指令或頁面結果",
      navHint: "↑↓ 選擇",
      selectHint: "Enter 跳轉",
      closeHint: "Esc 關閉"
    },
    dockSheet: {
      defaultTitle: "面板",
      ariaLabel: "底部停靠展開面板",
      expandTitle: "展開面板",
      fullTitle: "全螢幕展開",
      collapseTitle: "收合",
      expandPill: "展開",
      fullPill: "全螢幕",
      collapsePill: "收合",
      bottomNavAria: "底部導覽"
    },
    sheet: {
      toHalfAria: "切換半螢幕",
      toFullAria: "切換全高",
      halfLabel: "半螢幕",
      fullLabel: "全高"
    },
    iconGroups: {
      navigation: "導覽與版面",
      files: "文件與檢視",
      actions: "操作與互動",
      status: "狀態與主題",
      domain: "科學、裝置與社群"
    },
    shapes: {
      circle: "正圓",
      square: "M3 方圓",
      slanted: "斜切方",
      arch: "拱門",
      semicircle: "半圓",
      oval: "斜橢圓",
      pill: "斜膠囊",
      triangle: "三角",
      arrow: "箭頭三角",
      fan: "折扇",
      diamond: "菱形",
      clamshell: "貝殼",
      pentagon: "五邊形",
      gem: "寶石",
      "very-sunny": "八芒晴日",
      sunny: "柔芒太陽",
      "cookie-4": "四瓣曲奇",
      "cookie-6": "六瓣曲奇",
      "cookie-7": "七瓣曲奇",
      "cookie-9": "九瓣曲奇",
      "cookie-12": "十二瓣曲奇",
      "clover-4": "四葉草",
      "clover-8": "八葉草",
      burst: "星芒爆發",
      "soft-burst": "柔角星爆",
      boom: "尖峰輻射",
      "soft-boom": "絨花輻射",
      flower: "繁花",
      puffy: "蓬鬆雲朵",
      "puffy-diamond": "蓬鬆菱花",
      ghost: "波浪幽靈",
      "pixel-circle": "像素圓",
      "pixel-triangle": "像素三角",
      bun: "雙層軟包",
      heart: "愛心",
      rect: "標準直角"
    }
  },
  en: {
    localeNames: {
      system: "System",
      "zh-CN": "简体中文",
      "zh-TW": "繁體中文",
      en: "English",
      ja: "日本語"
    },
    common: {
      close: "Close",
      clear: "Clear",
      confirm: "Confirm",
      ok: "OK",
      cancel: "Cancel",
      done: "Done",
      now: "Now",
      today: "Today"
    },
    alert: { closeLabel: "Dismiss alert" },
    colorSwatch: { copied: (e, i) => `Copied ${e} (${i})` },
    lineChart: {
      emptyText: "No time-series data yet",
      legendTip: "Wheel to zoom · Drag to pan · Double-click to reset"
    },
    timeline: {
      emptyText: "No timeline records",
      allGroup: "All Records"
    },
    calendar: {
      ariaLabel: "Calendar date picker",
      prevYear: "Previous year",
      prevMonth: "Previous month",
      nextMonth: "Next month",
      nextYear: "Next year",
      formatYearMonth: (e, i) => `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i - 1] ?? i} ${e}`,
      weekdaysMon: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
      weekdaysSun: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
      months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      unselected: "No date selected"
    },
    datePicker: {
      placeholder: "Select date (YYYY-MM-DD)",
      clearLabel: "Clear date",
      selectDate: "Select Date"
    },
    dateTimePicker: {
      placeholder: "Select date & time…",
      selectDateTime: "Select Date & Time"
    },
    timePicker: {
      placeholder: "Select time…",
      selectTime: "Select Time",
      selectHour: "Select hour",
      selectMinute: "Select minute",
      dialHourAria: "Drag dial hand to pick hour",
      dialMinuteAria: "Drag dial hand to pick minute",
      hourLabel: "Hour (0–23)",
      minuteLabel: "Min (0–59)",
      switchToInput: "Switch to numeric input",
      switchToDial: "Switch to analog dial"
    },
    fileDropzone: {
      title: "Drop files here, or click to upload",
      subtitle: "Supports JSON, Markdown, CSV and local files",
      removeFile: "Remove file"
    },
    palettePicker: {
      standardTitle: "Curated Palette Presets",
      standardMeta: "Warm rice-paper light base + mineral pairs",
      lightPaperBgTitle: "Warm off-white paper background",
      monetTitle: "Monet Dynamic Palette (Harmonized Pair)",
      monetActive: "Active",
      enableMonet: "Enable Monet",
      pickSeedTitle: "Pick seed color",
      pickSeedAria: "Pick Monet palette seed color",
      seedLabel: "Seed",
      seedHexAria: "Seed color hex value",
      useSeedTitle: (e) => `Use seed ${e}`,
      harmonyLabel: "Harmony",
      primaryChip: (e) => `Primary ${e}`,
      secondaryChip: (e) => `Secondary ${e}`,
      surfaceChip: (e) => `Surface ${e}`,
      prideTitle: "Pride Palettes",
      prideMeta: (e) => `${e} vibrant Pride palettes`,
      harmonies: {
        counterpoint: { label: "Mineral", hint: "Balanced cool/warm mineral complement avoiding harsh contrasts" },
        botanical: { label: "Botanical", hint: "Soft muted terracotta, mist blue, and sage tones" },
        prism: { label: "Adjacent", hint: "Harmonic adjacent quadrant hues for multi-series readability" }
      },
      palettes: {
        monet: { name: "Monet Dynamic", subtitle: "Seed-derived harmony" },
        valance: { name: "Amber & Teal", subtitle: "Sun Amber #F9841A × Mineral Teal #1FA8A0" },
        crimson: { name: "Crimson & Indigo", subtitle: "Vermilion #E35B69 × Cobalt Indigo #3F7FC2" },
        cobalt: { name: "Rail Blue (Default)", subtitle: "Rail Blue #3674D5 × Warm Gold #CE9950" },
        forest: { name: "Cedar & Apricot", subtitle: "Pine #2F9C76 × Warm Apricot #CF8B53" },
        violet: { name: "Iris & Cerulean", subtitle: "Iris #826AE8 × Cloud Blue #3B9AD9" },
        rose: { name: "Camellia & Lilac", subtitle: "Camellia #E06388 × Mist Violet #7B72CF" },
        "pride-rainbow": { name: "Rainbow", subtitle: "Radiant Coral × Clear Azure" },
        "pride-trans": { name: "Transgender", subtitle: "Translucent Sky × Soft Sakura × Warm Paper" },
        "pride-lesbian": { name: "Lesbian Sunset", subtitle: "Warm Tangerine × Dusk Rose" },
        "pride-bi": { name: "Bisexual", subtitle: "Neon Magenta × Indigo Azure" },
        "pride-pan": { name: "Pansexual", subtitle: "Bright Pink × Clear Cyan" },
        "pride-nonbinary": { name: "Non-Binary", subtitle: "Iris Violet × Sunflower Amber" },
        "pride-ace": { name: "Asexual", subtitle: "Twilight Amethyst × Slate Blue" },
        "pride-aro": { name: "Aromantic", subtitle: "Spring Leaf × Marine Teal" },
        "pride-gay": { name: "MLM Ocean", subtitle: "Sea Salt Teal × Lapis Indigo" }
      }
    },
    radioGroup: { ariaLabel: "Radio group" },
    segmentedControl: { ariaLabel: "Segmented control" },
    select: {
      placeholder: "Select…",
      searchPlaceholder: "Search options…",
      emptyText: "No matching options",
      filterAria: "Filter options"
    },
    stepper: {
      decTitle: (e) => `Decrease (${e})`,
      incTitle: (e) => `Increase (${e})`
    },
    tagInput: {
      placeholder: "Type tag and press Enter…",
      maxItems: (e) => `Max ${e} items`,
      addTagAria: "Add tag"
    },
    tag: { removeAria: "Remove tag" },
    pullRefresh: {
      pullLabel: "Pull down to refresh",
      releaseLabel: "Release to refresh",
      refreshingLabel: "Refreshing…"
    },
    pushDrawer: {
      leftAriaLabel: "Left push drawer",
      rightAriaLabel: "Right push drawer"
    },
    snapPager: { ariaLabel: "Paged view" },
    splitPane: {
      leftSashTitle: "Drag to resize left panel · Double-click to reset",
      rightSashTitle: "Drag to resize right panel · Double-click to reset"
    },
    nav: {
      activityBarAria: "Activity bar",
      backTopAria: "Back to top",
      bottomDockAria: "Bottom navigation bar",
      breadcrumbsAria: "Breadcrumbs",
      navRailAria: "Vertical navigation rail",
      paginationAria: "Pagination",
      prevPage: "Prev",
      nextPage: "Next",
      sideNavAria: "Sidebar menu",
      tabBarEmpty: "No open tabs",
      tabBarAria: "Workspace tabs",
      closeTabTitle: "Close tab",
      tabsAria: "Tabs",
      titleBarLeftTitle: "Toggle left panel",
      titleBarRightTitle: "Toggle right panel"
    },
    commandPalette: {
      placeholder: "Search views, components, or regex…",
      ariaLabel: "Command palette",
      toggleRegexTitle: "Toggle regex matching",
      regexSyntaxError: "Invalid regex syntax",
      regexErrorPrefix: "Regex error: ",
      emptyText: "No matching commands or pages",
      navHint: "↑↓ Select",
      selectHint: "Enter Open",
      closeHint: "Esc Close"
    },
    dockSheet: {
      defaultTitle: "Sheet",
      ariaLabel: "Bottom dockable sheet",
      expandTitle: "Expand sheet",
      fullTitle: "Expand full height",
      collapseTitle: "Collapse",
      expandPill: "Expand",
      fullPill: "Full",
      collapsePill: "Close",
      bottomNavAria: "Bottom navigation"
    },
    sheet: {
      toHalfAria: "Switch to half height",
      toFullAria: "Switch to full height",
      halfLabel: "Half",
      fullLabel: "Full"
    },
    iconGroups: {
      navigation: "Navigation & Layout",
      files: "Docs & Views",
      actions: "Actions & Controls",
      status: "Status & Theme",
      domain: "Science, Devices & Social"
    },
    shapes: {
      circle: "Circle",
      square: "M3 Squircle",
      slanted: "Slanted",
      arch: "Arch",
      semicircle: "Semicircle",
      oval: "Oval",
      pill: "Tilted Pill",
      triangle: "Triangle",
      arrow: "Arrow",
      fan: "Fan",
      diamond: "Diamond",
      clamshell: "Clamshell",
      pentagon: "Pentagon",
      gem: "Gem",
      "very-sunny": "Very Sunny",
      sunny: "Sunny",
      "cookie-4": "4-Sided Cookie",
      "cookie-6": "6-Sided Cookie",
      "cookie-7": "7-Sided Cookie",
      "cookie-9": "9-Sided Cookie",
      "cookie-12": "12-Sided Cookie",
      "clover-4": "4-Leaf Clover",
      "clover-8": "8-Leaf Clover",
      burst: "Burst",
      "soft-burst": "Soft Burst",
      boom: "Boom",
      "soft-boom": "Soft Boom",
      flower: "Flower",
      puffy: "Puffy Cloud",
      "puffy-diamond": "Puffy Diamond",
      ghost: "Ghost",
      "pixel-circle": "Pixel Circle",
      "pixel-triangle": "Pixel Triangle",
      bun: "Bun",
      heart: "Heart",
      rect: "Canonical Rect"
    }
  },
  ja: {
    localeNames: {
      system: "システムに従う",
      "zh-CN": "简体中文",
      "zh-TW": "繁體中文",
      en: "English",
      ja: "日本語"
    },
    common: {
      close: "閉じる",
      clear: "クリア",
      confirm: "確認",
      ok: "決定",
      cancel: "キャンセル",
      done: "完了",
      now: "現在",
      today: "今日"
    },
    alert: { closeLabel: "通知を閉じる" },
    colorSwatch: { copied: (e, i) => `${e} (${i}) をコピーしました` },
    lineChart: {
      emptyText: "時系列データがありません",
      legendTip: "ホイールで拡大・ドラッグで移動・ダブルクリックでリセット"
    },
    timeline: {
      emptyText: "タイムライン記録がありません",
      allGroup: "すべて"
    },
    calendar: {
      ariaLabel: "カレンダー選択",
      prevYear: "前年",
      prevMonth: "前月",
      nextMonth: "翌月",
      nextYear: "翌年",
      formatYearMonth: (e, i) => `${e}年 ${String(i).padStart(2, "0")}月`,
      weekdaysMon: ["月", "火", "水", "木", "金", "土", "日"],
      weekdaysSun: ["日", "月", "火", "水", "木", "金", "土"],
      months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
      unselected: "日付未選択"
    },
    datePicker: {
      placeholder: "日付を選択 (YYYY-MM-DD)",
      clearLabel: "日付をクリア",
      selectDate: "日付を選択"
    },
    dateTimePicker: {
      placeholder: "日時を選択…",
      selectDateTime: "日時を選択"
    },
    timePicker: {
      placeholder: "時刻を選択…",
      selectTime: "時刻を選択",
      selectHour: "時を選択",
      selectMinute: "分を選択",
      dialHourAria: "文字盤で時を選択",
      dialMinuteAria: "文字盤で分を選択",
      hourLabel: "時 (0–23)",
      minuteLabel: "分 (0–59)",
      switchToInput: "数値入力に切替",
      switchToDial: "ダイヤル入力に切替"
    },
    fileDropzone: {
      title: "ここにファイルをドロップ、またはクリックしてアップロード",
      subtitle: "JSON・Markdown・CSV などのローカルファイルに対応",
      removeFile: "ファイルを削除"
    },
    palettePicker: {
      standardTitle: "厳選カラープリセット",
      standardMeta: "高明度ウォームペーパー＋ミネラル配色",
      lightPaperBgTitle: "ウォームペーパーライト背景",
      monetTitle: "モネ動的配色（調和ペア）",
      monetActive: "有効中",
      enableMonet: "モネ配色を有効化",
      pickSeedTitle: "シードカラーを選択",
      pickSeedAria: "モネ配色のシードカラーを選択",
      seedLabel: "シード",
      seedHexAria: "シード色の HEX 値",
      useSeedTitle: (e) => `シード ${e} を使用`,
      harmonyLabel: "調和ルール",
      primaryChip: (e) => `メイン ${e}`,
      secondaryChip: (e) => `アクセント ${e}`,
      surfaceChip: (e) => `ベース ${e}`,
      prideTitle: "Pride スペシャル配色",
      prideMeta: (e) => `${e} 種のブライトプライドパレット`,
      harmonies: {
        counterpoint: { label: "ミネラル", hint: "落ち着いた寒暖ミネラル補色でコントラストを整えます" },
        botanical: { label: "ボタニカル", hint: "低彩度テラコッタ・ミストブルー・セージの柔らかな組み合わせ" },
        prism: { label: "隣接調和", hint: "同象限の隣接色相で複数系列チャートを見やすく構成" }
      },
      palettes: {
        monet: { name: "モネ動的配色", subtitle: "シード連動ハーモニー" },
        valance: { name: "アンバー × ティール", subtitle: "晴橙 #F9841A × 鉱青 #1FA8A0" },
        crimson: { name: "緋桜 × インディゴ", subtitle: "朱桜 #E35B69 × 晴藍 #3F7FC2" },
        cobalt: { name: "レールブルー（既定）", subtitle: "レールブルー #3674D5 × ウォームゴールド #CE9950" },
        forest: { name: "松林 × アプリコット", subtitle: "雪松 #2F9C76 × 陶杏 #CF8B53" },
        violet: { name: "アイリス × スカイブルー", subtitle: "鳶尾 #826AE8 × 雲青 #3B9AD9" },
        rose: { name: "カメリア × ライラック", subtitle: "山茶 #E06388 × 霧紫 #7B72CF" },
        "pride-rainbow": { name: "Rainbow レインボー", subtitle: "ブライトコーラル × スカイブルー" },
        "pride-trans": { name: "Transgender トランスジェンダー", subtitle: "クリアブルー × さくらピンク × 紙白" },
        "pride-lesbian": { name: "Lesbian サンセット", subtitle: "アプリコット × ダスクローズ" },
        "pride-bi": { name: "Bisexual バイセクシュアル", subtitle: "ネオンマゼンタ × インディゴ" },
        "pride-pan": { name: "Pansexual パンセクシュアル", subtitle: "ブライトピンク × シアンブルー" },
        "pride-nonbinary": { name: "Non-Binary ノンバイナリー", subtitle: "バイオレット × サンフラワー" },
        "pride-ace": { name: "Asexual アセクシュアル", subtitle: "アメジスト × スレートブルー" },
        "pride-aro": { name: "Aromantic アロマンティック", subtitle: "リーフグリーン × マリンティール" },
        "pride-gay": { name: "MLM オーシャン", subtitle: "シーティール × ラピスブルー" }
      }
    },
    radioGroup: { ariaLabel: "ラジオグループ" },
    segmentedControl: { ariaLabel: "セグメント切替" },
    select: {
      placeholder: "選択してください…",
      searchPlaceholder: "選択肢を検索…",
      emptyText: "一致する項目がありません",
      filterAria: "選択肢を絞り込み"
    },
    stepper: {
      decTitle: (e) => `減らす (${e})`,
      incTitle: (e) => `増やす (${e})`
    },
    tagInput: {
      placeholder: "タグを入力して Enter で追加…",
      maxItems: (e) => `最大 ${e} 件`,
      addTagAria: "タグを追加"
    },
    tag: { removeAria: "タグを削除" },
    pullRefresh: {
      pullLabel: "下に引いて更新",
      releaseLabel: "離してすぐ更新",
      refreshingLabel: "更新中…"
    },
    pushDrawer: {
      leftAriaLabel: "左スライドドロワー",
      rightAriaLabel: "右スライドドロワー"
    },
    snapPager: { ariaLabel: "ページビュー" },
    splitPane: {
      leftSashTitle: "ドラッグで左パネル幅を調整 · ダブルクリックでリセット",
      rightSashTitle: "ドラッグで右パネル幅を調整 · ダブルクリックでリセット"
    },
    nav: {
      activityBarAria: "アクティビティバー",
      backTopAria: "トップへ戻る",
      bottomDockAria: "ボトムナビゲーション",
      breadcrumbsAria: "パンくずリスト",
      navRailAria: "縦型ナビゲーションレール",
      paginationAria: "ページネーション",
      prevPage: "前へ",
      nextPage: "次へ",
      sideNavAria: "サイドメニュー",
      tabBarEmpty: "開いているタブはありません",
      tabBarAria: "ワークスペースタブ",
      closeTabTitle: "タブを閉じる",
      tabsAria: "タブ",
      titleBarLeftTitle: "左パネルを表示/非表示",
      titleBarRightTitle: "右パネルを表示/非表示"
    },
    commandPalette: {
      placeholder: "ページ・コンポーネント・正規表現を検索…",
      ariaLabel: "コマンドパレット",
      toggleRegexTitle: "正規表現切替",
      regexSyntaxError: "正規表現の構文エラー",
      regexErrorPrefix: "構文エラー：",
      emptyText: "一致する結果が見つかりません",
      navHint: "↑↓ 選択",
      selectHint: "Enter 移動",
      closeHint: "Esc 閉じる"
    },
    dockSheet: {
      defaultTitle: "パネル",
      ariaLabel: "ドック式ボトムシート",
      expandTitle: "展開",
      fullTitle: "全画面展開",
      collapseTitle: "閉じる",
      expandPill: "展開",
      fullPill: "全画面",
      collapsePill: "閉じる",
      bottomNavAria: "ボトムナビ"
    },
    sheet: {
      toHalfAria: "ハーフサイズに切替",
      toFullAria: "フルサイズに切替",
      halfLabel: "半画面",
      fullLabel: "全高"
    },
    iconGroups: {
      navigation: "ナビゲーション・配置",
      files: "ドキュメント・表示",
      actions: "操作・インタラクション",
      status: "ステータス・テーマ",
      domain: "科学・デバイス・ソーシャル"
    },
    shapes: {
      circle: "正円",
      square: "M3 スクワークル",
      slanted: "スラント",
      arch: "アーチ",
      semicircle: "半円",
      oval: "斜め楕円",
      pill: "斜めピル",
      triangle: "三角",
      arrow: "矢印三角",
      fan: "扇形",
      diamond: "ひし形",
      clamshell: "シェル",
      pentagon: "五角形",
      gem: "ジェム",
      "very-sunny": "八芒サン",
      sunny: "ソフトサン",
      "cookie-4": "4弁クッキー",
      "cookie-6": "6弁クッキー",
      "cookie-7": "7弁クッキー",
      "cookie-9": "9弁クッキー",
      "cookie-12": "12弁クッキー",
      "clover-4": "四つ葉クローバー",
      "clover-8": "八つ葉クローバー",
      burst: "バースト",
      "soft-burst": "ソフトバースト",
      boom: "ブーム",
      "soft-boom": "ソフトブーム",
      flower: "フラワー",
      puffy: "クラウド",
      "puffy-diamond": "フラワードット",
      ghost: "ゴースト",
      "pixel-circle": "ピクセル円",
      "pixel-triangle": "ピクセル三角",
      bun: "ダブルバン",
      heart: "ハート",
      rect: "標準矩形"
    }
  }
}, Zt = {
  storageKey: "valance-locale-preference",
  defaultPreference: "system",
  syncHtmlLang: !0
}, Kt = M("system"), ot = M("zh-CN");
let $a = !1, Ma = !1;
function Pl(e) {
  if (!e) return null;
  const i = e.trim().toLowerCase();
  return i ? /^zh\b.*(tw|hk|mo|hant)/.test(i) || i === "zh-tw" || i === "zh-hk" || i === "zh-mo" || i === "zh_tw" ? "zh-TW" : i.startsWith("zh") ? "zh-CN" : i.startsWith("ja") ? "ja" : i.startsWith("en") ? "en" : null : null;
}
function Vl() {
  if (typeof navigator > "u") return "zh-CN";
  const e = [
    ...Array.isArray(navigator.languages) ? navigator.languages : [],
    navigator.language
  ].filter(Boolean);
  for (const i of e) {
    const a = Pl(i);
    if (a) return a;
  }
  return "zh-CN";
}
function Al(e) {
  if (typeof localStorage > "u" || typeof (localStorage == null ? void 0 : localStorage.getItem) != "function") return null;
  try {
    return localStorage.getItem(e);
  } catch {
    return null;
  }
}
function Bl(e, i) {
  if (!(typeof localStorage > "u" || typeof (localStorage == null ? void 0 : localStorage.setItem) != "function"))
    try {
      localStorage.setItem(e, i);
    } catch {
    }
}
function ca(e) {
  return e !== "system" ? e : Vl();
}
function ua(e) {
  !Zt.syncHtmlLang || typeof document > "u" || (document.documentElement.lang = e);
}
function El(e) {
  return e === "system" || e === "zh-CN" || e === "zh-TW" || e === "en" || e === "ja";
}
function Dh(e) {
  Object.assign(Zt, e);
}
function Xa() {
  if ($a) return;
  $a = !0;
  const e = Al(Zt.storageKey), i = El(e) ? e : Zt.defaultPreference;
  Kt.value = i, ot.value = ca(i), ua(ot.value), !Ma && typeof window < "u" && (Ma = !0, window.addEventListener("languagechange", () => {
    Kt.value === "system" && (ot.value = ca("system"), ua(ot.value));
  }));
}
function zl() {
  return Xa(), ot.value;
}
function ia(e) {
  return Ya[e ?? zl()];
}
function Te() {
  Xa();
  const e = E(() => ot.value), i = E(() => Ya[ot.value]), a = E(() => {
    const o = i.value.localeNames;
    return [
      { value: "system", label: o.system, nativeLabel: o.system, shortLabel: "AUTO" },
      { value: "zh-CN", label: "简体中文", nativeLabel: "简体中文", shortLabel: "简" },
      { value: "zh-TW", label: "繁體中文", nativeLabel: "繁體中文", shortLabel: "繁" },
      { value: "en", label: "English", nativeLabel: "English", shortLabel: "EN" },
      { value: "ja", label: "日本語", nativeLabel: "日本語", shortLabel: "JP" }
    ];
  });
  function t(o) {
    Kt.value = o, Bl(Zt.storageKey, o), ot.value = ca(o), ua(ot.value);
  }
  function l(o = !1) {
    const n = o ? ["system", "zh-CN", "zh-TW", "en", "ja"] : ["zh-CN", "zh-TW", "en", "ja"], r = o ? Kt.value : ot.value, c = n.indexOf(r), h = n[(c + 1) % n.length];
    return t(h), ot.value;
  }
  return {
    localePreference: Kt,
    resolvedLocale: ot,
    locale: e,
    messages: i,
    localeOptions: a,
    setLocale: t,
    cycleLocale: l
  };
}
function Ih(e, i) {
  return ia(i).shapes[e] ?? e;
}
function Hh(e, i) {
  return ia(i).iconGroups[e] ?? e;
}
function Rh(e, i = "", a) {
  var l;
  return ((l = ia(a).palettePicker.palettes[e]) == null ? void 0 : l.name) ?? i;
}
function Fh(e, i = "", a) {
  var l;
  return ((l = ia(a).palettePicker.palettes[e]) == null ? void 0 : l.subtitle) ?? i;
}
function Wh(e) {
  const i = (e == null ? void 0 : e.storageKey) ?? "valance-locale-preference", a = (e == null ? void 0 : e.defaultPreference) ?? "system";
  return `(function () {
  try {
    var pref = localStorage.getItem(${JSON.stringify(i)}) || ${JSON.stringify(a)};
    var lang = pref;
    if (pref === 'system') {
      var nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
      var low = String(nav).toLowerCase();
      if (/^zh\\b.*(tw|hk|mo|hant)/.test(low) || low === 'zh-tw' || low === 'zh-hk' || low === 'zh-mo') lang = 'zh-TW';
      else if (low.indexOf('zh') === 0) lang = 'zh-CN';
      else if (low.indexOf('ja') === 0) lang = 'ja';
      else if (low.indexOf('en') === 0) lang = 'en';
      else lang = 'zh-CN';
    }
    document.documentElement.lang = lang;
  } catch (e) {}
})();`;
}
const Dl = ["role", "tabindex"], Il = { class: "vl-tag-label" }, Hl = ["aria-label"], Rl = /* @__PURE__ */ fe({
  __name: "VlTag",
  props: {
    shape: { default: "pill" },
    tone: { default: "primary" },
    active: { type: Boolean, default: !1 },
    clickable: { type: Boolean, default: !1 },
    closable: { type: Boolean, default: !1 },
    icon: {},
    size: { default: "md" }
  },
  emits: ["click", "close"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = i;
    return (l, o) => (s(), u("span", {
      class: L(["vl-tag", [
        e.shape === "pill" ? "shape-pill" : "shape-rect",
        `t-${e.tone}`,
        `sz-${e.size}`,
        { "is-active": e.active, "is-clickable": e.clickable }
      ]]),
      role: e.clickable ? "button" : void 0,
      tabindex: e.clickable ? 0 : void 0,
      onClick: o[1] || (o[1] = (n) => e.clickable && t("click", n)),
      onKeydown: o[2] || (o[2] = pa(Fe((n) => e.clickable && t("click", n), ["prevent"]), ["enter"]))
    }, [
      e.icon ? (s(), be(re, {
        key: 0,
        name: e.icon,
        size: e.size === "sm" ? 11 : 12
      }, null, 8, ["name", "size"])) : x("", !0),
      f("span", Il, [
        ue(l.$slots, "default", {}, void 0, !0)
      ]),
      e.closable ? (s(), u("button", {
        key: 1,
        type: "button",
        class: "vl-tag-close shape-circle",
        "aria-label": g(a).tag.removeAria,
        onClick: o[0] || (o[0] = Fe((n) => t("close"), ["stop"]))
      }, [
        Q(re, {
          name: "close",
          size: 9
        })
      ], 8, Hl)) : x("", !0)
    ], 42, Dl));
  }
}), Ka = /* @__PURE__ */ he(Rl, [["__scopeId", "data-v-2d2ca72b"]]), Fl = ["aria-orientation"], Wl = { class: "vl-divider-label" }, Ol = /* @__PURE__ */ fe({
  __name: "VlDivider",
  props: {
    orientation: { default: "horizontal" },
    strong: { type: Boolean, default: !1 },
    label: {},
    spacing: { default: "none" }
  },
  setup(e) {
    return (i, a) => (s(), u("div", {
      class: L(["vl-divider shape-rect", [`o-${e.orientation}`, `sp-${e.spacing}`, { "is-strong": e.strong, "has-label": !!e.label }]]),
      role: "separator",
      "aria-orientation": e.orientation
    }, [
      e.orientation === "horizontal" && e.label ? (s(), u(ce, { key: 0 }, [
        a[0] || (a[0] = f("span", { class: "vl-divider-line" }, null, -1)),
        f("span", Wl, k(e.label), 1),
        a[1] || (a[1] = f("span", { class: "vl-divider-line" }, null, -1))
      ], 64)) : x("", !0)
    ], 10, Fl));
  }
}), Nl = /* @__PURE__ */ he(Ol, [["__scopeId", "data-v-671a32fa"]]), Yl = 72, Sa = /* @__PURE__ */ new Map(), kt = (e) => Number(e.toFixed(2));
function Xl(e) {
  return e.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) ?? [];
}
function Kl(e, i, a, t) {
  const l = 1 - t;
  return {
    x: l * l * e.x + 2 * l * t * i.x + t * t * a.x,
    y: l * l * e.y + 2 * l * t * i.y + t * t * a.y
  };
}
function Gl(e, i, a, t, l) {
  const o = 1 - l, n = o * o, r = l * l;
  return {
    x: n * o * e.x + 3 * n * l * i.x + 3 * o * r * a.x + r * l * t.x,
    y: n * o * e.y + 3 * n * l * i.y + 3 * o * r * a.y + r * l * t.y
  };
}
function Ul(e, i, a, t, l, o, n, r = 16) {
  let c = Math.abs(i), h = Math.abs(a);
  if (c < 1e-6 || h < 1e-6) return [n];
  const v = e.x - n.x, m = e.y - n.y;
  if (v * v + m * m < 1e-8) return [n];
  const d = t * Math.PI / 180, p = Math.cos(d), b = Math.sin(d), V = p * v / 2 + b * m / 2, I = -b * v / 2 + p * m / 2, D = V * V / (c * c) + I * I / (h * h);
  if (D > 1) {
    const N = Math.sqrt(D);
    c *= N, h *= N;
  }
  const A = c * c, S = h * h, y = V * V, $ = I * I, T = Math.max(0, A * S - A * $ - S * y), W = A * $ + S * y || 1, Z = (l === o ? -1 : 1) * Math.sqrt(T / W), J = Z * (c * I / h), H = Z * -(h * V / c), w = p * J - b * H + (e.x + n.x) / 2, P = b * J + p * H + (e.y + n.y) / 2, F = (N, R, j, ve) => {
    const de = N * j + R * ve, U = Math.hypot(N, R) * Math.hypot(j, ve) || 1, O = Math.acos(Math.max(-1, Math.min(1, de / U)));
    return N * ve - R * j < 0 ? -O : O;
  }, G = F(1, 0, (V - J) / c, (I - H) / h);
  let Y = F(
    (V - J) / c,
    (I - H) / h,
    (-V - J) / c,
    (-I - H) / h
  );
  !o && Y > 0 && (Y -= 2 * Math.PI), o && Y < 0 && (Y += 2 * Math.PI);
  const B = [];
  for (let N = 1; N <= r; N++) {
    const R = G + Y * N / r, j = c * Math.cos(R), ve = h * Math.sin(R);
    B.push({
      x: w + p * j - b * ve,
      y: P + b * j + p * ve
    });
  }
  return B;
}
function Zl(e) {
  const i = Xl(e), a = [];
  let t = 0, l = "", o = { x: 0, y: 0 }, n = { x: 0, y: 0 };
  const r = () => Number(i[t++] ?? 0), c = (v) => !!(v && /^[a-zA-Z]$/.test(v)), h = (v) => {
    const m = a[a.length - 1];
    (!m || Math.hypot(v.x - m.x, v.y - m.y) > 0.01) && a.push(v), o = v;
  };
  for (; t < i.length; ) {
    if (c(i[t]) && (l = i[t++], l === "Z" || l === "z")) {
      a.length > 0 && Math.hypot(n.x - o.x, n.y - o.y) > 0.05 && a.push({ ...n }), o = { ...n };
      continue;
    }
    switch (l) {
      case "M": {
        const v = { x: r(), y: r() };
        n = { ...v }, h(v), l = "L";
        break;
      }
      case "L": {
        const v = { x: r(), y: r() }, m = { ...o };
        for (let d = 1; d <= 4; d++) {
          const p = d / 4;
          h({ x: m.x + (v.x - m.x) * p, y: m.y + (v.y - m.y) * p });
        }
        break;
      }
      case "H": {
        const v = { x: r(), y: o.y }, m = { ...o };
        for (let d = 1; d <= 3; d++) {
          const p = d / 3;
          h({ x: m.x + (v.x - m.x) * p, y: m.y });
        }
        break;
      }
      case "V": {
        const v = { x: o.x, y: r() }, m = { ...o };
        for (let d = 1; d <= 3; d++) {
          const p = d / 3;
          h({ x: m.x, y: m.y + (v.y - m.y) * p });
        }
        break;
      }
      case "Q": {
        const v = { x: r(), y: r() }, m = { x: r(), y: r() }, d = { ...o };
        for (let p = 1; p <= 8; p++)
          h(Kl(d, v, m, p / 8));
        break;
      }
      case "C": {
        const v = { x: r(), y: r() }, m = { x: r(), y: r() }, d = { x: r(), y: r() }, p = { ...o };
        for (let b = 1; b <= 10; b++)
          h(Gl(p, v, m, d, b / 10));
        break;
      }
      case "A": {
        const v = r(), m = r(), d = r(), p = r() !== 0, b = r() !== 0, V = { x: r(), y: r() }, I = Ul({ ...o }, v, m, d, p, b, V, 14);
        for (const D of I) h(D);
        break;
      }
      default:
        t++;
        break;
    }
  }
  return a;
}
function jl(e, i) {
  if (e.length < 3)
    return Array.from({ length: i }, () => ({ x: 50, y: 50 }));
  const a = e.slice(), t = a[0], l = a[a.length - 1];
  Math.hypot(t.x - l.x, t.y - l.y) > 0.05 && a.push({ ...t });
  let o = 0;
  for (let d = 0; d < a.length - 1; d++) {
    const p = a[d], b = a[d + 1];
    o += p.x * b.y - b.x * p.y;
  }
  o < 0 && a.reverse();
  const n = [0];
  let r = 0;
  for (let d = 1; d < a.length; d++)
    r += Math.hypot(a[d].x - a[d - 1].x, a[d].y - a[d - 1].y), n.push(r);
  if (r < 1e-4)
    return Array.from({ length: i }, () => ({ ...t }));
  const c = [];
  let h = 0;
  for (let d = 0; d < i; d++) {
    const p = d * r / i;
    for (; h < a.length - 2 && n[h + 1] < p; )
      h++;
    const b = n[h], I = n[h + 1] - b || 1, D = Math.max(0, Math.min(1, (p - b) / I)), A = a[h], S = a[h + 1];
    c.push({
      x: A.x + (S.x - A.x) * D,
      y: A.y + (S.y - A.y) * D
    });
  }
  let v = 0, m = 1 / 0;
  for (let d = 0; d < c.length; d++) {
    const p = c[d];
    let b = Math.abs(Math.atan2(p.y - 50, p.x - 50) - -Math.PI / 2);
    b > Math.PI && (b = 2 * Math.PI - b), b < m && (m = b, v = d);
  }
  return v === 0 ? c : [...c.slice(v), ...c.slice(0, v)];
}
function Gt(e) {
  const i = e, a = Sa.get(i);
  if (a) return a;
  const t = typeof e == "string" && e.startsWith("M ") ? e : Pt(e), l = jl(Zl(t), Yl);
  return Sa.set(i, l), l;
}
function da(e) {
  const i = e.length;
  if (i < 3) return "";
  let a = `M ${kt(e[0].x)},${kt(e[0].y)}`;
  for (let t = 0; t < i; t++) {
    const l = e[(t - 1 + i) % i], o = e[t], n = e[(t + 1) % i], r = e[(t + 2) % i], c = o.x + (n.x - l.x) / 6, h = o.y + (n.y - l.y) / 6, v = n.x - (r.x - o.x) / 6, m = n.y - (r.y - o.y) / 6;
    a += ` C ${kt(c)},${kt(h)} ${kt(v)},${kt(m)} ${kt(n.x)},${kt(n.y)}`;
  }
  return `${a} Z`;
}
function Ga(e, i, a) {
  const t = Math.max(0, Math.min(1, a)), l = Math.min(e.length, i.length), o = new Array(l);
  for (let n = 0; n < l; n++) {
    const r = e[n], c = i[n];
    o[n] = {
      x: r.x + (c.x - r.x) * t,
      y: r.y + (c.y - r.y) * t
    };
  }
  return o;
}
function Oh(e, i, a) {
  const t = Math.max(0, Math.min(1, a));
  if (t <= 1e-3 && !e.startsWith("M ")) return Pt(e);
  if (t >= 0.999 && !i.startsWith("M ")) return Pt(i);
  const l = Gt(e), o = Gt(i);
  return da(Ga(l, o, t));
}
const Ee = (e) => Number(e.toFixed(2));
function Dt(e, i = 1 / 6) {
  const a = e.length;
  if (a < 3) return "";
  let t = `M ${Ee(e[0].x)},${Ee(e[0].y)}`;
  for (let l = 0; l < a; l++) {
    const o = e[(l - 1 + a) % a], n = e[l], r = e[(l + 1) % a], c = e[(l + 2) % a], h = n.x + (r.x - o.x) * i, v = n.y + (r.y - o.y) * i, m = r.x - (c.x - n.x) * i, d = r.y - (c.y - n.y) * i;
    t += ` C ${Ee(h)},${Ee(v)} ${Ee(m)},${Ee(d)} ${Ee(r.x)},${Ee(r.y)}`;
  }
  return `${t} Z`;
}
function Ft(e, i = 0.2) {
  const a = e.length;
  if (a < 3) return "";
  const t = [];
  for (let l = 0; l < a; l++) {
    const o = e[(l - 1 + a) % a], n = e[l], r = e[(l + 1) % a], c = o.x - n.x, h = o.y - n.y, v = r.x - n.x, m = r.y - n.y, d = Math.hypot(c, h) || 1, p = Math.hypot(v, m) || 1, b = Math.min(d, p) * i, V = { x: n.x + c / d * b, y: n.y + h / d * b }, I = { x: n.x + v / p * b, y: n.y + m / p * b };
    l === 0 ? t.push(`M ${Ee(V.x)},${Ee(V.y)}`) : t.push(`L ${Ee(V.x)},${Ee(V.y)}`), t.push(`Q ${Ee(n.x)},${Ee(n.y)} ${Ee(I.x)},${Ee(I.y)}`);
  }
  return t.push("Z"), t.join(" ");
}
function ql(e, i, a = -90, t = 1, l = 1) {
  const o = [], n = a * Math.PI / 180;
  for (let r = 0; r < e; r++) {
    const c = n + r * 2 * Math.PI / e;
    o.push({
      x: 50 + Math.cos(c) * i * t,
      y: 50 + Math.sin(c) * i * l
    });
  }
  return o;
}
function Ca(e, i, a, t = -90) {
  const l = [], o = e * 2, n = t * Math.PI / 180;
  for (let r = 0; r < o; r++) {
    const c = n + r * Math.PI / e, h = r % 2 === 0 ? i : a;
    l.push({ x: 50 + Math.cos(c) * h, y: 50 + Math.sin(c) * h });
  }
  return l;
}
function it(e, i, a, t = -90, l = 0.19, o = 1, n = 1) {
  const r = [], c = e * 2, h = t * Math.PI / 180;
  for (let v = 0; v < c; v++) {
    const m = h + v * Math.PI / e, d = v % 2 === 0 ? i : a;
    r.push({
      x: 50 + Math.cos(m) * d * o,
      y: 50 + Math.sin(m) * d * n
    });
  }
  return Dt(r, l);
}
function La(e = 44, i = 4.6, a = 0) {
  const l = [];
  for (let o = 0; o < 24; o++) {
    const n = o * 2 * Math.PI / 24, r = Math.cos(n), c = Math.sin(n), h = Math.sign(r) * Math.pow(Math.abs(r), 2 / i) * e, v = Math.sign(c) * Math.pow(Math.abs(c), 2 / i) * e;
    l.push({ x: 50 + h + -v / e * a, y: 50 + v });
  }
  return Dt(l, 0.16);
}
function Jl(e, i, a = -45) {
  const t = a * Math.PI / 180, l = Math.cos(t), o = Math.sin(t), n = [], r = 16;
  for (let c = 0; c < r; c++) {
    const h = c * 2 * Math.PI / r, v = e * Math.cos(h), m = i * Math.sin(h);
    n.push({
      x: 50 + v * l - m * o,
      y: 50 + v * o + m * l
    });
  }
  return Dt(n, 0.167);
}
function Ql(e, i, a = -45) {
  const t = a * Math.PI / 180, l = Math.cos(t), o = Math.sin(t), n = -o, r = l, c = { x: 50 - l * e, y: 50 - o * e }, h = { x: 50 + l * e, y: 50 + o * e }, v = { x: c.x + n * i, y: c.y + r * i }, m = { x: h.x + n * i, y: h.y + r * i }, d = { x: h.x - n * i, y: h.y - r * i }, p = { x: c.x - n * i, y: c.y - r * i };
  return [
    `M ${Ee(v.x)},${Ee(v.y)}`,
    `L ${Ee(m.x)},${Ee(m.y)}`,
    `A ${Ee(i)},${Ee(i)} 0 1,0 ${Ee(d.x)},${Ee(d.y)}`,
    `L ${Ee(p.x)},${Ee(p.y)}`,
    `A ${Ee(i)},${Ee(i)} 0 1,0 ${Ee(v.x)},${Ee(v.y)}`,
    "Z"
  ].join(" ");
}
function _l() {
  return "M 36,8 H 64 V 16 H 76 V 24 H 84 V 36 H 92 V 64 H 84 V 76 H 76 V 84 H 64 V 92 H 36 V 84 H 24 V 76 H 16 V 64 H 8 V 36 H 16 V 24 H 24 V 16 H 36 Z";
}
function en() {
  return "M 14,8 H 28 V 18 H 42 V 28 H 58 V 38 H 74 V 44 H 88 V 56 H 74 V 62 H 58 V 72 H 42 V 82 H 28 V 92 H 14 Z";
}
function tn() {
  return [
    "M 50,15.36",
    "A 24.5,24.5 0 1,1 84.64,50",
    "A 24.5,24.5 0 1,1 50,84.64",
    "A 24.5,24.5 0 1,1 15.36,50",
    "A 24.5,24.5 0 1,1 50,15.36",
    "Z"
  ].join(" ");
}
function an() {
  return [
    "M 64.14,35.86",
    "A 20,20 0 1,0 35.86,35.86",
    "A 20,20 0 1,0 35.86,64.14",
    "A 20,20 0 1,0 64.14,64.14",
    "A 20,20 0 1,0 64.14,35.86",
    "Z"
  ].join(" ");
}
function ln() {
  return it(8, 45.5, 36.5, -90, 0.22);
}
function nn() {
  return it(10, 45.5, 37.5, -90, 0.22, 1.06, 0.88);
}
const Ua = [
  // Row 1
  {
    id: "circle",
    label: "Circle",
    zhLabel: "正圆",
    category: "basic",
    path: "M 50,4 A 46,46 0 1,1 49.99,4 Z"
  },
  {
    id: "square",
    label: "Square",
    zhLabel: "M3 方圆",
    category: "basic",
    path: La(44, 4.8, 0)
  },
  {
    id: "slanted",
    label: "Slanted",
    zhLabel: "斜切方",
    category: "basic",
    path: La(41, 4.8, 8.5)
  },
  {
    id: "arch",
    label: "Arch",
    zhLabel: "拱门",
    category: "basic",
    path: "M 10,50 A 40,42 0 0,1 90,50 V 74 Q 90,90 74,90 H 26 Q 10,90 10,74 Z"
  },
  {
    id: "semicircle",
    label: "Semicircle",
    zhLabel: "半圆",
    category: "basic",
    path: "M 6,62 A 44,42 0 0,1 94,62 V 70 Q 94,82 82,82 H 18 Q 6,82 6,70 Z"
  },
  // Row 2
  {
    id: "oval",
    label: "Oval",
    zhLabel: "斜椭圆",
    category: "basic",
    path: Jl(47, 29, -45)
  },
  {
    id: "pill",
    label: "Pill",
    zhLabel: "斜胶囊",
    category: "basic",
    path: Ql(15, 29, -45)
  },
  {
    id: "triangle",
    label: "Triangle",
    zhLabel: "三角",
    category: "polygon",
    path: Ft(
      [
        { x: 50, y: 8 },
        { x: 92, y: 82 },
        { x: 8, y: 82 }
      ],
      0.16
    )
  },
  {
    id: "arrow",
    label: "Arrow",
    zhLabel: "箭头三角",
    category: "polygon",
    path: Dt(
      [
        { x: 50, y: 10 },
        { x: 70, y: 40 },
        { x: 92, y: 74 },
        { x: 76, y: 84 },
        { x: 50, y: 74 },
        { x: 24, y: 84 },
        { x: 8, y: 74 },
        { x: 30, y: 40 }
      ],
      0.16
    )
  },
  {
    id: "fan",
    label: "Fan",
    zhLabel: "折扇",
    category: "basic",
    path: "M 10,20 Q 10,8 22,8 H 24 A 68,68 0 0,1 92,76 V 78 Q 92,90 80,90 H 24 Q 10,90 10,76 Z"
  },
  // Row 3
  {
    id: "diamond",
    label: "Diamond",
    zhLabel: "菱形",
    category: "polygon",
    path: Ft(
      [
        { x: 50, y: 5 },
        { x: 86, y: 50 },
        { x: 50, y: 95 },
        { x: 14, y: 50 }
      ],
      0.22
    )
  },
  {
    id: "clamshell",
    label: "Clamshell",
    zhLabel: "贝壳",
    category: "polygon",
    path: Ft(
      [
        { x: 28, y: 18 },
        { x: 72, y: 18 },
        { x: 95, y: 50 },
        { x: 72, y: 82 },
        { x: 28, y: 82 },
        { x: 5, y: 50 }
      ],
      0.24
    )
  },
  {
    id: "pentagon",
    label: "Pentagon",
    zhLabel: "五边形",
    category: "polygon",
    path: Ft(ql(5, 46, -90), 0.16)
  },
  {
    id: "gem",
    label: "Gem",
    zhLabel: "宝石",
    category: "polygon",
    path: Ft(
      [
        { x: 50, y: 6 },
        { x: 88, y: 26 },
        { x: 84, y: 74 },
        { x: 50, y: 94 },
        { x: 16, y: 74 },
        { x: 12, y: 26 }
      ],
      0.22
    )
  },
  {
    id: "very-sunny",
    label: "Very sunny",
    zhLabel: "八芒晴日",
    category: "scalloped",
    path: it(8, 46, 33, -90, 0.2)
  },
  // Row 4
  {
    id: "sunny",
    label: "Sunny",
    zhLabel: "柔芒太阳",
    category: "scalloped",
    path: it(8, 46, 38, -67.5, 0.16)
  },
  {
    id: "cookie-4",
    label: "4-sided cookie",
    zhLabel: "四瓣曲奇",
    category: "scalloped",
    path: it(4, 46, 34.5, -45, 0.22)
  },
  {
    id: "cookie-6",
    label: "6-sided cookie",
    zhLabel: "六瓣曲奇",
    category: "scalloped",
    path: it(6, 46, 38.5, -90, 0.2)
  },
  {
    id: "cookie-7",
    label: "7-sided cookie",
    zhLabel: "七瓣曲奇",
    category: "scalloped",
    path: it(7, 46, 39.5, -90, 0.2)
  },
  {
    id: "cookie-9",
    label: "9-sided cookie",
    zhLabel: "九瓣曲奇",
    category: "scalloped",
    path: it(9, 46, 40.5, -90, 0.2)
  },
  // Row 5
  {
    id: "cookie-12",
    label: "12-sided cookie",
    zhLabel: "十二瓣曲奇",
    category: "scalloped",
    path: it(12, 46, 41.5, -90, 0.2)
  },
  {
    id: "clover-4",
    label: "4-leaf clover",
    zhLabel: "四叶草",
    category: "organic",
    path: tn()
  },
  {
    id: "clover-8",
    label: "8-leaf clover",
    zhLabel: "八叶草",
    category: "organic",
    path: ln()
  },
  {
    id: "burst",
    label: "Burst",
    zhLabel: "星芒爆发",
    category: "expressive",
    path: Dt(Ca(12, 47, 29, -90), 0.04)
  },
  {
    id: "soft-burst",
    label: "Soft burst",
    zhLabel: "柔角星爆",
    category: "expressive",
    path: it(10, 46, 34, -90, 0.14)
  },
  // Row 6
  {
    id: "boom",
    label: "Boom",
    zhLabel: "尖峰辐射",
    category: "expressive",
    path: Dt(Ca(15, 48, 21, -90), 0.03)
  },
  {
    id: "soft-boom",
    label: "Soft boom",
    zhLabel: "绒花辐射",
    category: "expressive",
    path: it(16, 46, 26.5, -90, 0.15)
  },
  {
    id: "flower",
    label: "Flower",
    zhLabel: "繁花",
    category: "organic",
    path: it(8, 46, 28, -90, 0.21)
  },
  {
    id: "puffy",
    label: "Puffy",
    zhLabel: "蓬松云朵",
    category: "organic",
    path: nn()
  },
  {
    id: "puffy-diamond",
    label: "Puffy diamond",
    zhLabel: "蓬松菱花",
    category: "organic",
    path: an()
  },
  // Row 7
  {
    id: "ghost",
    label: "Ghost-ish",
    zhLabel: "波浪幽灵",
    category: "expressive",
    path: "M 10,50 A 40,42 0 0,1 90,50 V 72 C 90,90 74,94 63,86 C 55,80 45,80 37,86 C 26,94 10,90 10,72 Z"
  },
  {
    id: "pixel-circle",
    label: "Pixel circle",
    zhLabel: "像素圆",
    category: "expressive",
    path: _l()
  },
  {
    id: "pixel-triangle",
    label: "Pixel triangle",
    zhLabel: "像素三角",
    category: "expressive",
    path: en()
  },
  {
    id: "bun",
    label: "Bun",
    zhLabel: "双层软包",
    category: "expressive",
    path: "M 20.1,50 A 18,18 0 0,1 26,15 H 74 A 18,18 0 0,1 79.9,50 A 18,18 0 0,1 74,85 H 26 A 18,18 0 0,1 20.1,50 Z"
  },
  {
    id: "heart",
    label: "Heart",
    zhLabel: "爱心",
    category: "expressive",
    path: "M 50,90 C 46,87 9,59 9,33 C 9,17 21,8 34,8 C 42,8 47,12 50,18 C 53,12 58,8 66,8 C 79,8 91,17 91,33 C 91,59 54,87 50,90 Z"
  }
], Za = {
  id: "rect",
  label: "Canonical Rect",
  zhLabel: "标准直角",
  category: "basic",
  path: "M 4,4 H 96 V 96 H 4 Z"
}, Nh = Ua, on = [...Ua, Za], sn = Object.fromEntries(
  on.map((e) => [e.id, e])
);
function Pt(e) {
  return (sn[e] ?? Za).path;
}
const rn = {
  key: 0,
  class: "vl-avatar-m3-svg",
  viewBox: "0 0 100 100",
  "aria-hidden": "true"
}, cn = ["d"], un = ["d"], dn = ["href", "clip-path"], vn = ["src", "alt"], fn = {
  key: 2,
  class: "vl-avatar-text"
}, hn = /* @__PURE__ */ fe({
  __name: "VlAvatar",
  props: {
    src: {},
    name: { default: "V" },
    size: { default: "md" },
    shape: { default: "circle" },
    m3Shape: {},
    tone: { default: "primary" },
    status: { default: null }
  },
  setup(e) {
    const i = e, a = M(!1), t = `vl-av-${Na().replace(/[^a-zA-Z0-9_-]/g, "")}`, l = E(() => i.m3Shape ? Pt(i.m3Shape) : ""), o = E(() => {
      var c, h;
      const n = i.name.trim();
      if (!n) return "V";
      const r = n.split(/\s+/);
      return r.length >= 2 ? `${((c = r[0]) == null ? void 0 : c[0]) ?? ""}${((h = r[1]) == null ? void 0 : h[0]) ?? ""}`.toUpperCase() : n.slice(0, 2).toUpperCase();
    });
    return (n, r) => (s(), u("span", {
      class: L(["vl-avatar", [
        `sz-${e.size}`,
        `t-${e.tone}`,
        e.m3Shape ? "has-m3" : e.shape === "circle" ? "shape-circle" : "shape-rect"
      ]])
    }, [
      e.m3Shape ? (s(), u("svg", rn, [
        f("defs", null, [
          f("clipPath", { id: t }, [
            f("path", { d: l.value }, null, 8, cn)
          ])
        ]),
        f("path", {
          d: l.value,
          class: "vl-avatar-m3-bg"
        }, null, 8, un),
        e.src && !a.value ? (s(), u("image", {
          key: 0,
          href: e.src,
          x: "0",
          y: "0",
          width: "100",
          height: "100",
          preserveAspectRatio: "xMidYMid slice",
          "clip-path": `url(#${t})`
        }, null, 8, dn)) : x("", !0)
      ])) : (s(), u(ce, { key: 1 }, [
        e.src && !a.value ? (s(), u("img", {
          key: 0,
          src: e.src,
          alt: e.name,
          class: L(["vl-avatar-img", e.shape === "circle" ? "shape-circle" : "shape-rect"]),
          onError: r[0] || (r[0] = (c) => a.value = !0)
        }, null, 42, vn)) : x("", !0)
      ], 64)),
      !e.src || a.value ? (s(), u("span", fn, k(o.value), 1)) : x("", !0),
      e.status ? (s(), u("span", {
        key: 3,
        class: L(["vl-avatar-status shape-circle", `st-${e.status}`])
      }, null, 2)) : x("", !0)
    ], 2));
  }
}), mn = /* @__PURE__ */ he(hn, [["__scopeId", "data-v-69f97e52"]]), pn = {}, gn = { class: "vl-kbd shape-rect" };
function bn(e, i) {
  return s(), u("kbd", gn, [
    ue(e.$slots, "default", {}, void 0, !0)
  ]);
}
const yn = /* @__PURE__ */ he(pn, [["render", bn], ["__scopeId", "data-v-9d2fe521"]]), wn = ["d"], kn = {
  key: 0,
  class: "vl-m3-shape-inner"
}, xn = /* @__PURE__ */ fe({
  __name: "VlShape",
  props: {
    shape: { default: "clover-4" },
    hoverShape: {},
    activeShape: {},
    morphTo: {},
    morphProgress: { default: 0 },
    autoMorph: {},
    cycleInterval: { default: 1100 },
    morphDuration: { default: 380 },
    spinDeg: { default: 0 },
    size: { default: 56 },
    tone: { default: "primary" },
    variant: { default: "solid" },
    interactive: { type: Boolean, default: !1 },
    active: { type: Boolean, default: !1 }
  },
  setup(e) {
    const i = /* @__PURE__ */ new Map();
    function a($) {
      const T = i.get($);
      if (T) return T;
      const W = da(Gt($));
      return i.set($, W), W;
    }
    const t = e, l = M(null), o = M(!1), n = M(0), r = M(!0), c = M(typeof document < "u" ? !document.hidden : !0);
    let h = null, v = null;
    const m = E(() => !!(t.autoMorph && t.autoMorph.length >= 2)), d = E(() => !!t.morphTo && !m.value), p = E(
      () => !!(t.hoverShape || t.activeShape || m.value)
    ), b = E(() => {
      if (m.value) {
        const $ = t.autoMorph;
        return $[n.value % $.length] ?? t.shape;
      }
      return t.active && t.activeShape ? t.activeShape : o.value && t.hoverShape ? t.hoverShape : t.shape;
    }), V = E(() => d.value && t.morphTo ? t.morphProgress <= 5e-3 ? Pt(t.shape) : t.morphProgress >= 0.995 ? Pt(t.morphTo) : da(
      Ga(
        Gt(t.shape),
        Gt(t.morphTo),
        t.morphProgress
      )
    ) : p.value ? a(b.value) : Pt(t.shape)), I = E(() => {
      if (!(!p.value || d.value))
        return {
          d: `path("${V.value}")`,
          "--vl-morph-ms": `${Math.max(80, t.morphDuration)}ms`
        };
    });
    function D() {
      h !== null && (clearInterval(h), h = null), !(!m.value || !r.value || !c.value) && (h = setInterval(() => {
        var $;
        n.value = (n.value + 1) % ((($ = t.autoMorph) == null ? void 0 : $.length) || 1);
      }, Math.max(260, t.cycleInterval)));
    }
    function A() {
      c.value = !document.hidden, D();
    }
    Be(() => [t.autoMorph, t.cycleInterval, r.value], D), Ie(() => {
      typeof IntersectionObserver < "u" && l.value && m.value && (v = new IntersectionObserver(
        ($) => {
          const T = $[0];
          T && (r.value = T.isIntersecting);
        },
        { threshold: 0.01 }
      ), v.observe(l.value)), typeof document < "u" && document.addEventListener("visibilitychange", A), D();
    }), Ae(() => {
      v == null || v.disconnect(), typeof document < "u" && document.removeEventListener("visibilitychange", A), h !== null && clearInterval(h);
    });
    const S = E(
      () => typeof t.size == "number" ? `${t.size}px` : t.size
    ), y = E(
      () => t.spinDeg ? { transform: `rotate(${t.spinDeg}deg)` } : void 0
    );
    return ($, T) => (s(), be(Oa(e.interactive ? "button" : "span"), {
      ref_key: "rootRef",
      ref: l,
      type: e.interactive ? "button" : void 0,
      class: L(["vl-m3-shape", [
        `t-${e.tone}`,
        `v-${e.variant}`,
        {
          "is-interactive": e.interactive,
          "is-active": e.active,
          "has-swap": p.value
        }
      ]]),
      style: se({ width: S.value, height: S.value }),
      onMouseenter: T[0] || (T[0] = (W) => o.value = !0),
      onMouseleave: T[1] || (T[1] = (W) => o.value = !1)
    }, {
      default: xe(() => [
        (s(), u("svg", {
          class: "vl-m3-shape-svg",
          viewBox: "0 0 100 100",
          style: se(y.value),
          "aria-hidden": "true"
        }, [
          f("path", {
            d: V.value,
            style: se(I.value),
            class: "vl-m3-shape-path"
          }, null, 12, wn)
        ], 4)),
        $.$slots.default ? (s(), u("span", kn, [
          ue($.$slots, "default", {}, void 0, !0)
        ])) : x("", !0)
      ]),
      _: 3
    }, 40, ["type", "class", "style"]));
  }
}), dt = /* @__PURE__ */ he(xn, [["__scopeId", "data-v-023efd1e"]]), $n = {
  key: 0,
  class: "vl-field-label"
}, Mn = ["type", "value", "placeholder", "disabled", "readonly", "autofocus", "list", "step", "min", "max", "name", "autocomplete", "aria-label"], Sn = ["title", "aria-label"], Cn = {
  key: 1,
  class: "vl-field-error"
}, Ln = {
  key: 2,
  class: "vl-field-hint"
}, Tn = /* @__PURE__ */ fe({
  __name: "VlInput",
  props: {
    modelValue: { default: "" },
    type: { default: "text" },
    shape: { default: "rect" },
    label: {},
    hint: {},
    error: {},
    placeholder: {},
    prefixIcon: {},
    clearable: { type: Boolean, default: !1 },
    disabled: { type: Boolean, default: !1 },
    readonly: { type: Boolean, default: !1 },
    autofocus: { type: Boolean, default: !1 },
    list: {},
    step: {},
    min: {},
    max: {},
    name: {},
    autocomplete: {},
    ariaLabel: {}
  },
  emits: ["update:modelValue", "clear", "change", "focus", "blur", "keydown"],
  setup(e, { expose: i, emit: a }) {
    const { messages: t } = Te(), l = a, o = M(null);
    function n(h) {
      l("update:modelValue", h.target.value);
    }
    function r() {
      var h;
      l("update:modelValue", ""), l("clear"), (h = o.value) == null || h.focus();
    }
    function c() {
      var h;
      (h = o.value) == null || h.focus();
    }
    return i({
      focus: c,
      getInput: () => o.value
    }), (h, v) => (s(), u("div", {
      class: L(["vl-field", { "has-error": !!e.error, "is-disabled": e.disabled }])
    }, [
      e.label ? (s(), u("label", $n, k(e.label), 1)) : x("", !0),
      f("div", {
        class: L(["vl-input-box", { "is-pill": e.shape === "pill", "has-error": !!e.error, "is-disabled": e.disabled }])
      }, [
        ue(h.$slots, "prefix", {}, () => [
          e.prefixIcon ? (s(), be(re, {
            key: 0,
            name: e.prefixIcon,
            size: 14,
            class: "vl-input-lead"
          }, null, 8, ["name"])) : x("", !0)
        ], !0),
        f("input", {
          ref_key: "inputRef",
          ref: o,
          class: "vl-input-native",
          type: e.type,
          value: e.modelValue,
          placeholder: e.placeholder,
          disabled: e.disabled,
          readonly: e.readonly,
          autofocus: e.autofocus,
          list: e.list,
          step: e.step,
          min: e.min,
          max: e.max,
          name: e.name,
          autocomplete: e.autocomplete,
          "aria-label": e.ariaLabel ?? e.label ?? e.placeholder,
          onInput: n,
          onChange: v[0] || (v[0] = (m) => l("change", m)),
          onFocus: v[1] || (v[1] = (m) => l("focus", m)),
          onBlur: v[2] || (v[2] = (m) => l("blur", m)),
          onKeydown: v[3] || (v[3] = (m) => l("keydown", m))
        }, null, 40, Mn),
        e.clearable && String(e.modelValue).length > 0 && !e.disabled && !e.readonly ? (s(), u("button", {
          key: 0,
          type: "button",
          class: "vl-input-clear shape-circle",
          title: g(t).common.clear,
          "aria-label": g(t).common.clear,
          onClick: r
        }, [
          Q(re, {
            name: "close",
            size: 10
          })
        ], 8, Sn)) : x("", !0),
        ue(h.$slots, "suffix", {}, void 0, !0)
      ], 2),
      e.error ? (s(), u("div", Cn, k(e.error), 1)) : e.hint ? (s(), u("div", Ln, k(e.hint), 1)) : x("", !0)
    ], 2));
  }
}), Pn = /* @__PURE__ */ he(Tn, [["__scopeId", "data-v-132f1f66"]]), Vn = { class: "vl-field" }, An = {
  key: 0,
  class: "vl-field-head"
}, Bn = {
  key: 0,
  class: "vl-field-label"
}, En = {
  key: 1,
  class: "vl-field-count"
}, zn = ["rows", "maxlength", "value", "placeholder", "disabled", "readonly"], Dn = {
  key: 1,
  class: "vl-field-error"
}, In = {
  key: 2,
  class: "vl-field-hint"
}, Hn = /* @__PURE__ */ fe({
  __name: "VlTextarea",
  props: {
    modelValue: { default: "" },
    label: {},
    hint: {},
    error: {},
    placeholder: {},
    rows: { default: 3 },
    maxlength: {},
    showCount: { type: Boolean, default: !1 },
    disabled: { type: Boolean, default: !1 },
    readonly: { type: Boolean, default: !1 },
    resize: { default: "vertical" }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const a = e, t = i, l = E(() => {
      const o = a.modelValue.length;
      return a.maxlength ? `${o} / ${a.maxlength}` : `${o}`;
    });
    return (o, n) => (s(), u("div", Vn, [
      e.label || e.showCount ? (s(), u("div", An, [
        e.label ? (s(), u("label", Bn, k(e.label), 1)) : x("", !0),
        e.showCount ? (s(), u("span", En, k(l.value), 1)) : x("", !0)
      ])) : x("", !0),
      f("div", {
        class: L(["vl-textarea-box shape-rect", { "has-error": !!e.error, "is-disabled": e.disabled }])
      }, [
        f("textarea", {
          class: "vl-textarea-native",
          style: se({ resize: e.resize }),
          rows: e.rows,
          maxlength: e.maxlength,
          value: e.modelValue,
          placeholder: e.placeholder,
          disabled: e.disabled,
          readonly: e.readonly,
          onInput: n[0] || (n[0] = (r) => t("update:modelValue", r.target.value))
        }, null, 44, zn)
      ], 2),
      e.error ? (s(), u("div", Dn, k(e.error), 1)) : e.hint ? (s(), u("div", In, k(e.hint), 1)) : x("", !0)
    ]));
  }
}), Rn = /* @__PURE__ */ he(Hn, [["__scopeId", "data-v-dab0bba2"]]), Ta = 36, Fn = /* @__PURE__ */ fe({
  __name: "VlScrollArea",
  props: {
    orientation: { default: "vertical" },
    wheelHorizontal: { type: Boolean, default: !1 }
  },
  emits: ["scroll", "metrics-change"],
  setup(e, { expose: i, emit: a }) {
    const t = e, l = a, o = M(null), n = M(!1), r = M(0), c = M(0), h = M(!1), v = M(!1);
    let m = 0, d = 0, p = null, b = null, V = null;
    function I() {
      const H = o.value;
      if (!H || !p) return;
      const w = H.firstElementChild;
      w !== V && (V && p.unobserve(V), V = w, V && p.observe(V));
    }
    function D() {
      const H = o.value;
      if (H) {
        if (t.orientation === "vertical") {
          const w = H.clientHeight, P = H.scrollHeight;
          if (P <= w + 1) {
            n.value = !1, r.value = 0, c.value = 0, l("metrics-change", H);
            return;
          }
          n.value = !0;
          const F = w / P, G = Math.min(w, Math.max(Ta, Math.round(w * F))), Y = P - w, B = Math.max(0, w - G);
          r.value = G, c.value = Y > 0 ? Math.round(H.scrollTop / Y * B) : 0;
        } else {
          const w = H.clientWidth, P = H.scrollWidth;
          if (P <= w + 1) {
            n.value = !1, r.value = 0, c.value = 0, l("metrics-change", H);
            return;
          }
          n.value = !0;
          const F = w / P, G = Math.min(w, Math.max(Ta, Math.round(w * F))), Y = P - w, B = Math.max(0, w - G);
          r.value = G, c.value = Y > 0 ? Math.round(H.scrollLeft / Y * B) : 0;
        }
        l("metrics-change", H);
      }
    }
    function A() {
      D(), o.value && l("scroll", o.value);
    }
    function S(H) {
      t.orientation === "horizontal" && t.wheelHorizontal && o.value && Math.abs(H.deltaY) > Math.abs(H.deltaX) && (H.preventDefault(), o.value.scrollLeft += H.deltaY, D());
    }
    function y(H) {
      H.pointerType !== "touch" && (h.value = !0);
    }
    function $() {
      h.value = !1;
    }
    function T(H) {
      H.button !== 0 || !o.value || typeof window > "u" || (H.preventDefault(), H.stopPropagation(), v.value = !0, m = t.orientation === "vertical" ? H.clientY : H.clientX, d = t.orientation === "vertical" ? o.value.scrollTop : o.value.scrollLeft, typeof document < "u" && (document.body.style.userSelect = "none"), window.addEventListener("pointermove", W), window.addEventListener("pointerup", Z), window.addEventListener("pointercancel", Z));
    }
    function W(H) {
      if (!v.value || !o.value) return;
      const w = o.value, P = (t.orientation === "vertical" ? H.clientY : H.clientX) - m;
      if (t.orientation === "vertical") {
        const F = w.scrollHeight - w.clientHeight, G = w.clientHeight - r.value;
        G > 0 && (w.scrollTop = d + P / G * F);
      } else {
        const F = w.scrollWidth - w.clientWidth, G = w.clientWidth - r.value;
        G > 0 && (w.scrollLeft = d + P / G * F);
      }
    }
    function Z() {
      v.value && (v.value = !1, typeof document < "u" && (document.body.style.userSelect = ""), typeof window < "u" && (window.removeEventListener("pointermove", W), window.removeEventListener("pointerup", Z), window.removeEventListener("pointercancel", Z)));
    }
    function J(H) {
      const w = o.value;
      if (!w || !n.value) return;
      const F = H.currentTarget.getBoundingClientRect();
      if (t.orientation === "vertical") {
        const G = H.clientY - F.top, Y = Math.max(
          0,
          Math.min(1, (G - r.value / 2) / Math.max(1, F.height - r.value))
        );
        w.scrollTo({ top: Y * (w.scrollHeight - w.clientHeight), behavior: "smooth" });
      } else {
        const G = H.clientX - F.left, Y = Math.max(
          0,
          Math.min(1, (G - r.value / 2) / Math.max(1, F.width - r.value))
        );
        w.scrollTo({ left: Y * (w.scrollWidth - w.clientWidth), behavior: "smooth" });
      }
    }
    return Ie(() => {
      const H = o.value;
      H && (D(), typeof ResizeObserver < "u" && (p = new ResizeObserver(() => {
        D();
      }), p.observe(H), I()), typeof MutationObserver < "u" && (b = new MutationObserver(() => {
        I(), Ue(D);
      }), b.observe(H, { childList: !0, subtree: !0 })));
    }), Ae(() => {
      Z(), p == null || p.disconnect(), b == null || b.disconnect();
    }), i({
      getViewport: () => o.value,
      syncMetrics: D
    }), (H, w) => (s(), u("div", {
      class: L(["vl-csa-root", `csa-${e.orientation}`])
    }, [
      f("div", {
        ref_key: "viewportRef",
        ref: o,
        class: L(["vl-csa-viewport", `csa-vp-${e.orientation}`]),
        onScroll: A,
        onWheel: S
      }, [
        ue(H.$slots, "default", {}, void 0, !0)
      ], 34),
      n.value ? (s(), u("div", {
        key: 0,
        class: L(["vl-csa-track", [`csa-track-${e.orientation}`, { active: h.value || v.value }]]),
        onPointerenter: y,
        onPointerleave: $,
        onClick: Fe(J, ["self"])
      }, [
        f("div", {
          class: L(["vl-csa-thumb", `csa-thumb-${e.orientation}`]),
          style: se(
            e.orientation === "vertical" ? { height: `${r.value}px`, transform: `translateY(${c.value}px)` } : { width: `${r.value}px`, transform: `translateX(${c.value}px)` }
          ),
          onPointerdown: T
        }, [
          f("span", {
            class: L(["vl-csa-thumb-bar", [`csa-bar-${e.orientation}`, { active: h.value || v.value }]])
          }, null, 2)
        ], 38)
      ], 34)) : x("", !0)
    ], 2));
  }
}), Bt = /* @__PURE__ */ he(Fn, [["__scopeId", "data-v-ddbcd567"]]), Wn = {
  key: 0,
  class: "vl-field-label"
}, On = ["disabled", "aria-expanded", "aria-label"], Nn = { class: "vl-select-value-text" }, Yn = {
  key: 1,
  class: "vl-select-val-badge shape-pill"
}, Xn = {
  key: 0,
  class: "vl-select-search-row"
}, Kn = { class: "vl-select-search-pill" }, Gn = ["placeholder", "aria-label"], Un = {
  key: 0,
  class: "vl-select-empty"
}, Zn = ["aria-selected", "disabled", "onMouseenter", "onClick"], jn = { class: "vl-opt-body" }, qn = { class: "vl-opt-label" }, Jn = {
  key: 0,
  class: "vl-opt-desc"
}, Qn = {
  key: 1,
  class: "vl-opt-badge shape-pill"
}, _n = {
  key: 1,
  class: "vl-field-error"
}, ei = {
  key: 2,
  class: "vl-field-hint"
}, ti = /* @__PURE__ */ fe({
  __name: "VlSelect",
  props: {
    modelValue: { default: "" },
    options: {},
    shape: { default: "rect" },
    label: {},
    hint: {},
    error: {},
    placeholder: {},
    disabled: { type: Boolean, default: !1 },
    searchable: { type: Boolean, default: !1 },
    searchPlaceholder: {},
    emptyText: {},
    ariaLabel: {},
    teleport: { type: Boolean, default: !0 }
  },
  emits: ["update:modelValue", "change"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(null), n = M(null), r = M(null), c = M(null), h = M(!1), v = M(""), m = M(-1), d = M({}), p = M("down"), b = typeof window < "u", V = E(
      () => t.options.find((w) => String(w.value) === String(t.modelValue ?? "")) ?? null
    ), I = E(() => {
      const w = v.value.trim().toLowerCase();
      return w ? t.options.filter(
        (P) => P.label.toLowerCase().includes(w) || String(P.value).toLowerCase().includes(w) || P.description && P.description.toLowerCase().includes(w)
      ) : t.options;
    });
    function D() {
      if (!b || !n.value || !t.teleport) return;
      const w = n.value.getBoundingClientRect(), P = window.innerWidth || 1024, F = window.innerHeight || 768, G = Math.max(140, Math.min(320, F - 24)), Y = Math.min(P - 16, Math.max(w.width, 180)), B = Math.max(8, Math.min(w.left, P - Y - 8)), N = Math.max(
        0,
        I.value.findIndex((Pe) => String(Pe.value) === String(t.modelValue ?? ""))
      ), R = Math.max(34, Math.round(w.height || 34)) + 2, j = t.searchable ? R + 14 : 0, ve = Math.max(
        54,
        Math.min(G, j + Math.max(1, I.value.length) * R + 10)
      ), de = w.top - (j + N * R + 5), U = Math.max(8, Math.min(de, F - ve - 8)), O = w.top + w.height / 2, q = Math.round(
        Math.max(24, Math.min(76, (O - U) / ve * 100))
      ), ee = Math.max(20, Math.min(48, q - 4)), pe = Math.max(20, Math.min(48, 96 - q));
      p.value = U < w.top ? "up" : "down", d.value = {
        position: "fixed",
        left: `${B}px`,
        top: `${U}px`,
        width: `${Y}px`,
        maxHeight: `${G}px`,
        zIndex: "260",
        "--winui-origin-y": `${q}%`,
        "--winui-clip-top": `${ee}%`,
        "--winui-clip-bottom": `${pe}%`
      };
    }
    function A() {
      if (t.disabled) return;
      h.value = !0, v.value = "";
      const w = I.value.findIndex(
        (P) => !P.disabled && String(P.value) === String(t.modelValue ?? "")
      );
      m.value = w >= 0 ? w : I.value.findIndex((P) => !P.disabled), D(), Ue(() => {
        var P;
        D(), t.searchable && ((P = c.value) == null || P.focus());
      });
    }
    function S(w = !1) {
      var P;
      h.value && (h.value = !1, v.value = "", w && ((P = n.value) == null || P.focus()));
    }
    function y() {
      t.disabled || (h.value ? S() : A());
    }
    function $(w) {
      w.disabled || (l("update:modelValue", w.value), l("change", w), S(!0));
    }
    function T(w) {
      var G;
      const P = I.value;
      if (!P.length) return;
      let F = m.value;
      for (let Y = 0; Y < P.length; Y++)
        if (F = (F + w + P.length) % P.length, !((G = P[F]) != null && G.disabled)) {
          m.value = F;
          break;
        }
    }
    function W(w) {
      if (!t.disabled)
        if (w.key === "ArrowDown" || w.key === "ArrowUp" || w.key === "Enter" || w.key === " ")
          if (w.preventDefault(), !h.value)
            A();
          else if (w.key === "ArrowDown")
            T(1);
          else if (w.key === "ArrowUp")
            T(-1);
          else {
            const P = I.value[m.value];
            P && $(P);
          }
        else w.key === "Escape" && S(!0);
    }
    function Z(w) {
      if (w.key === "ArrowDown")
        w.preventDefault(), T(1);
      else if (w.key === "ArrowUp")
        w.preventDefault(), T(-1);
      else if (w.key === "Enter") {
        w.preventDefault();
        const P = I.value[m.value];
        P && $(P);
      } else w.key === "Escape" && (w.preventDefault(), S(!0));
    }
    function J(w) {
      var F, G;
      if (!h.value) return;
      const P = w.target;
      (F = o.value) != null && F.contains(P) || (G = r.value) != null && G.contains(P) || S(!1);
    }
    function H() {
      h.value && D();
    }
    return Be(I, (w) => {
      var P;
      (m.value >= w.length || (P = w[m.value]) != null && P.disabled) && (m.value = w.findIndex((F) => !F.disabled));
    }), Ie(() => {
      typeof document < "u" && document.addEventListener("mousedown", J), typeof window < "u" && (window.addEventListener("resize", H, { passive: !0 }), window.addEventListener("scroll", H, !0));
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("mousedown", J), typeof window < "u" && (window.removeEventListener("resize", H), window.removeEventListener("scroll", H, !0));
    }), (w, P) => {
      var F, G;
      return s(), u("div", {
        ref_key: "hostRef",
        ref: o,
        class: L(["vl-field", { "is-open": h.value }])
      }, [
        e.label ? (s(), u("label", Wn, k(e.label), 1)) : x("", !0),
        f("button", {
          ref_key: "triggerRef",
          ref: n,
          type: "button",
          role: "combobox",
          class: L(["vl-select-trigger shape-rect", { "is-open": h.value, "is-disabled": e.disabled, "has-error": !!e.error, "is-placeholder": !V.value }]),
          disabled: e.disabled,
          "aria-expanded": h.value,
          "aria-haspopup": "listbox",
          "aria-label": e.ariaLabel ?? e.label ?? e.placeholder ?? g(a).select.placeholder,
          onClick: y,
          onKeydown: W
        }, [
          (F = V.value) != null && F.icon ? (s(), be(re, {
            key: 0,
            name: V.value.icon,
            size: 14,
            class: "vl-select-lead-icon"
          }, null, 8, ["name"])) : x("", !0),
          f("span", Nn, k(V.value ? V.value.label : e.placeholder ?? g(a).select.placeholder), 1),
          (G = V.value) != null && G.badge ? (s(), u("span", Yn, k(V.value.badge), 1)) : x("", !0),
          Q(re, {
            name: "chevron-down",
            size: 13,
            class: L(["vl-select-caret", { flipped: h.value }])
          }, null, 8, ["class"])
        ], 42, On),
        (s(), be(Mt, {
          to: "body",
          disabled: !e.teleport || !b
        }, [
          Q(Je, { name: "winui-flyout" }, {
            default: xe(() => [
              h.value ? (s(), u("div", {
                key: 0,
                ref_key: "menuRef",
                ref: r,
                role: "listbox",
                class: L(["vl-select-menu shape-rect", [e.teleport ? "is-teleported" : "is-inline", `dir-${p.value}`]]),
                style: se(e.teleport ? d.value : void 0),
                onKeydown: Z
              }, [
                e.searchable ? (s(), u("div", Xn, [
                  f("div", Kn, [
                    Q(re, {
                      name: "search",
                      size: 13,
                      class: "vl-select-search-icon"
                    }),
                    tt(f("input", {
                      ref_key: "searchInputRef",
                      ref: c,
                      "onUpdate:modelValue": P[0] || (P[0] = (Y) => v.value = Y),
                      type: "text",
                      class: "vl-select-search-input",
                      placeholder: e.searchPlaceholder ?? g(a).select.searchPlaceholder,
                      "aria-label": g(a).select.filterAria
                    }, null, 8, Gn), [
                      [Ht, v.value]
                    ])
                  ])
                ])) : x("", !0),
                Q(Bt, {
                  "max-height": "252px",
                  class: "vl-select-scroll"
                }, {
                  default: xe(() => [
                    I.value.length === 0 ? (s(), u("div", Un, k(e.emptyText ?? g(a).select.emptyText), 1)) : x("", !0),
                    (s(!0), u(ce, null, ke(I.value, (Y, B) => (s(), u("button", {
                      key: String(Y.value),
                      type: "button",
                      role: "option",
                      class: L(["vl-select-option shape-rect", {
                        selected: V.value && String(V.value.value) === String(Y.value),
                        highlighted: B === m.value,
                        disabled: Y.disabled
                      }]),
                      "aria-selected": !!(V.value && String(V.value.value) === String(Y.value)),
                      disabled: Y.disabled,
                      onMouseenter: (N) => m.value = B,
                      onClick: (N) => $(Y)
                    }, [
                      P[1] || (P[1] = f("span", {
                        class: "vl-opt-bar shape-rect",
                        "aria-hidden": "true"
                      }, null, -1)),
                      Y.icon ? (s(), be(re, {
                        key: 0,
                        name: Y.icon,
                        size: 14,
                        class: "vl-opt-icon"
                      }, null, 8, ["name"])) : x("", !0),
                      f("span", jn, [
                        f("span", qn, k(Y.label), 1),
                        Y.description ? (s(), u("span", Jn, k(Y.description), 1)) : x("", !0)
                      ]),
                      Y.badge ? (s(), u("span", Qn, k(Y.badge), 1)) : x("", !0),
                      V.value && String(V.value.value) === String(Y.value) ? (s(), be(re, {
                        key: 2,
                        name: "check",
                        size: 13,
                        class: "vl-opt-check"
                      })) : x("", !0)
                    ], 42, Zn))), 128))
                  ]),
                  _: 1
                })
              ], 38)) : x("", !0)
            ]),
            _: 1
          })
        ], 8, ["disabled"])),
        e.error ? (s(), u("div", _n, k(e.error), 1)) : e.hint ? (s(), u("div", ei, k(e.hint), 1)) : x("", !0)
      ], 2);
    };
  }
}), ai = /* @__PURE__ */ he(ti, [["__scopeId", "data-v-d2dab5ef"]]), li = ["aria-checked", "disabled"], ni = {
  key: 0,
  class: "vl-switch-text"
}, ii = {
  key: 0,
  class: "vl-switch-label"
}, oi = {
  key: 1,
  class: "vl-switch-desc"
}, si = /* @__PURE__ */ fe({
  __name: "VlSwitch",
  props: {
    modelValue: { type: Boolean },
    label: {},
    description: {},
    tone: { default: "primary" },
    size: { default: "md" },
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const a = e, t = i, l = E(() => a.size === "sm" ? 16 : 20), o = M(!1), n = M(!1), r = M(null);
    let c = 0, h = 0, v = 0, m = !1, d = !1;
    const p = E(() => n.value && r.value !== null ? r.value >= 0.5 : a.modelValue), b = E(() => {
      if (n.value && r.value !== null)
        return {
          transform: `translateX(${(r.value * l.value).toFixed(2)}px)`,
          transition: "none"
        };
    });
    function V(T) {
      a.disabled || T.button !== void 0 && T.button !== 0 && T.pointerType === "mouse" || (c = T.clientX, h = Date.now(), v = 0, m = a.modelValue, o.value = !0, n.value = !0, r.value = m ? 1 : 0, typeof window < "u" && (window.addEventListener("pointermove", I), window.addEventListener("pointerup", S), window.addEventListener("pointercancel", y)));
    }
    function I(T) {
      if (!n.value) return;
      const W = T.clientX - c;
      v = Math.max(v, Math.abs(W));
      const Z = l.value, J = m ? 1 : 0;
      r.value = Math.max(0, Math.min(1, J + W / Z));
    }
    function D() {
      typeof window < "u" && (window.removeEventListener("pointermove", I), window.removeEventListener("pointerup", S), window.removeEventListener("pointercancel", y));
    }
    function A(T, W) {
      if (D(), o.value = !1, !n.value) return;
      const Z = !W && v >= 5, J = r.value ?? (a.modelValue ? 1 : 0), H = T ? T.clientX - c : 0, w = Math.max(16, Date.now() - h), P = H / w;
      if (n.value = !1, r.value = null, Z) {
        d = !0, setTimeout(() => {
          d = !1;
        }, 40);
        let F;
        Math.abs(P) > 0.25 ? F = P > 0 : F = J >= 0.5, F !== a.modelValue && t("update:modelValue", F);
      }
    }
    function S(T) {
      A(T, !1);
    }
    function y() {
      A(null, !0);
    }
    function $() {
      if (!a.disabled) {
        if (d) {
          d = !1;
          return;
        }
        t("update:modelValue", !a.modelValue);
      }
    }
    return Ae(() => {
      D();
    }), (T, W) => (s(), u("button", {
      type: "button",
      role: "switch",
      class: L(["vl-switch-row shape-rect", { "is-disabled": e.disabled, "is-dragging": n.value, "has-text": !!(e.label || e.description) }]),
      "aria-checked": e.modelValue,
      disabled: e.disabled,
      onPointerdown: V,
      onClick: $
    }, [
      e.label || e.description ? (s(), u("span", ni, [
        e.label ? (s(), u("span", ii, k(e.label), 1)) : x("", !0),
        e.description ? (s(), u("span", oi, k(e.description), 1)) : x("", !0)
      ])) : x("", !0),
      f("span", {
        class: L(["vl-switch-track", [`sz-${e.size}`, `t-${e.tone}`, { checked: p.value, dragging: n.value, pressed: o.value }]]),
        "aria-hidden": "true"
      }, [
        f("span", {
          class: "vl-switch-thumb",
          style: se(b.value)
        }, null, 4)
      ], 2)
    ], 42, li));
  }
}), ri = /* @__PURE__ */ he(si, [["__scopeId", "data-v-d24b11bb"]]), ci = ["aria-checked", "disabled"], ui = {
  key: 0,
  class: "vl-check-text"
}, di = {
  key: 0,
  class: "vl-check-label"
}, vi = {
  key: 1,
  class: "vl-check-desc"
}, fi = /* @__PURE__ */ fe({
  __name: "VlCheckbox",
  props: {
    modelValue: { type: Boolean },
    label: {},
    description: {},
    indeterminate: { type: Boolean, default: !1 },
    tone: { default: "primary" },
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const a = e, t = i;
    function l() {
      a.disabled || t("update:modelValue", !a.modelValue);
    }
    return (o, n) => (s(), u("button", {
      type: "button",
      role: "checkbox",
      class: L(["vl-check-row shape-rect", { "is-disabled": e.disabled }]),
      "aria-checked": e.indeterminate ? "mixed" : e.modelValue,
      disabled: e.disabled,
      onClick: l
    }, [
      f("span", {
        class: L(["vl-check-box shape-rect", [`t-${e.tone}`, { checked: e.modelValue || e.indeterminate }]]),
        "aria-hidden": "true"
      }, [
        e.indeterminate ? (s(), be(re, {
          key: 0,
          name: "minus",
          size: 11
        })) : e.modelValue ? (s(), be(re, {
          key: 1,
          name: "check",
          size: 11
        })) : x("", !0)
      ], 2),
      e.label || e.description ? (s(), u("span", ui, [
        e.label ? (s(), u("span", di, k(e.label), 1)) : x("", !0),
        e.description ? (s(), u("span", vi, k(e.description), 1)) : x("", !0)
      ])) : x("", !0)
    ], 10, ci));
  }
}), hi = /* @__PURE__ */ he(fi, [["__scopeId", "data-v-f6ad7ed9"]]), mi = ["aria-label"], pi = ["aria-checked", "disabled", "onClick"], gi = { class: "vl-radio-text" }, bi = { class: "vl-radio-label" }, yi = {
  key: 0,
  class: "vl-radio-desc"
}, wi = /* @__PURE__ */ fe({
  __name: "VlRadioGroup",
  props: {
    modelValue: {},
    options: {},
    direction: { default: "column" },
    variant: { default: "circle" },
    tone: { default: "primary" },
    disabled: { type: Boolean, default: !1 },
    ariaLabel: {}
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i;
    function o(n) {
      t.disabled || n.disabled || n.value === t.modelValue || l("update:modelValue", n.value);
    }
    return (n, r) => (s(), u("div", {
      class: L(["vl-radio-group", [`dir-${e.direction}`, `v-${e.variant}`]]),
      role: "radiogroup",
      "aria-label": e.ariaLabel ?? g(a).radioGroup.ariaLabel
    }, [
      (s(!0), u(ce, null, ke(e.options, (c) => (s(), u("button", {
        key: c.value,
        type: "button",
        role: "radio",
        class: L(["vl-radio-item shape-rect", [
          `t-${e.tone}`,
          { active: e.modelValue === c.value, "is-disabled": e.disabled || c.disabled }
        ]]),
        "aria-checked": e.modelValue === c.value,
        disabled: e.disabled || c.disabled,
        onClick: (h) => o(c)
      }, [
        r[0] || (r[0] = f("span", {
          class: "vl-radio-outer shape-circle",
          "aria-hidden": "true"
        }, [
          f("span", { class: "vl-radio-inner shape-circle" })
        ], -1)),
        f("span", gi, [
          f("span", bi, k(c.label), 1),
          c.description ? (s(), u("span", yi, k(c.description), 1)) : x("", !0)
        ])
      ], 10, pi))), 128))
    ], 10, mi));
  }
}), ki = /* @__PURE__ */ he(wi, [["__scopeId", "data-v-0a3b7ec5"]]), xi = {
  key: 0,
  class: "vl-slider-head"
}, $i = {
  key: 0,
  class: "vl-slider-label"
}, Mi = {
  key: 1,
  class: "vl-slider-val"
}, Si = { class: "vl-slider-rail-wrap" }, Ci = { class: "vl-slider-track shape-rect" }, Li = ["min", "max", "step", "value", "disabled", "aria-label"], Ti = /* @__PURE__ */ fe({
  __name: "VlSlider",
  props: {
    modelValue: {},
    min: { default: 0 },
    max: { default: 100 },
    step: { default: 1 },
    label: {},
    unit: { default: "" },
    showValue: { type: Boolean, default: !0 },
    tone: { default: "primary" },
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const a = e, t = i, l = M(!1), o = E(() => {
      const h = Math.max(1e-9, a.max - a.min);
      return Math.max(0, Math.min(100, (a.modelValue - a.min) / h * 100));
    });
    function n() {
      a.disabled || (l.value = !0, typeof window < "u" && (window.addEventListener("pointerup", r), window.addEventListener("pointercancel", r)));
    }
    function r() {
      l.value = !1, typeof window < "u" && (window.removeEventListener("pointerup", r), window.removeEventListener("pointercancel", r));
    }
    function c(h) {
      const v = Number(h.target.value);
      Number.isFinite(v) && t("update:modelValue", v);
    }
    return Ae(() => {
      r();
    }), (h, v) => (s(), u("div", {
      class: L(["vl-slider", [`t-${e.tone}`, { "is-disabled": e.disabled, "is-dragging": l.value }]])
    }, [
      e.label || e.showValue ? (s(), u("div", xi, [
        e.label ? (s(), u("span", $i, k(e.label), 1)) : x("", !0),
        e.showValue ? (s(), u("span", Mi, k(e.modelValue) + k(e.unit), 1)) : x("", !0)
      ])) : x("", !0),
      f("div", Si, [
        f("div", Ci, [
          f("div", {
            class: "vl-slider-fill shape-rect",
            style: se({ width: `${o.value}%` })
          }, null, 4)
        ]),
        f("div", {
          class: "vl-slider-thumb",
          style: se({ left: `${o.value}%` }),
          "aria-hidden": "true"
        }, null, 4),
        f("input", {
          type: "range",
          class: "vl-slider-native",
          min: e.min,
          max: e.max,
          step: e.step,
          value: e.modelValue,
          disabled: e.disabled,
          "aria-label": e.label,
          onPointerdown: n,
          onInput: c
        }, null, 40, Li)
      ])
    ], 2));
  }
}), Pi = /* @__PURE__ */ he(Ti, [["__scopeId", "data-v-524f2745"]]), Vi = {
  key: 0,
  class: "vl-stepper-meta"
}, Ai = {
  key: 0,
  class: "vl-stepper-label"
}, Bi = {
  key: 1,
  class: "vl-stepper-hint"
}, Ei = { class: "vl-stepper-controls" }, zi = ["disabled", "title"], Di = {
  key: 0,
  class: "vl-step-value"
}, Ii = ["disabled", "title"], Hi = /* @__PURE__ */ fe({
  __name: "VlStepper",
  props: {
    modelValue: {},
    min: { default: -1 / 0 },
    max: { default: 1 / 0 },
    step: { default: 1 },
    precision: { default: 2 },
    label: {},
    hint: {},
    unit: { default: "" },
    decrementLabel: { default: "-" },
    incrementLabel: { default: "+" },
    showValue: { type: Boolean, default: !1 },
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = E(() => !t.disabled && t.modelValue - t.step >= t.min - 1e-9), n = E(() => !t.disabled && t.modelValue + t.step <= t.max + 1e-9), r = E(() => {
      const h = 10 ** t.precision;
      return `${Math.round(t.modelValue * h) / h}${t.unit}`;
    });
    function c(h) {
      if (t.disabled) return;
      const v = 10 ** t.precision, m = Math.round((t.modelValue + h) * v) / v, d = Math.max(t.min, Math.min(t.max, m));
      l("update:modelValue", d);
    }
    return (h, v) => (s(), u("div", {
      class: L(["vl-stepper-wrap", { "has-label": !!e.label }])
    }, [
      e.label || e.hint ? (s(), u("div", Vi, [
        e.label ? (s(), u("span", Ai, k(e.label), 1)) : x("", !0),
        e.hint ? (s(), u("span", Bi, k(e.hint), 1)) : x("", !0)
      ])) : x("", !0),
      f("div", Ei, [
        f("button", {
          type: "button",
          class: "vl-step-btn",
          disabled: !o.value,
          title: g(a).stepper.decTitle(e.decrementLabel),
          onClick: v[0] || (v[0] = (m) => c(-e.step))
        }, k(e.decrementLabel), 9, zi),
        e.showValue ? (s(), u("span", Di, k(r.value), 1)) : x("", !0),
        f("button", {
          type: "button",
          class: "vl-step-btn",
          disabled: !n.value,
          title: g(a).stepper.incTitle(e.incrementLabel),
          onClick: v[1] || (v[1] = (m) => c(e.step))
        }, k(e.incrementLabel), 9, Ii)
      ])
    ], 2));
  }
}), Ri = /* @__PURE__ */ he(Hi, [["__scopeId", "data-v-abe4af88"]]);
function qt(e) {
  const i = M(!1), a = M(!1), t = M(null), l = M(null), o = M(null), n = M(null), r = M(null), c = M(null), h = M(0), v = M(0);
  let m = null, d = "mouse", p = 0, b = 0, V = 0, I = [], D = null, A = 0, S = !1, y = null, $ = null, T = !0, W = !1;
  function Z() {
    const O = e.getContainer(), q = e.getItems();
    if (!O || !q.length) return [];
    const ee = O.getBoundingClientRect(), pe = e.axis === "x" ? O.clientLeft : O.clientTop;
    A = (e.axis === "x" ? ee.left : ee.top) + pe;
    const Pe = [];
    return q.forEach((ye, Me) => {
      var Ye;
      if (!ye) return;
      const te = !!((Ye = e.isDisabled) != null && Ye.call(e, Me)), K = ye.getBoundingClientRect(), $e = ye.offsetParent === O ? e.axis === "x" ? ye.offsetLeft : ye.offsetTop : e.axis === "x" ? K.left - A : K.top - A, Ce = e.axis === "x" ? K.width > 0 ? K.width : ye.offsetWidth : K.height > 0 ? K.height : ye.offsetHeight;
      Ce <= 0 || Pe.push({
        index: Me,
        start: $e,
        size: Ce,
        center: $e + Ce / 2,
        disabled: te
      });
    }), Pe;
  }
  function J() {
    return I.filter((O) => !O.disabled && (!D || D.has(O.index))).sort((O, q) => O.start - q.start);
  }
  function H(O, q) {
    let ee = null, pe = 1 / 0;
    for (const Pe of q) {
      const ye = Math.abs(Pe.center - O);
      ye < pe && (pe = ye, ee = Pe);
    }
    return ee;
  }
  function w(O, q, ee) {
    const pe = O + q;
    let Pe = null, ye = 0;
    for (const Me of ee) {
      const te = Me.start + Me.size, ae = Math.max(0, Math.min(pe, te) - Math.max(O, Me.start)) / Math.max(1, Me.size);
      ae >= 0.45 && ae > ye && (ye = ae, Pe = Me.index);
    }
    return Pe;
  }
  function P(O, q) {
    if (!q.length) return 40;
    if (O <= q[0].center) return q[0].size;
    if (O >= q[q.length - 1].center) return q[q.length - 1].size;
    for (let ee = 0; ee < q.length - 1; ee++) {
      const pe = q[ee], Pe = q[ee + 1];
      if (O >= pe.center && O <= Pe.center) {
        const ye = Math.max(1, Pe.center - pe.center), Me = (O - pe.center) / ye;
        return pe.size + (Pe.size - pe.size) * Me;
      }
    }
    return q[0].size;
  }
  function F(O, q) {
    var le;
    const ee = J();
    if (!ee.length) return;
    const pe = ee[0], Pe = ee[ee.length - 1], ye = (e.axis === "x" ? O : q) - A, Me = P(ye, ee), te = ye - V, K = pe.start, ae = Math.max(K, Pe.start + Pe.size - Me), $e = Math.max(0, e.maxOvershoot ?? 0), Ce = (ne, me, Ve) => ne < me ? $e <= 0 ? me : me - $e * Math.tanh((me - ne) / ($e * 3.5)) : ne > Ve ? $e <= 0 ? Ve : Ve + $e * Math.tanh((ne - Ve) / ($e * 3.5)) : ne, Ze = Math.max(K, Math.min(ae, te)) + Me / 2, We = P(Ze, ee), Ge = Math.max(K, Pe.start + Pe.size - We), X = Math.round(Ce(te, K, Ge) * 100) / 100;
    if (o.value = X, n.value = We, e.containerFollow) {
      const ne = e.containerFollow.maxPrimary ?? 9, me = e.containerFollow.maxCross ?? 5, Ve = O - p, Oe = q - b, He = e.axis === "x" ? Ve : Oe, _e = e.axis === "x" ? Oe : Ve, Ne = He / Math.max(1, ne), St = _e / Math.max(1, me), vt = Math.hypot(Ne, St);
      let ct = 0, Ct = 0;
      if (vt > 1e-4) {
        const Et = Math.tanh(vt / 14);
        ct = ne * Et * (Ne / vt), Ct = me * Et * (St / vt);
      }
      e.axis === "x" ? (h.value = Math.round(ct * 100) / 100, v.value = Math.round(Ct * 100) / 100) : (h.value = Math.round(Ct * 100) / 100, v.value = Math.round(ct * 100) / 100);
    }
    const C = H(X + We / 2, ee), z = C ? C.index : null;
    t.value !== z && (t.value = z, (le = e.onHoverChange) == null || le.call(e, z)), l.value = w(X, We, ee);
  }
  function G() {
    $ !== null && (clearTimeout($), $ = null);
  }
  function Y(O) {
    m !== null && (a.value || i.value && d === "touch") && O.cancelable && O.preventDefault();
  }
  function B() {
    typeof window > "u" || (window.removeEventListener("pointermove", j), window.removeEventListener("pointerup", ve), window.removeEventListener("pointercancel", de), window.removeEventListener("touchmove", Y));
  }
  function N() {
    var O;
    G(), B(), m = null, D = null, i.value = !1, a.value = !1, W = !1, t.value = null, l.value = null, o.value = null, n.value = null, r.value = null, c.value = null, h.value = 0, v.value = 0, (O = e.onHoverChange) == null || O.call(e, null);
  }
  function R(O, q) {
    var ae, $e;
    if (typeof window > "u" || O.pointerType === "mouse" && O.button !== 0) return;
    const ee = O.target;
    if (ee != null && ee.closest("[data-no-scrub]") || (I = Z(), !I.length)) return;
    m = O.pointerId, d = O.pointerType || "mouse", p = O.clientX, b = O.clientY, W = !1, i.value = !0, a.value = !1, h.value = 0, v.value = 0;
    const pe = (e.axis === "x" ? O.clientX : O.clientY) - A, Pe = I.filter((Ce) => !Ce.disabled), ye = typeof q == "number" ? I.find((Ce) => Ce.index === q) : H(pe, Pe);
    if (!ye || ye.disabled) {
      N();
      return;
    }
    if (e.getGroupIndices) {
      const Ce = e.getGroupIndices(ye.index);
      D = Ce && Ce.length ? new Set(Ce) : null;
    } else
      D = null;
    const Me = (ae = e.getActiveIndex) == null ? void 0 : ae.call(e), te = typeof Me == "number" ? I.find((Ce) => Ce.index === Me) : void 0;
    if (!!(te && (!D || D.has(te.index))) && te && te.index === ye.index ? (V = Math.max(4, Math.min(te.size - 4, pe - te.start)), r.value = null, c.value = null, l.value = te.index) : (V = ye.size / 2, r.value = ye.start, c.value = ye.size, l.value = ye.index), t.value = ye.index, ($e = e.onHoverChange) == null || $e.call(e, ye.index), T = !0, e.scrollSafeTouch && d === "touch") {
      const Ce = e.getContainer(), Ye = Ce == null ? void 0 : Ce.closest(".vl-scroll-viewport"), Ze = Ye ? Ye.scrollHeight > Ye.clientHeight + 4 : !1, We = !!(te && te.index === ye.index);
      Ze && !We && (T = !1, G(), $ = setTimeout(() => {
        T = !0, i.value && !a.value && (a.value = !0, F(p, b));
      }, 150));
    }
    window.addEventListener("pointermove", j, { passive: !1 }), window.addEventListener("pointerup", ve), window.addEventListener("pointercancel", de), d === "touch" && window.addEventListener("touchmove", Y, { passive: !1 });
  }
  function j(O) {
    var ye, Me;
    if (m === null || O.pointerId !== m) return;
    const q = O.clientX - p, ee = O.clientY - b, pe = e.axis === "x" ? q : ee, Pe = e.axis === "x" ? ee : q;
    if (!a.value) {
      if (!T) {
        Math.hypot(q, ee) > 8 && N();
        return;
      }
      if (Math.abs(Pe) > Math.abs(pe) * 1.4 && Math.abs(Pe) > 9) {
        N();
        return;
      }
      if (Math.abs(pe) < 6) return;
      G(), a.value = !0, W = !0, (Me = (ye = window.getSelection) == null ? void 0 : ye.call(window)) == null || Me.removeAllRanges();
    }
    O.cancelable && O.preventDefault(), F(O.clientX, O.clientY);
  }
  function ve(O) {
    if (m === null || O.pointerId !== m) return;
    const q = a.value && W, ee = t.value, pe = e.getContainer();
    let Pe = !1;
    if (!q && ee !== null && pe) {
      const ye = pe.getBoundingClientRect(), Me = 20;
      Pe = O.clientX >= ye.left - Me && O.clientX <= ye.right + Me && O.clientY >= ye.top - Me && O.clientY <= ye.bottom + Me;
    }
    (q || Pe) && ee !== null && (S = !0, y !== null && clearTimeout(y), y = setTimeout(() => {
      S = !1, y = null;
    }, 320), e.onCommit(ee, O)), N();
  }
  function de(O) {
    m === null || O.pointerId !== m || N();
  }
  function U() {
    return S ? (S = !1, y !== null && (clearTimeout(y), y = null), !0) : !1;
  }
  return Ae(() => {
    N(), y !== null && clearTimeout(y);
  }), {
    pressed: i,
    dragging: a,
    hoverIndex: t,
    coveredIndex: l,
    dragStartPos: o,
    dragSize: n,
    pressTargetPos: r,
    pressTargetSize: c,
    followX: h,
    followY: v,
    onPointerDown: R,
    consumeSuppressedClick: U
  };
}
const Fi = ["aria-label"], Wi = ["title", "aria-label", "aria-pressed", "onPointerdown", "onClick"], Oi = ["aria-label"], Ni = ["title", "aria-label", "aria-pressed", "onClick"], Yi = /* @__PURE__ */ fe({
  __name: "VlSegmentedControl",
  props: {
    modelValue: {},
    options: {},
    size: { default: "md" },
    surface: { default: "activity" },
    fullWidth: { type: Boolean, default: !1 },
    variant: { default: "sliding" },
    columns: {},
    ariaLabel: {}
  },
  emits: ["update:modelValue", "select"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(null), n = M([]), r = M(0), c = M(0), h = M(!1), v = M(!1);
    let m = null;
    const {
      pressed: d,
      dragging: p,
      coveredIndex: b,
      dragStartPos: V,
      dragSize: I,
      pressTargetPos: D,
      pressTargetSize: A,
      onPointerDown: S,
      consumeSuppressedClick: y
    } = qt({
      axis: "x",
      getContainer: () => o.value,
      getItems: () => n.value,
      getActiveIndex: () => t.options.findIndex((H) => H.value === t.modelValue),
      maxOvershoot: 6,
      onCommit: (H, w) => {
        const P = t.options[H];
        if (!P) return;
        const F = n.value[H] ?? null;
        F && (r.value = F.offsetLeft, c.value = F.offsetWidth), v.value = !0, l("select", P.value, w), P.value !== t.modelValue && l("update:modelValue", P.value);
      }
    }), $ = E(() => {
      var H;
      return p.value || d.value && D.value !== null ? b.value !== null ? ((H = t.options[b.value]) == null ? void 0 : H.value) ?? null : null : t.modelValue;
    }), T = E(() => {
      const H = p.value && V.value !== null ? V.value : d.value && D.value !== null ? D.value : r.value;
      return {
        width: `${p.value && I.value !== null ? I.value : d.value && A.value !== null ? A.value : c.value}px`,
        transform: `translate3d(${H}px, 0, 0)`
      };
    });
    function W(H) {
      if (t.variant !== "sliding") return;
      const w = t.options.findIndex((F) => F.value === t.modelValue), P = n.value[w] ?? null;
      if (!P) {
        c.value = 0;
        return;
      }
      H && h.value && (v.value = !0), r.value = P.offsetLeft, c.value = P.offsetWidth, h.value || (h.value = !0);
    }
    function Z(H, w) {
      n.value[w] = H;
    }
    function J(H, w) {
      y() || (l("select", H, w), H !== t.modelValue && (v.value = !0, l("update:modelValue", H)));
    }
    return Be(
      () => t.modelValue,
      async () => {
        await Ue(), W(!0);
      }
    ), Be(
      () => [t.options, t.fullWidth, t.variant],
      async () => {
        await Ue(), W(!1);
      }
    ), Ie(() => {
      Ue(() => {
        W(!1), typeof requestAnimationFrame < "u" ? requestAnimationFrame(() => {
          W(!1), h.value && (v.value = !0);
        }) : h.value && (v.value = !0);
      }), typeof ResizeObserver < "u" && o.value && (m = new ResizeObserver(() => W(!1)), m.observe(o.value));
    }), Ae(() => {
      m == null || m.disconnect();
    }), (H, w) => e.variant === "sliding" ? (s(), u("div", {
      key: 0,
      ref_key: "trackRef",
      ref: o,
      class: L(["vl-seg-track", [`size-${e.size}`, `surf-${e.surface}`, { "full-width": e.fullWidth, pressed: g(d), dragging: g(p) }]]),
      role: "group",
      "aria-label": e.ariaLabel ?? g(a).segmentedControl.ariaLabel
    }, [
      tt(f("span", {
        class: L(["vl-seg-indicator", {
          animated: (v.value || g(d) && g(D) !== null) && !g(p),
          pressed: g(d),
          dragging: g(p)
        }]),
        style: se(T.value),
        "aria-hidden": "true"
      }, null, 6), [
        [gt, h.value && c.value > 0 || g(d) && g(A) !== null || g(p) && g(I) !== null]
      ]),
      (s(!0), u(ce, null, ke(e.options, (P, F) => (s(), u("button", {
        key: P.value,
        ref_for: !0,
        ref: (G) => Z(G, F),
        type: "button",
        class: L(["vl-seg-item", { active: P.value === $.value }]),
        title: P.title ?? P.label,
        "aria-label": P.ariaLabel ?? P.label,
        "aria-pressed": P.value === e.modelValue,
        onPointerdown: (G) => g(S)(G, F),
        onClick: (G) => J(P.value, G)
      }, [
        P.icon ? (s(), be(re, {
          key: 0,
          name: P.icon,
          size: e.size === "sm" ? 11 : 12
        }, null, 8, ["name", "size"])) : x("", !0),
        f("span", null, k(P.label), 1)
      ], 42, Wi))), 128))
    ], 10, Fi)) : (s(), u("div", {
      key: 1,
      class: "vl-morph-grid",
      style: se({ gridTemplateColumns: `repeat(${e.columns ?? Math.max(1, e.options.length)}, 1fr)` }),
      role: "group",
      "aria-label": e.ariaLabel ?? g(a).segmentedControl.ariaLabel
    }, [
      (s(!0), u(ce, null, ke(e.options, (P) => (s(), u("button", {
        key: P.value,
        type: "button",
        class: L(["vl-morph-option", [`size-${e.size}`, { active: P.value === e.modelValue }]]),
        title: P.title ?? P.label,
        "aria-label": P.ariaLabel ?? P.label,
        "aria-pressed": P.value === e.modelValue,
        onClick: (F) => J(P.value, F)
      }, [
        P.icon ? (s(), be(re, {
          key: 0,
          name: P.icon,
          size: e.size === "sm" ? 12 : 13
        }, null, 8, ["name", "size"])) : x("", !0),
        f("span", null, k(P.label), 1)
      ], 10, Ni))), 128))
    ], 12, Oi));
  }
}), Xi = /* @__PURE__ */ he(Yi, [["__scopeId", "data-v-567066e7"]]), ja = [
  { id: "counterpoint", label: "冷暖矿石", hint: "以沉稳矿石冷暖副色衬托主色，彻底避开红绿/紫绿俗艳撞色" },
  { id: "botanical", label: "茶木柔搭", hint: "温润低饱和陶杏、雾蓝、鼠尾草搭配，耐看舒缓" },
  { id: "prism", label: "晴空邻阶", hint: "同一清澄象限的阶梯邻色对位，多曲线图表高度协调" }
], ba = "#F9841A";
function Le(e, i, a) {
  return Math.min(a, Math.max(i, e));
}
function nt(e) {
  return (e % 360 + 360) % 360;
}
function Jt(e) {
  const i = e.trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{3}$/.test(i) ? `#${i[0]}${i[0]}${i[1]}${i[1]}${i[2]}${i[2]}`.toUpperCase() : /^[0-9a-fA-F]{6}$/.test(i) ? `#${i.toUpperCase()}` : ba;
}
function qa(e) {
  const i = Jt(e).slice(1);
  return {
    r: parseInt(i.slice(0, 2), 16),
    g: parseInt(i.slice(2, 4), 16),
    b: parseInt(i.slice(4, 6), 16)
  };
}
function Pa({ r: e, g: i, b: a }) {
  const t = (l) => Le(Math.round(l), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${t(e)}${t(i)}${t(a)}`;
}
function $t(e) {
  const { r: i, g: a, b: t } = qa(e), l = i / 255, o = a / 255, n = t / 255, r = Math.max(l, o, n), c = Math.min(l, o, n), h = (r + c) / 2;
  let v = 0, m = 0;
  if (r !== c) {
    const d = r - c;
    switch (m = h > 0.5 ? d / (2 - r - c) : d / (r + c), r) {
      case l:
        v = (o - n) / d + (o < n ? 6 : 0);
        break;
      case o:
        v = (n - l) / d + 2;
        break;
      default:
        v = (l - o) / d + 4;
        break;
    }
    v *= 60;
  }
  return { h: nt(v), s: m * 100, l: h * 100 };
}
function we(e, i, a) {
  const t = nt(e) / 360, l = Le(i, 0, 100) / 100, o = Le(a, 0, 100) / 100;
  if (l === 0) {
    const h = Math.round(o * 255);
    return Pa({ r: h, g: h, b: h });
  }
  const n = (h, v, m) => {
    let d = m;
    return d < 0 && (d += 1), d > 1 && (d -= 1), d < 1 / 6 ? h + (v - h) * 6 * d : d < 1 / 2 ? v : d < 2 / 3 ? h + (v - h) * (2 / 3 - d) * 6 : h;
  }, r = o < 0.5 ? o * (1 + l) : o + l - o * l, c = 2 * o - r;
  return Pa({
    r: n(c, r, t + 1 / 3) * 255,
    g: n(c, r, t) * 255,
    b: n(c, r, t - 1 / 3) * 255
  });
}
function Va(e) {
  const { r: i, g: a, b: t } = qa(e), l = (o) => {
    const n = o / 255;
    return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * l(i) + 0.7152 * l(a) + 0.0722 * l(t);
}
function va(e, i) {
  const a = Va(e), t = Va(i), l = Math.max(a, t), o = Math.min(a, t);
  return (l + 0.05) / (o + 0.05);
}
function Ja(e, i = "#171C1E", a = "#FFFFFF") {
  const t = va(a, e);
  return t >= 2.65 ? a : va(i, e) >= t ? i : a;
}
function Qa(e, i, a, t, l, o = 4.6) {
  let n = a;
  for (let r = 0; r < 24; r++) {
    const c = we(e, i, n);
    if (va(c, t) >= o) return c;
    n += l === "darker" ? -2.6 : 2.6, n = Le(n, 12, 92);
  }
  return we(e, i, n);
}
function Ki(e, i = 20) {
  const a = nt(e), t = Le(i, 10, 30), l = (o) => o === "#FFFFFF" ? "#FDFCF9" : o;
  return {
    elevated: l(we(a, Le(t * 0.85, 10, 28), 99.1)),
    base: l(we(a, Le(t, 14, 32), 98.2)),
    editor: l(we(a, Le(t, 14, 32), 98.2)),
    surface: we(a, Le(t * 0.75, 10, 26), 96),
    titlebar: we(a, Le(t * 0.78, 10, 26), 96.4),
    sidebar: we(a, Le(t * 0.75, 10, 26), 96),
    activity: we(a, Le(t * 0.7, 9, 22), 93.8),
    chip: we(a, Le(t * 0.68, 8, 22), 92.8),
    hover: we(a, Le(t * 0.68, 8, 22), 89.8),
    dividerHairline: we(a, Le(t * 0.54, 7, 18), 89.5),
    dividerStrong: we(a, Le(t * 0.56, 7, 20), 82.8),
    statusbar: we(a, Le(t * 0.65, 8, 20), 93.8),
    textStatusbar: we(a, 16, 28),
    textPrimary: we(a, 14, 13.5),
    textSecondary: we(a, 12, 34),
    textMuted: we(a, 10, 51),
    textProse: we(a, 13, 17)
  };
}
function Gi(e, i = 15) {
  const a = nt(e), t = Le(i, 7, 20);
  return {
    base: we(a, t, 17.5),
    editor: we(a, t, 17.5),
    surface: we(a, t, 14.8),
    activity: we(a, t, 12.2),
    titlebar: we(a, t, 13.5),
    elevated: we(a, t, 21.5),
    chip: we(a, t, 22.8),
    hover: we(a, t, 26.2),
    dividerHairline: we(a, t * 0.9, 23.2),
    dividerStrong: we(a, t * 0.9, 32.5),
    statusbar: we(a, t, 12.2),
    textStatusbar: we(a, 14, 77),
    textPrimary: we(a, 14, 94),
    textSecondary: we(a, 14, 76),
    textMuted: we(a, 11, 59),
    textProse: we(a, 14, 91)
  };
}
function fa(e, i) {
  const a = nt(e), t = a >= 132 && a <= 198 ? 42 : a >= 200 && a <= 268 ? 53 : 52, l = a >= 132 && a <= 198 ? 52 : a >= 200 && a <= 268 ? 63 : 62;
  return Le(Math.max(i, t + 2), t, l);
}
function Ui(e, i) {
  const a = nt(e), t = a >= 210 && a <= 285 ? 64 : 60;
  return Le(Math.max(i + 10, t), t, 74);
}
function Aa(e, i) {
  const { h: a, s: t, l } = $t(e), o = Le(t, 42, 92), n = fa(a, l), r = we(a, o, n), c = we(a, Le(o * 1.03, 42, 94), Le(n - 5, 38, 58)), h = we(a, Le(o * 0.72, 26, 76), 93.4), v = we(a, Le(o * 0.68, 24, 70), 84), m = Qa(a, Le(o * 0.92, 38, 90), Le(n - 12, 23, 44), i, "darker", 4.6), d = Ja(r, "#161B1D", "#FFFFFF");
  return { base: r, hover: c, text: m, soft: h, mid: v, ink: d };
}
function Ba(e, i) {
  const { h: a, s: t, l } = $t(e), o = Le(t, 46, 90), n = Ui(a, l), r = we(a, o, n), c = we(a, Le(o * 1.04, 46, 92), Le(n + 5.5, 64, 80)), h = we(a, Le(o * 0.42, 20, 46), 23.5), v = we(a, Le(o * 0.48, 22, 54), 32.5), m = Qa(a, Le(o * 0.9, 44, 90), Le(n + 9, 60, 79), i, "lighter", 4.6), d = Ja(r, "#12181B", "#FFFFFF");
  return { base: r, hover: c, text: m, soft: h, mid: v, ink: d };
}
function _a(e, i, a, t, l, o = 22, n = 14) {
  const r = Ki(a, o), c = Gi(t, n), h = $t(e).h, v = $t(i).h, m = [
    we(nt(v + 32), 62, 56),
    we(nt(h + 210), 58, 56),
    we(nt(h - 28), 64, 56),
    we(nt(v - 36), 56, 56)
  ], d = Aa(e, r.base), p = Aa(i, r.base), b = Ba(e, c.base), V = Ba(i, c.base), I = [d.base, p.base, ...(l ?? m).slice(0, 4)], D = [
    b.base,
    V.base,
    ...(l ?? m).slice(0, 4).map((A) => {
      const S = $t(A);
      return we(S.h, Le(S.s, 52, 86), Le(S.l + 10, 62, 74));
    })
  ];
  return {
    light: {
      primary: d,
      secondary: p,
      chartPalette: I,
      surfaces: r
    },
    dark: {
      primary: b,
      secondary: V,
      chartPalette: D,
      surfaces: c
    }
  };
}
const Ea = {
  counterpoint: [
    [0, 212],
    [28, 176],
    [52, 222],
    [136, 30],
    [176, 26],
    [216, 32],
    [262, 204],
    [306, 216],
    [340, 248]
  ],
  botanical: [
    [0, 222],
    [28, 180],
    [52, 168],
    [140, 32],
    [178, 30],
    [214, 34],
    [262, 212],
    [328, 250]
  ],
  prism: [
    [0, 206],
    [28, 182],
    [52, 214],
    [140, 198],
    [178, 28],
    [216, 264],
    [262, 206],
    [332, 218]
  ]
};
function Zi(e, i, a) {
  const t = ((i - e) % 360 + 540) % 360 - 180;
  return nt(e + t * a);
}
function ji(e, i = "counterpoint") {
  const a = nt(e), t = Ea[i] ?? Ea.counterpoint;
  let l = t[0][1];
  for (let c = 0; c < t.length; c++) {
    const [h, v] = t[c], m = t[(c + 1) % t.length], d = c === t.length - 1 ? m[0] + 360 : m[0], p = a < t[0][0] ? a + 360 : a;
    if (p >= h && p <= d) {
      const b = Math.max(1, d - h);
      l = Zi(v, m[1], (p - h) / b);
      break;
    }
  }
  return l >= 64 && l <= 90 ? l = 38 : l > 90 && l <= 116 && (l = 174), (a <= 22 || a >= 242) && l >= 110 && l <= 172 && (l = 212), a >= 100 && a <= 168 && (l <= 16 || l >= 265) && (l = 30), Math.abs(((l - a) % 360 + 540) % 360 - 180) < 42 && (l = a >= 190 && a <= 280 ? 32 : 212), Math.round(l);
}
function qi(e) {
  if (e === "counterpoint" || e === "botanical" || e === "prism")
    return e;
  if (typeof e == "number" && Number.isFinite(e)) {
    if (e <= 135) return "botanical";
    if (e >= 155) return "prism";
  }
  return "counterpoint";
}
function el(e, i = "counterpoint") {
  var V;
  const a = Jt(e), t = qi(i), l = $t(a), o = l.s < 16 ? 76 : Le(l.s, 58, 90), n = fa(l.h, l.l), r = we(l.h, o, n), c = ji(l.h, t), h = Le(o * 0.72, 46, 72), v = fa(c, Ji(c)), m = we(c, h, v), d = Math.round(((c - l.h) % 360 + 360) % 360), p = _a(r, m, l.h, c, void 0, 24, 14), b = ((V = ja.find((I) => I.id === t)) == null ? void 0 : V.label) ?? "冷暖矿石";
  return {
    id: "monet",
    name: "莫奈动态取色",
    subtitle: `${a} · ${b}（辅色 ${m}）`,
    group: "monet",
    primaryHex: r,
    secondaryHex: m,
    swatches: [r, m, p.light.surfaces.base, p.dark.surfaces.base],
    hueShift: d,
    harmonyMode: t,
    ...p
  };
}
function Ji(e) {
  const i = nt(e);
  return i >= 134 && i <= 198 ? 45 : i >= 200 && i <= 270 ? 58 : 56;
}
function et(e, i, a, t, l, o, n) {
  const r = $t(l).h, c = $t(o).h, h = _a(
    l,
    o,
    (n == null ? void 0 : n.surfaceHue) ?? r,
    c,
    n == null ? void 0 : n.chartExtras,
    (n == null ? void 0 : n.lightSat) ?? 20,
    14
  );
  if (n?.lightBase) {
    h.light.surfaces.base = n.lightBase;
    h.light.surfaces.editor = n.lightBase;
    h.light.primary.base = n.lightPrimaryBase ?? l;
    h.light.secondary.base = o;
    h.light.primary.hover = n.lightPrimaryHover ?? h.light.primary.hover;
    h.light.primary.ink = va(h.light.primary.base, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#161B1D";
    h.light.secondary.ink = va(o, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#161B1D";
    h.light.chartPalette.splice(0, 2, h.light.primary.base, o);
  }
  return {
    id: e,
    name: i,
    subtitle: a,
    group: t,
    primaryHex: n?.lightPrimaryBase ?? l,
    secondaryHex: o,
    swatches: (n == null ? void 0 : n.flagColors) ?? [n?.lightPrimaryBase ?? l, o],
    hueShift: (n == null ? void 0 : n.hueShift) ?? Math.round(((c - r) % 360 + 360) % 360),
    ...h
  };
}
const ya = [
  et("valance", "暖橙青碧", "晴橙 #F9841A × 矿青 #1FA8A0", "standard", "#F9841A", "#1FA8A0", {
    surfaceHue: 34,
    lightSat: 24
  }),
  et("crimson", "绯樱靛蓝", "朱樱 #E35B69 × 晴靛 #3F7FC2", "standard", "#E35B69", "#3F7FC2", {
    surfaceHue: 18,
    lightSat: 16
  }),
  et("cobalt", "轨道蓝（默认）", "轨道蓝 #3674D5 × 暖金 #CE9950", "standard", "#4282E8", "#CE9950", {
    surfaceHue: 212,
    lightSat: 20,
    lightBase: "#F9FAFC",
    lightPrimaryBase: "#3674D5",
    lightPrimaryHover: "#2E6DCB"
  }),
  et("forest", "松林暖杏", "雪松 #2F9C76 × 陶杏 #CF8B53", "standard", "#2F9C76", "#CF8B53", {
    surfaceHue: 152,
    lightSat: 18
  }),
  et("violet", "鸢尾海蓝", "鸢尾 #826AE8 × 云蓝 #3B9AD9", "standard", "#826AE8", "#3B9AD9", {
    surfaceHue: 256,
    lightSat: 18
  }),
  et("rose", "山茶丁香", "山茶 #E06388 × 雾紫 #7B72CF", "standard", "#E06388", "#7B72CF", {
    surfaceHue: 340,
    lightSat: 18
  })
], ha = [
  et("pride-rainbow", "Rainbow 彩虹", "亮虹炽橙 × 晴空海蓝", "pride", "#F05044", "#3B82F6", {
    flagColors: ["#FF453A", "#FF9F0A", "#FFD60A", "#30D158", "#3B82F6", "#9B5DE5"],
    surfaceHue: 36,
    lightSat: 18,
    chartExtras: ["#F5A623", "#30B87B", "#9B5DE5", "#FF8533"]
  }),
  et("pride-trans", "Transgender 跨性别", "透亮晴蓝 × 柔润樱粉 × 极轻纸白", "pride", "#46B3EB", "#F27C99", {
    flagColors: ["#5BCEFA", "#F5A9B8", "#FDFCF9", "#F5A9B8", "#5BCEFA"],
    surfaceHue: 202,
    lightSat: 26,
    chartExtras: ["#68BFF0", "#F491AA", "#5A9BE0", "#D97290"]
  }),
  et("pride-lesbian", "Lesbian 日落", "暖阳杏橘 × 晚霞玫紫", "pride", "#F06A3E", "#C45396", {
    flagColors: ["#E5461E", "#F78442", "#FFA86A", "#FDFCF9", "#DC74B2", "#C45396", "#A8266E"],
    surfaceHue: 20,
    lightSat: 20,
    chartExtras: ["#F78442", "#DC74B2", "#FFA86A", "#B53D80"]
  }),
  et("pride-bi", "Bisexual 双性恋", "洋红霓粉 × 星蓝靛青", "pride", "#E8428E", "#4B74E6", {
    flagColors: ["#E8308C", "#E8308C", "#A663CC", "#2F5FE0", "#2F5FE0"],
    surfaceHue: 315,
    lightSat: 18,
    chartExtras: ["#A663CC", "#5E85EB", "#C954A6", "#3CA2D8"]
  }),
  et("pride-pan", "Pansexual 泛性恋", "洋红桃粉 × 晴空湖蓝", "pride", "#F04694", "#24A8EB", {
    flagColors: ["#FF3D9A", "#FFD83B", "#2EC4FF"],
    surfaceHue: 206,
    lightSat: 20,
    chartExtras: ["#F2B81C", "#6A7BF0", "#2BBF8D", "#F26B44"]
  }),
  et("pride-nonbinary", "Non-Binary 非二元", "紫罗兰光 × 向日琥珀", "pride", "#9B5DE5", "#E8A81E", {
    flagColors: ["#FCEB46", "#FDFCF9", "#A864EB", "#34363D"],
    surfaceHue: 274,
    lightSat: 18,
    chartExtras: ["#7682A6", "#46B37C", "#CC68A6", "#697BF0"]
  }),
  et("pride-ace", "Asexual 无性恋", "暮兰紫晶 × 青石岩蓝", "pride", "#9A52B8", "#527999", {
    flagColors: ["#2C2F36", "#A8AEB8", "#FDFCF9", "#9A52B8"],
    surfaceHue: 280,
    lightSat: 14,
    chartExtras: ["#A668C2", "#6C8FA8", "#C46894", "#4EA19C"]
  }),
  et("pride-aro", "Aromantic 无浪漫", "春叶新绿 × 温润海青", "pride", "#38B258", "#2C8BA2", {
    flagColors: ["#44B84D", "#AEE079", "#FDFCF9", "#B3B8BD", "#2C2F36"],
    surfaceHue: 136,
    lightSat: 18,
    chartExtras: ["#7EC452", "#3CA6C4", "#7C8C88", "#D9A634"]
  }),
  et("pride-gay", "MLM 海洋青蓝", "海盐青碧 × 琉璃靛蓝", "pride", "#1EB89A", "#5D66E6", {
    flagColors: ["#16A888", "#38D6B4", "#A2F0CE", "#FDFCF9", "#84B8EA", "#6368E8", "#5034A6"],
    surfaceHue: 174,
    lightSat: 22,
    chartExtras: ["#38D6B4", "#69A0EB", "#8064DC", "#3296D4"]
  })
], tl = [...ya, ...ha];
function la(e, i = ba, a = "counterpoint") {
  return e === "monet" ? el(i, a) : tl.find((t) => t.id === e) ?? ya[0];
}
const Qi = [
  "--bg-base",
  "--bg-editor",
  "--bg-surface",
  "--bg-activity",
  "--bg-titlebar",
  "--bg-sidebar",
  "--bg-elevated",
  "--bg-chip",
  "--bg-hover",
  "--bg-statusbar",
  "--divider-hairline",
  "--divider-strong",
  "--text-primary",
  "--text-secondary",
  "--text-muted",
  "--text-prose",
  "--text-statusbar",
  "--accent-primary",
  "--accent-primary-hover",
  "--accent-primary-text",
  "--accent-primary-soft",
  "--accent-primary-mid",
  "--accent-primary-ink",
  "--accent-secondary",
  "--accent-secondary-hover",
  "--accent-secondary-text",
  "--accent-secondary-soft",
  "--accent-secondary-mid",
  "--accent-secondary-ink",
  "--chart-series-1",
  "--chart-series-2",
  "--chart-series-3",
  "--chart-series-4",
  "--chart-series-5",
  "--chart-series-6"
];
function _i(e, i, a, t = ba, l = "counterpoint") {
  if (e === "valance")
    return null;
  const o = la(e, t, l), n = i === "dark" ? o.dark : o.light, r = a === "swapped" ? n.secondary : n.primary, c = a === "swapped" ? n.primary : n.secondary;
  return {
    "--bg-base": n.surfaces.base,
    "--bg-editor": n.surfaces.editor,
    "--bg-surface": n.surfaces.surface,
    "--bg-activity": n.surfaces.activity,
    "--bg-titlebar": n.surfaces.titlebar,
    "--bg-sidebar": n.surfaces.surface,
    "--bg-elevated": n.surfaces.elevated,
    "--bg-chip": n.surfaces.chip,
    "--bg-hover": n.surfaces.hover,
    "--bg-statusbar": n.surfaces.statusbar,
    "--divider-hairline": n.surfaces.dividerHairline,
    "--divider-strong": n.surfaces.dividerStrong,
    "--text-primary": n.surfaces.textPrimary,
    "--text-secondary": n.surfaces.textSecondary,
    "--text-muted": n.surfaces.textMuted,
    "--text-prose": n.surfaces.textProse,
    "--text-statusbar": n.surfaces.textStatusbar,
    "--accent-primary": r.base,
    "--accent-primary-hover": r.hover,
    "--accent-primary-text": r.text,
    "--accent-primary-soft": r.soft,
    "--accent-primary-mid": r.mid,
    "--accent-primary-ink": r.ink,
    "--accent-secondary": c.base,
    "--accent-secondary-hover": c.hover,
    "--accent-secondary-text": c.text,
    "--accent-secondary-soft": c.soft,
    "--accent-secondary-mid": c.mid,
    "--accent-secondary-ink": c.ink,
    "--chart-series-1": r.base,
    "--chart-series-2": c.base,
    "--chart-series-3": n.chartPalette[2] ?? r.hover,
    "--chart-series-4": n.chartPalette[3] ?? c.hover,
    "--chart-series-5": n.chartPalette[4] ?? r.text,
    "--chart-series-6": n.chartPalette[5] ?? c.text
  };
}
const je = {
  themeStorageKey: "valance-theme-preference",
  accentStorageKey: "valance-accent-scheme",
  paletteStorageKey: "valance-palette-id",
  monetSeedStorageKey: "valance-monet-seed",
  monetHarmonyStorageKey: "valance-monet-harmony",
  monetHueShiftStorageKey: "valance-monet-hue-shift",
  defaultTheme: "system",
  defaultAccent: "default",
  defaultPalette: "valance",
  defaultMonetHarmony: "counterpoint",
  syncMetaThemeColor: !0
}, na = M("system"), Vt = M("light"), zt = M("default"), rt = M("valance"), pt = M("#FA871E"), xt = M("counterpoint"), ma = M(148);
let za = !1, Wt = null;
function eo(e) {
  Object.assign(je, e);
}
function al(e) {
  return e === "light" || e === "dark" ? e : typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function Da(e, i) {
  if (!je.syncMetaThemeColor || typeof document > "u") return;
  const a = document.querySelector('meta[name="theme-color"]');
  a && a.setAttribute("content", i ?? (e === "dark" ? "#1D2427" : "#F5F4EF"));
}
function It(e, i) {
  if (typeof localStorage < "u" && typeof (localStorage == null ? void 0 : localStorage.setItem) == "function")
    try {
      localStorage.setItem(e, i);
    } catch {
    }
}
function oa() {
  if (typeof document > "u") return;
  const e = document.documentElement;
  e.dataset.palette = rt.value;
  const i = _i(
    rt.value,
    Vt.value,
    zt.value,
    pt.value,
    xt.value
  );
  if (!i) {
    for (const a of Qi)
      e.style.removeProperty(a);
    Da(Vt.value);
    return;
  }
  for (const [a, t] of Object.entries(i))
    e.style.setProperty(a, t);
  Da(Vt.value, i["--bg-titlebar"]);
}
function Xt(e, i = !0) {
  na.value = e;
  const a = al(e);
  Vt.value = a, typeof document < "u" && (document.documentElement.dataset.theme = a, oa()), i && It(je.themeStorageKey, e);
}
function sa(e, i = !0) {
  zt.value = e, typeof document < "u" && (document.documentElement.dataset.accent = e, oa()), i && It(je.accentStorageKey, e);
}
function Ia(e, i = !0) {
  rt.value = e, oa(), i && It(je.paletteStorageKey, e);
}
function Ha(e, i, a = !0) {
  pt.value = Jt(e), (i === "counterpoint" || i === "botanical" || i === "prism") && (xt.value = i), rt.value = "monet";
  const t = la("monet", pt.value, xt.value);
  typeof t.hueShift == "number" && (ma.value = t.hueShift), a && It(je.paletteStorageKey, "monet"), oa(), a && (It(je.monetSeedStorageKey, pt.value), It(je.monetHarmonyStorageKey, xt.value));
}
function Ot(e, i) {
  if (typeof document > "u" || typeof window > "u") {
    e();
    return;
  }
  const a = document, t = typeof a.startViewTransition == "function", l = typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!t || !i || l) {
    e();
    return;
  }
  const o = window.innerWidth || document.documentElement.clientWidth || 1, n = window.innerHeight || document.documentElement.clientHeight || 1, r = i.clientX > 0 || i.clientY > 0, c = r ? i.clientX : o / 2, h = r ? i.clientY : n / 2, v = `${(c / o * 100).toFixed(4)}%`, m = `${(h / n * 100).toFixed(4)}%`, d = `${Math.ceil(Math.hypot(Math.max(c, o - c), Math.max(h, n - h))) + 24}px`, p = document.documentElement;
  p.style.setProperty("--ripple-x", v), p.style.setProperty("--ripple-y", m), p.style.setProperty("--ripple-radius", d), p.dataset.vtKind = "ripple", a.startViewTransition(() => {
    e();
  }).finished.finally(() => {
    p.dataset.vtKind === "ripple" && delete p.dataset.vtKind;
  });
}
function Ra() {
  na.value === "system" && Xt("system", !1);
}
function ll(e) {
  if (e && eo(e), !za && typeof window < "u") {
    za = !0;
    let d = je.defaultTheme, p = je.defaultAccent, b = je.defaultPalette, V = pt.value, I = je.defaultMonetHarmony;
    if (typeof localStorage < "u" && typeof (localStorage == null ? void 0 : localStorage.getItem) == "function")
      try {
        const A = localStorage.getItem(je.themeStorageKey);
        (A === "system" || A === "light" || A === "dark") && (d = A);
        const S = localStorage.getItem(je.accentStorageKey);
        (S === "default" || S === "swapped") && (p = S);
        const y = localStorage.getItem(je.paletteStorageKey);
        y && (y === "monet" || tl.some((W) => W.id === y)) && (b = y);
        const $ = localStorage.getItem(je.monetSeedStorageKey);
        $ && /^#?[0-9a-fA-F]{3,6}$/.test($.trim()) && (V = Jt($));
        const T = localStorage.getItem(je.monetHarmonyStorageKey);
        (T === "counterpoint" || T === "botanical" || T === "prism") && (I = T);
      } catch {
      }
    rt.value = b, pt.value = V, xt.value = I;
    const D = la("monet", V, I);
    ma.value = D.hueShift ?? 148, sa(p, !1), Xt(d, !1), typeof window.matchMedia == "function" && (Wt = window.matchMedia("(prefers-color-scheme: dark)"), typeof Wt.addEventListener == "function" ? Wt.addEventListener("change", Ra) : typeof Wt.addListener == "function" && Wt.addListener(Ra));
  } else
    (e == null ? void 0 : e.defaultTheme) !== void 0 && na.value !== e.defaultTheme && Xt(e.defaultTheme, !1), (e == null ? void 0 : e.defaultAccent) !== void 0 && zt.value !== e.defaultAccent && sa(e.defaultAccent, !1), (e == null ? void 0 : e.defaultPalette) !== void 0 && rt.value !== e.defaultPalette && Ia(e.defaultPalette, !1);
  function i(d, p) {
    const b = Vt.value, V = al(d);
    if (b === V) {
      Xt(d, !0);
      return;
    }
    Ot(() => {
      Xt(d, !0);
    }, p);
  }
  function a(d, p) {
    d !== zt.value && Ot(() => {
      sa(d, !0);
    }, p);
  }
  function t(d, p) {
    d !== rt.value && Ot(() => {
      Ia(d, !0);
    }, p);
  }
  function l(d, p, b) {
    const V = p === "counterpoint" || p === "botanical" || p === "prism" ? p : xt.value;
    Ot(() => {
      Ha(d, V, !0);
    }, b);
  }
  function o(d, p) {
    Ot(() => {
      Ha(pt.value, d, !0);
    }, p);
  }
  function n(d, p) {
    const b = d <= 135 ? "botanical" : d >= 155 ? "prism" : "counterpoint";
    o(b, p);
  }
  function r(d) {
    const p = Vt.value === "dark" ? "light" : "dark";
    i(p, d);
  }
  function c(d) {
    const p = zt.value === "default" ? "swapped" : "default";
    a(p, d);
  }
  const h = E(
    () => la(rt.value, pt.value, xt.value)
  ), v = E(
    () => rt.value === "valance" ? "#FDFCF9" : h.value.light.surfaces.base
  ), m = E(
    () => rt.value === "valance" ? "#273033" : h.value.dark.surfaces.base
  );
  return {
    themePreference: na,
    resolvedTheme: Vt,
    accentScheme: zt,
    paletteId: rt,
    monetSeed: pt,
    monetHarmony: xt,
    monetHueShift: ma,
    activePalette: h,
    activeLightBgHex: v,
    activeDarkBgHex: m,
    setThemePreference: i,
    setAccentScheme: a,
    setPalette: t,
    setMonetSeed: l,
    setMonetHarmony: o,
    setMonetHueShift: n,
    toggleTheme: r,
    toggleAccent: c
  };
}
function Yh(e) {
  const i = (e == null ? void 0 : e.themeStorageKey) ?? "valance-theme-preference", a = (e == null ? void 0 : e.accentStorageKey) ?? "valance-accent-scheme", t = (e == null ? void 0 : e.paletteStorageKey) ?? "valance-palette-id", l = (e == null ? void 0 : e.defaultTheme) ?? "system", o = (e == null ? void 0 : e.defaultAccent) ?? "default", n = (e == null ? void 0 : e.defaultPalette) ?? "valance";
  return `(function () {
  try {
    var pref = localStorage.getItem(${JSON.stringify(i)}) || ${JSON.stringify(l)};
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var resolved = pref === 'dark' || pref === 'light' ? pref : (prefersDark ? 'dark' : 'light');
    document.documentElement.dataset.theme = resolved;
    var accent = localStorage.getItem(${JSON.stringify(a)}) || ${JSON.stringify(o)};
    document.documentElement.dataset.accent = accent === 'swapped' ? 'swapped' : 'default';
    var pal = localStorage.getItem(${JSON.stringify(t)}) || ${JSON.stringify(n)};
    document.documentElement.dataset.palette = pal;
  } catch (e) {}
})();`;
}
const to = { class: "vl-pp-sec" }, ao = { class: "vl-pp-head" }, lo = { class: "vl-pp-title" }, no = { class: "vl-pp-meta" }, io = ["onClick"], oo = { class: "vl-pal-dots" }, so = ["title"], ro = { class: "vl-pal-info" }, co = { class: "vl-pal-name" }, uo = {
  key: 0,
  class: "vl-pal-sub"
}, vo = {
  key: 0,
  class: "vl-pp-sec"
}, fo = { class: "vl-pp-head" }, ho = { class: "vl-pp-title" }, mo = { class: "vl-monet-row" }, po = ["title"], go = ["value", "aria-label"], bo = { class: "vl-seed-label" }, yo = {
  class: "flat-input-box",
  style: { flex: "1", "min-width": "0" }
}, wo = ["aria-label", "onKeydown"], ko = { class: "vl-monet-quick" }, xo = ["title", "onClick"], $o = { class: "vl-harmony-row" }, Mo = { class: "vl-harmony-label" }, So = { class: "vl-harmony-tabs" }, Co = ["title", "onClick"], Lo = { class: "vl-monet-preview" }, To = { class: "vl-pv-chip shape-pill" }, Po = { class: "vl-pv-chip shape-pill" }, Vo = { class: "vl-pv-chip shape-pill" }, Ao = {
  key: 1,
  class: "vl-pp-sec"
}, Bo = { class: "vl-pp-head" }, Eo = { class: "vl-pp-title" }, zo = { class: "vl-pp-meta" }, Do = ["onClick"], Io = {
  class: "vl-flag-strip shape-rect",
  "aria-hidden": "true"
}, Ho = { class: "vl-pal-info" }, Ro = { class: "vl-pal-name" }, Fo = {
  key: 0,
  class: "vl-pal-sub"
}, Wo = /* @__PURE__ */ fe({
  __name: "VlPalettePicker",
  props: {
    compact: { type: Boolean, default: !1 },
    showMonet: { type: Boolean, default: !0 },
    showPride: { type: Boolean, default: !0 }
  },
  setup(e) {
    const {
      paletteId: i,
      monetSeed: a,
      monetHarmony: t,
      setPalette: l,
      setMonetSeed: o,
      setMonetHarmony: n
    } = ll(), { messages: r } = Te();
    function c(A, S) {
      var y;
      return ((y = r.value.palettePicker.palettes[A]) == null ? void 0 : y.name) ?? S;
    }
    function h(A, S) {
      var y;
      return ((y = r.value.palettePicker.palettes[A]) == null ? void 0 : y.subtitle) ?? S;
    }
    function v(A, S) {
      var y;
      return ((y = r.value.palettePicker.harmonies[A]) == null ? void 0 : y.label) ?? S;
    }
    function m(A, S) {
      var y;
      return ((y = r.value.palettePicker.harmonies[A]) == null ? void 0 : y.hint) ?? S;
    }
    const d = M(a.value);
    Be(a, (A) => {
      d.value = A;
    });
    const p = E(
      () => el(a.value, t.value)
    ), b = ["#F9841A", "#4282E8", "#E35B69", "#2F9C76", "#826AE8", "#E06388"];
    function V() {
      const A = d.value.trim();
      if (/^#?[0-9a-fA-F]{3,6}$/.test(A)) {
        const S = Jt(A);
        d.value = S, o(S, t.value);
      } else
        d.value = a.value;
    }
    function I(A) {
      const S = A.target.value;
      o(S, t.value);
    }
    function D(A, S) {
      n(A, S);
    }
    return (A, S) => (s(), u("div", {
      class: L(["vl-palette-picker", { compact: e.compact }])
    }, [
      f("section", to, [
        f("div", ao, [
          f("span", lo, k(g(r).palettePicker.standardTitle), 1),
          f("span", no, k(g(r).palettePicker.standardMeta), 1)
        ]),
        f("div", {
          class: L(["vl-pp-grid", { "cols-2": e.compact, "cols-3": !e.compact }])
        }, [
          (s(!0), u(ce, null, ke(g(ya), (y) => (s(), u("button", {
            key: y.id,
            type: "button",
            class: L(["vl-pal-card shape-rect", { active: g(i) === y.id }]),
            style: se({ "--pal-p": y.primaryHex, "--pal-s": y.secondaryHex }),
            onClick: ($) => g(l)(y.id, $)
          }, [
            S[2] || (S[2] = f("span", { class: "vl-pal-bar shape-rect" }, null, -1)),
            f("span", oo, [
              f("span", {
                class: "vl-pal-dot shape-circle",
                style: se({ backgroundColor: y.primaryHex })
              }, null, 4),
              f("span", {
                class: "vl-pal-dot shape-circle",
                style: se({ backgroundColor: y.secondaryHex })
              }, null, 4),
              f("span", {
                class: "vl-pal-dot shape-circle",
                style: se({
                  backgroundColor: y.light.surfaces.base,
                  border: "1px solid var(--divider-strong)"
                }),
                title: g(r).palettePicker.lightPaperBgTitle
              }, null, 12, so)
            ]),
            f("span", ro, [
              f("strong", co, k(c(y.id, y.name)), 1),
              e.compact ? x("", !0) : (s(), u("small", uo, k(h(y.id, y.subtitle)), 1))
            ]),
            g(i) === y.id ? (s(), be(re, {
              key: 0,
              name: "check",
              size: 12,
              class: "vl-pal-check"
            })) : x("", !0)
          ], 14, io))), 128))
        ], 2)
      ]),
      e.showMonet ? (s(), u("section", vo, [
        f("div", fo, [
          f("span", ho, k(g(r).palettePicker.monetTitle), 1),
          f("button", {
            type: "button",
            class: L(["vl-pp-chip shape-pill", { active: g(i) === "monet" }]),
            onClick: S[0] || (S[0] = (y) => g(l)("monet", y))
          }, k(g(i) === "monet" ? g(r).palettePicker.monetActive : g(r).palettePicker.enableMonet), 3)
        ]),
        f("div", {
          class: L(["vl-monet-box shape-rect", { active: g(i) === "monet" }])
        }, [
          f("div", mo, [
            f("label", {
              class: "vl-seed-picker shape-rect",
              title: g(r).palettePicker.pickSeedTitle
            }, [
              f("input", {
                type: "color",
                class: "vl-color-native",
                value: g(a),
                "aria-label": g(r).palettePicker.pickSeedAria,
                onInput: I
              }, null, 40, go),
              f("span", {
                class: "vl-seed-swatch shape-circle",
                style: se({ backgroundColor: g(a) })
              }, null, 4),
              f("span", bo, k(g(r).palettePicker.seedLabel), 1)
            ], 8, po),
            f("div", yo, [
              tt(f("input", {
                "onUpdate:modelValue": S[1] || (S[1] = (y) => d.value = y),
                type: "text",
                class: "flat-input",
                "aria-label": g(r).palettePicker.seedHexAria,
                placeholder: "#FA871E",
                onChange: V,
                onKeydown: pa(Fe(V, ["prevent"]), ["enter"])
              }, null, 40, wo), [
                [Ht, d.value]
              ])
            ]),
            f("div", ko, [
              (s(), u(ce, null, ke(b, (y) => f("button", {
                key: y,
                type: "button",
                class: L(["vl-mini-swatch shape-circle", { active: g(a) === y && g(i) === "monet" }]),
                style: se({ backgroundColor: y }),
                title: g(r).palettePicker.useSeedTitle(y),
                onClick: ($) => g(o)(y, g(t), $)
              }, null, 14, xo)), 64))
            ])
          ]),
          f("div", $o, [
            f("span", Mo, k(g(r).palettePicker.harmonyLabel), 1),
            f("div", So, [
              (s(!0), u(ce, null, ke(g(ja), (y) => (s(), u("button", {
                key: y.id,
                type: "button",
                class: L(["vl-harmony-btn shape-rect", { active: g(t) === y.id }]),
                title: m(y.id, y.hint),
                onClick: ($) => D(y.id, $)
              }, k(v(y.id, y.label)), 11, Co))), 128))
            ])
          ]),
          f("div", Lo, [
            f("span", To, [
              f("span", {
                class: "vl-pv-dot shape-circle",
                style: se({ backgroundColor: p.value.light.primary.base })
              }, null, 4),
              f("span", null, k(g(r).palettePicker.primaryChip(p.value.light.primary.base)), 1)
            ]),
            f("span", Po, [
              f("span", {
                class: "vl-pv-dot shape-circle",
                style: se({ backgroundColor: p.value.light.secondary.base })
              }, null, 4),
              f("span", null, k(g(r).palettePicker.secondaryChip(p.value.light.secondary.base)), 1)
            ]),
            f("span", Vo, [
              f("span", {
                class: "vl-pv-dot shape-circle",
                style: se({
                  backgroundColor: p.value.light.surfaces.base,
                  border: "1px solid var(--divider-strong)"
                })
              }, null, 4),
              f("span", null, k(g(r).palettePicker.surfaceChip(p.value.light.surfaces.base)), 1)
            ])
          ])
        ], 2)
      ])) : x("", !0),
      e.showPride ? (s(), u("section", Ao, [
        f("div", Bo, [
          f("span", Eo, k(g(r).palettePicker.prideTitle), 1),
          f("span", zo, k(g(r).palettePicker.prideMeta(g(ha).length)), 1)
        ]),
        f("div", {
          class: L(["vl-pp-grid", { "cols-2": e.compact, "cols-3": !e.compact }])
        }, [
          (s(!0), u(ce, null, ke(g(ha), (y) => (s(), u("button", {
            key: y.id,
            type: "button",
            class: L(["vl-pal-card vl-pride-card shape-rect", { active: g(i) === y.id }]),
            style: se({ "--pal-p": y.primaryHex, "--pal-s": y.secondaryHex }),
            onClick: ($) => g(l)(y.id, $)
          }, [
            f("span", Io, [
              (s(!0), u(ce, null, ke(y.swatches ?? [], ($, T) => (s(), u("span", {
                key: T,
                class: "vl-flag-band",
                style: se({ backgroundColor: $ })
              }, null, 4))), 128))
            ]),
            f("span", Ho, [
              f("strong", Ro, k(c(y.id, y.name)), 1),
              e.compact ? x("", !0) : (s(), u("small", Fo, k(h(y.id, y.subtitle)), 1))
            ]),
            g(i) === y.id ? (s(), be(re, {
              key: 0,
              name: "check",
              size: 12,
              class: "vl-pal-check"
            })) : x("", !0)
          ], 14, Do))), 128))
        ], 2)
      ])) : x("", !0)
    ], 2));
  }
}), Oo = /* @__PURE__ */ he(Wo, [["__scopeId", "data-v-581a40e9"]]), No = ["aria-label"], Yo = { class: "vl-cal-head" }, Xo = ["aria-label", "title"], Ko = ["aria-label", "title"], Go = ["aria-label", "title"], Uo = ["aria-label", "title"], Zo = {
  key: "cal-months",
  class: "vl-cal-months"
}, jo = ["onClick"], qo = {
  key: "cal-days",
  class: "vl-cal-days-stage"
}, Jo = { class: "vl-cal-weekdays" }, Qo = { class: "vl-cal-grid" }, _o = ["disabled", "aria-label", "aria-pressed", "onClick"], es = {
  key: 0,
  class: "vl-cal-foot"
}, ts = { class: "vl-cal-sel-readout" }, as = /* @__PURE__ */ fe({
  __name: "VlCalendar",
  props: {
    modelValue: { default: "" },
    min: {},
    max: {},
    firstDayOfWeek: { default: 1 },
    tone: { default: "primary" },
    showToday: { type: Boolean, default: !0 },
    embedded: { type: Boolean, default: !1 }
  },
  emits: ["update:modelValue", "select"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i;
    function o($) {
      if (!$ || !/^\d{4}-\d{2}-\d{2}$/.test($)) return null;
      const [T, W, Z] = $.split("-"), J = Number(T), H = Number(W), w = Number(Z);
      return !J || H < 1 || H > 12 || w < 1 || w > 31 ? null : { y: J, m: H, d: w };
    }
    function n($, T, W) {
      return `${String($).padStart(4, "0")}-${String(T).padStart(2, "0")}-${String(W).padStart(2, "0")}`;
    }
    const r = /* @__PURE__ */ new Date(), c = n(r.getFullYear(), r.getMonth() + 1, r.getDate()), h = o(t.modelValue), v = M((h == null ? void 0 : h.y) ?? r.getFullYear()), m = M((h == null ? void 0 : h.m) ?? r.getMonth() + 1), d = M("days");
    Be(
      () => t.modelValue,
      ($) => {
        const T = o($);
        T && (v.value = T.y, m.value = T.m);
      }
    );
    const p = E(
      () => t.firstDayOfWeek === 0 ? a.value.calendar.weekdaysSun : a.value.calendar.weekdaysMon
    ), b = E(() => a.value.calendar.months);
    function V($) {
      return !!(t.min && $ < t.min || t.max && $ > t.max);
    }
    const I = E(() => {
      const $ = v.value, T = m.value, Z = new Date($, T - 1, 1).getDay(), J = t.firstDayOfWeek === 1 ? Z === 0 ? 6 : Z - 1 : Z, H = new Date($, T, 0).getDate(), w = new Date($, T - 1, 0).getDate(), P = T === 1 ? $ - 1 : $, F = T === 1 ? 12 : T - 1, G = T === 12 ? $ + 1 : $, Y = T === 12 ? 1 : T + 1, B = [];
      for (let R = J - 1; R >= 0; R--) {
        const j = w - R, ve = n(P, F, j);
        B.push({
          iso: ve,
          day: j,
          inMonth: !1,
          isToday: ve === c,
          isSelected: ve === t.modelValue,
          disabled: V(ve)
        });
      }
      for (let R = 1; R <= H; R++) {
        const j = n($, T, R);
        B.push({
          iso: j,
          day: R,
          inMonth: !0,
          isToday: j === c,
          isSelected: j === t.modelValue,
          disabled: V(j)
        });
      }
      let N = 1;
      for (; B.length < 42; ) {
        const R = n(G, Y, N);
        B.push({
          iso: R,
          day: N,
          inMonth: !1,
          isToday: R === c,
          isSelected: R === t.modelValue,
          disabled: V(R)
        }), N++;
      }
      return B;
    });
    function D($) {
      let T = v.value, W = m.value + $;
      W < 1 ? (W = 12, T--) : W > 12 && (W = 1, T++), v.value = T, m.value = W;
    }
    function A($) {
      if (!$.disabled) {
        if (!$.inMonth) {
          const T = o($.iso);
          T && (v.value = T.y, m.value = T.m);
        }
        l("update:modelValue", $.iso), l("select", $.iso);
      }
    }
    function S($) {
      m.value = $, d.value = "days";
    }
    function y() {
      v.value = r.getFullYear(), m.value = r.getMonth() + 1, d.value = "days", V(c) || (l("update:modelValue", c), l("select", c));
    }
    return ($, T) => (s(), u("div", {
      class: L(["vl-calendar shape-rect", [`t-${e.tone}`, { "is-embedded": e.embedded }]]),
      role: "group",
      "aria-label": g(a).calendar.ariaLabel
    }, [
      f("div", Yo, [
        f("button", {
          type: "button",
          class: "vl-cal-nav shape-circle",
          "aria-label": g(a).calendar.prevYear,
          title: g(a).calendar.prevYear,
          onClick: T[0] || (T[0] = (W) => v.value--)
        }, [
          Q(re, {
            name: "chevron-left",
            size: 12
          })
        ], 8, Xo),
        d.value === "days" ? (s(), u("button", {
          key: 0,
          type: "button",
          class: "vl-cal-nav shape-circle",
          "aria-label": g(a).calendar.prevMonth,
          title: g(a).calendar.prevMonth,
          onClick: T[1] || (T[1] = (W) => D(-1))
        }, [
          Q(re, {
            name: "arrow-left",
            size: 11
          })
        ], 8, Ko)) : x("", !0),
        f("button", {
          type: "button",
          class: "vl-cal-title shape-pill",
          onClick: T[2] || (T[2] = (W) => d.value = d.value === "days" ? "months" : "days")
        }, [
          f("span", null, k(g(a).calendar.formatYearMonth(v.value, m.value)), 1),
          Q(re, {
            name: "chevron-down",
            size: 11
          })
        ]),
        d.value === "days" ? (s(), u("button", {
          key: 1,
          type: "button",
          class: "vl-cal-nav shape-circle",
          "aria-label": g(a).calendar.nextMonth,
          title: g(a).calendar.nextMonth,
          onClick: T[3] || (T[3] = (W) => D(1))
        }, [
          Q(re, {
            name: "arrow-right",
            size: 11
          })
        ], 8, Go)) : x("", !0),
        f("button", {
          type: "button",
          class: "vl-cal-nav shape-circle",
          "aria-label": g(a).calendar.nextYear,
          title: g(a).calendar.nextYear,
          onClick: T[4] || (T[4] = (W) => v.value++)
        }, [
          Q(re, {
            name: "chevron-right",
            size: 12
          })
        ], 8, Uo)
      ]),
      Q(Je, {
        name: "panel-fade",
        mode: "out-in"
      }, {
        default: xe(() => [
          d.value === "months" ? (s(), u("div", Zo, [
            (s(!0), u(ce, null, ke(b.value, (W, Z) => (s(), u("button", {
              key: W,
              type: "button",
              class: L(["vl-cal-month-btn shape-pill", { active: Z + 1 === m.value }]),
              onClick: (J) => S(Z + 1)
            }, k(W), 11, jo))), 128))
          ])) : (s(), u("div", qo, [
            f("div", Jo, [
              (s(!0), u(ce, null, ke(p.value, (W) => (s(), u("span", {
                key: W,
                class: "vl-cal-wd"
              }, k(W), 1))), 128))
            ]),
            f("div", Qo, [
              (s(!0), u(ce, null, ke(I.value, (W) => (s(), u("button", {
                key: W.iso,
                type: "button",
                class: L(["vl-cal-cell", [
                  W.isSelected ? "shape-circle is-selected" : W.isToday ? "shape-circle is-today" : "shape-rect",
                  { "is-muted": !W.inMonth, "is-disabled": W.disabled }
                ]]),
                disabled: W.disabled,
                "aria-label": W.iso,
                "aria-pressed": W.isSelected,
                onClick: (Z) => A(W)
              }, k(W.day), 11, _o))), 128))
            ])
          ]))
        ]),
        _: 1
      }),
      e.showToday ? (s(), u("div", es, [
        f("span", ts, k(e.modelValue || g(a).calendar.unselected), 1),
        Q(yt, {
          size: "xs",
          variant: "secondary",
          shape: "morph",
          class: "vl-cal-today-btn",
          onClick: y
        }, {
          default: xe(() => [
            lt(k(g(a).common.today), 1)
          ]),
          _: 1
        })
      ])) : x("", !0)
    ], 10, No));
  }
}), wa = /* @__PURE__ */ he(as, [["__scopeId", "data-v-caf388bc"]]);
function ls(e, i = 640, a = 1080) {
  return e <= i ? "phone" : e <= a ? "dual" : "desktop";
}
function ka(e = {}) {
  const i = e.phoneMaxWidth ?? 640, a = e.dualMaxWidth ?? 1080, t = e.fallbackWidth ?? 1280, l = M(t), o = E(
    () => ls(l.value, i, a)
  ), n = E(() => o.value === "phone"), r = n, c = E(() => o.value === "dual"), h = E(() => o.value === "desktop");
  function v() {
    typeof window < "u" && (l.value = window.innerWidth);
  }
  return Ie(() => {
    v(), window.addEventListener("resize", v, { passive: !0 });
  }), Ae(() => {
    typeof window < "u" && window.removeEventListener("resize", v);
  }), {
    viewportWidth: l,
    tier: o,
    isPhone: n,
    isMobile: r,
    isDual: c,
    isDesktop: h,
    sync: v
  };
}
const qe = [];
let ns = 1, is = 1, Fa = !1, bt = !1, jt = !1, Ut = null;
function xa() {
  Ut !== null && typeof window < "u" && (window.clearTimeout(Ut), Ut = null);
}
function nl() {
  qe.sort((e, i) => i.priority !== e.priority ? i.priority - e.priority : i.order - e.order);
}
function il() {
  if (!(typeof window > "u" || typeof window.history > "u") && (xa(), !(bt || qe.length === 0)))
    try {
      window.history.pushState({ ...window.history.state ?? {}, __vlBackSentinel: !0 }, ""), bt = !0;
    } catch {
    }
}
function os() {
  typeof window > "u" || typeof window.history > "u" || !bt || qe.length > 0 || (xa(), Ut = window.setTimeout(() => {
    var e;
    if (Ut = null, !(!bt || qe.length > 0) && (bt = !1, (e = window.history.state) != null && e.__vlBackSentinel))
      try {
        jt = !0, window.history.back();
      } catch {
        jt = !1;
      }
  }, 0));
}
function Qt() {
  if (qe.length === 0) return !1;
  nl();
  for (let e = 0; e < qe.length; e++) {
    const i = qe[e];
    if (!i) continue;
    if (i.handler() !== !1)
      return !0;
  }
  return !1;
}
function ss() {
  if (jt) {
    jt = !1;
    return;
  }
  if (qe.length === 0) {
    bt = !1;
    return;
  }
  Qt() ? (bt = !1, qe.length > 0 && il()) : bt = !1;
}
function rs(e) {
  e.button === 3 && qe.length !== 0 && (e.preventDefault(), e.stopPropagation(), Qt());
}
function cs(e) {
  e.button === 3 && (e.preventDefault(), e.stopPropagation());
}
function us(e) {
  !(e.key === "BrowserBack" || e.altKey && e.key === "ArrowLeft") || qe.length === 0 || (e.preventDefault(), e.stopPropagation(), Qt());
}
function ds(e) {
  Qt() && e.cancelable && e.preventDefault();
}
function ol() {
  Fa || typeof window > "u" || (Fa = !0, window.addEventListener("popstate", ss), window.addEventListener("mouseup", rs, !0), window.addEventListener("auxclick", cs, !0), window.addEventListener("keydown", us, !0), window.addEventListener("valance:back", ds));
}
function Xh() {
  xa(), qe.length = 0, bt = !1, jt = !1;
}
function sl(e, i = 100) {
  ol();
  const a = ns++;
  return qe.push({ id: a, priority: i, order: is++, handler: e }), nl(), il(), () => {
    const t = qe.findIndex((l) => l.id === a);
    t !== -1 && qe.splice(t, 1), qe.length === 0 && os();
  };
}
function wt(e, i, a = 100) {
  let t = null;
  Be(e, (o) => {
    o && !t ? t = sl(i, a) : !o && t && (t(), t = null);
  }, { immediate: !0 }), Ae(() => {
    t == null || t(), t = null;
  });
}
function Kh() {
  return ol(), {
    registerBackHandler: sl,
    useBackHandler: wt,
    dispatchBack: Qt,
    getStackSize: () => qe.length
  };
}
const vs = {
  key: 0,
  class: "vl-field-label"
}, fs = ["disabled", "aria-expanded"], hs = { class: "vl-date-val" }, ms = ["aria-label"], ps = ["role", "aria-modal", "aria-label"], gs = { class: "vl-date-dialog-head" }, bs = { class: "vl-date-dialog-title" }, ys = {
  key: 1,
  class: "vl-field-hint"
}, ws = /* @__PURE__ */ fe({
  __name: "VlDatePicker",
  props: {
    modelValue: { default: "" },
    label: {},
    hint: {},
    placeholder: {},
    min: {},
    max: {},
    tone: { default: "primary" },
    disabled: { type: Boolean, default: !1 },
    clearable: { type: Boolean, default: !1 },
    teleport: { type: Boolean, default: !0 },
    mobileMode: { default: "dialog" }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, { isPhone: o } = ka({ phoneMaxWidth: 640 }), n = E(() => t.mobileMode === "dialog" && o.value), r = M(null), c = M(null), h = M(null), v = M(!1);
    wt(
      v,
      () => (v.value = !1, !0),
      280
    );
    const m = M({}), d = typeof window < "u";
    function p() {
      if (!d || !c.value || !t.teleport || n.value) return;
      const A = c.value.getBoundingClientRect(), S = window.innerWidth || 1024, y = window.innerHeight || 768, $ = y - A.bottom - 10, T = $ < 340 && A.top > $, W = Math.max(8, Math.min(A.left, S - 320));
      m.value = T ? { position: "fixed", left: `${W}px`, bottom: `${y - A.top + 4}px`, zIndex: "260" } : { position: "fixed", left: `${W}px`, top: `${A.bottom + 4}px`, zIndex: "260" };
    }
    function b() {
      t.disabled || (v.value = !v.value, v.value && p());
    }
    function V(A) {
      l("update:modelValue", A), v.value = !1;
    }
    function I(A) {
      var y, $;
      if (!v.value || n.value) return;
      const S = A.target;
      (y = r.value) != null && y.contains(S) || ($ = h.value) != null && $.contains(S) || (v.value = !1);
    }
    function D(A) {
      A.key === "Escape" && v.value && (v.value = !1);
    }
    return Ie(() => {
      typeof document < "u" && document.addEventListener("mousedown", I), typeof window < "u" && (window.addEventListener("resize", p, { passive: !0 }), window.addEventListener("keydown", D));
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("mousedown", I), typeof window < "u" && (window.removeEventListener("resize", p), window.removeEventListener("keydown", D));
    }), (A, S) => (s(), u("div", {
      ref_key: "hostRef",
      ref: r,
      class: "vl-date-field"
    }, [
      e.label ? (s(), u("label", vs, k(e.label), 1)) : x("", !0),
      f("button", {
        ref_key: "triggerRef",
        ref: c,
        type: "button",
        class: L(["vl-date-trigger shape-rect", { "is-open": v.value, "is-disabled": e.disabled, "is-placeholder": !e.modelValue }]),
        disabled: e.disabled,
        "aria-expanded": v.value,
        onClick: b
      }, [
        Q(re, {
          name: "calendar",
          size: 14,
          class: "vl-date-icon"
        }),
        f("span", hs, k(e.modelValue || e.placeholder || g(a).datePicker.placeholder), 1),
        e.clearable && e.modelValue && !e.disabled ? (s(), u("button", {
          key: 0,
          type: "button",
          class: "vl-date-clear shape-circle",
          "aria-label": g(a).datePicker.clearLabel,
          onClick: S[0] || (S[0] = Fe((y) => l("update:modelValue", ""), ["stop"]))
        }, [
          Q(re, {
            name: "close",
            size: 10
          })
        ], 8, ms)) : x("", !0),
        Q(re, {
          name: "chevron-down",
          size: 12,
          class: "vl-date-caret"
        })
      ], 10, fs),
      (s(), be(Mt, {
        to: "body",
        disabled: !e.teleport || !d
      }, [
        Q(Je, {
          name: n.value ? "sheet-backdrop" : "panel-fade"
        }, {
          default: xe(() => [
            v.value ? (s(), u("div", {
              key: 0,
              class: L(n.value ? "vl-picker-dialog-overlay shape-rect" : "vl-date-pop-host"),
              role: n.value ? "dialog" : void 0,
              "aria-modal": n.value ? "true" : void 0,
              "aria-label": n.value ? e.label || g(a).datePicker.selectDate : void 0,
              onClick: S[2] || (S[2] = Fe((y) => n.value && (v.value = !1), ["self"]))
            }, [
              f("div", {
                ref_key: "popoverRef",
                ref: h,
                class: L(["vl-date-pop shape-rect", { "is-inline": !e.teleport && !n.value, "is-dialog": n.value }]),
                style: se(e.teleport && !n.value ? m.value : void 0)
              }, [
                n.value ? (s(), u(ce, { key: 0 }, [
                  f("div", {
                    class: L(["vl-date-dialog-bar shape-rect", `t-${e.tone}`])
                  }, null, 2),
                  f("div", gs, [
                    f("span", bs, k(e.label || g(a).datePicker.selectDate), 1),
                    Q(At, {
                      icon: "close",
                      size: "sm",
                      "morph-on-hover": "",
                      title: g(a).common.close,
                      "aria-label": g(a).common.close,
                      class: "vl-date-dialog-close",
                      onClick: S[1] || (S[1] = (y) => v.value = !1)
                    }, null, 8, ["title", "aria-label"])
                  ])
                ], 64)) : x("", !0),
                Q(wa, {
                  "model-value": e.modelValue,
                  min: e.min,
                  max: e.max,
                  tone: e.tone,
                  embedded: n.value,
                  onSelect: V
                }, null, 8, ["model-value", "min", "max", "tone", "embedded"])
              ], 6)
            ], 10, ps)) : x("", !0)
          ]),
          _: 1
        }, 8, ["name"])
      ], 8, ["disabled"])),
      e.hint ? (s(), u("div", ys, k(e.hint), 1)) : x("", !0)
    ], 512));
  }
}), ks = /* @__PURE__ */ he(ws, [["__scopeId", "data-v-e133410d"]]), xs = {
  key: 0,
  class: "vl-field-label"
}, $s = ["disabled", "aria-expanded"], Ms = { class: "vl-time-val" }, Ss = ["role", "aria-modal", "aria-label"], Cs = { class: "vl-picker-dialog-head" }, Ls = { class: "vl-picker-dialog-title" }, Ts = { class: "vl-time-header" }, Ps = { class: "vl-time-digits" }, Vs = ["aria-label"], As = ["aria-label"], Bs = {
  key: 0,
  class: "vl-ampm-pill shape-pill"
}, Es = {
  key: 1,
  class: "vl-24h-badge shape-pill"
}, zs = {
  key: "mode-dial",
  class: "vl-clock-stage"
}, Ds = ["aria-label", "aria-valuenow"], Is = ["y2"], Hs = ["cy"], Rs = ["cy"], Fs = {
  key: "ticks-hour",
  class: "vl-ticks-fade"
}, Ws = ["x", "y"], Os = {
  key: "ticks-minute",
  class: "vl-ticks-fade"
}, Ns = ["x", "y"], Ys = {
  key: "mode-input",
  class: "vl-manual-stage"
}, Xs = { class: "vl-manual-pair" }, Ks = { class: "vl-manual-col" }, Gs = { class: "vl-manual-lbl" }, Us = { class: "vl-manual-col" }, Zs = { class: "vl-manual-lbl" }, js = { class: "vl-time-footer" }, qs = { class: "vl-time-actions" }, Js = {
  key: 2,
  class: "vl-field-hint"
}, De = 110, mt = 84, Nt = 54, Qs = /* @__PURE__ */ fe({
  __name: "VlTimePicker",
  props: {
    modelValue: { default: "09:30" },
    label: {},
    hint: {},
    placeholder: {},
    format: { default: "24h" },
    tone: { default: "primary" },
    inline: { type: Boolean, default: !1 },
    embedded: { type: Boolean, default: !1 },
    disabled: { type: Boolean, default: !1 },
    teleport: { type: Boolean, default: !0 },
    mobileMode: { default: "dialog" }
  },
  emits: ["update:modelValue", "confirm"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, { isPhone: l } = ka({ phoneMaxWidth: 640 }), o = E(() => !t.inline && t.mobileMode === "dialog" && l.value), n = i;
    function r(te) {
      if (!te || !/^\d{1,2}:\d{2}$/.test(te.trim())) return { h: 9, m: 30 };
      const [K, ae] = te.trim().split(":"), $e = Math.max(0, Math.min(23, Number(K) || 0)), Ce = Math.max(0, Math.min(59, Number(ae) || 0));
      return { h: $e, m: Ce };
    }
    const c = (te) => String(te).padStart(2, "0"), h = M(null), v = M(null), m = M(null), d = M(null), p = M(!1);
    wt(
      E(() => !t.inline && p.value),
      () => (p.value = !1, !0),
      280
    );
    const b = M("hour"), V = M("dial"), I = M(!1), D = M({}), A = typeof window < "u", S = r(t.modelValue), y = M(S.h), $ = M(S.m), T = M(c(S.h)), W = M(c(S.m));
    Be(
      () => t.modelValue,
      (te) => {
        const K = r(te);
        y.value = K.h, $.value = K.m, T.value = c(K.h), W.value = c(K.m);
      }
    );
    const Z = E(() => `${c(y.value)}:${c($.value)}`), J = E(() => {
      if (!t.modelValue && !t.inline) return "";
      if (t.format === "12h") {
        const te = y.value % 12 || 12, K = y.value >= 12 ? "PM" : "AM";
        return `${c(te)}:${c($.value)} ${K}`;
      }
      return Z.value;
    }), H = E(() => t.format === "12h" ? c(y.value % 12 || 12) : c(y.value)), w = E(() => y.value >= 12), P = E(() => {
      const te = [];
      if (t.format === "12h") {
        for (let K = 1; K <= 12; K++) {
          const ae = (K * 30 - 90) * Math.PI / 180;
          te.push({
            value: K % 12,
            label: String(K),
            x: De + Math.cos(ae) * mt,
            y: De + Math.sin(ae) * mt
          });
        }
        return te;
      }
      for (let K = 1; K <= 12; K++) {
        const ae = (K * 30 - 90) * Math.PI / 180;
        te.push({
          value: K === 12 ? 12 : K,
          label: String(K),
          x: De + Math.cos(ae) * mt,
          y: De + Math.sin(ae) * mt,
          inner: !1
        });
      }
      for (let K = 1; K <= 12; K++) {
        const ae = K === 12 ? 0 : K + 12, $e = (K * 30 - 90) * Math.PI / 180;
        te.push({
          value: ae,
          label: ae === 0 ? "00" : String(ae),
          x: De + Math.cos($e) * Nt,
          y: De + Math.sin($e) * Nt,
          inner: !0
        });
      }
      return te;
    }), F = E(() => {
      const te = [];
      for (let K = 0; K < 12; K++) {
        const ae = K * 5, $e = (ae * 6 - 90) * Math.PI / 180;
        te.push({
          value: ae,
          label: c(ae),
          x: De + Math.cos($e) * mt,
          y: De + Math.sin($e) * mt
        });
      }
      return te;
    }), G = E(() => b.value === "hour" ? y.value % 12 * 30 : $.value * 6), Y = M(G.value);
    Be(G, (te) => {
      const K = Y.value, ae = (K % 360 + 360) % 360;
      let $e = ((te - ae) % 360 + 360) % 360;
      $e > 180 && ($e -= 360), Y.value = K + $e;
    });
    const B = E(() => {
      if (b.value === "minute" || t.format === "12h") return mt;
      const te = y.value;
      return te === 0 || te >= 13 ? Nt : mt;
    }), N = E(() => ({
      transform: `rotate(${Y.value}deg)`,
      transformOrigin: `${De}px ${De}px`,
      transition: I.value ? "none" : "transform 0.22s var(--ease-decel)"
    }));
    function R(te = !1) {
      const K = `${c(y.value)}:${c($.value)}`;
      T.value = c(y.value), W.value = c($.value), n("update:modelValue", K), te && n("confirm", K);
    }
    function j(te) {
      const K = d.value;
      if (!K) return;
      const ae = K.getBoundingClientRect(), $e = 220 / Math.max(1, ae.width), Ce = 220 / Math.max(1, ae.height), Ye = (te.clientX - ae.left) * $e - De, Ze = (te.clientY - ae.top) * Ce - De;
      let We = Math.atan2(Ze, Ye) * 180 / Math.PI + 90;
      if (We < 0 && (We += 360), b.value === "hour") {
        const Ge = Math.round(We / 30) % 12;
        if (t.format === "12h") {
          const X = Ge === 0 ? 0 : Ge;
          y.value = w.value ? X === 0 ? 12 : X + 12 : X;
        } else
          Math.hypot(Ye, Ze) < (Nt + mt) / 2 ? y.value = Ge === 0 ? 0 : Ge + 12 : y.value = Ge === 0 ? 12 : Ge;
      } else
        $.value = Math.round(We / 6) % 60;
      R(!1);
    }
    function ve(te) {
      var K, ae;
      t.disabled || (I.value = !0, (ae = (K = te.currentTarget).setPointerCapture) == null || ae.call(K, te.pointerId), j(te));
    }
    function de(te) {
      I.value && j(te);
    }
    function U() {
      I.value && (I.value = !1, b.value === "hour" && (b.value = "minute"));
    }
    function O(te) {
      te && y.value < 12 ? y.value += 12 : !te && y.value >= 12 && (y.value -= 12), R(!1);
    }
    function q() {
      const te = /* @__PURE__ */ new Date();
      y.value = te.getHours(), $.value = te.getMinutes(), R(!1);
    }
    function ee() {
      const te = Math.max(0, Math.min(23, parseInt(T.value, 10) || 0)), K = Math.max(0, Math.min(59, parseInt(W.value, 10) || 0));
      y.value = te, $.value = K, R(!1);
    }
    function pe() {
      if (!A || !v.value || !t.teleport || o.value) return;
      const te = v.value.getBoundingClientRect(), K = window.innerWidth || 1024, ae = window.innerHeight || 768, $e = 380, Ce = ae - te.bottom - 10, Ye = Ce < $e && te.top > Ce, Ze = Math.min(K - 16, 288), We = Math.max(8, Math.min(te.left, K - Ze - 8));
      D.value = Ye ? { position: "fixed", left: `${We}px`, bottom: `${ae - te.top + 4}px`, width: `${Ze}px`, zIndex: "260" } : { position: "fixed", left: `${We}px`, top: `${te.bottom + 4}px`, width: `${Ze}px`, zIndex: "260" };
    }
    function Pe() {
      t.disabled || (b.value = "hour", p.value = !0, pe());
    }
    function ye(te) {
      var ae, $e;
      if (!p.value || t.inline || o.value) return;
      const K = te.target;
      (ae = h.value) != null && ae.contains(K) || ($e = m.value) != null && $e.contains(K) || (p.value = !1);
    }
    function Me(te) {
      te.key === "Escape" && p.value && !t.inline && (p.value = !1);
    }
    return Ie(() => {
      typeof document < "u" && document.addEventListener("mousedown", ye), typeof window < "u" && (window.addEventListener("resize", pe, { passive: !0 }), window.addEventListener("keydown", Me));
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("mousedown", ye), typeof window < "u" && (window.removeEventListener("resize", pe), window.removeEventListener("keydown", Me));
    }), (te, K) => (s(), u("div", {
      ref_key: "hostRef",
      ref: h,
      class: L(["vl-time-field", [`t-${e.tone}`, { "is-inline": e.inline }]])
    }, [
      e.label && !e.inline ? (s(), u("label", xs, k(e.label), 1)) : x("", !0),
      e.inline ? x("", !0) : (s(), u("button", {
        key: 1,
        ref_key: "triggerRef",
        ref: v,
        type: "button",
        class: L(["vl-time-trigger shape-rect", { "is-open": p.value, "is-disabled": e.disabled }]),
        disabled: e.disabled,
        "aria-expanded": p.value,
        onClick: K[0] || (K[0] = (ae) => p.value ? p.value = !1 : Pe())
      }, [
        Q(re, {
          name: "clock",
          size: 14,
          class: "vl-time-icon"
        }),
        f("span", Ms, k(J.value || e.placeholder || g(a).timePicker.placeholder), 1),
        Q(re, {
          name: "chevron-down",
          size: 12,
          class: "vl-time-caret"
        })
      ], 10, $s)),
      (s(), be(Mt, {
        to: "body",
        disabled: e.inline || !e.teleport || !A
      }, [
        Q(Je, {
          name: o.value ? "sheet-backdrop" : "panel-fade"
        }, {
          default: xe(() => [
            e.inline || p.value ? (s(), u("div", {
              key: 0,
              class: L(o.value ? "vl-picker-dialog-overlay shape-rect" : "vl-picker-pop-host"),
              role: o.value ? "dialog" : void 0,
              "aria-modal": o.value ? "true" : void 0,
              "aria-label": o.value ? e.label || g(a).timePicker.selectTime : void 0,
              onClick: K[10] || (K[10] = Fe((ae) => o.value && (p.value = !1), ["self"]))
            }, [
              f("div", {
                ref_key: "popoverRef",
                ref: m,
                class: L(["vl-time-card shape-rect", [
                  `t-${e.tone}`,
                  {
                    "is-embedded": e.embedded,
                    "is-dialog": o.value,
                    "is-popover": !e.inline && !o.value && e.teleport,
                    "is-floating-inline": !e.inline && !o.value && !e.teleport
                  }
                ]]),
                style: se(!e.inline && !o.value && e.teleport ? D.value : void 0)
              }, [
                o.value ? (s(), u(ce, { key: 0 }, [
                  f("div", {
                    class: L(["vl-picker-dialog-bar shape-rect", `t-${e.tone}`])
                  }, null, 2),
                  f("div", Cs, [
                    f("span", Ls, k(e.label || g(a).timePicker.selectTime), 1),
                    Q(At, {
                      icon: "close",
                      size: "sm",
                      "morph-on-hover": "",
                      title: g(a).common.close,
                      "aria-label": g(a).common.close,
                      class: "vl-picker-dialog-close",
                      onClick: K[1] || (K[1] = (ae) => p.value = !1)
                    }, null, 8, ["title", "aria-label"])
                  ])
                ], 64)) : x("", !0),
                f("div", Ts, [
                  f("div", Ps, [
                    f("button", {
                      type: "button",
                      class: L(["vl-digit-box shape-rect", { active: b.value === "hour" }]),
                      "aria-label": g(a).timePicker.selectHour,
                      onClick: K[2] || (K[2] = (ae) => b.value = "hour")
                    }, k(H.value), 11, Vs),
                    K[11] || (K[11] = f("span", { class: "vl-digit-colon" }, ":", -1)),
                    f("button", {
                      type: "button",
                      class: L(["vl-digit-box shape-rect", { active: b.value === "minute" }]),
                      "aria-label": g(a).timePicker.selectMinute,
                      onClick: K[3] || (K[3] = (ae) => b.value = "minute")
                    }, k(c($.value)), 11, As)
                  ]),
                  e.format === "12h" ? (s(), u("div", Bs, [
                    f("button", {
                      type: "button",
                      class: L(["vl-ampm-btn shape-pill", { active: !w.value }]),
                      onClick: K[4] || (K[4] = (ae) => O(!1))
                    }, " AM ", 2),
                    f("button", {
                      type: "button",
                      class: L(["vl-ampm-btn shape-pill", { active: w.value }]),
                      onClick: K[5] || (K[5] = (ae) => O(!0))
                    }, " PM ", 2)
                  ])) : (s(), u("span", Es, "24H"))
                ]),
                Q(Je, {
                  name: "panel-fade",
                  mode: "out-in"
                }, {
                  default: xe(() => [
                    V.value === "dial" ? (s(), u("div", zs, [
                      (s(), u("svg", {
                        ref_key: "dialRef",
                        ref: d,
                        class: "vl-clock-svg",
                        viewBox: "0 0 220 220",
                        role: "slider",
                        "aria-label": b.value === "hour" ? g(a).timePicker.dialHourAria : g(a).timePicker.dialMinuteAria,
                        "aria-valuenow": b.value === "hour" ? y.value : $.value,
                        onPointerdown: ve,
                        onPointermove: de,
                        onPointerup: U,
                        onPointercancel: U
                      }, [
                        f("circle", {
                          cx: De,
                          cy: De,
                          r: "102",
                          class: "vl-clock-face"
                        }),
                        b.value === "hour" && e.format === "24h" ? (s(), u("circle", {
                          key: 0,
                          cx: De,
                          cy: De,
                          r: Nt,
                          class: "vl-clock-inner-guide"
                        })) : x("", !0),
                        f("g", {
                          class: "vl-clock-hand-group",
                          style: se(N.value)
                        }, [
                          f("line", {
                            x1: De,
                            y1: De,
                            x2: De,
                            y2: De - B.value,
                            class: "vl-clock-hand"
                          }, null, 8, Is),
                          f("circle", {
                            cx: De,
                            cy: De - B.value,
                            r: "16",
                            class: "vl-clock-knob"
                          }, null, 8, Hs),
                          b.value === "minute" && $.value % 5 !== 0 ? (s(), u("circle", {
                            key: 0,
                            cx: De,
                            cy: De - B.value,
                            r: "2.8",
                            class: "vl-clock-knob-dot"
                          }, null, 8, Rs)) : x("", !0)
                        ], 4),
                        f("circle", {
                          cx: De,
                          cy: De,
                          r: "4",
                          class: "vl-clock-pivot"
                        }),
                        b.value === "hour" ? (s(), u("g", Fs, [
                          (s(!0), u(ce, null, ke(P.value, (ae) => (s(), u("g", {
                            key: `${ae.value}-${ae.inner ? "in" : "out"}`
                          }, [
                            f("text", {
                              x: ae.x,
                              y: ae.y + 4,
                              "text-anchor": "middle",
                              class: L(["vl-clock-num", {
                                selected: ae.value === y.value || e.format === "12h" && ae.value === y.value % 12,
                                inner: ae.inner
                              }])
                            }, k(ae.label), 11, Ws)
                          ]))), 128))
                        ])) : (s(), u("g", Os, [
                          (s(!0), u(ce, null, ke(F.value, (ae) => (s(), u("g", {
                            key: ae.value
                          }, [
                            f("text", {
                              x: ae.x,
                              y: ae.y + 4,
                              "text-anchor": "middle",
                              class: L(["vl-clock-num", { selected: ae.value === $.value }])
                            }, k(ae.label), 11, Ns)
                          ]))), 128))
                        ]))
                      ], 40, Ds))
                    ])) : (s(), u("div", Ys, [
                      f("div", Xs, [
                        f("div", Ks, [
                          f("label", Gs, k(g(a).timePicker.hourLabel), 1),
                          tt(f("input", {
                            "onUpdate:modelValue": K[6] || (K[6] = (ae) => T.value = ae),
                            type: "number",
                            min: "0",
                            max: "23",
                            class: "vl-manual-input shape-rect",
                            onChange: ee
                          }, null, 544), [
                            [Ht, T.value]
                          ])
                        ]),
                        K[12] || (K[12] = f("span", { class: "vl-digit-colon" }, ":", -1)),
                        f("div", Us, [
                          f("label", Zs, k(g(a).timePicker.minuteLabel), 1),
                          tt(f("input", {
                            "onUpdate:modelValue": K[7] || (K[7] = (ae) => W.value = ae),
                            type: "number",
                            min: "0",
                            max: "59",
                            class: "vl-manual-input shape-rect",
                            onChange: ee
                          }, null, 544), [
                            [Ht, W.value]
                          ])
                        ])
                      ])
                    ]))
                  ]),
                  _: 1
                }),
                f("div", js, [
                  Q(At, {
                    icon: V.value === "dial" ? "type" : "clock",
                    size: "sm",
                    "morph-on-hover": "",
                    title: V.value === "dial" ? g(a).timePicker.switchToInput : g(a).timePicker.switchToDial,
                    class: "vl-time-mode-btn",
                    onClick: K[8] || (K[8] = (ae) => V.value = V.value === "dial" ? "input" : "dial")
                  }, null, 8, ["icon", "title"]),
                  f("div", qs, [
                    Q(yt, {
                      size: "sm",
                      variant: "neutral",
                      shape: "morph",
                      class: "vl-time-ghost",
                      onClick: q
                    }, {
                      default: xe(() => [
                        lt(k(g(a).common.now), 1)
                      ]),
                      _: 1
                    }),
                    e.inline ? x("", !0) : (s(), be(yt, {
                      key: 0,
                      size: "sm",
                      variant: "primary",
                      shape: "morph",
                      class: "vl-time-confirm",
                      onClick: K[9] || (K[9] = (ae) => {
                        R(!0), p.value = !1;
                      })
                    }, {
                      default: xe(() => [
                        lt(k(g(a).common.ok), 1)
                      ]),
                      _: 1
                    }))
                  ])
                ])
              ], 6)
            ], 10, Ss)) : x("", !0)
          ]),
          _: 1
        }, 8, ["name"])
      ], 8, ["disabled"])),
      e.hint && !e.inline ? (s(), u("div", Js, k(e.hint), 1)) : x("", !0)
    ], 2));
  }
}), rl = /* @__PURE__ */ he(Qs, [["__scopeId", "data-v-fe92db48"]]), _s = {
  key: 0,
  class: "vl-field-label"
}, er = ["disabled", "aria-expanded"], tr = { class: "vl-dt-val" }, ar = ["role", "aria-modal", "aria-label"], lr = { class: "vl-dt-dialog-head" }, nr = { class: "vl-dt-dialog-title" }, ir = { class: "vl-dt-tabs" }, or = { class: "vl-dt-body" }, sr = { class: "vl-dt-foot" }, rr = {
  key: 1,
  class: "vl-field-hint"
}, cr = /* @__PURE__ */ fe({
  __name: "VlDateTimePicker",
  props: {
    modelValue: { default: "" },
    label: {},
    hint: {},
    placeholder: {},
    tone: { default: "primary" },
    format: { default: "24h" },
    disabled: { type: Boolean, default: !1 },
    teleport: { type: Boolean, default: !0 },
    mobileMode: { default: "dialog" }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, { isPhone: o } = ka({ phoneMaxWidth: 640 }), n = E(() => t.mobileMode === "dialog" && o.value), r = M(null), c = M(null), h = M(null), v = M(!1);
    wt(
      v,
      () => (v.value = !1, !0),
      280
    );
    const m = M("date"), d = E(() => m.value === "time" ? "vl-slide-h-next" : "vl-slide-h-prev"), p = M({}), b = typeof window < "u", V = E(() => {
      if (!t.modelValue) {
        const Z = /* @__PURE__ */ new Date();
        return `${Z.getFullYear()}-${String(Z.getMonth() + 1).padStart(2, "0")}-${String(Z.getDate()).padStart(2, "0")}`;
      }
      return t.modelValue.split("T")[0] ?? "";
    }), I = E(() => !t.modelValue || !t.modelValue.includes("T") ? "09:30" : (t.modelValue.split("T")[1] ?? "09:30").slice(0, 5)), D = E(() => t.modelValue ? `${V.value} · ${I.value}` : "");
    function A(Z) {
      l("update:modelValue", `${Z}T${I.value}`), m.value = "time";
    }
    function S(Z) {
      l("update:modelValue", `${V.value}T${Z}`);
    }
    function y() {
      if (!b || !c.value || !t.teleport || n.value) return;
      const Z = c.value.getBoundingClientRect(), J = window.innerWidth || 1024, H = window.innerHeight || 768, w = H - Z.bottom - 10, P = w < 430 && Z.top > w, F = Math.min(J - 16, 312), G = Math.max(8, Math.min(Z.left, J - F - 8));
      p.value = P ? { position: "fixed", left: `${G}px`, bottom: `${H - Z.top + 4}px`, width: `${F}px`, zIndex: "260" } : { position: "fixed", left: `${G}px`, top: `${Z.bottom + 4}px`, width: `${F}px`, zIndex: "260" };
    }
    function $() {
      t.disabled || (v.value = !v.value, v.value && (m.value = "date", y()));
    }
    function T(Z) {
      var H, w;
      if (!v.value || n.value) return;
      const J = Z.target;
      (H = r.value) != null && H.contains(J) || (w = h.value) != null && w.contains(J) || (v.value = !1);
    }
    function W(Z) {
      Z.key === "Escape" && v.value && (v.value = !1);
    }
    return Ie(() => {
      typeof document < "u" && document.addEventListener("mousedown", T), typeof window < "u" && (window.addEventListener("resize", y, { passive: !0 }), window.addEventListener("keydown", W));
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("mousedown", T), typeof window < "u" && (window.removeEventListener("resize", y), window.removeEventListener("keydown", W));
    }), (Z, J) => (s(), u("div", {
      ref_key: "hostRef",
      ref: r,
      class: "vl-dt-field"
    }, [
      e.label ? (s(), u("label", _s, k(e.label), 1)) : x("", !0),
      f("button", {
        ref_key: "triggerRef",
        ref: c,
        type: "button",
        class: L(["vl-dt-trigger shape-rect", { "is-open": v.value, "is-disabled": e.disabled, "is-placeholder": !e.modelValue }]),
        disabled: e.disabled,
        "aria-expanded": v.value,
        onClick: $
      }, [
        Q(re, {
          name: "calendar",
          size: 14,
          class: "vl-dt-icon"
        }),
        f("span", tr, k(D.value || e.placeholder || g(a).dateTimePicker.placeholder), 1),
        Q(re, {
          name: "clock",
          size: 13,
          class: "vl-dt-clock"
        })
      ], 10, er),
      (s(), be(Mt, {
        to: "body",
        disabled: !e.teleport || !b
      }, [
        Q(Je, {
          name: n.value ? "sheet-backdrop" : "panel-fade"
        }, {
          default: xe(() => [
            v.value ? (s(), u("div", {
              key: 0,
              class: L(n.value ? "vl-picker-dialog-overlay shape-rect" : "vl-dt-pop-host"),
              role: n.value ? "dialog" : void 0,
              "aria-modal": n.value ? "true" : void 0,
              "aria-label": n.value ? e.label || g(a).dateTimePicker.selectDateTime : void 0,
              onClick: J[4] || (J[4] = Fe((H) => n.value && (v.value = !1), ["self"]))
            }, [
              f("div", {
                ref_key: "popoverRef",
                ref: h,
                class: L(["vl-dt-pop shape-rect", { "is-inline": !e.teleport && !n.value, "is-dialog": n.value }]),
                style: se(e.teleport && !n.value ? p.value : void 0)
              }, [
                n.value ? (s(), u(ce, { key: 0 }, [
                  f("div", {
                    class: L(["vl-dt-dialog-bar shape-rect", `t-${e.tone}`])
                  }, null, 2),
                  f("div", lr, [
                    f("span", nr, k(e.label || g(a).dateTimePicker.selectDateTime), 1),
                    Q(At, {
                      icon: "close",
                      size: "sm",
                      "morph-on-hover": "",
                      title: g(a).common.close,
                      "aria-label": g(a).common.close,
                      class: "vl-dt-dialog-close",
                      onClick: J[0] || (J[0] = (H) => v.value = !1)
                    }, null, 8, ["title", "aria-label"])
                  ])
                ], 64)) : x("", !0),
                f("div", ir, [
                  f("span", {
                    class: "vl-dt-tab-bar shape-pill",
                    style: se({ transform: `translateX(${m.value === "time" ? "100%" : "0%"})` }),
                    "aria-hidden": "true"
                  }, null, 4),
                  f("button", {
                    type: "button",
                    class: L(["vl-dt-tab shape-rect", { active: m.value === "date" }]),
                    onClick: J[1] || (J[1] = (H) => m.value = "date")
                  }, [
                    Q(re, {
                      name: "calendar",
                      size: 12
                    }),
                    f("span", null, k(V.value), 1)
                  ], 2),
                  f("button", {
                    type: "button",
                    class: L(["vl-dt-tab shape-rect", { active: m.value === "time" }]),
                    onClick: J[2] || (J[2] = (H) => m.value = "time")
                  }, [
                    Q(re, {
                      name: "clock",
                      size: 12
                    }),
                    f("span", null, k(I.value), 1)
                  ], 2)
                ]),
                f("div", or, [
                  Q(Je, { name: d.value }, {
                    default: xe(() => [
                      m.value === "date" ? (s(), be(wa, {
                        key: "dt-cal",
                        "model-value": V.value,
                        tone: e.tone,
                        embedded: "",
                        onSelect: A
                      }, null, 8, ["model-value", "tone"])) : (s(), be(rl, {
                        key: "dt-time",
                        "model-value": I.value,
                        tone: e.tone,
                        format: e.format,
                        inline: "",
                        embedded: "",
                        "onUpdate:modelValue": S
                      }, null, 8, ["model-value", "tone", "format"]))
                    ]),
                    _: 1
                  }, 8, ["name"])
                ]),
                f("div", sr, [
                  Q(yt, {
                    variant: "primary",
                    size: "sm",
                    shape: "morph",
                    class: "vl-dt-done",
                    onClick: J[3] || (J[3] = (H) => v.value = !1)
                  }, {
                    default: xe(() => [
                      lt(k(g(a).common.done), 1)
                    ]),
                    _: 1
                  })
                ])
              ], 6)
            ], 10, ar)) : x("", !0)
          ]),
          _: 1
        }, 8, ["name"])
      ], 8, ["disabled"])),
      e.hint ? (s(), u("div", rr, k(e.hint), 1)) : x("", !0)
    ], 512));
  }
}), ur = /* @__PURE__ */ he(cr, [["__scopeId", "data-v-4898da44"]]), dr = { class: "vl-field" }, vr = {
  key: 0,
  class: "vl-field-label"
}, fr = ["placeholder", "disabled"], hr = ["aria-label"], mr = {
  key: 1,
  class: "vl-field-hint"
}, pr = /* @__PURE__ */ fe({
  __name: "VlTagInput",
  props: {
    modelValue: {},
    label: {},
    hint: {},
    placeholder: {},
    maxTags: { default: 20 },
    tone: { default: "secondary" },
    shape: { default: "pill" },
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(""), n = M(null);
    function r(v) {
      if (t.disabled) return;
      const m = v.trim().replace(/^,|,$/g, "");
      if (m) {
        if (t.modelValue.includes(m)) {
          o.value = "";
          return;
        }
        t.modelValue.length >= t.maxTags || (l("update:modelValue", [...t.modelValue, m]), o.value = "");
      }
    }
    function c(v) {
      t.disabled || l(
        "update:modelValue",
        t.modelValue.filter((m, d) => d !== v)
      );
    }
    function h(v) {
      v.key === "Enter" || v.key === "," ? (v.preventDefault(), r(o.value)) : v.key === "Backspace" && !o.value && t.modelValue.length > 0 && c(t.modelValue.length - 1);
    }
    return (v, m) => (s(), u("div", dr, [
      e.label ? (s(), u("label", vr, k(e.label), 1)) : x("", !0),
      f("div", {
        class: L(["vl-tag-input-box shape-rect", { "is-disabled": e.disabled }]),
        onClick: m[3] || (m[3] = (d) => {
          var p;
          return (p = n.value) == null ? void 0 : p.focus();
        })
      }, [
        (s(!0), u(ce, null, ke(e.modelValue, (d, p) => (s(), be(Ka, {
          key: d,
          tone: e.tone,
          shape: e.shape,
          closable: !e.disabled,
          onClose: (b) => c(p)
        }, {
          default: xe(() => [
            lt(k(d), 1)
          ]),
          _: 2
        }, 1032, ["tone", "shape", "closable", "onClose"]))), 128)),
        tt(f("input", {
          ref_key: "inputRef",
          ref: n,
          "onUpdate:modelValue": m[0] || (m[0] = (d) => o.value = d),
          type: "text",
          class: "vl-tag-input-raw",
          placeholder: e.modelValue.length < e.maxTags ? e.placeholder ?? g(a).tagInput.placeholder : g(a).tagInput.maxItems(e.maxTags),
          disabled: e.disabled || e.modelValue.length >= e.maxTags,
          onKeydown: h,
          onBlur: m[1] || (m[1] = (d) => r(o.value))
        }, null, 40, fr), [
          [Ht, o.value]
        ]),
        o.value.trim() && !e.disabled ? (s(), u("button", {
          key: 0,
          type: "button",
          class: "vl-tag-add-btn shape-circle",
          "aria-label": g(a).tagInput.addTagAria,
          onClick: m[2] || (m[2] = Fe((d) => r(o.value), ["stop"]))
        }, [
          Q(re, {
            name: "plus",
            size: 11
          })
        ], 8, hr)) : x("", !0)
      ], 2),
      e.hint ? (s(), u("div", mr, k(e.hint), 1)) : x("", !0)
    ]));
  }
}), gr = /* @__PURE__ */ he(pr, [["__scopeId", "data-v-7a928174"]]), br = { class: "vl-dropzone-wrap" }, yr = ["accept", "multiple", "disabled"], wr = { class: "vl-dropzone-badge shape-circle" }, kr = { class: "vl-dropzone-title" }, xr = { class: "vl-dropzone-sub" }, $r = {
  key: 0,
  class: "vl-dropzone-list"
}, Mr = { class: "vl-file-name" }, Sr = { class: "vl-file-size" }, Cr = ["aria-label", "onClick"], Lr = /* @__PURE__ */ fe({
  __name: "VlFileDropzone",
  props: {
    accept: {},
    multiple: { type: Boolean, default: !0 },
    disabled: { type: Boolean, default: !1 },
    title: {},
    subtitle: {}
  },
  emits: ["select", "remove"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(!1), n = M(null), r = M([]);
    function c(m) {
      return m < 1024 ? `${m} B` : m < 1024 * 1024 ? `${(m / 1024).toFixed(1)} KB` : `${(m / (1024 * 1024)).toFixed(2)} MB`;
    }
    function h(m) {
      if (!m || !m.length || t.disabled) return;
      const d = Array.from(m).map((p) => ({
        name: p.name,
        size: p.size,
        type: p.type,
        raw: p
      }));
      r.value = t.multiple ? [...r.value, ...d] : d.slice(0, 1), l("select", r.value);
    }
    function v(m) {
      r.value = r.value.filter((d, p) => p !== m), l("remove", m), l("select", r.value);
    }
    return (m, d) => (s(), u("div", br, [
      f("div", {
        class: L(["vl-dropzone shape-rect", { dragging: o.value, disabled: e.disabled }]),
        role: "button",
        tabindex: "0",
        onClick: d[1] || (d[1] = (p) => {
          var b;
          return !e.disabled && ((b = n.value) == null ? void 0 : b.click());
        }),
        onKeydown: d[2] || (d[2] = pa(Fe((p) => {
          var b;
          return !e.disabled && ((b = n.value) == null ? void 0 : b.click());
        }, ["prevent"]), ["enter"])),
        onDragover: d[3] || (d[3] = Fe((p) => !e.disabled && (o.value = !0), ["prevent"])),
        onDragleave: d[4] || (d[4] = Fe((p) => o.value = !1, ["prevent"])),
        onDrop: d[5] || (d[5] = Fe((p) => {
          var b;
          o.value = !1, h(((b = p.dataTransfer) == null ? void 0 : b.files) ?? null);
        }, ["prevent"]))
      }, [
        f("input", {
          ref_key: "inputRef",
          ref: n,
          type: "file",
          class: "vl-dropzone-input",
          accept: e.accept,
          multiple: e.multiple,
          disabled: e.disabled,
          onChange: d[0] || (d[0] = (p) => h(p.target.files))
        }, null, 40, yr),
        f("span", wr, [
          Q(re, {
            name: "upload",
            size: 18
          })
        ]),
        f("strong", kr, k(e.title ?? g(a).fileDropzone.title), 1),
        f("span", xr, k(e.subtitle ?? g(a).fileDropzone.subtitle), 1)
      ], 34),
      r.value.length ? (s(), u("div", $r, [
        (s(!0), u(ce, null, ke(r.value, (p, b) => (s(), u("div", {
          key: `${p.name}-${b}`,
          class: "vl-file-row shape-rect"
        }, [
          Q(re, {
            name: "doc",
            size: 14,
            class: "vl-file-icon"
          }),
          f("span", Mr, k(p.name), 1),
          f("span", Sr, k(c(p.size)), 1),
          f("button", {
            type: "button",
            class: "vl-file-del shape-circle",
            "aria-label": g(a).fileDropzone.removeFile,
            onClick: (V) => v(b)
          }, [
            Q(re, {
              name: "close",
              size: 10
            })
          ], 8, Cr)
        ]))), 128))
      ])) : x("", !0)
    ]));
  }
}), Tr = /* @__PURE__ */ he(Lr, [["__scopeId", "data-v-50a96338"]]), Pr = { class: "vl-tb-left" }, Vr = ["title"], Ar = {
  key: 1,
  class: "vl-brand-mark"
}, Br = { class: "vl-brand-name" }, Er = {
  key: 0,
  class: "vl-brand-tag shape-pill"
}, zr = { class: "vl-tb-center" }, Dr = {
  key: 0,
  class: "vl-center-pill shape-pill"
}, Ir = { class: "vl-center-text" }, Hr = { class: "vl-tb-right" }, Rr = ["title"], Fr = ["title"], Wr = /* @__PURE__ */ fe({
  __name: "VlTitleBar",
  props: {
    mode: { default: "desktop" },
    brandName: { default: "VALENCE" },
    brandTag: {},
    centerText: {},
    centerActive: { type: Boolean, default: !1 },
    showLeftToggle: { type: Boolean, default: !0 },
    showRightToggle: { type: Boolean, default: !0 },
    leftActive: { type: Boolean, default: !1 },
    rightActive: { type: Boolean, default: !1 },
    leftTitle: {},
    rightTitle: {}
  },
  emits: ["toggle-left", "toggle-right"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = i;
    return (l, o) => (s(), u("header", {
      class: L(["vl-titlebar shape-rect", `mode-${e.mode}`])
    }, [
      f("div", Pr, [
        ue(l.$slots, "left", {}, () => [
          e.mode === "mobile" ? (s(), u(ce, { key: 0 }, [
            e.showLeftToggle ? (s(), u("button", {
              key: 0,
              type: "button",
              class: L(["vl-panel-toggle", { active: e.leftActive }]),
              title: e.leftTitle ?? g(a).nav.titleBarLeftTitle,
              onClick: o[0] || (o[0] = (n) => t("toggle-left"))
            }, [
              Q(re, {
                name: "panel-left",
                size: 16
              })
            ], 10, Vr)) : x("", !0)
          ], 64)) : (s(), u("div", Ar, [
            o[3] || (o[3] = f("span", { class: "vl-brand-dot shape-circle" }, null, -1)),
            f("span", Br, k(e.brandName), 1),
            e.brandTag && e.mode === "desktop" ? (s(), u("span", Er, k(e.brandTag), 1)) : x("", !0)
          ]))
        ], !0)
      ]),
      f("div", zr, [
        ue(l.$slots, "center", {}, () => [
          e.centerText ? (s(), u("div", Dr, [
            f("span", {
              class: L(["vl-center-dot shape-circle", { active: e.centerActive }])
            }, null, 2),
            f("span", Ir, k(e.centerText), 1)
          ])) : x("", !0)
        ], !0)
      ]),
      f("div", Hr, [
        ue(l.$slots, "right", {}, () => [
          e.mode !== "mobile" && e.showLeftToggle ? (s(), u("button", {
            key: 0,
            type: "button",
            class: L(["vl-panel-toggle", { active: e.leftActive }]),
            title: e.leftTitle,
            onClick: o[1] || (o[1] = (n) => t("toggle-left"))
          }, [
            Q(re, {
              name: "panel-left",
              size: 15
            })
          ], 10, Rr)) : x("", !0),
          e.showRightToggle ? (s(), u("button", {
            key: 1,
            type: "button",
            class: L(["vl-panel-toggle secondary", { active: e.rightActive }]),
            title: e.rightTitle ?? g(a).nav.titleBarRightTitle,
            onClick: o[2] || (o[2] = (n) => t("toggle-right"))
          }, [
            Q(re, {
              name: e.mode === "mobile" ? "comment" : "panel-right",
              size: 15
            }, null, 8, ["name"])
          ], 10, Fr)) : x("", !0)
        ], !0)
      ])
    ], 2));
  }
}), Or = /* @__PURE__ */ he(Wr, [["__scopeId", "data-v-739dfe26"]]), Nr = ["aria-label"], Yr = ["title", "aria-label", "aria-current", "onClick"], Xr = { class: "vl-act-icon" }, Kr = {
  key: 0,
  class: "vl-act-badge shape-pill"
}, Gr = {
  key: 0,
  class: "vl-act-label"
}, Ur = {
  key: 0,
  class: "vl-activity-group align-end push-bottom"
}, Zr = /* @__PURE__ */ fe({
  __name: "VlActivityBar",
  props: {
    items: { default: () => [] },
    centerItems: { default: () => [] },
    bottomItems: { default: () => [] },
    groups: {},
    modelValue: {},
    activeVisible: { type: Boolean, default: !0 },
    mobile: { type: Boolean, default: !1 },
    expanded: { type: Boolean, default: !1 },
    ariaLabel: {}
  },
  emits: ["update:modelValue", "select"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = E(() => {
      if (t.groups && t.groups.length > 0)
        return t.groups.map((m) => ({
          ...m,
          align: m.align ?? "start"
        }));
      const v = [];
      return t.items.length > 0 && v.push({ id: "__start", align: "start", items: t.items }), t.centerItems.length > 0 && v.push({ id: "__center", align: "center", items: t.centerItems }), t.bottomItems.length > 0 && v.push({ id: "__end", align: "end", items: t.bottomItems }), v;
    }), n = E(
      () => o.value.some((v) => v.align === "center")
    );
    function r(v) {
      return typeof v.active == "boolean" ? v.active : t.activeVisible ? t.modelValue === v.id : !1;
    }
    function c(v) {
      l("select", v), typeof v.active != "boolean" && l("update:modelValue", v.id);
    }
    function h(v) {
      if (v.align === "custom" && v.offset)
        return { marginTop: v.offset };
    }
    return (v, m) => (s(), u("nav", {
      class: L(["vl-activity-bar shape-rect", { mobile: e.mobile, expanded: e.expanded, "has-center": n.value }]),
      "aria-label": e.ariaLabel ?? g(a).nav.activityBarAria
    }, [
      (s(!0), u(ce, null, ke(o.value, (d, p) => (s(), u("div", {
        key: d.id,
        class: L(["vl-activity-group", [
          `align-${d.align ?? "start"}`,
          {
            "push-bottom": d.align === "end" && !n.value && p === o.value.findIndex((b) => b.align === "end")
          }
        ]]),
        style: se(h(d))
      }, [
        d.align === "end" && p === o.value.findIndex((b) => b.align === "end") ? ue(v.$slots, "bottom", {}, void 0, !0, 0) : x("", !0),
        (s(!0), u(ce, null, ke(d.items, (b) => (s(), u("button", {
          key: b.id,
          type: "button",
          class: L(["vl-activity-btn", [
            b.tone === "secondary" ? "secondary-mode" : "primary-mode",
            { active: r(b), expanded: e.expanded }
          ]]),
          title: b.title ?? b.label,
          "aria-label": b.label,
          "aria-current": r(b) ? "page" : void 0,
          onClick: (V) => c(b)
        }, [
          m[0] || (m[0] = f("span", {
            class: "vl-act-strip shape-rect",
            "aria-hidden": "true"
          }, null, -1)),
          f("span", Xr, [
            Q(re, {
              name: b.icon,
              size: 18
            }, null, 8, ["name"]),
            b.badge !== void 0 ? (s(), u("span", Kr, k(b.badge), 1)) : x("", !0)
          ]),
          e.expanded ? (s(), u("span", Gr, k(b.label), 1)) : x("", !0)
        ], 10, Yr))), 128))
      ], 6))), 128)),
      !o.value.some((d) => d.align === "end") && v.$slots.bottom ? (s(), u("div", Ur, [
        ue(v.$slots, "bottom", {}, void 0, !0)
      ])) : x("", !0)
    ], 10, Nr));
  }
}), jr = /* @__PURE__ */ he(Zr, [["__scopeId", "data-v-8aa7f90e"]]), qr = ["aria-label"], Jr = ["aria-expanded", "onClick"], Qr = { class: "vl-nav-folder-icon" }, _r = { class: "vl-nav-label vl-nav-folder-label" }, ec = {
  key: 0,
  class: "vl-nav-badge shape-pill"
}, tc = {
  key: 1,
  class: "vl-nav-meta"
}, ac = { class: "vl-nav-collapse-inner" }, lc = { class: "vl-nav-children" }, nc = ["disabled", "tabindex", "onPointerdown", "onClick"], ic = {
  key: 0,
  class: "vl-nav-active-bar shape-rect"
}, oc = {
  key: 1,
  class: "vl-nav-item-icon"
}, sc = { class: "vl-nav-label" }, rc = {
  key: 2,
  class: "vl-nav-open-dot shape-circle"
}, cc = {
  key: 3,
  class: "vl-nav-item-badge shape-pill"
}, uc = {
  key: 4,
  class: "vl-nav-meta"
}, dc = /* @__PURE__ */ fe({
  __name: "VlSideNav",
  props: {
    groups: {},
    activeId: {},
    expandedIds: {},
    ariaLabel: {}
  },
  emits: ["select", "update:expandedIds"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(null), n = /* @__PURE__ */ new Map(), r = M(0), c = M(0), h = M(!1), v = M(!1);
    let m = null;
    const d = M(
      t.expandedIds ?? t.groups.filter((B) => B.defaultOpen !== !1).map((B) => B.id)
    );
    Be(
      () => t.expandedIds,
      (B) => {
        B && (d.value = B);
      }
    );
    function p(B) {
      return (t.expandedIds ?? d.value).includes(B);
    }
    function b(B) {
      const N = t.expandedIds ?? d.value, R = N.includes(B) ? N.filter((j) => j !== B) : [...N, B];
      d.value = R, l("update:expandedIds", R);
    }
    const V = E(
      () => t.groups.flatMap((B) => p(B.id) ? B.items.map((N) => ({ item: N, groupId: B.id })) : [])
    ), I = E(() => V.value.map((B) => B.item)), {
      pressed: D,
      dragging: A,
      coveredIndex: S,
      dragStartPos: y,
      dragSize: $,
      onPointerDown: T,
      consumeSuppressedClick: W
    } = qt({
      axis: "y",
      scrollSafeTouch: !0,
      getContainer: () => o.value,
      getItems: () => I.value.map((B) => n.get(B.id) ?? null),
      isDisabled: (B) => {
        var N;
        return !!((N = I.value[B]) != null && N.disabled);
      },
      getActiveIndex: () => I.value.findIndex((B) => B.id === t.activeId),
      getGroupIndices: (B) => {
        var j;
        const N = (j = V.value[B]) == null ? void 0 : j.groupId;
        if (!N) return null;
        const R = [];
        return V.value.forEach((ve, de) => {
          ve.groupId === N && R.push(de);
        }), R;
      },
      onCommit: (B) => {
        const N = I.value[B];
        !N || N.disabled || (v.value = !0, l("select", N));
      }
    }), Z = E(() => {
      var B;
      return A.value ? S.value !== null ? (B = I.value[S.value]) == null ? void 0 : B.id : void 0 : t.activeId;
    }), J = E(() => {
      const B = Z.value ?? t.activeId, N = I.value.find((R) => R.id === B);
      return (N == null ? void 0 : N.tone) === "secondary" ? "secondary" : "primary";
    }), H = E(
      () => h.value && c.value > 0 && (A.value || I.value.some((B) => B.id === t.activeId))
    ), w = E(() => {
      const B = A.value && y.value !== null ? y.value : r.value;
      return {
        height: `${A.value && $.value !== null ? $.value : c.value}px`,
        transform: `translateY(${B}px)`
      };
    });
    function P(B, N) {
      N ? n.set(B, N) : n.delete(B);
    }
    function F(B) {
      const N = o.value, R = t.activeId;
      if (!N || !R || !I.value.some((U) => U.id === R)) {
        c.value = 0;
        return;
      }
      const j = n.get(R);
      if (!j) {
        c.value = 0;
        return;
      }
      const ve = N.getBoundingClientRect(), de = j.getBoundingClientRect();
      de.height <= 0 && j.offsetHeight <= 0 || (B && h.value && (v.value = !0), r.value = de.height > 0 && ve.height > 0 ? de.top - ve.top : j.offsetTop, c.value = de.height > 0 ? de.height : j.offsetHeight, h.value || (h.value = !0));
    }
    function G(B, N) {
      if (N.disabled) return;
      const R = I.value.findIndex((j) => j.id === N.id);
      R !== -1 && T(B, R);
    }
    function Y(B) {
      W() || (v.value = !0, l("select", B));
    }
    return Be(
      () => [t.activeId, t.groups, d.value, t.expandedIds],
      async () => {
        await Ue(), F(!0);
      },
      { deep: !0 }
    ), Ie(() => {
      Ue(() => {
        F(!1), typeof requestAnimationFrame < "u" && requestAnimationFrame(() => F(!1));
      }), typeof ResizeObserver < "u" && o.value && (m = new ResizeObserver(() => F(!1)), m.observe(o.value));
    }), Ae(() => {
      m == null || m.disconnect();
    }), (B, N) => (s(), u("div", {
      ref_key: "navRef",
      ref: o,
      class: L(["vl-side-nav", { pressed: g(D), dragging: g(A) }]),
      role: "tree",
      "aria-label": e.ariaLabel ?? g(a).nav.sideNavAria,
      onTransitionend: N[0] || (N[0] = (R) => F(!1))
    }, [
      tt(f("span", {
        class: L(["vl-sidenav-glide-block shape-rect", [
          J.value === "secondary" ? "tone-secondary" : "tone-primary",
          { animated: v.value && !g(A), pressed: g(D), dragging: g(A) }
        ]]),
        style: se(w.value),
        "aria-hidden": "true"
      }, [...N[1] || (N[1] = [
        f("span", { class: "vl-sidenav-glide-bar shape-rect" }, null, -1)
      ])], 6), [
        [gt, H.value]
      ]),
      (s(!0), u(ce, null, ke(e.groups, (R) => (s(), u("div", {
        key: R.id,
        class: "vl-nav-group",
        role: "treeitem"
      }, [
        f("button", {
          type: "button",
          class: "vl-nav-row vl-nav-folder shape-rect",
          "aria-expanded": p(R.id),
          onClick: (j) => b(R.id)
        }, [
          f("span", {
            class: L(["vl-nav-chevron", { rotated: p(R.id) }])
          }, [
            Q(re, {
              name: "chevron-right",
              size: 13
            })
          ], 2),
          f("span", Qr, [
            Q(re, {
              name: p(R.id) ? "folder-open" : "folder",
              size: 15
            }, null, 8, ["name"])
          ]),
          f("span", _r, k(R.label), 1),
          R.badge ? (s(), u("span", ec, k(R.badge), 1)) : x("", !0),
          R.meta ? (s(), u("span", tc, k(R.meta), 1)) : x("", !0)
        ], 8, Jr),
        f("div", {
          class: L(["vl-nav-collapse", { open: p(R.id) }]),
          role: "group"
        }, [
          f("div", ac, [
            f("div", lc, [
              (s(!0), u(ce, null, ke(R.items, (j) => (s(), u("button", {
                key: j.id,
                ref_for: !0,
                ref: (ve) => P(j.id, ve),
                type: "button",
                class: L(["vl-nav-row vl-nav-item shape-rect", [
                  j.tone === "secondary" ? "tone-secondary" : "tone-primary",
                  {
                    active: Z.value === j.id,
                    disabled: j.disabled,
                    "no-glide-fallback": !H.value
                  }
                ]]),
                disabled: j.disabled,
                tabindex: p(R.id) ? 0 : -1,
                onPointerdown: (ve) => G(ve, j),
                onClick: (ve) => Y(j)
              }, [
                H.value ? x("", !0) : (s(), u("span", ic)),
                j.icon ? (s(), u("span", oc, [
                  Q(re, {
                    name: j.icon,
                    size: 14
                  }, null, 8, ["name"])
                ])) : x("", !0),
                f("span", sc, k(j.label), 1),
                j.openDot ? (s(), u("span", rc)) : x("", !0),
                j.badge ? (s(), u("span", cc, k(j.badge), 1)) : x("", !0),
                j.meta ? (s(), u("span", uc, k(j.meta), 1)) : x("", !0)
              ], 42, nc))), 128))
            ])
          ])
        ], 2)
      ]))), 128))
    ], 42, qr));
  }
}), vc = /* @__PURE__ */ he(dc, [["__scopeId", "data-v-e2e0fc31"]]), fc = ["aria-label"], hc = ["aria-current", "onPointerdown", "onClick"], mc = { class: "vl-rail-icon-wrap" }, pc = {
  key: 0,
  class: "vl-rail-badge"
}, gc = { class: "vl-rail-label" }, bc = ["aria-label"], yc = ["aria-current", "onPointerdown", "onClick"], wc = { class: "vl-rail-bar-icon" }, kc = {
  key: 0,
  class: "vl-rail-badge"
}, xc = { class: "vl-rail-bar-label" }, $c = /* @__PURE__ */ fe({
  __name: "VlNavRail",
  props: {
    modelValue: {},
    items: {},
    variant: { default: "capsule" },
    side: { default: "left" },
    contained: { type: Boolean, default: !1 },
    ariaLabel: {}
  },
  emits: ["update:modelValue", "press-change", "drag-follow"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(null), n = M(null), r = M([]), c = M([]), h = M(0), v = M(0), m = M(!1), d = M(!1);
    let p = null;
    const {
      pressed: b,
      dragging: V,
      coveredIndex: I,
      dragStartPos: D,
      dragSize: A,
      pressTargetPos: S,
      pressTargetSize: y,
      followX: $,
      followY: T,
      onPointerDown: W,
      consumeSuppressedClick: Z
    } = qt({
      axis: "y",
      getContainer: () => t.variant === "capsule" ? o.value : n.value,
      getItems: () => t.variant === "capsule" ? r.value : c.value,
      getActiveIndex: () => t.items.findIndex((de) => de.id === t.modelValue),
      maxOvershoot: 12,
      containerFollow: t.variant === "capsule" ? { maxPrimary: 10, maxCross: 5 } : !1,
      onCommit: (de) => {
        const U = t.items[de];
        if (!U || U.id === t.modelValue) return;
        const q = (t.variant === "capsule" ? r.value : c.value)[de] ?? null;
        q && (h.value = q.offsetTop, v.value = q.offsetHeight), d.value = !0, l("update:modelValue", U.id);
      }
    });
    Be(
      b,
      (de) => {
        l("press-change", de);
      },
      { flush: "sync" }
    ), Be(
      [$, T, V],
      ([de, U, O]) => {
        l("drag-follow", { x: de, y: U, dragging: O });
      },
      { flush: "sync" }
    );
    const J = E(() => {
      var de;
      return V.value || b.value && S.value !== null ? I.value !== null ? ((de = t.items[I.value]) == null ? void 0 : de.id) ?? null : null : t.modelValue;
    }), H = E(() => {
      if ($.value !== 0 || T.value !== 0)
        return { transform: `translate3d(${$.value}px, ${T.value}px, 0)` };
    }), w = E(() => ({
      gridTemplateRows: `repeat(${Math.max(1, t.items.length)}, 1fr)`
    })), P = E(() => V.value && D.value !== null ? D.value : b.value && S.value !== null ? S.value : h.value), F = E(() => V.value && A.value !== null ? A.value : b.value && y.value !== null ? y.value : v.value), G = E(() => ({
      height: `${F.value}px`,
      transform: `translate3d(0, ${P.value}px, 0)`
    })), Y = E(() => ({
      height: `${F.value}px`,
      transform: `translate3d(0, ${P.value}px, 0)`
    })), B = E(() => ({
      height: `${F.value}px`,
      transform: `translate3d(0, ${P.value}px, 0)`
    }));
    function N(de) {
      const U = t.items.findIndex((ee) => ee.id === t.modelValue), q = (t.variant === "capsule" ? r.value : c.value)[U] ?? null;
      q && (de && m.value && (d.value = !0), h.value = q.offsetTop, v.value = q.offsetHeight, m.value || (m.value = !0));
    }
    function R(de, U) {
      r.value[U] = de;
    }
    function j(de, U) {
      c.value[U] = de;
    }
    function ve(de) {
      Z() || de !== t.modelValue && (d.value = !0, l("update:modelValue", de));
    }
    return Be(
      () => [t.modelValue, t.variant, t.items],
      async () => {
        await Ue(), N(!0);
      },
      { deep: !0 }
    ), Ie(() => {
      Ue(() => {
        N(!1), typeof requestAnimationFrame < "u" ? requestAnimationFrame(() => {
          N(!1), m.value && (d.value = !0);
        }) : m.value && (d.value = !0);
      });
      const de = o.value ?? n.value;
      typeof ResizeObserver < "u" && de && (p = new ResizeObserver(() => N(!1)), p.observe(de));
    }), Ae(() => {
      p == null || p.disconnect();
    }), (de, U) => e.variant === "capsule" ? (s(), u("div", {
      key: 0,
      class: L(["vl-nav-rail-host", [`side-${e.side}`, { contained: e.contained, dragging: g(V) }]]),
      style: se(H.value)
    }, [
      f("nav", {
        ref_key: "capsuleRef",
        ref: o,
        class: L(["vl-nav-rail-capsule", { pressed: g(b), dragging: g(V) }]),
        style: se(w.value),
        "aria-label": e.ariaLabel ?? g(a).nav.navRailAria,
        onPointerdown: U[0] || (U[0] = (O) => g(W)(O))
      }, [
        tt(f("span", {
          class: L(["vl-rail-indicator", {
            animated: d.value && !g(V),
            pressed: g(b),
            dragging: g(V)
          }]),
          style: se(G.value),
          "aria-hidden": "true"
        }, null, 6), [
          [gt, m.value]
        ]),
        (s(!0), u(ce, null, ke(e.items, (O, q) => (s(), u("button", {
          key: O.id,
          ref_for: !0,
          ref: (ee) => R(ee, q),
          type: "button",
          class: L(["vl-rail-tab", { active: J.value === O.id }]),
          "aria-current": e.modelValue === O.id ? "page" : void 0,
          onPointerdown: Fe((ee) => g(W)(ee, q), ["stop"]),
          onClick: (ee) => ve(O.id)
        }, [
          f("span", mc, [
            Q(re, {
              name: O.icon,
              size: 18
            }, null, 8, ["name"]),
            O.badge !== void 0 ? (s(), u("span", pc, k(O.badge), 1)) : x("", !0)
          ]),
          f("span", gc, k(O.label), 1)
        ], 42, hc))), 128))
      ], 46, fc)
    ], 6)) : (s(), u("nav", {
      key: 1,
      ref_key: "barRef",
      ref: n,
      class: L(["vl-nav-rail-bar shape-rect", [`side-${e.side}`, { contained: e.contained, pressed: g(b), dragging: g(V) }]]),
      style: se({ gridTemplateRows: `repeat(${Math.max(1, e.items.length)}, 1fr)` }),
      "aria-label": e.ariaLabel ?? g(a).nav.navRailAria,
      onPointerdown: U[1] || (U[1] = (O) => g(W)(O))
    }, [
      tt(f("span", {
        class: L(["vl-rail-bar-block shape-rect", {
          animated: d.value && !g(V),
          pressed: g(b),
          dragging: g(V)
        }]),
        style: se(Y.value),
        "aria-hidden": "true"
      }, null, 6), [
        [gt, m.value]
      ]),
      tt(f("span", {
        class: L(["vl-rail-bar-line shape-rect", [
          `side-${e.side}`,
          {
            animated: d.value && !g(V),
            pressed: g(b),
            dragging: g(V)
          }
        ]]),
        style: se(B.value),
        "aria-hidden": "true"
      }, null, 6), [
        [gt, m.value]
      ]),
      (s(!0), u(ce, null, ke(e.items, (O, q) => (s(), u("button", {
        key: O.id,
        ref_for: !0,
        ref: (ee) => j(ee, q),
        type: "button",
        class: L(["vl-rail-bar-item shape-rect", { active: J.value === O.id, "no-glide-fallback": !m.value }]),
        "aria-current": e.modelValue === O.id ? "page" : void 0,
        onPointerdown: Fe((ee) => g(W)(ee, q), ["stop"]),
        onClick: (ee) => ve(O.id)
      }, [
        f("span", wc, [
          Q(re, {
            name: O.icon,
            size: 18
          }, null, 8, ["name"]),
          O.badge !== void 0 ? (s(), u("span", kc, k(O.badge), 1)) : x("", !0)
        ]),
        f("span", xc, k(O.label), 1)
      ], 42, yc))), 128))
    ], 46, bc));
  }
}), Mc = /* @__PURE__ */ he($c, [["__scopeId", "data-v-9efae94c"]]), Sc = ["aria-label"], Cc = ["aria-current", "onPointerdown", "onClick"], Lc = { class: "vl-dock-icon-wrap" }, Tc = {
  key: 0,
  class: "vl-dock-badge"
}, Pc = { class: "vl-dock-label" }, Vc = ["aria-label"], Ac = ["aria-current", "onPointerdown", "onClick"], Bc = { class: "vl-bar-icon" }, Ec = {
  key: 0,
  class: "vl-dock-badge"
}, zc = { class: "vl-bar-label" }, Dc = /* @__PURE__ */ fe({
  __name: "VlBottomDock",
  props: {
    modelValue: {},
    items: {},
    variant: { default: "capsule" },
    contained: { type: Boolean, default: !1 },
    embedded: { type: Boolean, default: !1 },
    width: { default: "" },
    ariaLabel: {}
  },
  emits: ["update:modelValue", "press-change", "drag-follow"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(null), n = M(null), r = M([]), c = M([]), h = M(0), v = M(0), m = M(!1), d = M(!1);
    let p = null;
    const {
      pressed: b,
      dragging: V,
      coveredIndex: I,
      dragStartPos: D,
      dragSize: A,
      pressTargetPos: S,
      pressTargetSize: y,
      followX: $,
      followY: T,
      onPointerDown: W,
      consumeSuppressedClick: Z
    } = qt({
      axis: "x",
      getContainer: () => t.variant === "capsule" ? o.value : n.value,
      getItems: () => t.variant === "capsule" ? r.value : c.value,
      getActiveIndex: () => t.items.findIndex((U) => U.id === t.modelValue),
      maxOvershoot: 12,
      containerFollow: t.variant === "capsule" ? { maxPrimary: 10, maxCross: 5 } : !1,
      onCommit: (U) => {
        const O = t.items[U];
        if (!O || O.id === t.modelValue) return;
        const ee = (t.variant === "capsule" ? r.value : c.value)[U] ?? null;
        ee && (h.value = ee.offsetLeft, v.value = ee.offsetWidth), d.value = !0, l("update:modelValue", O.id);
      }
    });
    Be(
      b,
      (U) => {
        l("press-change", U);
      },
      { flush: "sync" }
    ), Be(
      [$, T, V],
      ([U, O, q]) => {
        l("drag-follow", { x: U, y: O, dragging: q });
      },
      { flush: "sync" }
    );
    const J = E(() => {
      var U;
      return V.value || b.value && S.value !== null ? I.value !== null ? ((U = t.items[I.value]) == null ? void 0 : U.id) ?? null : null : t.modelValue;
    }), H = E(() => ({
      gridTemplateColumns: `repeat(${Math.max(1, t.items.length)}, 1fr)`
    })), w = E(() => V.value && D.value !== null ? D.value : b.value && S.value !== null ? S.value : h.value), P = E(() => V.value && A.value !== null ? A.value : b.value && y.value !== null ? y.value : v.value), F = E(() => ({
      width: `${P.value}px`,
      transform: `translate3d(${w.value}px, 0, 0)`
    })), G = E(() => ({
      width: `${P.value}px`,
      transform: `translate3d(${w.value}px, 0, 0)`
    })), Y = E(() => ({
      width: `${P.value}px`,
      transform: `translate3d(${w.value}px, 0, 0)`
    })), B = E(() => {
      const U = {};
      return t.embedded ? (U.width = "100%", U) : (t.width && (U.width = t.width), ($.value !== 0 || T.value !== 0) && (U.transform = `translate3d(calc(-50% + ${$.value}px), ${T.value}px, 0)`), Object.keys(U).length ? U : void 0);
    });
    function N(U) {
      const O = t.items.findIndex((pe) => pe.id === t.modelValue), ee = (t.variant === "capsule" ? r.value : c.value)[O] ?? null;
      ee && (U && m.value && (d.value = !0), h.value = ee.offsetLeft, v.value = ee.offsetWidth, m.value || (m.value = !0));
    }
    function R(U, O) {
      r.value[O] = U;
    }
    function j(U, O) {
      c.value[O] = U;
    }
    function ve(U) {
      Z() || U !== t.modelValue && (d.value = !0, l("update:modelValue", U));
    }
    Be(
      () => t.modelValue,
      async () => {
        await Ue(), N(!0);
      }
    ), Be(
      () => [t.items, t.variant, t.embedded, t.width],
      async () => {
        m.value = !1, await Ue(), N(!1), de();
      }
    );
    function de() {
      p == null || p.disconnect();
      const U = t.variant === "capsule" ? o.value : n.value;
      typeof ResizeObserver < "u" && U && (p = new ResizeObserver(() => N(!1)), p.observe(U));
    }
    return Ie(() => {
      Ue(() => {
        N(!1), typeof requestAnimationFrame < "u" ? requestAnimationFrame(() => {
          N(!1), m.value && (d.value = !0);
        }) : m.value && (d.value = !0);
      }), de();
    }), Ae(() => {
      p == null || p.disconnect();
    }), (U, O) => e.variant === "capsule" ? (s(), u("nav", {
      key: 0,
      class: L(["vl-bottom-dock vl-dock-capsule-host", { contained: e.contained, embedded: e.embedded, pressed: g(b), dragging: g(V) }]),
      style: se(B.value),
      "aria-label": e.ariaLabel ?? g(a).nav.bottomDockAria
    }, [
      f("div", {
        ref_key: "trackRef",
        ref: o,
        class: L(["vl-dock-capsule", { pressed: g(b), dragging: g(V) }]),
        style: se(H.value)
      }, [
        tt(f("span", {
          class: L(["vl-dock-indicator", {
            animated: (d.value || g(b) && g(S) !== null) && !g(V),
            pressed: g(b),
            dragging: g(V)
          }]),
          style: se(F.value),
          "aria-hidden": "true"
        }, null, 6), [
          [gt, m.value && v.value > 0]
        ]),
        (s(!0), u(ce, null, ke(e.items, (q, ee) => (s(), u("button", {
          key: q.id,
          ref_for: !0,
          ref: (pe) => R(pe, ee),
          type: "button",
          class: L(["vl-dock-tab", { active: J.value === q.id }]),
          "aria-current": e.modelValue === q.id ? "page" : void 0,
          onPointerdown: (pe) => g(W)(pe, ee),
          onClick: (pe) => ve(q.id)
        }, [
          f("span", Lc, [
            Q(re, {
              name: q.icon,
              size: 18
            }, null, 8, ["name"]),
            q.badge !== void 0 ? (s(), u("span", Tc, k(q.badge), 1)) : x("", !0)
          ]),
          f("span", Pc, k(q.label), 1)
        ], 42, Cc))), 128))
      ], 6)
    ], 14, Sc)) : (s(), u("nav", {
      key: 1,
      ref_key: "barRef",
      ref: n,
      class: L(["vl-bottom-dock vl-dock-bar shape-rect", { contained: e.contained, embedded: e.embedded, pressed: g(b), dragging: g(V) }]),
      style: se({ gridTemplateColumns: `repeat(${Math.max(1, e.items.length)}, 1fr)` }),
      "aria-label": e.ariaLabel ?? g(a).nav.bottomDockAria
    }, [
      tt(f("span", {
        class: L(["vl-bar-glide-block shape-rect", { animated: d.value && !g(V), pressed: g(b), dragging: g(V) }]),
        style: se(G.value),
        "aria-hidden": "true"
      }, null, 6), [
        [gt, m.value && v.value > 0]
      ]),
      tt(f("span", {
        class: L(["vl-bar-glide-line shape-rect", { animated: d.value && !g(V), pressed: g(b), dragging: g(V) }]),
        style: se(Y.value),
        "aria-hidden": "true"
      }, null, 6), [
        [gt, m.value && v.value > 0]
      ]),
      (s(!0), u(ce, null, ke(e.items, (q, ee) => (s(), u("button", {
        key: q.id,
        ref_for: !0,
        ref: (pe) => j(pe, ee),
        type: "button",
        class: L(["vl-bar-item shape-rect", {
          active: J.value === q.id,
          "no-glide-fallback": !m.value || v.value <= 0
        }]),
        "aria-current": e.modelValue === q.id ? "page" : void 0,
        onPointerdown: (pe) => g(W)(pe, ee),
        onClick: (pe) => ve(q.id)
      }, [
        f("span", Bc, [
          Q(re, {
            name: q.icon,
            size: 18
          }, null, 8, ["name"]),
          q.badge !== void 0 ? (s(), u("span", Ec, k(q.badge), 1)) : x("", !0)
        ]),
        f("span", zc, k(q.label), 1)
      ], 42, Ac))), 128))
    ], 14, Vc));
  }
}), cl = /* @__PURE__ */ he(Dc, [["__scopeId", "data-v-db889477"]]), Ic = ["aria-label"], Hc = { class: "vl-tabs-row" }, Rc = ["aria-selected", "title", "onClick", "onAuxclick"], Fc = {
  key: 1,
  class: "vl-tab-sub"
}, Wc = { class: "vl-tab-title" }, Oc = ["title", "onClick"], Nc = {
  key: 0,
  class: "vl-tab-placeholder"
}, Yc = {
  key: 0,
  class: "vl-tab-actions"
}, Xc = /* @__PURE__ */ fe({
  __name: "VlTabBar",
  props: {
    tabs: {},
    activeId: {},
    emptyText: {},
    ariaLabel: {}
  },
  emits: ["select", "close"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = i;
    return (l, o) => (s(), u("div", {
      class: "vl-tabbar-wrap shape-rect",
      role: "tablist",
      "aria-label": e.ariaLabel ?? g(a).nav.tabBarAria
    }, [
      Q(Bt, {
        class: "vl-tabs-scroll",
        orientation: "horizontal",
        "wheel-horizontal": ""
      }, {
        default: xe(() => [
          f("div", Hc, [
            (s(!0), u(ce, null, ke(e.tabs, (n) => (s(), u("div", {
              key: n.id,
              class: L(["vl-tab-item shape-rect", {
                active: e.activeId === n.id,
                secondary: n.tone === "secondary"
              }]),
              role: "tab",
              "aria-selected": e.activeId === n.id,
              title: n.title,
              onClick: (r) => t("select", n.id),
              onAuxclick: Fe((r) => !n.pinned && t("close", n.id), ["middle", "prevent"])
            }, [
              o[0] || (o[0] = f("span", { class: "vl-tab-top-accent shape-rect" }, null, -1)),
              n.icon ? (s(), u("span", {
                key: 0,
                class: L(["vl-tab-icon", {
                  secondary: n.tone === "secondary",
                  activeCircle: e.activeId === n.id
                }])
              }, [
                Q(re, {
                  name: n.icon,
                  size: 12
                }, null, 8, ["name"])
              ], 2)) : x("", !0),
              n.subtitle ? (s(), u("span", Fc, k(n.subtitle), 1)) : x("", !0),
              f("span", Wc, k(n.title), 1),
              n.pinned ? x("", !0) : (s(), u("button", {
                key: 2,
                type: "button",
                class: "vl-tab-close shape-circle",
                title: g(a).nav.closeTabTitle,
                onClick: Fe((r) => t("close", n.id), ["stop"])
              }, [
                Q(re, {
                  name: "close",
                  size: 10
                })
              ], 8, Oc))
            ], 42, Rc))), 128)),
            e.tabs.length === 0 ? (s(), u("div", Nc, k(e.emptyText ?? g(a).nav.tabBarEmpty), 1)) : x("", !0)
          ])
        ]),
        _: 1
      }),
      l.$slots.actions ? (s(), u("div", Yc, [
        ue(l.$slots, "actions", {}, void 0, !0)
      ])) : x("", !0)
    ], 8, Ic));
  }
}), Kc = /* @__PURE__ */ he(Xc, [["__scopeId", "data-v-3cf5512f"]]), Gc = ["aria-label"], Uc = ["aria-selected", "onPointerdown", "onClick"], Zc = {
  key: 1,
  class: "vl-tab-count shape-pill"
}, jc = {
  key: 0,
  class: "vl-tabs-extra"
}, qc = /* @__PURE__ */ fe({
  __name: "VlTabs",
  props: {
    modelValue: {},
    items: {},
    tone: { default: "secondary" },
    ariaLabel: {}
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(null), n = M([]), r = M(0), c = M(0), h = M(!1), v = M(!1);
    let m = null;
    const {
      pressed: d,
      dragging: p,
      coveredIndex: b,
      dragStartPos: V,
      dragSize: I,
      pressTargetPos: D,
      pressTargetSize: A,
      onPointerDown: S,
      consumeSuppressedClick: y
    } = qt({
      axis: "x",
      getContainer: () => o.value,
      getItems: () => n.value,
      getActiveIndex: () => t.items.findIndex((H) => H.value === t.modelValue),
      maxOvershoot: 8,
      onCommit: (H) => {
        const w = t.items[H];
        if (!w || w.value === t.modelValue) return;
        const P = n.value[H] ?? null;
        P && (r.value = P.offsetLeft, c.value = P.offsetWidth), v.value = !0, l("update:modelValue", w.value);
      }
    }), $ = E(() => {
      var H;
      return p.value || d.value && D.value !== null ? b.value !== null ? ((H = t.items[b.value]) == null ? void 0 : H.value) ?? null : null : t.modelValue;
    }), T = E(() => {
      const H = p.value && V.value !== null ? V.value : d.value && D.value !== null ? D.value : r.value;
      return {
        width: `${p.value && I.value !== null ? I.value : d.value && A.value !== null ? A.value : c.value}px`,
        transform: `translate3d(${H}px, 0, 0)`
      };
    });
    function W(H, w) {
      n.value[w] = H;
    }
    function Z(H) {
      const w = t.items.findIndex((F) => F.value === t.modelValue), P = n.value[w] ?? null;
      P && (H && h.value && (v.value = !0), r.value = P.offsetLeft, c.value = P.offsetWidth, h.value || (h.value = !0));
    }
    function J(H) {
      y() || H !== t.modelValue && (v.value = !0, l("update:modelValue", H));
    }
    return Be(
      () => t.modelValue,
      async () => {
        await Ue(), Z(!0);
      }
    ), Be(
      () => t.items,
      async () => {
        await Ue(), Z(!1);
      }
    ), Ie(() => {
      Ue(() => {
        Z(!1), typeof requestAnimationFrame < "u" ? requestAnimationFrame(() => {
          Z(!1), h.value && (v.value = !0);
        }) : h.value && (v.value = !0);
      }), typeof ResizeObserver < "u" && o.value && (m = new ResizeObserver(() => Z(!1)), m.observe(o.value));
    }), Ae(() => {
      m == null || m.disconnect();
    }), (H, w) => (s(), u("div", {
      class: "vl-tabs-bar shape-rect",
      role: "tablist",
      "aria-label": e.ariaLabel ?? g(a).nav.tabsAria
    }, [
      f("div", {
        ref_key: "trackRef",
        ref: o,
        class: L(["vl-tabs-items", { pressed: g(d), dragging: g(p) }])
      }, [
        tt(f("span", {
          class: L(["vl-tabs-indicator", [
            `t-${e.tone}`,
            {
              animated: (v.value || g(d) && g(D) !== null) && !g(p),
              pressed: g(d),
              dragging: g(p)
            }
          ]]),
          style: se(T.value),
          "aria-hidden": "true"
        }, null, 6), [
          [gt, h.value && c.value > 0]
        ]),
        (s(!0), u(ce, null, ke(e.items, (P, F) => (s(), u("button", {
          key: P.value,
          ref_for: !0,
          ref: (G) => W(G, F),
          type: "button",
          role: "tab",
          class: L(["vl-header-tab shape-rect", [`t-${e.tone}`, { active: $.value === P.value }]]),
          "aria-selected": e.modelValue === P.value,
          onPointerdown: (G) => g(S)(G, F),
          onClick: (G) => J(P.value)
        }, [
          P.icon ? (s(), be(re, {
            key: 0,
            name: P.icon,
            size: 13
          }, null, 8, ["name"])) : x("", !0),
          f("span", null, k(P.label), 1),
          P.badge !== void 0 ? (s(), u("span", Zc, k(P.badge), 1)) : x("", !0)
        ], 42, Uc))), 128))
      ], 2),
      H.$slots.extra ? (s(), u("div", jc, [
        ue(H.$slots, "extra", {}, void 0, !0)
      ])) : x("", !0)
    ], 8, Gc));
  }
}), Jc = /* @__PURE__ */ he(qc, [["__scopeId", "data-v-95b97161"]]), Qc = { class: "vl-breadcrumb-bar shape-rect" }, _c = ["aria-label"], eu = {
  key: 0,
  class: "vl-crumb-sep"
}, tu = ["onClick"], au = {
  key: 0,
  class: "vl-breadcrumb-trailing"
}, lu = /* @__PURE__ */ fe({
  __name: "VlBreadcrumb",
  props: {
    items: {},
    separator: { default: "/" }
  },
  emits: ["navigate"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = i;
    return (l, o) => (s(), u("div", Qc, [
      f("nav", {
        class: "vl-breadcrumbs",
        "aria-label": g(a).nav.breadcrumbsAria
      }, [
        (s(!0), u(ce, null, ke(e.items, (n, r) => (s(), u(ce, {
          key: `${n.label}-${r}`
        }, [
          r > 0 ? (s(), u("span", eu, k(e.separator), 1)) : x("", !0),
          n.to && !n.active ? (s(), u("button", {
            key: 1,
            type: "button",
            class: "vl-crumb-link",
            onClick: (c) => t("navigate", n, r)
          }, k(n.label), 9, tu)) : (s(), u("span", {
            key: 2,
            class: L(["vl-crumb-text", { active: n.active || r === e.items.length - 1 }])
          }, k(n.label), 3))
        ], 64))), 128)),
        ue(l.$slots, "badge", {}, void 0, !0)
      ], 8, _c),
      l.$slots.trailing ? (s(), u("div", au, [
        ue(l.$slots, "trailing", {}, void 0, !0)
      ])) : x("", !0)
    ]));
  }
}), nu = /* @__PURE__ */ he(lu, [["__scopeId", "data-v-a46cb579"]]), iu = ["aria-label"], ou = ["disabled"], su = { class: "vl-page-nums" }, ru = {
  key: 0,
  class: "vl-page-ellipsis"
}, cu = ["aria-current", "onClick"], uu = ["disabled"], du = /* @__PURE__ */ fe({
  __name: "VlPagination",
  props: {
    page: {},
    totalPages: {},
    maxVisible: { default: 7 }
  },
  emits: ["update:page"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = E(() => {
      const r = Math.max(1, t.totalPages);
      if (r <= t.maxVisible)
        return Array.from({ length: r }, (d, p) => p + 1);
      const c = Math.max(1, Math.min(r, t.page)), h = [1], v = Math.max(2, c - 1), m = Math.min(r - 1, c + 1);
      v > 2 && h.push("ellipsis");
      for (let d = v; d <= m; d++) h.push(d);
      return m < r - 1 && h.push("ellipsis"), h.push(r), h;
    });
    function n(r) {
      const c = Math.max(1, Math.min(t.totalPages, r));
      c !== t.page && l("update:page", c);
    }
    return (r, c) => (s(), u("nav", {
      class: "vl-pagination",
      "aria-label": g(a).nav.paginationAria
    }, [
      f("button", {
        type: "button",
        class: "vl-page-nav shape-pill",
        disabled: e.page <= 1,
        onClick: c[0] || (c[0] = (h) => n(e.page - 1))
      }, [
        Q(re, {
          name: "chevron-left",
          size: 13
        }),
        f("span", null, k(g(a).nav.prevPage), 1)
      ], 8, ou),
      f("div", su, [
        (s(!0), u(ce, null, ke(o.value, (h, v) => (s(), u(ce, {
          key: `${h}-${v}`
        }, [
          h === "ellipsis" ? (s(), u("span", ru, "…")) : (s(), u("button", {
            key: 1,
            type: "button",
            class: L(["vl-page-num", { active: h === e.page }]),
            "aria-current": h === e.page ? "page" : void 0,
            onClick: (m) => n(h)
          }, k(h), 11, cu))
        ], 64))), 128))
      ]),
      f("button", {
        type: "button",
        class: "vl-page-nav shape-pill",
        disabled: e.page >= e.totalPages,
        onClick: c[1] || (c[1] = (h) => n(e.page + 1))
      }, [
        f("span", null, k(g(a).nav.nextPage), 1),
        Q(re, {
          name: "chevron-right",
          size: 13
        })
      ], 8, uu)
    ], 8, iu));
  }
}), vu = /* @__PURE__ */ he(du, [["__scopeId", "data-v-9476b568"]]), fu = { class: "vl-statusbar shape-rect" }, hu = { class: "vl-status-left" }, mu = { class: "vl-status-right" }, pu = /* @__PURE__ */ fe({
  __name: "VlStatusBar",
  props: {
    brand: { default: "VALENCE" },
    brandTone: { default: "primary" }
  },
  setup(e) {
    return (i, a) => (s(), u("footer", fu, [
      f("div", hu, [
        e.brand ? (s(), u("span", {
          key: 0,
          class: L(["vl-status-brand shape-rect", `t-${e.brandTone}`])
        }, k(e.brand), 3)) : x("", !0),
        ue(i.$slots, "left", {}, void 0, !0)
      ]),
      f("div", mu, [
        ue(i.$slots, "right", {}, void 0, !0)
      ])
    ]));
  }
}), gu = /* @__PURE__ */ he(pu, [["__scopeId", "data-v-5a8fb025"]]), bu = ["onClick"], yu = { class: "vl-step-head" }, wu = { key: 3 }, ku = {
  key: 0,
  class: "vl-step-rail",
  "aria-hidden": "true"
}, xu = { class: "vl-step-body" }, $u = { class: "vl-step-title" }, Mu = {
  key: 0,
  class: "vl-step-desc"
}, Su = /* @__PURE__ */ fe({
  __name: "VlSteps",
  props: {
    items: {},
    current: { default: 0 },
    direction: { default: "horizontal" },
    tone: { default: "primary" },
    clickable: { type: Boolean, default: !1 }
  },
  emits: ["update:current", "change"],
  setup(e, { emit: i }) {
    const a = e, t = i;
    function l(n, r) {
      return n.status ? n.status : r < a.current ? "finish" : r === a.current ? "process" : "wait";
    }
    function o(n) {
      a.clickable && (t("update:current", n), t("change", n));
    }
    return (n, r) => (s(), u("ol", {
      class: L(["vl-steps", [`dir-${e.direction}`, `t-${e.tone}`]])
    }, [
      (s(!0), u(ce, null, ke(e.items, (c, h) => (s(), u("li", {
        key: String(c.id),
        class: L(["vl-step", [`st-${l(c, h)}`, { clickable: e.clickable }]]),
        onClick: (v) => o(h)
      }, [
        f("div", yu, [
          f("span", {
            class: L(["vl-step-node", { "is-process": l(c, h) === "process" }])
          }, [
            l(c, h) === "finish" ? (s(), be(re, {
              key: 0,
              name: "check",
              size: 12
            })) : l(c, h) === "error" ? (s(), be(re, {
              key: 1,
              name: "close",
              size: 12
            })) : c.icon ? (s(), be(re, {
              key: 2,
              name: c.icon,
              size: 12
            }, null, 8, ["name"])) : (s(), u("span", wu, k(h + 1), 1))
          ], 2),
          h < e.items.length - 1 ? (s(), u("span", ku)) : x("", !0)
        ]),
        f("div", xu, [
          f("strong", $u, k(c.title), 1),
          c.description ? (s(), u("p", Mu, k(c.description), 1)) : x("", !0)
        ])
      ], 10, bu))), 128))
    ], 2));
  }
}), Cu = /* @__PURE__ */ he(Su, [["__scopeId", "data-v-3ad09ae0"]]), Lu = ["aria-label", "title"], Tu = /* @__PURE__ */ fe({
  __name: "VlBackTop",
  props: {
    target: { default: null },
    threshold: { default: 240 },
    tone: { default: "primary" },
    bottomOffset: { default: 24 }
  },
  setup(e) {
    const { messages: i } = Te(), a = e, t = M(!1);
    function l() {
      return a.target ? a.target.scrollTop : typeof window < "u" && (window.scrollY || document.documentElement.scrollTop) || 0;
    }
    function o() {
      t.value = l() >= a.threshold;
    }
    function n() {
      a.target ? a.target.scrollTo({ top: 0, behavior: "smooth" }) : typeof window < "u" && window.scrollTo({ top: 0, behavior: "smooth" });
    }
    return Ie(() => {
      const r = a.target ?? (typeof window < "u" ? window : null);
      r == null || r.addEventListener("scroll", o, { passive: !0 }), o();
    }), Ae(() => {
      const r = a.target ?? (typeof window < "u" ? window : null);
      r == null || r.removeEventListener("scroll", o);
    }), (r, c) => (s(), be(Je, { name: "panel-fade" }, {
      default: xe(() => [
        t.value ? (s(), u("button", {
          key: 0,
          type: "button",
          class: L(["vl-back-top", `t-${e.tone}`]),
          style: se({ bottom: `calc(${e.bottomOffset}px + var(--vl-safe-bottom, env(safe-area-inset-bottom, 0px)))` }),
          "aria-label": g(i).nav.backTopAria,
          title: g(i).nav.backTopAria,
          onClick: n
        }, [
          Q(re, {
            name: "arrow-up",
            size: 16
          })
        ], 14, Lu)) : x("", !0)
      ]),
      _: 1
    }));
  }
}), Pu = /* @__PURE__ */ he(Tu, [["__scopeId", "data-v-cebd9bcb"]]);
function Wa(e) {
  const i = M(!1);
  let a = 0, t = 0;
  function l(c) {
    if (!i.value) return;
    const h = c.clientX - a, v = e.side === "left" ? t + h : t - h, m = e.getMaxAllowed ? Math.min(e.maxWidth, e.getMaxAllowed()) : e.maxWidth, d = Math.max(
      e.minWidth,
      Math.min(Math.max(e.minWidth, m), v)
    );
    e.setWidth(Math.round(d));
  }
  function o() {
    i.value && (i.value = !1, typeof document < "u" && (document.body.style.cursor = "", document.body.style.userSelect = ""), typeof window < "u" && (window.removeEventListener("pointermove", l), window.removeEventListener("pointerup", o), window.removeEventListener("pointercancel", o)));
  }
  function n(c) {
    c.button !== 0 || typeof window > "u" || (c.preventDefault(), i.value = !0, a = c.clientX, t = e.getWidth(), typeof document < "u" && (document.body.style.cursor = "col-resize", document.body.style.userSelect = "none"), window.addEventListener("pointermove", l), window.addEventListener("pointerup", o), window.addEventListener("pointercancel", o));
  }
  function r() {
    e.setWidth(e.defaultWidth);
  }
  return Ae(o), {
    isDragging: i,
    startDrag: n,
    resetWidth: r
  };
}
const Vu = ["aria-hidden"], Au = ["aria-label", "title"], Bu = { class: "vl-split-center shape-rect" }, Eu = ["aria-label", "title"], zu = ["aria-hidden"], Yt = 10, Du = /* @__PURE__ */ fe({
  __name: "VlSplitPane",
  props: {
    leftVisible: { type: Boolean, default: !0 },
    rightVisible: { type: Boolean, default: !1 },
    leftWidth: { default: 288 },
    rightWidth: { default: 288 },
    minLeftWidth: { default: 236 },
    minRightWidth: { default: 224 },
    maxLeftWidth: { default: 520 },
    maxRightWidth: { default: 520 },
    defaultLeftWidth: { default: 288 },
    defaultRightWidth: { default: 288 },
    minCenterWidth: { default: 280 },
    activityBarWidth: { default: 50 },
    dualMode: { type: Boolean, default: !1 },
    dualSideRatio: { default: 0.4 },
    minDualSidePx: { default: 210 },
    maxDualSideRatio: { default: 0.65 },
    defaultDualSideRatio: { default: 0.4 },
    hasLeft: { type: Boolean, default: !0 },
    hasRight: { type: Boolean, default: !0 },
    leftSashTitle: {},
    rightSashTitle: {}
  },
  emits: ["update:leftWidth", "update:rightWidth", "update:dualSideRatio"],
  setup(e, { expose: i, emit: a }) {
    const { messages: t } = Te(), l = e, o = a, n = M(null), r = M(1280);
    let c = null;
    function h() {
      var $;
      ($ = n.value) != null && $.clientWidth ? r.value = n.value.clientWidth : typeof window < "u" && (r.value = window.innerWidth);
    }
    Ie(() => {
      h(), typeof window < "u" && window.addEventListener("resize", h, { passive: !0 }), typeof ResizeObserver < "u" && n.value && (c = new ResizeObserver(h), c.observe(n.value));
    }), Ae(() => {
      c == null || c.disconnect(), typeof window < "u" && window.removeEventListener("resize", h);
    });
    function v() {
      var $;
      return (($ = n.value) == null ? void 0 : $.clientWidth) || r.value;
    }
    function m() {
      return r.value, Math.max(460, v() - l.activityBarWidth - Yt);
    }
    const d = E(() => {
      r.value;
      const $ = m(), T = Math.round($ * l.dualSideRatio), W = Math.max(l.minDualSidePx, $ - l.minCenterWidth);
      return Math.max(l.minDualSidePx, Math.min(W, T));
    }), p = E(() => l.dualMode ? d.value : l.leftWidth), b = E(() => l.dualMode ? d.value : l.rightWidth), V = E(() => l.dualMode ? l.minDualSidePx : l.minLeftWidth), I = E(() => l.dualMode ? l.minDualSidePx : l.minRightWidth), D = Wa({
      side: "left",
      getWidth: () => p.value,
      setWidth: ($) => {
        const T = l.dualMode ? l.minDualSidePx : l.minLeftWidth, W = Math.max(T, $);
        if (l.dualMode) {
          const Z = Math.max(
            0.2,
            Math.min(l.maxDualSideRatio, W / m())
          );
          o("update:dualSideRatio", Math.round(Z * 1e3) / 1e3);
        } else
          o("update:leftWidth", W);
      },
      minWidth: Math.min(l.minLeftWidth, l.minDualSidePx),
      maxWidth: Math.max(l.maxLeftWidth, 680),
      defaultWidth: l.defaultLeftWidth,
      getMaxAllowed: () => {
        if (l.dualMode)
          return Math.max(l.minDualSidePx, m() - l.minCenterWidth);
        const $ = v(), T = l.hasRight && l.rightVisible ? l.rightWidth + Yt : 0;
        return Math.min(
          l.maxLeftWidth,
          $ - l.activityBarWidth - Yt - T - l.minCenterWidth
        );
      }
    }), A = Wa({
      side: "right",
      getWidth: () => b.value,
      setWidth: ($) => {
        const T = l.dualMode ? l.minDualSidePx : l.minRightWidth, W = Math.max(T, $);
        if (l.dualMode) {
          const Z = Math.max(
            0.2,
            Math.min(l.maxDualSideRatio, W / m())
          );
          o("update:dualSideRatio", Math.round(Z * 1e3) / 1e3);
        } else
          o("update:rightWidth", W);
      },
      minWidth: Math.min(l.minRightWidth, l.minDualSidePx),
      maxWidth: Math.max(l.maxRightWidth, 680),
      defaultWidth: l.defaultRightWidth,
      getMaxAllowed: () => {
        if (l.dualMode)
          return Math.max(l.minDualSidePx, m() - l.minCenterWidth);
        const $ = v(), T = l.hasLeft && l.leftVisible ? l.leftWidth + Yt : 0;
        return Math.min(
          l.maxRightWidth,
          $ - l.activityBarWidth - Yt - T - l.minCenterWidth
        );
      }
    });
    function S() {
      l.dualMode ? o("update:dualSideRatio", l.defaultDualSideRatio) : D.resetWidth();
    }
    function y() {
      l.dualMode ? o("update:dualSideRatio", l.defaultDualSideRatio) : A.resetWidth();
    }
    return i({
      containerRef: n
    }), ($, T) => (s(), u("div", {
      ref_key: "containerRef",
      ref: n,
      class: "vl-split-main shape-rect"
    }, [
      ue($.$slots, "activity", {}, void 0, !0),
      e.hasLeft ? (s(), u(ce, { key: 0 }, [
        f("div", {
          class: L(["vl-split-pane vl-left-pane shape-rect", {
            collapsed: !e.leftVisible,
            "no-transition": g(D).isDragging.value
          }]),
          style: se(
            e.leftVisible ? { width: `${p.value}px`, minWidth: `${V.value}px` } : {}
          ),
          "aria-hidden": !e.leftVisible
        }, [
          f("div", {
            class: "vl-pane-inner vl-left-inner",
            style: se({ width: `${p.value}px`, minWidth: `${V.value}px` })
          }, [
            ue($.$slots, "left", {}, void 0, !0)
          ], 4)
        ], 14, Vu),
        f("div", {
          class: L(["vl-split-sash shape-rect", {
            collapsed: !e.leftVisible,
            dragging: g(D).isDragging.value
          }]),
          "data-no-drawer-gesture": "",
          role: "separator",
          "aria-orientation": "vertical",
          "aria-label": e.leftSashTitle ?? g(t).splitPane.leftSashTitle,
          title: e.leftSashTitle ?? g(t).splitPane.leftSashTitle,
          onPointerdown: T[0] || (T[0] = Fe(
            //@ts-ignore
            (...W) => g(D).startDrag && g(D).startDrag(...W),
            ["stop"]
          )),
          onDblclick: S
        }, [...T[2] || (T[2] = [
          f("span", { class: "vl-sash-handle" }, null, -1)
        ])], 42, Au)
      ], 64)) : x("", !0),
      f("div", Bu, [
        ue($.$slots, "center", {}, () => [
          ue($.$slots, "default", {}, void 0, !0)
        ], !0)
      ]),
      e.hasRight ? (s(), u(ce, { key: 1 }, [
        f("div", {
          class: L(["vl-split-sash shape-rect", {
            collapsed: !e.rightVisible,
            dragging: g(A).isDragging.value
          }]),
          "data-no-drawer-gesture": "",
          role: "separator",
          "aria-orientation": "vertical",
          "aria-label": e.rightSashTitle ?? g(t).splitPane.rightSashTitle,
          title: e.rightSashTitle ?? g(t).splitPane.rightSashTitle,
          onPointerdown: T[1] || (T[1] = Fe(
            //@ts-ignore
            (...W) => g(A).startDrag && g(A).startDrag(...W),
            ["stop"]
          )),
          onDblclick: y
        }, [...T[3] || (T[3] = [
          f("span", { class: "vl-sash-handle" }, null, -1)
        ])], 42, Eu),
        f("div", {
          class: L(["vl-split-pane vl-right-pane shape-rect", {
            collapsed: !e.rightVisible,
            "no-transition": g(A).isDragging.value
          }]),
          style: se(
            e.rightVisible ? { width: `${b.value}px`, minWidth: `${I.value}px` } : {}
          ),
          "aria-hidden": !e.rightVisible
        }, [
          f("div", {
            class: "vl-pane-inner vl-right-inner",
            style: se({ width: `${b.value}px`, minWidth: `${I.value}px` })
          }, [
            ue($.$slots, "right", {}, void 0, !0)
          ], 4)
        ], 14, zu)
      ], 64)) : x("", !0)
    ], 512));
  }
}), ul = /* @__PURE__ */ he(Du, [["__scopeId", "data-v-5ec981d0"]]), Iu = 'a[href], button, input, textarea, select, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"], [role="button"], [role="link"], [role="slider"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="tablist"], [role="menuitem"], [role="option"], [role="dialog"]', Hu = '[data-no-drawer-gesture], [data-chart-interactive], .vl-sash, .vl-sash-hit, .vl-split-sash, [role="separator"], .vl-scroll-thumb, .vl-scroll-track, .vl-dock-sheet, .dock-sheet, .vl-bottom-dock, .vl-nav-rail-capsule, .vl-nav-rail-bar, .vl-pull-refresh, .vl-clock-svg, .vl-calendar, .vl-chart-svg, .vl-table-wrap, .floating-tab-dock, .vl-seg-track, .vl-tabs-items, .vl-slider, .vl-switch-track, .vl-sheet, .vl-sheet-backdrop, .mobile-action-sheet, .mobile-sheet-backdrop, pre, code';
function Ru(e) {
  var Y;
  const i = E(() => {
    var B;
    return ((B = e.hasLeft) == null ? void 0 : B.value) ?? !0;
  }), a = E(() => {
    var B;
    return ((B = e.hasRight) == null ? void 0 : B.value) ?? !1;
  }), t = a.value && ((Y = e.isRightOpen) != null && Y.value) ? -1 : i.value && e.isOpen.value ? 1 : 0, l = M(!1), o = M(Math.max(0, t)), n = M(Math.max(0, -t)), r = M(0), c = e.openVelocity ?? 0.32, h = e.snapThreshold ?? 0.36, v = e.ignoreSelector ?? Hu;
  let m = !1, d = "none", p = null, b = 0, V = 0, I = 0, D = 0, A = 0, S = 0, y = !1, $ = null;
  function T(B) {
    const N = a.value ? -1 : 0, R = i.value ? 1 : 0, j = Math.max(N, Math.min(R, B));
    o.value = Math.max(0, j), n.value = Math.max(0, -j);
  }
  function W(B) {
    T(B);
  }
  Be(
    [() => e.isOpen.value, () => {
      var B;
      return ((B = e.isRightOpen) == null ? void 0 : B.value) ?? !1;
    }, i, a],
    ([B, N, R, j]) => {
      l.value || T(j && N ? -1 : R && B ? 1 : 0);
    }
  );
  function Z(B) {
    d === "horizontal" && B.cancelable && B.preventDefault();
  }
  function J() {
    m = !1, d = "none", p = null, !(typeof window > "u") && (window.removeEventListener("pointermove", P), window.removeEventListener("pointerup", F), window.removeEventListener("pointercancel", F), window.removeEventListener("touchmove", Z));
  }
  function H(B, N) {
    let R = B;
    for (; R && R !== N && R !== document.body; ) {
      if (R.scrollWidth > R.clientWidth + 2) {
        const j = window.getComputedStyle(R);
        if (j.overflowX === "auto" || j.overflowX === "scroll") return !0;
      }
      R = R.parentElement;
    }
    return !1;
  }
  function w(B) {
    var de;
    if (typeof window > "u" || e.enabled && !e.enabled.value || B.button !== 0) return;
    const N = B.currentTarget, R = B.target, j = R == null ? void 0 : R.closest(".vl-push-shell");
    if (j && N && j !== N || v && (R != null && R.closest(v)))
      return;
    if (!(i.value && e.isOpen.value || a.value && !!((de = e.isRightOpen) != null && de.value))) {
      if (R != null && R.closest(Iu) || H(R, N) || B.pointerType === "mouse" && R && !R.closest("[data-drawer-drag-zone]") && window.getComputedStyle(R).userSelect !== "none")
        return;
      if (typeof e.edgeZone == "number" && e.edgeZone > 0) {
        const U = N == null ? void 0 : N.getBoundingClientRect(), O = (U == null ? void 0 : U.left) ?? 0, q = (U == null ? void 0 : U.right) ?? window.innerWidth, ee = i.value && B.clientX - O <= e.edgeZone, pe = a.value && q - B.clientX <= e.edgeZone;
        if (!ee && !pe) return;
      }
    }
    m = !0, d = "none", p = null, b = B.clientX, V = B.clientY, D = B.clientX, A = performance.now(), S = 0, r.value = 0, I = n.value > 0 ? -n.value : o.value, window.addEventListener("pointermove", P, { passive: !1 }), window.addEventListener("pointerup", F), window.addEventListener("pointercancel", F);
  }
  function P(B) {
    var j, ve, de;
    if (!m) return;
    const N = B.clientX - b, R = B.clientY - V;
    if (d === "none") {
      if (Math.abs(N) < 12 && Math.abs(R) < 12) return;
      if (Math.abs(N) > Math.abs(R) * 1.35) {
        const U = n.value > 0 ? -n.value : o.value;
        let O = null;
        if (U > 0.01 && N < 0 ? O = "left" : U < -0.01 && N > 0 ? O = "right" : Math.abs(U) <= 0.01 && (i.value && N > 0 ? O = "left" : a.value && N < 0 && (O = "right")), O)
          p = O, d = "horizontal", I = U, l.value = !0, typeof window < "u" && (window.addEventListener("touchmove", Z, { passive: !1 }), (ve = (j = window.getSelection) == null ? void 0 : j.call(window)) == null || ve.removeAllRanges());
        else {
          J();
          return;
        }
      } else {
        d = "vertical", J();
        return;
      }
    }
    if (d === "horizontal") {
      B.cancelable && B.preventDefault();
      const U = performance.now(), O = Math.max(1, U - A);
      if (S = (B.clientX - D) / O, r.value = S, D = B.clientX, A = U, p === "right") {
        const q = Math.max(1, ((de = e.rightDrawerWidth) == null ? void 0 : de.value) || e.drawerWidth.value), ee = I + N / q;
        T(Math.max(-1, Math.min(0, ee)));
      } else {
        const q = Math.max(1, e.drawerWidth.value), ee = I + N / q;
        T(Math.max(0, Math.min(1, ee)));
      }
    }
  }
  function F() {
    var de, U;
    if (!m) return;
    const B = d === "horizontal", N = p, R = o.value, j = n.value, ve = S;
    if (J(), l.value = !1, !(!B || !N))
      if (y = !0, typeof window < "u" && ($ !== null && window.clearTimeout($), $ = window.setTimeout(() => {
        y = !1, $ = null;
      }, 240)), N === "right") {
        const O = ve < -c ? !0 : ve > c ? !1 : j >= h;
        !!((de = e.isRightOpen) != null && de.value) !== O ? (U = e.setRightOpen) == null || U.call(e, O) : W(O ? -1 : 0);
      } else {
        const O = ve > c ? !0 : ve < -c ? !1 : R >= h;
        e.isOpen.value !== O ? e.setOpen(O) : W(O ? 1 : 0);
      }
  }
  function G(B) {
    y && (y = !1, $ !== null && typeof window < "u" && (window.clearTimeout($), $ = null), B.preventDefault(), B.stopPropagation());
  }
  return Ae(() => {
    J(), $ !== null && typeof window < "u" && (window.clearTimeout($), $ = null);
  }), {
    progress: o,
    rightProgress: n,
    isDragging: l,
    velocity: r,
    animateTo: W,
    onPointerDown: w,
    onClickCapture: G
  };
}
const Fu = ["aria-hidden", "aria-label"], Wu = ["aria-hidden", "aria-label"], Ou = /* @__PURE__ */ fe({
  __name: "VlPushDrawer",
  props: {
    open: { type: Boolean },
    rightOpen: { type: Boolean, default: !1 },
    drawerWidth: {},
    rightDrawerWidth: {},
    contained: { type: Boolean, default: !1 },
    disabled: { type: Boolean, default: !1 },
    ignoreSelector: {},
    scrimOpacity: { default: 0.28 },
    ariaLabel: {},
    rightAriaLabel: {}
  },
  emits: ["update:open", "update:rightOpen", "drag-state"],
  setup(e, { expose: i, emit: a }) {
    const { messages: t } = Te(), l = e, o = a, n = bl(), r = E(() => !!n["right-drawer"]), c = E(() => !!n.drawer || !r.value), h = M(null), v = M(390);
    let m = null;
    function d() {
      l.contained && h.value && h.value.clientWidth > 0 ? v.value = h.value.clientWidth : typeof window < "u" && (v.value = window.innerWidth);
    }
    const p = E(() => typeof l.drawerWidth == "number" && l.drawerWidth > 0 ? l.drawerWidth : l.contained ? Math.min(340, Math.max(248, Math.round(v.value * 0.84))) : Math.min(400, Math.max(276, Math.round(v.value * 0.86)))), b = E(() => typeof l.rightDrawerWidth == "number" && l.rightDrawerWidth > 0 ? l.rightDrawerWidth : p.value), V = E(() => l.open), I = E(() => l.rightOpen), D = E(() => !l.disabled);
    function A() {
      l.open && o("update:open", !1), l.rightOpen && o("update:rightOpen", !1);
    }
    wt(
      E(() => (l.open || l.rightOpen) && !l.contained && !l.disabled),
      () => (A(), !0),
      150
    );
    const {
      progress: S,
      rightProgress: y,
      isDragging: $,
      velocity: T,
      onPointerDown: W,
      onClickCapture: Z
    } = Ru({
      isOpen: V,
      setOpen: (F) => {
        F && l.rightOpen && o("update:rightOpen", !1), o("update:open", F);
      },
      drawerWidth: p,
      hasLeft: c,
      isRightOpen: I,
      setRightOpen: (F) => {
        F && l.open && o("update:open", !1), o("update:rightOpen", F);
      },
      rightDrawerWidth: b,
      hasRight: r,
      enabled: D,
      ignoreSelector: l.ignoreSelector
    }), J = E(() => {
      const F = ((S.value - 1) * p.value).toFixed(2);
      return {
        width: `${p.value}px`,
        transform: `translate3d(${F}px, 0, 0)`
      };
    }), H = E(() => {
      const F = ((1 - y.value) * b.value).toFixed(2);
      return {
        width: `${b.value}px`,
        transform: `translate3d(${F}px, 0, 0)`
      };
    }), w = E(() => ({
      transform: `translate3d(${(S.value * p.value - y.value * b.value).toFixed(2)}px, 0, 0)`
    }));
    function P(F) {
      F.key === "Escape" && (l.open || l.rightOpen) && !l.disabled && A();
    }
    return Ie(() => {
      d(), typeof window < "u" && (window.addEventListener("resize", d, { passive: !0 }), window.addEventListener("keydown", P)), typeof ResizeObserver < "u" && h.value && (m = new ResizeObserver(d), m.observe(h.value));
    }), Ae(() => {
      m == null || m.disconnect(), typeof window < "u" && (window.removeEventListener("resize", d), window.removeEventListener("keydown", P));
    }), i({
      progress: S,
      rightProgress: y,
      isDragging: $,
      drawerWidth: p,
      rightDrawerWidth: b
    }), (F, G) => (s(), u("div", {
      ref_key: "shellRef",
      ref: h,
      class: L(["vl-push-shell shape-rect", { contained: e.contained }]),
      onPointerdown: G[0] || (G[0] = //@ts-ignore
      (...Y) => g(W) && g(W)(...Y)),
      onClickCapture: G[1] || (G[1] = //@ts-ignore
      (...Y) => g(Z) && g(Z)(...Y))
    }, [
      c.value ? (s(), u("aside", {
        key: 0,
        class: L(["vl-push-drawer side-left shape-rect", { dragging: g($), contained: e.contained }]),
        style: se(J.value),
        "aria-hidden": !e.open && !g($),
        "aria-label": e.ariaLabel ?? g(t).pushDrawer.leftAriaLabel
      }, [
        ue(F.$slots, "drawer", {}, void 0, !0)
      ], 14, Fu)) : x("", !0),
      f("div", {
        class: L(["vl-push-stage shape-rect", { dragging: g($) }]),
        style: se(w.value)
      }, [
        ue(F.$slots, "default", {}, void 0, !0),
        f("div", {
          class: L(["vl-drawer-scrim", { active: Math.max(g(S), g(y)) > 0.02, dragging: g($) }]),
          style: se({ opacity: Math.max(g(S), g(y)) * e.scrimOpacity }),
          onClick: A
        }, null, 6)
      ], 6),
      r.value ? (s(), u("aside", {
        key: 1,
        class: L(["vl-push-drawer side-right shape-rect", { dragging: g($), contained: e.contained }]),
        style: se(H.value),
        "aria-hidden": !e.rightOpen && !g($),
        "aria-label": e.rightAriaLabel ?? g(t).pushDrawer.rightAriaLabel
      }, [
        ue(F.$slots, "right-drawer", {}, void 0, !0)
      ], 14, Wu)) : x("", !0),
      ue(F.$slots, "overlay", {}, void 0, !0)
    ], 34));
  }
}), dl = /* @__PURE__ */ he(Ou, [["__scopeId", "data-v-f60e5f75"]]), Nu = { class: "vl-panel shape-rect" }, Yu = { class: "vl-panel-title" }, Xu = { class: "vl-panel-header-right" }, Ku = /* @__PURE__ */ fe({
  __name: "VlPanel",
  props: {
    title: {},
    badge: {},
    badgeTone: { default: "secondary" },
    hideHeader: { type: Boolean, default: !1 },
    scrollable: { type: Boolean, default: !0 },
    padded: { type: Boolean, default: !1 },
    headerBorder: { type: Boolean, default: !1 }
  },
  setup(e) {
    return (i, a) => (s(), u("section", Nu, [
      e.hideHeader ? x("", !0) : (s(), u("div", {
        key: 0,
        class: L(["vl-panel-header shape-rect", { bordered: e.headerBorder }])
      }, [
        f("span", Yu, k(e.title), 1),
        f("div", Xu, [
          ue(i.$slots, "header-right", {}, () => [
            e.badge ? (s(), be(ga, {
              key: 0,
              tone: e.badgeTone,
              size: "xs"
            }, {
              default: xe(() => [
                lt(k(e.badge), 1)
              ]),
              _: 1
            }, 8, ["tone"])) : x("", !0)
          ], !0)
        ])
      ], 2)),
      ue(i.$slots, "toolbar", {}, void 0, !0),
      e.scrollable ? (s(), be(Bt, {
        key: 1,
        class: "vl-panel-scroll"
      }, {
        default: xe(() => [
          f("div", {
            class: L({ "vl-panel-padded": e.padded })
          }, [
            ue(i.$slots, "default", {}, void 0, !0)
          ], 2)
        ]),
        _: 3
      })) : (s(), u("div", {
        key: 2,
        class: L(["vl-panel-static", { "vl-panel-padded": e.padded }])
      }, [
        ue(i.$slots, "default", {}, void 0, !0)
      ], 2)),
      ue(i.$slots, "footer", {}, void 0, !0)
    ]));
  }
}), Gu = /* @__PURE__ */ he(Ku, [["__scopeId", "data-v-076ef469"]]), Uu = {
  key: 0,
  class: "vl-card-accent shape-rect",
  "aria-hidden": "true"
}, Zu = {
  key: 1,
  class: "vl-card-head"
}, ju = { class: "vl-card-titles" }, qu = {
  key: 0,
  class: "vl-card-title"
}, Ju = {
  key: 1,
  class: "vl-card-sub"
}, Qu = {
  key: 0,
  class: "vl-card-extra"
}, _u = { class: "vl-card-body" }, ed = {
  key: 2,
  class: "vl-card-foot"
}, td = /* @__PURE__ */ fe({
  __name: "VlCard",
  props: {
    title: {},
    subtitle: {},
    surface: { default: "surface" },
    accentSide: { default: "none" },
    accentTone: { default: "primary" },
    bordered: { type: Boolean, default: !0 },
    interactive: { type: Boolean, default: !1 },
    padding: { default: "md" }
  },
  setup(e) {
    return (i, a) => (s(), u("article", {
      class: L(["vl-card shape-rect", [
        `surf-${e.surface}`,
        `acc-${e.accentSide}`,
        `tone-${e.accentTone}`,
        `pad-${e.padding}`,
        { bordered: e.bordered, interactive: e.interactive }
      ]])
    }, [
      e.accentSide !== "none" ? (s(), u("span", Uu)) : x("", !0),
      i.$slots.header || e.title ? (s(), u("header", Zu, [
        ue(i.$slots, "header", {}, () => [
          f("div", ju, [
            e.title ? (s(), u("h3", qu, k(e.title), 1)) : x("", !0),
            e.subtitle ? (s(), u("p", Ju, k(e.subtitle), 1)) : x("", !0)
          ])
        ], !0),
        i.$slots.extra ? (s(), u("div", Qu, [
          ue(i.$slots, "extra", {}, void 0, !0)
        ])) : x("", !0)
      ])) : x("", !0),
      f("div", _u, [
        ue(i.$slots, "default", {}, void 0, !0)
      ]),
      i.$slots.footer ? (s(), u("footer", ed, [
        ue(i.$slots, "footer", {}, void 0, !0)
      ])) : x("", !0)
    ], 2));
  }
}), ad = /* @__PURE__ */ he(td, [["__scopeId", "data-v-c1a63c69"]]), ld = ["aria-expanded"], nd = { class: "vl-accordion-title" }, id = {
  key: 0,
  class: "vl-accordion-count shape-pill"
}, od = { class: "vl-accordion-collapse-inner" }, sd = { class: "vl-accordion-content" }, rd = /* @__PURE__ */ fe({
  __name: "VlAccordion",
  props: {
    modelValue: { type: Boolean, default: void 0 },
    defaultOpen: { type: Boolean, default: !1 },
    title: {},
    count: {},
    icon: {},
    bordered: { type: Boolean, default: !1 },
    surface: { default: "surface" }
  },
  emits: ["update:modelValue"],
  setup(e, { emit: i }) {
    const a = e, t = i, l = M(a.modelValue ?? a.defaultOpen);
    Be(
      () => a.modelValue,
      (n) => {
        typeof n == "boolean" && (l.value = n);
      }
    );
    function o() {
      const n = !l.value;
      l.value = n, t("update:modelValue", n);
    }
    return (n, r) => (s(), u("div", {
      class: L(["vl-accordion shape-rect", [`surf-${e.surface}`, { bordered: e.bordered }]])
    }, [
      f("button", {
        type: "button",
        class: "vl-accordion-head shape-rect",
        "aria-expanded": l.value,
        onClick: o
      }, [
        f("span", {
          class: L(["vl-accordion-chevron", { rotated: l.value }])
        }, [
          Q(re, {
            name: "chevron-right",
            size: 13
          })
        ], 2),
        e.icon ? (s(), be(re, {
          key: 0,
          name: e.icon,
          size: 14,
          class: "vl-accordion-icon"
        }, null, 8, ["name"])) : x("", !0),
        f("span", nd, k(e.title), 1),
        ue(n.$slots, "header-right", {}, () => [
          e.count !== void 0 ? (s(), u("span", id, k(e.count), 1)) : x("", !0)
        ], !0)
      ], 8, ld),
      f("div", {
        class: L(["vl-accordion-collapse", { open: l.value }])
      }, [
        f("div", od, [
          f("div", sd, [
            ue(n.$slots, "default", {}, void 0, !0)
          ])
        ])
      ], 2)
    ], 2));
  }
}), cd = /* @__PURE__ */ he(rd, [["__scopeId", "data-v-48ffb835"]]), ud = { class: "vl-wb-mobile-host shape-rect" }, dd = {
  key: 1,
  class: "vl-wb-shell shape-rect"
}, vd = /* @__PURE__ */ fe({
  __name: "VlWorkbenchShell",
  props: {
    isMobile: { type: Boolean, default: !1 },
    mobileDrawerOpen: { type: Boolean, default: !1 },
    dualMode: { type: Boolean, default: !1 },
    leftVisible: { type: Boolean, default: !0 },
    rightVisible: { type: Boolean, default: !1 },
    leftWidth: { default: 288 },
    rightWidth: { default: 288 },
    dualSideRatio: { default: 0.4 },
    hasLeft: { type: Boolean, default: !0 },
    hasRight: { type: Boolean, default: !0 }
  },
  emits: ["update:mobileDrawerOpen", "update:leftWidth", "update:rightWidth", "update:dualSideRatio"],
  setup(e, { emit: i }) {
    const a = i;
    return (t, l) => e.isMobile ? (s(), be(dl, {
      key: 0,
      open: e.mobileDrawerOpen,
      "onUpdate:open": l[0] || (l[0] = (o) => a("update:mobileDrawerOpen", o))
    }, {
      drawer: xe(() => [
        ue(t.$slots, "mobile-drawer", {}, void 0, !0)
      ]),
      overlay: xe(() => [
        ue(t.$slots, "mobile-overlay", {}, void 0, !0)
      ]),
      default: xe(() => [
        ue(t.$slots, "titlebar", {}, void 0, !0),
        f("div", ud, [
          ue(t.$slots, "center", {}, void 0, !0),
          ue(t.$slots, "mobile-dock", {}, void 0, !0)
        ])
      ]),
      _: 3
    }, 8, ["open"])) : (s(), u("div", dd, [
      ue(t.$slots, "titlebar", {}, void 0, !0),
      Q(ul, {
        "left-visible": e.leftVisible,
        "right-visible": e.rightVisible,
        "left-width": e.leftWidth,
        "right-width": e.rightWidth,
        "dual-mode": e.dualMode,
        "dual-side-ratio": e.dualSideRatio,
        "has-left": e.hasLeft,
        "has-right": e.hasRight,
        "onUpdate:leftWidth": l[1] || (l[1] = (o) => a("update:leftWidth", o)),
        "onUpdate:rightWidth": l[2] || (l[2] = (o) => a("update:rightWidth", o)),
        "onUpdate:dualSideRatio": l[3] || (l[3] = (o) => a("update:dualSideRatio", o))
      }, {
        activity: xe(() => [
          ue(t.$slots, "activity", {}, void 0, !0)
        ]),
        left: xe(() => [
          ue(t.$slots, "left", {}, void 0, !0)
        ]),
        center: xe(() => [
          ue(t.$slots, "center", {}, void 0, !0)
        ]),
        right: xe(() => [
          ue(t.$slots, "right", {}, void 0, !0)
        ]),
        _: 3
      }, 8, ["left-visible", "right-visible", "left-width", "right-width", "dual-mode", "dual-side-ratio", "has-left", "has-right"]),
      ue(t.$slots, "statusbar", {}, void 0, !0)
    ]));
  }
}), fd = /* @__PURE__ */ he(vd, [["__scopeId", "data-v-2591229f"]]), hd = { class: "vl-pull-text" }, md = /* @__PURE__ */ fe({
  __name: "VlPullRefresh",
  props: {
    refreshing: { type: Boolean, default: !1 },
    threshold: { default: 72 },
    maxPull: { default: 118 },
    tone: { default: "primary" },
    pullLabel: {},
    releaseLabel: {},
    refreshingLabel: {},
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["refresh"],
  setup(e, { expose: i, emit: a }) {
    const { messages: t } = Te(), l = ["circle", "cookie-4", "clover-4", "sunny", "flower"], o = e, n = a, r = M(null), c = M(!1), h = M(0);
    let v = 0, m = 0, d = -1, p = !1, b = !1;
    const V = E(() => o.refreshing ? 1 : Math.max(0, Math.min(1, h.value / Math.max(1, o.threshold)))), I = E(() => o.refreshing ? 54 : Math.round(h.value)), D = E(() => !o.refreshing && h.value >= o.threshold), A = E(() => o.refreshing ? o.refreshingLabel ?? t.value.pullRefresh.refreshingLabel : D.value ? o.releaseLabel ?? t.value.pullRefresh.releaseLabel : o.pullLabel ?? t.value.pullRefresh.pullLabel), S = E(() => {
      const Y = V.value * (l.length - 1), B = Math.min(l.length - 2, Math.floor(Y));
      return {
        from: l[B] ?? "circle",
        to: l[B + 1] ?? "flower",
        t: Math.max(0, Math.min(1, Y - B))
      };
    });
    function y() {
      const Y = r.value;
      return Y ? (Y.querySelector(".vl-scroll-viewport") ?? Y).scrollTop <= 1 : !0;
    }
    function $(Y) {
      if (Y <= 0) {
        h.value = 0;
        return;
      }
      const B = o.maxPull * (1 - Math.exp(-Y / (o.maxPull * 1.1)));
      h.value = Math.min(o.maxPull, B);
    }
    function T() {
      const Y = h.value >= o.threshold;
      c.value = !1, h.value = 0, Y && n("refresh");
    }
    function W() {
      typeof window > "u" || (window.removeEventListener("pointermove", J), window.removeEventListener("pointerup", H), window.removeEventListener("pointercancel", H));
    }
    function Z(Y) {
      Y.pointerType !== "touch" && (o.disabled || o.refreshing || Y.button !== 0 || !y() || (c.value = !0, d = Y.pointerId, v = Y.clientX, m = Y.clientY, typeof window < "u" && (window.addEventListener("pointermove", J, { passive: !1 }), window.addEventListener("pointerup", H), window.addEventListener("pointercancel", H))));
    }
    function J(Y) {
      if (!c.value || Y.pointerId !== d) return;
      const B = Y.clientY - m;
      if (B <= 0) {
        h.value = 0;
        return;
      }
      Y.cancelable && B > 6 && Y.preventDefault(), $(B);
    }
    function H(Y) {
      !c.value || Y.pointerId !== d || (W(), d = -1, T());
    }
    function w(Y) {
      if (o.disabled || o.refreshing || Y.touches.length !== 1 || !y()) return;
      const B = Y.touches[0];
      p = !0, b = !1, v = B.clientX, m = B.clientY;
    }
    function P(Y) {
      if (!p || Y.touches.length !== 1) return;
      const B = Y.touches[0], N = B.clientX - v, R = B.clientY - m;
      if (!b) {
        if (Math.abs(N) < 6 && Math.abs(R) < 6) return;
        if (R > 0 && Math.abs(R) >= Math.abs(N) && y())
          b = !0, c.value = !0;
        else {
          p = !1;
          return;
        }
      }
      if (b) {
        if (R <= 0) {
          h.value = 0;
          return;
        }
        Y.cancelable && Y.preventDefault(), Y.stopPropagation(), $(R);
      }
    }
    function F() {
      if (!p) return;
      p = !1;
      const Y = b;
      b = !1, Y && T();
    }
    function G() {
      o.disabled || o.refreshing || n("refresh");
    }
    return Ae(() => {
      W();
    }), i({ triggerRefresh: G }), (Y, B) => (s(), u("div", {
      class: L(["vl-pull-refresh shape-rect", [`t-${e.tone}`, { pulling: c.value, refreshing: e.refreshing }]]),
      onPointerdown: Z,
      onTouchstartPassive: w,
      onTouchmove: P,
      onTouchend: F,
      onTouchcancel: F
    }, [
      f("div", {
        class: L(["vl-pull-indicator-zone", { visible: I.value > 4 || e.refreshing, dragging: c.value }]),
        style: se({ height: `${I.value}px` })
      }, [
        f("div", {
          class: L(["vl-pull-pill shape-pill", { ready: D.value || e.refreshing }])
        }, [
          e.refreshing ? (s(), be(dt, {
            key: 0,
            "auto-morph": ["clover-4", "sunny", "cookie-7", "flower", "soft-burst"],
            "cycle-interval": 680,
            "morph-duration": 480,
            tone: e.tone,
            variant: "solid",
            size: 28,
            class: "vl-pull-spin"
          }, {
            default: xe(() => [
              Q(re, {
                name: "refresh",
                size: 13
              })
            ]),
            _: 1
          }, 8, ["tone"])) : (s(), be(dt, {
            key: 1,
            shape: S.value.from,
            "morph-to": S.value.to,
            "morph-progress": S.value.t,
            "spin-deg": Math.round(V.value * 180),
            tone: e.tone,
            variant: D.value ? "solid" : "soft",
            size: 28
          }, {
            default: xe(() => [
              Q(re, {
                name: "arrow-down",
                size: 12
              })
            ]),
            _: 1
          }, 8, ["shape", "morph-to", "morph-progress", "spin-deg", "tone", "variant"])),
          f("span", hd, k(A.value), 1)
        ], 2)
      ], 6),
      f("div", {
        ref_key: "bodyRef",
        ref: r,
        class: "vl-pull-body"
      }, [
        ue(Y.$slots, "default", {
          pulling: c.value,
          progress: V.value,
          triggerRefresh: G
        }, void 0, !0)
      ], 512)
    ], 34));
  }
}), pd = /* @__PURE__ */ he(md, [["__scopeId", "data-v-735d9e95"]]), gd = ["aria-label"], bd = ["aria-hidden"], yd = /* @__PURE__ */ fe({
  __name: "VlSnapPager",
  props: {
    modelValue: {},
    pages: { default: () => [] },
    direction: {},
    transition: { default: "slide" },
    preload: { type: Boolean, default: !0 },
    ariaLabel: {}
  },
  setup(e) {
    const { messages: i } = Te(), a = e, t = M(null), l = M(a.modelValue ? [a.modelValue] : []), o = M(a.modelValue ? { [a.modelValue]: 0 } : {}), n = M(null), r = M(!1), c = M("a"), h = M(0), v = M(0), m = M(420);
    let d = 0, p = null, b = null;
    function V(w) {
      !w || l.value.includes(w) || (l.value = [...l.value, w]);
    }
    function I() {
      if (!(!a.preload || a.pages.length === 0))
        for (const w of a.pages)
          V(w);
    }
    function D() {
      p && (clearTimeout(p), p = null);
    }
    function A(w, P) {
      if (a.direction) return a.direction;
      const F = a.pages.indexOf(w), G = a.pages.indexOf(P);
      return F !== -1 && G !== -1 && F !== G && F < G ? "prev" : "next";
    }
    function S() {
      const w = t.value;
      if (!w || typeof getComputedStyle != "function") return 0;
      const P = w.clientWidth;
      if (P <= 0) return 0;
      const F = getComputedStyle(w).transform;
      if (!F || F === "none") return 0;
      if (typeof DOMMatrixReadOnly == "function") {
        const Y = new DOMMatrixReadOnly(F).m41;
        return Number.isFinite(Y) ? Y / P * 100 : 0;
      }
      const G = F.match(/^matrix\(([^)]+)\)$/);
      if (G && G[1]) {
        const Y = G[1].split(","), B = Number.parseFloat(Y[4] ?? "0");
        return Number.isFinite(B) ? B / P * 100 : 0;
      }
      return 0;
    }
    function y(w) {
      w === d && (D(), r.value = !1, n.value = null, h.value = 0, v.value = 0, o.value = a.modelValue ? { [a.modelValue]: 0 } : {});
    }
    function $(w) {
      if (r.value) {
        if (a.transition === "fade") {
          w.animationName.includes(`fade-in-${c.value}`) && y(d);
          return;
        }
        w.target === t.value && (!w.animationName.includes(`kf-${c.value}`) && !w.animationName.includes(`track-${c.value}`) || y(d));
      }
    }
    Be(
      () => a.pages,
      () => {
        a.preload && I();
      },
      { deep: !0 }
    ), Be(
      () => a.modelValue,
      (w, P) => {
        if (V(w), !P || w === P) return;
        V(P);
        const F = ++d;
        if (D(), typeof window < "u" && typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          y(F);
          return;
        }
        if (a.transition === "fade") {
          n.value = P, o.value = { [P]: 0, [w]: 0 }, c.value = c.value === "a" ? "b" : "a", r.value = !0, p = setTimeout(() => {
            y(F);
          }, 440);
          return;
        }
        n.value = null;
        const Y = A(w, P), B = r.value ? S() : 0, N = {};
        if (r.value)
          for (const [U, O] of Object.entries(o.value)) {
            const q = B + O * 100;
            q + 100 > 0.5 && q < 99.5 && (N[U] = O);
          }
        Object.keys(N).length === 0 && (N[P] = 0);
        let R = N[w];
        if (R === void 0) {
          const U = Object.values(N);
          Y === "next" ? R = Math.max(...U) + 1 : R = Math.min(...U) - 1, N[w] = R;
        }
        const j = -R * 100;
        if (o.value = N, Math.abs(j - B) < 0.05) {
          y(F);
          return;
        }
        h.value = B, v.value = j, c.value = c.value === "a" ? "b" : "a", r.value = !0;
        const ve = Math.abs(j - B) / 100, de = Math.round(Math.min(500, Math.max(240, 420 * Math.pow(ve, 0.45))));
        m.value = de, p = setTimeout(() => {
          y(F);
        }, de + 80);
      }
    );
    function T(w) {
      return a.transition === "fade" ? r.value ? w === a.modelValue ? `is-slot-anchor is-fade-kf-enter-${c.value}` : w === n.value ? `is-slot-overlay is-leaving is-fade-kf-leave-${c.value}` : "is-parked" : w === a.modelValue ? "is-slot-anchor" : "is-parked" : o.value[w] === void 0 ? "is-parked" : w === a.modelValue ? "is-slot-anchor" : "is-slot-overlay is-leaving";
    }
    function W(w) {
      if (a.transition === "fade") return;
      const P = o.value[w];
      if (!(P === void 0 || P === 0))
        return {
          transform: `translate3d(${P * 100}%, 0, 0)`
        };
    }
    function Z(w) {
      return w === a.modelValue ? !1 : a.transition === "fade" ? !(r.value && w === n.value) : o.value[w] === void 0;
    }
    const J = E(() => !r.value || a.transition === "fade" ? {} : {
      "--vl-pager-from": `${h.value.toFixed(3)}%`,
      "--vl-pager-to": `${v.value.toFixed(3)}%`,
      "--vl-pager-kf-ms": `${m.value}ms`
    }), H = E(() => {
      if (!(!r.value || a.transition === "fade"))
        return `is-driving-kf-${c.value}`;
    });
    return Ie(() => {
      V(a.modelValue), o.value[a.modelValue] || (o.value = { [a.modelValue]: 0 }), a.preload && a.pages.length > 0 && (b = setTimeout(() => {
        b = null, I();
      }, 150));
    }), Ae(() => {
      d++, D(), b && (clearTimeout(b), b = null);
    }), (w, P) => (s(), u("div", {
      class: "vl-snap-pager",
      role: "region",
      "aria-label": e.ariaLabel ?? g(i).snapPager.ariaLabel
    }, [
      f("div", {
        ref_key: "trackRef",
        ref: t,
        class: L(["vl-pager-track", H.value]),
        style: se(J.value),
        onAnimationend: $
      }, [
        (s(!0), u(ce, null, ke(l.value, (F) => (s(), u("div", {
          key: F,
          class: L(["vl-snap-page", T(F)]),
          style: se(W(F)),
          "aria-hidden": Z(F) ? "true" : void 0
        }, [
          ue(w.$slots, "default", {
            pageId: F,
            active: F === e.modelValue
          }, void 0, !0)
        ], 14, bd))), 128))
      ], 38)
    ], 8, gd));
  }
}), wd = /* @__PURE__ */ he(yd, [["__scopeId", "data-v-54f7972c"]]), kd = ["aria-label"], xd = {
  class: "vl-handle-zone",
  "aria-hidden": "true"
}, $d = { class: "vl-dock-bar-row" }, Md = { class: "vl-dock-left" }, Sd = { class: "vl-dock-title" }, Cd = {
  key: 0,
  class: "vl-dock-badge shape-pill"
}, Ld = { class: "vl-dock-right" }, ra = 6, Td = /* @__PURE__ */ fe({
  __name: "VlDockSheet",
  props: {
    detent: { default: "docked" },
    dockHeight: { default: 58 },
    peekHeight: { default: 46 },
    navHeight: {},
    dockMargin: { default: 12 },
    halfRatio: { default: 0.58 },
    fullRatio: { default: 0.88 },
    floating: { type: Boolean, default: !0 },
    contained: { type: Boolean, default: !1 },
    title: {},
    badge: {},
    icon: { default: "comment" },
    ariaLabel: {},
    navItems: {},
    activeNav: {}
  },
  emits: ["update:detent", "update:activeNav", "nav-select", "morph-state"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(760), n = M(390), r = M(null), c = M(null), h = M(!1), v = M(!1), m = M({ x: 0, y: 0, dragging: !1 }), d = M(null);
    let p = 0, b = t.dockHeight, V = 0, I = 0, D = 0, A = !1, S = null, y = 0, $ = 0, T = 0, W = !1, Z = !1;
    const J = E(() => !!(t.navItems && t.navItems.length > 0)), H = E(() => typeof t.navHeight == "number" && t.navHeight > 0 ? t.navHeight : t.floating ? Math.round(Math.min(66, Math.max(58, n.value * 0.152))) : 58), w = E(() => J.value ? t.floating ? t.peekHeight + H.value + ra + 2 : t.peekHeight + H.value + 1 : t.dockHeight), P = E(() => t.floating ? J.value ? Math.round(H.value / 2 + ra + 1) : t.dockHeight / 2 : 0);
    function F() {
      var z;
      const C = (z = r.value) == null ? void 0 : z.parentElement;
      C && C.clientHeight > 0 ? (o.value = C.clientHeight, C.clientWidth > 0 && (n.value = C.clientWidth)) : typeof window < "u" && (o.value = Math.max(360, window.innerHeight - 50), n.value = window.innerWidth || 390);
    }
    const G = E(
      () => Math.max(w.value + 180, Math.round(o.value * t.fullRatio))
    ), Y = E(
      () => Math.max(w.value + 120, Math.round(o.value * t.halfRatio))
    );
    function B(C) {
      return C === "docked" ? w.value : C === "half" ? Y.value : G.value;
    }
    const N = E(() => h.value && d.value !== null ? d.value : B(t.detent)), R = E(() => {
      const C = Math.max(1, G.value - w.value);
      return Math.max(0, Math.min(1, (N.value - w.value) / C));
    }), j = E(() => Math.max(0, Math.min(1, R.value / 0.35))), ve = E(() => t.detent !== "docked"), de = E(
      () => t.floating ? Math.min(380, Math.max(220, n.value - t.dockMargin * 2)) : n.value
    ), U = E(
      () => t.floating ? Math.max(t.dockMargin, (n.value - de.value) / 2) : 0
    ), O = E(
      () => t.floating ? Math.round((1 - j.value) * U.value * 10) / 10 : 0
    ), q = E(
      () => t.floating ? Math.round((1 - j.value) * t.dockMargin * 10) / 10 : 0
    ), ee = E(
      () => t.floating ? Math.round((1 - j.value) * P.value * 10) / 10 : 0
    ), pe = E(() => {
      const C = j.value, z = t.floating ? C : 1, le = t.floating ? 1 - C : 0, ne = Math.round(N.value), me = O.value, Ve = q.value, Oe = ee.value, He = J.value && t.floating && !ve.value && !h.value && (v.value || m.value.dragging || m.value.x !== 0 || m.value.y !== 0), _e = v.value || m.value.dragging ? 1.03 : 1, Ne = He ? `translate3d(${m.value.x}px, ${m.value.y}px, 0) scale(${_e})` : void 0;
      return t.contained ? {
        height: `${ne}px`,
        left: `${me}px`,
        right: `${me}px`,
        bottom: `${Ve}px`,
        paddingBottom: "0px",
        borderRadius: `${Oe}px`,
        ...Ne ? { transform: Ne } : {}
      } : {
        height: `calc(${ne}px + ${z.toFixed(3)} * var(--vl-safe-bottom, env(safe-area-inset-bottom, 0px)))`,
        left: `${me}px`,
        right: `${me}px`,
        bottom: `calc(${Ve}px + ${le.toFixed(3)} * var(--vl-safe-bottom, env(safe-area-inset-bottom, 0px)))`,
        paddingBottom: `calc(${z.toFixed(3)} * var(--vl-safe-bottom, env(safe-area-inset-bottom, 0px)))`,
        borderRadius: `${Oe}px`,
        ...Ne ? { transform: Ne } : {}
      };
    }), Pe = E(() => {
      const C = t.floating ? Math.round((ra + j.value * U.value) * 10) / 10 : 0;
      return {
        "--dock-capsule-height": `${H.value}px`,
        paddingLeft: `${C}px`,
        paddingRight: `${C}px`
      };
    });
    Be(
      [N, R, j, O, ee, h, () => t.detent],
      () => {
        l("morph-state", {
          detent: t.detent,
          height: Math.round(N.value),
          expandRatio: Math.round(R.value * 1e3) / 1e3,
          morphFactor: Math.round(j.value * 1e3) / 1e3,
          inset: O.value,
          radius: ee.value,
          isDragging: h.value
        });
      },
      { immediate: !0 }
    );
    function ye(C) {
      const z = w.value, le = G.value;
      return C < z ? z - (z - C) * 0.15 : C > le ? le + (C - le) * 0.15 : C;
    }
    function Me(C) {
      l("update:detent", C);
    }
    wt(
      E(() => !t.contained && t.detent !== "docked"),
      () => (Me("docked"), !0),
      200
    );
    function te(C) {
      l("update:activeNav", C), l("nav-select", C), t.detent !== "docked" && Me("docked");
    }
    function K(C) {
      var le;
      if (C.button !== 0 || typeof window > "u") return;
      F(), h.value = !0, A = !1, p = C.clientY, V = C.clientY, I = typeof performance < "u" ? performance.now() : Date.now(), D = 0, b = B(t.detent), d.value = b;
      const z = C.currentTarget;
      (le = z == null ? void 0 : z.setPointerCapture) == null || le.call(z, C.pointerId), window.addEventListener("pointermove", ae, { passive: !1 }), window.addEventListener("pointerup", Ce), window.addEventListener("pointercancel", Ce);
    }
    function ae(C) {
      if (!h.value) return;
      const z = C.clientY - p;
      Math.abs(z) > 6 && (A = !0), C.cancelable && C.preventDefault();
      const le = typeof performance < "u" ? performance.now() : Date.now(), ne = Math.max(1, le - I);
      D = (C.clientY - V) / ne, V = C.clientY, I = le, d.value = ye(b - z);
    }
    function $e() {
      typeof window > "u" || (window.removeEventListener("pointermove", ae), window.removeEventListener("pointerup", Ce), window.removeEventListener("pointercancel", Ce));
    }
    function Ce() {
      if (!h.value) return;
      const C = d.value ?? b;
      if (h.value = !1, d.value = null, $e(), !A) return;
      if (D < -0.35) {
        Me(t.detent === "docked" ? "half" : "full");
        return;
      }
      if (D > 0.38) {
        Me(t.detent === "full" ? "half" : "docked");
        return;
      }
      const z = C - b, le = Math.max(80, G.value - Y.value);
      if (t.detent === "half" && z > Math.min(72, le * 0.28)) {
        Me("full");
        return;
      }
      const ne = [
        { detent: "full", dist: Math.abs(C - G.value) },
        { detent: "half", dist: Math.abs(C - Y.value) },
        { detent: "docked", dist: Math.abs(C - w.value) }
      ];
      ne.sort((Ve, Oe) => Ve.dist - Oe.dist);
      const me = ne[0];
      me && Me(me.detent);
    }
    function Ye(C) {
      if (t.detent === "docked" || C.touches.length !== 1) return;
      const z = C.target;
      if (z != null && z.closest("input, textarea, select, [data-no-sheet-drag], .vl-slider, .vl-clock-svg, .vl-calendar")) {
        Z = !0;
        return;
      }
      const le = C.touches[0];
      y = le.clientX, $ = le.clientY, T = typeof performance < "u" ? performance.now() : Date.now(), W = !1, Z = !1;
    }
    function Ze(C) {
      var Oe;
      if (t.detent === "docked" || C.touches.length !== 1 || Z) return;
      const z = C.touches[0], le = z.clientX - y, ne = z.clientY - $;
      if (!W) {
        if (Math.hypot(le, ne) < 6) return;
        if (Math.abs(le) > Math.abs(ne)) {
          Z = !0;
          return;
        }
        const He = (Oe = c.value) == null ? void 0 : Oe.getViewport(), _e = C.target, Ne = _e == null ? void 0 : _e.closest(".csa-viewport"), St = !!Ne && Ne !== He && Ne.scrollHeight > Ne.clientHeight + 2 && Ne.scrollTop > 1, vt = !!Ne && Ne !== He && Ne.scrollHeight > Ne.clientHeight + 2 && Ne.scrollTop + Ne.clientHeight < Ne.scrollHeight - 2, ct = (!He || He.scrollTop <= 1) && !St, Ct = (!He || He.scrollTop + He.clientHeight >= He.scrollHeight - 2) && !vt, Et = ne > 0 && ct, _t = ne < 0 && Ct && t.detent !== "full";
        if (Et || _t) {
          W = !0, F(), h.value = !0, A = !0;
          const Rt = $ + Math.sign(ne) * Math.min(6, Math.abs(ne));
          p = Rt, V = z.clientY, I = T, D = 0, b = B(t.detent), d.value = ye(b - (z.clientY - Rt));
        } else {
          Z = !0;
          return;
        }
      }
      C.cancelable && C.preventDefault();
      const me = typeof performance < "u" ? performance.now() : Date.now(), Ve = Math.max(1, me - I);
      D = (z.clientY - V) / Ve, V = z.clientY, I = me, d.value = ye(b - (z.clientY - p));
    }
    function We() {
      if (!W) {
        Z = !1;
        return;
      }
      W = !1, Z = !1, Ce();
    }
    function Ge() {
      if (A) {
        A = !1;
        return;
      }
      Me(t.detent === "docked" ? "half" : "docked");
    }
    function X(C) {
      C.stopPropagation(), t.detent === "full" ? Me("docked") : t.detent === "half" ? Me("full") : Me("half");
    }
    return Ie(() => {
      var z;
      F();
      const C = (z = r.value) == null ? void 0 : z.parentElement;
      typeof ResizeObserver < "u" && C && (S = new ResizeObserver(F), S.observe(C));
    }), Ae(() => {
      S == null || S.disconnect(), $e();
    }), (C, z) => {
      var le;
      return s(), u(ce, null, [
        f("div", {
          class: L(["vl-dock-sheet-scrim", { active: R.value > 0.02, dragging: h.value, standalone: !J.value }]),
          style: se({ opacity: R.value * 0.36 }),
          onClick: z[0] || (z[0] = (ne) => Me("docked"))
        }, null, 6),
        f("section", {
          ref_key: "sheetRef",
          ref: r,
          class: L(["vl-dock-sheet", {
            dragging: h.value,
            expanded: ve.value,
            unified: J.value,
            standalone: !J.value,
            flush: !e.floating,
            "nav-pressed": v.value,
            "nav-dragging": m.value.dragging && !ve.value
          }]),
          style: se(pe.value),
          "aria-label": e.ariaLabel ?? g(a).dockSheet.ariaLabel
        }, [
          f("div", {
            class: "vl-dock-header",
            style: se({
              height: `${J.value ? e.peekHeight : e.dockHeight}px`,
              minHeight: `${J.value ? e.peekHeight : e.dockHeight}px`
            }),
            onPointerdown: K,
            onClick: Ge
          }, [
            f("div", xd, [
              f("span", {
                class: L(["vl-sheet-handle", { active: h.value, unified: J.value }])
              }, null, 2)
            ]),
            f("div", $d, [
              f("div", Md, [
                ue(C.$slots, "dock-left", {}, () => [
                  f("span", {
                    class: L(["vl-dock-icon", { active: ve.value, "is-circle": J.value }])
                  }, [
                    Q(re, {
                      name: e.icon,
                      size: J.value ? 15 : 14
                    }, null, 8, ["name", "size"])
                  ], 2),
                  f("span", Sd, k(e.title ?? g(a).dockSheet.defaultTitle), 1),
                  e.badge ? (s(), u("span", Cd, k(e.badge), 1)) : x("", !0)
                ], !0)
              ]),
              f("div", Ld, [
                ue(C.$slots, "dock-right", {}, void 0, !0),
                Q(yt, {
                  size: "xs",
                  shape: "pill",
                  variant: ve.value ? "primary" : "neutral",
                  class: L(["vl-dock-action-pill", { expanded: ve.value }]),
                  title: e.detent === "docked" ? g(a).dockSheet.expandTitle : e.detent === "half" ? g(a).dockSheet.fullTitle : g(a).dockSheet.collapseTitle,
                  onPointerdown: z[1] || (z[1] = Fe(() => {
                  }, ["stop"])),
                  onClick: X
                }, {
                  default: xe(() => [
                    lt(k(e.detent === "docked" ? g(a).dockSheet.expandPill : e.detent === "half" ? g(a).dockSheet.fullPill : g(a).dockSheet.collapsePill), 1)
                  ]),
                  _: 1
                }, 8, ["variant", "class", "title"])
              ])
            ])
          ], 36),
          f("div", {
            class: L(["vl-dock-body-wrap", { collapsed: !ve.value && !h.value && R.value <= 0.01 }]),
            onTouchstartPassive: Ye,
            onTouchmove: Ze,
            onTouchend: We,
            onTouchcancel: We
          }, [
            Q(Bt, {
              ref_key: "scrollAreaRef",
              ref: c,
              class: "vl-dock-scroll",
              style: se({ opacity: j.value })
            }, {
              default: xe(() => [
                ue(C.$slots, "default", {}, void 0, !0)
              ]),
              _: 3
            }, 8, ["style"])
          ], 34),
          J.value ? (s(), u("div", {
            key: 0,
            class: L(["vl-dock-nav-slot", { flush: !e.floating }]),
            style: se(Pe.value)
          }, [
            Q(cl, {
              embedded: "",
              "model-value": e.activeNav ?? ((le = e.navItems[0]) == null ? void 0 : le.id) ?? "",
              items: e.navItems,
              variant: e.floating ? "capsule" : "bar",
              "aria-label": g(a).dockSheet.bottomNavAria,
              "onUpdate:modelValue": te,
              onPressChange: z[2] || (z[2] = (ne) => v.value = ne),
              onDragFollow: z[3] || (z[3] = (ne) => m.value = ne)
            }, null, 8, ["model-value", "items", "variant", "aria-label"])
          ], 6)) : x("", !0)
        ], 14, kd)
      ], 64);
    };
  }
}), Pd = /* @__PURE__ */ he(Td, [["__scopeId", "data-v-b04912d5"]]), Vd = ["aria-label"], Ad = {
  key: 0,
  class: "vl-sheet-handle-row"
}, Bd = { class: "vl-sheet-title-row" }, Ed = { class: "vl-sheet-title-left" }, zd = { class: "vl-sheet-title" }, Dd = { class: "vl-sheet-title-right" }, Id = ["aria-label"], Hd = /* @__PURE__ */ fe({
  __name: "VlSheet",
  props: {
    open: { type: Boolean },
    title: { default: "" },
    placement: { default: "bottom" },
    maxHeight: { default: "88dvh" },
    maxWidth: { default: "640px" },
    width: { default: "360px" },
    expandable: { type: Boolean, default: !1 },
    detent: { default: "half" },
    halfRatio: { default: 0.56 },
    fullRatio: { default: 0.9 },
    contained: { type: Boolean, default: !1 },
    closeOnBackdrop: { type: Boolean, default: !0 },
    accentTone: { default: "primary" }
  },
  emits: ["update:open", "update:detent", "close", "closed"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = typeof window < "u", l = e, o = i, n = M(null), r = M(null), c = M(!1), h = M(!1), v = M(0), m = M(0), d = M(l.detent), p = M(null), b = M(l.expandable && l.detent === "half"), V = M(typeof window < "u" && window.innerHeight || 800);
    let I = 0, D = 0, A = 0, S = 0, y = 0, $ = 0, T = 0, W = 0, Z = "half", J = 0, H = 0, w = 0, P = !1, F = !1, G = null, Y = null, B = null, N = null;
    const R = E(() => l.expandable && l.placement === "bottom"), j = E(() => Math.round(V.value * l.halfRatio)), ve = E(
      () => Math.max(j.value + 80, Math.round(V.value * l.fullRatio))
    ), de = E(() => Math.max(0, ve.value - j.value));
    function U(_) {
      return _ === "full" ? 0 : de.value;
    }
    function O() {
      return R.value ? `translate3d(0, ${U(d.value)}px, 0)` : "translate3d(0, 0, 0)";
    }
    function q() {
      return l.placement === "left" ? "translate3d(-100%, 0, 0)" : l.placement === "right" ? "translate3d(100%, 0, 0)" : R.value ? `translate3d(0, ${ve.value}px, 0)` : "translate3d(0, 100%, 0)";
    }
    function ee() {
      var _;
      if (l.contained) {
        const ge = (_ = n.value) == null ? void 0 : _.parentElement;
        if (ge && ge.clientHeight > 0) {
          V.value = ge.clientHeight;
          return;
        }
      }
      typeof window < "u" && window.innerHeight > 0 && (V.value = window.innerHeight);
    }
    function pe() {
      N !== null && typeof window < "u" && (window.clearTimeout(N), N = null);
    }
    function Pe(_) {
      pe(), R.value && (typeof window < "u" ? N = window.setTimeout(() => {
        N = null, b.value = d.value === "half";
      }, 390) : b.value = _ === "half");
    }
    function ye(_) {
      d.value !== _ && (d.value = _, o("update:detent", _)), R.value && Pe(_);
    }
    function Me() {
      te(), p.value = null, m.value = 0, ye(d.value === "full" ? "half" : "full");
    }
    Be(
      () => l.detent,
      (_) => {
        const ge = d.value;
        d.value = _, ge !== _ && l.open && R.value ? Pe(_) : l.open || (b.value = l.expandable && _ === "half");
      }
    );
    function te() {
      B !== null && typeof cancelAnimationFrame == "function" && (cancelAnimationFrame(B), B = null);
    }
    function K() {
      Y == null || Y(), Y = null;
    }
    function ae() {
      o("update:open", !1), o("close");
    }
    wt(
      E(() => l.open && !l.contained),
      () => (ae(), !0),
      250
    ), Be(
      () => l.open,
      (_) => {
        _ && (ee(), te(), pe(), d.value = l.detent, b.value = l.expandable && l.detent === "half", p.value = null, h.value = !1, G = null, c.value = !1, v.value = 0, m.value = 0);
      }
    );
    const $e = E(() => R.value ? p.value !== null && (c.value || h.value || B !== null) ? p.value : U(d.value) : 0), Ce = E(() => {
      const _ = {};
      return l.placement === "bottom" ? (l.expandable ? (_.height = `${ve.value}px`, _.maxHeight = `${ve.value}px`, _.transform = `translate3d(0, ${Math.round($e.value)}px, 0)`, c.value && (_.transition = "none")) : (_.maxHeight = l.maxHeight, m.value > 0 && (c.value || h.value || B !== null) && (_.transform = `translate3d(0, ${m.value}px, 0)`, c.value && (_.transition = "none"))), _["--vl-sheet-max-w"] = l.maxWidth) : (_.width = l.width, v.value !== 0 && (c.value || h.value || B !== null) && (_.transform = `translate3d(${v.value}px, 0, 0)`, c.value && (_.transition = "none"))), _;
    }), Ye = E(() => {
      if (R.value && b.value)
        return {
          paddingBottom: `${24 + de.value}px`
        };
    }), Ze = E(() => {
      if (R.value)
        return {
          transform: `translate3d(0, ${Math.round(-$e.value)}px, 0)`,
          ...c.value ? { transition: "none" } : {}
        };
    }), We = E(() => {
      var ze, Xe;
      if (!c.value) return;
      if (R.value) {
        const ft = Math.max(0, $e.value - de.value);
        return ft <= 0 ? void 0 : { opacity: Math.max(0.05, 1 - ft / Math.max(1, j.value)), transition: "none" };
      }
      const _ = l.placement === "bottom" ? ((ze = n.value) == null ? void 0 : ze.offsetHeight) || 420 : ((Xe = n.value) == null ? void 0 : Xe.offsetWidth) || 360, ge = l.placement === "bottom" ? m.value : Math.abs(v.value);
      return ge <= 0 ? void 0 : {
        opacity: Math.max(0.05, 1 - ge / Math.max(1, _)),
        transition: "none"
      };
    });
    function Ge(_) {
      K();
      const ge = _;
      ge.style.transition = "none", ge.style.transform = q();
    }
    function X(_, ge) {
      const Se = _;
      ee();
      const ze = O(), Xe = l.placement === "bottom" ? R.value ? ve.value - U(d.value) : Se.offsetHeight || 420 : Se.offsetWidth || 360, ft = Math.round(Math.min(460, Math.max(360, 310 + Xe * 0.16)));
      Se.offsetHeight;
      let ut = !1, st = null;
      const at = () => {
        ut || (ut = !0, K(), ge());
      }, ht = (ea) => {
        ea.target === Se && ea.propertyName === "transform" && at();
      }, Qe = window.setTimeout(at, ft + 100);
      Se.addEventListener("transitionend", ht), Y = () => {
        st !== null && typeof cancelAnimationFrame == "function" && (cancelAnimationFrame(st), st = null), window.clearTimeout(Qe), Se.removeEventListener("transitionend", ht);
      };
      const Lt = () => {
        st = null, !ut && (Se.style.transition = `transform ${ft}ms cubic-bezier(0.26, 0.68, 0.28, 1)`, Se.style.transform = ze);
      };
      typeof requestAnimationFrame == "function" ? st = requestAnimationFrame(() => {
        Se.offsetHeight, Lt();
      }) : Lt();
    }
    function C(_) {
      K();
      const ge = _;
      ge.style.transition = "", ge.style.transform = R.value ? O() : "";
    }
    function z(_) {
      K();
      const ge = _;
      ge.style.transition = "none", G ? ge.style.transform = G.axis === "Y" ? `translate3d(0, ${G.px}px, 0)` : `translate3d(${G.px}px, 0, 0)` : ge.style.transform = O();
    }
    function le(_, ge) {
      const Se = _, ze = l.placement === "bottom" ? Se.offsetHeight || 420 : Se.offsetWidth || 360, Xe = G ? Math.abs(G.px) : R.value ? U(d.value) : 0, ft = Math.max(0.25, Math.min(1, 1 - Xe / Math.max(1, ze))), ut = Math.round(Math.max(260, (310 + ze * 0.15) * ft));
      Se.offsetHeight;
      let st = !1;
      const at = () => {
        st || (st = !0, K(), ge());
      }, ht = (Lt) => {
        Lt.target === Se && Lt.propertyName === "transform" && at();
      }, Qe = window.setTimeout(at, ut + 80);
      Se.addEventListener("transitionend", ht), Y = () => {
        window.clearTimeout(Qe), Se.removeEventListener("transitionend", ht);
      }, Se.style.transition = `transform ${ut}ms cubic-bezier(0.32, 0.08, 0.24, 1)`, Se.style.transform = q();
    }
    function ne() {
      K(), te(), pe(), h.value = !1, G = null, v.value = 0, m.value = 0, p.value = null, o("closed");
    }
    function me() {
      K();
    }
    function Ve(_) {
      const ge = W + _;
      ge < 0 ? p.value = Math.round(Math.max(-24, ge * 0.15)) : p.value = Math.round(ge), m.value = 0;
    }
    function Oe() {
      c.value = !1, te(), typeof requestAnimationFrame == "function" ? B = requestAnimationFrame(() => {
        B = null, p.value = null, v.value = 0, m.value = 0;
      }) : (p.value = null, v.value = 0, m.value = 0);
    }
    function He() {
      const _ = de.value, ge = j.value, Se = p.value ?? W, ze = Math.max(0, Se - _);
      if (ze > 0 && (T > 0.42 || ze > Math.min(140, ge * 0.24))) {
        G = { axis: "Y", px: Se }, h.value = !0, c.value = !1, p.value = null, ae();
        return;
      }
      let Xe;
      Z === "full" && ze === 0 && T > 0.7 && Se > _ - 40 ? Xe = "half" : T < -0.35 ? Xe = "full" : T > 0.35 ? Xe = "half" : Z === "half" && _ - Se > Math.min(72, _ * 0.28) && T <= 0.1 ? Xe = "full" : Xe = Se <= _ / 2 ? "full" : "half", ye(Xe), Oe();
    }
    function _e(_) {
      _.button !== 0 || typeof window > "u" || (te(), pe(), ee(), c.value = !0, I = _.clientX, D = _.clientY, A = _.clientX, S = _.clientY, y = typeof performance < "u" ? performance.now() : Date.now(), $ = 0, T = 0, v.value = 0, m.value = 0, Z = d.value, W = U(Z), R.value && (p.value = W), window.addEventListener("pointermove", Ne, { passive: !1 }), window.addEventListener("pointerup", ct), window.addEventListener("pointercancel", ct));
    }
    function Ne(_) {
      if (!c.value) return;
      _.cancelable && _.preventDefault();
      const ge = typeof performance < "u" ? performance.now() : Date.now(), Se = Math.max(1, ge - y);
      if (l.placement === "bottom") {
        const ze = _.clientY - D;
        T = (_.clientY - S) / Se, R.value ? Ve(ze) : m.value = Math.max(0, ze);
      } else if (l.placement === "left") {
        const ze = Math.min(0, _.clientX - I);
        $ = (_.clientX - A) / Se, v.value = ze;
      } else {
        const ze = Math.max(0, _.clientX - I);
        $ = (_.clientX - A) / Se, v.value = ze;
      }
      A = _.clientX, S = _.clientY, y = ge;
    }
    function St() {
      typeof window > "u" || (window.removeEventListener("pointermove", Ne), window.removeEventListener("pointerup", ct), window.removeEventListener("pointercancel", ct));
    }
    function vt() {
      var ze, Xe;
      const _ = ((ze = n.value) == null ? void 0 : ze.offsetHeight) || 420, ge = ((Xe = n.value) == null ? void 0 : Xe.offsetWidth) || 360;
      let Se = !1;
      if (l.placement === "bottom" ? Se = T > 0.42 || m.value > Math.min(160, _ * 0.26) : l.placement === "left" ? Se = $ < -0.42 || Math.abs(v.value) > Math.min(160, ge * 0.3) : Se = $ > 0.42 || v.value > Math.min(160, ge * 0.3), Se) {
        G = l.placement === "bottom" ? { axis: "Y", px: m.value } : { axis: "X", px: v.value }, h.value = !0, c.value = !1, ae();
        return;
      }
      Oe();
    }
    function ct() {
      if (c.value) {
        if (St(), R.value) {
          He();
          return;
        }
        vt();
      }
    }
    function Ct(_) {
      if (l.placement !== "bottom" || _.touches.length !== 1) return;
      const ge = _.target;
      if (ge != null && ge.closest("input, textarea, select, [data-no-sheet-drag], .vl-slider, .vl-clock-svg, .vl-calendar")) {
        F = !0;
        return;
      }
      const Se = _.touches[0];
      J = Se.clientX, H = Se.clientY, w = typeof performance < "u" ? performance.now() : Date.now(), P = !1, F = !1;
    }
    function Et(_) {
      var st;
      if (l.placement !== "bottom" || _.touches.length !== 1 || F) return;
      const ge = _.touches[0], Se = ge.clientX - J, ze = ge.clientY - H;
      if (!P) {
        if (Math.hypot(Se, ze) < 8) return;
        if (Math.abs(Se) > Math.abs(ze)) {
          F = !0;
          return;
        }
        const at = (st = r.value) == null ? void 0 : st.getViewport(), ht = _.target, Qe = ht == null ? void 0 : ht.closest(".csa-viewport"), Lt = !!Qe && Qe !== at && Qe.scrollHeight > Qe.clientHeight + 2 && Qe.scrollTop > 1, ea = !!Qe && Qe !== at && Qe.scrollHeight > Qe.clientHeight + 2 && Qe.scrollTop + Qe.clientHeight < Qe.scrollHeight - 2, fl = (!at || at.scrollTop <= 1) && !Lt, hl = (!at || at.scrollTop + at.clientHeight >= at.scrollHeight - 2) && !ea, ml = ze > 0 && fl, pl = ze < 0 && hl && l.expandable && d.value === "half";
        if (ml || pl)
          te(), pe(), ee(), P = !0, c.value = !0, D = H + Math.sign(ze) * Math.min(8, Math.abs(ze)), S = ge.clientY, y = w, T = 0, m.value = 0, Z = d.value, W = U(Z), R.value && (p.value = W);
        else {
          F = !0;
          return;
        }
      }
      _.cancelable && _.preventDefault();
      const Xe = typeof performance < "u" ? performance.now() : Date.now(), ft = Math.max(1, Xe - y);
      T = (ge.clientY - S) / ft, S = ge.clientY, y = Xe;
      const ut = ge.clientY - D;
      R.value ? Ve(ut) : m.value = Math.max(0, ut);
    }
    function _t() {
      if (!P) {
        F = !1;
        return;
      }
      P = !1, F = !1, R.value ? He() : vt();
    }
    function Rt(_) {
      _.key === "Escape" && l.open && ae();
    }
    return Ie(() => {
      ee(), typeof window < "u" && (window.addEventListener("keydown", Rt), window.addEventListener("resize", ee, { passive: !0 }));
    }), Ae(() => {
      K(), te(), pe(), St(), typeof window < "u" && (window.removeEventListener("keydown", Rt), window.removeEventListener("resize", ee));
    }), (_, ge) => (s(), be(Mt, {
      to: "body",
      disabled: e.contained || !t
    }, [
      Q(Je, { name: "sheet-backdrop" }, {
        default: xe(() => [
          e.open ? (s(), u("div", {
            key: 0,
            class: L(["vl-sheet-backdrop shape-rect", { contained: e.contained }]),
            style: se(We.value),
            onClick: ge[0] || (ge[0] = (Se) => e.closeOnBackdrop && ae())
          }, null, 6)) : x("", !0)
        ]),
        _: 1
      }),
      Q(Je, {
        css: !1,
        onBeforeEnter: Ge,
        onEnter: X,
        onAfterEnter: C,
        onEnterCancelled: me,
        onBeforeLeave: z,
        onLeave: le,
        onAfterLeave: ne,
        onLeaveCancelled: me
      }, {
        default: xe(() => [
          e.open ? (s(), u("section", {
            key: 0,
            ref_key: "sheetRef",
            ref: n,
            class: L(["vl-sheet shape-rect", [`place-${e.placement}`, `t-${e.accentTone}`, { contained: e.contained, expandable: e.expandable, dragging: c.value }]]),
            style: se(Ce.value),
            role: "dialog",
            "aria-modal": "true",
            "aria-label": e.title
          }, [
            f("div", {
              class: "vl-sheet-head shape-rect",
              onPointerdown: _e
            }, [
              e.placement === "bottom" ? (s(), u("div", Ad, [
                f("span", {
                  class: L(["vl-sheet-handle shape-pill", { active: c.value }])
                }, null, 2)
              ])) : x("", !0),
              f("div", Bd, [
                f("div", Ed, [
                  ge[3] || (ge[3] = f("span", { class: "vl-sheet-accent shape-rect" }, null, -1)),
                  f("h2", zd, k(e.title), 1)
                ]),
                f("div", Dd, [
                  ue(_.$slots, "header-extra", {}, void 0, !0),
                  e.expandable && e.placement === "bottom" ? (s(), u("button", {
                    key: 0,
                    type: "button",
                    class: L(["vl-sheet-detent-btn shape-pill", { active: d.value === "full" }]),
                    "aria-label": d.value === "full" ? g(a).sheet.toHalfAria : g(a).sheet.toFullAria,
                    onPointerdown: ge[1] || (ge[1] = Fe(() => {
                    }, ["stop"])),
                    onClick: Me
                  }, k(d.value === "full" ? g(a).sheet.halfLabel : g(a).sheet.fullLabel), 43, Id)) : x("", !0),
                  Q(At, {
                    icon: "close",
                    size: "sm",
                    "morph-on-hover": "",
                    title: g(a).common.close,
                    "aria-label": g(a).common.close,
                    class: "vl-sheet-close-btn",
                    onPointerdown: ge[2] || (ge[2] = Fe(() => {
                    }, ["stop"])),
                    onClick: ae
                  }, null, 8, ["title", "aria-label"])
                ])
              ])
            ], 32),
            f("div", {
              class: "vl-sheet-scroll-wrap",
              onTouchstartPassive: Ct,
              onTouchmove: Et,
              onTouchend: _t,
              onTouchcancel: _t
            }, [
              Q(Bt, {
                ref_key: "scrollAreaRef",
                ref: r,
                class: "vl-sheet-scroll"
              }, {
                default: xe(() => [
                  f("div", {
                    class: "vl-sheet-body",
                    style: se(Ye.value)
                  }, [
                    ue(_.$slots, "default", {}, void 0, !0)
                  ], 4)
                ]),
                _: 3
              }, 512)
            ], 32),
            _.$slots.footer ? (s(), u("footer", {
              key: 0,
              class: "vl-sheet-footer shape-rect",
              style: se(Ze.value)
            }, [
              ue(_.$slots, "footer", {}, void 0, !0)
            ], 4)) : x("", !0)
          ], 14, Vd)) : x("", !0)
        ]),
        _: 3
      })
    ], 8, ["disabled"]));
  }
}), Rd = /* @__PURE__ */ he(Hd, [["__scopeId", "data-v-fce31c73"]]), Fd = ["aria-label"], Wd = { class: "vl-dialog-head" }, Od = { class: "vl-dialog-titles" }, Nd = { class: "vl-dialog-title" }, Yd = {
  key: 0,
  class: "vl-dialog-desc"
}, Xd = {
  key: 0,
  class: "vl-dialog-body"
}, Kd = {
  key: 1,
  class: "vl-dialog-foot"
}, Gd = /* @__PURE__ */ fe({
  __name: "VlDialog",
  props: {
    open: { type: Boolean },
    title: {},
    description: {},
    tone: { default: "primary" },
    width: { default: "440px" },
    contained: { type: Boolean, default: !1 },
    closeOnBackdrop: { type: Boolean, default: !0 }
  },
  emits: ["update:open", "close"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = typeof window < "u";
    function n() {
      l("update:open", !1), l("close");
    }
    wt(
      E(() => t.open && !t.contained),
      () => (n(), !0),
      300
    );
    function r(c) {
      c.key === "Escape" && t.open && n();
    }
    return Ie(() => {
      typeof window < "u" && window.addEventListener("keydown", r);
    }), Ae(() => {
      typeof window < "u" && window.removeEventListener("keydown", r);
    }), (c, h) => (s(), be(Mt, {
      to: "body",
      disabled: e.contained || !o
    }, [
      Q(Je, { name: "sheet-backdrop" }, {
        default: xe(() => [
          e.open ? (s(), u("div", {
            key: 0,
            class: L(["vl-dialog-overlay shape-rect", { contained: e.contained }]),
            onClick: h[0] || (h[0] = Fe((v) => e.closeOnBackdrop && n(), ["self"]))
          }, [
            f("section", {
              class: L(["vl-dialog-card shape-rect", `t-${e.tone}`]),
              style: se({ width: `min(100%, ${e.width})` }),
              role: "dialog",
              "aria-modal": "true",
              "aria-label": e.title
            }, [
              h[1] || (h[1] = f("div", { class: "vl-dialog-top-bar shape-rect" }, null, -1)),
              f("header", Wd, [
                f("div", Od, [
                  f("h3", Nd, k(e.title), 1),
                  e.description ? (s(), u("p", Yd, k(e.description), 1)) : x("", !0)
                ]),
                Q(At, {
                  icon: "close",
                  size: "sm",
                  "morph-on-hover": "",
                  title: g(a).common.close,
                  "aria-label": g(a).common.close,
                  class: "vl-dialog-close",
                  onClick: n
                }, null, 8, ["title", "aria-label"])
              ]),
              c.$slots.default ? (s(), u("div", Xd, [
                ue(c.$slots, "default", {}, void 0, !0)
              ])) : x("", !0),
              c.$slots.footer ? (s(), u("footer", Kd, [
                ue(c.$slots, "footer", {}, void 0, !0)
              ])) : x("", !0)
            ], 14, Fd)
          ], 2)) : x("", !0)
        ]),
        _: 3
      })
    ], 8, ["disabled"]));
  }
}), Ud = /* @__PURE__ */ he(Gd, [["__scopeId", "data-v-74f6288f"]]), ta = M(null);
let Zd = 1, Tt = null;
function vl() {
  function e() {
    Tt && (clearTimeout(Tt), Tt = null), ta.value = null;
  }
  function i(a, t = "info", l = 2600) {
    Tt && clearTimeout(Tt), ta.value = { id: Zd++, text: a, tone: t }, Tt = setTimeout(() => {
      ta.value = null, Tt = null;
    }, l);
  }
  return {
    toast: yl(ta),
    show: i,
    info: (a, t) => i(a, "info", t),
    success: (a, t) => i(a, "success", t),
    warning: (a, t) => i(a, "warning", t ?? 3200),
    error: (a, t) => i(a, "error", t ?? 3600),
    dismiss: e
  };
}
const jd = { class: "vl-toast-text" }, qd = /* @__PURE__ */ fe({
  __name: "VlToast",
  props: {
    toast: { default: void 0 },
    position: { default: "bottom" },
    contained: { type: Boolean, default: !1 }
  },
  setup(e) {
    const i = e, a = vl(), t = E(
      () => i.toast !== void 0 ? i.toast : a.toast.value
    );
    function l() {
      i.toast === void 0 && a.dismiss();
    }
    return (o, n) => (s(), be(Je, { name: "vl-toast-fade" }, {
      default: xe(() => [
        t.value ? (s(), u("div", {
          key: 0,
          class: L(["vl-toast shape-pill", [`t-${t.value.tone}`, `pos-${e.position}`, { contained: e.contained }]]),
          role: "status",
          onClick: l
        }, [
          n[0] || (n[0] = f("span", {
            class: "vl-toast-dot shape-circle",
            "aria-hidden": "true"
          }, null, -1)),
          f("span", jd, k(t.value.text), 1)
        ], 2)) : x("", !0)
      ]),
      _: 1
    }));
  }
}), Jd = /* @__PURE__ */ he(qd, [["__scopeId", "data-v-38f4d017"]]), Qd = /* @__PURE__ */ fe({
  __name: "VlTooltip",
  props: {
    text: {},
    placement: { default: "top" },
    shape: { default: "pill" }
  },
  setup(e) {
    const i = M(!1);
    return (a, t) => (s(), u("span", {
      class: "vl-tooltip-host",
      onMouseenter: t[0] || (t[0] = (l) => i.value = !0),
      onMouseleave: t[1] || (t[1] = (l) => i.value = !1),
      onFocusin: t[2] || (t[2] = (l) => i.value = !0),
      onFocusout: t[3] || (t[3] = (l) => i.value = !1)
    }, [
      ue(a.$slots, "default", {}, void 0, !0),
      i.value && e.text ? (s(), u("span", {
        key: 0,
        role: "tooltip",
        class: L(["vl-tooltip-bubble", [`place-${e.placement}`, e.shape === "pill" ? "shape-pill" : "shape-rect"]])
      }, k(e.text), 3)) : x("", !0)
    ], 32));
  }
}), _d = /* @__PURE__ */ he(Qd, [["__scopeId", "data-v-2004a570"]]), ev = {
  key: 0,
  class: "vl-dropdown-divider",
  role: "separator"
}, tv = ["disabled", "onClick"], av = { class: "vl-dropdown-label" }, lv = {
  key: 1,
  class: "vl-dropdown-shortcut"
}, nv = /* @__PURE__ */ fe({
  __name: "VlDropdown",
  props: {
    items: {},
    align: { default: "left" }
  },
  emits: ["select"],
  setup(e, { emit: i }) {
    const a = i, t = M(!1), l = M(null);
    function o() {
      t.value = !t.value;
    }
    function n(c) {
      c.disabled || c.divider || (a("select", c), t.value = !1);
    }
    function r(c) {
      !t.value || !l.value || l.value.contains(c.target) || (t.value = !1);
    }
    return Ie(() => {
      typeof document < "u" && document.addEventListener("click", r);
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("click", r);
    }), (c, h) => (s(), u("div", {
      ref_key: "hostRef",
      ref: l,
      class: "vl-dropdown-host"
    }, [
      f("div", {
        class: "vl-dropdown-trigger",
        onClick: o
      }, [
        ue(c.$slots, "trigger", { open: t.value }, void 0, !0)
      ]),
      Q(Je, { name: "winui-flyout" }, {
        default: xe(() => [
          t.value ? (s(), u("div", {
            key: 0,
            class: L(["vl-dropdown-menu shape-rect", `align-${e.align}`]),
            role: "menu"
          }, [
            (s(!0), u(ce, null, ke(e.items, (v) => (s(), u(ce, {
              key: v.id
            }, [
              v.divider ? (s(), u("div", ev)) : (s(), u("button", {
                key: 1,
                type: "button",
                role: "menuitem",
                class: L(["vl-dropdown-item shape-pill", { danger: v.danger, disabled: v.disabled }]),
                disabled: v.disabled,
                onClick: (m) => n(v)
              }, [
                v.icon ? (s(), be(re, {
                  key: 0,
                  name: v.icon,
                  size: 13
                }, null, 8, ["name"])) : x("", !0),
                f("span", av, k(v.label), 1),
                v.shortcut ? (s(), u("span", lv, k(v.shortcut), 1)) : x("", !0)
              ], 10, tv))
            ], 64))), 128))
          ], 2)) : x("", !0)
        ]),
        _: 1
      })
    ], 512));
  }
}), iv = /* @__PURE__ */ he(nv, [["__scopeId", "data-v-f8a10ffd"]]), ov = {
  key: 0,
  class: "vl-popover-head"
}, sv = { class: "vl-popover-title" }, rv = ["aria-label"], cv = { class: "vl-popover-body" }, uv = /* @__PURE__ */ fe({
  __name: "VlPopover",
  props: {
    title: {},
    placement: { default: "bottom-start" },
    trigger: { default: "click" },
    width: { default: "260px" },
    closable: { type: Boolean, default: !1 }
  },
  setup(e) {
    const { messages: i } = Te(), a = e, t = M(!1), l = M(null);
    let o = null;
    function n() {
      o && clearTimeout(o), t.value = !0;
    }
    function r() {
      a.trigger === "hover" && (o && clearTimeout(o), o = setTimeout(() => {
        t.value = !1;
      }, 140));
    }
    function c() {
      a.trigger === "click" && (t.value = !t.value);
    }
    function h(m) {
      !t.value || !l.value || l.value.contains(m.target) || (t.value = !1);
    }
    function v(m) {
      m.key === "Escape" && t.value && (t.value = !1);
    }
    return Ie(() => {
      typeof document < "u" && (document.addEventListener("mousedown", h), document.addEventListener("keydown", v));
    }), Ae(() => {
      o && clearTimeout(o), typeof document < "u" && (document.removeEventListener("mousedown", h), document.removeEventListener("keydown", v));
    }), (m, d) => (s(), u("div", {
      ref_key: "hostRef",
      ref: l,
      class: "vl-popover-host",
      onMouseenter: d[1] || (d[1] = (p) => e.trigger === "hover" ? n() : void 0),
      onMouseleave: r
    }, [
      f("div", {
        class: "vl-popover-trigger",
        onClick: c
      }, [
        ue(m.$slots, "trigger", { open: t.value }, void 0, !0)
      ]),
      Q(Je, { name: "panel-fade" }, {
        default: xe(() => [
          t.value ? (s(), u("div", {
            key: 0,
            class: L(["vl-popover-panel shape-rect", `pos-${e.placement}`]),
            style: se({ width: e.width }),
            role: "dialog"
          }, [
            e.title || e.closable ? (s(), u("div", ov, [
              f("span", sv, k(e.title), 1),
              e.closable ? (s(), u("button", {
                key: 0,
                type: "button",
                class: "vl-popover-close shape-circle",
                "aria-label": g(i).common.close,
                onClick: d[0] || (d[0] = (p) => t.value = !1)
              }, [
                Q(re, {
                  name: "close",
                  size: 10
                })
              ], 8, rv)) : x("", !0)
            ])) : x("", !0),
            f("div", cv, [
              ue(m.$slots, "default", {
                close: () => t.value = !1
              }, void 0, !0)
            ])
          ], 6)) : x("", !0)
        ]),
        _: 3
      })
    ], 544));
  }
}), dv = /* @__PURE__ */ he(uv, [["__scopeId", "data-v-549c933c"]]), vv = { class: "vl-popconfirm-top" }, fv = { class: "vl-popconfirm-copy" }, hv = { class: "vl-popconfirm-title" }, mv = {
  key: 0,
  class: "vl-popconfirm-desc"
}, pv = { class: "vl-popconfirm-actions" }, gv = /* @__PURE__ */ fe({
  __name: "VlPopconfirm",
  props: {
    title: {},
    description: {},
    confirmText: {},
    cancelText: {},
    tone: { default: "danger" },
    align: { default: "left" }
  },
  emits: ["confirm", "cancel"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = i, l = M(!1), o = M(null);
    function n(h) {
      !l.value || !o.value || o.value.contains(h.target) || (l.value = !1);
    }
    Ie(() => {
      typeof document < "u" && document.addEventListener("mousedown", n);
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("mousedown", n);
    });
    function r() {
      l.value = !1, t("confirm");
    }
    function c() {
      l.value = !1, t("cancel");
    }
    return (h, v) => (s(), u("div", {
      ref_key: "hostRef",
      ref: o,
      class: "vl-popconfirm-host"
    }, [
      f("div", {
        class: "vl-popconfirm-trigger",
        onClick: v[0] || (v[0] = (m) => l.value = !l.value)
      }, [
        ue(h.$slots, "default", {}, void 0, !0)
      ]),
      Q(Je, { name: "panel-fade" }, {
        default: xe(() => [
          l.value ? (s(), u("div", {
            key: 0,
            class: L(["vl-popconfirm-box shape-rect", [`t-${e.tone}`, `align-${e.align}`]]),
            role: "alertdialog"
          }, [
            f("div", vv, [
              Q(re, {
                name: "warning",
                size: 15,
                class: "vl-popconfirm-icon"
              }),
              f("div", fv, [
                f("strong", hv, k(e.title), 1),
                e.description ? (s(), u("p", mv, k(e.description), 1)) : x("", !0)
              ])
            ]),
            f("div", pv, [
              Q(yt, {
                size: "xs",
                variant: "neutral",
                shape: "morph",
                class: "vl-pc-btn cancel",
                onClick: c
              }, {
                default: xe(() => [
                  lt(k(e.cancelText ?? g(a).common.cancel), 1)
                ]),
                _: 1
              }),
              Q(yt, {
                size: "xs",
                variant: e.tone === "primary" ? "primary" : "danger",
                shape: "morph",
                class: "vl-pc-btn confirm",
                onClick: r
              }, {
                default: xe(() => [
                  lt(k(e.confirmText ?? g(a).common.confirm), 1)
                ]),
                _: 1
              }, 8, ["variant"])
            ])
          ], 2)) : x("", !0)
        ]),
        _: 1
      })
    ], 512));
  }
}), bv = /* @__PURE__ */ he(gv, [["__scopeId", "data-v-b6ab943a"]]), yv = {
  key: 0,
  class: "vl-ctx-divider"
}, wv = ["disabled", "onClick"], kv = { class: "vl-ctx-label" }, xv = {
  key: 1,
  class: "vl-ctx-shortcut"
}, $v = /* @__PURE__ */ fe({
  __name: "VlContextMenu",
  props: {
    items: {},
    disabled: { type: Boolean, default: !1 }
  },
  emits: ["select"],
  setup(e, { emit: i }) {
    const a = i, t = M(!1), l = M({ x: 0, y: 0 }), o = M(null), n = typeof window < "u";
    function r(d) {
      if (!n) return;
      const p = window.innerWidth || 1024, b = window.innerHeight || 768, V = Math.max(8, Math.min(d.clientX, p - 208)), I = Math.max(8, Math.min(d.clientY, b - 220));
      l.value = { x: V, y: I }, t.value = !0;
    }
    function c(d) {
      r(d);
    }
    function h(d) {
      d.disabled || d.divider || (a("select", d), t.value = !1);
    }
    function v(d) {
      t.value && o.value && !o.value.contains(d.target) && (t.value = !1);
    }
    function m(d) {
      d.key === "Escape" && (t.value = !1);
    }
    return Ie(() => {
      typeof document < "u" && (document.addEventListener("mousedown", v), document.addEventListener("keydown", m));
    }), Ae(() => {
      typeof document < "u" && (document.removeEventListener("mousedown", v), document.removeEventListener("keydown", m));
    }), (d, p) => (s(), u("div", {
      class: "vl-ctx-trigger",
      onContextmenu: p[0] || (p[0] = (b) => e.disabled ? void 0 : (b.preventDefault(), c(b)))
    }, [
      ue(d.$slots, "default", {}, void 0, !0),
      (s(), be(Mt, {
        to: "body",
        disabled: !n
      }, [
        Q(Je, { name: "panel-fade" }, {
          default: xe(() => [
            t.value ? (s(), u("div", {
              key: 0,
              ref_key: "menuRef",
              ref: o,
              role: "menu",
              class: "vl-ctx-menu shape-rect",
              style: se({ left: `${l.value.x}px`, top: `${l.value.y}px` })
            }, [
              (s(!0), u(ce, null, ke(e.items, (b) => (s(), u(ce, {
                key: b.id
              }, [
                b.divider ? (s(), u("div", yv)) : (s(), u("button", {
                  key: 1,
                  type: "button",
                  role: "menuitem",
                  class: L(["vl-ctx-item shape-rect", { danger: b.danger, disabled: b.disabled }]),
                  disabled: b.disabled,
                  onClick: (V) => h(b)
                }, [
                  b.icon ? (s(), be(re, {
                    key: 0,
                    name: b.icon,
                    size: 13
                  }, null, 8, ["name"])) : x("", !0),
                  f("span", kv, k(b.label), 1),
                  b.shortcut ? (s(), u("span", xv, k(b.shortcut), 1)) : x("", !0)
                ], 10, wv))
              ], 64))), 128))
            ], 4)) : x("", !0)
          ]),
          _: 1
        })
      ], 8, ["disabled"]))
    ], 32));
  }
}), Mv = /* @__PURE__ */ he($v, [["__scopeId", "data-v-82b1ed06"]]), Sv = ["aria-label"], Cv = { class: "vl-cmd-search-bar" }, Lv = ["placeholder"], Tv = ["title"], Pv = ["aria-label"], Vv = {
  key: 0,
  class: "vl-cmd-error"
}, Av = {
  key: 0,
  class: "vl-cmd-empty"
}, Bv = ["onMouseenter", "onClick"], Ev = { class: "vl-cmd-body" }, zv = { class: "vl-cmd-top" }, Dv = { class: "vl-cmd-label" }, Iv = {
  key: 0,
  class: "vl-cmd-mark shape-rect"
}, Hv = {
  key: 0,
  class: "vl-cmd-group"
}, Rv = {
  key: 0,
  class: "vl-cmd-excerpt"
}, Fv = {
  key: 0,
  class: "vl-cmd-mark shape-rect"
}, Wv = {
  key: 1,
  class: "vl-cmd-badge shape-pill"
}, Ov = {
  key: 2,
  class: "vl-cmd-shortcut shape-rect"
}, Nv = { class: "vl-cmd-foot" }, Yv = /* @__PURE__ */ fe({
  __name: "VlCommandPalette",
  props: {
    open: { type: Boolean },
    items: {},
    placeholder: {},
    allowRegex: { type: Boolean, default: !0 },
    enableHotkey: { type: Boolean, default: !1 },
    teleport: { type: Boolean, default: !0 },
    contained: { type: Boolean, default: !1 }
  },
  emits: ["update:open", "select"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = M(""), n = M(!1), r = M(0), c = M(null), h = typeof window < "u";
    function v(D, A, S) {
      if (!D || !A && !S) return [{ text: D, hit: !1 }];
      const y = [];
      if (S) {
        const Z = new RegExp(S.source, S.flags.includes("g") ? S.flags : `${S.flags}g`);
        let J = 0, H = 0;
        for (const w of D.matchAll(Z)) {
          if (H++ > 20 || !w[0]) break;
          const P = w.index ?? 0;
          P > J && y.push({ text: D.slice(J, P), hit: !1 }), y.push({ text: w[0], hit: !0 }), J = P + w[0].length;
        }
        return J < D.length && y.push({ text: D.slice(J), hit: !1 }), y.length ? y : [{ text: D, hit: !1 }];
      }
      const $ = D.toLowerCase(), T = A.toLowerCase(), W = $.indexOf(T);
      return W < 0 ? [{ text: D, hit: !1 }] : (W > 0 && y.push({ text: D.slice(0, W), hit: !1 }), y.push({ text: D.slice(W, W + A.length), hit: !0 }), W + A.length < D.length && y.push({ text: D.slice(W + A.length), hit: !1 }), y);
    }
    const m = E(() => {
      const D = o.value.trim();
      if (!n.value || !D) return { regex: null, error: null };
      try {
        return { regex: new RegExp(D, "i"), error: null };
      } catch (A) {
        return { regex: null, error: A instanceof Error ? A.message : a.value.commandPalette.regexSyntaxError };
      }
    }), d = E(() => {
      const D = o.value.trim();
      if (!D) return t.items;
      if (n.value) {
        const S = m.value.regex;
        return S ? t.items.filter((y) => {
          const $ = `${y.label} ${y.subtitle ?? ""} ${y.excerpt ?? ""} ${(y.keywords ?? []).join(" ")}`;
          return S.test($);
        }) : [];
      }
      const A = D.toLowerCase();
      return t.items.filter((S) => `${S.label} ${S.subtitle ?? ""} ${S.excerpt ?? ""} ${(S.keywords ?? []).join(" ")}`.toLowerCase().includes(A));
    });
    Be(
      () => t.open,
      (D) => {
        D && (o.value = "", r.value = 0, Ue(() => {
          var A;
          return (A = c.value) == null ? void 0 : A.focus();
        }));
      }
    ), Be(d, () => {
      r.value = 0;
    });
    function p() {
      l("update:open", !1);
    }
    wt(
      E(() => t.open && !t.contained),
      () => (p(), !0),
      290
    );
    function b(D) {
      l("select", D), p();
    }
    function V(D) {
      if (D.key === "ArrowDown")
        D.preventDefault(), d.value.length && (r.value = (r.value + 1) % d.value.length);
      else if (D.key === "ArrowUp")
        D.preventDefault(), d.value.length && (r.value = (r.value - 1 + d.value.length) % d.value.length);
      else if (D.key === "Enter") {
        D.preventDefault();
        const A = d.value[r.value];
        A && b(A);
      } else D.key === "Escape" && (D.preventDefault(), p());
    }
    function I(D) {
      t.enableHotkey && (D.ctrlKey || D.metaKey) && D.key.toLowerCase() === "k" && (D.preventDefault(), l("update:open", !t.open));
    }
    return Ie(() => {
      typeof document < "u" && document.addEventListener("keydown", I);
    }), Ae(() => {
      typeof document < "u" && document.removeEventListener("keydown", I);
    }), (D, A) => (s(), be(Mt, {
      to: "body",
      disabled: !e.teleport || e.contained || !h
    }, [
      Q(Je, { name: "sheet-backdrop" }, {
        default: xe(() => [
          e.open ? (s(), u("div", {
            key: 0,
            class: L(["vl-cmd-backdrop", { contained: e.contained }]),
            role: "presentation",
            onMousedown: Fe(p, ["self"])
          }, [
            f("div", {
              class: "vl-cmd-box shape-rect",
              role: "dialog",
              "aria-label": g(a).commandPalette.ariaLabel
            }, [
              f("div", Cv, [
                Q(re, {
                  name: "search",
                  size: 15,
                  class: "vl-cmd-lead"
                }),
                tt(f("input", {
                  ref_key: "inputRef",
                  ref: c,
                  "onUpdate:modelValue": A[0] || (A[0] = (S) => o.value = S),
                  type: "text",
                  class: "vl-cmd-input",
                  placeholder: e.placeholder ?? g(a).commandPalette.placeholder,
                  onKeydown: V
                }, null, 40, Lv), [
                  [Ht, o.value]
                ]),
                e.allowRegex ? (s(), u("button", {
                  key: 0,
                  type: "button",
                  class: L(["vl-cmd-mode shape-pill", { active: n.value }]),
                  title: g(a).commandPalette.toggleRegexTitle,
                  onClick: A[1] || (A[1] = (S) => n.value = !n.value)
                }, " .* ", 10, Tv)) : x("", !0),
                o.value ? (s(), u("button", {
                  key: 1,
                  type: "button",
                  class: "vl-cmd-clear shape-circle",
                  "aria-label": g(a).common.clear,
                  onClick: A[2] || (A[2] = (S) => o.value = "")
                }, [
                  Q(re, {
                    name: "close",
                    size: 10
                  })
                ], 8, Pv)) : x("", !0)
              ]),
              m.value.error ? (s(), u("div", Vv, k(g(a).commandPalette.regexErrorPrefix) + k(m.value.error), 1)) : x("", !0),
              Q(Bt, {
                "max-height": "340px",
                class: "vl-cmd-results"
              }, {
                default: xe(() => [
                  d.value.length === 0 ? (s(), u("div", Av, k(g(a).commandPalette.emptyText), 1)) : x("", !0),
                  (s(!0), u(ce, null, ke(d.value, (S, y) => (s(), u("button", {
                    key: S.id,
                    type: "button",
                    class: L(["vl-cmd-row shape-rect", { active: y === r.value }]),
                    onMouseenter: ($) => r.value = y,
                    onClick: ($) => b(S)
                  }, [
                    A[3] || (A[3] = f("span", { class: "vl-cmd-bar shape-rect" }, null, -1)),
                    S.icon ? (s(), be(re, {
                      key: 0,
                      name: S.icon,
                      size: 15,
                      class: "vl-cmd-icon"
                    }, null, 8, ["name"])) : x("", !0),
                    f("div", Ev, [
                      f("div", zv, [
                        f("strong", Dv, [
                          (s(!0), u(ce, null, ke(v(S.label, o.value.trim(), m.value.regex), ($, T) => (s(), u(ce, { key: T }, [
                            $.hit ? (s(), u("mark", Iv, k($.text), 1)) : (s(), u(ce, { key: 1 }, [
                              lt(k($.text), 1)
                            ], 64))
                          ], 64))), 128))
                        ]),
                        S.group ? (s(), u("span", Hv, k(S.group), 1)) : x("", !0)
                      ]),
                      S.subtitle || S.excerpt ? (s(), u("p", Rv, [
                        (s(!0), u(ce, null, ke(v(S.excerpt || S.subtitle || "", o.value.trim(), m.value.regex), ($, T) => (s(), u(ce, { key: T }, [
                          $.hit ? (s(), u("mark", Fv, k($.text), 1)) : (s(), u(ce, { key: 1 }, [
                            lt(k($.text), 1)
                          ], 64))
                        ], 64))), 128))
                      ])) : x("", !0)
                    ]),
                    S.badge ? (s(), u("span", Wv, k(S.badge), 1)) : x("", !0),
                    S.shortcut ? (s(), u("span", Ov, k(S.shortcut), 1)) : x("", !0)
                  ], 42, Bv))), 128))
                ]),
                _: 1
              }),
              f("div", Nv, [
                f("span", null, k(g(a).commandPalette.navHint), 1),
                f("span", null, k(g(a).commandPalette.selectHint), 1),
                f("span", null, k(g(a).commandPalette.closeHint), 1)
              ])
            ], 8, Sv)
          ], 34)) : x("", !0)
        ]),
        _: 1
      })
    ], 8, ["disabled"]));
  }
}), Xv = ["aria-valuenow"], Kv = {
  key: 0,
  class: "vl-progress-label"
}, Gv = ["aria-valuenow"], Uv = {
  key: 0,
  class: "vl-morph-label"
}, Zv = {
  key: 0,
  class: "vl-morph-label"
}, jv = ["aria-valuenow"], qv = ["width", "height", "viewBox"], Jv = ["cx", "cy", "r", "stroke-width"], Qv = ["cx", "cy", "r", "stroke-width", "stroke-dasharray", "stroke-dashoffset"], _v = {
  key: 0,
  class: "vl-ring-label"
}, ef = /* @__PURE__ */ fe({
  __name: "VlProgress",
  props: {
    value: { default: 0 },
    variant: { default: "linear" },
    shape: { default: "pill" },
    tone: { default: "primary" },
    height: { default: 6 },
    ringSize: { default: 48 },
    ringStroke: { default: 4 },
    indeterminate: { type: Boolean, default: !1 },
    showLabel: { type: Boolean, default: !1 },
    morphShapes: {}
  },
  setup(e) {
    const i = ["circle", "cookie-4", "clover-4", "sunny", "flower", "cookie-9"], a = e, t = E(() => Math.max(0, Math.min(100, a.value))), l = E(() => Math.max(4, (a.ringSize - a.ringStroke) / 2)), o = E(() => 2 * Math.PI * l.value), n = E(() => o.value * (1 - t.value / 100)), r = E(() => {
      const c = a.morphShapes && a.morphShapes.length >= 2 ? a.morphShapes : i, h = t.value / 100 * (c.length - 1), v = Math.min(c.length - 2, Math.floor(h));
      return {
        from: c[v] ?? "circle",
        to: c[v + 1] ?? "flower",
        t: Math.max(0, Math.min(1, h - v))
      };
    });
    return (c, h) => e.variant === "linear" ? (s(), u("div", {
      key: 0,
      class: L(["vl-progress-linear-wrap", `t-${e.tone}`]),
      role: "progressbar",
      "aria-valuenow": e.indeterminate ? void 0 : Math.round(t.value),
      "aria-valuemin": "0",
      "aria-valuemax": "100"
    }, [
      f("div", {
        class: L(["vl-progress-track", e.shape === "rect" ? "shape-rect" : "shape-pill"]),
        style: se({ height: `${e.height}px` })
      }, [
        f("div", {
          class: L(["vl-progress-fill", [e.shape === "rect" ? "shape-rect" : "shape-pill", { indeterminate: e.indeterminate }]]),
          style: se(e.indeterminate ? void 0 : { width: `${t.value}%` })
        }, null, 6)
      ], 6),
      e.showLabel && !e.indeterminate ? (s(), u("span", Kv, k(Math.round(t.value)) + "% ", 1)) : x("", !0)
    ], 10, Xv)) : e.variant === "morph" ? (s(), u("div", {
      key: 1,
      class: L(["vl-progress-morph-wrap", [`t-${e.tone}`, { indeterminate: e.indeterminate }]]),
      style: se({ width: `${e.ringSize}px`, height: `${e.ringSize}px` }),
      role: "progressbar",
      "aria-valuenow": e.indeterminate ? void 0 : Math.round(t.value),
      "aria-valuemin": "0",
      "aria-valuemax": "100"
    }, [
      Q(dt, {
        shape: "soft-burst",
        "morph-to": e.indeterminate ? void 0 : "sunny",
        "morph-progress": e.indeterminate ? 0 : t.value / 100,
        tone: e.tone,
        variant: "soft",
        size: e.ringSize,
        class: "vl-morph-halo"
      }, null, 8, ["morph-to", "morph-progress", "tone", "size"]),
      e.indeterminate ? (s(), be(dt, {
        key: 0,
        "auto-morph": e.morphShapes ?? i,
        "cycle-interval": 780,
        "morph-duration": 540,
        tone: e.tone,
        variant: "solid",
        size: Math.round(e.ringSize * 0.68),
        class: "vl-morph-core"
      }, {
        default: xe(() => [
          e.showLabel ? (s(), u("span", Uv, "···")) : x("", !0)
        ]),
        _: 1
      }, 8, ["auto-morph", "tone", "size"])) : (s(), be(dt, {
        key: 1,
        shape: r.value.from,
        "morph-to": r.value.to,
        "morph-progress": r.value.t,
        "spin-deg": Math.round(t.value * 2.4),
        tone: e.tone,
        variant: "solid",
        size: Math.round(e.ringSize * 0.68),
        class: "vl-morph-core"
      }, {
        default: xe(() => [
          e.showLabel ? (s(), u("span", Zv, k(Math.round(t.value)) + "%", 1)) : x("", !0)
        ]),
        _: 1
      }, 8, ["shape", "morph-to", "morph-progress", "spin-deg", "tone", "size"]))
    ], 14, Gv)) : (s(), u("div", {
      key: 2,
      class: L(["vl-progress-ring-wrap", `t-${e.tone}`]),
      style: se({ width: `${e.ringSize}px`, height: `${e.ringSize}px` }),
      role: "progressbar",
      "aria-valuenow": Math.round(t.value),
      "aria-valuemin": "0",
      "aria-valuemax": "100"
    }, [
      (s(), u("svg", {
        width: e.ringSize,
        height: e.ringSize,
        viewBox: `0 0 ${e.ringSize} ${e.ringSize}`
      }, [
        f("circle", {
          class: "vl-ring-bg",
          cx: e.ringSize / 2,
          cy: e.ringSize / 2,
          r: l.value,
          "stroke-width": e.ringStroke,
          fill: "none"
        }, null, 8, Jv),
        f("circle", {
          class: "vl-ring-fg",
          cx: e.ringSize / 2,
          cy: e.ringSize / 2,
          r: l.value,
          "stroke-width": e.ringStroke,
          "stroke-dasharray": o.value,
          "stroke-dashoffset": n.value,
          "stroke-linecap": "round",
          fill: "none"
        }, null, 8, Qv)
      ], 8, qv)),
      e.showLabel ? (s(), u("span", _v, k(Math.round(t.value)) + "%", 1)) : x("", !0)
    ], 14, jv));
  }
}), tf = /* @__PURE__ */ he(ef, [["__scopeId", "data-v-530a53be"]]), af = { class: "vl-alert-body" }, lf = {
  key: 0,
  class: "vl-alert-title"
}, nf = { class: "vl-alert-content" }, of = ["aria-label"], sf = /* @__PURE__ */ fe({
  __name: "VlAlert",
  props: {
    tone: { default: "info" },
    title: {},
    icon: {},
    closable: { type: Boolean, default: !1 }
  },
  emits: ["close"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = {
      primary: "sparkles",
      secondary: "compass",
      info: "info",
      tip: "check-circle",
      success: "check-circle",
      warning: "warning",
      danger: "alert-circle"
    }, n = E(() => t.icon ?? o[t.tone] ?? "info");
    return (r, c) => (s(), u("div", {
      class: L(["vl-alert shape-rect", `t-${e.tone}`]),
      role: "note"
    }, [
      Q(re, {
        name: n.value,
        size: 16,
        class: "vl-alert-icon"
      }, null, 8, ["name"]),
      f("div", af, [
        e.title ? (s(), u("div", lf, k(e.title), 1)) : x("", !0),
        f("div", nf, [
          ue(r.$slots, "default", {}, void 0, !0)
        ])
      ]),
      e.closable ? (s(), u("button", {
        key: 0,
        type: "button",
        class: "vl-alert-close shape-circle",
        "aria-label": g(a).alert.closeLabel,
        onClick: c[0] || (c[0] = (h) => l("close"))
      }, [
        Q(re, {
          name: "close",
          size: 11
        })
      ], 8, of)) : x("", !0)
    ], 2));
  }
}), rf = /* @__PURE__ */ he(sf, [["__scopeId", "data-v-5238c5e0"]]), cf = {
  class: "vl-empty-mark",
  "aria-hidden": "true"
}, uf = { class: "vl-empty-title" }, df = {
  key: 0,
  class: "vl-empty-desc"
}, vf = {
  key: 1,
  class: "vl-empty-action"
}, ff = /* @__PURE__ */ fe({
  __name: "VlEmptyState",
  props: {
    title: {},
    description: {},
    ctaLabel: {},
    ctaIcon: {},
    compact: { type: Boolean, default: !1 },
    shape: { default: "clover-4" },
    morphShapes: { default: () => ["clover-4", "cookie-7", "flower", "puffy"] },
    icon: {},
    tone: { default: "primary" }
  },
  emits: ["action"],
  setup(e, { emit: i }) {
    const a = i;
    return (t, l) => (s(), u("div", {
      class: L(["vl-empty-state", { compact: e.compact }])
    }, [
      f("div", cf, [
        Q(dt, {
          shape: e.shape,
          "auto-morph": e.morphShapes,
          "cycle-interval": 2400,
          "morph-duration": 720,
          "hover-shape": "sunny",
          tone: e.tone,
          variant: "soft",
          size: e.compact ? 56 : 68,
          interactive: "",
          class: "vl-empty-outer"
        }, {
          default: xe(() => [
            Q(dt, {
              shape: e.morphShapes[1] ?? "cookie-7",
              "auto-morph": [...e.morphShapes].reverse(),
              "cycle-interval": 2400,
              "morph-duration": 720,
              tone: e.tone === "primary" ? "secondary" : "primary",
              variant: "solid",
              size: e.compact ? 26 : 30
            }, {
              default: xe(() => [
                Q(re, {
                  name: e.icon ?? "sparkles",
                  size: e.compact ? 12 : 14
                }, null, 8, ["name", "size"])
              ]),
              _: 1
            }, 8, ["shape", "auto-morph", "tone", "size"])
          ]),
          _: 1
        }, 8, ["shape", "auto-morph", "tone", "size"])
      ]),
      f("div", uf, k(e.title), 1),
      e.description ? (s(), u("div", df, k(e.description), 1)) : x("", !0),
      e.ctaLabel || t.$slots.action ? (s(), u("div", vf, [
        ue(t.$slots, "action", {}, () => [
          e.ctaLabel ? (s(), be(yt, {
            key: 0,
            variant: "primary",
            shape: "pill",
            "icon-right": e.ctaIcon,
            onClick: l[0] || (l[0] = (o) => a("action"))
          }, {
            default: xe(() => [
              lt(k(e.ctaLabel), 1)
            ]),
            _: 1
          }, 8, ["icon-right"])) : x("", !0)
        ], !0)
      ])) : x("", !0)
    ], 2));
  }
}), hf = /* @__PURE__ */ he(ff, [["__scopeId", "data-v-2761002e"]]), mf = {
  key: 0,
  class: "vl-skeleton-stack"
}, pf = /* @__PURE__ */ fe({
  __name: "VlSkeleton",
  props: {
    shape: { default: "pill" },
    m3Shape: { default: "cookie-6" },
    morphShapes: {},
    width: { default: "100%" },
    height: { default: "14px" },
    lines: { default: 1 }
  },
  setup(e) {
    return (i, a) => e.lines > 1 ? (s(), u("div", mf, [
      (s(!0), u(ce, null, ke(e.lines, (t) => (s(), u("span", {
        key: t,
        class: L(["vl-skeleton", e.shape === "circle" ? "shape-circle" : e.shape === "rect" ? "shape-rect" : "shape-pill"]),
        style: se({
          width: t === e.lines ? "72%" : e.width,
          height: e.height
        })
      }, null, 6))), 128))
    ])) : e.shape === "m3" ? (s(), be(dt, {
      key: 1,
      shape: e.m3Shape,
      "auto-morph": e.morphShapes ?? ["cookie-6", "clover-4", "sunny"],
      "cycle-interval": 1600,
      "morph-duration": 500,
      tone: "neutral",
      variant: "soft",
      size: e.width,
      class: "vl-skeleton-m3"
    }, null, 8, ["shape", "auto-morph", "size"])) : (s(), u("span", {
      key: 2,
      class: L(["vl-skeleton", e.shape === "circle" ? "shape-circle" : e.shape === "rect" ? "shape-rect" : "shape-pill"]),
      style: se({ width: e.width, height: e.height })
    }, null, 6));
  }
}), gf = /* @__PURE__ */ he(pf, [["__scopeId", "data-v-3cba6bd9"]]), bf = { class: "vl-table-wrap shape-rect" }, yf = /* @__PURE__ */ fe({
  __name: "VlTable",
  props: {
    columns: {},
    rows: {},
    compact: { type: Boolean, default: !1 },
    striped: { type: Boolean, default: !1 },
    hoverable: { type: Boolean, default: !0 }
  },
  setup(e) {
    return (i, a) => (s(), u("div", bf, [
      f("table", {
        class: L(["vl-table", { compact: e.compact, striped: e.striped, hoverable: e.hoverable }])
      }, [
        f("thead", null, [
          f("tr", null, [
            (s(!0), u(ce, null, ke(e.columns, (t) => (s(), u("th", {
              key: t.key,
              style: se({
                textAlign: t.align ?? "left",
                width: t.width
              })
            }, k(t.label), 5))), 128))
          ])
        ]),
        f("tbody", null, [
          (s(!0), u(ce, null, ke(e.rows, (t, l) => (s(), u("tr", { key: l }, [
            (s(!0), u(ce, null, ke(e.columns, (o) => (s(), u("td", {
              key: o.key,
              style: se({ textAlign: o.align ?? "left" })
            }, [
              ue(i.$slots, `cell-${o.key}`, {
                row: t,
                value: t[o.key],
                index: l
              }, () => [
                lt(k(t[o.key]), 1)
              ], !0)
            ], 4))), 128))
          ]))), 128))
        ])
      ], 2)
    ]));
  }
}), wf = /* @__PURE__ */ he(yf, [["__scopeId", "data-v-2bf5d03d"]]), kf = { class: "vl-stat-tile shape-rect" }, xf = { class: "vl-stat-head" }, $f = { class: "vl-stat-title-group" }, Mf = { class: "vl-stat-name" }, Sf = { class: "vl-stat-value" }, Cf = {
  key: 0,
  class: "vl-stat-sub"
}, Lf = /* @__PURE__ */ fe({
  __name: "VlStatTile",
  props: {
    title: {},
    value: {},
    subtitle: {},
    badge: {},
    tone: { default: "primary" },
    badgeTone: { default: "secondary" },
    m3Shape: {},
    icon: {}
  },
  setup(e) {
    return (i, a) => (s(), u("div", kf, [
      f("span", {
        class: L(["vl-stat-accent shape-rect", `t-${e.tone}`]),
        "aria-hidden": "true"
      }, null, 2),
      f("div", xf, [
        f("div", $f, [
          e.m3Shape ? (s(), be(dt, {
            key: 0,
            shape: e.m3Shape,
            "hover-shape": "sunny",
            tone: e.tone,
            variant: "soft",
            size: 24
          }, {
            default: xe(() => [
              e.icon ? (s(), be(re, {
                key: 0,
                name: e.icon,
                size: 11
              }, null, 8, ["name"])) : x("", !0)
            ]),
            _: 1
          }, 8, ["shape", "tone"])) : x("", !0),
          f("span", Mf, k(e.title), 1)
        ]),
        e.badge ? (s(), be(ga, {
          key: 0,
          tone: e.badgeTone,
          size: "xs"
        }, {
          default: xe(() => [
            lt(k(e.badge), 1)
          ]),
          _: 1
        }, 8, ["tone"])) : x("", !0)
      ]),
      f("div", Sf, k(e.value), 1),
      e.subtitle ? (s(), u("div", Cf, k(e.subtitle), 1)) : x("", !0)
    ]));
  }
}), Tf = /* @__PURE__ */ he(Lf, [["__scopeId", "data-v-33ac07e8"]]), Pf = { class: "vl-swatch-meta" }, Vf = { class: "vl-swatch-name" }, Af = { class: "vl-swatch-token" }, Bf = { class: "vl-swatch-hex" }, Ef = {
  key: 0,
  class: "vl-swatch-desc"
}, zf = /* @__PURE__ */ fe({
  __name: "VlColorSwatch",
  props: {
    name: {},
    token: {},
    description: {}
  },
  setup(e) {
    const i = e, { resolvedTheme: a, accentScheme: t } = ll(), l = vl(), { messages: o } = Te(), n = M(null), r = M("");
    function c() {
      if (typeof window > "u" || !n.value) return;
      const v = window.getComputedStyle(n.value).backgroundColor, m = v.match(/\d+/g);
      if (m && m.length >= 3) {
        const d = Number(m[0]).toString(16).padStart(2, "0"), p = Number(m[1]).toString(16).padStart(2, "0"), b = Number(m[2]).toString(16).padStart(2, "0");
        r.value = `#${d}${p}${b}`.toUpperCase();
      } else
        r.value = v;
    }
    async function h() {
      var m;
      const v = `var(${i.token})`;
      try {
        await ((m = navigator.clipboard) == null ? void 0 : m.writeText(v)), l.success(o.value.colorSwatch.copied(v, r.value));
      } catch {
        l.info(`${v} · ${r.value}`);
      }
    }
    return Ie(() => {
      c();
    }), Be([a, t], () => {
      setTimeout(c, 30);
    }), (v, m) => (s(), u("button", {
      type: "button",
      class: "vl-swatch-card shape-rect",
      onClick: h
    }, [
      f("span", {
        ref_key: "swatchRef",
        ref: n,
        class: "vl-swatch-block shape-rect",
        style: se({ backgroundColor: `var(${e.token})` })
      }, null, 4),
      f("span", Pf, [
        f("strong", Vf, k(e.name), 1),
        f("code", Af, k(e.token), 1),
        f("span", Bf, k(r.value || "—"), 1),
        e.description ? (s(), u("span", Ef, k(e.description), 1)) : x("", !0)
      ])
    ]));
  }
}), Df = /* @__PURE__ */ he(zf, [["__scopeId", "data-v-01cc86bf"]]), If = { class: "vl-chart-root shape-rect" }, Hf = { class: "vl-chart-bar" }, Rf = { class: "vl-chart-head-left" }, Ff = {
  key: 0,
  class: "vl-chart-title"
}, Wf = { class: "vl-chart-xpill shape-pill" }, Of = { class: "vl-chart-telemetry" }, Nf = { class: "vl-tele-name" }, Yf = { class: "vl-tele-val" }, Xf = {
  key: 0,
  class: "vl-tele-unit"
}, Kf = ["width", "height", "viewBox"], Gf = ["x", "y", "width", "height"], Uf = ["x1", "x2", "y1", "y2"], Zf = ["x", "y"], jf = ["x1", "x2", "y1", "y2"], qf = ["x", "y"], Jf = ["clip-path"], Qf = ["x1", "x2", "y1", "y2"], _f = ["x1", "x2", "y1", "y2"], eh = ["d", "fill"], th = ["d", "fill"], ah = ["d", "stroke"], lh = ["d", "stroke"], nh = ["cx", "cy", "stroke"], ih = { key: 0 }, oh = ["x1", "x2", "y1", "y2"], sh = ["cx", "cy", "fill"], rh = {
  key: 1,
  class: "vl-chart-empty"
}, ch = ["viewBox"], uh = ["d"], dh = {
  key: 1,
  class: "vl-chart-legend"
}, vh = ["onClick"], fh = {
  key: 0,
  class: "vl-legend-unit"
}, hh = { class: "vl-legend-tip" }, mh = /* @__PURE__ */ fe({
  __name: "VlLineChart",
  props: {
    series: {},
    title: {},
    height: { default: 270 },
    showScrubber: { type: Boolean, default: !0 },
    showLegend: { type: Boolean, default: !0 },
    xFormatter: {},
    yFormatter: {},
    referenceLines: {},
    emptyText: {}
  },
  emits: ["hover"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = `vl-chart-${Na().replace(/[^a-zA-Z0-9_-]/g, "")}`, n = M(null), r = M(null), c = M(640), h = M(/* @__PURE__ */ new Set()), v = [
      "var(--chart-series-1)",
      "var(--chart-series-2)",
      "var(--chart-series-3)",
      "var(--chart-series-4)",
      "var(--chart-series-5)",
      "var(--chart-series-6)"
    ], m = E(() => {
      let X = 1 / 0, C = -1 / 0;
      for (const z of t.series)
        for (const le of z.points)
          le.x < X && (X = le.x), le.x > C && (C = le.x);
      return !Number.isFinite(X) || !Number.isFinite(C) ? { xMin: 0, xMax: 24 } : X === C ? { xMin: X - 1, xMax: C + 1 } : { xMin: X, xMax: C };
    }), d = M(0), p = M(24);
    Be(
      m,
      (X) => {
        d.value = X.xMin, p.value = X.xMax;
      },
      { immediate: !0 }
    );
    const b = E(
      () => t.series.map((X, C) => ({
        ...X,
        resolvedColor: X.color || v[C % v.length],
        isHidden: !!X.hidden || h.value.has(X.key)
      }))
    ), V = E(() => {
      let X = -1 / 0, C = 0;
      for (const le of b.value)
        if (!le.isHidden)
          for (const ne of le.points) {
            if (ne.x < d.value || ne.x > p.value) continue;
            const me = ne.ciHigh ?? ne.y, Ve = ne.ciLow ?? ne.y;
            me > X && (X = me), Ve < C && (C = Ve);
          }
      if (!Number.isFinite(X) || X <= C)
        return { yMin: 0, yMax: 100 };
      const z = (X - C) * 0.14;
      return { yMin: C, yMax: X + Math.max(z, 1) };
    }), I = { top: 24, right: 16, bottom: 28, left: 46 }, D = E(() => Math.max(120, c.value - I.left - I.right)), A = E(() => Math.max(100, t.height - I.top - I.bottom));
    function S(X) {
      const C = Math.max(1e-6, p.value - d.value);
      return I.left + (X - d.value) / C * D.value;
    }
    function y(X) {
      const C = Math.max(1e-6, V.value.yMax - V.value.yMin);
      return I.top + A.value - (X - V.value.yMin) / C * A.value;
    }
    function $(X) {
      const C = (X - I.left) / Math.max(1, D.value);
      return d.value + C * (p.value - d.value);
    }
    function T(X) {
      return t.xFormatter ? t.xFormatter(X) : Number.isInteger(X) ? `${X}h` : `${X.toFixed(1)}h`;
    }
    function W(X) {
      return t.yFormatter ? t.yFormatter(X) : Math.abs(X) >= 1e3 ? `${(X / 1e3).toFixed(1)}k` : Number.isInteger(X) ? String(X) : X.toFixed(1);
    }
    const Z = E(() => {
      const { yMin: C, yMax: z } = V.value, le = [];
      for (let ne = 0; ne <= 4; ne++) {
        const me = C + (z - C) * ne / 4;
        le.push({ val: me, y: y(me), label: W(me) });
      }
      return le;
    }), J = E(() => {
      const X = c.value < 420 ? 4 : 6, C = [];
      for (let z = 0; z <= X; z++) {
        const le = d.value + (p.value - d.value) * z / X;
        C.push({ val: le, x: S(le), label: T(le) });
      }
      return C;
    });
    function H(X) {
      return X.length ? X.map((C, z) => `${z === 0 ? "M" : "L"} ${S(C.x).toFixed(2)},${y(C.y).toFixed(2)}`).join(" ") : "";
    }
    function w(X) {
      if (X.length < 2) return "";
      const C = y(V.value.yMin), z = X.map((me, Ve) => `${Ve === 0 ? "M" : "L"} ${S(me.x).toFixed(2)},${y(me.y).toFixed(2)}`).join(" "), le = S(X[X.length - 1].x).toFixed(2), ne = S(X[0].x).toFixed(2);
      return `${z} L ${le},${C.toFixed(2)} L ${ne},${C.toFixed(2)} Z`;
    }
    function P(X) {
      const C = X.filter((ne) => ne.ciLow !== void 0 && ne.ciHigh !== void 0);
      if (C.length < 2) return "";
      const z = C.map((ne, me) => `${me === 0 ? "M" : "L"} ${S(ne.x).toFixed(2)},${y(ne.ciHigh).toFixed(2)}`).join(" "), le = [...C].reverse().map((ne) => `L ${S(ne.x).toFixed(2)},${y(ne.ciLow).toFixed(2)}`).join(" ");
      return `${z} ${le} Z`;
    }
    function F(X, C) {
      if (!X.length) return null;
      if (C <= X[0].x) return X[0];
      if (C >= X[X.length - 1].x) return X[X.length - 1];
      for (let z = 0; z < X.length - 1; z++) {
        const le = X[z], ne = X[z + 1];
        if (C >= le.x && C <= ne.x) {
          const me = (C - le.x) / Math.max(1e-9, ne.x - le.x);
          return {
            x: C,
            y: le.y + (ne.y - le.y) * me,
            ciLow: le.ciLow !== void 0 && ne.ciLow !== void 0 ? le.ciLow + (ne.ciLow - le.ciLow) * me : void 0,
            ciHigh: le.ciHigh !== void 0 && ne.ciHigh !== void 0 ? le.ciHigh + (ne.ciHigh - le.ciHigh) * me : void 0
          };
        }
      }
      return null;
    }
    const G = M(null), Y = M(!1);
    let B = 0, N = 0, R = 0;
    const j = E(() => G.value !== null ? G.value : p.value), ve = E(() => G.value === null ? null : S(G.value)), de = E(
      () => b.value.filter((X) => !X.isHidden && X.points.length > 0).map((X) => {
        const C = F(X.points, j.value);
        return {
          key: X.key,
          name: X.name,
          unit: X.unit ?? "",
          color: X.resolvedColor,
          val: (C == null ? void 0 : C.y) ?? 0,
          ciLow: C == null ? void 0 : C.ciLow,
          ciHigh: C == null ? void 0 : C.ciHigh,
          yPx: C ? y(C.y) : I.top
        };
      })
    );
    function U(X) {
      var C, z;
      n.value && (Y.value = !0, B = X.clientX, N = d.value, R = p.value, (z = (C = X.currentTarget).setPointerCapture) == null || z.call(C, X.pointerId));
    }
    function O(X) {
      if (!n.value) return;
      const C = n.value.getBoundingClientRect(), z = Math.max(I.left, Math.min(I.left + D.value, X.clientX - C.left));
      if (Y.value) {
        const le = X.clientX - B, ne = R - N, me = -(le / Math.max(1, D.value)) * ne, Ve = m.value, Oe = Math.max(Ve.xMin - N, Math.min(Ve.xMax - R, me));
        d.value = N + Oe, p.value = R + Oe;
      } else
        G.value = $(z), l("hover", { x: G.value });
    }
    function q() {
      Y.value = !1;
    }
    function ee() {
      Y.value = !1, G.value = null, l("hover", { x: null });
    }
    function pe(X) {
      X.preventDefault();
      const C = m.value, z = p.value - d.value, le = Math.max(1e-6, C.xMax - C.xMin), ne = X.deltaY > 0 ? 1.15 : 0.87, me = Math.max(le * 0.08, Math.min(le, z * ne)), Ve = G.value ?? (d.value + p.value) / 2, Oe = (Ve - d.value) / Math.max(1e-6, z);
      let He = Ve - Oe * me, _e = He + me;
      He < C.xMin && (He = C.xMin, _e = Math.min(C.xMax, He + me)), _e > C.xMax && (_e = C.xMax, He = Math.max(C.xMin, _e - me)), d.value = He, p.value = _e;
    }
    function Pe() {
      d.value = m.value.xMin, p.value = m.value.xMax;
    }
    function ye(X) {
      const C = new Set(h.value);
      C.has(X) ? C.delete(X) : C.add(X), h.value = C;
    }
    const Me = E(() => {
      const X = b.value.find((me) => !me.isHidden && me.points.length > 1);
      if (!X) return "";
      const C = m.value, z = Math.max(1e-6, C.xMax - C.xMin);
      let le = 1;
      for (const me of X.points)
        me.y > le && (le = me.y);
      const ne = Math.max(100, c.value - 24);
      return X.points.map((me, Ve) => {
        const Oe = (me.x - C.xMin) / z * ne, He = 20 - me.y / le * 16;
        return `${Ve === 0 ? "M" : "L"} ${Oe.toFixed(1)},${He.toFixed(1)}`;
      }).join(" ");
    }), te = E(() => {
      const X = m.value, C = Math.max(1e-6, X.xMax - X.xMin), z = (d.value - X.xMin) / C * 100, le = (p.value - d.value) / C * 100;
      return {
        left: `${Math.max(0, Math.min(100, z))}%`,
        width: `${Math.max(4, Math.min(100 - z, le))}%`
      };
    });
    let K = "none", ae = 0, $e = 0, Ce = 0;
    function Ye(X, C) {
      C.stopPropagation(), K = X, ae = C.clientX, $e = d.value, Ce = p.value, typeof window < "u" && (window.addEventListener("pointermove", Ze), window.addEventListener("pointerup", We));
    }
    function Ze(X) {
      if (K === "none" || !r.value) return;
      const C = m.value, z = Math.max(1e-6, C.xMax - C.xMin), le = Math.max(1, r.value.getBoundingClientRect().width), ne = (X.clientX - ae) / le * z, me = z * 0.08;
      if (K === "pan") {
        const Ve = Ce - $e, Oe = Math.max(C.xMin - $e, Math.min(C.xMax - Ce, ne));
        d.value = $e + Oe, p.value = $e + Ve + Oe;
      } else K === "left" ? d.value = Math.max(C.xMin, Math.min(Ce - me, $e + ne)) : K === "right" && (p.value = Math.min(C.xMax, Math.max($e + me, Ce + ne)));
    }
    function We() {
      K = "none", typeof window < "u" && (window.removeEventListener("pointermove", Ze), window.removeEventListener("pointerup", We));
    }
    let Ge = null;
    return Ie(() => {
      n.value && (c.value = Math.max(260, n.value.clientWidth || 640), typeof ResizeObserver < "u" && (Ge = new ResizeObserver((X) => {
        var z;
        const C = (z = X[0]) == null ? void 0 : z.contentRect.width;
        C && C > 80 && (c.value = Math.round(C));
      }), Ge.observe(n.value)));
    }), Ae(() => {
      We(), Ge == null || Ge.disconnect();
    }), (X, C) => (s(), u("section", If, [
      f("div", Hf, [
        f("div", Rf, [
          e.title ? (s(), u("span", Ff, k(e.title), 1)) : x("", !0),
          f("span", Wf, [
            Q(re, {
              name: "curve",
              size: 11
            }),
            f("span", null, k(T(j.value)), 1)
          ])
        ]),
        f("div", Of, [
          (s(!0), u(ce, null, ke(de.value, (z) => (s(), u("span", {
            key: z.key,
            class: "vl-tele-item"
          }, [
            f("span", {
              class: "vl-tele-dot shape-circle",
              style: se({ backgroundColor: z.color })
            }, null, 4),
            f("span", Nf, k(z.name), 1),
            f("strong", Yf, k(W(z.val)), 1),
            z.unit ? (s(), u("span", Xf, k(z.unit), 1)) : x("", !0)
          ]))), 128))
        ])
      ]),
      f("div", {
        ref_key: "stageRef",
        ref: n,
        class: L(["vl-chart-stage", { panning: Y.value }]),
        onPointerdown: U,
        onPointermove: O,
        onPointerup: q,
        onPointercancel: q,
        onPointerleave: ee,
        onWheel: pe,
        onDblclick: Pe
      }, [
        e.series.some((z) => z.points.length > 0) ? (s(), u("svg", {
          key: 0,
          class: "vl-chart-svg",
          width: c.value,
          height: e.height,
          viewBox: `0 0 ${c.value} ${e.height}`
        }, [
          f("defs", null, [
            f("clipPath", { id: o }, [
              f("rect", {
                x: I.left,
                y: I.top - 4,
                width: D.value,
                height: A.value + 8
              }, null, 8, Gf)
            ])
          ]),
          f("g", null, [
            (s(!0), u(ce, null, ke(Z.value, (z) => (s(), u(ce, {
              key: z.val
            }, [
              f("line", {
                x1: I.left,
                x2: I.left + D.value,
                y1: z.y,
                y2: z.y,
                class: L(z.val === 0 ? "vl-axis-base" : "vl-axis-grid")
              }, null, 10, Uf),
              f("text", {
                x: I.left - 8,
                y: z.y + 3.5,
                "text-anchor": "end",
                class: "vl-axis-text"
              }, k(z.label), 9, Zf)
            ], 64))), 128))
          ]),
          f("g", null, [
            (s(!0), u(ce, null, ke(J.value, (z, le) => (s(), u(ce, { key: le }, [
              f("line", {
                x1: z.x,
                x2: z.x,
                y1: I.top + A.value,
                y2: I.top + A.value + 4,
                class: "vl-axis-tick"
              }, null, 8, jf),
              f("text", {
                x: z.x,
                y: I.top + A.value + 17,
                "text-anchor": "middle",
                class: "vl-axis-text"
              }, k(z.label), 9, qf)
            ], 64))), 128))
          ]),
          f("g", {
            "clip-path": `url(#${o})`
          }, [
            (s(!0), u(ce, null, ke(e.referenceLines, (z, le) => (s(), u("g", { key: le }, [
              z.x !== void 0 ? (s(), u("line", {
                key: 0,
                x1: S(z.x),
                x2: S(z.x),
                y1: I.top,
                y2: I.top + A.value,
                class: "vl-ref-line"
              }, null, 8, Qf)) : x("", !0),
              z.y !== void 0 ? (s(), u("line", {
                key: 1,
                x1: I.left,
                x2: I.left + D.value,
                y1: y(z.y),
                y2: y(z.y),
                class: "vl-ref-line"
              }, null, 8, _f)) : x("", !0)
            ]))), 128)),
            (s(!0), u(ce, null, ke(b.value, (z) => {
              var le;
              return s(), u(ce, {
                key: z.key
              }, [
                z.isHidden ? x("", !0) : (s(), u(ce, { key: 0 }, [
                  z.areaFill !== !1 ? (s(), u("path", {
                    key: 0,
                    d: w(z.points),
                    fill: z.resolvedColor,
                    "fill-opacity": "0.09"
                  }, null, 8, eh)) : x("", !0),
                  z.points.some((ne) => ne.ciLow !== void 0 && ne.ciHigh !== void 0) ? (s(), u("path", {
                    key: 1,
                    d: P(z.points),
                    fill: z.resolvedColor,
                    "fill-opacity": "0.16"
                  }, null, 8, th)) : x("", !0),
                  (le = z.baselinePoints) != null && le.length ? (s(), u("path", {
                    key: 2,
                    d: H(z.baselinePoints),
                    fill: "none",
                    stroke: z.resolvedColor,
                    "stroke-width": "1.4",
                    "stroke-dasharray": "5 4",
                    "stroke-opacity": "0.58"
                  }, null, 8, ah)) : x("", !0),
                  f("path", {
                    d: H(z.points),
                    fill: "none",
                    stroke: z.resolvedColor,
                    "stroke-width": "2.4",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round"
                  }, null, 8, lh),
                  (s(!0), u(ce, null, ke(z.markers ?? [], (ne, me) => (s(), u("circle", {
                    key: me,
                    cx: S(ne.x),
                    cy: y(ne.y),
                    r: "4.2",
                    fill: "var(--bg-base)",
                    stroke: z.resolvedColor,
                    "stroke-width": "2.2"
                  }, [
                    f("title", null, k(ne.label ?? `${z.name}: ${W(ne.y)}`), 1)
                  ], 8, nh))), 128))
                ], 64))
              ], 64);
            }), 128)),
            ve.value !== null ? (s(), u("g", ih, [
              f("line", {
                x1: ve.value,
                x2: ve.value,
                y1: I.top,
                y2: I.top + A.value,
                class: "vl-crosshair"
              }, null, 8, oh),
              (s(!0), u(ce, null, ke(de.value, (z) => (s(), u("circle", {
                key: z.key,
                cx: ve.value,
                cy: z.yPx,
                r: "4.2",
                fill: z.color,
                stroke: "var(--bg-base)",
                "stroke-width": "2"
              }, null, 8, sh))), 128))
            ])) : x("", !0)
          ], 8, Jf)
        ], 8, Kf)) : (s(), u("div", rh, k(e.emptyText ?? g(a).lineChart.emptyText), 1))
      ], 34),
      e.showScrubber && e.series.some((z) => z.points.length > 1) ? (s(), u("div", {
        key: 0,
        ref_key: "scrubberRef",
        ref: r,
        class: "vl-scrubber shape-rect"
      }, [
        (s(), u("svg", {
          class: "vl-scrubber-svg",
          preserveAspectRatio: "none",
          viewBox: `0 0 ${Math.max(100, c.value - 24)} 22`
        }, [
          f("path", {
            d: Me.value,
            fill: "none",
            stroke: "var(--text-muted)",
            "stroke-opacity": "0.48",
            "stroke-width": "1.3"
          }, null, 8, uh)
        ], 8, ch)),
        f("div", {
          class: "vl-scrubber-win shape-rect",
          style: se(te.value),
          onPointerdown: C[2] || (C[2] = (z) => Ye("pan", z))
        }, [
          f("span", {
            class: "vl-scrub-handle left",
            onPointerdown: C[0] || (C[0] = (z) => Ye("left", z))
          }, null, 32),
          f("span", {
            class: "vl-scrub-handle right",
            onPointerdown: C[1] || (C[1] = (z) => Ye("right", z))
          }, null, 32)
        ], 36)
      ], 512)) : x("", !0),
      e.showLegend && e.series.length ? (s(), u("div", dh, [
        (s(!0), u(ce, null, ke(b.value, (z) => (s(), u("button", {
          key: z.key,
          type: "button",
          class: L(["vl-legend-pill shape-pill", { muted: z.isHidden }]),
          onClick: (le) => ye(z.key)
        }, [
          f("span", {
            class: "vl-legend-dot shape-circle",
            style: se({ backgroundColor: z.resolvedColor })
          }, null, 4),
          f("span", null, k(z.name), 1),
          z.unit ? (s(), u("span", fh, k(z.unit), 1)) : x("", !0)
        ], 10, vh))), 128)),
        f("span", hh, k(g(a).lineChart.legendTip), 1)
      ])) : x("", !0)
    ]));
  }
}), ph = /* @__PURE__ */ he(mh, [["__scopeId", "data-v-404a7d68"]]), gh = {
  key: 0,
  class: "vl-tl-empty"
}, bh = { class: "vl-tl-head shape-rect" }, yh = { class: "vl-tl-date" }, wh = {
  key: 0,
  class: "vl-tl-count shape-pill"
}, kh = { class: "vl-tl-rows" }, xh = ["disabled", "onClick"], $h = { class: "vl-tl-time" }, Mh = { class: "vl-tl-main" }, Sh = { class: "vl-tl-title" }, Ch = {
  key: 0,
  class: "vl-tl-sub"
}, Lh = {
  key: 1,
  class: "vl-tl-badge shape-pill"
}, Th = /* @__PURE__ */ fe({
  __name: "VlTimeline",
  props: {
    items: { default: () => [] },
    groups: { default: () => [] },
    activeId: { default: null },
    clickable: { type: Boolean, default: !0 },
    tone: { default: "primary" },
    emptyText: {}
  },
  emits: ["select"],
  setup(e, { emit: i }) {
    const { messages: a } = Te(), t = e, l = i, o = E(() => {
      if (t.groups.length > 0) return t.groups;
      if (!t.items.length) return [];
      const n = /* @__PURE__ */ new Map();
      for (const r of t.items) {
        const c = r.group || a.value.timeline.allGroup, h = n.get(c) ?? [];
        h.push(r), n.set(c, h);
      }
      return Array.from(n.entries()).map(([r, c]) => ({
        key: r,
        label: r,
        count: c.length,
        items: c
      }));
    });
    return (n, r) => (s(), u("div", {
      class: L(["vl-timeline", `t-${e.tone}`])
    }, [
      o.value.length === 0 ? (s(), u("div", gh, k(e.emptyText ?? g(a).timeline.emptyText), 1)) : x("", !0),
      (s(!0), u(ce, null, ke(o.value, (c) => (s(), u("section", {
        key: c.key,
        class: "vl-tl-group"
      }, [
        f("div", bh, [
          r[0] || (r[0] = f("span", { class: "vl-tl-accent shape-rect" }, null, -1)),
          f("span", yh, k(c.label), 1),
          c.count !== void 0 ? (s(), u("span", wh, k(c.count), 1)) : x("", !0)
        ]),
        f("div", kh, [
          (s(!0), u(ce, null, ke(c.items, (h) => (s(), u("button", {
            key: String(h.id),
            type: "button",
            class: L(["vl-tl-row shape-rect", [
              `it-${h.tone ?? e.tone}`,
              { active: e.activeId !== null && String(e.activeId) === String(h.id), clickable: e.clickable }
            ]]),
            disabled: !e.clickable,
            onClick: (v) => e.clickable && l("select", h)
          }, [
            r[1] || (r[1] = f("span", {
              class: "vl-tl-bar shape-rect",
              "aria-hidden": "true"
            }, null, -1)),
            f("span", $h, k(h.time), 1),
            h.icon ? (s(), be(re, {
              key: 0,
              name: h.icon,
              size: 13,
              class: "vl-tl-icon"
            }, null, 8, ["name"])) : x("", !0),
            f("span", Mh, [
              f("strong", Sh, k(h.title), 1),
              h.subtitle ? (s(), u("small", Ch, k(h.subtitle), 1)) : x("", !0)
            ]),
            h.badge ? (s(), u("span", Lh, k(h.badge), 1)) : x("", !0),
            e.clickable ? (s(), be(re, {
              key: 2,
              name: "chevron-right",
              size: 12,
              class: "vl-tl-arrow"
            })) : x("", !0)
          ], 10, xh))), 128))
        ])
      ]))), 128))
    ], 2));
  }
}), Ph = /* @__PURE__ */ he(Th, [["__scopeId", "data-v-034e33aa"]]);
function Gh() {
  const e = M(!1);
  function i(a, t) {
    const l = t.getScroller();
    if (typeof document > "u" || typeof window > "u") {
      a();
      return;
    }
    const o = document, n = typeof o.startViewTransition == "function", r = typeof window.matchMedia == "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!l || !n || r) {
      a();
      return;
    }
    const c = t.paragraphSelector ?? ".vl-prose p, .reader-prose p", h = l.getBoundingClientRect(), v = Array.from(l.querySelectorAll(c));
    let m = -1, d = 0;
    for (let A = 0; A < v.length; A++) {
      const S = v[A];
      if (!S) continue;
      const y = S.getBoundingClientRect();
      if (y.bottom > h.top + 12) {
        m = A, d = y.top - h.top;
        break;
      }
    }
    const p = Math.min(h.width, t.getWidthPx()), b = Math.min(h.width, t.getNextWidthPx()), V = Math.max(0, Math.round((h.width - p) / 2)), I = Math.max(0, Math.round((h.width - b) / 2)), D = document.documentElement;
    D.style.setProperty("--width-inset-from", `${V}px`), D.style.setProperty("--width-inset-to", `${I}px`), D.dataset.vtKind = "width", e.value = !0, Ue(() => {
      o.startViewTransition(async () => {
        if (a(), await Ue(), m >= 0) {
          const y = l.querySelectorAll(c)[m];
          if (y) {
            const $ = l.getBoundingClientRect().top, T = y.getBoundingClientRect().top;
            l.scrollTop += T - ($ + d);
          }
        }
      }).finished.finally(() => {
        e.value = !1, D.dataset.vtKind === "width" && delete D.dataset.vtKind;
      });
    });
  }
  return {
    isWidthMorphing: e,
    runWidthTransition: i
  };
}
if (typeof document < "u" && typeof window < "u") {
  let e = null, i = null, a = 0, t = 0, l = 0, o = null;
  const n = (r = !1) => {
    const c = e;
    if (e = null, i = null, o !== null && (clearTimeout(o), o = null), !c) return;
    const h = Date.now() - l;
    r || h >= 110 ? c.classList.remove("is-touch-active") : o = setTimeout(() => {
      c.classList.remove("is-touch-active"), o = null;
    }, 110 - h);
  };
  document.addEventListener(
    "pointerdown",
    (r) => {
      var h;
      if (r.pointerType !== "touch" && r.pointerType !== "pen") return;
      const c = (h = r.target) == null ? void 0 : h.closest('button, a, [role="button"]');
      !c || c.hasAttribute("disabled") || (n(!0), e = c, i = r.pointerId, a = r.clientX, t = r.clientY, l = Date.now(), c.classList.add("is-touch-active"));
    },
    { passive: !0 }
  ), document.addEventListener(
    "pointermove",
    (r) => {
      i === null || r.pointerId !== i || Math.hypot(r.clientX - a, r.clientY - t) > 10 && n(!0);
    },
    { passive: !0 }
  ), document.addEventListener(
    "pointerup",
    (r) => {
      i !== null && r.pointerId === i && n(!1);
    },
    { passive: !0 }
  ), document.addEventListener(
    "pointercancel",
    (r) => {
      i !== null && r.pointerId === i && n(!0);
    },
    { passive: !0 }
  );
}
const Vh = {
  VlIcon: re,
  VlButton: yt,
  VlIconButton: At,
  VlBadge: ga,
  VlTag: Ka,
  VlDivider: Nl,
  VlAvatar: mn,
  VlKbd: yn,
  VlShape: dt,
  VlInput: Pn,
  VlTextarea: Rn,
  VlSelect: ai,
  VlSwitch: ri,
  VlCheckbox: hi,
  VlRadioGroup: ki,
  VlSlider: Pi,
  VlStepper: Ri,
  VlSegmentedControl: Xi,
  VlPalettePicker: Oo,
  VlCalendar: wa,
  VlDatePicker: ks,
  VlTimePicker: rl,
  VlDateTimePicker: ur,
  VlTagInput: gr,
  VlFileDropzone: Tr,
  VlTitleBar: Or,
  VlActivityBar: jr,
  VlSideNav: vc,
  VlNavRail: Mc,
  VlBottomDock: cl,
  VlTabBar: Kc,
  VlTabs: Jc,
  VlBreadcrumb: nu,
  VlPagination: vu,
  VlStatusBar: gu,
  VlSteps: Cu,
  VlBackTop: Pu,
  VlScrollArea: Bt,
  VlSplitPane: ul,
  VlPushDrawer: dl,
  VlPanel: Gu,
  VlCard: ad,
  VlAccordion: cd,
  VlPullRefresh: pd,
  VlWorkbenchShell: fd,
  VlSnapPager: wd,
  VlDockSheet: Pd,
  VlSheet: Rd,
  VlDialog: Ud,
  VlToast: Jd,
  VlTooltip: _d,
  VlDropdown: iv,
  VlPopover: dv,
  VlPopconfirm: bv,
  VlContextMenu: Mv,
  VlCommandPalette: Yv,
  VlProgress: tf,
  VlAlert: rf,
  VlEmptyState: hf,
  VlSkeleton: gf,
  VlTable: wf,
  VlStatTile: Tf,
  VlColorSwatch: Df,
  VlLineChart: ph,
  VlTimeline: Ph
}, Uh = {
  install(e) {
    for (const [i, a] of Object.entries(Vh))
      e.component(i, a);
  }
};
export {
  on as ALL_M3_SHAPES,
  tl as ALL_PRESET_PALETTES,
  Bh as ICON_CATEGORIES,
  aa as ICON_REGISTRY,
  Nh as M3_EXPRESSIVE_SHAPES,
  Za as M3_SHAPE_CANONICAL_RECT,
  sn as M3_SHAPE_MAP,
  ja as MONET_HARMONY_OPTIONS,
  ha as PRIDE_PALETTES,
  ya as STANDARD_PALETTES,
  Uh as ValanceUI,
  cd as VlAccordion,
  jr as VlActivityBar,
  rf as VlAlert,
  mn as VlAvatar,
  Pu as VlBackTop,
  ga as VlBadge,
  cl as VlBottomDock,
  nu as VlBreadcrumb,
  yt as VlButton,
  wa as VlCalendar,
  ad as VlCard,
  hi as VlCheckbox,
  Df as VlColorSwatch,
  Yv as VlCommandPalette,
  Mv as VlContextMenu,
  ks as VlDatePicker,
  ur as VlDateTimePicker,
  Ud as VlDialog,
  Nl as VlDivider,
  Pd as VlDockSheet,
  iv as VlDropdown,
  hf as VlEmptyState,
  Tr as VlFileDropzone,
  re as VlIcon,
  At as VlIconButton,
  Pn as VlInput,
  yn as VlKbd,
  ph as VlLineChart,
  Mc as VlNavRail,
  vu as VlPagination,
  Oo as VlPalettePicker,
  Gu as VlPanel,
  bv as VlPopconfirm,
  dv as VlPopover,
  tf as VlProgress,
  pd as VlPullRefresh,
  dl as VlPushDrawer,
  ki as VlRadioGroup,
  Bt as VlScrollArea,
  Xi as VlSegmentedControl,
  ai as VlSelect,
  dt as VlShape,
  Rd as VlSheet,
  vc as VlSideNav,
  gf as VlSkeleton,
  Pi as VlSlider,
  wd as VlSnapPager,
  ul as VlSplitPane,
  Tf as VlStatTile,
  gu as VlStatusBar,
  Ri as VlStepper,
  Cu as VlSteps,
  ri as VlSwitch,
  Kc as VlTabBar,
  wf as VlTable,
  Jc as VlTabs,
  Ka as VlTag,
  gr as VlTagInput,
  Rn as VlTextarea,
  rl as VlTimePicker,
  Ph as VlTimeline,
  Or as VlTitleBar,
  Jd as VlToast,
  _d as VlTooltip,
  fd as VlWorkbenchShell,
  Xh as clearBackHandlers,
  Dh as configureLocale,
  eo as configureThemeMode,
  va as contrastRatio,
  Wh as createLocaleInitScript,
  Yh as createThemeInitScript,
  Uh as default,
  Vl as detectBrowserLocale,
  Qt as dispatchBack,
  el as generateMonetPalette,
  zl as getActiveLocale,
  zh as getAllIconNames,
  Hh as getLocalizedIconGroupLabel,
  Rh as getLocalizedPaletteName,
  Fh as getLocalizedPaletteSubtitle,
  Ih as getLocalizedShapeLabel,
  Pt as getM3ShapePath,
  Gt as getM3ShapePoints,
  la as getPaletteById,
  ia as getVlMessages,
  $t as hexToHsl,
  we as hslToHex,
  Xa as initLocale,
  Oh as morphM3ShapePath,
  Pl as normalizeValanceLocale,
  ji as pickHarmoniousSecondaryHue,
  sl as registerBackHandler,
  Eh as registerIcons,
  Va as relativeLuminance,
  _i as resolvePaletteTokens,
  wt as useBackHandler,
  Kh as useBackNavigation,
  Te as useLocale,
  qt as useNavScrubGesture,
  Ru as usePushDrawerGesture,
  Wa as useSplitResize,
  ll as useThemeMode,
  vl as useToast,
  ka as useViewportTier,
  ka as useViewportTierState,
  Gh as useWidthTransition
};
