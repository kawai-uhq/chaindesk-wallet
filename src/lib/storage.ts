import { CHAIN_BY_KEY, isChainKey, type ChainKey, type EvmChainKey } from './chains'
import { isThemeId, getDefaultTheme, type ThemeId } from './themes'
import { isHttpsUrl } from './url'

const PREFIX = 'chaindesk:'
const KEYS = {
  theme: `${PREFIX}theme`,
  network: `${PREFIX}network`,
  watched: `${PREFIX}watched`,
  tokens: `${PREFIX}tokens`,
  history: `${PREFIX}history`,
} as const

export const LIMITS = {
  watched: 25,
  tokens: 50,
  history: 100,
} as const

export interface WatchedAddress {
  id: string
  kind: 'evm' | 'solana'
  address: string
  label: string
  addedAt: number
}

export interface TrackedToken {
  id: string
  chainKey: EvmChainKey
  address: string
  symbol: string
  name: string
  decimals: number
}

export type TxStatus = 'pending' | 'confirmed' | 'failed'

export interface TxRecord {
  id: string
  chainKey: ChainKey
  networkName: string
  hash: string
  from: string
  to: string
  assetSymbol: string
  /** Base units, stored as a decimal string so JSON stays exact. */
  amount: string
  decimals: number
  direction: 'send'
  timestamp: number
  status: TxStatus
  explorerUrl: string
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function readRaw(key: string): string | null {
  if (!canUseStorage()) return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable (private mode, quota). The app still works
    // for the current session; only persistence is lost.
  }
}

function removeRaw(key: string): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore.
  }
}

function readArray(key: string): unknown[] {
  const raw = readRaw(key)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function loadTheme(): ThemeId {
  const raw = readRaw(KEYS.theme)
  return isThemeId(raw) ? raw : getDefaultTheme()
}

export function saveTheme(theme: ThemeId): void {
  writeRaw(KEYS.theme, theme)
}

export function loadNetworkKey(): ChainKey | null {
  const raw = readRaw(KEYS.network)
  return isChainKey(raw) ? raw : null
}

export function saveNetworkKey(key: ChainKey): void {
  writeRaw(KEYS.network, key)
}

export function loadWatched(): WatchedAddress[] {
  return readArray(KEYS.watched)
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry) => {
      const kind = entry.kind === 'solana' ? 'solana' : entry.kind === 'evm' ? 'evm' : null
      if (!kind) return null
      if (typeof entry.address !== 'string' || !entry.address.trim()) return null
      return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : makeId(),
        kind,
        address: entry.address.trim(),
        label: typeof entry.label === 'string' ? entry.label.slice(0, 40) : '',
        addedAt: typeof entry.addedAt === 'number' ? entry.addedAt : Date.now(),
      } satisfies WatchedAddress
    })
    .filter((entry): entry is WatchedAddress => entry !== null)
    .slice(0, LIMITS.watched)
}

export function saveWatched(list: WatchedAddress[]): void {
  writeRaw(KEYS.watched, JSON.stringify(list.slice(0, LIMITS.watched)))
}

export function loadTokens(): TrackedToken[] {
  return readArray(KEYS.tokens)
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry) => {
      if (typeof entry.chainKey !== 'string' || !isChainKey(entry.chainKey)) return null
      const chain = CHAIN_BY_KEY[entry.chainKey]
      if (chain.kind !== 'evm') return null
      if (typeof entry.address !== 'string' || !entry.address) return null
      if (typeof entry.symbol !== 'string') return null
      if (typeof entry.decimals !== 'number') return null
      return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : makeId(),
        chainKey: entry.chainKey as EvmChainKey,
        address: entry.address,
        symbol: entry.symbol.slice(0, 16),
        name: typeof entry.name === 'string' ? entry.name.slice(0, 60) : entry.symbol,
        decimals: Math.max(0, Math.min(36, Math.floor(entry.decimals))),
      } satisfies TrackedToken
    })
    .filter((entry): entry is TrackedToken => entry !== null)
    .slice(0, LIMITS.tokens)
}

export function saveTokens(list: TrackedToken[]): void {
  writeRaw(KEYS.tokens, JSON.stringify(list.slice(0, LIMITS.tokens)))
}

export function loadHistory(): TxRecord[] {
  const statuses: TxStatus[] = ['pending', 'confirmed', 'failed']
  return readArray(KEYS.history)
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry) => {
      if (typeof entry.chainKey !== 'string' || !isChainKey(entry.chainKey)) return null
      if (typeof entry.hash !== 'string' || !entry.hash) return null
      if (typeof entry.amount !== 'string' || !/^\d+$/.test(entry.amount)) return null
      if (typeof entry.decimals !== 'number' || entry.decimals < 0) return null
      const status = statuses.includes(entry.status as TxStatus)
        ? (entry.status as TxStatus)
        : 'pending'
      return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : makeId(),
        chainKey: entry.chainKey,
        networkName: typeof entry.networkName === 'string' ? entry.networkName : entry.chainKey,
        hash: entry.hash,
        from: typeof entry.from === 'string' ? entry.from : '',
        to: typeof entry.to === 'string' ? entry.to : '',
        assetSymbol: typeof entry.assetSymbol === 'string' ? entry.assetSymbol : '?',
        amount: entry.amount,
        decimals: Math.max(0, Math.min(36, Math.floor(entry.decimals))),
        direction: 'send',
        timestamp: typeof entry.timestamp === 'number' ? entry.timestamp : Date.now(),
        status,
        explorerUrl:
          typeof entry.explorerUrl === 'string' && isHttpsUrl(entry.explorerUrl)
            ? entry.explorerUrl
            : '',
      } satisfies TxRecord
    })
    .filter((entry): entry is TxRecord => entry !== null)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, LIMITS.history)
}

export function saveHistory(list: TxRecord[]): void {
  writeRaw(KEYS.history, JSON.stringify(list.slice(0, LIMITS.history)))
}

export function clearAppData(): void {
  Object.values(KEYS).forEach(removeRaw)
}
