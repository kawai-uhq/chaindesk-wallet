import { useEffect, useRef, useState } from 'react'
import { useToast } from '../state/ToastContext'
import { IconCheck, IconCopy } from './Icons'

interface CopyButtonProps {
  value: string
  label?: string
  className?: string
}

async function copyText(value: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      // Fall through to the legacy path.
    }
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(textarea)
    return copied
  } catch {
    return false
  }
}

export function CopyButton({ value, label = 'Copy address', className = '' }: CopyButtonProps) {
  const { push } = useToast()
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  return (
    <button
      type="button"
      className={`icon-btn ${className}`.trim()}
      aria-label={copied ? 'Copied' : label}
      title={copied ? 'Copied' : label}
      onClick={async () => {
        const success = await copyText(value)
        if (success) {
          setCopied(true)
          push('Copied to clipboard', 'success')
          if (timer.current !== null) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setCopied(false), 1800)
        } else {
          push('Could not copy automatically — select the address and copy it manually.', 'error')
        }
      }}
    >
      {copied ? <IconCheck size={17} /> : <IconCopy size={17} />}
    </button>
  )
}
