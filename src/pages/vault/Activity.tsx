import { useState } from 'react'
import { Modal } from '../../components/Modal'
import { IconRefresh, IconTrash } from '../../components/Icons'
import { History } from '../../components/vault/History'
import { activityCsv } from '../../lib/activityCsv'
import { getAsset } from '../../lib/assets'
import { toDecimalString } from '../../lib/format'
import { VAULT_CHAIN_BY_KEY } from '../../lib/vaultChains'
import { useActivity } from '../../state/ActivityContext'

export function ActivityPage() {
  const { entries, refresh, clear, refreshing } = useActivity()
  const [clearOpen, setClearOpen] = useState(false)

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
          <p>Sends and swaps signed from this vault, with live status from public nodes.</p>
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

      <History />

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
