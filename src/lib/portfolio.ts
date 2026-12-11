import { Connection, PublicKey } from '@solana/web3.js'
import {
  createPublicClient,
  erc20Abi,
  fallback,
  http,
  type Address,
  type PublicClient,
} from 'viem'
import { ASSETS, type AssetDefinition } from './assets'
import { SOLANA_TOKEN_PROGRAM_ID } from './solanaToken'
import type { VaultAccountAddresses } from './vaultAccountTypes'
import {
  VAULT_CHAIN_BY_KEY,
  type VaultEvmChain,
  type VaultUtxoChain,
} from './vaultChains'

export interface PortfolioLoadResult {
  balances: Record<string, bigint>
  errors: Record<string, string>
  fetchedAt: number
}

const clientCache = new Map<string, PublicClient>()

function evmClient(chain: VaultEvmChain): PublicClient {
  const cached = clientCache.get(chain.key)
  if (cached) return cached
  const client = createPublicClient({
    chain: chain.viemChain,
    transport: fallback(
      chain.rpcUrls.map((url) => http(url, { timeout: 15_000 })),
      { rank: false },
    ),
  }) as PublicClient
  clientCache.set(chain.key, client)
  return client
}

function friendlyError(cause: unknown): string {
  if (cause instanceof Error) {
    const text = cause.message.split('\n')[0]
    if (/fetch|network|timeout|aborted/i.test(text)) return 'Network request failed.'
    return text.slice(0, 160)
  }
  return 'Balance lookup failed.'
}

function timedSignal(signal?: AbortSignal): AbortSignal | undefined {
  const timeout = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20_000) : undefined
  if (signal && timeout && typeof AbortSignal.any === 'function') {
    return AbortSignal.any([signal, timeout])
  }
  return signal ?? timeout
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal: timedSignal(signal),
    headers: { accept: 'application/json' },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

async function loadUtxoChain(
  chain: VaultUtxoChain,
  address: string,
  balances: Record<string, bigint>,
  errors: Record<string, string>,
  signal?: AbortSignal,
): Promise<void> {
  const asset = ASSETS.find((item) => item.chainKey === chain.key && item.kind === 'native')
  if (!asset) return
  try {
    const data = await fetchJson(
      `${chain.esploraUrl}/address/${encodeURIComponent(address)}`,
      signal,
    )
    if (typeof data !== 'object' || data === null) throw new Error('Unexpected response.')
    const candidate = data as {
      chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number }
      mempool_stats?: { funded_txo_sum?: number; spent_txo_sum?: number }
    }
    const confirmed =
      (candidate.chain_stats?.funded_txo_sum ?? 0) - (candidate.chain_stats?.spent_txo_sum ?? 0)
    const pending =
      (candidate.mempool_stats?.funded_txo_sum ?? 0) -
      (candidate.mempool_stats?.spent_txo_sum ?? 0)
    balances[asset.id] = BigInt(Math.max(0, confirmed + pending))
  } catch (cause) {
    errors[asset.id] = friendlyError(cause)
  }
}

async function loadEvmChain(
  chain: VaultEvmChain,
  address: string,
  assets: AssetDefinition[],
  balances: Record<string, bigint>,
  errors: Record<string, string>,
): Promise<void> {
  const client = evmClient(chain)
  const owner = address as Address
  const native = assets.find((asset) => asset.kind === 'native')
  const tokens = assets.filter((asset) => asset.kind === 'erc20' && asset.contract)

  const nativePromise = native
    ? client.getBalance({ address: owner }).then((value) => {
        balances[native.id] = value
      }).catch((cause: unknown) => {
        errors[native.id] = friendlyError(cause)
      })
    : Promise.resolve()

  const tokensPromise =
    tokens.length === 0
      ? Promise.resolve()
      : client
          .multicall({
            contracts: tokens.map((token) => ({
              address: token.contract as Address,
              abi: erc20Abi,
              functionName: 'balanceOf' as const,
              args: [owner] as const,
            })),
            allowFailure: true,
          })
          .then((results) => {
            results.forEach((result, index) => {
              const asset = tokens[index]
              if (!asset) return
              if (result.status === 'success') {
                balances[asset.id] = result.result
              } else {
                errors[asset.id] = 'Token contract did not respond.'
              }
            })
          })
          .catch((cause: unknown) => {
            const message = friendlyError(cause)
            for (const token of tokens) errors[token.id] = message
          })

  await Promise.all([nativePromise, tokensPromise])
}

async function loadSolana(
  address: string,
  assets: AssetDefinition[],
  balances: Record<string, bigint>,
  errors: Record<string, string>,
): Promise<void> {
  const chain = VAULT_CHAIN_BY_KEY.solana
  if (chain.family !== 'solana') return
  const connection = new Connection(chain.rpcUrl, 'confirmed')
  let owner: PublicKey
  try {
    owner = new PublicKey(address)
  } catch {
    errors.sol = 'The derived Solana address is invalid.'
    return
  }

  const native = assets.find((asset) => asset.kind === 'native')
  const tokens = assets.filter((asset) => asset.kind === 'spl' && asset.contract)

  const [nativeResult, tokenResult] = await Promise.allSettled([
    connection.getBalance(owner),
    tokens.length > 0
      ? connection.getParsedTokenAccountsByOwner(owner, {
          programId: SOLANA_TOKEN_PROGRAM_ID,
        })
      : Promise.resolve(null),
  ])

  if (nativeResult.status === 'fulfilled' && native) {
    balances[native.id] = BigInt(nativeResult.value)
  } else if (native && nativeResult.status === 'rejected') {
    errors[native.id] = friendlyError(nativeResult.reason)
  }

  if (tokens.length === 0) return
  if (tokenResult.status !== 'fulfilled' || tokenResult.value === null) {
    const message =
      tokenResult.status === 'rejected' ? friendlyError(tokenResult.reason) : 'No token data.'
    for (const token of tokens) errors[token.id] = message
    return
  }

  const byMint = new Map<string, bigint>()
  for (const entry of tokenResult.value.value) {
    const parsed = entry.account.data
    if (!('parsed' in parsed)) continue
    const info = parsed.parsed?.info as
      | { mint?: unknown; tokenAmount?: { amount?: unknown } }
      | undefined
    if (typeof info?.mint !== 'string') continue
    const amountText = info.tokenAmount?.amount
    if (typeof amountText !== 'string' || !/^\d+$/.test(amountText)) continue
    byMint.set(info.mint, (byMint.get(info.mint) ?? 0n) + BigInt(amountText))
  }

  for (const token of tokens) {
    if (!token.contract) continue
    balances[token.id] = byMint.get(token.contract) ?? 0n
  }
}

async function loadTron(
  address: string,
  assets: AssetDefinition[],
  balances: Record<string, bigint>,
  errors: Record<string, string>,
  signal?: AbortSignal,
): Promise<void> {
  const chain = VAULT_CHAIN_BY_KEY.tron
  if (chain.family !== 'tron') return
  try {
    const data = await fetchJson(
      `${chain.apiUrl}/v1/accounts/${encodeURIComponent(address)}`,
      signal,
    )
    const candidate = data as {
      data?: Array<{ balance?: number; trc20?: Array<Record<string, string>> }>
    }
    const account = candidate.data?.[0]
    const native = assets.find((asset) => asset.kind === 'native')
    if (native) balances[native.id] = BigInt(Math.max(0, Math.floor(account?.balance ?? 0)))

    const token = assets.find((asset) => asset.kind === 'trc20' && asset.contract)
    if (token?.contract) {
      let amount = '0'
      for (const row of account?.trc20 ?? []) {
        const value = row[token.contract]
        if (typeof value === 'string' && /^\d+$/.test(value)) {
          amount = value
          break
        }
      }
      balances[token.id] = BigInt(amount)
    }
  } catch (cause) {
    for (const asset of assets) errors[asset.id] = friendlyError(cause)
  }
}

export async function loadPortfolio(
  addresses: VaultAccountAddresses,
  signal?: AbortSignal,
  assets: AssetDefinition[] = ASSETS,
): Promise<PortfolioLoadResult> {
  const balances: Record<string, bigint> = {}
  const errors: Record<string, string> = {}
  const jobs: Promise<void>[] = []
  const seen = new Set<string>()

  for (const asset of assets) {
    const chain = VAULT_CHAIN_BY_KEY[asset.chainKey]
    if (seen.has(chain.key)) continue
    seen.add(chain.key)
    const chainAssets = assets.filter((item) => item.chainKey === chain.key)

    if (chain.family === 'bitcoin' || chain.family === 'litecoin') {
      const address = chain.family === 'bitcoin' ? addresses.bitcoin : addresses.litecoin
      jobs.push(loadUtxoChain(chain, address, balances, errors, signal))
    } else if (chain.family === 'evm') {
      jobs.push(loadEvmChain(chain, addresses.evm, chainAssets, balances, errors))
    } else if (chain.family === 'solana') {
      jobs.push(loadSolana(addresses.solana, chainAssets, balances, errors))
    } else {
      jobs.push(loadTron(addresses.tron, chainAssets, balances, errors, signal))
    }
  }

  await Promise.all(jobs)
  return { balances, errors, fetchedAt: Date.now() }
}
