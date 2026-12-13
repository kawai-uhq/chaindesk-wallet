import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { IconActivity, IconExternal } from '../Icons'
import { AssetIcon } from './AssetIcon'
import { getAsset } from '../../lib/assets'
import { formatDateTime, formatFiatFromBase, formatTokenAmount, shortenHash } from '../../lib/format'
import { EMPTY_FILTER, filterHistory, paginate, type HistoryFilter } from '../../lib/history'
import { VAULT_CHAIN_BY_KEY, vaultExplorerTxUrl } from '../../lib/vaultChains'
import { useActivity } from '../../state/ActivityContext'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'

const PAGE_SIZE = 10
const STATUS_LABEL = { pending: 'Pending', confirmed: 'Confirmed', failed: 'Failed' } as const

export function History() {
  const { entries } = useActivity()
  const { prices } = usePortfolio()
  const { settings } = useVault()
  const hide = settings.hideBalances
  const [filter, setFilter] = useState<HistoryFilter>(EMPTY_FILTER)
  const [page, setPage] = useState(1)

  const assets = useMemo(
    () => [...new Set(entries.map((entry) => entry.assetId))].map(getAsset).filter((asset) => asset !== undefined),
    [entries],
  )
  const view = paginate(filterHistory(entries, filter), page, PAGE_SIZE)

  function update(patch: Partial<HistoryFilter>) {
    setFilter((current) => ({ ...current, ...patch }))
    setPage(1)
  }

  return (
    <section className="v-card l-history">
      <header className="v-card__header">
        <div>
          <h2>History</h2>
          <p>Sends and swaps signed in this browser</p>
        </div>
      </header>

      <div className="l-history__filters">
        <label>
          <span>Period</span>
          <select
            className="input input--select"
            value={String(filter.days)}
            onChange={(event) => update({ days: event.target.value === 'all' ? 'all' : Number(event.target.value) })}
          >
            <option value="all">All time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </label>
        <label>
          <span>Type</span>
          <select
            className="input input--select"
            value={filter.kind}
            onChange={(event) => update({ kind: event.target.value as HistoryFilter['kind'] })}
          >
            <option value="all">All</option>
            <option value="send">Send</option>
            <option value="swap">Swap</option>
          </select>
        </label>
        <label>
          <span>Crypto</span>
          <select
            className="input input--select"
            value={filter.assetId}
            onChange={(event) => update({ assetId: event.target.value })}
          >
            <option value="all">All</option>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.symbol} · {VAULT_CHAIN_BY_KEY[asset.chainKey].shortName}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Status</span>
          <select
            className="input input--select"
            value={filter.status}
            onChange={(event) => update({ status: event.target.value as HistoryFilter['status'] })}
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="failed">Failed</option>
          </select>
        </label>
      </div>

      {view.items.length === 0 ? (
        <div className="v-empty v-empty--compact">
          <span className="v-empty__icon"><IconActivity size={22} /></span>
          <h2>No records</h2>
          <p>{entries.length === 0 ? 'Your sends and swaps will appear here.' : 'Nothing matches these filters.'}</p>
        </div>
      ) : (
        <ul className="v-activity-rows">
          {view.items.map((entry) => {
            const asset = getAsset(entry.assetId)
            const chain = VAULT_CHAIN_BY_KEY[entry.chainKey]
            if (!asset) return null
            const amount = BigInt(entry.amount)
            const received = entry.toAssetId ? getAsset(entry.toAssetId) : undefined
            return (
              <motion.li key={entry.id} className="v-activity-row" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="v-activity-row__icon">
                  <AssetIcon asset={asset} size={38} />
                  <i className={`v-activity-dot is-${entry.status}`} />
                </span>
                <span className="v-activity-row__main">
                  <strong>
                    {entry.kind === 'swap' ? 'Swapped' : 'Sent'}{' '}
                    {hide ? '••••' : formatTokenAmount(amount, asset.decimals, 6)} {asset.symbol}
                    {received ? ` to ${received.symbol}` : ''}
                  </strong>
                  <small>
                    {chain.shortName} · {formatDateTime(entry.createdAt)}
                    {entry.kind === 'swap' ? null : (
                      <>
                        {' '}
                        · to <code className="mono">{shortenHash(entry.counterparty, 4)}</code>
                      </>
                    )}
                  </small>
                </span>
                <span className="v-activity-row__value">
                  <strong>
                    {hide ? '••••' : formatFiatFromBase(amount, asset.decimals, prices[asset.coingeckoId]?.usd)}
                  </strong>
                  <small className={`v-status v-status--${entry.status}`}>{STATUS_LABEL[entry.status]}</small>
                </span>
                <a
                  className="icon-btn"
                  href={vaultExplorerTxUrl(chain, entry.txid)}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="Open transaction in explorer"
                >
                  <IconExternal size={16} />
                </a>
              </motion.li>
            )
          })}
        </ul>
      )}

      {view.pages > 1 ? (
        <nav className="l-pager" aria-label="History pages">
          <button type="button" className="btn btn--ghost btn--sm" disabled={view.page === 1} onClick={() => setPage(view.page - 1)}>
            Previous
          </button>
          <span>
            {view.page} / {view.pages}
          </span>
          <button type="button" className="btn btn--ghost btn--sm" disabled={view.page === view.pages} onClick={() => setPage(view.page + 1)}>
            Next
          </button>
        </nav>
      ) : null}
    </section>
  )
}
