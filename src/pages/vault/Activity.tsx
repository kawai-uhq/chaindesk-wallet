import { useMemo, useState } from 'react'
import { Modal } from '../../components/Modal'
import {
  IconActivity,
  IconExternal,
  IconRefresh,
  IconTrash,
} from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { activityCsv } from '../../lib/activityCsv'
import { getAsset } from '../../lib/assets'
import {
  formatDateTime,
  formatFiatFromBase,
  formatTokenAmount,
  shortenHash,
  toDecimalString,
} from '../../lib/format'
import {
  VAULT_CHAIN_BY_KEY,
  vaultExplorerTxUrl,
} from '../../lib/vaultChains'
import type { VaultActivityEntry } from '../../lib/vaultActivity'
import { useActivity } from '../../state/ActivityContext'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link } from '../../vault/router'

const STATUS_LABEL: Record<VaultActivityEntry['status'], string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  failed: 'Failed',
}

function dayLabel(timestamp: number): string {
  const date = new Date(timestamp)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function ActivityPage() {
  const { entries, refresh, clear, refreshing } = useActivity()
  const { prices } = usePortfolio()
  const { settings } = useVault()
  const [clearOpen, setClearOpen] = useState(false)

  const grouped = useMemo(() => {
    const groups: { label: string; entries: VaultActivityEntry[] }[] = []
    for (const entry of entries) {
      const label = dayLabel(entry.createdAt)
      const last = groups[groups.length - 1]
      if (last && last.label === label) last.entries.push(entry)
      else groups.push({ label, entries: [entry] })
    }
    return groups
  }, [entries])

  const pending = entries.filter((entry) => entry.status === 'pending').length

  function exportCsv() {
    const csv = activityCsv(
      entries.map((entry) => {
        const asset = getAsset(entry.assetId)
        return {
          date: entry.createdAt,
          network: VAULT_CHAIN_BY_KEY[entry.chainKey].name,
          asset: asset?.symbol ?? entry.assetId,
          amount: asset ? toDecimalString(BigInt(entry.amount), asset.decimals) : entry.amount,
          to: entry.counterparty,
          status: entry.status,
          txid: entry.txid,
        }
      }),
    )
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'chaindesk-activity.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  return (
    <div className="v-page">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">History</span>
          <h1>Activity</h1>
          <p>Transfers signed from this vault, with live status from public nodes.</p>
        </div>
        <div className="v-page__actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <IconRefresh size={15} className={refreshing ? 'v-spin' : ''} />
            {pending > 0 ? `Check ${pending} pending` : 'Refresh'}
          </button>
          {entries.length > 0 ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={exportCsv}>
              Export CSV
            </button>
          ) : null}
          {entries.length > 0 ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setClearOpen(true)}
            >
              <IconTrash size={15} /> Clear
            </button>
          ) : null}
        </div>
      </header>

      {entries.length === 0 ? (
        <div className="v-empty v-empty--page">
          <span className="v-empty__icon"><IconActivity size={26} /></span>
          <h2>No activity yet</h2>
          <p>
            When you send crypto from this wallet, the transaction appears here with its
            live confirmation status.
          </p>
          <Link to="/app" className="btn btn--primary">Back to portfolio</Link>
        </div>
      ) : (
        <div className="v-activity-groups">
          {grouped.map((group) => (
            <section className="v-card v-activity-group" key={group.label}>
              <header className="v-activity-group__head">
                <h2>{group.label}</h2>
                <span>{group.entries.length} transaction{group.entries.length === 1 ? '' : 's'}</span>
              </header>
              <ul className="v-activity-rows">
                {group.entries.map((entry) => {
                  const asset = getAsset(entry.assetId)
                  const chain = VAULT_CHAIN_BY_KEY[entry.chainKey]
                  if (!asset) return null
                  const amount = BigInt(entry.amount)
                  const price = prices[asset.coingeckoId]?.usd
                  return (
                    <li key={entry.id} className="v-activity-row">
                      <span className="v-activity-row__icon">
                        <AssetIcon asset={asset} size={40} />
                        <i className={`v-activity-dot is-${entry.status}`} />
                      </span>
                      <span className="v-activity-row__main">
                        <strong>
                          {entry.direction === 'sent' ? 'Sent' : 'Received'}{' '}
                          {settings.hideBalances
                            ? '••••'
                            : formatTokenAmount(amount, asset.decimals, 6)}{' '}
                          {asset.symbol}
                        </strong>
                        <small>
                          {chain.shortName} · {formatDateTime(entry.createdAt)} · to{' '}
                          <code className="mono">{shortenHash(entry.counterparty, 4)}</code>
                        </small>
                      </span>
                      <span className="v-activity-row__value">
                        <strong>
                          {settings.hideBalances
                            ? '••••'
                            : formatFiatFromBase(amount, asset.decimals, price)}
                        </strong>
                        <small className={`v-status v-status--${entry.status}`}>
                          {STATUS_LABEL[entry.status]}
                        </small>
                      </span>
                      <a
                        className="icon-btn"
                        href={vaultExplorerTxUrl(chain, entry.txid)}
                        target="_blank"
                        rel="noreferrer noopener"
                        aria-label="Open transaction in explorer"
                        title="Open in block explorer"
                      >
                        <IconExternal size={16} />
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear local activity?"
        description="This only removes the history list from this browser. On-chain transactions are permanent and stay visible in a block explorer."
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setClearOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                clear()
                setClearOpen(false)
              }}
            >
              Clear activity
            </button>
          </>
        }
      >
        <p className="v-muted">
          {entries.length} record{entries.length === 1 ? '' : 's'} will be removed from this
          device. You can still look them up on each chain’s explorer.
        </p>
      </Modal>
    </div>
  )
}
