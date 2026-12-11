import { useWallet } from '@solana/wallet-adapter-react'
import { toDataURL } from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { useAccount } from 'wagmi'
import { PageHeader } from '../components/AppLayout'
import { AddressText } from '../components/AddressText'
import { NetworkBadge } from '../components/Badges'
import { CopyButton } from '../components/CopyButton'
import {
  IconAlert,
  IconExternal,
  IconQr,
  IconWallet,
} from '../components/Icons'
import {
  explorerAddressUrl,
  type AppChain,
} from '../lib/chains'
import { addressesEqual } from '../lib/validation'
import { useAppData } from '../state/AppDataContext'
import { usePreferences } from '../state/PreferencesContext'
import { useWalletUi } from '../wallet/WalletUiContext'
import { Link } from '../router'

interface AddressOption {
  address: string
  label: string
  connected: boolean
}

function useReceiveAddresses(chain: AppChain): AddressOption[] {
  const { address, isConnected } = useAccount()
  const { publicKey, connected: solanaConnected } = useWallet()
  const { watched } = useAppData()

  return useMemo(() => {
    const list: AddressOption[] = []
    if (chain.kind === 'evm' && isConnected && address) {
      list.push({ address, label: 'Connected wallet', connected: true })
    }
    if (chain.kind === 'solana' && solanaConnected && publicKey) {
      list.push({ address: publicKey.toBase58(), label: 'Connected wallet', connected: true })
    }
    for (const entry of watched) {
      if (entry.kind !== chain.kind) continue
      if (list.some((item) => addressesEqual(chain.kind, item.address, entry.address))) continue
      list.push({ address: entry.address, label: entry.label, connected: false })
    }
    return list
  }, [chain.kind, isConnected, address, solanaConnected, publicKey, watched])
}

export function ReceivePage() {
  const { chain } = usePreferences()
  const options = useReceiveAddresses(chain)
  const { openConnect } = useWalletUi()
  const [selected, setSelected] = useState('')
  const [qr, setQr] = useState<string | null>(null)
  const [qrError, setQrError] = useState(false)

  useEffect(() => {
    if (!options.some((option) => option.address === selected)) {
      setSelected(options[0]?.address ?? '')
    }
  }, [options, selected])

  useEffect(() => {
    if (!selected) {
      setQr(null)
      return
    }
    let cancelled = false
    setQrError(false)
    setQr(null)
    toDataURL(selected, {
      width: 360,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1220', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQr(url)
      })
      .catch(() => {
        if (!cancelled) setQrError(true)
      })
    return () => {
      cancelled = true
    }
  }, [selected])

  const current = options.find((option) => option.address === selected)

  return (
    <>
      <PageHeader
        eyebrow="Receive"
        title={`Receive on ${chain.shortName}`}
        description="Share the address or QR code. Only send the matching asset on this exact network."
        actions={<NetworkBadge chain={chain} />}
      />

      {options.length === 0 ? (
        <div className="empty-state empty-state--page">
          <span className="empty-state__icon">
            <IconQr size={26} />
          </span>
          <h2>No address to display yet</h2>
          <p>
            Connect {chain.kind === 'evm' ? 'an EVM wallet' : 'Phantom'} or add a watch address on
            the overview page. ChainDesk can show a QR for either one.
          </p>
          <div className="empty-state__actions">
            <button type="button" className="btn btn--primary" onClick={openConnect}>
              <IconWallet size={17} /> Connect wallet
            </button>
            <Link to="/app" className="btn btn--ghost">
              Go to overview
            </Link>
          </div>
        </div>
      ) : (
        <div className="receive-grid">
          <section className="panel receive-panel">
            <div className="receive-panel__heading">
              <div>
                <span className="eyebrow">Address on {chain.name}</span>
                <h2>{current?.label ?? 'Receive'}</h2>
              </div>
              {current && !current.connected ? <span className="chip chip--muted">Watch only</span> : null}
            </div>

            <div className="qr-frame">
              {qr ? (
                <img src={qr} alt={`QR code for ${selected}`} width={280} height={280} />
              ) : qrError ? (
                <p className="form-error">Could not draw the QR code. Use the copy button instead.</p>
              ) : (
                <span className="spinner" aria-label="Generating QR code" />
              )}
            </div>

            <div className="receive-address">
              <span className="mono">{selected}</span>
              <CopyButton value={selected} label="Copy receive address" />
            </div>

            <div className="receive-actions">
              <a
                className="btn btn--ghost btn--sm"
                href={explorerAddressUrl(chain, selected)}
                target="_blank"
                rel="noreferrer noopener"
              >
                <IconExternal size={15} /> View on explorer
              </a>
              {options.length > 1 ? (
                <label className="field field--inline">
                  <span className="field__label">Address</span>
                  <select
                    className="input input--select"
                    value={selected}
                    onChange={(event) => setSelected(event.target.value)}
                  >
                    {options.map((option) => (
                      <option key={option.address} value={option.address}>
                        {option.label} · {option.address.slice(0, 6)}…{option.address.slice(-4)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          </section>

          <aside className="receive-side">
            <div className="panel panel--warning">
              <span className="panel__icon">
                <IconAlert size={20} />
              </span>
              <h3>Network matters</h3>
              <p>
                Only send <strong>{chain.nativeSymbol}</strong> on <strong>{chain.name}</strong> to this
                address. Sending another asset or using another network can permanently lose funds.
              </p>
              <AddressText address={selected} copyable={false} full />
            </div>

            {chain.testnet && chain.faucetUrl ? (
              <div className="panel">
                <h3>Need test funds?</h3>
                <p>Faucets are free and never require a seed phrase. Paste this address there.</p>
                <a
                  className="btn btn--primary btn--sm"
                  href={chain.faucetUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Open {chain.shortName} faucet <IconExternal size={15} />
                </a>
              </div>
            ) : null}

            <div className="panel">
              <h3>Sharing safely</h3>
              <p>
                A public address is safe to share. A seed phrase or private key is not — ChainDesk
                will never ask for either one.
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
