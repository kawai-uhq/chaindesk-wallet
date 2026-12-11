import type { Chain as ViemChain } from 'viem'
import {
  arbitrum,
  arbitrumSepolia,
  base,
  baseSepolia,
  mainnet,
  sepolia,
} from 'viem/chains'
import { MAINNET_SENDS_ENABLED } from './sendPolicy'

export type ChainKind = 'evm' | 'solana'
export type EvmChainKey =
  | 'sepolia'
  | 'base-sepolia'
  | 'arbitrum-sepolia'
  | 'ethereum'
  | 'base'
  | 'arbitrum'
export type SolanaChainKey = 'solana-devnet' | 'solana-mainnet'
export type ChainKey = EvmChainKey | SolanaChainKey
export type SolanaCluster = 'devnet' | 'mainnet-beta'

export interface EvmChainConfig {
  kind: 'evm'
  key: EvmChainKey
  id: number
  name: string
  shortName: string
  testnet: boolean
  nativeSymbol: string
  nativeName: string
  nativeDecimals: number
  viemChain: ViemChain
  explorerUrl: string
  rpcUrls: string[]
  color: string
  faucetUrl?: string
}

export interface SolanaChainConfig {
  kind: 'solana'
  key: SolanaChainKey
  name: string
  shortName: string
  testnet: boolean
  nativeSymbol: string
  nativeName: string
  nativeDecimals: number
  cluster: SolanaCluster
  explorerUrl: string
  rpcUrls: string[]
  color: string
  faucetUrl?: string
}

export type AppChain = EvmChainConfig | SolanaChainConfig

export const EVM_CHAINS: EvmChainConfig[] = [
  {
    kind: 'evm',
    key: 'sepolia',
    id: sepolia.id,
    name: 'Ethereum Sepolia',
    shortName: 'Sepolia',
    testnet: true,
    nativeSymbol: 'ETH',
    nativeName: 'Sepolia Ether',
    nativeDecimals: 18,
    viemChain: sepolia,
    explorerUrl: 'https://sepolia.etherscan.io',
    rpcUrls: [
      'https://ethereum-sepolia-rpc.publicnode.com',
      'https://sepolia.drpc.org',
      'https://rpc.sepolia.org',
    ],
    color: '#8b93ff',
    faucetUrl: 'https://cloud.google.com/application/web3/faucet/ethereum/sepolia',
  },
  {
    kind: 'evm',
    key: 'base-sepolia',
    id: baseSepolia.id,
    name: 'Base Sepolia',
    shortName: 'Base Sepolia',
    testnet: true,
    nativeSymbol: 'ETH',
    nativeName: 'Sepolia Ether',
    nativeDecimals: 18,
    viemChain: baseSepolia,
    explorerUrl: 'https://sepolia.basescan.org',
    rpcUrls: ['https://sepolia.base.org', 'https://base-sepolia-rpc.publicnode.com'],
    color: '#4f8cff',
    faucetUrl: 'https://portal.cdp.coinbase.com/products/faucet',
  },
  {
    kind: 'evm',
    key: 'arbitrum-sepolia',
    id: arbitrumSepolia.id,
    name: 'Arbitrum Sepolia',
    shortName: 'Arbitrum Sepolia',
    testnet: true,
    nativeSymbol: 'ETH',
    nativeName: 'Sepolia Ether',
    nativeDecimals: 18,
    viemChain: arbitrumSepolia,
    explorerUrl: 'https://sepolia.arbiscan.io',
    rpcUrls: [
      'https://sepolia-rollup.arbitrum.io/rpc',
      'https://arbitrum-sepolia-rpc.publicnode.com',
    ],
    color: '#38bdf8',
    faucetUrl: 'https://www.alchemy.com/faucets/arbitrum-sepolia',
  },
  {
    kind: 'evm',
    key: 'ethereum',
    id: mainnet.id,
    name: 'Ethereum',
    shortName: 'Ethereum',
    testnet: false,
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    viemChain: mainnet,
    explorerUrl: 'https://etherscan.io',
    rpcUrls: [
      'https://ethereum-rpc.publicnode.com',
      'https://cloudflare-eth.com',
      'https://rpc.flashbots.net',
    ],
    color: '#8b93ff',
  },
  {
    kind: 'evm',
    key: 'base',
    id: base.id,
    name: 'Base',
    shortName: 'Base',
    testnet: false,
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    viemChain: base,
    explorerUrl: 'https://basescan.org',
    rpcUrls: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
    color: '#4f8cff',
  },
  {
    kind: 'evm',
    key: 'arbitrum',
    id: arbitrum.id,
    name: 'Arbitrum One',
    shortName: 'Arbitrum',
    testnet: false,
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    viemChain: arbitrum,
    explorerUrl: 'https://arbiscan.io',
    rpcUrls: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'],
    color: '#38bdf8',
  },
]

export const SOLANA_CHAINS: SolanaChainConfig[] = [
  {
    kind: 'solana',
    key: 'solana-devnet',
    name: 'Solana Devnet',
    shortName: 'Solana Devnet',
    testnet: true,
    nativeSymbol: 'SOL',
    nativeName: 'Devnet SOL',
    nativeDecimals: 9,
    cluster: 'devnet',
    explorerUrl: 'https://explorer.solana.com',
    rpcUrls: ['https://api.devnet.solana.com'],
    color: '#14f195',
    faucetUrl: 'https://faucet.solana.com',
  },
  {
    kind: 'solana',
    key: 'solana-mainnet',
    name: 'Solana',
    shortName: 'Solana',
    testnet: false,
    nativeSymbol: 'SOL',
    nativeName: 'Solana',
    nativeDecimals: 9,
    cluster: 'mainnet-beta',
    explorerUrl: 'https://explorer.solana.com',
    rpcUrls: ['https://api.mainnet-beta.solana.com'],
    color: '#9945ff',
  },
]

export const ALL_CHAINS: AppChain[] = [...EVM_CHAINS, ...SOLANA_CHAINS]

export const CHAIN_BY_KEY = Object.fromEntries(
  ALL_CHAINS.map((chain) => [chain.key, chain]),
) as Record<ChainKey, AppChain>

export const DEFAULT_CHAIN_KEY: ChainKey = 'sepolia'
export const DEFAULT_SOLANA_CLUSTER: SolanaCluster = 'devnet'

export function isChainKey(value: unknown): value is ChainKey {
  return typeof value === 'string' && value in CHAIN_BY_KEY
}

export function getChainByKey(key: ChainKey): AppChain {
  return CHAIN_BY_KEY[key]
}

export function isEvmChain(chain: AppChain): chain is EvmChainConfig {
  return chain.kind === 'evm'
}

export function isSolanaChain(chain: AppChain): chain is SolanaChainConfig {
  return chain.kind === 'solana'
}

/**
 * Sending is enabled on every supported network. The primary vault flow signs
 * locally from the encrypted BIP-39 vault; the legacy flow asks the connected
 * external wallet to sign.
 */
export function isSendEnabled(chain: AppChain): boolean {
  return chain.testnet || MAINNET_SENDS_ENABLED
}

export function explorerTxUrl(chain: AppChain, hash: string): string {
  const safeHash = encodeURIComponent(hash)
  if (chain.kind === 'evm') return `${chain.explorerUrl}/tx/${safeHash}`
  const cluster = chain.cluster === 'devnet' ? '?cluster=devnet' : ''
  return `${chain.explorerUrl}/tx/${safeHash}${cluster}`
}

export function explorerAddressUrl(chain: AppChain, address: string): string {
  const safeAddress = encodeURIComponent(address)
  if (chain.kind === 'evm') return `${chain.explorerUrl}/address/${safeAddress}`
  const cluster = chain.cluster === 'devnet' ? '?cluster=devnet' : ''
  return `${chain.explorerUrl}/address/${safeAddress}${cluster}`
}

export function explorerBlockUrl(chain: AppChain, block: bigint | number): string {
  if (chain.kind === 'solana') return chain.explorerUrl
  return `${chain.explorerUrl}/block/${block.toString()}`
}

export const CHAIN_GROUPS: { label: string; keys: ChainKey[] }[] = [
  {
    label: 'EVM testnets',
    keys: ['sepolia', 'base-sepolia', 'arbitrum-sepolia'],
  },
  {
    label: 'EVM mainnets — read only',
    keys: ['ethereum', 'base', 'arbitrum'],
  },
  {
    label: 'Solana',
    keys: ['solana-devnet', 'solana-mainnet'],
  },
]

export function evmChainIds(): [number, ...number[]] {
  return EVM_CHAINS.map((chain) => chain.id) as [number, ...number[]]
}
