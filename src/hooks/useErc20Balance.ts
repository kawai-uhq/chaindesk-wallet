import type { Address } from 'viem'
import { useReadContract } from 'wagmi'
import { ERC20_ABI } from '../lib/tokens'

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000' as Address

export function useErc20Balance(
  chainId: number,
  tokenAddress: string | undefined,
  owner: Address | undefined,
) {
  const result = useReadContract({
    address: (tokenAddress ?? ZERO_ADDRESS) as Address,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: owner ? [owner] : undefined,
    chainId,
    query: {
      enabled: Boolean(tokenAddress && owner),
    },
  })

  return {
    ...result,
    balance: result.data as bigint | undefined,
  }
}
