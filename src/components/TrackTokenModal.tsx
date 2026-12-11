import { useEffect, useState, type FormEvent } from 'react'
import type { EvmChainConfig } from '../lib/chains'
import { formatTokenAmount } from '../lib/format'
import { readErc20Metadata, type Erc20Metadata } from '../lib/tokens'
import { useAppData } from '../state/AppDataContext'
import { useToast } from '../state/ToastContext'
import { IconPlus } from './Icons'
import { Modal } from './Modal'
import { Spinner } from './Spinner'

interface TrackTokenModalProps {
  open: boolean
  onClose: () => void
  chain: EvmChainConfig
}

export function TrackTokenModal({ open, onClose, chain }: TrackTokenModalProps) {
  const { addToken } = useAppData()
  const { push } = useToast()
  const [address, setAddress] = useState('')
  const [metadata, setMetadata] = useState<Erc20Metadata | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setAddress('')
    setMetadata(null)
    setLoading(false)
    setError(null)
  }, [open, chain.key])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setMetadata(null)
    setLoading(true)
    try {
      const result = await readErc20Metadata(chain, address)
      setMetadata(result)
      const added = addToken(chain.key, result)
      if (!added.ok) {
        setError(added.error ?? 'Could not track that token.')
        return
      }
      push(`Now tracking ${result.symbol} on ${chain.shortName}`, 'success')
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read that token contract.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Track an ERC-20 token on ${chain.shortName}`}
      description="ChainDesk reads the name, symbol and decimals directly from the contract. Tracking is read-only and stays in your browser."
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="track-token-form" className="btn btn--primary" disabled={loading}>
            {loading ? <Spinner label="Reading token" /> : <IconPlus size={17} />}
            {loading ? 'Reading contract…' : 'Track token'}
          </button>
        </>
      }
    >
      <form id="track-token-form" className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field__label">Token contract address</span>
          <input
            className="input mono"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value)
              setError(null)
            }}
            placeholder="0x0000000000000000000000000000000000000000"
            autoComplete="off"
            spellCheck={false}
            required
          />
          <span className="field__hint">
            On {chain.name}. Use the contract address, not a ticker or pool address.
          </span>
        </label>

        {metadata ? (
          <div className="token-preview">
            <strong>
              {metadata.symbol} <span className="muted">{metadata.name}</span>
            </strong>
            <span className="muted">
              {metadata.decimals} decimals · example: {formatTokenAmount(10n ** BigInt(metadata.decimals), metadata.decimals, 4)}
            </span>
          </div>
        ) : null}

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
