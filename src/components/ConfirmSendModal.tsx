import type { AppChain } from '../lib/chains'
import type { ReactNode } from 'react'
import { NetworkBadge } from './Badges'
import { IconAlert, IconSend } from './Icons'
import { Modal } from './Modal'
import { Spinner } from './Spinner'

interface ConfirmSendModalProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  busy: boolean
  chain: AppChain
  from: string
  to: string
  assetSymbol: string
  amount: string
  fee: string
  error?: string | null
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="confirm-row">
      <span>{label}</span>
      <span className="confirm-row__value">{children}</span>
    </div>
  )
}

export function ConfirmSendModal({
  open,
  onClose,
  onConfirm,
  busy,
  chain,
  from,
  to,
  assetSymbol,
  amount,
  fee,
  error,
}: ConfirmSendModalProps) {
  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title="Confirm transaction"
      description="Check every detail. Your wallet will ask you to approve and sign next."
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Back
          </button>
          <button type="button" className="btn btn--primary" onClick={onConfirm} disabled={busy}>
            {busy ? <Spinner label="Waiting for wallet" /> : <IconSend size={17} />}
            {busy ? 'Waiting for wallet…' : 'Approve in wallet'}
          </button>
        </>
      }
    >
      <div className="confirm-summary">
        <div className="confirm-network">
          <span>
            <strong>{chain.name}</strong>
            <small>Native asset: {chain.nativeSymbol}</small>
          </span>
          <NetworkBadge chain={chain} />
        </div>
        <Row label="From">
          <span className="mono">{from}</span>
        </Row>
        <Row label="To">
          <span className="mono">{to}</span>
        </Row>
        <Row label="Amount">
          <strong>
            {amount} {assetSymbol}
          </strong>
        </Row>
        <Row label="Estimated network fee">
          <span>{fee}</span>
        </Row>
      </div>

      <div className="confirm-warning">
        <IconAlert size={18} />
        <p>
          {chain.testnet
            ? 'This is a testnet transaction using faucet funds. It has no monetary value, but the wallet signature is real — verify the recipient.'
            : 'Mainnet sends are disabled in v1.'}
        </p>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  )
}
