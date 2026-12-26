import { reactive } from 'vue'

export type ExportDisclaimerKind = 'image' | 'pdf'

const STORAGE_KEYS: Record<ExportDisclaimerKind, string> = {
  image: 'railx.exportDisclaimerSeen.image',
  pdf: 'railx.exportDisclaimerSeen.pdf',
}

function readSeen(kind: ExportDisclaimerKind): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS[kind]) === '1'
  } catch {
    return false
  }
}

export const exportDisclaimerSeen = reactive<Record<ExportDisclaimerKind, boolean>>({
  image: readSeen('image'),
  pdf: readSeen('pdf'),
})

export function markExportDisclaimerSeen(kind: ExportDisclaimerKind): void {
  exportDisclaimerSeen[kind] = true
  try {
    localStorage.setItem(STORAGE_KEYS[kind], '1')
  } catch {
    // ignore storage errors
  }
}

export interface ExportDisclaimerClause {
  title: string
  body: string
}

const COMMON_CLAUSES_BEFORE: ExportDisclaimerClause[] = [
  {
    title: '编辑器输出许可',
    body: '在您拥有作品著作权且遵守相关版权及法律法规的前提下，本编辑器允许您将由本编辑器导出的图片（PNG）、SVG 或 PDF 用于商业或其他合法用途。',
  },
  {
    title: '样式包与视觉元素权利',
    body: '作品中所使用的样式包、线路/车站样式、图标及其他外部视觉素材，其著作权、商标权等相关权利归对应权利人或运营机构所有；在用于商业或公开传播前，您应自行核实并取得合法许可或授权。',
  },
]

const FONT_CLAUSE: Record<ExportDisclaimerKind, ExportDisclaimerClause> = {
  image: {
    title: '字体与系统 Emoji 授权',
    body: '作品引用的本地或第三方字体版权归相应权利方所有。若含 Emoji，系统默认字体（如 macOS/iOS 的 Apple Color Emoji、Windows 的 Segoe UI Emoji）可能受系统协议限制而不可商用，请自行核实授权或替换为开源字体/图标。',
  },
  pdf: {
    title: 'PDF 内置印刷字体许可',
    body: '矢量 PDF 内置的字形轮廓源自 Noto Sans CJK SC Regular（SIL OFL 1.1 许可），允许随文档用于商业或非商业印刷与分发；若作品包含嵌入图片或其他外部素材，仍须自行确认其授权范围。',
  },
}

const RESPONSIBILITY_CLAUSE: ExportDisclaimerClause = {
  title: '责任承担',
  body: '您确认已充分理解并接受上述条款。因导出内容、所选样式、字体或其他素材引发的一切版权纠纷及法律责任，均由导出者自行承担，本编辑器及开发者不承担连带责任。',
}

export function getExportDisclaimerClauses(kind: ExportDisclaimerKind): ExportDisclaimerClause[] {
  return [...COMMON_CLAUSES_BEFORE, FONT_CLAUSE[kind], RESPONSIBILITY_CLAUSE]
}
