import { useEffect, useState } from 'react'
import { Modal } from '../../components/Modal'
import {
  IconAlert,
  IconArrowRight,
  IconDownload,
  IconKey,
  IconLock,
  IconRefresh,
  IconShield,
  LogoMark,
} from '../../components/Icons'
import { PasswordField } from '../../components/vault/PasswordField'
import { RestoreBackupModal } from '../../components/vault/RestoreBackupModal'
import { useToast } from '../../state/ToastContext'
import { useVault } from '../../state/VaultContext'

export function UnlockPage() {
  const {
    unlock,
    resetWallet,
    failedAttempts,
    lockoutUntil,
    vault,
  } = useVault()
  const { push } = useToast()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState(0)
  const [helpOpen, setHelpOpen] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)

  useEffect(() => {
    const update = () => {
      setRemaining(Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000)))
    }
    update()
    if (lockoutUntil <= Date.now()) return
    const timer = window.setInterval(update, 500)
    return () => window.clearInterval(timer)
  }, [lockoutUntil])

  const locked = remaining > 0

  async function submit() {
    if (locked || busy) return
    if (!password) {
      setError('Enter your vault password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await unlock(password)
      setPassword('')
      push('Vault unlocked.', 'success')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not unlock the vault.')
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  const createdLabel = vault
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(vault.createdAt))
    : null

  return (
    <div className="v-unlock">
      <div className="v-unlock__card">
        <div className="v-unlock__brand">
          <span className="v-brand__mark"><LogoMark size={44} /></span>
          <span className="v-brand__text">
            <strong>ChainDesk</strong>
            <small>self-custody wallet</small>
          </span>
        </div>

        <span className="v-unlock__icon"><IconLock size={26} /></span>
        <h1>Welcome back</h1>
        <p className="v-muted">
          {createdLabel
            ? `This vault was created on ${createdLabel}. Unlock it to read balances and sign locally.`
            : 'Unlock the encrypted vault stored in this browser.'}
        </p>

        <PasswordField
          label="Vault password"
          value={password}
          onChange={(value) => {
            setPassword(value)
            setError(null)
          }}
          autoComplete="current-password"
          autoFocus
          error={error}
          onEnter={() => void submit()}
          disabled={locked || busy}
        />

        {locked ? (
          <div className="v-callout v-callout--warning">
            <IconAlert size={17} />
            <span>
              Too many attempts. Try again in {remaining} second{remaining === 1 ? '' : 's'}.
            </span>
          </div>
        ) : failedAttempts > 0 ? (
          <p className="v-muted v-small">
            {5 - failedAttempts} attempt{5 - failedAttempts === 1 ? '' : 's'} remaining before
            a short lockout.
          </p>
        ) : null}

        <button
          type="button"
          className="btn btn--primary btn--lg v-submit"
          onClick={() => void submit()}
          disabled={locked || busy}
        >
          {busy ? 'Decrypting…' : locked ? `Locked (${remaining}s)` : 'Unlock wallet'}
          {busy || locked ? null : <IconArrowRight size={17} />}
        </button>

        <button type="button" className="v-text-button" onClick={() => setHelpOpen(true)}>
          Forgot your password?
        </button>

        <div className="v-unlock__trust">
          <IconShield size={15} />
          <span>Decryption happens locally with WebCrypto. Your password never leaves this device.</span>
        </div>
      </div>

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Recover access"
        description="ChainDesk cannot reset your password because it never stores it. You can restore the wallet from the encrypted backup file or from your recovery phrase."
        size="md"
        footer={
          <button type="button" className="btn btn--ghost" onClick={() => setHelpOpen(false)}>
            Close
          </button>
        }
      >
        <div className="v-help-list">
          <button
            type="button"
            className="v-choice"
            onClick={() => {
              setHelpOpen(false)
              setRestoreOpen(true)
            }}
          >
            <span className="v-choice__icon"><IconDownload size={20} /></span>
            <span>
              <strong>Restore from encrypted backup</strong>
              <small>Open a ChainDesk .json backup with its password</small>
            </span>
            <IconArrowRight size={17} />
          </button>

          <button
            type="button"
            className="v-choice"
            onClick={() => {
              setHelpOpen(false)
              setResetOpen(true)
            }}
          >
            <span className="v-choice__icon"><IconKey size={20} /></span>
            <span>
              <strong>Reset and use my recovery phrase</strong>
              <small>Remove this encrypted vault, then import your words</small>
            </span>
            <IconArrowRight size={17} />
          </button>
        </div>
        <div className="v-callout v-callout--warning">
          <IconAlert size={17} />
          <span>
            Without the password, backup file or recovery phrase, the funds cannot be
            recovered. There is no support override.
          </span>
        </div>
      </Modal>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset this browser vault?"
        description="This removes the encrypted recovery phrase from this browser. Your funds stay on-chain and can be restored with the recovery phrase or a backup."
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                resetWallet()
                setResetOpen(false)
              }}
            >
              <IconRefresh size={16} /> Reset wallet
            </button>
          </>
        }
      >
        <div className="v-callout v-callout--warning">
          <IconAlert size={17} />
          <span>
            Make sure you have the 12–24 word recovery phrase. Without it, resetting this
            vault permanently loses access to the wallet.
          </span>
        </div>
      </Modal>

      <RestoreBackupModal open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </div>
  )
}
