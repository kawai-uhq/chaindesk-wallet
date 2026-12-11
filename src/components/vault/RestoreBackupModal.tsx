import { useRef, useState } from 'react'
import { Modal } from '../Modal'
import { IconDownload, IconUpload } from '../Icons'
import { useToast } from '../../state/ToastContext'
import { useVault } from '../../state/VaultContext'
import { PasswordField } from './PasswordField'

interface RestoreBackupModalProps {
  open: boolean
  onClose: () => void
}

export function RestoreBackupModal({ open, onClose }: RestoreBackupModalProps) {
  const { importBackup } = useVault()
  const { push } = useToast()
  const [raw, setRaw] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [fileName, setFileName] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function close() {
    if (busy) return
    setRaw('')
    setPassword('')
    setError(null)
    setFileName('')
    onClose()
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    try {
      const text = await file.text()
      setRaw(text)
      setFileName(file.name)
      setError(null)
    } catch {
      setError('Could not read that file.')
    }
  }

  async function restore() {
    if (!raw.trim()) {
      setError('Choose your ChainDesk backup file or paste its contents.')
      return
    }
    if (!password) {
      setError('Enter the password you used when you exported the backup.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await importBackup(raw, password)
      push('Encrypted vault restored. Welcome back.', 'success')
      setRaw('')
      setPassword('')
      setFileName('')
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The backup could not be opened with that password.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Restore encrypted backup"
      description="Use the .json file exported from ChainDesk, or paste its contents. Your password decrypts it locally in this browser."
      size="md"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void restore()}
            disabled={busy}
          >
            {busy ? 'Decrypting…' : 'Restore wallet'}
          </button>
        </>
      }
    >
      <div className="v-restore">
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <button
          type="button"
          className="v-file-drop"
          onClick={() => fileRef.current?.click()}
        >
          <span className="v-file-drop__icon">
            {fileName ? <IconDownload size={20} /> : <IconUpload size={20} />}
          </span>
          <span>
            <strong>{fileName || 'Choose backup file'}</strong>
            <small>
              {fileName
                ? 'File loaded. Enter the password below.'
                : 'A ChainDesk encrypted vault (.json)'}
            </small>
          </span>
        </button>

        <label className="field">
          <span className="field__label">Or paste the backup JSON</span>
          <textarea
            className="input v-textarea"
            rows={4}
            value={raw}
            onChange={(event) => {
              setRaw(event.target.value)
              setFileName('')
            }}
            placeholder='{"format":"chaindesk-encrypted-vault", …}'
            spellCheck={false}
          />
        </label>

        <PasswordField
          label="Backup password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          onEnter={() => void restore()}
        />

        <div className="v-callout v-callout--warning">
          Restoring replaces the wallet currently stored in this browser. Make sure you have
          its recovery phrase or an up-to-date backup first.
        </div>

        {error ? <p className="form-error">{error}</p> : null}
      </div>
    </Modal>
  )
}
