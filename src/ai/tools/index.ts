import type { AiToolDefinition } from '../types'
import { readMapTool } from './coreTools'
import { mapScriptTool, queryMapScriptTool } from './mapScript'
import { readTools } from './readTools'
import { layoutAudit } from './stationLayout'
import { writeTools } from './writeTools'

const captureViewportTool = readTools.find((t) => t.name === 'capture_viewport')!

/**
 * Streamlined 5-tool core for the built-in AI assistant:
 * - read_map: inspect groups, lines, stations, styles, layers, or audit structure
 * - query_map_script: read-only sandboxed JS analysis (works in read-only mode, supports map.getMany & field projection)
 * - run_map_script: full-expressiveness sandboxed JS map scripting (atomic & undoable)
 * - inspect_label_layout: quantitative geometry & label-collision audit
 * - capture_viewport: full-scene rendered PNG visual inspection (with station labels)
 */
export const aiTools: AiToolDefinition[] = [
  readMapTool,
  queryMapScriptTool,
  mapScriptTool,
  layoutAudit,
  captureViewportTool,
]

export { mapScriptTool, queryMapScriptTool, readMapTool, readTools, writeTools }
