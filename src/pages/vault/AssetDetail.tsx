import {
  IconAlert,
  IconArrowLeft,
  IconArrowUpRight,
  IconChevronRight,
  IconExternal,
  IconReceive,
  IconSend,
} from '../../components/Icons'
import { CopyButton } from '../../components/CopyButton'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { getAsset } from '../../lib/assets'
import {
  formatDateTime,
  formatPercent,
  formatTokenAmount,
  formatUsd,
  shortenHash,
} from '../../lib/format'
import {
  VAULT_CHAIN_BY_KEY,
  vaultExplorerAddressUrl,
  vaultExplorerTxUrl,
} from '../../lib/vaultChains'
import { useActivity } from '../../state/ActivityContext'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import type { VaultRoute } from '../../vault/router'
import { Link, receivePath, sendPath } from '../../vault/router'

export function AssetDetailPage({ route }: { route: VaultRoute }) {
  const asset = route.assetId ? getAsset(route.assetId) : undefined
  const { balances, prices, errors, fiatFor } = usePortfolio()
  const { addresses, settings } = useVault()
  const { entries } = useActivity()

  if (!asset) {
    return (
      <div className="v-page">
        <div className="v-empty v-empty--page">
          <span className="v-empty__icon"><IconAlert size={26} /></span>
          <h1>Asset not found</h1>
          <p>That asset is not part of this build’s curated registry.</p>
          <Link to="/app" className="btn btn--primary">Back to portfolio</Link>
        </div>
      </div>
    )
  }

  const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
  const balance = balances[asset.id]
  const quote = prices[asset.coingeckoId]
  const fiat = fiatFor(asset.id)
  const hide = settings.hideBalances
  const address = addresses?.[chain.family] ?? ''
  const assetActivity = entries.filter((entry) => entry.assetId === asset.id).slice(0, 6)
  const error = errors[asset.id]

  return (
    <div className="v-page">
      <Link to="/app" className="v-back">
        <IconArrowLeft size={16} /> Portfolio
      </Link>

      <header className="v-asset-header">
        <div className="v-asset-header__identity">
          <AssetIcon asset={asset} size={58} />
          <div>
            <span className="eyebrow">{chain.name}</span>
            <h1>{asset.name}</h1>
            <div className="v-asset-header__tags">
              <span className="v-chip-soft">{asset.symbol}</span>
              <span className="v-chip-soft">{asset.kind === 'native' ? 'Native' : asset.kind.toUpperCase()}</span>
              {quote ? (
                <span className="v-chip-soft">
                  24h <strong className={quote.change24h && quote.change24h >= 0 ? 'v-up' : 'v-down'}>
                    {formatPercent(quote.change24h)}
                  </strong>
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="v-asset-header__price">
          <span className="v-muted">Price</span>
          <strong>{quote ? formatUsd(quote.usd) : '—'}</strong>
          {quote?.change24h !== null && quote?.change24h !== undefined ? (
            <span className={quote.change24h >= 0 ? 'v-up' : 'v-down'}>
              {formatPercent(quote.change24h)} today
            </span>
          ) : null}
        </div>
      </header>

      <div className="v-asset-grid">
        <section className="v-card v-asset-balance">
          <span className="v-card__eyebrow">Your balance</span>
          <div className="v-asset-balance__amount">
            {hide ? '••••' : formatTokenAmount(balance, asset.decimals, 8)}
            <small>{asset.symbol}</small>
          </div>
          <div className="v-asset-balance__fiat">
            {hide ? '••••' : error ? 'Balance unavailable' : fiat !== null ? formatUsd(fiat) : '—'}
          </div>
          {error ? (
            <div className="v-banner v-banner--inline">
              <IconAlert size={15} />
              <span>{error}</span>
            </div>
          ) : null}
          <div className="v-asset-balance__actions">
            <Link to={sendPath(asset.id)} className="btn btn--primary">
              <IconSend size={16} /> Send
            </Link>
            <Link to={receivePath(asset.id)} className="btn btn--ghost">
              <IconReceive size={16} /> Receive
            </Link>
          </div>
        </section>

        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>Your address</h2>
              <p>{chain.name} · index 0</p>
            </div>
            <IconExternal size={16} className="v-muted" />
          </header>
          <div className="v-address-box">
            <span className="mono">{address || '—'}</span>
            {address ? (
              <span className="v-address-box__actions">
                <CopyButton value={address} label="Copy address" />
                <a
                  className="icon-btn"
                  href={vaultExplorerAddressUrl(chain, address)}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="Open address in block explorer"
                  title="Open in block explorer"
                >
                  <IconArrowUpRight size={15} />
                </a>
              </span>
            ) : null}
          </div>
          <p className="v-small v-muted">
            {asset.kind === 'native'
              ? `Only send ${asset.symbol} on ${chain.name} to this address.`
              : `This is your ${chain.name} account. ${asset.symbol} transfers use the same address as the network’s native asset.`}
          </p>
          <Link to={receivePath(asset.id)} className="v-card-link">
            Show QR code <IconChevronRight size={15} />
          </Link>
        </section>

        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>Recent activity</h2>
              <p>Signed and broadcast from this wallet</p>
            </div>
            <Link to="/app/activity" className="v-text-button">All activity</Link>
          </header>
          {assetActivity.length === 0 ? (
            <div className="v-empty v-empty--compact">
              <p>No sends recorded for {asset.symbol} yet.</p>
            </div>
          ) : (
            <ul className="v-activity-list">
              {assetActivity.map((entry) => (
                <li key={entry.id}>
                  <span className={`v-activity-dot is-${entry.status}`} />
                  <span className="v-activity-list__main">
                    <strong>
                      Sent {formatTokenAmount(BigInt(entry.amount), asset.decimals, 6)}{' '}
                      {asset.symbol}
                    </strong>
                    <small>{formatDateTime(entry.createdAt)}</small>
                  </span>
                  <a
                    className="v-activity-list__link"
                    href={vaultExplorerTxUrl(chain, entry.txid)}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {shortenHash(entry.txid)} <IconExternal size={13} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="v-card">
          <header className="v-card__header">
            <div>
              <h2>About {asset.symbol}</h2>
              <p>Registry details for this build</p>
            </div>
          </header>
          <ul className="v-fact-list">
            <li><span>Network</span><strong>{chain.name}</strong></li>
            <li><span>Asset type</span><strong>{asset.kind === 'native' ? 'Native coin' : asset.kind.toUpperCase()}</strong></li>
            <li><span>Decimals</span><strong>{asset.decimals}</strong></li>
            <li><span>Price feed</span><strong>CoinGecko · {asset.coingeckoId}</strong></li>
            {asset.contract ? (
              <li className="v-fact-list__contract">
                <span>Contract</span>
                <strong className="mono">{shortenHash(asset.contract, 8)}</strong>
                <CopyButton value={asset.contract} label="Copy contract address" />
              </li>
            ) : null}
          </ul>
          <div className="v-callout v-callout--compact">
            <IconAlert size={15} />
            <span>
              Always confirm the network and contract before sending. Sending a token on the
              wrong chain can permanently lose it.
            </span>
          </div>
        </section>
      </div>
    </div>
  )
}
