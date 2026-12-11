import { useWallet } from '@solana/wallet-adapter-react'
import { useEffect, useState } from 'react'
import { useAccount, useConnect, useConnectors, useDisconnect } from 'wagmi'
import { usePreferences } from '../state/PreferencesContext'
import { useWalletUi } from '../wallet/WalletUiContext'
import { shortenAddress } from '../lib/format'
import { Modal } from './Modal'
import { IconExternal, IconShield, IconWallet } from './Icons'

function humanizeWalletError(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { name?: string; shortMessage?: string; message?: string }
    const text = candidate.shortMessage ?? candidate.message ?? ''
    if (/reject|denied|cancell?ed/i.test(text) || /UserRejected/i.test(candidate.name ?? '')) {
      return 'Request rejected in your wallet.'
    }
    if (text) return text.split('\n')[0]
  }
  return 'Could not connect. Check that your wallet extension is unlocked.'
}

function WalletIcon({ icon, name }: { icon?: string; name: string }) {
  if (icon && icon.startsWith('data:image/')) {
    return <img className="wallet-icon" src={icon} alt="" width={32} height={32} />
  }
  return (
    <span className="wallet-icon wallet-icon--fallback" aria-hidden="true">
      <IconWallet size={18} />
      <span className="sr-only">{name}</span>
    </span>
  )
}

export function ConnectModal() {
  const { isConnectOpen, closeConnect } = useWalletUi()
  const { chain } = usePreferences()
  const connectors = useConnectors()
  const { address, isConnected } = useAccount()
  const { mutateAsync: connectEvm, isPending: connectingEvm } = useConnect()
  const { mutate: disconnectEvm } = useDisconnect()

  const {
    wallets,
    wallet: solanaWallet,
    publicKey,
    connected: solanaConnected,
    connecting: solanaConnecting,
    select,
    connect: connectSolana,
    disconnect: disconnectSolana,
  } = useWallet()

  const [error, setError] = useState<string | null>(null)
  const [pendingSolana, setPendingSolana] = useState(false)

  useEffect(() => {
    if (!isConnectOpen) {
      setError(null)
      setPendingSolana(false)
    }
  }, [isConnectOpen])

  useEffect(() => {
    if (!pendingSolana || !solanaWallet) return
    let cancelled = false
    setPendingSolana(false)
    connectSolana()
      .then(() => {
        if (!cancelled) closeConnect()
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setError(humanizeWalletError(cause))
      })
    return () => {
      cancelled = true
    }
  }, [pendingSolana, solanaWallet, connectSolana, closeConnect])

  const handleEvmConnect = async (connector: (typeof connectors)[number]) => {
    setError(null)
    try {
      await connectEvm({ connector })
      closeConnect()
    } catch (cause) {
      setError(humanizeWalletError(cause))
    }
  }

  const handleSolanaConnect = (adapterName: string, installed: boolean) => {
    if (!installed) {
      window.open('https://phantom.app/', '_blank', 'noopener,noreferrer')
      return
    }
    setError(null)
    select(adapterName as Parameters<typeof select>[0])
    setPendingSolana(true)
  }

  const activeChainName = chain.name

  return (
    <Modal
      open={isConnectOpen}
      onClose={closeConnect}
      title="Connect a wallet"
      description="ChainDesk is non-custodial. Your wallet keeps the keys and signs every transaction — nothing secret is ever entered here."
      footer={
        <>
          <p className="modal__security-note">
            <IconShield size={16} /> ChainDesk never asks for a seed phrase or private key.
          </p>
          <button type="button" className="btn btn--ghost" onClick={closeConnect}>
            Done
          </button>
        </>
      }
    >
      <div className="connect-groups">
        <section className="connect-group" aria-labelledby="connect-evm-heading">
          <div className="connect-group__heading">
            <h3 id="connect-evm-heading">EVM wallets</h3>
            <span className="chip chip--muted">MetaMask &amp; injected</span>
          </div>

          {isConnected && address ? (
            <div className="connected-wallet">
              <div>
                <span className="connected-wallet__label">Connected EVM wallet</span>
                <span className="mono">{shortenAddress(address, 6, 5)}</span>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => disconnectEvm()}
              >
                Disconnect
              </button>
            </div>
          ) : connectors.length === 0 ? (
            <a
              className="wallet-option"
              href="https://metamask.io/download/"
              target="_blank"
              rel="noreferrer noopener"
            >
              <span className="wallet-icon wallet-icon--fallback">
                <IconWallet size={18} />
              </span>
              <span className="wallet-option__text">
                <strong>Install MetaMask</strong>
                <small>No EVM wallet detected in this browser.</small>
              </span>
              <IconExternal size={18} />
            </a>
          ) : (
            <div className="wallet-list">
              {connectors.map((connector) => (
                <button
                  key={connector.uid}
                  type="button"
                  className="wallet-option"
                  onClick={() => void handleEvmConnect(connector)}
                  disabled={connectingEvm}
                >
                  <WalletIcon icon={connector.icon} name={connector.name} />
                  <span className="wallet-option__text">
                    <strong>{connector.name}</strong>
                    <small>Browser wallet · signs on your device</small>
                  </span>
                  {connectingEvm ? <span className="spinner" /> : <span className="wallet-option__cta">Connect</span>}
                </button>
              ))}
            </div>
          )}
          <p className="connect-group__hint">
            On {activeChainName}. Sending is enabled on testnets only.
          </p>
        </section>

        <section className="connect-group" aria-labelledby="connect-solana-heading">
          <div className="connect-group__heading">
            <h3 id="connect-solana-heading">Solana wallets</h3>
            <span className="chip chip--muted">Phantom</span>
          </div>

          {solanaConnected && publicKey ? (
            <div className="connected-wallet">
              <div>
                <span className="connected-wallet__label">Connected Solana wallet</span>
                <span className="mono">{shortenAddress(publicKey.toBase58(), 6, 5)}</span>
              </div>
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
            </div>
          ) : (
            <div className="wallet-list">
              {wallets.map((adapter) => {
                const installed = String(adapter.readyState) === 'Installed'
                return (
                  <button
                    key={adapter.adapter.name}
                    type="button"
                    className="wallet-option"
                    onClick={() => handleSolanaConnect(adapter.adapter.name, installed)}
                    disabled={solanaConnecting}
                  >
                    <WalletIcon icon={adapter.adapter.icon} name={adapter.adapter.name} />
                    <span className="wallet-option__text">
                      <strong>{adapter.adapter.name}</strong>
                      <small>
                        {installed
                          ? 'Solana wallet · signs on your device'
                          : 'Not detected — click to install'}
                      </small>
                    </span>
                    {solanaConnecting ? (
                      <span className="spinner" />
                    ) : (
                      <span className="wallet-option__cta">{installed ? 'Connect' : 'Install'}</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          <p className="connect-group__hint">
            Solana Devnet uses free faucet SOL. Mainnet is watch-only in v1.
          </p>
        </section>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
