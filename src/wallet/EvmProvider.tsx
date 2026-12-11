import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { fallback, http, type Chain as ViemChain } from 'viem'
import { createConfig, WagmiProvider } from 'wagmi'
import { injected } from 'wagmi/connectors'
import { EVM_CHAINS } from '../lib/chains'

// createConfig requires a non-empty tuple. The registry is a compile-time
// constant with six entries, so destructuring the first chain is safe.
const [firstEvmChain, ...remainingEvmChains] = EVM_CHAINS
const chains: readonly [ViemChain, ...ViemChain[]] = [
  firstEvmChain.viemChain,
  ...remainingEvmChains.map((chain) => chain.viemChain),
]

const transports = Object.fromEntries(
  EVM_CHAINS.map((chain) => [
    chain.id,
    fallback(
      chain.rpcUrls.map((url) =>
        http(url, {
          timeout: 15_000,
        }),
      ),
    ),
  ]),
)

export const wagmiConfig = createConfig({
  chains,
  connectors: [injected({ shimDisconnect: true })],
  transports,
})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
})

export function EvmProvider({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  )
}
