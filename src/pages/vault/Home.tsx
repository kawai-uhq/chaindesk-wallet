import { useMemo, useState } from 'react'
import { IconAlert, IconChevronRight, IconReceive, IconSearch, IconSend, IconSwap } from '../../components/Icons'
import { AnimatedNumber } from '../../components/vault/AnimatedNumber'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { BalanceChart } from '../../components/vault/BalanceChart'
import { ASSETS } from '../../lib/assets'
import { formatPercent, formatTokenAmount, formatUsd } from '../../lib/format'
import { VAULT_CHAINS, VAULT_CHAIN_BY_KEY } from '../../lib/vaultChains'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link, assetPath, receivePath, sendPath } from '../../vault/router'

const HIDE_SMALL_KEY = 'chaindesk:hide-small'
const PAGE = 30

/** Shown before the wallet holds anything: one row per well-known coin. */
const STARTERS = ASSETS.filter(
  (asset, index) => ASSETS.findIndex((other) => other.symbol === asset.symbol) === index,
).slice(0, 8)

function readHideSmall(): boolean {
  try {
    return window.localStorage.getItem(HIDE_SMALL_KEY) === '1'
  } catch {
    return false
  }
}

export function HomePage() {
  const { balances, errors, fiatFor, totalUsd, change24h, pricesStale, loading, refresh } = usePortfolio()
  const { settings } = useVault()
  const hide = settings.hideBalances
  const [network, setNetwork] = useState('all')
  const [query, setQuery] = useState('')
  const [browse, setBrowse] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const [hideSmall, setHideSmall] = useState(readHideSmall)

  const held = useMemo(() => ASSETS.filter((asset) => (balances[asset.id] ?? 0n) > 0n), [balances])

  /** Each network's share of the portfolio, largest first. */
  const shares = useMemo(() => {
    const byChain = new Map<string, number>()
    for (const asset of held) {
      byChain.set(asset.chainKey, (byChain.get(asset.chainKey) ?? 0) + (fiatFor(asset.id) ?? 0))
    }
    const total = [...byChain.values()].reduce((sum, value) => sum + value, 0)
    if (total <= 0) return []
    return VAULT_CHAINS.filter((chain) => (byChain.get(chain.key) ?? 0) > 0)
      .map((chain) => ({ chain, share: (byChain.get(chain.key) ?? 0) / total }))
      .sort((left, right) => right.share - left.share)
  }, [held, fiatFor])

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase()
    const source = browse || text ? ASSETS : held.length > 0 ? held : loading ? [] : STARTERS
    return source
      .filter((asset) => {
        if (network !== 'all' && asset.chainKey !== network) return false
        const fiat = fiatFor(asset.id)
        // An unpriced holding is never treated as small.
        if (hideSmall && !browse && !text && held.includes(asset) && fiat !== null && fiat < 1) return false
        if (!text) return true
        return `${asset.symbol} ${asset.name} ${VAULT_CHAIN_BY_KEY[asset.chainKey].name}`.toLowerCase().includes(text)
      })
      .sort((left, right) => {
        const order = Number((balances[right.id] ?? 0n) > 0n) - Number((balances[left.id] ?? 0n) > 0n)
        return order || (fiatFor(right.id) ?? 0) - (fiatFor(left.id) ?? 0)
      })
  }, [balances, browse, fiatFor, held, hideSmall, loading, network, query])

  const errorLines = [
    ...new Set(
      ASSETS.filter((asset) => errors[asset.id]).map(
        (asset) => `${VAULT_CHAIN_BY_KEY[asset.chainKey].name}: ${errors[asset.id]}`,
      ),
    ),
  ]
  const errorCount = Object.keys(errors).length

  function pick(key: string) {
    setNetwork((current) => (current === key ? 'all' : key))
    setLimit(PAGE)
  }

  function toggleSmall(next: boolean) {
    setHideSmall(next)
    try {
      window.localStorage.setItem(HIDE_SMALL_KEY, next ? '1' : '0')
    } catch {
      // The choice still applies for this visit.
    }
  }

  return (
    <div className="v-page d-home">
      <div className="d-home__summary">
        <section className="d-balance" aria-label="Portfolio value">
          <span>Total balance</span>
          <strong>{hide ? '••••••' : loading ? '—' : <AnimatedNumber value={totalUsd} format={formatUsd} />}</strong>
          <small>
            {!hide && change24h !== null ? (
              <b className={change24h >= 0 ? 'v-up' : 'v-down'}>{formatPercent(change24h)} today</b>
            ) : loading ? (
              'Loading balances'
            ) : held.length === 0 ? (
              'Nothing here yet'
            ) : null}
            {pricesStale ? <em>Saved prices</em> : null}
          </small>
        </section>

        {!hide && shares.length > 0 ? (
          <section className="d-ribbon" aria-label="Balance by network">
            <div className="d-ribbon__bar">
              {shares.map(({ chain, share }) => (
                <button
                  key={chain.key}
                  type="button"
                  aria-label={`${chain.name} ${Math.round(share * 100)}%`}
                  aria-pressed={network === chain.key}
                  className={network !== 'all' && network !== chain.key ? 'is-dim' : ''}
                  style={{ background: chain.color, flexGrow: share }}
                  onClick={() => pick(chain.key)}
                />
              ))}
            </div>
            <div className="d-chips">
              {shares.map(({ chain, share }) => (
                <button key={chain.key} type="button" aria-pressed={network === chain.key} onClick={() => pick(chain.key)}>
                  <i style={{ background: chain.color }} />
                  {chain.shortName}
                  <span>{share < 0.01 ? '<1' : Math.round(share * 100)}%</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <nav className="d-actions" aria-label="Wallet actions">
          <Link to={sendPath()}>
            <IconSend size={20} /> Send
          </Link>
          <Link to={receivePath()}>
            <IconReceive size={20} /> Receive
          </Link>
          <Link to="/app/swap">
            <IconSwap size={20} /> Swap
          </Link>
        </nav>

        {errorCount > 0 ? (
          <details className="d-notice">
            <summary>
              <IconAlert size={16} />
              <span>
                {errorCount} balance{errorCount === 1 ? '' : 's'} could not load
              </span>
            </summary>
            {errorLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void refresh()}>
              Try again
            </button>
          </details>
        ) : null}

        <div className="d-home__chart">
          <BalanceChart />
        </div>
      </div>

      <section className="d-assets" aria-label="Assets">
        <header>
          <h2>{browse || query ? 'All assets' : held.length > 0 ? 'Your assets' : 'Popular assets'}</h2>
          <button
            type="button"
            onClick={() => {
              setBrowse((value) => !value)
              setLimit(PAGE)
            }}
          >
            {browse ? 'Show less' : `Browse ${ASSETS.length}`}
          </button>
        </header>

        <label className="v-search">
          <IconSearch size={16} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setLimit(PAGE)
            }}
            placeholder="Search coins or networks"
            aria-label="Search coins or networks"
            spellCheck={false}
            autoComplete="off"
          />
        </label>

        {network !== 'all' ? (
          <button type="button" className="d-filter" onClick={() => pick(network)}>
            Only {VAULT_CHAINS.find((chain) => chain.key === network)?.name} · Show all networks
          </button>
        ) : null}

        <ul>
          {rows.slice(0, limit).map((asset) => {
            const fiat = fiatFor(asset.id)
            return (
              <li key={asset.id}>
                <Link to={assetPath(asset.id)}>
                  <AssetIcon asset={asset} size={40} />
                  <span>
                    <strong>{asset.symbol}</strong>
                    <small>{VAULT_CHAIN_BY_KEY[asset.chainKey].shortName}</small>
                  </span>
                  <span className="d-assets__value">
                    <strong>{hide ? '••••' : errors[asset.id] ? '—' : formatUsd(fiat)}</strong>
                    <small>{hide ? '••••' : formatTokenAmount(balances[asset.id] ?? 0n, asset.decimals, 6)}</small>
                  </span>
                  <IconChevronRight size={16} />
                </Link>
              </li>
            )
          })}
        </ul>

        {loading && rows.length === 0 ? (
          <div className="v-skeleton-list" aria-label="Loading balances">
            {[0, 1, 2, 3].map((row) => (
              <span key={row} className="v-skeleton" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="l-note l-pad">No assets match.</p>
        ) : null}

        {rows.length > limit ? (
          <button type="button" className="d-more" onClick={() => setLimit((value) => value + PAGE)}>
            Show more
          </button>
        ) : null}

        {held.length > 0 && !browse && !query ? (
          <label className="v-checkbox d-small">
            <input type="checkbox" checked={hideSmall} onChange={(event) => toggleSmall(event.target.checked)} />
            <span>Hide balances under $1</span>
          </label>
        ) : null}
      </section>
    </div>
  )
}
