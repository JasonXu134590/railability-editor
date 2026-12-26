import { renderAiMarkdown } from '@/ai/markdown'
import { sanitizeFilename } from '@/core/storage'
import { t } from '@/core/i18n'

const MARKDOWN_PRINT_STYLES = `
@page { size: A4; margin: 16mm 18mm; }
* { box-sizing: border-box; }
body {
  margin: 0;
  color: #18181b;
  background: #ffffff;
  font: 10.5pt/1.68 system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.ai-md-h { margin: 14pt 0 6pt; font-weight: 700; line-height: 1.35; break-after: avoid; }
.ai-md-h:first-child { margin-top: 0; }
h1.ai-md-h { font-size: 16pt; border-bottom: 1px solid #e4e4e7; padding-bottom: 4pt; }
h2.ai-md-h { font-size: 13pt; border-bottom: 1px solid #f4f4f5; padding-bottom: 3pt; }
h3.ai-md-h { font-size: 11.5pt; }
h4.ai-md-h, h5.ai-md-h, h6.ai-md-h { font-size: 10.5pt; }
.ai-md-p { margin: 0 0 8pt; }
.ai-md-p:last-child { margin-bottom: 0; }
.ai-md-list { margin: 0 0 8pt; padding-left: 18pt; }
.ai-md-list li { margin-bottom: 3pt; }
.ai-md-quote {
  margin: 8pt 0;
  padding: 5pt 10pt;
  border-left: 3pt solid #a1a1aa;
  color: #3f3f46;
  background: #fafafa;
}
.ai-md-hr { border: 0; border-top: 1px solid #e4e4e7; margin: 12pt 0; }
.ai-md-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 9pt;
  background: #f4f4f5;
  padding: 1pt 3.5pt;
  border-radius: 3pt;
}
.ai-md-pre {
  margin: 8pt 0;
  padding: 8pt 10pt;
  background: #f4f4f5;
  border: 1px solid #e4e4e7;
  border-radius: 4pt;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 8.5pt;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  break-inside: avoid;
}
.ai-md-table-wrap { margin: 8pt 0; }
.ai-md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 9pt;
  line-height: 1.45;
}
.ai-md-table thead { display: table-header-group; }
.ai-md-table tr { break-inside: avoid; }
.ai-md-table th, .ai-md-table td {
  border: 1px solid #d4d4d8;
  padding: 4.5pt 7pt;
  text-align: left;
  vertical-align: top;
  word-break: break-word;
}
.ai-md-table th { background: #f4f4f5; font-weight: 600; }
`

function suggestTitle(markdown: string, docName?: string): string {
  const heading = markdown.match(/^\s*#{1,3}\s+(.+)$/m)?.[1]?.replace(/[*`#]/g, '').trim()
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const base = heading || `${docName || 'rail-map'}-ai-${stamp}`
  return sanitizeFilename(base, 'pdf').replace(/\.pdf$/i, '')
}

/**
 * Lightweight, zero-dependency Markdown-to-PDF export for a single AI reply.
 * Reuses `renderAiMarkdown` and the existing `.print-frame` hidden-iframe print flow.
 */
export function exportMarkdownPdf(markdown: string, docName?: string): void {
  if (!markdown.trim()) return
  const iframe = document.createElement('iframe')
  iframe.className = 'print-frame'
  iframe.title = t('导出 PDF')
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    iframe.remove()
  }

  try {
    document.body.append(iframe)
    const doc = iframe.contentDocument!
    doc.title = suggestTitle(markdown, docName)
    const style = doc.createElement('style')
    style.textContent = MARKDOWN_PRINT_STYLES
    doc.head.append(style)
    doc.body.innerHTML = `<main>${renderAiMarkdown(markdown)}</main>`

    const win = iframe.contentWindow
    if (!win) {
      cleanup()
      return
    }
    win.addEventListener('afterprint', cleanup, { once: true })
    win.focus()
    win.print()
    setTimeout(cleanup, 300_000)
  } catch (err) {
    cleanup()
    throw err
  }
}
