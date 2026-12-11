import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  clearActivity,
  createActivityEntry,
  loadActivity,
  refreshActivityStatuses,
  saveActivity,
  type NewActivityEntry,
  type VaultActivityEntry,
} from '../lib/vaultActivity'
import { useVault } from './VaultContext'

interface ActivityValue {
  entries: VaultActivityEntry[]
  record: (input: Omit<NewActivityEntry, 'walletId'>) => VaultActivityEntry | null
  refresh: () => Promise<void>
  refreshing: boolean
  clear: () => void
}

const ActivityContext = createContext<ActivityValue | null>(null)

export function ActivityProvider({ children }: { children: ReactNode }) {
  const { status, addresses } = useVault()
  const [allEntries, setAllEntries] = useState<VaultActivityEntry[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const refreshingRef = useRef(false)
  const walletId = addresses?.evm ?? null

  useEffect(() => {
    setAllEntries(status === 'unlocked' ? loadActivity() : [])
  }, [status])

  const entries = useMemo(
    () =>
      walletId
        ? allEntries.filter((entry) => entry.walletId === walletId)
        : [],
    [allEntries, walletId],
  )

  const persist = useCallback((next: VaultActivityEntry[]) => {
    saveActivity(next)
    setAllEntries(next)
  }, [])

  const record = useCallback(
    (input: Omit<NewActivityEntry, 'walletId'>) => {
      if (!walletId) return null
      const entry = createActivityEntry({ ...input, walletId })
      const next = [entry, ...loadActivity()].slice(0, 120)
      persist(next)
      return entry
    },
    [persist, walletId],
  )

  const refresh = useCallback(async () => {
    if (!walletId || refreshingRef.current) return
    refreshingRef.current = true
    setRefreshing(true)
    try {
      const current = loadActivity()
      const updated = await refreshActivityStatuses(current)
      if (updated !== current) persist(updated)
    } finally {
      refreshingRef.current = false
      setRefreshing(false)
    }
  }, [persist, walletId])

  const clear = useCallback(() => {
    if (!walletId) {
      clearActivity()
      setAllEntries([])
      return
    }
    const remaining = loadActivity().filter((entry) => entry.walletId !== walletId)
    persist(remaining)
  }, [persist, walletId])

  useEffect(() => {
    if (status !== 'unlocked' || !walletId) return
    void refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, 20_000)
    return () => window.clearInterval(timer)
  }, [refresh, status, walletId])

  const value = useMemo<ActivityValue>(
    () => ({ entries, record, refresh, refreshing, clear }),
    [entries, record, refresh, refreshing, clear],
  )

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>
}

export function useActivity(): ActivityValue {
  const context = useContext(ActivityContext)
  if (!context) throw new Error('useActivity must be used inside ActivityProvider')
  return context
}
