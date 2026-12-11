import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom'
import { useMemo, type ReactNode } from 'react'
import { DEFAULT_SOLANA_CLUSTER, SOLANA_CHAINS, isSolanaChain } from '../lib/chains'
import { usePreferences } from '../state/PreferencesContext'

/**
 * One Phantom adapter is enough for v0.1 (the injected-only fallback chosen
 * because Reown Cloud was not configured). Reown AppKit can be layered in
 * later without changing the rest of the app.
 */
const wallets = [new PhantomWalletAdapter()]

export function SolanaProvider({ children }: { children: ReactNode }) {
  const { chain } = usePreferences()

  const endpoint = useMemo(() => {
    if (isSolanaChain(chain)) return chain.rpcUrls[0]
    return (
      SOLANA_CHAINS.find((item) => item.cluster === DEFAULT_SOLANA_CLUSTER)?.rpcUrls[0] ??
      SOLANA_CHAINS[0].rpcUrls[0]
    )
  }, [chain])

  return (
    <ConnectionProvider endpoint={endpoint} key={`connection-${endpoint}`}>
      <WalletProvider
        wallets={wallets}
        autoConnect={false}
        key={`wallet-${endpoint}`}
        onError={(error) => {
          // Wallet adapter errors are already surfaced by the connect modal.
          // Keep this quiet to avoid logging wallet details to the console.
          if (import.meta.env.DEV) console.debug('[solana] wallet error', error.name)
        }}
      >
        {children}
      </WalletProvider>
    </ConnectionProvider>
  )
}
