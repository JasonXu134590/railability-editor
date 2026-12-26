function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInline(escaped: string): string {
  // Protect inline code spans first using a token that cannot collide with input text
  let token = '\u0000C'
  while (escaped.includes(token)) token += '_'
  const codes: string[] = []
  let out = escaped.replace(/`([^`\n]+)`/g, (_m, code: string) => {
    const idx = codes.length
    codes.push(`<code class="ai-md-code">${code}</code>`)
    return `${token}${idx}\u0000`
  })
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
  const restore = new RegExp(`${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)\\u0000`, 'g')
  out = out.replace(restore, (_m, idx: string) => codes[Number(idx)] ?? '')
  return out
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed)
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split('|').map(cell => cell.trim())
}

/**
 * Lightweight, XSS-safe Markdown renderer for AI assistant responses.
 * All raw HTML is escaped before applying Markdown formatting.
 */
export function renderAiMarkdown(markdown: string): string {
  if (!markdown) return ''
  const escaped = escapeHtml(markdown.replace(/\r\n?/g, '\n'))
  const lines = escaped.split('\n')
  const blocks: string[] = []

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push(`<pre class="ai-md-pre"><code>${codeLines.join('\n')}</code></pre>`)
      continue
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      blocks.push(`<h4 class="ai-md-h">${renderInline(headingMatch[2])}</h4>`)
      i += 1
      continue
    }

    // Horizontal rule
    if (/^([-*_]){3,}$/.test(trimmed)) {
      blocks.push('<hr class="ai-md-hr" />')
      i += 1
      continue
    }

    // GFM Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(lines[i])
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]))
        i += 1
      }
      const thead = `<thead><tr>${headers.map(h => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`
      const tbody = rows.length
        ? `<tbody>${rows.map(r => `<tr>${headers.map((_, col) => `<td>${renderInline(r[col] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>`
        : ''
      blocks.push(`<div class="ai-md-table-wrap"><table class="ai-md-table">${thead}${tbody}</table></div>`)
      continue
    }

    // Blockquote
    if (trimmed.startsWith('&gt;')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('&gt;')) {
        quoteLines.push(renderInline(lines[i].trim().replace(/^&gt;\s?/, '')))
        i += 1
      }
      blocks.push(`<blockquote class="ai-md-quote">${quoteLines.join('<br />')}</blockquote>`)
      continue
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*+]\s+/, ''))}</li>`)
        i += 1
      }
      blocks.push(`<ul class="ai-md-list">${items.join('')}</ul>`)
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`)
        i += 1
      }
      blocks.push(`<ol class="ai-md-list">${items.join('')}</ol>`)
      continue
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^([-*_]){3,}$/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('&gt;') &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(renderInline(lines[i]))
      i += 1
    }
    blocks.push(`<p class="ai-md-p">${paraLines.join('<br />')}</p>`)
  }

  return blocks.join('')
}
