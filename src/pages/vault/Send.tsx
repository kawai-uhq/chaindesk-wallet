import { useEffect, useMemo, useState } from 'react'
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconExternal,
  IconSend,
  IconShield,
} from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { ContactPicker } from '../../components/vault/ContactPicker'
import { ASSETS, getAsset, nativeAssetForChain, type AssetDefinition } from '../../lib/assets'
import {
  formatFee,
  formatTokenAmount,
  formatUsd,
  parseTokenAmount,
  toDecimalString,
} from '../../lib/format'
import { quoteEvmTransfer, sendEvmTransfer, type EvmQuote } from '../../lib/sendEvm'
import {
  loadUtxoSpendInfo,
  maxUtxoSpend,
  quoteUtxoSpend,
  sendUtxoTransfer,
} from '../../lib/sendUtxo'
import { quoteSolanaTransfer, sendSolanaTransfer } from '../../lib/sendSolana'
import { quoteTronTransfer, sendTronTransfer } from '../../lib/sendTron'
import {
  VAULT_CHAINS,
  VAULT_CHAIN_BY_KEY,
  vaultExplorerTxUrl,
} from '../../lib/vaultChains'
import { validateVaultRecipient } from '../../lib/vaultValidation'
import { useActivity } from '../../state/ActivityContext'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import type { VaultRoute } from '../../vault/router'
import { Link, receivePath } from '../../vault/router'

type Stage = 'form' | 'confirm' | 'sending' | 'success' | 'failure'

interface ReviewQuote {
  networkFee: bigint | null
  feeSymbol: string
  feeDecimals: number
  feeLabel: string
  note?: string
  evm?: EvmQuote
}

interface SendResult {
  txid: string
  amount: bigint
  asset: AssetDefinition
  to: string
}

function messageFrom(cause: unknown): string {
  if (cause instanceof Error) {
    const line = cause.message.split('\n')[0].trim()
    return line.length > 0 ? line.slice(0, 320) : 'The transaction could not be completed.'
  }
  return 'The transaction could not be completed.'
}

export function SendPage({ route }: { route: VaultRoute }) {
  const { addresses, settings, updateSettings, deriveSecret } = useVault()
  const { balances, prices, fiatFor, refresh } = usePortfolio()
  const { record } = useActivity()

  const initial = route.query.get('asset')
  const [assetId, setAssetId] = useState(initial && getAsset(initial) ? initial : 'btc')
  const asset = getAsset(assetId) ?? ASSETS[0]
  const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
  const native = nativeAssetForChain(asset.chainKey)
  const address = addresses?.[chain.family] ?? ''

  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [maxBusy, setMaxBusy] = useState(false)
  const [stage, setStage] = useState<Stage>('form')
  const [quote, setQuote] = useState<ReviewQuote | null>(null)
  const [acknowledged, setAcknowledged] = useState(settings.mainnetAcknowledged)
  const [result, setResult] = useState<SendResult | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)

  useEffect(() => {
    const assetParam = route.query.get('asset')
    if (assetParam && getAsset(assetParam)) setAssetId(assetParam)
  }, [route.query])

  const grouped = useMemo(
    () =>
      VAULT_CHAINS.map((entry) => ({
        chain: entry,
        assets: ASSETS.filter((item) => item.chainKey === entry.key),
      })).filter((group) => group.assets.length > 0),
    [],
  )

  const balance = balances[asset.id] ?? 0n
  const nativeBalance = balances[native.id] ?? 0n
  const parsed = parseTokenAmount(amount, asset.decimals)
  const recipientError = to.trim() ? validateVaultRecipient(chain, to) : null

  function resetForm() {
    setTo('')
    setAmount('')
    setError(null)
    setQuote(null)
    setStage('form')
    setSendError(null)
  }

  function chooseAsset(nextId: string) {
    setAssetId(nextId)
    setAmount('')
    setQuote(null)
    setError(null)
    setStage('form')
  }

  async function fillMax() {
    setError(null)
    if (!address) return
    setMaxBusy(true)
    try {
      if (chain.family === 'bitcoin' || chain.family === 'litecoin') {
        const info = await loadUtxoSpendInfo(chain, address)
        const max = maxUtxoSpend(info)
        if (max <= 0n) throw new Error('There is no spendable balance after the network fee.')
        setAmount(toDecimalString(max, asset.decimals))
      } else if (chain.family === 'evm') {
        if (asset.kind !== 'native') {
          setAmount(toDecimalString(balance, asset.decimals))
        } else {
          const target = to && !validateVaultRecipient(chain, to) ? to : address
          const q = await quoteEvmTransfer({
            chain,
            asset,
            from: address,
            to: target,
            amount: 1n,
          })
          const max = balance - (q.fee * 110n) / 100n
          if (max <= 0n) throw new Error('There is no spendable balance after the network fee.')
          setAmount(toDecimalString(max, asset.decimals))
        }
      } else if (chain.family === 'solana') {
        if (asset.kind !== 'native') {
          setAmount(toDecimalString(balance, asset.decimals))
        } else {
          const max = balance - 5_000n
          if (max <= 0n) throw new Error('There is no spendable balance after the network fee.')
          setAmount(toDecimalString(max, asset.decimals))
        }
      } else if (asset.kind !== 'native') {
        setAmount(toDecimalString(balance, asset.decimals))
      } else {
        const max = balance - 1_000_000n
        if (max <= 0n) throw new Error('Keep at least 1 TRX for the network fee.')
        setAmount(toDecimalString(max, asset.decimals))
      }
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setMaxBusy(false)
    }
  }

  function validateForm(): bigint | null {
    if (!address) {
      setError('Unlock the vault before sending.')
      return null
    }
    if (!to.trim()) {
      setError('Enter a recipient address.')
      return null
    }
    const recipientProblem = validateVaultRecipient(chain, to)
    if (recipientProblem) {
      setError(recipientProblem)
      return null
    }
    if (to.trim().toLowerCase() === address.toLowerCase() && chain.family !== 'solana' && chain.family !== 'tron') {
      setError('The recipient is the same as your sending address.')
      return null
    }
    if (chain.family === 'solana' && to.trim() === address) {
      setError('The recipient is the same as your sending address.')
      return null
    }
    if (chain.family === 'tron' && to.trim() === address) {
      setError('The recipient is the same as your sending address.')
      return null
    }
    if (!parsed.ok) {
      setError(parsed.error)
      return null
    }
    if ((chain.family === 'bitcoin' || chain.family === 'litecoin') && parsed.value < 546n) {
      setError('That amount is below the dust limit. Send at least 546 base units.')
      return null
    }
    if (parsed.value > balance) {
      setError(
        `You only have ${formatTokenAmount(balance, asset.decimals, 8)} ${asset.symbol} available.`,
      )
      return null
    }
    return parsed.value
  }

  function ensureFeeCovered(value: bigint, fee: bigint | null) {
    if (asset.kind === 'native') {
      if (fee !== null && value + fee > balance) {
        throw new Error(
          `Keep ${formatFee(fee, native.decimals, native.symbol)} for the network fee. Lower the amount or use MAX.`,
        )
      }
      return
    }
    if (fee !== null && nativeBalance < fee) {
      throw new Error(
        `You need ${formatFee(fee, native.decimals, native.symbol)} on ${chain.shortName} to pay the network fee.`,
      )
    }
    if (chain.family === 'tron' && nativeBalance < 15_000_000n) {
      throw new Error('TRC-20 transfers usually need about 15 TRX for energy. Add TRX first.')
    }
  }

  async function review() {
    const value = validateForm()
    if (value === null) return
    setQuoting(true)
    setError(null)
    try {
      let nextQuote: ReviewQuote
      if (chain.family === 'bitcoin' || chain.family === 'litecoin') {
        const info = await loadUtxoSpendInfo(chain, address)
        const spend = quoteUtxoSpend(info.utxos, value, info.feeRate)
        nextQuote = {
          networkFee: spend.fee,
          feeSymbol: native.symbol,
          feeDecimals: native.decimals,
          feeLabel: 'Network fee',
          note: `${spend.feeRate} sat/vB · ${spend.inputCount} input${spend.inputCount === 1 ? '' : 's'}${
            spend.change > 0n
              ? ` · ${formatTokenAmount(spend.change, asset.decimals, 8)} ${asset.symbol} change`
              : ''
          }`,
        }
      } else if (chain.family === 'evm') {
        const spend = await quoteEvmTransfer({
          chain,
          asset,
          from: address,
          to: to.trim(),
          amount: value,
        })
        nextQuote = {
          networkFee: spend.fee,
          feeSymbol: native.symbol,
          feeDecimals: native.decimals,
          feeLabel: 'Network fee',
          evm: spend,
          note: `Gas limit ${spend.gas.toString()} · max ${formatFee(spend.maxFeePerGas, 9, 'gwei')}`,
        }
        ensureFeeCovered(value, spend.fee)
      } else if (chain.family === 'solana') {
        const privateKey = deriveSecret('solana')
        const spend = await quoteSolanaTransfer({
          asset,
          privateKey,
          to: to.trim(),
          amount: value,
        })
        nextQuote = {
          networkFee: spend.total,
          feeSymbol: native.symbol,
          feeDecimals: native.decimals,
          feeLabel: spend.needsAta ? 'Fee + token account rent' : 'Network fee',
          note: spend.needsAta
            ? `A new token account costs about ${formatTokenAmount(spend.ataRent, 9, 6)} SOL rent.`
            : undefined,
        }
        ensureFeeCovered(value, spend.total)
      } else {
        const spend = quoteTronTransfer(asset)
        nextQuote = {
          networkFee: asset.kind === 'native' ? spend.feeEstimate : null,
          feeSymbol: native.symbol,
          feeDecimals: native.decimals,
          feeLabel: asset.kind === 'native' ? 'Estimated network fee' : 'Energy (paid in TRX)',
          note: spend.note,
        }
        if (asset.kind === 'native') ensureFeeCovered(value, spend.feeEstimate)
        else ensureFeeCovered(value, null)
      }

      setQuote(nextQuote)
      setSendError(null)
      setStage('confirm')
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setQuoting(false)
    }
  }

  async function confirmSend() {
    if (!acknowledged) {
      setSendError('Acknowledge the mainnet transfer before sending.')
      return
    }
    const value = parsed.ok ? parsed.value : null
    if (value === null) {
      setStage('form')
      setError('The amount is no longer valid.')
      return
    }
    setStage('sending')
    setSendError(null)
    try {
      let txid = ''
      let fee: bigint | undefined
      if (chain.family === 'bitcoin' || chain.family === 'litecoin') {
        const sent = await sendUtxoTransfer({
          chain,
          privateKey: deriveSecret(chain.family),
          fromAddress: address,
          toAddress: to.trim(),
          amount: value,
          maxFee: quote?.networkFee ?? 0n,
        })
        txid = sent.txid
        fee = sent.fee
      } else if (chain.family === 'evm') {
        if (!quote?.evm) throw new Error('Review the transaction again.')
        const sent = await sendEvmTransfer({
          chain,
          asset,
          privateKey: deriveSecret('evm'),
          to: to.trim(),
          amount: value,
          quote: quote.evm,
        })
        txid = sent.hash
        fee = quote?.networkFee ?? undefined
      } else if (chain.family === 'solana') {
        const sent = await sendSolanaTransfer({
          asset,
          privateKey: deriveSecret('solana'),
          to: to.trim(),
          amount: value,
        })
        txid = sent.signature
        fee = quote?.networkFee ?? undefined
      } else {
        const sent = await sendTronTransfer({
          asset,
          privateKey: deriveSecret('tron'),
          from: address,
          to: to.trim(),
          amount: value,
        })
        txid = sent.txid
        fee = quote?.networkFee ?? undefined
      }

      record({
        assetId: asset.id,
        chainKey: asset.chainKey,
        amount: value.toString(),
        counterparty: to.trim(),
        txid,
        fee: fee?.toString(),
      })
      if (!settings.mainnetAcknowledged) {
        updateSettings({ mainnetAcknowledged: true })
        setAcknowledged(true)
      }
      setResult({ txid, amount: value, asset, to: to.trim() })
      setStage('success')
      void refresh()
    } catch (cause) {
      setSendError(messageFrom(cause))
      setStage('failure')
    }
  }

  if (stage === 'success' && result) {
    return (
      <div className="v-page v-send-page">
        <div className="v-result-card v-result-card--success">
          <span className="v-result-card__icon"><IconCheck size={30} /></span>
          <h1>Transaction broadcast</h1>
          <p>
            Your {formatTokenAmount(result.amount, result.asset.decimals, 8)}{' '}
            {result.asset.symbol} transfer was signed locally and sent to{' '}
            {VAULT_CHAIN_BY_KEY[result.asset.chainKey].name}.
          </p>
          <dl className="v-result-summary">
            <div>
              <dt>To</dt>
              <dd className="mono">{result.to}</dd>
            </div>
            <div>
              <dt>Transaction</dt>
              <dd className="mono">{result.txid}</dd>
            </div>
          </dl>
          <div className="v-result-actions">
            <a
              className="btn btn--primary"
              href={vaultExplorerTxUrl(VAULT_CHAIN_BY_KEY[result.asset.chainKey], result.txid)}
              target="_blank"
              rel="noreferrer noopener"
            >
              <IconExternal size={16} /> View on explorer
            </a>
            <Link to="/app/activity" className="btn btn--ghost">View activity</Link>
          </div>
          <button type="button" className="v-text-button" onClick={resetForm}>
            Send another transaction
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="v-page v-send-page">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">Send</span>
          <h1>Send crypto</h1>
          <p>Signed on this device. Check the network and recipient before you confirm.</p>
        </div>
        {stage === 'confirm' ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStage('form')}>
            <IconArrowLeft size={15} /> Edit
          </button>
        ) : (
          <Link to={receivePath(asset.id)} className="btn btn--ghost btn--sm">
            Receive instead
          </Link>
        )}
      </header>

      <div className="v-send-grid">
        <section className="v-card">
          {stage === 'form' || stage === 'failure' ? (
            <>
              <div className="v-send-asset">
                <AssetIcon asset={asset} size={48} />
                <div className="v-send-asset__body">
                  <span className="v-muted">Asset</span>
                  <label className="v-asset-select">
                    <select
                      value={asset.id}
                      onChange={(event) => chooseAsset(event.target.value)}
                      aria-label="Choose asset to send"
                    >
                      {grouped.map((group) => (
                        <optgroup key={group.chain.key} label={group.chain.name}>
                          {group.assets.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.symbol} — {group.chain.shortName}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <IconChevronDown size={15} />
                  </label>
                </div>
                <div className="v-send-asset__balance">
                  <span className="v-muted">Available</span>
                  <strong>
                    {formatTokenAmount(balance, asset.decimals, 8)} {asset.symbol}
                  </strong>
                  <small>{prices[asset.coingeckoId] ? formatUsd(fiatFor(asset.id)) : '—'}</small>
                </div>
              </div>

              <label className="field">
                <span className="field__label">Recipient address</span>
                <span className="v-input-with-action">
                  <input
                    className={`input ${to && recipientError ? 'input--error' : ''}`.trim()}
                    value={to}
                    onChange={(event) => {
                      setTo(event.target.value)
                      setError(null)
                    }}
                    placeholder={
                      chain.family === 'evm'
                        ? '0x…'
                        : chain.family === 'solana'
                          ? 'Solana address'
                          : chain.family === 'tron'
                            ? 'T…'
                            : chain.family === 'bitcoin'
                              ? 'bc1…'
                              : 'ltc1…'
                    }
                    spellCheck={false}
                    autoComplete="off"
                    autoCapitalize="off"
                  />
                  <button
                    type="button"
                    className="icon-btn v-input-with-action__button"
                    onClick={() => {
                      const clipboard = navigator.clipboard
                      if (!clipboard) {
                        setError('Clipboard access is unavailable. Paste the address manually.')
                        return
                      }
                      void clipboard
                        .readText()
                        .then((text) => {
                          setTo(text.trim())
                          setError(null)
                        })
                        .catch(() => setError('Clipboard access was blocked by the browser.'))
                    }}
                    aria-label="Paste recipient address"
                    title="Paste from clipboard"
                  >
                    <IconCopy size={16} />
                  </button>
                </span>
                {to && recipientError ? (
                  <span className="form-error">{recipientError}</span>
                ) : (
                  <span className="field__hint">
                    {chain.name} address. ChainDesk validates the format and checksum.
                  </span>
                )}
              </label>

              <ContactPicker
                family={chain.family}
                value={to}
                valid={Boolean(to.trim()) && !recipientError}
                onPick={(picked) => {
                  setTo(picked)
                  setError(null)
                }}
              />

              <label className="field">
                <span className="field__label">Amount</span>
                <span className="v-amount-input">
                  <input
                    className="input"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value)
                      setError(null)
                    }}
                    inputMode="decimal"
                    placeholder="0.00"
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <span className="v-amount-input__symbol">{asset.symbol}</span>
                  <button
                    type="button"
                    className="v-amount-input__max"
                    onClick={() => void fillMax()}
                    disabled={maxBusy || balance === 0n}
                  >
                    {maxBusy ? '…' : 'MAX'}
                  </button>
                </span>
                <span className="field__hint">
                  {parsed.ok ? (
                    <>
                      ≈{' '}
                      {prices[asset.coingeckoId]
                        ? formatUsd(
                            (Number(parsed.value) / 10 ** asset.decimals) *
                              (prices[asset.coingeckoId]?.usd ?? 0),
                          )
                        : '—'}
                    </>
                  ) : (
                    `Balance: ${formatTokenAmount(balance, asset.decimals, 8)} ${asset.symbol}`
                  )}
                </span>
              </label>

              {error ? (
                <div className="v-callout v-callout--warning">
                  <IconAlert size={17} />
                  <span>{error}</span>
                </div>
              ) : null}

              {sendError && stage === 'failure' ? (
                <div className="v-callout v-callout--warning">
                  <IconAlert size={17} />
                  <span>
                    {sendError} If the network may have accepted the transaction, check
                    Activity and the explorer before retrying.
                  </span>
                </div>
              ) : null}

              <button
                type="button"
                className="btn btn--primary btn--lg v-submit"
                onClick={() => void review()}
                disabled={quoting || !to.trim() || !amount.trim()}
              >
                {quoting ? 'Estimating fee…' : 'Review transaction'}
                {quoting ? null : <IconArrowRight size={17} />}
              </button>

              <div className="v-send-note">
                <IconShield size={15} />
                <span>
                  Your recovery phrase stays encrypted. Only the derived key for this
                  network is used, in memory, to sign.
                </span>
              </div>
            </>
          ) : null}

          {stage === 'confirm' || stage === 'sending' ? (
            <>
              <span className="eyebrow">Confirm</span>
              <h2>Review your transfer</h2>
              <p className="v-muted">
                Check the network, recipient and amount. Blockchain transfers cannot be
                reversed.
              </p>

              <dl className="v-confirm-list">
                <div>
                  <dt>Asset</dt>
                  <dd>
                    <span className="v-confirm-asset">
                      <AssetIcon asset={asset} size={26} />
                      <strong>{asset.name}</strong>
                      <span className="v-chip-soft">{chain.shortName}</span>
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>From</dt>
                  <dd className="mono">{address}</dd>
                </div>
                <div>
                  <dt>To</dt>
                  <dd className="mono v-confirm-list__recipient">{to.trim()}</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd>
                    <strong>
                      {formatTokenAmount(parsed.ok ? parsed.value : 0n, asset.decimals, 8)}{' '}
                      {asset.symbol}
                    </strong>
                    {parsed.ok ? (
                      <small>
                        {prices[asset.coingeckoId]
                          ? `≈ ${formatUsd((Number(parsed.value) / 10 ** asset.decimals) * (prices[asset.coingeckoId]?.usd ?? 0))}`
                          : ''}
                      </small>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt>{quote?.feeLabel ?? 'Network fee'}</dt>
                  <dd>
                    {quote?.networkFee !== null && quote?.networkFee !== undefined ? (
                      <strong>
                        {formatFee(quote.networkFee, quote.feeDecimals, quote.feeSymbol)}
                      </strong>
                    ) : (
                      <strong>Paid in TRX</strong>
                    )}
                    {quote?.note ? <small>{quote.note}</small> : null}
                  </dd>
                </div>
              </dl>

              <div className="v-callout v-callout--warning">
                <IconAlert size={17} />
                <span>
                  This is a real <strong>{chain.name}</strong> transaction. Verify the
                  recipient on another screen if possible.
                </span>
              </div>

              {!settings.mainnetAcknowledged ? (
                <label className="v-checkbox">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                  />
                  <span>
                    I understand this transfer is irreversible and may lose real funds if
                    the address or network is wrong.
                  </span>
                </label>
              ) : null}

              {sendError ? <p className="form-error">{sendError}</p> : null}

              <div className="v-confirm-actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setStage('form')}
                  disabled={stage === 'sending'}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={() => void confirmSend()}
                  disabled={stage === 'sending' || (!settings.mainnetAcknowledged && !acknowledged)}
                >
                  {stage === 'sending' ? 'Signing & broadcasting…' : 'Confirm & send'}
                  {stage === 'sending' ? null : <IconSend size={17} />}
                </button>
              </div>
            </>
          ) : null}
        </section>

        <aside className="v-send-aside">
          <section className="v-card">
            <h3 className="v-card__title">Network details</h3>
            <ul className="v-fact-list">
              <li><span>Network</span><strong>{chain.name}</strong></li>
              <li><span>Address type</span><strong>{chain.family === 'evm' ? 'EVM / EIP-55' : chain.family === 'solana' ? 'Ed25519' : chain.family === 'tron' ? 'TRON base58' : 'Native SegWit'}</strong></li>
              <li><span>Signed by</span><strong>This device</strong></li>
              <li><span>Asset decimals</span><strong>{asset.decimals}</strong></li>
            </ul>
          </section>
          <section className="v-card v-send-tips">
            <h3 className="v-card__title">Before you send</h3>
            <ul>
              <li>Send a small test amount the first time you use a new address.</li>
              <li>Make sure the recipient supports {chain.name}.</li>
              <li>Never share your recovery phrase. No support agent needs it.</li>
              <li>Network fees are paid to miners or validators, not to ChainDesk.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
