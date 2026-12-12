import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconKey,
  IconShield,
  IconWallet,
  LogoMark,
} from '../../components/Icons'
import { PasswordField, PasswordStrength } from '../../components/vault/PasswordField'
import { RestoreBackupModal } from '../../components/vault/RestoreBackupModal'
import { passwordStrength, validateNewPassword } from '../../lib/vaultCrypto'
import { VAULT_CHAINS } from '../../lib/vaultChains'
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

const CHAIN_SUMMARY = `Bitcoin, Litecoin, Ethereum, Solana, Tron + ${VAULT_CHAINS.length - 5} more`

function StepMeter({ current, total }: { current: number; total: number }) {
  return (
    <div className="v-stepper">
      <span className="v-stepper__bars" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <i key={index} className={index <= current ? 'is-done' : ''} />
        ))}
      </span>
      <small>
        Step {current + 1} of {total}
      </small>
    </div>
  )
}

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

  const current =
    mode === 'create'
      ? step === 'phrase'
        ? 0
        : step === 'verify'
          ? 1
          : 2
      : step === 'password'
        ? 1
        : 0
  const total = mode === 'create' ? 3 : 2

  return (
    <div className="v-onboard">
      <aside className="v-onboard__aside">
        <div className="v-brand v-onboard__brand">
          <span className="v-brand__mark">
            <LogoMark size={30} />
          </span>
          <span className="v-brand__text">
            <strong>ChainDesk</strong>
            <small>Multichain wallet</small>
          </span>
        </div>

        <div className="v-onboard__pitch">
          <span className="eyebrow">A private wallet for public chains</span>
          <h1>
            A wallet that
            <br />
            <em>stays yours.</em>
          </h1>
          <p>
            {VAULT_CHAINS.length} networks, one recovery phrase. Keys are created, encrypted and used
            to sign on this device.
          </p>
          <div className="v-onboard__facts">
            <div>
              <span>Networks</span>
              <strong>{CHAIN_SUMMARY}</strong>
            </div>
            <div>
              <span>Security</span>
              <strong>AES-256-GCM, local only</strong>
            </div>
            <div>
              <span>Recovery</span>
              <strong>One BIP-39 phrase for every account</strong>
            </div>
          </div>
        </div>

        <div className="v-onboard__foot">
          <span>Non-custodial</span>
          <span>No accounts</span>
          <span>No telemetry</span>
        </div>
      </aside>

      <section className="v-onboard__panel">
        <div className="v-onboard__card">
          <div className="v-onboard__mobile-brand">
            <LogoMark size={30} />
            <strong>ChainDesk</strong>
          </div>

          {step === 'welcome' ? (
            <>
              <span className="eyebrow">Get started</span>
              <h2>Set up your wallet</h2>
              <p className="v-onboard__lede">
                Create a new vault or restore one you already use. Everything stays on
                this device.
              </p>

              <div className="v-create-card">
                <div className="v-create-card__head">
                  <span className="v-create-card__icon">
                    <IconWallet size={20} />
                  </span>
                  <div>
                    <strong>New wallet</strong>
                    <span>Generate a fresh recovery phrase</span>
                  </div>
                </div>
                <div className="v-create-card__foot">
                  <div className="v-segmented" role="group" aria-label="Recovery phrase length">
                    {[12, 24].map((count) => (
                      <button
                        key={count}
                        type="button"
                        className={wordCount === count ? 'is-active' : ''}
                        onClick={() => setWordCount(count as 12 | 24)}
                      >
                        {count} words
                      </button>
                    ))}
                  </div>
                  <button type="button" className="btn btn--primary" onClick={beginCreate}>
                    Create wallet <IconArrowRight size={15} />
                  </button>
                </div>
              </div>

              <div className="v-onboard__options">
                <button type="button" className="v-choice" onClick={beginImport}>
                  <span className="v-choice__icon">
                    <IconKey size={18} />
                  </span>
                  <span>
                    <strong>Restore with a recovery phrase</strong>
                    <small>Import a 12–24 word BIP-39 backup</small>
                  </span>
                  <IconArrowRight size={16} />
                </button>

                <button
                  type="button"
                  className="v-choice"
                  onClick={() => setRestoreOpen(true)}
                >
                  <span className="v-choice__icon">
                    <IconDownload size={18} />
                  </span>
                  <span>
                    <strong>Open an encrypted backup</strong>
                    <small>Restore from a ChainDesk .json vault file</small>
                  </span>
                  <IconArrowRight size={16} />
                </button>
              </div>

              <p className="v-onboard__trust">
                <IconShield size={14} />
                <span>No accounts, no tracking, and no server copy of your keys.</span>
              </p>
            </>
          ) : null}

          {step === 'phrase' ? (
            <>
              <button type="button" className="v-back" onClick={backToWelcome}>
                <IconArrowLeft size={15} /> Back
              </button>
              <StepMeter current={current} total={total} />
              <span className="eyebrow">Recovery phrase</span>
              <h2>Write down these {words.length} words</h2>
              <p className="v-onboard__lede">
                Write them on paper, in order. This is the only backup that can restore
                the wallet if you lose this device.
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
                <span className="v-muted v-small">
                  Copy only if you are offline and alone.
                </span>
              </div>

              <div className="v-callout v-callout--warning">
                <IconAlert size={16} />
                <span>
                  Anyone who sees these words can move your funds. Never share them or
                  type them into another website.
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
                Verify my backup <IconArrowRight size={16} />
              </button>
            </>
          ) : null}

          {step === 'verify' ? (
            <>
              <button type="button" className="v-back" onClick={() => setStep('phrase')}>
                <IconArrowLeft size={15} /> Back
              </button>
              <StepMeter current={current} total={total} />
              <span className="eyebrow">Verification</span>
              <h2>Confirm your backup</h2>
              <p className="v-onboard__lede">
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
                Continue <IconArrowRight size={16} />
              </button>
            </>
          ) : null}

          {step === 'import' ? (
            <>
              <button type="button" className="v-back" onClick={backToWelcome}>
                <IconArrowLeft size={15} /> Back
              </button>
              <StepMeter current={current} total={total} />
              <span className="eyebrow">Restore</span>
              <h2>Enter your recovery phrase</h2>
              <p className="v-onboard__lede">
                Type or paste the words in order. They are used only on this device and
                are never sent anywhere.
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
                Continue <IconArrowRight size={16} />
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
                <IconArrowLeft size={15} /> Back
              </button>
              <StepMeter current={current} total={total} />
              <span className="eyebrow">Encryption</span>
              <h2>Protect your vault</h2>
              <p className="v-onboard__lede">
                Choose a password that encrypts the recovery phrase on this device. It
                cannot be reset for you.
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
                <IconShield size={16} />
                <span>
                  Encrypted with AES-256-GCM and PBKDF2-HMAC-SHA256. If you forget this
                  password, restore with your recovery phrase or encrypted backup.
                </span>
              </div>

              <button
                type="button"
                className="btn btn--primary btn--lg v-submit"
                disabled={busy}
                onClick={() => void finish()}
              >
                {busy ? 'Encrypting vault…' : mode === 'create' ? 'Create wallet' : 'Restore wallet'}
                {busy ? null : <IconCheck size={16} />}
              </button>
            </>
          ) : null}
        </div>
      </section>

      <RestoreBackupModal open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </div>
  )
}
