import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  useAccount,
  useBalance,
  useEstimateFeesPerGas,
  useEstimateGas,
  useSendTransaction,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from 'wagmi'
import { isAddress, type Address, type Hash } from 'viem'
import { Link } from '../../router'
import type { EvmChainConfig } from '../../lib/chains'
import { explorerTxUrl } from '../../lib/chains'
import { formatFee, formatTokenAmount, toDecimalString } from '../../lib/format'
import { humanizeError } from '../../lib/errors'
import { assertSendEnabled } from '../../lib/sendPolicy'
import { ERC20_ABI, encodeErc20Transfer } from '../../lib/tokens'
import { validateAmount, validateRecipient } from '../../lib/validation'
import { useAppData } from '../../state/AppDataContext'
import { useToast } from '../../state/ToastContext'
import { useRefresh } from '../../state/RefreshContext'
import { useWalletUi } from '../../wallet/WalletUiContext'
import { useErc20Balance } from '../../hooks/useErc20Balance'
import { ConfirmSendModal } from '../../components/ConfirmSendModal'
import { NetworkBadge } from '../../components/Badges'
import { Spinner } from '../../components/Spinner'
import {
  IconAlert,
  IconArrowRight,
  IconExternal,
  IconRefresh,
  IconSend,
  IconWallet,
} from '../../components/Icons'

function feePerGas(fees: { maxFeePerGas?: bigint; gasPrice?: bigint } | undefined): bigint | undefined {
  if (!fees) return undefined
  if (fees.maxFeePerGas !== undefined) return fees.maxFeePerGas
  if (fees.gasPrice !== undefined) return fees.gasPrice
  return undefined
}

export function EvmSendPanel({ chain }: { chain: EvmChainConfig }) {
  const { address, isConnected, chainId: walletChainId } = useAccount()
  const { tokens, addHistory, updateHistory } = useAppData()
  const { push } = useToast()
  const { refresh } = useRefresh()
  const { openConnect } = useWalletUi()

  const tokensForChain = useMemo(
    () => tokens.filter((token) => token.chainKey === chain.key),
    [tokens, chain.key],
  )

  const [assetId, setAssetId] = useState('native')
  const [recipient, setRecipient] = useState('')
  const [amountInput, setAmountInput] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [pending, setPending] = useState<{ hash: Hash; recordId: string } | null>(null)

  const selectedToken = tokensForChain.find((token) => token.id === assetId)
  const decimals = selectedToken?.decimals ?? chain.nativeDecimals
  const symbol = selectedToken?.symbol ?? chain.nativeSymbol

  useEffect(() => {
    if (assetId !== 'native' && !tokensForChain.some((token) => token.id === assetId)) {
      setAssetId('native')
    }
  }, [assetId, tokensForChain])

  const { data: nativeBalance, isLoading: nativeLoading } = useBalance({
    address,
    chainId: chain.id,
    query: { enabled: Boolean(address) },
  })

  const { balance: tokenBalance, isLoading: tokenLoading } = useErc20Balance(
    chain.id,
    selectedToken?.address,
    address,
  )

  const balance = selectedToken ? tokenBalance : nativeBalance?.value
  const balanceLoading = selectedToken ? tokenLoading : nativeLoading

  const recipientError = recipient ? validateRecipient(chain, recipient) : null
  const amountValidation = validateAmount(amountInput, decimals, balance)
  const amountError = amountInput ? amountValidation.error : null
  const canEstimate = Boolean(
    isConnected &&
      address &&
      recipient &&
      !recipientError &&
      amountValidation.value !== undefined &&
      walletChainId === chain.id,
  )

  const parsedRecipient = isAddress(recipient) ? (recipient as Address) : undefined
  const estimateTo = selectedToken
    ? (selectedToken.address as Address)
    : parsedRecipient
  const estimateData =
    selectedToken && parsedRecipient && amountValidation.value !== undefined
      ? encodeErc20Transfer(parsedRecipient, amountValidation.value)
      : undefined
  const estimateValue = selectedToken ? 0n : amountValidation.value

  const {
    data: gasEstimate,
    isLoading: gasLoading,
    isError: gasError,
  } = useEstimateGas({
    account: address,
    to: estimateTo,
    value: estimateValue,
    data: estimateData,
    chainId: chain.id,
    query: { enabled: canEstimate },
  })

  const { data: fees, isLoading: feesLoading } = useEstimateFeesPerGas({
    chainId: chain.id,
    query: { enabled: canEstimate },
  })

  const pricePerGas = feePerGas(
    fees as { maxFeePerGas?: bigint; gasPrice?: bigint } | undefined,
  )
  const estimatedFee =
    gasEstimate !== undefined && pricePerGas !== undefined ? gasEstimate * pricePerGas : undefined
  const feeLoading = gasLoading || feesLoading

  const { mutateAsync: switchChainAsync, isPending: switching } = useSwitchChain()
  const { mutateAsync: sendTransactionAsync, isPending: sendingNative } = useSendTransaction()
  const { mutateAsync: writeContractAsync, isPending: sendingToken } = useWriteContract()

  const { data: receipt, isError: receiptError, error: receiptErrorObject } = useWaitForTransactionReceipt({
    hash: pending?.hash,
    chainId: chain.id,
    query: { enabled: Boolean(pending) },
  })

  useEffect(() => {
    if (!pending || !receipt) return
    const status = receipt.status === 'success' ? 'confirmed' : 'failed'
    updateHistory(pending.recordId, { status })
    push(
      status === 'confirmed' ? 'Transaction confirmed on-chain' : 'Transaction reverted on-chain',
      status === 'confirmed' ? 'success' : 'error',
    )
    refresh()
    setPending(null)
    setAmountInput('')
    setRecipient('')
  }, [pending, receipt, updateHistory, push, refresh])

  const handleMax = () => {
    if (balance === undefined) return
    if (!selectedToken && estimatedFee !== undefined && estimatedFee > 0n) {
      setAmountInput(toDecimalString(balance > estimatedFee ? balance - estimatedFee : 0n, decimals))
    } else {
      setAmountInput(toDecimalString(balance, decimals))
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setShowErrors(true)
    setSubmitError(null)
    if (!isConnected || !address) {
      openConnect()
      return
    }
    if (walletChainId !== chain.id) {
      setSubmitError('Switch your wallet to the selected network first.')
      return
    }
    if (recipientError || amountValidation.value === undefined) return
    if (estimatedFee === undefined) {
      setSubmitError(
        'Could not estimate the network fee yet. Wait a moment or refresh — no transaction was sent.',
      )
      return
    }
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    if (!address || !parsedRecipient || amountValidation.value === undefined) {
      setSubmitError('The form is incomplete.')
      return
    }
    setBusy(true)
    setSubmitError(null)
    try {
      if (walletChainId !== chain.id) {
        await switchChainAsync({ chainId: chain.id })
      }
      assertSendEnabled(chain)

      let hash: Hash
      if (selectedToken) {
        hash = await writeContractAsync({
          address: selectedToken.address as Address,
          abi: ERC20_ABI,
          functionName: 'transfer',
          args: [parsedRecipient, amountValidation.value],
          chainId: chain.id,
        })
      } else {
        hash = await sendTransactionAsync({
          to: parsedRecipient,
          value: amountValidation.value,
          chainId: chain.id,
        })
      }

      const recordId = addHistory({
        chainKey: chain.key,
        networkName: chain.name,
        hash,
        from: address,
        to: parsedRecipient,
        assetSymbol: symbol,
        amount: amountValidation.value.toString(),
        decimals,
        direction: 'send',
        timestamp: Date.now(),
        status: 'pending',
        explorerUrl: explorerTxUrl(chain, hash),
      })
      setPending({ hash, recordId })
      setConfirmOpen(false)
      push('Transaction submitted. Waiting for confirmation…', 'info')
    } catch (cause) {
      setSubmitError(humanizeError(cause))
    } finally {
      setBusy(false)
    }
  }

  if (!isConnected || !address) {
    return (
      <div className="send-connect panel">
        <span className="panel__icon">
          <IconWallet size={22} />
        </span>
        <h2>Connect an EVM wallet to send</h2>
        <p>
          Your browser wallet creates and signs the transaction. ChainDesk only prepares the
          details — it never touches the key.
        </p>
        <div className="empty-state__actions">
          <button type="button" className="btn btn--primary" onClick={openConnect}>
            <IconWallet size={17} /> Connect wallet
          </button>
          <Link to="/app" className="btn btn--ghost">
            Back to overview
          </Link>
        </div>
      </div>
    )
  }

  const wrongNetwork = walletChainId !== chain.id
  const sending = sendingNative || sendingToken || busy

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

          {wrongNetwork ? (
            <div className="inline-callout inline-callout--warning">
              <IconAlert size={18} />
              <div>
                <strong>Your wallet is on a different network</strong>
                <p>Switch it to {chain.name} before signing. ChainDesk will also prompt a switch.</p>
              </div>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={switching}
                onClick={async () => {
                  try {
                    await switchChainAsync({ chainId: chain.id })
                  } catch (cause) {
                    push(humanizeError(cause), 'error')
                  }
                }}
              >
                {switching ? <Spinner label="Switching" /> : <IconRefresh size={15} />}
                Switch network
              </button>
            </div>
          ) : null}

          <form className="form send-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span className="field__label">Asset</span>
              <select
                className="input input--select"
                value={selectedToken?.id ?? 'native'}
                onChange={(event) => {
                  setAssetId(event.target.value)
                  setAmountInput('')
                  setSubmitError(null)
                }}
              >
                <option value="native">
                  {chain.nativeSymbol} — native balance
                </option>
                {tokensForChain.map((token) => (
                  <option key={token.id} value={token.id}>
                    {token.symbol} — {token.name}
                  </option>
                ))}
              </select>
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
                placeholder="0x…"
                autoComplete="off"
                spellCheck={false}
                inputMode="text"
              />
              {showErrors && recipientError ? (
                <span className="field__error">{recipientError}</span>
              ) : (
                <span className="field__hint">
                  EVM addresses only. Mixed-case addresses are checksum-verified.
                </span>
              )}
            </label>

            <label className="field">
              <span className="field__label">
                Amount
                <span className="field__label-extra">
                  Balance:{' '}
                  {balanceLoading ? (
                    <Spinner label="Loading balance" />
                  ) : (
                    `${formatTokenAmount(balance ?? 0n, decimals, 6)} ${symbol}`
                  )}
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
                <span className="amount-input__symbol">{symbol}</span>
                <button
                  type="button"
                  className="btn btn--ghost btn--xs amount-input__max"
                  onClick={handleMax}
                  disabled={balance === undefined || balance === 0n}
                >
                  MAX
                </button>
              </span>
              {showErrors && amountError ? (
                <span className="field__error">{amountError}</span>
              ) : null}
            </label>

            <div className="fee-row">
              <span>Estimated network fee</span>
              <span className="mono">
                {feeLoading
                  ? 'Estimating…'
                  : estimatedFee !== undefined
                    ? formatFee(estimatedFee, chain.nativeDecimals, chain.nativeSymbol)
                    : gasError
                      ? 'Unavailable'
                      : '—'}
              </span>
            </div>

            {recipient && !recipientError && address && recipient.toLowerCase() === address.toLowerCase() ? (
              <p className="form-warning">
                <IconAlert size={15} /> The recipient is your own address. The transfer will still
                cost a network fee.
              </p>
            ) : null}

            {submitError ? (
              <p className="form-error" role="alert">
                {submitError}
              </p>
            ) : null}

            {pending ? (
              <div className="tx-status" role="status">
                <Spinner label="Waiting for confirmation" />
                <div>
                  <strong>{receipt ? 'Updating status…' : 'Transaction pending'}</strong>
                  <a
                    href={explorerTxUrl(chain, pending.hash)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-link mono"
                  >
                    {pending.hash.slice(0, 12)}…{pending.hash.slice(-8)}
                    <IconExternal size={14} />
                  </a>
                </div>
              </div>
            ) : null}

            {receiptError ? (
              <p className="form-error" role="alert">
                {humanizeError(receiptErrorObject)} Check Activity or the explorer for the final
                status.
              </p>
            ) : null}

            <button type="submit" className="btn btn--primary btn--lg send-submit" disabled={sending}>
              {sending ? <Spinner label="Sending" /> : <IconSend size={18} />}
              {sending ? 'Sending…' : 'Review transaction'}
              {!sending ? <IconArrowRight size={17} /> : null}
            </button>
          </form>
        </section>

        <aside className="send-side">
          <div className="panel">
            <h3>Before you sign</h3>
            <ul className="check-list">
              <li>Verify the full recipient address — not just the first and last characters.</li>
              <li>Confirm your wallet is on {chain.name}, not another network.</li>
              <li>Testnet funds have no value; never use this build for real-money transfers.</li>
            </ul>
          </div>
          <div className="panel panel--muted">
            <h3>Fee note</h3>
            <p>
              The fee is estimated from current {chain.shortName} gas conditions. Your wallet shows
              the final fee before you approve. Token transfers also pay gas in{' '}
              {chain.nativeSymbol}.
            </p>
          </div>
        </aside>
      </div>

      <ConfirmSendModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirm()}
        busy={sending}
        chain={chain}
        from={address}
        to={recipient}
        assetSymbol={symbol}
        amount={amountInput}
        fee={
          estimatedFee !== undefined
            ? formatFee(estimatedFee, chain.nativeDecimals, chain.nativeSymbol)
            : 'Estimated by wallet'
        }
        error={submitError}
      />
    </>
  )
}
