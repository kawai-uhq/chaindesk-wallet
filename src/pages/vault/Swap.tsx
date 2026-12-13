import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { IconAlert, IconRefresh } from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { formatPercent, formatTokenAmount, formatUsd, parseTokenAmount, toDecimalString } from '../../lib/format'
import { approveSwap, fetchSwapQuote, needsApproval, sendSwap, SWAP_CHAIN_KEYS, swapAssets, type SwapQuote } from '../../lib/swap'
import { waitForEvmReceipt } from '../../lib/sendEvm'
import { isVaultEvmChain, VAULT_CHAINS, vaultExplorerTxUrl, type VaultEvmChain } from '../../lib/vaultChains'
import { useActivity } from '../../state/ActivityContext'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link } from '../../vault/router'

const CHAINS = VAULT_CHAINS.filter(isVaultEvmChain).filter((chain) => SWAP_CHAIN_KEYS.includes(chain.key))
const SLIPPAGE = [50, 100, 300]
const QUOTE_LIFETIME_MS = 60_000

type Stage = 'form' | 'quoting' | 'review' | 'approving' | 'swapping'

export function SwapPage() {
  const { addresses, settings, updateSettings, deriveSecret } = useVault()
  const { balances, prices, refresh } = usePortfolio()
  const { record } = useActivity()
  const [chainKey, setChainKey] = useState('base')
  const chain = CHAINS.find((entry) => entry.key === chainKey) ?? (CHAINS[0] as VaultEvmChain)
  const assets = swapAssets(chain.key)
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const from = assets.find((asset) => asset.id === fromId) ?? assets[0]!
  const to = assets.find((asset) => asset.id === toId && asset.id !== from.id) ?? assets.find((asset) => asset.id !== from.id)!
  const [amountText, setAmountText] = useState('')
  const [slippage, setSlippage] = useState(50)
  const [stage, setStage] = useState<Stage>('form')
  const [quote, setQuote] = useState<SwapQuote | null>(null)
  const [approval, setApproval] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [txid, setTxid] = useState<string | null>(null)
  const [agreed, setAgreed] = useState(false)
  const request = useRef<AbortController | null>(null)

  const balance = balances[from.id] ?? 0n
  const parsed = parseTokenAmount(amountText, from.decimals)
  // A comma could mean thousands or decimals, so it is not guessed at.
  const amount = parsed.ok && !amountText.includes(',') ? parsed.value : 0n
  const busy = stage === 'approving' || stage === 'swapping'
  const locked = busy || stage === 'quoting'

  // Any change to the order throws away the old quote.
  useEffect(() => {
    request.current?.abort()
    setQuote(null)
    setError(null)
    setStage('form')
  }, [chainKey, fromId, toId, amountText, slippage])

  useEffect(() => () => request.current?.abort(), [])

  async function getQuote() {
    if (!addresses) return
    setError(null)
    setTxid(null)
    if (amount <= 0n) return setError('Enter an amount, using a dot for decimals.')
    if (amount > balance) return setError(`You do not have that much ${from.symbol}.`)
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setQuote(null)
    setStage('quoting')
    try {
      const next = await fetchSwapQuote({ chain, from, to, amount, account: addresses.evm, slippageBps: slippage, signal: controller.signal })
      const approve = await needsApproval(chain, next, addresses.evm)
      if (controller.signal.aborted) return
      setQuote(next)
      setApproval(approve)
      setStage('review')
    } catch (cause) {
      if (controller.signal.aborted) return
      setError(cause instanceof Error ? cause.message.split('\n')[0]! : 'Could not get a quote.')
      setStage('form')
    }
  }

  async function confirm() {
    if (!quote) return
    if (Date.now() - quote.fetchedAt > QUOTE_LIFETIME_MS) {
      await getQuote()
      setError('The quote was over a minute old, so here is a fresh one. Review it again.')
      return
    }
    setError(null)
    try {
      if (approval) {
        setStage('approving')
        await approveSwap(chain, quote, deriveSecret('evm'))
        await getQuote()
        return
      }
      setStage('swapping')
      const hash = await sendSwap(chain, quote, deriveSecret('evm'))
      record({
        assetId: quote.from.id,
        chainKey: quote.from.chainKey,
        amount: quote.amount.toString(),
        counterparty: 'LI.FI',
        txid: hash,
        kind: 'swap',
        toAssetId: quote.to.id,
      })
      if (!settings.mainnetAcknowledged) updateSettings({ mainnetAcknowledged: true })
      setAmountText('')
      setTxid(hash)
      void waitForEvmReceipt(chain, hash).then(() => refresh())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message.split('\n')[0]! : 'The swap failed.')
      setStage('review')
    }
  }

  const fiat = (asset: typeof from, value: bigint) => {
    const price = prices[asset.coingeckoId]?.usd
    return price === undefined ? null : (Number(value) / 10 ** asset.decimals) * price
  }
  const paid = quote ? fiat(quote.from, quote.amount) : null
  const received = quote ? fiat(quote.to, quote.expected) : null
  const impact = paid && received !== null ? ((received - paid) / paid) * 100 : null
  // The quote comes from a third party, so it must pass a market-price check.
  const unpriced = quote !== null && impact === null
  const tooCostly = impact !== null && impact < -5

  return (
    <div className="v-page l-swap">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">Beta</span>
          <h1>Swap</h1>
          <p>Trade on one network, straight from your vault. Routes come from LI.FI.</p>
        </div>
      </header>

      <section className="v-card l-swap__card">
        <label className="field">
          <span className="field__label">Network</span>
          <select className="input input--select" value={chain.key} disabled={busy} onChange={(event) => { setChainKey(event.target.value); setFromId(''); setToId(''); setAmountText('') }}>
            {CHAINS.map((entry) => (
              <option key={entry.key} value={entry.key}>{entry.name}</option>
            ))}
          </select>
        </label>

        <div className="l-swap__box">
          <div className="l-swap__row">
            <span>You pay</span>
            <button type="button" className="v-text-button" disabled={busy} onClick={() => setAmountText(toDecimalString(balance, from.decimals))}>
              Balance {formatTokenAmount(balance, from.decimals, 6)} · Max
            </button>
          </div>
          <div className="l-swap__row">
            <AssetIcon asset={from} size={34} />
            <select className="input input--select" value={from.id} disabled={busy} aria-label="Asset to pay" onChange={(event) => setFromId(event.target.value)}>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>{asset.symbol}</option>
              ))}
            </select>
            <input className="l-swap__amount" inputMode="decimal" placeholder="0.00" aria-label="Amount to pay" value={amountText} disabled={busy} onChange={(event) => setAmountText(event.target.value)} />
          </div>
        </div>

        <motion.button type="button" className="l-swap__flip" aria-label="Switch assets" disabled={busy} whileTap={{ rotate: 180 }} onClick={() => { setFromId(to.id); setToId(from.id); setAmountText('') }}>
          ⇅
        </motion.button>

        <div className="l-swap__box">
          <div className="l-swap__row">
            <span>You receive (estimated)</span>
          </div>
          <div className="l-swap__row">
            <AssetIcon asset={to} size={34} />
            <select className="input input--select" value={to.id} disabled={busy} aria-label="Asset to receive" onChange={(event) => setToId(event.target.value)}>
              {assets.filter((asset) => asset.id !== from.id).map((asset) => (
                <option key={asset.id} value={asset.id}>{asset.symbol}</option>
              ))}
            </select>
            <output className="l-swap__amount">{quote ? formatTokenAmount(quote.expected, quote.to.decimals, 6) : '0.00'}</output>
          </div>
        </div>

        <div className="l-swap__row">
          <span className="l-note">Slippage</span>
          <div className="l-seg" role="group" aria-label="Slippage tolerance">
            {SLIPPAGE.map((value) => (
              <button key={value} type="button" disabled={busy} className={slippage === value ? 'is-active' : ''} aria-pressed={slippage === value} onClick={() => setSlippage(value)}>
                {value / 100}%
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence>
          {quote ? (
            <motion.dl className="l-stats l-swap__review" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div><dt>Minimum received</dt><dd>{formatTokenAmount(quote.minimum, quote.to.decimals, 6)} {quote.to.symbol}</dd></div>
              <div><dt>Value in / out</dt><dd>{formatUsd(paid)} → {formatUsd(received)} {impact !== null ? <small className={impact >= 0 ? 'v-up' : 'v-down'}>{formatPercent(impact)}</small> : null}</dd></div>
              <div><dt>Network fee (up to)</dt><dd>{formatTokenAmount(quote.networkFee, 18, 6)} {chain.nativeSymbol}</dd></div>
              <div><dt>Service fee (included)</dt><dd>{formatUsd(quote.serviceFeeUsd)}</dd></div>
              <div><dt>Route</dt><dd>{quote.route}</dd></div>
            </motion.dl>
          ) : null}
        </AnimatePresence>

        {tooCostly ? <p className="v-banner"><IconAlert size={16} />This trade loses more than 5% of its value, so it is blocked. Try another amount or token.</p> : null}
        {impact !== null && impact < -2 && !tooCostly ? <p className="v-banner"><IconAlert size={16} />You would get noticeably less than market value.</p> : null}
        {unpriced ? <p className="v-banner"><IconAlert size={16} />Market prices are unavailable, so this quote cannot be checked and is blocked. Refresh and try again.</p> : null}
        {error ? <p className="v-banner" role="alert"><IconAlert size={16} />{error}</p> : null}
        {txid ? (
          <p className="v-banner" role="status">
            Swap submitted. <a href={vaultExplorerTxUrl(chain, txid)} target="_blank" rel="noreferrer noopener">View on explorer</a> · <Link to="/app/activity">Activity</Link>
          </p>
        ) : null}

        {quote && !settings.mainnetAcknowledged ? (
          <label className="v-checkbox">
            <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
            <span>I understand this moves real funds and cannot be undone.</span>
          </label>
        ) : null}

        {quote ? (
          <div className="l-swap__row">
            <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => void getQuote()} aria-label="Refresh quote">
              <IconRefresh size={16} />
            </button>
            <button type="button" className="btn btn--primary btn--lg l-grow" disabled={locked || tooCostly || unpriced || (!settings.mainnetAcknowledged && !agreed)} onClick={() => void confirm()}>
              {stage === 'approving' ? 'Approving…' : stage === 'swapping' ? 'Signing…' : approval ? `1. Approve exactly ${from.symbol}` : 'Confirm swap'}
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn--primary btn--lg" disabled={stage === 'quoting' || !amountText} onClick={() => void getQuote()}>
            {stage === 'quoting' ? 'Finding a route…' : 'Get quote'}
          </button>
        )}
        <p className="l-note">Try a small amount first. Every quote is checked before signing, and unverifiable ones are refused.</p>
      </section>
    </div>
  )
}
