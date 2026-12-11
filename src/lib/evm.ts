import { createPublicClient, fallback, http, type PublicClient } from 'viem'
import type { EvmChainConfig } from './chains'

const clients = new Map<number, PublicClient>()

/**
 * One read-only client per EVM chain, with RPC fallbacks. No private keys are
 * ever attached here: writes go through the user's wallet via wagmi.
 */
export function getEvmPublicClient(chain: EvmChainConfig): PublicClient {
  const existing = clients.get(chain.id)
  if (existing) return existing

  const client = createPublicClient({
    chain: chain.viemChain,
    transport: fallback(
      chain.rpcUrls.map((url) =>
        http(url, {
          timeout: 15_000,
          retryCount: 0,
        }),
      ),
    ),
  })
  clients.set(chain.id, client)
  return client
}

export async function getEvmBlockNumber(chain: EvmChainConfig): Promise<bigint> {
  return getEvmPublicClient(chain).getBlockNumber()
}
