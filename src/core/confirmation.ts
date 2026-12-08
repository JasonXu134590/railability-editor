import { inject, type InjectionKey } from 'vue'

export interface Confirmation {
  title: string
  description?: string
  accept?: string
  danger?: boolean
}

export const confirmationKey: InjectionKey<(request: Confirmation) => Promise<boolean>> = Symbol('confirmation')

export function useConfirmation() {
  const ask = inject(confirmationKey)
  if (!ask) throw new Error('Editor confirmation dialog is unavailable')
  return ask
}
