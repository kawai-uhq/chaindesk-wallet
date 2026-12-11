import { useEffect, useMemo, useState } from 'react'
import { toDataURL } from 'qrcode'
import { CopyButton } from '../../components/CopyButton'
import {
  IconAlert,
  IconChevronDown,
  IconExternal,
  IconQr,
  IconShield,
} from '../../components/Icons'
import { AssetIcon } from '../../components/vault/AssetIcon'
import { ASSETS, getAsset } from '../../lib/assets'
import {
  VAULT_CHAINS,
  VAULT_CHAIN_BY_KEY,
  vaultExplorerAddressUrl,
} from '../../lib/vaultChains'
import { useVault } from '../../state/VaultContext'
import type { VaultRoute } from '../../vault/router'

export function ReceivePage({ route }: { route: VaultRoute }) {
  const { addresses } = useVault()
  const initial = route.query.get('asset')
  const [selectedId, setSelectedId] = useState(
    initial && getAsset(initial) ? initial : 'btc',
  )
  const [qr, setQr] = useState<string | null>(null)
  const [qrError, setQrError] = useState(false)

  useEffect(() => {
    const assetId = route.query.get('asset')
    if (assetId && getAsset(assetId)) setSelectedId(assetId)
  }, [route.query])

  const asset = getAsset(selectedId) ?? ASSETS[0]
  const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
  const address = addresses?.[chain.family] ?? ''

  const grouped = useMemo(
    () =>
      VAULT_CHAINS.map((entry) => ({
        chain: entry,
        assets: ASSETS.filter((item) => item.chainKey === entry.key),
      })).filter((group) => group.assets.length > 0),
    [],
  )

  useEffect(() => {
    if (!address) {
      setQr(null)
      return
    }
    let cancelled = false
    setQrError(false)
    setQr(null)
    toDataURL(address, {
      width: 420,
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
  }, [address])

  async function share() {
    if (!address) return
    if (navigator.share) {
      try {
        await navigator.share({
          title: `My ${asset.symbol} address`,
          text: `${asset.symbol} on ${chain.name}: ${address}`,
        })
        return
      } catch {
        // User cancelled; fall through to clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(address)
    } catch {
      // Copy button remains available.
    }
  }

  return (
    <div className="v-page">
      <header className="v-page__header">
        <div>
          <span className="eyebrow">Receive</span>
          <h1>Your addresses</h1>
          <p>
            Show a QR or copy the exact address. Only send the matching asset on the
            matching network.
          </p>
        </div>
        <span className="v-chip-soft">
          <IconShield size={14} /> Derived on this device
        </span>
      </header>

      <div className="v-receive-grid">
        <section className="v-card v-receive-card">
          <div className="v-receive-card__head">
            <div className="v-asset-header__identity">
              <AssetIcon asset={asset} size={46} />
              <div>
                <h2>{asset.symbol}</h2>
                <span className="v-muted">{chain.name}</span>
              </div>
            </div>
            <label className="v-asset-select">
              <select
                value={asset.id}
                onChange={(event) => setSelectedId(event.target.value)}
                aria-label="Choose asset to receive"
              >
                {grouped.map((group) => (
                  <optgroup key={group.chain.key} label={group.chain.name}>
                    {group.assets.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.symbol} — {group.chain.shortName}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <IconChevronDown size={15} />
            </label>
          </div>

          <div className="v-qr-frame">
            {qr ? (
              <img src={qr} alt={`QR code for your ${asset.symbol} address`} width={320} height={320} />
            ) : qrError ? (
              <span className="v-qr-frame__fallback">
                <IconQr size={30} />
                <small>QR unavailable — use the copy button.</small>
              </span>
            ) : (
              <span className="spinner" aria-label="Generating QR code" />
            )}
          </div>

          <div className="v-receive-address">
            <span className="mono">{address || '—'}</span>
            <CopyButton value={address} label={`Copy ${asset.symbol} address`} />
          </div>

          <div className="v-receive-actions">
            <button type="button" className="btn btn--primary" onClick={() => void share()}>
              Share address
            </button>
            {address ? (
              <a
                className="btn btn--ghost"
                href={vaultExplorerAddressUrl(chain, address)}
                target="_blank"
                rel="noreferrer noopener"
              >
                <IconExternal size={15} /> Explorer
              </a>
            ) : null}
          </div>

          <div className="v-callout v-callout--warning">
            <IconAlert size={17} />
            <span>
              Only send {asset.symbol} on <strong>{chain.name}</strong> to this address.
              {asset.kind !== 'native'
                ? ` This address holds all ${chain.shortName} assets, but the sender must choose the correct network${asset.contract ? ` and token contract` : ''}.`
                : ''}{' '}
              Transfers on other networks can be lost.
            </span>
          </div>

          {asset.contract ? (
            <div className="v-contract-line">
              <span>Token contract</span>
              <code className="mono">{asset.contract}</code>
              <CopyButton value={asset.contract} label="Copy token contract" />
            </div>
          ) : null}
        </section>

        <aside className="v-card v-address-book">
          <header className="v-card__header">
            <div>
              <h2>All your addresses</h2>
              <p>One account per network family</p>
            </div>
          </header>
          <ul className="v-address-list">
            {(
              [
                ['bitcoin', 'Bitcoin', 'BTC'],
                ['litecoin', 'Litecoin', 'LTC'],
                ['evm', 'Ethereum & EVM L2s', 'ETH'],
                ['solana', 'Solana', 'SOL'],
                ['tron', 'Tron', 'TRX'],
              ] as const
            ).map(([key, label, symbol]) => {
              const value = addresses?.[key] ?? ''
              return (
                <li key={key}>
                  <span className="v-address-list__symbol">{symbol}</span>
                  <span className="v-address-list__body">
                    <strong>{label}</strong>
                    <code className="mono">{value}</code>
                  </span>
                  <CopyButton value={value} label={`Copy ${label} address`} />
                </li>
              )
            })}
          </ul>
          <p className="v-small v-muted">
            Ethereum, Base, Arbitrum, Optimism, Polygon, Avalanche and BNB Chain share one
            address. The network is chosen by the sender.
          </p>
        </aside>
      </div>
    </div>
  )
}
