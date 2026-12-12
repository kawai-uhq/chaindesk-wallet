import { useMemo, useState, type CSSProperties } from 'react'
import { motion } from 'motion/react'
import {
  IconChevronRight,
  IconSearch,
  IconTrending,
  IconWallet,
} from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
import {
  ASSETS,
  type AssetCategory,
  type AssetDefinition,
} from '../../lib/assets'
import { formatPercent, formatTokenAmount, formatUsd } from '../../lib/format'
import { VAULT_CHAINS, VAULT_CHAIN_BY_KEY } from '../../lib/vaultChains'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link, assetPath } from '../../vault/router'

type Filter = 'all' | AssetCategory

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'native', label: 'Native' },
  { id: 'stablecoin', label: 'Stables' },
  { id: 'defi', label: 'DeFi' },
  { id: 'meme', label: 'Meme' },
  { id: 'wrapped', label: 'Wrapped' },
  { id: 'governance', label: 'Governance' },
]

interface Mover {
  asset: AssetDefinition
  usd: number
  change: number
}

function uniqueCoins(): AssetDefinition[] {
  const seen = new Set<string>()
  const result: AssetDefinition[] = []
  for (const asset of ASSETS) {
    if (seen.has(asset.coingeckoId)) continue
    seen.add(asset.coingeckoId)
    result.push(asset)
  }
  return result
}

const COINS = uniqueCoins()

export function MarketsPage() {
  const { prices, balances, fiatFor, pricesStale, loading } = usePortfolio()
  const { settings } = useVault()
  const hide = settings.hideBalances
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const movers = useMemo<Mover[]>(() => {
    return COINS.map((asset) => {
      const quote = prices[asset.coingeckoId]
      return quote && quote.change24h !== null
        ? { asset, usd: quote.usd, change: quote.change24h }
        : null
    })
      .filter((entry): entry is Mover => entry !== null)
      .sort((left, right) => right.change - left.change)
      .slice(0, 3)
  }, [prices])

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase()
    const filtered = ASSETS.filter((asset) => {
      if (filter !== 'all' && asset.category !== filter) return false
      if (!text) return true
      const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
      return `${asset.symbol} ${asset.name} ${chain.name} ${chain.shortName}`
        .toLowerCase()
        .includes(text)
    })
    return filtered.sort((left, right) => {
      const leftHeld = (balances[left.id] ?? 0n) > 0n
      const rightHeld = (balances[right.id] ?? 0n) > 0n
      if (leftHeld !== rightHeld) return leftHeld ? -1 : 1
      return ASSETS.indexOf(left) - ASSETS.indexOf(right)
    })
  }, [balances, filter, query])

  const heldCount = useMemo(
    () => ASSETS.filter((asset) => (balances[asset.id] ?? 0n) > 0n).length,
    [balances],
  )

  return (
    <div className="v-page v-markets">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">Live prices · {VAULT_CHAINS.length} networks</span>
          <h1>Markets</h1>
          <p>
            Track {ASSETS.length} curated assets and jump straight into the ones already
            in your vault.
          </p>
        </div>
        <Link to="/app" className="btn btn--ghost btn--sm">
          <IconWallet size={15} /> Portfolio
        </Link>
      </header>

      {movers.length > 0 ? (
        <motion.section
          className="v-movers"
          aria-label="Top 24 hour movers"
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } },
          }}
        >
          {movers.map((mover) => {
            const chain = VAULT_CHAIN_BY_KEY[mover.asset.chainKey]
            const positive = mover.change >= 0
            return (
              <motion.div
                key={mover.asset.id}
                variants={{
                  hidden: { opacity: 0, y: 14, scale: 0.98 },
                  show: {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: { type: 'spring', stiffness: 320, damping: 28 },
                  },
                }}
              >
                <Link
                  to={assetPath(mover.asset.id)}
                  className="v-mover"
                  style={{ '--mover-color': mover.asset.color } as CSSProperties}
                >
                  <span className="v-mover__top">
                    <AssetIcon asset={mover.asset} size={38} />
                    <span className="v-mover__id">
                      <strong>{mover.asset.symbol}</strong>
                      <small>{chain.shortName}</small>
                    </span>
                    <span className={`v-change ${positive ? 'v-up' : 'v-down'}`}>
                      {formatPercent(mover.change)}
                    </span>
                  </span>
                  <span className="v-mover__foot">
                    <span className="v-mover__price">{formatUsd(mover.usd)}</span>
                    <span className="v-mover__gauge" aria-hidden="true">
                      <i
                        style={{
                          width: `${Math.min(100, Math.max(8, Math.abs(mover.change) * 8))}%`,
                        }}
                      />
                    </span>
                  </span>
                </Link>
              </motion.div>
            )
          })}
        </motion.section>
      ) : null}

      <section className="v-card v-market-board">
        <div className="v-market-toolbar">
          <label className="v-search">
            <IconSearch size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${ASSETS.length} assets or networks`}
              aria-label="Search assets"
              spellCheck={false}
              autoComplete="off"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                Clear
              </button>
            ) : null}
          </label>
          <div className="v-filter-chips" role="group" aria-label="Asset categories">
            {FILTERS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`v-filter-chip ${filter === entry.id ? 'is-active' : ''}`.trim()}
                onClick={() => setFilter(entry.id)}
                aria-pressed={filter === entry.id}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div className="v-market-board__meta">
          <span>
            {rows.length} asset{rows.length === 1 ? '' : 's'}
            {query ? ` for “${query}”` : ''}
          </span>
          <span>
            {heldCount} in your vault
            {pricesStale ? ' · cached prices' : ''}
          </span>
        </div>

        <div className="v-asset-table__head" aria-hidden="true">
          <span>Asset</span>
          <span>Price · 24h</span>
          <span>Holdings</span>
          <span />
        </div>

        <ul className="v-asset-list v-market-list">
          {rows.map((asset, index) => {
            const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
            const quote = prices[asset.coingeckoId]
            const balance = balances[asset.id] ?? 0n
            const fiat = fiatFor(asset.id)
            const held = balance > 0n
            return (
              <motion.li
                key={asset.id}
                initial={{ opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.24,
                  delay: Math.min(index, 8) * 0.018,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Link to={assetPath(asset.id)} className="v-asset-row">
                  <span className="v-asset-row__asset">
                    <AssetIcon asset={asset} size={38} />
                    <span className="v-asset-row__identity">
                      <strong>
                        {asset.symbol}
                        {held ? <span className="v-held-dot" title="In your vault" /> : null}
                      </strong>
                      <small>
                        {asset.name} · {chain.shortName}
                      </small>
                    </span>
                  </span>
                  <span className="v-asset-row__price">
                    <strong>{quote ? formatUsd(quote.usd) : '—'}</strong>
                    <small className="v-market-change">
                      {quote?.change24h !== null && quote?.change24h !== undefined ? (
                        <span className={quote.change24h >= 0 ? 'v-up' : 'v-down'}>
                          {formatPercent(quote.change24h)}
                        </span>
                      ) : (
                        <span className="v-muted">No 24h data</span>
                      )}
                    </small>
                  </span>
                  <span className="v-asset-row__value">
                    <strong>
                      {held && !hide ? formatUsd(fiat) : hide && held ? '••••' : '—'}
                    </strong>
                    <small className="v-asset-row__value-sub">
                      {held && !hide
                        ? `${formatTokenAmount(balance, asset.decimals, 4)} ${asset.symbol}`
                        : held
                          ? 'Hidden'
                          : 'Not held'}
                    </small>
                  </span>
                  <IconChevronRight size={15} className="v-asset-row__chevron" />
                </Link>
              </motion.li>
            )
          })}
        </ul>

        {rows.length === 0 ? (
          <div className="v-empty v-empty--compact">
            <span className="v-empty__icon"><IconTrending size={22} /></span>
            <h2>No assets match</h2>
            <p>Try a different symbol, name or network.</p>
            <button
              type="button"
              className="v-text-button"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              Reset filters
            </button>
          </div>
        ) : null}

        {loading && rows.length === 0 ? (
          <div className="v-skeleton-list" aria-label="Loading markets">
            {[0, 1, 2, 3].map((row) => (
              <span key={row} className="v-skeleton" />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  )
}
