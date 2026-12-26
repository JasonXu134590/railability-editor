import type { FunctionDirective } from 'vue'

// Valance 0.5.0-alpha.1 omits pressed states and full labels for icon-only segments.
type SegmentLabels = readonly { ariaLabel: string }[]
export const vSegmentAccessibility: FunctionDirective<HTMLElement, SegmentLabels | undefined> = (root, { value }) => {
  root.querySelectorAll('button').forEach((button, index) => {
    const label = value?.[index]?.ariaLabel ?? button.textContent?.trim()
    if (label) button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(button.classList.contains('active')))
  })
}
