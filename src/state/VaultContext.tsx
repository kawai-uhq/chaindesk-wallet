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
  createVaultRecord,
  decryptVaultRecord,
  validateNewPassword,
  type VaultRecord,
} from '../lib/vaultCrypto'
import {
  deriveAccount,
  deriveVaultAccounts,
  type VaultFamily,
} from '../lib/vaultDerive'
import {
  isValidRecoveryPhrase,
  normalizeRecoveryPhrase,
} from '../lib/vaultMnemonic'
import {
  buildVaultBackup,
  clearVault,
  loadVault,
  loadVaultSettings,
  parseVaultBackup,
  saveVault,
  saveVaultSettings,
  type VaultSettings,
} from '../lib/vaultStore'
import type { VaultAccountAddresses } from '../lib/vaultAccountTypes'

export type VaultStatus = 'loading' | 'unconfigured' | 'locked' | 'unlocked'

interface VaultValue {
  status: VaultStatus
  vault: VaultRecord | null
  addresses: VaultAccountAddresses | null
  settings: VaultSettings
  failedAttempts: number
  lockoutUntil: number
  createWallet: (recoveryPhrase: string, password: string) => Promise<void>
  unlock: (password: string) => Promise<void>
  lock: () => void
  revealRecoveryPhrase: (password: string) => Promise<string>
  changePassword: (currentPassword: string, nextPassword: string) => Promise<void>
  updateSettings: (patch: Partial<VaultSettings>) => void
  exportBackup: () => string | null
  importBackup: (raw: string, password: string) => Promise<void>
  resetWallet: () => void
  deriveSecret: (family: VaultFamily, index?: number) => Uint8Array
  addressForFamily: (family: VaultFamily) => string
}

const VaultContext = createContext<VaultValue | null>(null)

const MAX_ATTEMPTS = 5
const LOCKOUT_MS = 30_000

export function VaultProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>('loading')
  const [vault, setVault] = useState<VaultRecord | null>(null)
  const [addresses, setAddresses] = useState<VaultAccountAddresses | null>(null)
  const [settings, setSettings] = useState<VaultSettings>(() => loadVaultSettings())
  const [failedAttempts, setFailedAttempts] = useState(0)
  const [lockoutUntil, setLockoutUntil] = useState(0)
  const recoveryPhraseRef = useRef<string | null>(null)
  const lastActivityRef = useRef(Date.now())

  useEffect(() => {
    const record = loadVault()
    setVault(record)
    setStatus(record ? 'locked' : 'unconfigured')
  }, [])

  const lock = useCallback(() => {
    recoveryPhraseRef.current = null
    setAddresses(null)
    setStatus((current) => (current === 'unconfigured' ? current : 'locked'))
  }, [])

  const updateSettings = useCallback((patch: Partial<VaultSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      saveVaultSettings(next)
      return next
    })
  }, [])

  const activate = useCallback((phrase: string) => {
    const normalized = normalizeRecoveryPhrase(phrase)
    if (!isValidRecoveryPhrase(normalized)) {
      throw new Error('That recovery phrase is not valid. Check the words and order.')
    }
    const derived = deriveVaultAccounts(normalized)
    recoveryPhraseRef.current = normalized
    setAddresses(derived)
    setFailedAttempts(0)
    setLockoutUntil(0)
    setStatus('unlocked')
    lastActivityRef.current = Date.now()
  }, [])

  const createWallet = useCallback(
    async (recoveryPhrase: string, password: string) => {
      const normalized = normalizeRecoveryPhrase(recoveryPhrase)
      if (!isValidRecoveryPhrase(normalized)) {
        throw new Error('Generate or import a valid recovery phrase first.')
      }
      const passwordError = validateNewPassword(password)
      if (passwordError) throw new Error(passwordError)
      const record = await createVaultRecord(normalized, password)
      saveVault(record)
      setVault(record)
      updateSettings({ mainnetAcknowledged: false })
      activate(normalized)
    },
    [activate, updateSettings],
  )

  const unlock = useCallback(
    async (password: string) => {
      const record = vault ?? loadVault()
      if (!record) throw new Error('No wallet exists in this browser yet.')
      const now = Date.now()
      if (now < lockoutUntil) {
        throw new Error(
          `Too many attempts. Try again in ${Math.ceil((lockoutUntil - now) / 1000)} seconds.`,
        )
      }
      try {
        const { recoveryPhrase } = await decryptVaultRecord(record, password)
        if (!isValidRecoveryPhrase(recoveryPhrase)) {
          throw new Error('The stored recovery phrase is invalid. Restore from your backup.')
        }
        setVault(record)
        activate(recoveryPhrase)
      } catch (cause) {
        const attempts = failedAttempts + 1
        setFailedAttempts(attempts)
        if (attempts >= MAX_ATTEMPTS) {
          setLockoutUntil(Date.now() + LOCKOUT_MS)
          setFailedAttempts(0)
          throw new Error('Too many attempts. This screen is locked for 30 seconds.')
        }
        throw cause
      }
    },
    [activate, failedAttempts, lockoutUntil, vault],
  )

  const revealRecoveryPhrase = useCallback(async (password: string) => {
    const record = vault ?? loadVault()
    if (!record) throw new Error('No wallet exists in this browser yet.')
    const { recoveryPhrase } = await decryptVaultRecord(record, password)
    if (!isValidRecoveryPhrase(recoveryPhrase)) {
      throw new Error('The stored recovery phrase is invalid.')
    }
    return normalizeRecoveryPhrase(recoveryPhrase)
  }, [vault])

  const changePassword = useCallback(
    async (currentPassword: string, nextPassword: string) => {
      const record = vault ?? loadVault()
      if (!record) throw new Error('No wallet exists in this browser yet.')
      const passwordError = validateNewPassword(nextPassword)
      if (passwordError) throw new Error(passwordError)
      const { recoveryPhrase } = await decryptVaultRecord(record, currentPassword)
      const next = await createVaultRecord(recoveryPhrase, nextPassword)
      saveVault(next)
      setVault(next)
    },
    [vault],
  )

  const exportBackup = useCallback(() => {
    const record = vault ?? loadVault()
    return record ? buildVaultBackup(record) : null
  }, [vault])

  const importBackup = useCallback(
    async (raw: string, password: string) => {
      const record = parseVaultBackup(raw)
      const { recoveryPhrase } = await decryptVaultRecord(record, password)
      if (!isValidRecoveryPhrase(recoveryPhrase)) {
        throw new Error('The recovery phrase inside that backup is invalid.')
      }
      saveVault(record)
      setVault(record)
      updateSettings({ mainnetAcknowledged: false })
      activate(recoveryPhrase)
    },
    [activate, updateSettings],
  )

  const resetWallet = useCallback(() => {
    clearVault()
    recoveryPhraseRef.current = null
    setVault(null)
    setAddresses(null)
    setFailedAttempts(0)
    setLockoutUntil(0)
    setStatus('unconfigured')
  }, [])

  const deriveSecret = useCallback((family: VaultFamily, index = 0) => {
    const phrase = recoveryPhraseRef.current
    if (!phrase) throw new Error('Unlock your vault before signing.')
    return deriveAccount(phrase, family, index).privateKey
  }, [])

  const addressForFamily = useCallback(
    (family: VaultFamily) => {
      if (!addresses) throw new Error('Unlock your vault first.')
      return addresses[family]
    },
    [addresses],
  )

  useEffect(() => {
    if (status !== 'unlocked') return
    const minutes = settings.autoLockMinutes
    if (minutes === 0) return
    const timeout = minutes * 60_000

    let timer = 0
    const schedule = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => lock(), timeout)
    }
    const onActivity = () => {
      lastActivityRef.current = Date.now()
      schedule()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastActivityRef.current >= timeout) {
          lock()
        } else {
          onActivity()
        }
      }
    }

    schedule()
    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity)
    window.addEventListener('touchstart', onActivity, { passive: true })
    window.addEventListener('wheel', onActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
      window.removeEventListener('touchstart', onActivity)
      window.removeEventListener('wheel', onActivity)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [lock, settings.autoLockMinutes, status])

  useEffect(() => {
    return () => {
      recoveryPhraseRef.current = null
    }
  }, [])

  const value = useMemo<VaultValue>(
    () => ({
      status,
      vault,
      addresses,
      settings,
      failedAttempts,
      lockoutUntil,
      createWallet,
      unlock,
      lock,
      revealRecoveryPhrase,
      changePassword,
      updateSettings,
      exportBackup,
      importBackup,
      resetWallet,
      deriveSecret,
      addressForFamily,
    }),
    [
      status,
      vault,
      addresses,
      settings,
      failedAttempts,
      lockoutUntil,
      createWallet,
      unlock,
      lock,
      revealRecoveryPhrase,
      changePassword,
      updateSettings,
      exportBackup,
      importBackup,
      resetWallet,
      deriveSecret,
      addressForFamily,
    ],
  )

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
}

export function useVault(): VaultValue {
  const context = useContext(VaultContext)
  if (!context) throw new Error('useVault must be used inside VaultProvider')
  return context
}
