import { useWallet } from '@solana/wallet-adapter-react'
import { useAccount } from 'wagmi'
import { shortenAddress } from '../lib/format'
import { useWalletUi } from '../wallet/WalletUiContext'
import { IconWallet } from './Icons'

export function ConnectButton({ compact = false }: { compact?: boolean }) {
  const { address, isConnected } = useAccount()
  const { publicKey } = useWallet()
  const { openConnect } = useWalletUi()

  const hasEvm = isConnected && Boolean(address)
  const hasSolana = Boolean(publicKey)

  if (!hasEvm && !hasSolana) {
    return (
      <button type="button" className="btn btn--primary btn--sm" onClick={openConnect}>
        <IconWallet size={17} />
        Connect wallet
      </button>
    )
  }

  return (
    <button
      type="button"
      className={`wallet-pill ${compact ? 'wallet-pill--compact' : ''}`.trim()}
      onClick={openConnect}
      title="Manage wallet connections"
    >
      <span className="wallet-pill__dot" aria-hidden="true" />
      {hasEvm && address ? (
        <span className="mono">{shortenAddress(address, 4, 4)}</span>
      ) : null}
      {hasEvm && hasSolana ? <span className="wallet-pill__divider" aria-hidden="true" /> : null}
      {hasSolana && publicKey ? (
        <span className="mono wallet-pill__sol">{shortenAddress(publicKey.toBase58(), 4, 4)}</span>
      ) : null}
    </button>
  )
}
