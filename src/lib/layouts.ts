import { useSyncExternalStore } from 'react'

export type LayoutId = 'classic' | 'aurora' | 'pocket'

export const LAYOUTS: { id: LayoutId; name: string; description: string }[] = [
  { id: 'classic', name: 'Classic', description: 'The original ChainDesk look, with five colour themes.' },
  { id: 'aurora', name: 'Aurora', description: 'Dark, desktop-wallet style with a portfolio ring.' },
  { id: 'pocket', name: 'Pocket', description: 'Light, mobile-wallet style with a balance card.' },
]

const KEY = 'chaindesk:layout'
const listeners = new Set<() => void>()

export function isLayoutId(value: unknown): value is LayoutId {
  return LAYOUTS.some((layout) => layout.id === value)
}

function read(): LayoutId {
  if (typeof document === 'undefined') return 'classic'
  const current = document.documentElement.getAttribute('data-layout')
  return isLayoutId(current) ? current : 'classic'
}

export function setLayout(next: LayoutId): void {
  document.documentElement.setAttribute('data-layout', next)
  try {
    window.localStorage.setItem(KEY, next)
  } catch {
    // The choice still applies for this session.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useLayout(): LayoutId {
  return useSyncExternalStore(subscribe, read, read)
}
