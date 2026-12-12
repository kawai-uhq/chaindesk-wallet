import { bytesToHex } from '@noble/hashes/utils.js'
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  erc20Abi,
  fallback,
  http,
  parseAbi,
  serializeTransaction,
  type Address,
  type Hash,
  type Hex,
  type PublicClient,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import type { AssetDefinition } from './assets'
import type { VaultEvmChain } from './vaultChains'

export interface EvmQuote {
  gas: bigint
  fee: bigint
  maxFeePerGas: bigint
  maxPriorityFeePerGas?: bigint
  /** True when the chain has no EIP-1559 fees and `maxFeePerGas` is a gas price. */
  legacy: boolean
  /** Extra data-posting fee on rollups, included in `fee`. */
  l1Fee: bigint
}

/** getL1Fee(bytes) predeploys. */
const L1_FEE_ORACLES: Partial<Record<string, Address>> = {
  ...Object.fromEntries(
    ['base', 'optimism', 'blast', 'mode', 'zora', 'unichain', 'worldchain', 'fraxtal', 'opbnb'].map(
      (key) => [key, '0x420000000000000000000000000000000000000F' as Address],
    ),
  ),
  scroll: '0x5300000000000000000000000000000000000002' as Address,
}

async function l1FeeFor(
  client: PublicClient,
  chain: VaultEvmChain,
  request: { to: Address; value: bigint; data?: Hex },
  gas: bigint,
  maxFeePerGas: bigint,
): Promise<bigint> {
  const oracle = L1_FEE_ORACLES[chain.key]
  if (!oracle) return 0n
  const serialized = serializeTransaction({
    ...request,
    type: 'eip1559',
    chainId: chain.viemChain.id,
    gas,
    nonce: 1,
    maxFeePerGas,
    maxPriorityFeePerGas: maxFeePerGas,
  })
  const fee = await client.readContract({
    address: oracle,
    abi: parseAbi(['function getL1Fee(bytes) view returns (uint256)']),
    functionName: 'getL1Fee',
    args: [serialized],
  })
  // Headroom for L1 price movement between review and inclusion.
  return (fee * 125n) / 100n
}

export interface EvmTransferResult {
  hash: Hash
}

function transportFor(chain: VaultEvmChain) {
  return fallback(
    chain.rpcUrls.map((url) => http(url, { timeout: 20_000 })),
    { rank: false },
  )
}

function publicClientFor(chain: VaultEvmChain): PublicClient {
  return createPublicClient({
    chain: chain.viemChain,
    transport: transportFor(chain),
  }) as PublicClient
}

function accountFor(privateKey: Uint8Array) {
  if (privateKey.length !== 32) throw new Error('Invalid signing key.')
  return privateKeyToAccount(`0x${bytesToHex(privateKey)}` as Hex)
}

function transferRequest(asset: AssetDefinition, to: Address, amount: bigint): {
  to: Address
  value: bigint
  data?: Hex
} {
  if (asset.kind === 'native') {
    return { to, value: amount }
  }
  if (asset.kind !== 'erc20' || !asset.contract) {
    throw new Error('This asset cannot be sent on an EVM network.')
  }
  return {
    to: asset.contract as Address,
    value: 0n,
    data: encodeFunctionData({
      abi: erc20Abi,
      functionName: 'transfer',
      args: [to, amount],
    }),
  }
}

export async function quoteEvmTransfer(input: {
  chain: VaultEvmChain
  asset: AssetDefinition
  from: string
  to: string
  amount: bigint
}): Promise<EvmQuote> {
  if (input.asset.chainKey !== input.chain.key) {
    throw new Error('The asset does not belong to this network.')
  }
  if (input.amount <= 0n) throw new Error('Enter an amount greater than zero.')
  const client = publicClientFor(input.chain)
  const request = transferRequest(input.asset, input.to as Address, input.amount)
  const [gas, fees] = await Promise.all([
    client.estimateGas({
      account: input.from as Address,
      to: request.to,
      value: request.value,
      data: request.data,
    }),
    client.estimateFeesPerGas().catch(() => null),
  ])
  let maxFeePerGas = fees?.maxFeePerGas
  const legacy = maxFeePerGas === undefined
  let maxPriorityFeePerGas = fees?.maxPriorityFeePerGas
  if (maxFeePerGas === undefined) {
    const gasPrice = fees?.gasPrice ?? (await client.getGasPrice())
    maxFeePerGas = gasPrice
  }
  // Unused gas is refunded, so a small buffer costs nothing extra.
  const gasLimit = (gas * 120n) / 100n
  const l1Fee = await l1FeeFor(client, input.chain, request, gasLimit, maxFeePerGas)
  return {
    gas: gasLimit,
    fee: gasLimit * maxFeePerGas + l1Fee,
    maxFeePerGas,
    maxPriorityFeePerGas,
    legacy,
    l1Fee,
  }
}

export async function sendEvmTransfer(input: {
  chain: VaultEvmChain
  asset: AssetDefinition
  privateKey: Uint8Array
  to: string
  amount: bigint
  /** The reviewed quote, so the signed fee is the one the user saw. */
  quote: EvmQuote
}): Promise<EvmTransferResult> {
  if (input.asset.chainKey !== input.chain.key) {
    throw new Error('The asset does not belong to this network.')
  }
  if (input.amount <= 0n) throw new Error('Enter an amount greater than zero.')
  const account = accountFor(input.privateKey)
  const wallet = createWalletClient({
    account,
    chain: input.chain.viemChain,
    transport: transportFor(input.chain),
  })

  const fees = input.quote.legacy
    ? { gas: input.quote.gas, gasPrice: input.quote.maxFeePerGas }
    : {
        gas: input.quote.gas,
        maxFeePerGas: input.quote.maxFeePerGas,
        maxPriorityFeePerGas: input.quote.maxPriorityFeePerGas,
      }
  let hash: Hash
  if (input.asset.kind === 'native') {
    hash = await wallet.sendTransaction({
      account,
      chain: input.chain.viemChain,
      to: input.to as Address,
      value: input.amount,
      ...fees,
    })
  } else {
    if (!input.asset.contract) throw new Error('Token contract is missing.')
    hash = await wallet.writeContract({
      account,
      chain: input.chain.viemChain,
      address: input.asset.contract as Address,
      abi: erc20Abi,
      functionName: 'transfer',
      args: [input.to as Address, input.amount],
      ...fees,
    })
  }
  return { hash }
}

export async function evmTransactionStatus(
  chain: VaultEvmChain,
  hash: string,
): Promise<'confirmed' | 'failed' | 'pending'> {
  try {
    const receipt = await publicClientFor(chain).getTransactionReceipt({
      hash: hash as Hash,
    })
    return receipt.status === 'success' ? 'confirmed' : 'failed'
  } catch {
    return 'pending'
  }
}

export async function waitForEvmReceipt(
  chain: VaultEvmChain,
  hash: Hash,
  timeoutMs = 120_000,
): Promise<'confirmed' | 'failed' | 'pending'> {
  const client = publicClientFor(chain)
  try {
    const receipt = await client.waitForTransactionReceipt({
      hash,
      timeout: timeoutMs,
      pollingInterval: 4_000,
    })
    return receipt.status === 'success' ? 'confirmed' : 'failed'
  } catch {
    return 'pending'
  }
}
