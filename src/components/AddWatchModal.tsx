import { useEffect, useState, type FormEvent } from 'react'
import { useAppData } from '../state/AppDataContext'
import { useToast } from '../state/ToastContext'
import { IconEye } from './Icons'
import { Modal } from './Modal'

interface AddWatchModalProps {
  open: boolean
  onClose: () => void
  defaultKind: 'evm' | 'solana'
}

export function AddWatchModal({ open, onClose, defaultKind }: AddWatchModalProps) {
  const { addWatched } = useAppData()
  const { push } = useToast()
  const [kind, setKind] = useState<'evm' | 'solana'>(defaultKind)
  const [address, setAddress] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setKind(defaultKind)
    setAddress('')
    setLabel('')
    setError(null)
  }, [open, defaultKind])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const result = addWatched(kind, address, label)
    if (!result.ok) {
      setError(result.error ?? 'Could not add that address.')
      return
    }
    push('Address added to your watchlist', 'success')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Watch an address"
      description="Read-only mode: ChainDesk can see balances but can never move funds. No wallet connection is needed."
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="watch-form" className="btn btn--primary">
            <IconEye size={17} />
            Add to watchlist
          </button>
        </>
      }
    >
      <form id="watch-form" className="form" onSubmit={handleSubmit}>
        <div className="segmented" role="group" aria-label="Address type">
          <button
            type="button"
            className={`segmented__item ${kind === 'evm' ? 'is-active' : ''}`.trim()}
            onClick={() => {
              setKind('evm')
              setError(null)
            }}
            aria-pressed={kind === 'evm'}
          >
            EVM
          </button>
          <button
            type="button"
            className={`segmented__item ${kind === 'solana' ? 'is-active' : ''}`.trim()}
            onClick={() => {
              setKind('solana')
              setError(null)
            }}
            aria-pressed={kind === 'solana'}
          >
            Solana
          </button>
        </div>

        <label className="field">
          <span className="field__label">{kind === 'evm' ? 'EVM address' : 'Solana address'}</span>
          <input
            className="input mono"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value)
              setError(null)
            }}
            placeholder={
              kind === 'evm'
                ? '0x0000000000000000000000000000000000000000'
                : 'Base58 Solana address'
            }
            autoComplete="off"
            spellCheck={false}
            required
          />
          <span className="field__hint">
            Same address across all {kind === 'evm' ? 'EVM networks' : 'Solana clusters'}; the
            network selector decides what you see.
          </span>
        </label>

        <label className="field">
          <span className="field__label">Label (optional)</span>
          <input
            className="input"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder={kind === 'evm' ? 'Cold wallet, treasury…' : 'Phantom savings…'}
            maxLength={40}
            autoComplete="off"
          />
        </label>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
