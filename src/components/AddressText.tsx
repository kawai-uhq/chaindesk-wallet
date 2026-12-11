import { shortenAddress } from '../lib/format'
import { CopyButton } from './CopyButton'
import { IconExternal } from './Icons'

interface AddressTextProps {
  address: string
  href?: string
  copyable?: boolean
  full?: boolean
  label?: string
}

export function AddressText({ address, href, copyable = true, full = false, label }: AddressTextProps) {
  if (!address) return <span className="muted">—</span>
  return (
    <span className="address-text">
      <span className="mono" title={address}>
        {full ? address : shortenAddress(address, 6, 5)}
      </span>
      {copyable ? <CopyButton value={address} label={label ?? 'Copy address'} /> : null}
      {href ? (
        <a
          className="icon-btn"
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          aria-label="Open in block explorer"
          title="Open in block explorer"
        >
          <IconExternal size={16} />
        </a>
      ) : null}
    </span>
  )
}
