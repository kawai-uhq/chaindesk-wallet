import { useWallet } from '@solana/wallet-adapter-react'
import { useState } from 'react'
import { useAccount, useDisconnect } from 'wagmi'
import { Link } from '../router'
import { PageHeader } from '../components/AppLayout'
import { AddWatchModal } from '../components/AddWatchModal'
import { TrackTokenModal } from '../components/TrackTokenModal'
import {
  IconCheck,
  IconDownload,
  IconEye,
  IconPadlock,
  IconPalette,
  IconPlus,
  IconShield,
  IconTrash,
  IconWallet,
} from '../components/Icons'
import { Modal } from '../components/Modal'
import {
  CHAIN_BY_KEY,
  DEFAULT_CHAIN_KEY,
  EVM_CHAINS,
  isEvmChain,
  type EvmChainKey,
  type EvmChainConfig,
} from '../lib/chains'
import { shortenAddress } from '../lib/format'
import { clearAppData as clearStoredData } from '../lib/storage'
import { THEMES, getDefaultTheme } from '../lib/themes'
import { useAppData } from '../state/AppDataContext'
import { usePreferences } from '../state/PreferencesContext'
import { useToast } from '../state/ToastContext'
import { useWalletUi } from '../wallet/WalletUiContext'

export function SettingsPage() {
  const { chain, theme, setTheme, setNetworkKey } = usePreferences()
  const { watched, tokens, history, removeWatched, removeToken, resetAppData } = useAppData()
  const { address, connector, isConnected } = useAccount()
  const { mutate: disconnectEvm } = useDisconnect()
  const {
    publicKey,
    wallet: solanaWallet,
    connected: solanaConnected,
    disconnect: disconnectSolana,
    select,
  } = useWallet()
  const { openConnect } = useWalletUi()
  const { push } = useToast()

  const [watchOpen, setWatchOpen] = useState(false)
  const [tokenOpen, setTokenOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [tokenChainKey, setTokenChainKey] = useState<EvmChainKey>(
    isEvmChain(chain) ? chain.key : 'sepolia',
  )

  const tokenChain = CHAIN_BY_KEY[tokenChainKey]
  const tokenChainConfig = isEvmChain(tokenChain) ? tokenChain : undefined

  const handleExport = () => {
    const payload = {
      app: 'ChainDesk',
      version: '0.1.0',
      exportedAt: new Date().toISOString(),
      note: 'Public transaction history only. Contains no keys or seed phrases.',
      history,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `chaindesk-activity-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    push('Activity exported as JSON', 'success')
  }

  const handleReset = () => {
    clearStoredData()
    resetAppData()
    setTheme(getDefaultTheme())
    setNetworkKey(DEFAULT_CHAIN_KEY)
    setResetOpen(false)
    push('Local ChainDesk data reset', 'success')
  }

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Preferences & privacy"
        description="Everything here lives in this browser. No account, no server, no cloud sync."
      />

      <section className="panel" aria-labelledby="connections-heading">
        <div className="panel__header">
          <div>
            <h2 id="connections-heading">
              <IconWallet size={19} /> Wallet connections
            </h2>
            <p>Disconnecting removes the session; your watchlist is unaffected.</p>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={openConnect}>
            Manage connections
          </button>
        </div>
        <div className="settings-list">
          <div className="settings-row">
            <div>
              <strong>EVM wallet</strong>
              <span className="muted">
                {isConnected && address
                  ? `${connector?.name ?? 'Injected wallet'} · ${shortenAddress(address, 6, 5)}`
                  : 'Not connected'}
              </span>
            </div>
            {isConnected ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => disconnectEvm()}>
                Disconnect
              </button>
            ) : (
              <button type="button" className="btn btn--primary btn--sm" onClick={openConnect}>
                Connect
              </button>
            )}
          </div>
          <div className="settings-row">
            <div>
              <strong>Solana wallet</strong>
              <span className="muted">
                {solanaConnected && publicKey
                  ? `${solanaWallet?.adapter.name ?? 'Phantom'} · ${shortenAddress(publicKey.toBase58(), 6, 5)}`
                  : 'Not connected'}
              </span>
            </div>
            {solanaConnected ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  void disconnectSolana()
                  select(null)
                }}
              >
                Disconnect
              </button>
            ) : (
              <button type="button" className="btn btn--primary btn--sm" onClick={openConnect}>
                Connect
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="theme-heading">
        <div className="panel__header">
          <div>
            <h2 id="theme-heading">
              <IconPalette size={19} /> Theme
            </h2>
            <p>Saved locally and applied to both the landing page and the app.</p>
          </div>
        </div>
        <div className="theme-grid theme-grid--settings">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`theme-card ${theme === item.id ? 'is-active' : ''}`.trim()}
              onClick={() => setTheme(item.id)}
              aria-pressed={theme === item.id}
            >
              <span
                className="theme-card__preview"
                style={{
                  background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})`,
                }}
              >
                <span className="theme-card__preview-bar" />
                <span className="theme-card__preview-bar theme-card__preview-bar--short" />
                <span className="theme-card__preview-dot" />
              </span>
              <span className="theme-card__name">
                {item.name}
                {theme === item.id ? <IconCheck size={15} /> : null}
              </span>
              <small>{item.description}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel" aria-labelledby="watchlist-heading">
        <div className="panel__header">
          <div>
            <h2 id="watchlist-heading">
              <IconEye size={19} /> Watchlist
            </h2>
            <p>Public addresses you can read without connecting a wallet.</p>
          </div>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setWatchOpen(true)}>
            <IconPlus size={16} /> Add address
          </button>
        </div>
        {watched.length === 0 ? (
          <p className="muted settings-empty">No watched addresses yet.</p>
        ) : (
          <ul className="settings-list settings-list--rows">
            {watched.map((entry) => (
              <li className="settings-row" key={entry.id}>
                <div>
                  <strong>{entry.label}</strong>
                  <span className="muted mono">
                    {entry.address} · {entry.kind === 'evm' ? 'EVM' : 'Solana'}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  aria-label={`Remove ${entry.label} from watchlist`}
                  onClick={() => {
                    removeWatched(entry.id)
                    push('Removed from watchlist', 'info')
                  }}
                >
                  <IconTrash size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="tokens-heading">
        <div className="panel__header">
          <div>
            <h2 id="tokens-heading">
              <IconPlus size={19} /> Tracked ERC-20 tokens
            </h2>
            <p>Token contracts are read directly on each EVM network.</p>
          </div>
          <div className="settings-inline-controls">
            <label className="field field--inline">
              <span className="field__label">Network</span>
              <select
                className="input input--select"
                value={tokenChainKey}
                onChange={(event) => setTokenChainKey(event.target.value as EvmChainKey)}
              >
                {EVM_CHAINS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn--primary btn--sm" onClick={() => setTokenOpen(true)}>
              <IconPlus size={16} /> Track token
            </button>
          </div>
        </div>
        {tokens.length === 0 ? (
          <p className="muted settings-empty">No tokens tracked yet.</p>
        ) : (
          <ul className="settings-list settings-list--rows">
            {tokens.map((token) => {
              const tokenChainInfo = CHAIN_BY_KEY[token.chainKey]
              return (
                <li className="settings-row" key={token.id}>
                  <div>
                    <strong>
                      {token.symbol} <span className="muted">{token.name}</span>
                    </strong>
                    <span className="muted mono">
                      {token.address} · {tokenChainInfo.shortName}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    aria-label={`Stop tracking ${token.symbol}`}
                    onClick={() => {
                      removeToken(token.id)
                      push(`Stopped tracking ${token.symbol}`, 'info')
                    }}
                  >
                    <IconTrash size={16} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="data-heading">
        <div className="panel__header">
          <div>
            <h2 id="data-heading">
              <IconShield size={19} /> Data & privacy
            </h2>
            <p>Theme, network, watchlist, tokens and history are stored in localStorage.</p>
          </div>
          <div className="settings-inline-controls">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleExport}
              disabled={history.length === 0}
            >
              <IconDownload size={16} /> Export activity
            </button>
            <button type="button" className="btn btn--danger btn--sm" onClick={() => setResetOpen(true)}>
              <IconTrash size={16} /> Reset local data
            </button>
          </div>
        </div>
        <div className="privacy-grid">
          <div>
            <strong>{watched.length}</strong>
            <span>watched addresses</span>
          </div>
          <div>
            <strong>{tokens.length}</strong>
            <span>tracked tokens</span>
          </div>
          <div>
            <strong>{history.length}</strong>
            <span>saved sends</span>
          </div>
          <div>
            <strong>0</strong>
            <span>keys stored</span>
          </div>
        </div>
      </section>

      <section className="panel panel--muted" aria-labelledby="security-heading">
        <div className="panel__header">
          <div>
            <h2 id="security-heading">
              <IconPadlock size={19} /> Security notes
            </h2>
            <p>ChainDesk is an educational build. Read this before trusting it with anything.</p>
          </div>
          <Link to="/" className="btn btn--ghost btn--sm">
            <IconShield size={15} /> Security overview
          </Link>
        </div>
        <ul className="check-list">
          <li>There is no seed-phrase or private-key input anywhere in ChainDesk. Never add one.</li>
          <li>Browser wallets are exposed to XSS; keep extensions updated and avoid unknown sites.</li>
          <li>Public RPC endpoints can see your IP and queried addresses. Use your own RPC if needed.</li>
          <li>Mainnet is read-only in v1. Do not modify the send guard for real funds without an audit.</li>
          <li>This is not financial advice and the code comes with no warranty.</li>
        </ul>
        <p className="settings-version">ChainDesk v0.1.0 · React 19 · viem · wagmi · Solana web3.js</p>
      </section>

      <AddWatchModal
        open={watchOpen}
        onClose={() => setWatchOpen(false)}
        defaultKind={chain.kind}
      />
      {tokenChainConfig ? (
        <TrackTokenModal
          open={tokenOpen}
          onClose={() => setTokenOpen(false)}
          chain={tokenChainConfig as EvmChainConfig}
        />
      ) : null}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset local data?"
        description="This clears the watchlist, tracked tokens, activity history, theme and selected network from this browser. On-chain balances and transactions are untouched."
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--danger" onClick={handleReset}>
              <IconTrash size={16} /> Reset everything
            </button>
          </>
        }
      >
        <p className="muted">
          There is no undo. If you want a copy of your activity first, use “Export activity” above.
        </p>
      </Modal>
    </>
  )
}
