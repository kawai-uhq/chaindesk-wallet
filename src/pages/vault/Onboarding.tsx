import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconKey,
  IconLock,
  IconShield,
  IconWallet,
  LogoMark,
} from '../../components/Icons'
import { PasswordField, PasswordStrength } from '../../components/vault/PasswordField'
import { RestoreBackupModal } from '../../components/vault/RestoreBackupModal'
import { passwordStrength, validateNewPassword } from '../../lib/vaultCrypto'
import {
  generateRecoveryPhrase,
  isValidRecoveryPhrase,
  normalizeRecoveryPhrase,
  recoveryPhraseWords,
  verificationQuestions,
} from '../../lib/vaultMnemonic'
import { useToast } from '../../state/ToastContext'
import { useVault } from '../../state/VaultContext'

type Step = 'welcome' | 'phrase' | 'verify' | 'import' | 'password'
type Mode = 'create' | 'import'

const CHAIN_BADGES = ['BTC', 'LTC', 'ETH', 'SOL', 'TRX', 'USDT', 'USDC']

export function OnboardingPage() {
  const { createWallet } = useVault()
  const { push } = useToast()
  const [step, setStep] = useState<Step>('welcome')
  const [mode, setMode] = useState<Mode>('create')
  const [wordCount, setWordCount] = useState<12 | 24>(12)
  const [phrase, setPhrase] = useState('')
  const [wroteDown, setWroteDown] = useState(false)
  const [answers, setAnswers] = useState<string[]>(['', '', ''])
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [importText, setImportText] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)

  const words = useMemo(() => recoveryPhraseWords(phrase), [phrase])
  const questions = useMemo(() => verificationQuestions(phrase), [phrase])
  const importWords = useMemo(() => recoveryPhraseWords(importText), [importText])
  const importValid = useMemo(() => isValidRecoveryPhrase(importText), [importText])
  const strength = passwordStrength(password)

  function beginCreate() {
    setPhrase(generateRecoveryPhrase(wordCount === 24 ? 256 : 128))
    setMode('create')
    setWroteDown(false)
    setAnswers(['', '', ''])
    setVerifyError(null)
    setFormError(null)
    setStep('phrase')
  }

  function beginImport() {
    setMode('import')
    setPhrase('')
    setImportText('')
    setFormError(null)
    setStep('import')
  }

  function backToWelcome() {
    setStep('welcome')
    setPhrase('')
    setImportText('')
    setPassword('')
    setConfirm('')
    setFormError(null)
    setVerifyError(null)
  }

  function reviewImport() {
    const normalized = normalizeRecoveryPhrase(importText)
    if (!isValidRecoveryPhrase(normalized)) {
      setFormError('That phrase is not valid. Check the words, spelling and order.')
      return
    }
    setPhrase(normalized)
    setFormError(null)
    setStep('password')
  }

  function verifyBackup() {
    const failedIndex = questions.findIndex(
      (question, index) => answers[index]?.trim().toLowerCase() !== question.word,
    )
    if (failedIndex >= 0) {
      const question = questions[failedIndex]
      setVerifyError(
        `Word #${question.index + 1} does not match your backup. Check the spelling and try again.`,
      )
      return
    }
    setVerifyError(null)
    setStep('password')
  }

  async function finish() {
    const passwordError = validateNewPassword(password)
    if (passwordError) {
      setFormError(passwordError)
      return
    }
    if (password !== confirm) {
      setFormError('The passwords do not match.')
      return
    }
    setBusy(true)
    setFormError(null)
    try {
      await createWallet(phrase, password)
      push(
        mode === 'create'
          ? 'Wallet created. Your vault is unlocked.'
          : 'Wallet restored. Your vault is unlocked.',
        'success',
      )
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : 'The wallet could not be created.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="v-onboard">
      <aside className="v-onboard__aside">
        <div className="v-brand v-onboard__brand">
          <span className="v-brand__mark">
            <LogoMark size={36} />
          </span>
          <span className="v-brand__text">
            <strong>ChainDesk</strong>
            <small>self-custody wallet</small>
          </span>
        </div>

        <div className="v-onboard__pitch">
          <span className="eyebrow">Non-custodial · local signing</span>
          <h1>
            Your keys.
            <br />
            <span className="gradient-text">Every chain.</span>
          </h1>
          <p>
            One encrypted vault for Bitcoin, Litecoin, Ethereum and L2s, Solana, Tron,
            USDT and USDC. Generated and signed on this device — never on a server.
          </p>
          <ul className="v-onboard__features">
            <li>
              <span><IconShield size={16} /></span>
              AES-256-GCM vault with 600,000-round PBKDF2
            </li>
            <li>
              <span><IconKey size={16} /></span>
              One BIP-39 recovery phrase derives every account
            </li>
            <li>
              <span><IconLock size={16} /></span>
              No accounts, no telemetry, no cloud sync
            </li>
          </ul>
        </div>

        <div className="v-onboard__chains" aria-label="Supported networks">
          {CHAIN_BADGES.map((symbol) => (
            <span key={symbol}>{symbol}</span>
          ))}
          <small>+ EVM L2s</small>
        </div>
        <p className="v-onboard__fine">Built for mainnet. Real assets, real responsibility.</p>
      </aside>

      <section className="v-onboard__panel">
        <div className="v-onboard__card">
          {step === 'welcome' ? (
            <>
              <div className="v-onboard__mobile-brand">
                <LogoMark size={36} />
                <strong>ChainDesk</strong>
              </div>
              <span className="eyebrow">Get started</span>
              <h2>Create or restore your wallet</h2>
              <p className="v-muted">
                Your recovery phrase is encrypted locally with a password you choose.
                ChainDesk never sees it and cannot recover it for you.
              </p>

              <div className="v-create-card">
                <span className="v-create-card__icon"><IconWallet size={22} /></span>
                <div className="v-create-card__body">
                  <strong>Create a new wallet</strong>
                  <span>Generate a fresh recovery phrase</span>
                </div>
                <div className="v-segmented" role="group" aria-label="Recovery phrase length">
                  {[12, 24].map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={wordCount === count ? 'is-active' : ''}
                      onClick={() => setWordCount(count as 12 | 24)}
                    >
                      {count}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn--primary" onClick={beginCreate}>
                  Create <IconArrowRight size={16} />
                </button>
              </div>

              <button type="button" className="v-choice" onClick={beginImport}>
                <span className="v-choice__icon"><IconKey size={20} /></span>
                <span>
                  <strong>I already have a recovery phrase</strong>
                  <small>Import a 12–24 word BIP-39 backup</small>
                </span>
                <IconArrowRight size={17} />
              </button>

              <button
                type="button"
                className="v-choice v-choice--subtle"
                onClick={() => setRestoreOpen(true)}
              >
                <span className="v-choice__icon"><IconDownload size={20} /></span>
                <span>
                  <strong>Restore an encrypted backup</strong>
                  <small>Open a ChainDesk .json vault file</small>
                </span>
                <IconArrowRight size={17} />
              </button>

              <div className="v-onboard__trust">
                <IconShield size={15} />
                <span>Non-custodial. No server. No tracking. Open the vault after you lock it with your password.</span>
              </div>
            </>
          ) : null}

          {step === 'phrase' ? (
            <>
              <button type="button" className="v-back" onClick={backToWelcome}>
                <IconArrowLeft size={16} /> Back
              </button>
              <span className="eyebrow">Step 1 of 3 · Recovery phrase</span>
              <h2>Write down these {words.length} words</h2>
              <p className="v-muted">
                This is the only way to restore your wallet. Write it on paper, in order,
                and keep it offline. Never photograph it or paste it into a website.
              </p>

              <div className="v-word-grid" aria-label="Recovery phrase words">
                {words.map((word, index) => (
                  <span className="v-word" key={`${word}-${index}`}>
                    <i>{index + 1}</i>
                    {word}
                  </span>
                ))}
              </div>

              <div className="v-phrase-actions">
                <CopyButton value={phrase} label="Copy recovery phrase" />
                <span className="v-muted v-small">Tap the copy icon only if you are offline.</span>
              </div>

              <div className="v-callout v-callout--warning">
                <IconAlert size={17} />
                <span>
                  Anyone with these words can take your funds. ChainDesk support will
                  never ask for them.
                </span>
              </div>

              <label className="v-checkbox">
                <input
                  type="checkbox"
                  checked={wroteDown}
                  onChange={(event) => setWroteDown(event.target.checked)}
                />
                <span>I wrote down the phrase and stored it safely.</span>
              </label>

              <button
                type="button"
                className="btn btn--primary btn--lg v-submit"
                disabled={!wroteDown}
                onClick={() => {
                  setAnswers(['', '', ''])
                  setVerifyError(null)
                  setStep('verify')
                }}
              >
                Verify my backup <IconArrowRight size={17} />
              </button>
            </>
          ) : null}

          {step === 'verify' ? (
            <>
              <button type="button" className="v-back" onClick={() => setStep('phrase')}>
                <IconArrowLeft size={16} /> Back
              </button>
              <span className="eyebrow">Step 2 of 3 · Verification</span>
              <h2>Confirm your backup</h2>
              <p className="v-muted">
                Enter the three requested words exactly as they appear in your phrase.
              </p>

              <div className="v-verify-grid">
                {questions.map((question, index) => (
                  <label className="field" key={question.index}>
                    <span className="field__label">Word #{question.index + 1}</span>
                    <input
                      className="input"
                      value={answers[index] ?? ''}
                      onChange={(event) => {
                        const next = [...answers]
                        next[index] = event.target.value
                        setAnswers(next)
                      }}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      placeholder={`Word ${question.index + 1}`}
                    />
                  </label>
                ))}
              </div>

              {verifyError ? <p className="form-error">{verifyError}</p> : null}

              <button
                type="button"
                className="btn btn--primary btn--lg v-submit"
                onClick={verifyBackup}
              >
                Continue <IconArrowRight size={17} />
              </button>
            </>
          ) : null}

          {step === 'import' ? (
            <>
              <button type="button" className="v-back" onClick={backToWelcome}>
                <IconArrowLeft size={16} /> Back
              </button>
              <span className="eyebrow">Restore · Recovery phrase</span>
              <h2>Enter your recovery phrase</h2>
              <p className="v-muted">
                Type or paste the words in the correct order. They are used locally to
                derive your accounts and are never sent anywhere.
              </p>

              <label className="field">
                <span className="field__label">Recovery phrase</span>
                <textarea
                  className="input v-textarea v-mnemonic-input"
                  rows={5}
                  value={importText}
                  onChange={(event) => {
                    setImportText(event.target.value)
                    setFormError(null)
                  }}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="word1 word2 word3 …"
                />
                <span className="field__hint">
                  {importWords.length} word{importWords.length === 1 ? '' : 's'} ·{' '}
                  {importText.trim().length === 0
                    ? 'Usually 12 or 24 words'
                    : importValid
                      ? 'Valid BIP-39 phrase'
                      : 'Not valid yet'}
                </span>
              </label>

              {formError ? <p className="form-error">{formError}</p> : null}

              <button
                type="button"
                className="btn btn--primary btn--lg v-submit"
                disabled={!importValid}
                onClick={reviewImport}
              >
                Continue <IconArrowRight size={17} />
              </button>
            </>
          ) : null}

          {step === 'password' ? (
            <>
              <button
                type="button"
                className="v-back"
                onClick={() => setStep(mode === 'create' ? 'verify' : 'import')}
              >
                <IconArrowLeft size={16} /> Back
              </button>
              <span className="eyebrow">
                {mode === 'create' ? 'Step 3 of 3' : 'Last step'} · Encryption
              </span>
              <h2>Protect your vault</h2>
              <p className="v-muted">
                This password encrypts the recovery phrase on this device. It is not sent
                to ChainDesk and cannot be reset by anyone but you.
              </p>

              <PasswordField
                label="New password"
                value={password}
                onChange={(value) => {
                  setPassword(value)
                  setFormError(null)
                }}
                autoComplete="new-password"
                hint="At least 10 characters. A long passphrase is stronger than a short password."
                autoFocus
              />
              {password ? <PasswordStrength score={strength.score} label={strength.label} /> : null}
              <PasswordField
                label="Confirm password"
                value={confirm}
                onChange={(value) => {
                  setConfirm(value)
                  setFormError(null)
                }}
                autoComplete="new-password"
                onEnter={() => void finish()}
              />

              {formError ? <p className="form-error">{formError}</p> : null}

              <div className="v-callout">
                <IconShield size={17} />
                <span>
                  Your phrase is sealed with AES-256-GCM and a key stretched with
                  PBKDF2-HMAC-SHA256 (600,000 rounds). If you forget the password, restore
                  with your recovery phrase or encrypted backup.
                </span>
              </div>

              <button
                type="button"
                className="btn btn--primary btn--lg v-submit"
                disabled={busy}
                onClick={() => void finish()}
              >
                {busy ? 'Encrypting vault…' : mode === 'create' ? 'Create wallet' : 'Restore wallet'}
                {busy ? null : <IconCheck size={17} />}
              </button>
            </>
          ) : null}
        </div>
      </section>

      <RestoreBackupModal open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </div>
  )
}
