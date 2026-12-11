import { useId, useState } from 'react'
import { IconEye, IconEyeOff } from '../Icons'

interface PasswordFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete?: string
  placeholder?: string
  error?: string | null
  hint?: string
  disabled?: boolean
  autoFocus?: boolean
  onEnter?: () => void
}

export function PasswordField({
  label,
  value,
  onChange,
  autoComplete = 'current-password',
  placeholder,
  error,
  hint,
  disabled = false,
  autoFocus = false,
  onEnter,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`

  return (
    <label className="field v-password-field">
      <span className="field__label">{label}</span>
      <span className={`v-password-input ${error ? 'is-invalid' : ''}`.trim()}>
        <input
          id={id}
          className="input"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && onEnter) {
              event.preventDefault()
              onEnter()
            }
          }}
          autoComplete={autoComplete}
          placeholder={placeholder}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          spellCheck={false}
          autoCapitalize="off"
        />
        <button
          type="button"
          className="v-password-input__toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {visible ? <IconEyeOff size={17} /> : <IconEye size={17} />}
        </button>
      </span>
      {error ? (
        <span className="form-error" id={errorId}>
          {error}
        </span>
      ) : hint ? (
        <span className="field__hint" id={hintId}>
          {hint}
        </span>
      ) : null}
    </label>
  )
}

export function PasswordStrength({
  score,
  label,
}: {
  score: 0 | 1 | 2 | 3 | 4
  label: string
}) {
  return (
    <div className={`v-strength v-strength--${score}`} aria-live="polite">
      <span className="v-strength__bars" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <i key={step} className={step <= score ? 'is-filled' : ''} />
        ))}
      </span>
      <span className="v-strength__label">{label}</span>
    </div>
  )
}
