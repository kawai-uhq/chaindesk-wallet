import { parseVaultRecord, type VaultRecord } from './vaultCrypto'

const VAULT_KEY = 'chaindesk:vault:v1'
const VAULT_SETTINGS_KEY = 'chaindesk:vault:settings:v1'

export const AUTO_LOCK_OPTIONS = [
  { value: 1, label: 'After 1 minute' },
  { value: 5, label: 'After 5 minutes' },
  { value: 15, label: 'After 15 minutes' },
  { value: 30, label: 'After 30 minutes' },
  { value: 60, label: 'After 1 hour' },
  { value: 0, label: 'Never (not recommended)' },
] as const

export type AutoLockMinutes = (typeof AUTO_LOCK_OPTIONS)[number]['value']

export interface VaultSettings {
  autoLockMinutes: AutoLockMinutes
  hideBalances: boolean
  mainnetAcknowledged: boolean
}

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
  autoLockMinutes: 5,
  hideBalances: false,
  mainnetAcknowledged: false,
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
    // The vault still works for this session if storage is unavailable, but
    // the onboarding flow warns that it could not be persisted.
    throw new Error('Browser storage is unavailable, so the vault could not be saved.')
  }
}

export function loadVault(): VaultRecord | null {
  const raw = readRaw(VAULT_KEY)
  if (!raw) return null
  try {
    return parseVaultRecord(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveVault(record: VaultRecord): void {
  writeRaw(VAULT_KEY, JSON.stringify(record))
}

export function clearVault(): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.removeItem(VAULT_KEY)
  } catch {
    // Ignore storage failures during reset; the in-memory session is cleared
    // by the provider regardless.
  }
}

function isAutoLockValue(value: unknown): value is AutoLockMinutes {
  return AUTO_LOCK_OPTIONS.some((option) => option.value === value)
}

export function loadVaultSettings(): VaultSettings {
  const raw = readRaw(VAULT_SETTINGS_KEY)
  if (!raw) return DEFAULT_VAULT_SETTINGS
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_VAULT_SETTINGS
    const candidate = parsed as Partial<VaultSettings>
    return {
      autoLockMinutes: isAutoLockValue(candidate.autoLockMinutes)
        ? candidate.autoLockMinutes
        : DEFAULT_VAULT_SETTINGS.autoLockMinutes,
      hideBalances:
        typeof candidate.hideBalances === 'boolean'
          ? candidate.hideBalances
          : DEFAULT_VAULT_SETTINGS.hideBalances,
      mainnetAcknowledged:
        typeof candidate.mainnetAcknowledged === 'boolean'
          ? candidate.mainnetAcknowledged
          : DEFAULT_VAULT_SETTINGS.mainnetAcknowledged,
    }
  } catch {
    return DEFAULT_VAULT_SETTINGS
  }
}

export function saveVaultSettings(settings: VaultSettings): void {
  try {
    writeRaw(VAULT_SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Preferences are non-critical; keep them for the current session.
  }
}

export interface VaultBackup {
  format: 'chaindesk-encrypted-vault'
  version: 1
  exportedAt: string
  record: VaultRecord
}

export function buildVaultBackup(record: VaultRecord): string {
  const backup: VaultBackup = {
    format: 'chaindesk-encrypted-vault',
    version: 1,
    exportedAt: new Date().toISOString(),
    record,
  }
  return JSON.stringify(backup, null, 2)
}

export function parseVaultBackup(raw: string): VaultRecord {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('That file is not a ChainDesk vault backup.')
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('That file is not a ChainDesk vault backup.')
  }
  const candidate = parsed as { format?: unknown; version?: unknown; record?: unknown }
  if (candidate.format !== 'chaindesk-encrypted-vault' || candidate.version !== 1) {
    throw new Error('That file is not a ChainDesk vault backup.')
  }
  const record = parseVaultRecord(candidate.record)
  if (!record) throw new Error('The encrypted vault in that backup is not valid.')
  return record
}
