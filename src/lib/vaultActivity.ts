import { isVaultChainKey, VAULT_CHAIN_BY_KEY, type VaultChainKey } from './vaultChains'
import { evmTransactionStatus } from './sendEvm'
import { solanaSignatureStatus } from './sendSolana'
import { tronTransactionStatus } from './sendTron'
import { utxoTransactionStatus } from './sendUtxo'

export type ActivityStatus = 'pending' | 'confirmed' | 'failed'

export interface VaultActivityEntry {
  id: string
  /** Stable public fingerprint of the vault (the EVM address). */
  walletId: string
  assetId: string
  chainKey: VaultChainKey
  direction: 'sent' | 'received'
  /** Base units as a decimal integer string. */
  amount: string
  counterparty: string
  txid: string
  status: ActivityStatus
  /** Base units of the network fee, when known. */
  fee?: string
  /** Missing means an ordinary transfer. */
  kind?: 'swap'
  /** The asset received by a swap. */
  toAssetId?: string
  createdAt: number
}

const STORAGE_KEY = 'chaindesk:vault:activity:v1'
const MAX_ENTRIES = 120

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isStatus(value: unknown): value is ActivityStatus {
  return value === 'pending' || value === 'confirmed' || value === 'failed'
}

function parseEntry(value: unknown): VaultActivityEntry | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || value.id.length === 0) return null
  if (typeof value.walletId !== 'string' || value.walletId.length === 0) return null
  if (typeof value.assetId !== 'string' || value.assetId.length === 0) return null
  if (!isVaultChainKey(value.chainKey)) return null
  if (value.direction !== 'sent' && value.direction !== 'received') return null
  if (typeof value.amount !== 'string' || !/^\d+$/.test(value.amount)) return null
  if (typeof value.counterparty !== 'string') return null
  if (typeof value.txid !== 'string' || value.txid.length === 0) return null
  if (!isStatus(value.status)) return null
  if (typeof value.createdAt !== 'number' || !Number.isFinite(value.createdAt)) return null
  const fee =
    typeof value.fee === 'string' && /^\d+$/.test(value.fee) ? value.fee : undefined
  return {
    id: value.id,
    walletId: value.walletId,
    assetId: value.assetId,
    chainKey: value.chainKey,
    direction: value.direction,
    amount: value.amount,
    counterparty: value.counterparty,
    txid: value.txid,
    status: value.status,
    fee,
    kind: value.kind === 'swap' ? 'swap' : undefined,
    toAssetId: typeof value.toAssetId === 'string' ? value.toAssetId : undefined,
    createdAt: value.createdAt,
  }
}

export function loadActivity(): VaultActivityEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(parseEntry)
      .filter((entry): entry is VaultActivityEntry => entry !== null)
      .sort((left, right) => right.createdAt - left.createdAt)
      .slice(0, MAX_ENTRIES)
  } catch {
    return []
  }
}

export function saveActivity(entries: VaultActivityEntry[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_ENTRIES)),
    )
  } catch {
    // Activity history is a convenience; never block a sent transaction on it.
  }
}

export function clearActivity(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures on reset.
  }
}

function makeActivityId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `act_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export interface NewActivityEntry {
  walletId: string
  assetId: string
  chainKey: VaultChainKey
  amount: string
  counterparty: string
  txid: string
  fee?: string
  kind?: 'swap'
  toAssetId?: string
  createdAt?: number
}

export function createActivityEntry(input: NewActivityEntry): VaultActivityEntry {
  return {
    id: makeActivityId(),
    walletId: input.walletId,
    assetId: input.assetId,
    chainKey: input.chainKey,
    direction: 'sent',
    amount: input.amount,
    counterparty: input.counterparty,
    txid: input.txid,
    status: 'pending',
    fee: input.fee,
    kind: input.kind,
    toAssetId: input.toAssetId,
    createdAt: input.createdAt ?? Date.now(),
  }
}

export async function checkActivityStatus(
  entry: VaultActivityEntry,
): Promise<ActivityStatus> {
  const chain = VAULT_CHAIN_BY_KEY[entry.chainKey]
  if (chain.family === 'bitcoin' || chain.family === 'litecoin') {
    return utxoTransactionStatus(chain, entry.txid)
  }
  if (chain.family === 'evm') {
    return evmTransactionStatus(chain, entry.txid)
  }
  if (chain.family === 'solana') {
    return solanaSignatureStatus(entry.txid)
  }
  return tronTransactionStatus(entry.txid)
}

export async function refreshActivityStatuses(
  entries: VaultActivityEntry[],
): Promise<VaultActivityEntry[]> {
  const pending = entries.filter((entry) => entry.status === 'pending')
  if (pending.length === 0) return entries

  const updates = await Promise.allSettled(
    pending.map(async (entry) => ({
      id: entry.id,
      status: await checkActivityStatus(entry),
    })),
  )
  const byId = new Map<string, ActivityStatus>()
  for (const result of updates) {
    if (result.status === 'fulfilled' && result.value.status !== 'pending') {
      byId.set(result.value.id, result.value.status)
    }
  }
  if (byId.size === 0) return entries
  return entries.map((entry) => {
    const status = byId.get(entry.id)
    return status ? { ...entry, status } : entry
  })
}
