import { useEffect, useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { Modal } from '../../components/Modal'
import { ThemeSwitcher } from '../../components/ThemeSwitcher'
import { LayoutToggle } from '../../components/vault/LayoutToggle'
import {
  IconAlert,
  IconArrowUpRight,
  IconDownload,
  IconEye,
  IconKey,
  IconLock,
  IconRefresh,
  IconShield,
  IconUpload,
} from '../../components/Icons'
import { PasswordField, PasswordStrength } from '../../components/vault/PasswordField'
import { RestoreBackupModal } from '../../components/vault/RestoreBackupModal'
import { getCustomSolanaRpc, setCustomSolanaRpc } from '../../lib/solanaRpc'
import {
  AUTO_LOCK_OPTIONS,
  type AutoLockMinutes,
} from '../../lib/vaultStore'
import { passwordStrength, validateNewPassword } from '../../lib/vaultCrypto'
import {
  VAULT_CHAIN_BY_KEY,
  vaultExplorerAddressUrl,
} from '../../lib/vaultChains'
import { useActivity } from '../../state/ActivityContext'
import { useToast } from '../../state/ToastContext'
import { useVault } from '../../state/VaultContext'
import { navigate } from '../../vault/router'

const ADDRESS_ROWS = [
  { key: 'bitcoin', label: 'Bitcoin', chainKey: 'bitcoin', symbol: 'BTC' },
  { key: 'litecoin', label: 'Litecoin', chainKey: 'litecoin', symbol: 'LTC' },
  { key: 'evm', label: 'Ethereum & EVM L2s', chainKey: 'ethereum', symbol: 'ETH' },
  { key: 'solana', label: 'Solana', chainKey: 'solana', symbol: 'SOL' },
  { key: 'tron', label: 'Tron', chainKey: 'tron', symbol: 'TRX' },
] as const

function SolanaRpcCard() {
  const [url, setUrl] = useState(getCustomSolanaRpc)
  const [message, setMessage] = useState('')

  function save() {
    try {
      setCustomSolanaRpc(url)
      setMessage(url.trim() ? 'Saved. Refresh balances to use it.' : 'Using the public nodes.')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Could not save.')
    }
  }

  return (
    <section className="v-card">
      <header className="v-card__header">
        <div>
          <h2>Solana connection</h2>
          <p>Optional. If Solana balances fail, paste an RPC address from your own provider.</p>
        </div>
      </header>
      <div className="l-rpc">
        <input className="input" type="url" inputMode="url" placeholder="https://…" aria-label="Solana RPC address" value={url} onChange={(event) => setUrl(event.target.value)} autoComplete="off" spellCheck={false} />
        <button type="button" className="btn btn--primary btn--sm" onClick={save}>Save</button>
      </div>
      <p className="l-note l-pad">{message || 'Kept in this browser only. The provider can see your addresses.'}</p>
    </section>
  )
}

export function SettingsPage() {
  const {
    vault,
    settings,
    addresses,
    updateSettings,
    changePassword,
    revealRecoveryPhrase,
    exportBackup,
    resetWallet,
  } = useVault()
  const { clear: clearActivity } = useActivity()
  const { push } = useToast()

  const [passwordOpen, setPasswordOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)
  const strength = passwordStrength(nextPassword)

  const [revealOpen, setRevealOpen] = useState(false)
  const [revealPassword, setRevealPassword] = useState('')
  const [revealError, setRevealError] = useState<string | null>(null)
  const [revealing, setRevealing] = useState(false)
  const [phrase, setPhrase] = useState<string | null>(null)

  const [restoreOpen, setRestoreOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetText, setResetText] = useState('')

  useEffect(() => {
    if (!phrase) return
    const timer = window.setTimeout(() => setPhrase(null), 60_000)
    return () => window.clearTimeout(timer)
  }, [phrase])

  function closePasswordModal() {
    setPasswordOpen(false)
    setCurrentPassword('')
    setNextPassword('')
    setConfirmPassword('')
    setPasswordError(null)
  }

  async function savePassword() {
    const problem = validateNewPassword(nextPassword)
    if (problem) {
      setPasswordError(problem)
      return
    }
    if (nextPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.')
      return
    }
    setChanging(true)
    setPasswordError(null)
    try {
      await changePassword(currentPassword, nextPassword)
      push('Vault password changed.', 'success')
      closePasswordModal()
    } catch (cause) {
      setPasswordError(
        cause instanceof Error ? cause.message : 'The password could not be changed.',
      )
    } finally {
      setChanging(false)
    }
  }

  function closeRevealModal() {
    setRevealOpen(false)
    setRevealPassword('')
    setRevealError(null)
    setPhrase(null)
  }

  async function reveal() {
    if (!revealPassword) {
      setRevealError('Enter your vault password.')
      return
    }
    setRevealing(true)
    setRevealError(null)
    try {
      const value = await revealRecoveryPhrase(revealPassword)
      setPhrase(value)
      setRevealPassword('')
    } catch (cause) {
      setRevealError(
        cause instanceof Error ? cause.message : 'The vault could not be decrypted.',
      )
    } finally {
      setRevealing(false)
    }
  }

  function downloadBackup() {
    const raw = exportBackup()
    if (!raw) {
      push('No vault is available to export.', 'error')
      return
    }
    const stamp = new Date().toISOString().slice(0, 10)
    const blob = new Blob([raw], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `chaindesk-vault-${stamp}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2_000)
    push('Encrypted backup downloaded. Store it offline.', 'success')
  }

  function finishReset() {
    clearActivity()
    resetWallet()
    setResetOpen(false)
    setResetText('')
    navigate('/app')
    push('Vault removed from this browser.', 'info')
  }

  const created = vault
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(vault.createdAt))
    : '—'
  const phraseWords = phrase?.split(' ') ?? []

  return (
    <div className="v-page">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">Vault</span>
          <h1>Settings</h1>
          <p>Encryption, recovery and appearance for this browser wallet.</p>
        </div>
        <span className="v-chip-soft"><IconShield size={14} /> Local-only vault</span>
      </header>

      <div className="v-settings-grid">
        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>Security</h2>
              <p>Encryption and automatic locking</p>
            </div>
            <span className="v-secure-pill"><IconLock size={14} /> AES-256-GCM</span>
          </header>

          <div className="v-settings-row">
            <div>
              <strong>Auto-lock</strong>
              <p>Lock the vault after a period without activity.</p>
            </div>
            <select
              className="input input--select v-settings-select"
              value={settings.autoLockMinutes}
              onChange={(event) =>
                updateSettings({
                  autoLockMinutes: Number(event.target.value) as AutoLockMinutes,
                })
              }
            >
              {AUTO_LOCK_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="v-settings-row">
            <div>
              <strong>Hide balances</strong>
              <p>Mask portfolio values on screen. Amounts stay available for signing.</p>
            </div>
            <label className="v-switch">
              <input
                type="checkbox"
                aria-label="Hide balances"
                checked={settings.hideBalances}
                onChange={(event) => updateSettings({ hideBalances: event.target.checked })}
              />
              <span />
            </label>
          </div>

          <div className="v-settings-row">
            <div>
              <strong>Vault password</strong>
              <p>Change the password that encrypts your recovery phrase.</p>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPasswordOpen(true)}>
              Change
            </button>
          </div>

          <div className="v-settings-row">
            <div>
              <strong>Recovery phrase</strong>
              <p>Reveal the BIP-39 words after re-entering your password.</p>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRevealOpen(true)}>
              <IconEye size={15} /> Reveal
            </button>
          </div>

          <p className="v-small v-muted v-settings-foot">
            PBKDF2-HMAC-SHA256 · 600,000 rounds · random 128-bit salt · AAD-bound ciphertext.
            Vault created {created}.
          </p>
        </section>

        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>Backup &amp; restore</h2>
              <p>Keep an offline copy of the encrypted vault</p>
            </div>
          </header>

          <button type="button" className="v-choice" onClick={downloadBackup}>
            <span className="v-choice__icon"><IconDownload size={20} /></span>
            <span>
              <strong>Export encrypted backup</strong>
              <small>Downloads a .json file sealed with your password</small>
            </span>
            <IconArrowUpRight size={16} />
          </button>

          <button type="button" className="v-choice" onClick={() => setRestoreOpen(true)}>
            <span className="v-choice__icon"><IconUpload size={20} /></span>
            <span>
              <strong>Import encrypted backup</strong>
              <small>Replaces this browser vault with a backup file</small>
            </span>
            <IconArrowUpRight size={16} />
          </button>

          <div className="v-callout">
            <IconKey size={17} />
            <span>
              The backup file is already encrypted. Still store it offline and treat it like
              cash. Your recovery phrase can restore this wallet in another BIP-39 wallet that
              uses the same derivation paths.
            </span>
          </div>
        </section>

        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>Your addresses</h2>
              <p>Derived at account index 0</p>
            </div>
          </header>
          <ul className="v-address-list">
            {ADDRESS_ROWS.map((row) => {
              const value = addresses?.[row.key] ?? ''
              const chain = VAULT_CHAIN_BY_KEY[row.chainKey]
              return (
                <li key={row.key}>
                  <span className="v-address-list__symbol">{row.symbol}</span>
                  <span className="v-address-list__body">
                    <strong>{row.label}</strong>
                    <code className="mono">{value}</code>
                  </span>
                  <CopyButton value={value} label={`Copy ${row.label} address`} />
                  <a
                    className="icon-btn"
                    href={vaultExplorerAddressUrl(chain, value)}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`Open ${row.label} address in explorer`}
                  >
                    <IconArrowUpRight size={15} />
                  </a>
                </li>
              )
            })}
          </ul>
        </section>

        <SolanaRpcCard />

        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>Appearance</h2>
              <p>Wallet style, plus five themes for Classic</p>
            </div>
          </header>
          <div className="v-theme-row">
            <LayoutToggle />
          </div>
          <div className="v-settings-divider" />
          <div className="v-theme-row">
            <ThemeSwitcher />
          </div>

          <div className="v-settings-divider" />

          <div className="v-danger-zone">
            <div>
              <strong><IconAlert size={16} /> Reset this wallet</strong>
              <p>
                Remove the encrypted vault and local activity from this browser. On-chain
                funds are untouched.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={() => {
                setResetText('')
                setResetOpen(true)
              }}
            >
              <IconRefresh size={15} /> Reset
            </button>
          </div>
        </section>
      </div>

      <footer className="v-settings-footer">
        <span><IconShield size={14} /> ChainDesk v0.2.0 · non-custodial wallet</span>
        <span>Mainnet balances read from public nodes · prices by CoinGecko</span>
      </footer>

      <Modal
        open={passwordOpen}
        onClose={closePasswordModal}
        title="Change vault password"
        description="The recovery phrase is decrypted with the current password and re-encrypted with the new one, entirely in this browser."
        size="md"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={closePasswordModal} disabled={changing}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void savePassword()} disabled={changing}>
              {changing ? 'Re-encrypting…' : 'Change password'}
            </button>
          </>
        }
      >
        <PasswordField
          label="Current password"
          value={currentPassword}
          onChange={(value) => {
            setCurrentPassword(value)
            setPasswordError(null)
          }}
          autoComplete="current-password"
          autoFocus
        />
        <PasswordField
          label="New password"
          value={nextPassword}
          onChange={(value) => {
            setNextPassword(value)
            setPasswordError(null)
          }}
          autoComplete="new-password"
          hint="At least 10 characters."
        />
        {nextPassword ? <PasswordStrength score={strength.score} label={strength.label} /> : null}
        <PasswordField
          label="Confirm new password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value)
            setPasswordError(null)
          }}
          autoComplete="new-password"
          onEnter={() => void savePassword()}
        />
        {passwordError ? <p className="form-error">{passwordError}</p> : null}
      </Modal>

      <Modal
        open={revealOpen}
        onClose={closeRevealModal}
        title={phrase ? 'Your recovery phrase' : 'Reveal recovery phrase'}
        description={
          phrase
            ? 'These words restore every account in this wallet. Never share them or type them into another website.'
            : 'Re-enter your vault password to decrypt the phrase. It is shown for 60 seconds.'
        }
        size="lg"
        footer={
          phrase ? (
            <button type="button" className="btn btn--ghost" onClick={closeRevealModal}>
              Hide phrase
            </button>
          ) : (
            <>
              <button type="button" className="btn btn--ghost" onClick={closeRevealModal} disabled={revealing}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary" onClick={() => void reveal()} disabled={revealing}>
                {revealing ? 'Decrypting…' : 'Reveal'}
              </button>
            </>
          )
        }
      >
        {phrase ? (
          <>
            <div className="v-callout v-callout--warning">
              <IconAlert size={17} />
              <span>
                Anyone with these words can move your funds. Make sure nobody can see your
                screen and no camera is recording.
              </span>
            </div>
            <div className="v-word-grid">
              {phraseWords.map((word, index) => (
                <span className="v-word" key={`${word}-${index}`}>
                  <i>{index + 1}</i>
                  {word}
                </span>
              ))}
            </div>
            <p className="v-small v-muted">
              Hides automatically after 60 seconds. ChainDesk will never ask for these
              words in a chat or email.
            </p>
          </>
        ) : (
          <>
            <PasswordField
              label="Vault password"
              value={revealPassword}
              onChange={(value) => {
                setRevealPassword(value)
                setRevealError(null)
              }}
              autoComplete="current-password"
              autoFocus
              error={revealError}
              onEnter={() => void reveal()}
            />
            <div className="v-callout">
              <IconShield size={17} />
              <span>
                The phrase is decrypted only in this tab and is cleared from memory when you
                close this dialog or lock the vault.
              </span>
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset this wallet?"
        description="The encrypted vault and local activity will be removed from this browser. Funds remain on-chain."
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={finishReset}
              disabled={resetText !== 'RESET'}
            >
              <IconRefresh size={16} /> Reset wallet
            </button>
          </>
        }
      >
        <div className="v-callout v-callout--warning">
          <IconAlert size={17} />
          <span>
            Without your recovery phrase or encrypted backup, this wallet cannot be restored.
            ChainDesk has no server-side copy.
          </span>
        </div>
        <label className="field">
          <span className="field__label">Type RESET to confirm</span>
          <input
            className="input"
            value={resetText}
            onChange={(event) => setResetText(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder="RESET"
          />
        </label>
      </Modal>

      <RestoreBackupModal open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </div>
  )
}
