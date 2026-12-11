import { Connection, PublicKey } from '@solana/web3.js'
import type { SolanaChainConfig } from './chains'

const connections = new Map<string, Connection>()

export function getSolanaConnection(chain: SolanaChainConfig): Connection {
  const existing = connections.get(chain.key)
  if (existing) return existing
  const connection = new Connection(chain.rpcUrls[0], 'confirmed')
  connections.set(chain.key, connection)
  return connection
}

export async function getSolanaBalance(
  chain: SolanaChainConfig,
  address: string,
): Promise<bigint> {
  const connection = getSolanaConnection(chain)
  const lamports = await connection.getBalance(new PublicKey(address), 'confirmed')
  return BigInt(lamports)
}
