import {
  encodeFunctionData,
  isAddress,
  parseAbi,
  type Address,
  type Hex,
} from 'viem'
import type { EvmChainConfig } from './chains'
import { getEvmPublicClient } from './evm'

export const ERC20_ABI = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
])

export interface Erc20Metadata {
  address: Address
  name: string
  symbol: string
  decimals: number
}

/**
 * Reads standard ERC-20 metadata. Throws when the contract does not implement
 * the expected interface, which stops junk addresses being tracked.
 */
export async function readErc20Metadata(
  chain: EvmChainConfig,
  tokenAddress: string,
): Promise<Erc20Metadata> {
  if (!isAddress(tokenAddress)) {
    throw new Error('Enter a valid 0x… token contract address.')
  }
  const address = tokenAddress as Address
  const client = getEvmPublicClient(chain)

  try {
    const [name, symbol, decimals] = await client.multicall({
      contracts: [
        { address, abi: ERC20_ABI, functionName: 'name' },
        { address, abi: ERC20_ABI, functionName: 'symbol' },
        { address, abi: ERC20_ABI, functionName: 'decimals' },
      ],
      allowFailure: false,
    })

    const parsedDecimals = Number(decimals)
    if (!Number.isInteger(parsedDecimals) || parsedDecimals < 0 || parsedDecimals > 36) {
      throw new Error('invalid decimals')
    }
    const parsedName = String(name).slice(0, 60)
    const parsedSymbol = String(symbol).slice(0, 16)
    if (!parsedName || !parsedSymbol) throw new Error('empty metadata')

    return {
      address,
      name: parsedName,
      symbol: parsedSymbol,
      decimals: parsedDecimals,
    }
  } catch {
    throw new Error(
      'This contract does not look like a standard ERC-20 token on this network.',
    )
  }
}

export async function getErc20Balance(
  chain: EvmChainConfig,
  tokenAddress: Address,
  owner: Address,
): Promise<bigint> {
  return getEvmPublicClient(chain).readContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [owner],
  })
}

export function encodeErc20Transfer(to: Address, amount: bigint): Hex {
  return encodeFunctionData({
    abi: ERC20_ABI,
    functionName: 'transfer',
    args: [to, amount],
  })
}
