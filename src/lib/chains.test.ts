import { describe, expect, it } from 'vitest'
import {
  ALL_CHAINS,
  CHAIN_BY_KEY,
  CHAIN_GROUPS,
  EVM_CHAINS,
  SOLANA_CHAINS,
  evmChainIds,
  explorerAddressUrl,
  explorerTxUrl,
  getChainByKey,
  isChainKey,
  isEvmChain,
  isSendEnabled,
  isSolanaChain,
} from './chains'
import { canSend, sendDisabledReason } from './sendPolicy'

describe('chain registry', () => {
  it('has unique keys and ids', () => {
    const keys = ALL_CHAINS.map((chain) => chain.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(new Set(EVM_CHAINS.map((chain) => chain.id)).size).toBe(EVM_CHAINS.length)
    expect(new Set(SOLANA_CHAINS.map((chain) => chain.key)).size).toBe(SOLANA_CHAINS.length)
  })

  it('indexes every chain by key', () => {
    for (const chain of ALL_CHAINS) {
      expect(CHAIN_BY_KEY[chain.key]).toBe(chain)
      expect(getChainByKey(chain.key)).toBe(chain)
    }
  })

  it('covers every chain exactly once in the switcher groups', () => {
    const grouped = CHAIN_GROUPS.flatMap((group) => group.keys)
    expect(grouped.sort()).toEqual(ALL_CHAINS.map((chain) => chain.key).sort())
  })

  it('recognizes valid keys only', () => {
    expect(isChainKey('sepolia')).toBe(true)
    expect(isChainKey('solana-devnet')).toBe(true)
    expect(isChainKey('dogecoin')).toBe(false)
    expect(isChainKey(null)).toBe(false)
  })

  it('discriminates EVM and Solana entries', () => {
    const evm = getChainByKey('base-sepolia')
    const sol = getChainByKey('solana-devnet')
    expect(isEvmChain(evm)).toBe(true)
    expect(isEvmChain(sol)).toBe(false)
    expect(isSolanaChain(sol)).toBe(true)
    expect(isSolanaChain(evm)).toBe(false)
  })

  it('exposes all supported EVM chain ids for wagmi', () => {
    const ids = evmChainIds()
    expect(ids).toHaveLength(EVM_CHAINS.length)
    expect(ids).toContain(11155111) // Sepolia
    expect(ids).toContain(84532) // Base Sepolia
    expect(ids).toContain(421614) // Arbitrum Sepolia
    expect(ids).toContain(1) // Ethereum mainnet
  })
})

describe('read-only mainnet policy', () => {
  it('enables sends on testnets only', () => {
    for (const chain of ALL_CHAINS) {
      expect(canSend(chain)).toBe(chain.testnet)
      expect(isSendEnabled(chain)).toBe(chain.testnet)
    }
  })

  it('blocks every mainnet chain', () => {
    for (const chain of ALL_CHAINS.filter((entry) => !entry.testnet)) {
      expect(canSend(chain)).toBe(false)
      expect(sendDisabledReason(chain)).toMatch(/read-only/i)
    }
  })

  it('allows EVM and Solana testnets', () => {
    expect(canSend(getChainByKey('sepolia'))).toBe(true)
    expect(canSend(getChainByKey('base-sepolia'))).toBe(true)
    expect(canSend(getChainByKey('arbitrum-sepolia'))).toBe(true)
    expect(canSend(getChainByKey('solana-devnet'))).toBe(true)
  })

  it('blocks Ethereum, Base, Arbitrum One, and Solana mainnet', () => {
    for (const key of ['ethereum', 'base', 'arbitrum', 'solana-mainnet'] as const) {
      expect(canSend(getChainByKey(key))).toBe(false)
    }
  })
})

describe('explorer links', () => {
  it('builds EVM transaction and address links', () => {
    const sepolia = getChainByKey('sepolia')
    expect(explorerTxUrl(sepolia, '0xabc')).toBe('https://sepolia.etherscan.io/tx/0xabc')
    expect(explorerAddressUrl(sepolia, '0xabc')).toBe(
      'https://sepolia.etherscan.io/address/0xabc',
    )
  })

  it('adds the devnet cluster to Solana links', () => {
    const devnet = getChainByKey('solana-devnet')
    const mainnet = getChainByKey('solana-mainnet')
    expect(explorerTxUrl(devnet, 'sig')).toBe(
      'https://explorer.solana.com/tx/sig?cluster=devnet',
    )
    expect(explorerAddressUrl(devnet, 'key')).toBe(
      'https://explorer.solana.com/address/key?cluster=devnet',
    )
    expect(explorerTxUrl(mainnet, 'sig')).toBe('https://explorer.solana.com/tx/sig')
  })

  it('encodes hashes before placing them in URLs', () => {
    const sepolia = getChainByKey('sepolia')
    expect(explorerTxUrl(sepolia, 'a/b?c')).toBe(
      'https://sepolia.etherscan.io/tx/a%2Fb%3Fc',
    )
  })
})
