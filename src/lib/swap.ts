import { bytesToHex } from '@noble/hashes/utils.js'
import {
  createPublicClient,
  createWalletClient,
  erc20Abi,
  fallback,
  http,
  type Address,
  type Hash,
  type Hex,
  type PublicClient,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { ASSETS, type AssetDefinition } from './assets'
import { assertSafeSwap, LIFI_DIAMOND, NATIVE_TOKEN } from './swapGuard'
import type { VaultEvmChain } from './vaultChains'

/** Networks where the LI.FI contract address was confirmed from its deployment files. */
export const SWAP_CHAIN_KEYS = ['ethereum', 'arbitrum', 'optimism', 'base', 'polygon', 'bsc', 'avalanche']

export function swapAssets(chainKey: string): AssetDefinition[] {
  return ASSETS.filter((asset) => asset.chainKey === chainKey && (asset.kind === 'native' || asset.kind === 'erc20'))
}

export interface SwapQuote {
  from: AssetDefinition
  to: AssetDefinition
  amount: bigint
  expected: bigint
  minimum: bigint
  gas: bigint
  maxFeePerGas: bigint
  maxPriorityFeePerGas?: bigint
  /** Worst-case network fee in the chain's coin. */
  networkFee: bigint
  serviceFeeUsd: number
  route: string
  data: Hex
  value: bigint
  fetchedAt: number
}

const tokenAddress = (asset: AssetDefinition) => (asset.kind === 'native' ? NATIVE_TOKEN : (asset.contract as string))

function transportFor(chain: VaultEvmChain) {
  return fallback(chain.rpcUrls.map((url) => http(url, { timeout: 20_000 })), { rank: false })
}

function clientFor(chain: VaultEvmChain): PublicClient {
  return createPublicClient({ chain: chain.viemChain, transport: transportFor(chain) }) as PublicClient
}

function walletFor(chain: VaultEvmChain, privateKey: Uint8Array) {
  if (privateKey.length !== 32) throw new Error('Invalid signing key.')
  const account = privateKeyToAccount(`0x${bytesToHex(privateKey)}` as Hex)
  return { account, wallet: createWalletClient({ account, chain: chain.viemChain, transport: transportFor(chain) }) }
}

interface LifiResponse {
  message?: string
  toolDetails?: { name?: string }
  estimate?: {
    toAmount?: string
    toAmountMin?: string
    approvalAddress?: string
    feeCosts?: { amountUSD?: string }[]
  }
  transactionRequest?: { to?: string; data?: string; value?: string; chainId?: number; gasLimit?: string }
}

export async function fetchSwapQuote(input: {
  chain: VaultEvmChain
  from: AssetDefinition
  to: AssetDefinition
  amount: bigint
  account: string
  slippageBps: number
  signal?: AbortSignal
}): Promise<SwapQuote> {
  const { chain, from, to, amount, account, slippageBps } = input
  if (!SWAP_CHAIN_KEYS.includes(chain.key)) throw new Error('Swaps are not available on this network.')
  if (from.chainKey !== chain.key || to.chainKey !== chain.key || from.id === to.id) {
    throw new Error('Choose two different assets on the same network.')
  }
  if (amount <= 0n) throw new Error('Enter an amount greater than zero.')

  const url = new URL('https://li.quest/v1/quote')
  const chainId = String(chain.viemChain.id)
  url.search = new URLSearchParams({
    fromChain: chainId,
    toChain: chainId,
    fromToken: tokenAddress(from),
    toToken: tokenAddress(to),
    fromAmount: amount.toString(),
    fromAddress: account,
    toAddress: account,
    slippage: String(slippageBps / 10_000),
  }).toString()
  const response = await fetch(url, { signal: input.signal, headers: { accept: 'application/json' }, cache: 'no-store' })
  const body = (await response.json().catch(() => ({}))) as LifiResponse
  if (!response.ok) throw new Error(body.message?.slice(0, 160) ?? `No quote available (${response.status}).`)

  const estimate = body.estimate
  const request = body.transactionRequest
  if (!estimate?.toAmount || !estimate.toAmountMin || !request?.to || !request.data || !request.gasLimit) {
    throw new Error('The swap service returned an incomplete quote.')
  }
  const expected = BigInt(estimate.toAmount)
  const minimum = BigInt(estimate.toAmountMin)
  // The minimum must respect the chosen slippage, with one unit of rounding.
  if (minimum + 1n < (expected * BigInt(10_000 - slippageBps)) / 10_000n) {
    throw new Error('The quote allows more price movement than you chose.')
  }
  if (from.kind === 'erc20' && estimate.approvalAddress?.toLowerCase() !== LIFI_DIAMOND.toLowerCase()) {
    throw new Error('Swap refused for your safety: it asks to approve an unknown contract.')
  }
  const value = BigInt(request.value ?? '0')
  assertSafeSwap(
    { to: request.to, data: request.data, value, chainId: request.chainId ?? 0 },
    { chainId: chain.viemChain.id, account, fromToken: tokenAddress(from), toToken: tokenAddress(to), amount, minOut: minimum },
  )

  const client = clientFor(chain)
  const fees = await client.estimateFeesPerGas().catch(() => null)
  const maxFeePerGas = fees?.maxFeePerGas ?? fees?.gasPrice ?? (await client.getGasPrice())
  const gas = (BigInt(request.gasLimit) * 125n) / 100n
  return {
    from,
    to,
    amount,
    expected,
    minimum,
    gas,
    maxFeePerGas,
    maxPriorityFeePerGas: fees?.maxPriorityFeePerGas,
    networkFee: gas * maxFeePerGas,
    serviceFeeUsd: (estimate.feeCosts ?? []).reduce((sum, fee) => sum + (Number(fee.amountUSD) || 0), 0),
    route: body.toolDetails?.name?.slice(0, 40) ?? 'LI.FI',
    data: request.data as Hex,
    value,
    fetchedAt: Date.now(),
  }
}

export async function needsApproval(chain: VaultEvmChain, quote: SwapQuote, owner: string): Promise<boolean> {
  if (quote.from.kind !== 'erc20') return false
  const allowance = await clientFor(chain).readContract({
    address: quote.from.contract as Address,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [owner as Address, LIFI_DIAMOND as Address],
  })
  return allowance < quote.amount
}

/** Approves exactly the amount being swapped, never an unlimited allowance. */
export async function approveSwap(chain: VaultEvmChain, quote: SwapQuote, privateKey: Uint8Array): Promise<void> {
  const { account, wallet } = walletFor(chain, privateKey)
  const client = clientFor(chain)
  const token = quote.from.contract as Address
  const spender = LIFI_DIAMOND as Address
  const approve = async (value: bigint) => {
    const hash = await wallet.writeContract({
      account,
      chain: chain.viemChain,
      address: token,
      abi: erc20Abi,
      functionName: 'approve',
      args: [spender, value],
    })
    const receipt = await client.waitForTransactionReceipt({ hash, timeout: 180_000 })
    if (receipt.status !== 'success') throw new Error('The approval failed on-chain.')
  }
  const current = await client.readContract({
    address: token,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [account.address, spender],
  })
  // Some tokens, USDT among them, require clearing an old allowance first.
  if (current > 0n) await approve(0n)
  await approve(quote.amount)
}

export async function sendSwap(chain: VaultEvmChain, quote: SwapQuote, privateKey: Uint8Array): Promise<Hash> {
  const { account, wallet } = walletFor(chain, privateKey)
  const client = clientFor(chain)
  const request = { to: LIFI_DIAMOND as Address, data: quote.data, value: quote.value }
  // Checked again at the moment of signing.
  assertSafeSwap(
    { ...request, chainId: chain.viemChain.id },
    {
      chainId: chain.viemChain.id,
      account: account.address,
      fromToken: tokenAddress(quote.from),
      toToken: tokenAddress(quote.to),
      amount: quote.amount,
      minOut: quote.minimum,
    },
  )
  // Estimating gas simulates the swap, so a failing route stops here.
  const needed = await client.estimateGas({ account: account.address, ...request })
  if (needed > quote.gas) throw new Error('The route now needs more gas than shown. Get a new quote.')
  const balance = await client.getBalance({ address: account.address })
  if (balance < quote.value + quote.networkFee) {
    throw new Error(`Not enough ${chain.nativeSymbol} to cover the amount and network fee.`)
  }
  const fees =
    quote.maxPriorityFeePerGas === undefined
      ? { gasPrice: quote.maxFeePerGas }
      : { maxFeePerGas: quote.maxFeePerGas, maxPriorityFeePerGas: quote.maxPriorityFeePerGas }
  return wallet.sendTransaction({ account, chain: chain.viemChain, gas: quote.gas, ...request, ...fees })
}
