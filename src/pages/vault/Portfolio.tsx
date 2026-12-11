import { useMemo, useState } from 'react'
import {
  IconAlert,
  IconChevronRight,
  IconLock,
  IconReceive,
  IconRefresh,
  IconSend,
  IconShield,
} from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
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
    refreshing,
    totalUsd,
    change24h,
    fiatFor,
    refresh,
  } = usePortfolio()
  const { settings, addresses, vault, updateSettings } = useVault()
  const hide = settings.hideBalances
  const [showAll, setShowAll] = useState<boolean | null>(null)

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
  const empty = rows.filter((row) => row.balance === 0n)
  const expanded = showAll ?? funded.length === 0
  const visible = expanded ? rows : funded
  const errorCount = Object.keys(errors).length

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

  const donut = useMemo(() => {
    const top = allocation.slice(0, 6)
    const rest = allocation.slice(6).reduce((sum, entry) => sum + entry.share, 0)
    let cursor = 0
    const stops: string[] = []
    for (const entry of top) {
      const start = cursor * 100
      cursor += entry.share
      stops.push(`${entry.asset.color} ${start}% ${cursor * 100}%`)
    }
    if (rest > 0) {
      const start = cursor * 100
      stops.push(`var(--muted) ${start}% 100%`)
    }
    return stops.length > 0
      ? `conic-gradient(${stops.join(', ')})`
      : 'conic-gradient(var(--white-medium) 0% 100%)'
  }, [allocation])

  const createdLabel = vault
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(vault.createdAt))
    : ''

  return (
    <div className="v-page">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">All networks</span>
          <h1>Portfolio</h1>
          <p>
            Balances are read from public nodes and priced with CoinGecko. Keys stay
            encrypted in this browser.
          </p>
        </div>
        <div className="v-page__actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <IconRefresh size={15} className={refreshing ? 'v-spin' : ''} />
            {refreshing ? 'Refreshing' : 'Refresh'}
          </button>
          <Link to={receivePath()} className="btn btn--primary btn--sm">
            <IconReceive size={15} /> Receive
          </Link>
        </div>
      </header>

      {errorCount > 0 ? (
        <div className="v-banner" role="status">
          <IconAlert size={17} />
          <span>
            {errorCount} balance{errorCount === 1 ? '' : 's'} could not be loaded. Public
            endpoints can rate-limit; the rest of your portfolio is still accurate.
          </span>
          <button type="button" onClick={() => void refresh()}>
            Retry
          </button>
        </div>
      ) : null}

      <section className="v-hero">
        <div className="v-hero__orb" aria-hidden="true" />
        <div className="v-hero__main">
          <span className="v-hero__label">Total balance</span>
          <div className={`v-hero__value ${hide ? 'is-hidden' : ''}`.trim()}>
            {hide ? '••••••' : loading ? '—' : formatUsd(totalUsd)}
          </div>
          <div className="v-hero__meta">
            {change24h !== null && !hide ? (
              <span className={`v-change ${change24h >= 0 ? 'is-up' : 'is-down'}`}>
                {formatPercent(change24h)}
                <small>24h</small>
              </span>
            ) : (
              <span className="v-chip-soft">{loading ? 'Loading balances' : 'No 24h data'}</span>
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
            <button
              type="button"
              className="v-hero-action v-hero-action--ghost"
              onClick={() => updateSettings({ hideBalances: !hide })}
            >
              <IconShield size={18} />
              <span>{hide ? 'Show' : 'Hide'} balances</span>
            </button>
          </div>
        </div>

        <div className="v-hero__aside">
          <div className="v-hero__aside-top">
            <span className="v-hero__label">Allocation</span>
            <span className="v-chip-soft">{allocation.length ? `Top ${Math.min(6, allocation.length)}` : 'Empty'}</span>
          </div>
          {allocation.length > 0 && !hide ? (
            <>
              <div className="v-donut" style={{ background: donut }}>
                <span className="v-donut__hole">
                  <strong>{allocation[0].asset.symbol}</strong>
                  <small>{Math.round(allocation[0].share * 100)}%</small>
                </span>
              </div>
              <ul className="v-donut-legend">
                {allocation.slice(0, 3).map((entry) => (
                  <li key={entry.asset.id}>
                    <i style={{ background: entry.asset.color }} />
                    <span>{entry.asset.symbol}</span>
                    <strong>{Math.round(entry.share * 100)}%</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="v-donut-empty">
              <span className="v-donut v-donut--empty" />
              <p>{hide ? 'Balances hidden' : 'Receive crypto to see your allocation.'}</p>
              {!hide ? (
                <Link to={receivePath()} className="btn btn--ghost btn--sm">
                  Get an address
                </Link>
              ) : null}
            </div>
          )}
        </div>
      </section>

      <div className="v-dashboard">
        <section className="v-card v-assets">
          <header className="v-card__header">
            <div>
              <h2>Assets</h2>
              <p>{expanded ? `${rows.length} supported assets` : `${funded.length} with a balance`}</p>
            </div>
            {empty.length > 0 && funded.length > 0 ? (
              <button
                type="button"
                className="v-text-button"
                onClick={() => setShowAll((current) => !(current ?? false))}
              >
                {expanded ? 'Hide zero balances' : `Show ${empty.length} more`}
              </button>
            ) : null}
          </header>

          <ul className="v-asset-list">
            {visible.map(({ asset, balance, fiat }) => (
              <li key={asset.id}>
                <Link to={assetPath(asset.id)} className="v-asset-row">
                  <AssetIcon asset={asset} size={40} />
                  <span className="v-asset-row__name">
                    <strong>{asset.name}</strong>
                    <small>{asset.symbol}</small>
                  </span>
                  <span className="v-asset-row__chain">
                    {VAULT_CHAIN_BY_KEY[asset.chainKey].shortName}
                  </span>
                  <span className="v-asset-row__balance">
                    <strong>{hide ? '••••' : formatTokenAmount(balance, asset.decimals, 6)}</strong>
                    <small>
                      {errors[asset.id]
                        ? 'Balance unavailable'
                        : hide
                          ? '••••'
                          : prices[asset.coingeckoId]
                            ? formatUsd(fiat)
                            : 'No price'}
                    </small>
                  </span>
                  <IconChevronRight size={16} className="v-asset-row__chevron" />
                </Link>
              </li>
            ))}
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
                <h2>This wallet</h2>
                <p>One phrase, every account</p>
              </div>
            </div>
            <ul className="v-fact-list">
              <li>
                <span>Encryption</span>
                <strong>AES-256-GCM</strong>
              </li>
              <li>
                <span>Key derivation</span>
                <strong>BIP-39 / BIP-44 / BIP-84</strong>
              </li>
              <li>
                <span>Auto-lock</span>
                <strong>
                  {settings.autoLockMinutes === 0
                    ? 'Never'
                    : `${settings.autoLockMinutes} min`}
                </strong>
              </li>
              <li>
                <span>Created</span>
                <strong>{createdLabel || '—'}</strong>
              </li>
            </ul>
            <Link to="/app/settings" className="v-card-link">
              <IconLock size={15} /> Security &amp; recovery <IconChevronRight size={15} />
            </Link>
          </section>

          <section className="v-card v-networks-card">
            <div className="v-card__header">
              <div>
                <h2>Networks</h2>
                <p>{VAULT_CHAINS.length} mainnets supported</p>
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
                Assets on unsupported networks are not shown. Always verify the network
                before sending.
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  )
}
