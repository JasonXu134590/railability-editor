import { registerIcons, type IconNode } from '@mizauka/valance-ui-vue'

/**
 * Custom flat-geometric rail editor icons registered into ValanceUI's icon registry.
 * All icons follow ValanceUI's 24×24 source geometry, normalized to the ValanceUI viewBox at registration.
 */
const EDITOR_ICONS: Record<string, IconNode[]> = {
  'rail-select': [
    { tag: 'path', attrs: { d: 'm5 3 14 9-7 1-3 7L5 3Z', fill: 'currentColor', 'stroke-linejoin': 'round' } },
  ],
  'rail-pan': [
    { tag: 'path', attrs: { d: 'M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4' } },
  ],
  'rail-box-select': [
    { tag: 'rect', attrs: { x: 4, y: 4, width: 16, height: 16, 'stroke-dasharray': '3 3' } },
  ],
  'rail-line': [
    { tag: 'path', attrs: { d: 'M4 19v-7h8V5h8' } },
    { tag: 'circle', attrs: { cx: 4, cy: 19, r: 2.5, fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: 20, cy: 5, r: 2.5, fill: 'currentColor' } },
  ],
  'rail-shape': [
    { tag: 'rect', attrs: { x: 3, y: 3, width: 12, height: 12 } },
    { tag: 'circle', attrs: { cx: 16, cy: 16, r: 5 } },
  ],
  'rail-station': [
    { tag: 'circle', attrs: { cx: 12, cy: 12, r: 8 } },
    { tag: 'circle', attrs: { cx: 12, cy: 12, r: 3.5, fill: 'currentColor', stroke: 'none' } },
  ],
  'rail-text': [
    { tag: 'path', attrs: { d: 'M5 7V4h14v3M12 4v16M8 20h8' } },
  ],
  'rail-connect': [
    { tag: 'circle', attrs: { cx: 5, cy: 12, r: 3.5 } },
    { tag: 'circle', attrs: { cx: 19, cy: 12, r: 3.5 } },
    { tag: 'path', attrs: { d: 'M9 10h6M9 14h6' } },
  ],
  'rail-node': [
    { tag: 'path', attrs: { d: 'M2 19 10 11l4 2 8-8' } },
    { tag: 'rect', attrs: { x: 8, y: 9, width: 7, height: 7, fill: 'currentColor' } },
  ],
  'rail-media': [
    { tag: 'rect', attrs: { x: 3, y: 3, width: 7, height: 7 } },
    { tag: 'rect', attrs: { x: 14, y: 3, width: 7, height: 7 } },
    { tag: 'rect', attrs: { x: 3, y: 14, width: 7, height: 7 } },
    { tag: 'path', attrs: { d: 'm17.5 13 4.5 4.5-4.5 4.5-4.5-4.5Z' } },
  ],
  'rail-brush': [
    { tag: 'rect', attrs: { x: 3, y: 3, width: 14, height: 6 } },
    { tag: 'path', attrs: { d: 'M17 6h4v7H11v3' } },
    { tag: 'rect', attrs: { x: 9, y: 16, width: 4, height: 6 } },
  ],
  'rail-layers': [
    { tag: 'path', attrs: { d: 'm3 7 9-4 9 4-9 4-9-4ZM3 12l9 4 9-4M3 17l9 4 9-4' } },
  ],
  'rail-styles': [
    { tag: 'path', attrs: { d: 'M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h3a5 5 0 0 0 0-10h-4Z' } },
    { tag: 'circle', attrs: { cx: 7, cy: 11, r: 1, fill: 'currentColor', stroke: 'none' } },
    { tag: 'circle', attrs: { cx: 9, cy: 7.5, r: 1, fill: 'currentColor', stroke: 'none' } },
    { tag: 'circle', attrs: { cx: 13.5, cy: 6.5, r: 1, fill: 'currentColor', stroke: 'none' } },
  ],
  'rail-toolbox': [
    { tag: 'path', attrs: { d: 'M8 7V4h8v3M3 7h18v14H3ZM3 12h18M10 10v4h4v-4Z' } },
  ],
  'rail-ai': [
    { tag: 'path', attrs: { d: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z' } },
    { tag: 'path', attrs: { d: 'M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z' } },
  ],
  'rail-undo': [
    { tag: 'path', attrs: { d: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v3' } },
  ],
  'rail-redo': [
    { tag: 'path', attrs: { d: 'm15 5 5 5-5 5M20 10H10a6 6 0 0 0-6 6v3' } },
  ],
  'rail-fit': [
    { tag: 'path', attrs: { d: 'M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5M8 12h8M12 8v8' } },
  ],
  'rail-minimap': [
    { tag: 'rect', attrs: { x: 3, y: 4, width: 18, height: 16 } },
    { tag: 'rect', attrs: { x: 12, y: 10, width: 6, height: 6 } },
  ],
  'rail-bookmark': [
    { tag: 'path', attrs: { d: 'M6 3h12v18l-6-4-6 4z' } },
  ],
  'rail-lock': [
    { tag: 'rect', attrs: { x: 5, y: 11, width: 14, height: 10 } },
    { tag: 'path', attrs: { d: 'M8 11V7a4 4 0 0 1 8 0v4' } },
  ],
  'rail-unlock': [
    { tag: 'rect', attrs: { x: 5, y: 11, width: 14, height: 10 } },
    { tag: 'path', attrs: { d: 'M8 11V7a4 4 0 0 1 7.5-2' } },
  ],
  'rail-locate': [
    { tag: 'circle', attrs: { cx: 12, cy: 12, r: 5 } },
    { tag: 'path', attrs: { d: 'M12 2v4M12 18v4M2 12h4M18 12h4' } },
  ],
  'rail-panel-grip': [
    { tag: 'path', attrs: { d: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', 'stroke-width': 3, 'stroke-linecap': 'round' } },
  ],
  'rail-panel-layout': [
    { tag: 'path', attrs: { d: 'M3 4h18v16H3zM3 10h18M9 10v10' } },
  ],
  'rail-panel-resize': [
    { tag: 'path', attrs: { d: 'M20 5 5 20M20 11l-9 9M20 17l-3 3' } },
  ],
}

export function registerEditorIcons(): void {
  registerIcons(Object.fromEntries(Object.entries(EDITOR_ICONS).map(([name, nodes]) => [
    name,
    nodes.map(node => ({
      ...node,
      attrs: { stroke: 'currentColor', 'stroke-width': 1.8, transform: 'scale(.6666667)', ...node.attrs },
    })),
  ])))
}
