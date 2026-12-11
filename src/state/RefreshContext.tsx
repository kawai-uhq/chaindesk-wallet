import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

interface RefreshValue {
  nonce: number
  refresh: () => void
}

const RefreshContext = createContext<RefreshValue | null>(null)

export function RefreshProvider({ children }: { children: ReactNode }) {
  const [nonce, setNonce] = useState(0)
  const refresh = useCallback(() => setNonce((current) => current + 1), [])
  const value = useMemo(() => ({ nonce, refresh }), [nonce, refresh])
  return <RefreshContext.Provider value={value}>{children}</RefreshContext.Provider>
}

export function useRefresh(): RefreshValue {
  const context = useContext(RefreshContext)
  if (!context) throw new Error('useRefresh must be used inside RefreshProvider')
  return context
}
