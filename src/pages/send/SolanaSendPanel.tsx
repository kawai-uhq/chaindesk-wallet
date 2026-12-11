import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from '../../router'
import type { SolanaChainConfig } from '../../lib/chains'
import { explorerTxUrl } from '../../lib/chains'
import { humanizeError } from '../../lib/errors'
import { formatFee, formatTokenAmount, toDecimalString } from '../../lib/format'
import { assertSendEnabled } from '../../lib/sendPolicy'
import { validateAmount, validateRecipient } from '../../lib/validation'
import { useSolanaBalance } from '../../hooks/useSolanaBalance'
import { ConfirmSendModal } from '../../components/ConfirmSendModal'
import { NetworkBadge } from '../../components/Badges'
import { Spinner } from '../../components/Spinner'
import {
  IconArrowRight,
  IconExternal,
  IconSend,
  IconWallet,
} from '../../components/Icons'
import { useAppData } from '../../state/AppDataContext'
import { useToast } from '../../state/ToastContext'
import { useRefresh } from '../../state/RefreshContext'
import { useWalletUi } from '../../wallet/WalletUiContext'

function buildTransfer(from: PublicKey, to: PublicKey, lamports: number): Transaction {
  return new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: from,
      toPubkey: to,
      lamports,
    }),
  )
}

export function SolanaSendPanel({ chain }: { chain: SolanaChainConfig }) {
  const { publicKey, connected, sendTransaction, connecting } = useWallet()
  const { connection } = useConnection()
  const { addHistory, updateHistory } = useAppData()
  const { push } = useToast()
  const { refresh } = useRefresh()
  const { openConnect } = useWalletUi()

  const [recipient, setRecipient] = useState('')
  const [amountInput, setAmountInput] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [feeLamports, setFeeLamports] = useState<bigint | null>(null)
  const [feeLoading, setFeeLoading] = useState(false)
  const [pending, setPending] = useState<{ signature: string; recordId: string } | null>(null)
  const [confirmed, setConfirmed] = useState(false)

  const owner = publicKey?.toBase58()
  const { balance, loading: balanceLoading } = useSolanaBalance(chain, owner)

  const recipientError = recipient ? validateRecipient(chain, recipient) : null
  const amountValidation = validateAmount(amountInput, chain.nativeDecimals, balance)
  const parsedAmount = amountValidation.value
  // SystemProgram.transfer takes a JS number; never hand it a value that has
  // already lost integer precision.
  const amountOverflow =
    parsedAmount !== undefined && parsedAmount > BigInt(Number.MAX_SAFE_INTEGER)
  const amountError = amountInput
    ? amountOverflow
      ? 'This amount exceeds the safe transfer range for Solana in this build.'
      : amountValidation.error
    : null

  useEffect(() => {
    if (!publicKey || !recipient || recipientError || parsedAmount === undefined) {
      setFeeLamports(null)
      setFeeLoading(false)
      return
    }

    let cancelled = false
    const timer = window.setTimeout(() => {
      setFeeLoading(true)
      try {
        const transaction = buildTransfer(publicKey, new PublicKey(recipient), Number(parsedAmount))
        transaction.feePayer = publicKey
        connection
          .getLatestBlockhash('confirmed')
          .then(({ blockhash }) => {
            transaction.recentBlockhash = blockhash
            return connection.getFeeForMessage(transaction.compileMessage(), 'confirmed')
          })
          .then((fee) => {
            if (!cancelled) setFeeLamports(BigInt(fee.value ?? 5000))
          })
          .catch(() => {
            if (!cancelled) setFeeLamports(5000n)
          })
          .finally(() => {
            if (!cancelled) setFeeLoading(false)
          })
      } catch {
        setFeeLamports(5000n)
        setFeeLoading(false)
      }
    }, 350)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [publicKey, recipient, recipientError, parsedAmount, connection])

  const handleMax = () => {
    if (balance === undefined) return
    const fee = feeLamports ?? 5000n
    const spendable = balance > fee ? balance - fee : 0n
    setAmountInput(toDecimalString(spendable, chain.nativeDecimals))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    setSubmitError(null)
    if (!connected || !publicKey) {
      openConnect()
      return
    }
    if (recipientError || parsedAmount === undefined || amountOverflow) return
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    if (!publicKey || !connected || parsedAmount === undefined) {
      setSubmitError('Connect Phantom before sending.')
      return
    }
    if (amountOverflow) {
      setSubmitError('This amount exceeds the safe transfer range for Solana in this build.')
      return
    }
    setBusy(true)
    setSubmitError(null)
    let signature: string | undefined

    try {
      assertSendEnabled(chain)
      const transaction = buildTransfer(
        publicKey,
        new PublicKey(recipient),
        Number(parsedAmount),
      )
      transaction.feePayer = publicKey
      const latest = await connection.getLatestBlockhash('confirmed')
      transaction.recentBlockhash = latest.blockhash

      signature = await sendTransaction(transaction, connection)
      const recordId = addHistory({
        chainKey: chain.key,
        networkName: chain.name,
        hash: signature,
        from: publicKey.toBase58(),
        to: recipient,
        assetSymbol: chain.nativeSymbol,
        amount: parsedAmount.toString(),
        decimals: chain.nativeDecimals,
        direction: 'send',
        timestamp: Date.now(),
        status: 'pending',
        explorerUrl: explorerTxUrl(chain, signature),
      })

      setPending({ signature, recordId })
      setConfirmed(false)
      setConfirmOpen(false)
      push('Transaction submitted to Solana. Waiting for confirmation…', 'info')

      const confirmation = await connection.confirmTransaction(
        {
          signature,
          blockhash: latest.blockhash,
          lastValidBlockHeight: latest.lastValidBlockHeight,
        },
        'confirmed',
      )

      if (confirmation.value.err) {
        updateHistory(recordId, { status: 'failed' })
        setConfirmed(false)
        push('Transaction failed on-chain.', 'error')
      } else {
        updateHistory(recordId, { status: 'confirmed' })
        setConfirmed(true)
        setAmountInput('')
        setRecipient('')
        refresh()
        push('Transaction confirmed on Solana', 'success')
      }
      setPending(null)
    } catch (cause) {
      if (signature) {
        // The signature exists, so the transaction reached the network but our
        // confirmation wait failed. Leave it pending; Activity can reconcile it.
        push('Sent, but confirmation is still pending. Check the explorer.', 'info')
      } else {
        setSubmitError(humanizeError(cause))
      }
    } finally {
      setBusy(false)
    }
  }

  if (!connected || !publicKey) {
    return (
      <div className="send-connect panel">
        <span className="panel__icon">
          <IconWallet size={22} />
        </span>
        <h2>Connect Phantom to send SOL</h2>
        <p>
          Solana transactions are signed inside Phantom. ChainDesk prepares the transfer and shows
          you the fee first.
        </p>
        <div className="empty-state__actions">
          <button type="button" className="btn btn--primary" onClick={openConnect} disabled={connecting}>
            <IconWallet size={17} /> {connecting ? 'Connecting…' : 'Connect Phantom'}
          </button>
          <Link to="/app" className="btn btn--ghost">
            Back to overview
          </Link>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="send-layout">
        <section className="panel send-panel">
          <div className="send-panel__heading">
            <div>
              <span className="eyebrow">New transfer</span>
              <h2>Send on {chain.shortName}</h2>
            </div>
            <NetworkBadge chain={chain} />
          </div>

          <form className="form send-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span className="field__label">Asset</span>
              <select className="input input--select" value="sol" disabled>
                <option value="sol">{chain.nativeSymbol} — native balance</option>
              </select>
              <span className="field__hint">Native SOL transfers only in v0.1. SPL tokens come later.</span>
            </label>

            <label className="field">
              <span className="field__label">Recipient address</span>
              <input
                className={`input mono ${showErrors && recipientError ? 'input--error' : ''}`.trim()}
                value={recipient}
                onChange={(event) => {
                  setRecipient(event.target.value)
                  setSubmitError(null)
                }}
                placeholder="Base58 Solana address"
                autoComplete="off"
                spellCheck={false}
              />
              {showErrors && recipientError ? (
                <span className="field__error">{recipientError}</span>
              ) : (
                <span className="field__hint">Solana addresses are case-sensitive base58.</span>
              )}
            </label>

            <label className="field">
              <span className="field__label">
                Amount
                <span className="field__label-extra">
                  Balance:{' '}
                  {balanceLoading
                    ? 'Loading…'
                    : `${formatTokenAmount(balance ?? 0n, chain.nativeDecimals, 6)} ${chain.nativeSymbol}`}
                </span>
              </span>
              <span className="amount-input">
                <input
                  className={`input mono ${showErrors && amountError ? 'input--error' : ''}`.trim()}
                  value={amountInput}
                  onChange={(event) => {
                    setAmountInput(event.target.value.trim())
                    setSubmitError(null)
                  }}
                  placeholder="0.0"
                  inputMode="decimal"
                  autoComplete="off"
                />
                <span className="amount-input__symbol">{chain.nativeSymbol}</span>
                <button
                  type="button"
                  className="btn btn--ghost btn--xs amount-input__max"
                  onClick={handleMax}
                  disabled={balance === undefined || balance === 0n}
                >
                  MAX
                </button>
              </span>
              {showErrors && amountError ? <span className="field__error">{amountError}</span> : null}
            </label>

            <div className="fee-row">
              <span>Estimated network fee</span>
              <span className="mono">
                {feeLoading
                  ? 'Estimating…'
                  : formatFee(feeLamports ?? 5000n, chain.nativeDecimals, chain.nativeSymbol)}
              </span>
            </div>

            {confirmed ? (
              <p className="form-success" role="status">
                Last transfer confirmed. The form is ready for another one.
              </p>
            ) : null}

            {submitError ? (
              <p className="form-error" role="alert">
                {submitError}
              </p>
            ) : null}

            {pending ? (
              <div className="tx-status" role="status">
                <Spinner label="Waiting for Solana confirmation" />
                <div>
                  <strong>Transaction pending</strong>
                  <a
                    href={explorerTxUrl(chain, pending.signature)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-link mono"
                  >
                    {pending.signature.slice(0, 12)}…{pending.signature.slice(-8)}
                    <IconExternal size={14} />
                  </a>
                </div>
              </div>
            ) : null}

            <button type="submit" className="btn btn--primary btn--lg send-submit" disabled={busy || connecting}>
              {busy ? <Spinner label="Sending" /> : <IconSend size={18} />}
              {busy ? 'Sending…' : 'Review transaction'}
              {!busy ? <IconArrowRight size={17} /> : null}
            </button>
          </form>
        </section>

        <aside className="send-side">
          <div className="panel">
            <h3>Before you sign</h3>
            <ul className="check-list">
              <li>Verify the recipient base58 address in Phantom before approving.</li>
              <li>SOL sends work on Solana Devnet in v1. Mainnet is read-only.</li>
              <li>Keep a little SOL for the network fee and any future account rent.</li>
            </ul>
          </div>
          <div className="panel panel--muted">
            <h3>About the fee</h3>
            <p>
              Solana's base fee is 5,000 lamports per signature. The estimate above is fetched from
              the devnet RPC; Phantom shows the final amount before signing.
            </p>
          </div>
        </aside>
      </div>

      <ConfirmSendModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirm()}
        busy={busy}
        chain={chain}
        from={publicKey.toBase58()}
        to={recipient}
        assetSymbol={chain.nativeSymbol}
        amount={amountInput}
        fee={formatFee(feeLamports ?? 5000n, chain.nativeDecimals, chain.nativeSymbol)}
        error={submitError}
      />
    </>
  )
}
