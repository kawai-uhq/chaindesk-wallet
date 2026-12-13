import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { IconChevronRight, IconReceive, IconSearch, IconSend, IconSwap } from '../../components/Icons'
import { AnimatedNumber } from '../../components/vault/AnimatedNumber'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { BalanceChart } from '../../components/vault/BalanceChart'
import { History } from '../../components/vault/History'
import { ASSETS } from '../../lib/assets'
import { formatTokenAmount, formatUsd } from '../../lib/format'
import { VAULT_CHAINS, VAULT_CHAIN_BY_KEY } from '../../lib/vaultChains'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link, assetPath, receivePath, sendPath } from '../../vault/router'

const HIDE_SMALL_KEY = 'chaindesk:hide-small'
const SMALL_USD = 1
const SHOWN = 30

function readHideSmall(): boolean {
  try {
    return window.localStorage.getItem(HIDE_SMALL_KEY) === '1'
  } catch {
    return false
  }
}

export function WalletPage() {
  const { balances, fiatFor, totalUsd, loading } = usePortfolio()
  const { settings } = useVault()
  const hide = settings.hideBalances
  const [query, setQuery] = useState('')
  const [network, setNetwork] = useState('all')
  const [hideSmall, setHideSmall] = useState(readHideSmall)
  const [showAll, setShowAll] = useState(false)

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase()
    return ASSETS.filter((asset) => {
      if (network !== 'all' && asset.chainKey !== network) return false
      const held = (balances[asset.id] ?? 0n) > 0n
      // An unpriced holding is never treated as "small".
      const fiat = fiatFor(asset.id)
      if (hideSmall && (!held || (fiat !== null && fiat < SMALL_USD))) return false
      if (!text) return true
      return `${asset.symbol} ${asset.name} ${VAULT_CHAIN_BY_KEY[asset.chainKey].name}`.toLowerCase().includes(text)
    }).sort((left, right) => {
      const leftHeld = (balances[left.id] ?? 0n) > 0n
      const rightHeld = (balances[right.id] ?? 0n) > 0n
      if (leftHeld !== rightHeld) return leftHeld ? -1 : 1
      return (fiatFor(right.id) ?? 0) - (fiatFor(left.id) ?? 0)
    })
  }, [balances, fiatFor, hideSmall, network, query])

  function toggleSmall(next: boolean) {
    setHideSmall(next)
    try {
      window.localStorage.setItem(HIDE_SMALL_KEY, next ? '1' : '0')
    } catch {
      // The choice still applies for this visit.
    }
  }

  return (
    <div className="v-page l-wallet">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">All networks</span>
          <h1>Wallet</h1>
        </div>
      </header>

      <div className="l-wallet__grid">
        <div className="l-wallet__main">
          <section className="v-card l-total">
            <span className="l-total__label">Total value</span>
            <strong className="l-balance">
              {hide ? '••••••' : loading ? '—' : <AnimatedNumber value={totalUsd} format={formatUsd} />}
            </strong>
            <div className="l-total__actions">
              <Link to={sendPath()} className="btn btn--primary">
                <IconSend size={16} /> Send
              </Link>
              <Link to={receivePath()} className="btn btn--ghost">
                <IconReceive size={16} /> Receive
              </Link>
              <Link to="/app/swap" className="btn btn--ghost">
                <IconSwap size={16} /> Swap
              </Link>
            </div>
          </section>
          <BalanceChart />
          <History />
        </div>

        <section className="v-card l-tokens">
          <header className="v-card__header">
            <div>
              <h2>Tokens</h2>
              <p>{rows.length} shown</p>
            </div>
          </header>
          <div className="l-tokens__tools">
            <label className="v-search">
              <IconSearch size={16} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tokens"
                aria-label="Search tokens"
                spellCheck={false}
                autoComplete="off"
              />
            </label>
            <select
              className="input input--select"
              value={network}
              onChange={(event) => setNetwork(event.target.value)}
              aria-label="Network"
            >
              <option value="all">All networks</option>
              {VAULT_CHAINS.map((chain) => (
                <option key={chain.key} value={chain.key}>
                  {chain.name}
                </option>
              ))}
            </select>
            <label className="v-checkbox">
              <input type="checkbox" checked={hideSmall} onChange={(event) => toggleSmall(event.target.checked)} />
              <span>Hide balances under $1</span>
            </label>
          </div>

          <ul className="l-token-list">
            {(showAll ? rows : rows.slice(0, SHOWN)).map((asset, index) => (
              <motion.li
                key={asset.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index, 8) * 0.02 }}
              >
                <Link to={assetPath(asset.id)}>
                  <AssetIcon asset={asset} size={34} />
                  <span>
                    <strong>{asset.symbol}</strong>
                    <small>{VAULT_CHAIN_BY_KEY[asset.chainKey].shortName}</small>
                  </span>
                  <span className="l-token-list__value">
                    <strong>{hide ? '••••' : formatTokenAmount(balances[asset.id] ?? 0n, asset.decimals, 6)}</strong>
                    <small>{hide ? '••••' : formatUsd(fiatFor(asset.id))}</small>
                  </span>
                  <IconChevronRight size={14} />
                </Link>
              </motion.li>
            ))}
          </ul>
          {rows.length === 0 ? <p className="l-note">No tokens match.</p> : null}
          {rows.length > SHOWN ? (
            <button type="button" className="v-card-link" onClick={() => setShowAll((value) => !value)}>
              {showAll ? 'Show fewer' : `Show all ${rows.length}`}
            </button>
          ) : null}
        </section>
      </div>
    </div>
  )
}
