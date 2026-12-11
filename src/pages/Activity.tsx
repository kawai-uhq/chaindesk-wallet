import { useCallback, useEffect, useRef, useState } from 'react'
import type { Hash } from 'viem'
import { PageHeader } from '../components/AppLayout'
import { Link } from '../router'
import { Modal } from '../components/Modal'
import { Spinner } from '../components/Spinner'
import {
  IconActivity,
  IconExternal,
  IconRefresh,
  IconSend,
  IconTrash,
} from '../components/Icons'
import { CHAIN_BY_KEY, explorerTxUrl } from '../lib/chains'
import { getEvmPublicClient } from '../lib/evm'
import { formatDateTime, formatTokenAmount, shortenAddress, shortenHash } from '../lib/format'
import { getSolanaConnection } from '../lib/solana'
import { useAppData } from '../state/AppDataContext'
import { useToast } from '../state/ToastContext'
import { isHttpsUrl } from '../lib/url'

type Filter = 'all' | 'pending' | 'confirmed'

function safeAmount(value: string): bigint {
  try {
    return BigInt(value)
  } catch {
    return 0n
  }
}

export function ActivityPage() {
  const { history, updateHistory, clearHistory } = useAppData()
  const { push } = useToast()
  const [checking, setChecking] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [clearOpen, setClearOpen] = useState(false)
  const didAutoCheck = useRef(false)

  const reconcile = useCallback(async () => {
    const pending = history.filter((record) => record.status === 'pending')
    if (pending.length === 0) {
      push('No pending transactions to check.', 'info')
      return
    }
    setChecking(true)
    let updated = 0

    for (const record of pending) {
      const chain = CHAIN_BY_KEY[record.chainKey]
      try {
        if (chain.kind === 'evm') {
          const receipt = await getEvmPublicClient(chain).getTransactionReceipt({
            hash: record.hash as Hash,
          })
          if (receipt) {
            updateHistory(record.id, {
              status: receipt.status === 'success' ? 'confirmed' : 'failed',
            })
            updated += 1
          }
        } else {
          const connection = getSolanaConnection(chain)
          const statuses = await connection.getSignatureStatuses([record.hash])
          const info = statuses.value[0]
          if (
            info &&
            (info.confirmationStatus === 'confirmed' || info.confirmationStatus === 'finalized')
          ) {
            updateHistory(record.id, { status: info.err ? 'failed' : 'confirmed' })
            updated += 1
          }
        }
      } catch {
        // RPC hiccup: leave the record pending so the user can retry.
      }
    }

    setChecking(false)
    push(
      updated > 0
        ? `Updated ${updated} transaction${updated === 1 ? '' : 's'}.`
        : 'No new confirmations yet. Pending transactions can take a minute.',
      updated > 0 ? 'success' : 'info',
    )
  }, [history, updateHistory, push])

  useEffect(() => {
    if (didAutoCheck.current) return
    if (!history.some((record) => record.status === 'pending')) return
    didAutoCheck.current = true
    void reconcile()
  }, [history, reconcile])

  const visible = history.filter((record) => {
    if (filter === 'all') return true
    return record.status === filter
  })

  const confirmedCount = history.filter((record) => record.status === 'confirmed').length
  const pendingCount = history.filter((record) => record.status === 'pending').length

  return (
    <>
      <PageHeader
        eyebrow="Activity"
        title="Transactions you sent"
        description="A local history of sends made from this browser. Pending rows can be checked against the chain."
        actions={
          <>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void reconcile()}
              disabled={checking || pendingCount === 0}
            >
              {checking ? <Spinner label="Checking transactions" /> : <IconRefresh size={16} />}
              {checking ? 'Checking…' : 'Check pending'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setClearOpen(true)}
              disabled={history.length === 0}
            >
              <IconTrash size={16} /> Clear history
            </button>
          </>
        }
      />

      <div className="stat-grid stat-grid--compact">
        <div className="stat-card">
          <span className="stat-card__label">Total sends</span>
          <strong>{history.length}</strong>
          <span className="stat-card__hint">Stored in this browser</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Confirmed</span>
          <strong>{confirmedCount}</strong>
          <span className="stat-card__hint">Explorer-verifiable</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Pending</span>
          <strong>{pendingCount}</strong>
          <span className="stat-card__hint">Waiting for a receipt</span>
        </div>
      </div>

      <section className="panel" aria-labelledby="activity-heading">
        <div className="panel__header">
          <div>
            <h2 id="activity-heading">Local history</h2>
            <p>Only sends made through ChainDesk appear here. Incoming transfers are not indexed.</p>
          </div>
          <div className="segmented segmented--sm" role="group" aria-label="Filter activity">
            {(['all', 'pending', 'confirmed'] as Filter[]).map((value) => (
              <button
                key={value}
                type="button"
                className={`segmented__item ${filter === value ? 'is-active' : ''}`.trim()}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
              >
                {value === 'all' ? 'All' : value === 'pending' ? 'Pending' : 'Confirmed'}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon">
              <IconActivity size={24} />
            </span>
            <h3>{history.length === 0 ? 'No transactions yet' : 'Nothing in this filter'}</h3>
            <p>
              {history.length === 0
                ? 'Send testnet ETH or SOL from the send page and the receipt will appear here with an explorer link.'
                : 'Try another filter or check pending transactions.'}
            </p>
            {history.length === 0 ? (
              <div className="empty-state__actions">
                <Link to="/app/send" className="btn btn--primary btn--sm">
                  <IconSend size={16} /> Go to send
                </Link>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="activity-list">
            {visible.map((record) => {
              const chain = CHAIN_BY_KEY[record.chainKey]
              return (
                <li key={record.id} className="activity-row">
                  <span className={`activity-dot activity-dot--${record.status}`} aria-hidden="true" />
                  <div className="activity-row__main">
                    <strong>
                      -{formatTokenAmount(safeAmount(record.amount), record.decimals, 6)}{' '}
                      {record.assetSymbol}
                    </strong>
                    <span className="muted">
                      to <span className="mono">{shortenAddress(record.to, 6, 5)}</span> on{' '}
                      {record.networkName}
                    </span>
                  </div>
                  <div className="activity-row__meta">
                    <span className={`chip chip--${record.status}`}>
                      {record.status === 'pending'
                        ? 'Pending'
                        : record.status === 'confirmed'
                          ? 'Confirmed'
                          : 'Failed'}
                    </span>
                    <span className="muted">{formatDateTime(record.timestamp)}</span>
                  </div>
                  <a
                    className="icon-btn"
                    href={
                      isHttpsUrl(record.explorerUrl)
                        ? record.explorerUrl
                        : explorerTxUrl(chain, record.hash)
                    }
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`View ${shortenHash(record.hash)} on explorer`}
                    title="View on explorer"
                  >
                    <IconExternal size={16} />
                  </a>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear local history?"
        description="This removes the send history from this browser only. It does not affect anything on-chain."
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setClearOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                clearHistory()
                setClearOpen(false)
                push('Local transaction history cleared', 'info')
              }}
            >
              <IconTrash size={16} /> Clear history
            </button>
          </>
        }
      >
        <p className="muted">
          Explorer links will stop working from this app once the rows are removed. The
          transactions themselves stay on-chain.
        </p>
      </Modal>
    </>
  )
}
