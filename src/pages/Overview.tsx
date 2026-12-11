import { useWallet } from '@solana/wallet-adapter-react'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useAccount } from 'wagmi'
import { PageHeader } from '../components/AppLayout'
import { AddWatchModal } from '../components/AddWatchModal'
import { EvmAddressCard, SolanaAddressCard } from '../components/AddressCards'
import { NetworkBadge } from '../components/Badges'
import { TrackTokenModal } from '../components/TrackTokenModal'
import {
  IconEye,
  IconGlobe,
  IconPlus,
  IconRefresh,
  IconSpark,
  IconTrash,
  IconWallet,
} from '../components/Icons'
import { isEvmChain } from '../lib/chains'
import { addressesEqual } from '../lib/validation'
import { useAppData } from '../state/AppDataContext'
import { usePreferences } from '../state/PreferencesContext'
import { useRefresh } from '../state/RefreshContext'
import { useToast } from '../state/ToastContext'
import { useWalletUi } from '../wallet/WalletUiContext'

export function OverviewPage() {
  const { chain } = usePreferences()
  const { address, isConnected } = useAccount()
  const { publicKey, connected: solanaConnected } = useWallet()
  const { watched, tokens, removeToken } = useAppData()
  const { refresh } = useRefresh()
  const { push } = useToast()
  const { openConnect } = useWalletUi()
  const queryClient = useQueryClient()
  const [watchOpen, setWatchOpen] = useState(false)
  const [tokenOpen, setTokenOpen] = useState(false)

  const connectedAddress = isEvmChain(chain)
    ? isConnected && address
      ? address
      : undefined
    : solanaConnected && publicKey
      ? publicKey.toBase58()
      : undefined

  const watchedForChain = useMemo(
    () =>
      watched.filter(
        (entry) =>
          entry.kind === chain.kind &&
          (!connectedAddress || !addressesEqual(chain.kind, entry.address, connectedAddress)),
      ),
    [watched, chain.kind, connectedAddress],
  )

  const tokensForChain = isEvmChain(chain)
    ? tokens.filter((token) => token.chainKey === chain.key)
    : []

  const addressCount = (connectedAddress ? 1 : 0) + watchedForChain.length

  const handleRefresh = () => {
    void queryClient.invalidateQueries()
    refresh()
    push('Balances refreshed', 'info')
  }

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Your desk"
        description={`Balances and watch-only addresses on ${chain.name}.`}
        actions={
          <>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleRefresh}>
              <IconRefresh size={16} /> Refresh
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setWatchOpen(true)}>
              <IconEye size={16} /> Watch address
            </button>
            {isEvmChain(chain) ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setTokenOpen(true)}>
                <IconPlus size={16} /> Track token
              </button>
            ) : null}
          </>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-card__icon">
            <IconGlobe size={18} />
          </span>
          <span className="stat-card__label">Network</span>
          <strong>{chain.shortName}</strong>
          <NetworkBadge chain={chain} />
        </div>
        <div className="stat-card">
          <span className="stat-card__icon">
            <IconWallet size={18} />
          </span>
          <span className="stat-card__label">Addresses tracked</span>
          <strong>{addressCount}</strong>
          <span className="stat-card__hint">{connectedAddress ? 'Wallet connected' : 'Watch-only mode'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__icon">
            <IconSpark size={18} />
          </span>
          <span className="stat-card__label">Native asset</span>
          <strong>
            {chain.nativeSymbol} <small>{chain.testnet ? 'testnet' : 'mainnet'}</small>
          </strong>
          <span className="stat-card__hint">{chain.nativeName}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__icon">
            {isEvmChain(chain) ? <IconPlus size={18} /> : <IconEye size={18} />}
          </span>
          <span className="stat-card__label">Tracked tokens</span>
          <strong>{isEvmChain(chain) ? tokensForChain.length : '—'}</strong>
          <span className="stat-card__hint">
            {isEvmChain(chain) ? 'ERC-20 contracts' : 'Native SOL only'}
          </span>
        </div>
      </div>

      {!connectedAddress ? (
        <div className="inline-callout">
          <IconWallet size={18} />
          <div>
            <strong>Connect a wallet to send and receive</strong>
            <p>Watch-only balances work without one. You can add as many addresses as you like.</p>
          </div>
          <button type="button" className="btn btn--primary btn--sm" onClick={openConnect}>
            Connect wallet
          </button>
        </div>
      ) : null}

      <section className="address-section" aria-labelledby="addresses-heading">
        <div className="section-title-row">
          <h2 id="addresses-heading">Addresses</h2>
          <span className="muted">{addressCount} on {chain.shortName}</span>
        </div>

        <div className="address-grid">
          {connectedAddress && isEvmChain(chain) ? (
            <EvmAddressCard
              chain={chain}
              address={connectedAddress}
              label="Your connected wallet"
              isConnected
              tokens={tokensForChain}
            />
          ) : null}

          {connectedAddress && !isEvmChain(chain) ? (
            <SolanaAddressCard
              chain={chain}
              address={connectedAddress}
              label="Your connected wallet"
              isConnected
            />
          ) : null}

          {isEvmChain(chain)
            ? watchedForChain.map((entry) => (
                <EvmAddressCard
                  key={entry.id}
                  chain={chain}
                  address={entry.address}
                  label={entry.label}
                  isConnected={false}
                  watchedId={entry.id}
                  tokens={tokensForChain}
                />
              ))
            : watchedForChain.map((entry) => (
                <SolanaAddressCard
                  key={entry.id}
                  chain={chain}
                  address={entry.address}
                  label={entry.label}
                  isConnected={false}
                  watchedId={entry.id}
                />
              ))}

          {addressCount === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon">
                <IconEye size={24} />
              </span>
              <h3>No addresses on {chain.shortName} yet</h3>
              <p>
                Connect {isEvmChain(chain) ? 'an EVM wallet' : 'Phantom'} to use balances and
                sends, or paste any address to watch it read-only.
              </p>
              <div className="empty-state__actions">
                <button type="button" className="btn btn--primary btn--sm" onClick={openConnect}>
                  <IconWallet size={16} /> Connect wallet
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setWatchOpen(true)}>
                  <IconEye size={16} /> Watch address
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {isEvmChain(chain) && tokensForChain.length > 0 ? (
        <section className="panel" aria-labelledby="tokens-heading">
          <div className="panel__header">
            <div>
              <h2 id="tokens-heading">Tracked ERC-20 tokens</h2>
              <p>Balances are read directly from each contract on {chain.shortName}.</p>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setTokenOpen(true)}>
              <IconPlus size={16} /> Add token
            </button>
          </div>
          <div className="token-chips">
            {tokensForChain.map((token) => (
              <span className="token-chip" key={token.id}>
                <span>
                  <strong>{token.symbol}</strong>
                  <small className="mono">{token.name}</small>
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger icon-btn--xs"
                  aria-label={`Stop tracking ${token.symbol}`}
                  title={`Stop tracking ${token.symbol}`}
                  onClick={() => {
                    removeToken(token.id)
                    push(`Stopped tracking ${token.symbol}`, 'info')
                  }}
                >
                  <IconTrash size={14} />
                </button>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <AddWatchModal
        open={watchOpen}
        onClose={() => setWatchOpen(false)}
        defaultKind={chain.kind}
      />
      {isEvmChain(chain) ? (
        <TrackTokenModal open={tokenOpen} onClose={() => setTokenOpen(false)} chain={chain} />
      ) : null}
    </>
  )
}
