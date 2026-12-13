import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  IconActivity,
  IconAlert,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconLock,
  IconReceive,
  IconSend,
  IconSwap,
} from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { AnimatedNumber } from '../../components/vault/AnimatedNumber'
import { BalanceChart } from '../../components/vault/BalanceChart'
import { MarketPulse } from '../../components/vault/MarketPulse'
import { AuroraHero, PocketHero } from '../../components/vault/WalletHeroes'
import { useLayout } from '../../lib/layouts'
import { ASSETS, type AssetDefinition } from '../../lib/assets'
import { formatPercent, formatTokenAmount, formatUsd } from '../../lib/format'
import { VAULT_CHAINS, VAULT_CHAIN_BY_KEY } from '../../lib/vaultChains'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link, assetPath, receivePath, sendPath } from '../../vault/router'

function allocationFor(
  assets: AssetDefinition[],
  values: Map<string, number>,
): { asset: AssetDefinition; value: number; share: number }[] {
  const total = [...values.values()].reduce((sum, value) => sum + value, 0)
  if (total <= 0) return []
  return assets
    .map((asset) => {
      const value = values.get(asset.id) ?? 0
      return { asset, value, share: value / total }
    })
    .filter((entry) => entry.value > 0)
    .sort((left, right) => right.value - left.value)
}

export function PortfolioPage() {
  const {
    balances,
    errors,
    prices,
    pricesStale,
    loading,
    totalUsd,
    change24h,
    fiatFor,
    refresh,
  } = usePortfolio()
  const { settings, addresses, vault, updateSettings } = useVault()
  const hide = settings.hideBalances
  const layout = useLayout()
  const [network, setNetwork] = useState('all')

  const rows = useMemo(
    () =>
      ASSETS.map((asset) => ({
        asset,
        balance: balances[asset.id] ?? 0n,
        fiat: fiatFor(asset.id),
      })).sort((left, right) => {
        if (left.balance > 0n && right.balance === 0n) return -1
        if (left.balance === 0n && right.balance > 0n) return 1
        return (right.fiat ?? 0) - (left.fiat ?? 0)
      }),
    [balances, fiatFor],
  )

  const funded = rows.filter((row) => row.balance > 0n)
  const preview = useMemo(
    () =>
      rows
        .filter(
          (row, index, list) =>
            list.findIndex((candidate) => candidate.asset.symbol === row.asset.symbol) ===
            index,
        )
        .slice(0, 6),
    [rows],
  )
  const fundedNetworks = VAULT_CHAINS.filter((chain) =>
    funded.some((row) => row.asset.chainKey === chain.key),
  )
  // With nothing funded yet, the filter browses every network.
  const filterChains = funded.length > 0 ? fundedNetworks : VAULT_CHAINS
  const selected = filterChains.some((chain) => chain.key === network) ? network : 'all'
  const listed = funded.length > 0 ? funded : loading ? [] : selected === 'all' ? preview : rows
  const visible =
    selected === 'all' ? listed : listed.filter((row) => row.asset.chainKey === selected)
  const errorCount = Object.keys(errors).length
  // One line per failing network, so a screenshot says what broke.
  const errorLines = [
    ...new Set(
      ASSETS.filter((asset) => errors[asset.id]).map(
        (asset) => `${VAULT_CHAIN_BY_KEY[asset.chainKey].name}: ${errors[asset.id]}`,
      ),
    ),
  ]

  const values = useMemo(() => {
    const map = new Map<string, number>()
    for (const asset of ASSETS) {
      const fiat = fiatFor(asset.id)
      if (fiat !== null && fiat > 0) map.set(asset.id, fiat)
    }
    return map
  }, [fiatFor])

  const allocation = useMemo(() => allocationFor(ASSETS, values), [values])
  const networksUsed = useMemo(() => {
    const set = new Set<string>()
    for (const asset of ASSETS) {
      if ((balances[asset.id] ?? 0n) > 0n) set.add(asset.chainKey)
    }
    return set.size
  }, [balances])

  const barSlices = useMemo(() => {
    const top = allocation.slice(0, 5)
    const rest = allocation.slice(5).reduce((sum, entry) => sum + entry.share, 0)
    return [
      ...top.map((entry) => ({
        key: entry.asset.id,
        color: entry.asset.color,
        share: entry.share,
        label: entry.asset.symbol,
      })),
      ...(rest > 0
        ? [{ key: 'rest', color: 'var(--border-strong)', share: rest, label: 'Other' }]
        : []),
    ]
  }, [allocation])

  const legend = useMemo(() => {
    const top = allocation.slice(0, 4)
    const rest = allocation.slice(4).reduce((sum, entry) => sum + entry.share, 0)
    return [
      ...top.map((entry) => ({
        key: entry.asset.id,
        color: entry.asset.color,
        symbol: entry.asset.symbol,
        share: entry.share,
      })),
      ...(rest > 0
        ? [{ key: 'rest', color: 'var(--muted)', symbol: 'Other', share: rest }]
        : []),
    ]
  }, [allocation])

  const donut = useMemo(() => {
    if (barSlices.length === 0) return undefined
    let offset = 0
    const stops = barSlices.map((slice) => {
      const start = offset * 100
      offset += slice.share
      return `${slice.color} ${start}% ${offset * 100}%`
    })
    return `conic-gradient(${stops.join(', ')})`
  }, [barSlices])

  const createdLabel = vault
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(vault.createdAt))
    : ''

  return (
    <div className="v-page v-portfolio">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">All networks</span>
          <h1>Overview</h1>
          <p>
            {funded.length > 0
              ? `${funded.length} asset${funded.length === 1 ? '' : 's'} across ${networksUsed} network${networksUsed === 1 ? '' : 's'}, priced in USD.`
              : 'Your balances appear here once this wallet receives crypto.'}
          </p>
        </div>
      </header>

      {errorCount > 0 ? (
        <div className="v-banner" role="status">
          <IconAlert size={16} />
          <span>
            {errorCount} balance{errorCount === 1 ? '' : 's'} could not load. Public nodes
            sometimes rate-limit; the rest of the portfolio is still accurate.
          </span>
          <button type="button" onClick={() => void refresh()}>
            Retry
          </button>
          <details>
            <summary>Which networks?</summary>
            {errorLines.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </details>
        </div>
      ) : null}

      {layout !== 'classic' ? (
        (() => {
          const Hero = layout === 'aurora' ? AuroraHero : PocketHero
          return (
            <Hero
              totalUsd={totalUsd}
              change24h={change24h}
              loading={loading}
              hide={hide}
              assetCount={funded.length}
              networkCount={networksUsed}
              slices={barSlices}
              onToggleHide={() => updateSettings({ hideBalances: !hide })}
            />
          )
        })()
      ) : (
      <section className="v-hero">
        <div className="v-hero__main">
          <div className="v-hero__label">
            <span>Total assets</span>
            <button
              type="button"
              className="v-hero__eye"
              onClick={() => updateSettings({ hideBalances: !hide })}
              aria-label={hide ? 'Show balances' : 'Hide balances'}
              title={hide ? 'Show balances' : 'Hide balances'}
            >
              {hide ? <IconEye size={15} /> : <IconEyeOff size={15} />}
            </button>
          </div>
          <div className={`v-hero__value ${hide ? 'is-hidden' : ''}`.trim()}>
            {hide ? (
              '••••••'
            ) : loading ? (
              '—'
            ) : (
              <AnimatedNumber value={totalUsd} format={formatUsd} />
            )}
          </div>
          <div className="v-hero__meta">
            {change24h !== null && !hide ? (
              <span className={`v-change ${change24h >= 0 ? 'v-up' : 'v-down'}`}>
                {formatPercent(change24h)}
                <small>24h</small>
              </span>
            ) : (
              <span>{loading ? 'Loading balances' : hide ? 'Balances hidden' : 'No 24h change'}</span>
            )}
            <span className="v-hero__dot" />
            <span>
              {funded.length} asset{funded.length === 1 ? '' : 's'} · {networksUsed || 0}{' '}
              network{networksUsed === 1 ? '' : 's'}
            </span>
            {pricesStale ? <span className="v-chip-soft">Cached prices</span> : null}
          </div>

          <div className="v-hero__actions">
            <Link to={sendPath()} className="v-hero-action v-hero-action--primary">
              <IconSend size={18} />
              <span>Send</span>
            </Link>
            <Link to={receivePath()} className="v-hero-action">
              <IconReceive size={18} />
              <span>Receive</span>
            </Link>
            <Link to="/app/swap" className="v-hero-action">
              <IconSwap size={18} />
              <span>Swap</span>
            </Link>
            <Link to="/app/activity" className="v-hero-action">
              <IconActivity size={18} />
              <span>Activity</span>
            </Link>
          </div>
        </div>

        <div className="v-hero__aside">
          <div className="v-allocation">
            <div className="v-allocation__head">
              <span>Portfolio mix</span>
              <span>{allocation.length ? `${allocation.length} holdings` : 'No holdings'}</span>
            </div>
            {allocation.length > 0 && !hide ? (
              <>
                <motion.div
                  className="v-alloc-donut"
                  style={{ background: donut }}
                  role="img"
                  aria-label="Portfolio allocation by asset"
                  initial={{ opacity: 0, scale: 0.88, rotate: -14 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 190, damping: 22 }}
                >
                  <div className="v-alloc-donut__hole">
                    <strong>{allocation.length}</strong>
                    <small>assets</small>
                  </div>
                </motion.div>
                <motion.ul
                  className="v-allocation__legend"
                  initial="hidden"
                  animate="show"
                  variants={{
                    hidden: {},
                    show: { transition: { staggerChildren: 0.055, delayChildren: 0.12 } },
                  }}
                >
                  {legend.map((entry) => (
                    <motion.li
                      key={entry.key}
                      variants={{
                        hidden: { opacity: 0, x: -7 },
                        show: {
                          opacity: 1,
                          x: 0,
                          transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                        },
                      }}
                    >
                      <i style={{ background: entry.color }} />
                      <span>{entry.symbol}</span>
                      <strong>{Math.round(entry.share * 100)}%</strong>
                    </motion.li>
                  ))}
                </motion.ul>
              </>
            ) : (
              <div className="v-allocation__empty">
                <p>{hide ? 'Balances are hidden.' : 'Receive crypto to see your allocation.'}</p>
                {!hide ? (
                  <Link to={receivePath()} className="v-text-button">
                    Get an address <IconChevronRight size={14} />
                  </Link>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      <BalanceChart />
      <MarketPulse />

      <div className="v-dashboard">
        <section className="v-card v-assets">
          <header className="v-card__header">
            <div>
              <h2>Assets</h2>
              <p>
                {funded.length > 0
                  ? `${funded.length} with a balance`
                  : `Popular assets · ${ASSETS.length} supported`}
              </p>
            </div>
            <Link to="/app/markets" className="v-text-button">
              Browse all {ASSETS.length} <IconChevronRight size={14} />
            </Link>
          </header>

          <div className="l-filters" role="group" aria-label="Filter by network">
            {[{ key: 'all', shortName: 'All networks' }, ...filterChains].map((chain) => (
              <button
                key={chain.key}
                type="button"
                className={selected === chain.key ? 'is-active' : ''}
                aria-pressed={selected === chain.key}
                onClick={() => setNetwork(chain.key)}
              >
                {selected === chain.key ? (
                  <motion.i layoutId="l-filter" aria-hidden="true" />
                ) : null}
                <span>{chain.shortName}</span>
              </button>
            ))}
          </div>

          <div className="v-asset-table__head" aria-hidden="true">
            <span>Asset</span>
            <span>Price</span>
            <span>Holdings</span>
            <span />
          </div>

          <ul className="v-asset-list">
            {visible.map(({ asset, balance, fiat }, index) => {
              const quote = prices[asset.coingeckoId]
              const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
              return (
                <motion.li
                  key={asset.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.26,
                    delay: Math.min(index, 8) * 0.022,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Link to={assetPath(asset.id)} className="v-asset-row">
                    <span className="v-asset-row__asset">
                      <AssetIcon asset={asset} size={40} />
                      <span className="v-asset-row__identity">
                        <strong>{asset.symbol}</strong>
                        <small>
                          {asset.name} · {chain.shortName}
                        </small>
                      </span>
                    </span>
                    <span className="v-asset-row__price">
                      <strong>{quote ? formatUsd(quote.usd) : '—'}</strong>
                      {quote?.change24h !== null && quote?.change24h !== undefined ? (
                        <small className={quote.change24h >= 0 ? 'v-up' : 'v-down'}>
                          {formatPercent(quote.change24h)}
                        </small>
                      ) : null}
                    </span>
                    <span className="v-asset-row__value">
                      <strong>
                        {hide
                          ? '••••'
                          : errors[asset.id]
                            ? '—'
                            : formatUsd(fiat)}
                      </strong>
                      <small className="v-asset-row__value-sub">
                        {hide
                          ? '••••'
                          : `${formatTokenAmount(balance, asset.decimals, 6)} ${asset.symbol}`}
                      </small>
                    </span>
                    <IconChevronRight size={15} className="v-asset-row__chevron" />
                  </Link>
                </motion.li>
              )
            })}
          </ul>

          {loading && funded.length === 0 ? (
            <div className="v-skeleton-list" aria-label="Loading balances">
              {[0, 1, 2, 3].map((row) => (
                <span key={row} className="v-skeleton" />
              ))}
            </div>
          ) : null}
        </section>

        <aside className="v-side-stack">
          <section className="v-card v-wallet-card">
            <div className="v-card__header">
              <div>
                <h2>Vault</h2>
                <p>Local to this browser</p>
              </div>
              <span className="v-live-status">
                <i /> Unlocked
              </span>
            </div>
            <ul className="v-fact-list">
              <li>
                <span>Encryption</span>
                <strong>AES-256-GCM</strong>
              </li>
              <li>
                <span>Recovery</span>
                <strong>BIP-39 phrase</strong>
              </li>
              <li>
                <span>Auto-lock</span>
                <strong>
                  {settings.autoLockMinutes === 0
                    ? 'Off'
                    : `${settings.autoLockMinutes} min`}
                </strong>
              </li>
              <li>
                <span>Created</span>
                <strong>{createdLabel || '—'}</strong>
              </li>
            </ul>
            <Link to="/app/settings" className="v-card-link">
              <IconLock size={14} /> Security &amp; recovery <IconChevronRight size={14} />
            </Link>
          </section>

          <section className="v-card v-networks-card">
            <div className="v-card__header">
              <div>
                <h2>Networks</h2>
                <p>{VAULT_CHAINS.length} mainnets</p>
              </div>
            </div>
            <div className="v-network-chips">
              {VAULT_CHAINS.map((chain) => (
                <span className="v-network-chip" key={chain.key}>
                  <i style={{ background: chain.color }} />
                  {chain.shortName}
                </span>
              ))}
            </div>
            {addresses ? (
              <p className="v-small v-muted">
                Always confirm the network before sending. Assets sent on another chain
                cannot be recovered here.
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  )
}
