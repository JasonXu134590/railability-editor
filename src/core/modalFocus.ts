import { watch, type Ref } from 'vue'

const tabStops = 'button, input, select, textarea, a[href], [tabindex]'

export function hasModalDialog() {
  return document.querySelector('[aria-modal="true"]:not(.sheet-backdrop-leave-active *)') !== null
}

export function useModalFocus(open: () => boolean, content: Ref<HTMLElement | undefined>) {
  let opener: HTMLElement | undefined
  watch(open, active => {
    if (active && document.activeElement instanceof HTMLElement) opener = document.activeElement
  }, { flush: 'sync' })

  watch([open, content], ([active, body], _, cleanup) => {
    const dialog = body?.closest<HTMLElement>('[role="dialog"]')
    if (!active || !dialog) return
    if (!dialog.contains(document.activeElement)) body?.focus({ preventScroll: true })

    function handleTab(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !dialog) return
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>(tabStops)).filter(element =>
        element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') &&
        element.getClientRects().length && getComputedStyle(element).visibility === 'visible')
      const current = controls.indexOf(document.activeElement as HTMLElement)
      const edge = event.shiftKey ? 0 : controls.length - 1
      if (current !== -1 && current !== edge) return
      event.preventDefault()
      const next = event.shiftKey ? controls.at(-1) : controls[0]
      ;(next ?? body)?.focus({ preventScroll: true })
    }

    dialog.addEventListener('keydown', handleTab)
    cleanup(() => {
      dialog.removeEventListener('keydown', handleTab)
      const focused = document.activeElement
      if (opener?.isConnected && (focused === document.body || dialog.contains(focused))) opener.focus({ preventScroll: true })
    })
  }, { flush: 'post' })
}
