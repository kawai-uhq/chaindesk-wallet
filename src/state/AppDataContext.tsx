import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { CHAIN_BY_KEY, type EvmChainKey } from '../lib/chains'
import {
  LIMITS,
  loadHistory,
  loadTokens,
  loadWatched,
  makeId,
  saveHistory,
  saveTokens,
  saveWatched,
  type TrackedToken,
  type TxRecord,
  type WatchedAddress,
} from '../lib/storage'
import { addressesEqual, normalizeLabel, validateRecipient } from '../lib/validation'
import type { Erc20Metadata } from '../lib/tokens'

export interface ActionResult {
  ok: boolean
  error?: string
}

interface AppDataValue {
  watched: WatchedAddress[]
  tokens: TrackedToken[]
  history: TxRecord[]
  addWatched: (kind: 'evm' | 'solana', address: string, label: string) => ActionResult
  removeWatched: (id: string) => void
  addToken: (chainKey: EvmChainKey, metadata: Erc20Metadata) => ActionResult
  removeToken: (id: string) => void
  addHistory: (record: Omit<TxRecord, 'id'>) => string
  updateHistory: (id: string, patch: Partial<Omit<TxRecord, 'id'>>) => void
  clearHistory: () => void
  resetAppData: () => void
}

const AppDataContext = createContext<AppDataValue | null>(null)

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [watched, setWatched] = useState<WatchedAddress[]>(() => loadWatched())
  const [tokens, setTokens] = useState<TrackedToken[]>(() => loadTokens())
  const [history, setHistory] = useState<TxRecord[]>(() => loadHistory())

  useEffect(() => {
    saveWatched(watched)
  }, [watched])

  useEffect(() => {
    saveTokens(tokens)
  }, [tokens])

  useEffect(() => {
    saveHistory(history)
  }, [history])

  const addWatched = useCallback(
    (kind: 'evm' | 'solana', address: string, label: string): ActionResult => {
      const trimmed = address.trim()
      if (!trimmed) return { ok: false, error: 'Enter an address to watch.' }

      const validationChain =
        kind === 'evm' ? CHAIN_BY_KEY['sepolia'] : CHAIN_BY_KEY['solana-devnet']
      const error = validateRecipient(validationChain, trimmed)
      if (error) return { ok: false, error }

      if (watched.some((entry) => entry.kind === kind && addressesEqual(kind, entry.address, trimmed))) {
        return { ok: false, error: 'That address is already on your watchlist.' }
      }
      if (watched.length >= LIMITS.watched) {
        return { ok: false, error: `Watchlist is full (${LIMITS.watched} addresses).` }
      }

      setWatched((current) => [
        {
          id: makeId(),
          kind,
          address: trimmed,
          label: normalizeLabel(label) || (kind === 'evm' ? 'Watched EVM address' : 'Watched Solana address'),
          addedAt: Date.now(),
        },
        ...current,
      ])
      return { ok: true }
    },
    [watched],
  )

  const removeWatched = useCallback((id: string) => {
    setWatched((current) => current.filter((entry) => entry.id !== id))
  }, [])

  const addToken = useCallback(
    (chainKey: EvmChainKey, metadata: Erc20Metadata): ActionResult => {
      if (tokens.some((token) => token.chainKey === chainKey && token.address.toLowerCase() === metadata.address.toLowerCase())) {
        return { ok: false, error: 'That token is already tracked on this network.' }
      }
      if (tokens.length >= LIMITS.tokens) {
        return { ok: false, error: `Token list is full (${LIMITS.tokens}).` }
      }
      setTokens((current) => [
        {
          id: makeId(),
          chainKey,
          address: metadata.address,
          symbol: metadata.symbol,
          name: metadata.name,
          decimals: metadata.decimals,
        },
        ...current,
      ])
      return { ok: true }
    },
    [tokens],
  )

  const removeToken = useCallback((id: string) => {
    setTokens((current) => current.filter((token) => token.id !== id))
  }, [])

  const addHistory = useCallback((record: Omit<TxRecord, 'id'>) => {
    const id = makeId()
    setHistory((current) => [{ ...record, id }, ...current].slice(0, LIMITS.history))
    return id
  }, [])

  const updateHistory = useCallback((id: string, patch: Partial<Omit<TxRecord, 'id'>>) => {
    setHistory((current) =>
      current.map((record) => (record.id === id ? { ...record, ...patch } : record)),
    )
  }, [])

  const clearHistory = useCallback(() => {
    setHistory([])
  }, [])

  const resetAppData = useCallback(() => {
    setWatched([])
    setTokens([])
    setHistory([])
  }, [])

  const value = useMemo<AppDataValue>(
    () => ({
      watched,
      tokens,
      history,
      addWatched,
      removeWatched,
      addToken,
      removeToken,
      addHistory,
      updateHistory,
      clearHistory,
      resetAppData,
    }),
    [
      watched,
      tokens,
      history,
      addWatched,
      removeWatched,
      addToken,
      removeToken,
      addHistory,
      updateHistory,
      clearHistory,
      resetAppData,
    ],
  )

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData(): AppDataValue {
  const context = useContext(AppDataContext)
  if (!context) throw new Error('useAppData must be used inside AppDataProvider')
  return context
}
