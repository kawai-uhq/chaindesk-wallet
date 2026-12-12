import type { Chain as ViemChain } from 'viem'
import {
  arbitrum,
  avalanche,
  base,
  bsc,
  gnosis,
  linea,
  mainnet,
  optimism,
  polygon,
  scroll,
  zksync,
} from 'viem/chains'

export type VaultFamily = 'bitcoin' | 'litecoin' | 'evm' | 'solana' | 'tron'

export type VaultEvmChainKey =
  | 'ethereum'
  | 'base'
  | 'arbitrum'
  | 'optimism'
  | 'polygon'
  | 'avalanche'
  | 'bsc'
  | 'gnosis'
  | 'linea'
  | 'scroll'
  | 'zksync'

export type VaultChainKey = VaultEvmChainKey | 'bitcoin' | 'litecoin' | 'solana' | 'tron'

interface VaultChainBase {
  key: VaultChainKey
  family: VaultFamily
  name: string
  shortName: string
  explorerUrl: string
  color: string
  nativeSymbol: string
  nativeName: string
  nativeDecimals: number
  coingeckoId: string
}

export interface VaultEvmChain extends VaultChainBase {
  family: 'evm'
  key: VaultEvmChainKey
  viemChain: ViemChain
  rpcUrls: string[]
}

export interface VaultUtxoChain extends VaultChainBase {
  family: 'bitcoin' | 'litecoin'
  key: 'bitcoin' | 'litecoin'
  /** Esplora-compatible REST endpoint, no trailing slash. */
  esploraUrl: string
  /** BIP-44 coin type used by the native SegWit path. */
  coinType: number
}

export interface VaultSolanaChain extends VaultChainBase {
  family: 'solana'
  key: 'solana'
  rpcUrl: string
  cluster: 'mainnet-beta'
}

export interface VaultTronChain extends VaultChainBase {
  family: 'tron'
  key: 'tron'
  apiUrl: string
}

export type VaultChain =
  | VaultEvmChain
  | VaultUtxoChain
  | VaultSolanaChain
  | VaultTronChain

export const VAULT_CHAINS: VaultChain[] = [
  {
    key: 'bitcoin',
    family: 'bitcoin',
    name: 'Bitcoin',
    shortName: 'Bitcoin',
    explorerUrl: 'https://mempool.space',
    color: '#f7931a',
    nativeSymbol: 'BTC',
    nativeName: 'Bitcoin',
    nativeDecimals: 8,
    coingeckoId: 'bitcoin',
    esploraUrl: 'https://mempool.space/api',
    coinType: 0,
  },
  {
    key: 'litecoin',
    family: 'litecoin',
    name: 'Litecoin',
    shortName: 'Litecoin',
    explorerUrl: 'https://litecoinspace.org',
    color: '#a6a9aa',
    nativeSymbol: 'LTC',
    nativeName: 'Litecoin',
    nativeDecimals: 8,
    coingeckoId: 'litecoin',
    esploraUrl: 'https://litecoinspace.org/api',
    coinType: 2,
  },
  {
    key: 'ethereum',
    family: 'evm',
    name: 'Ethereum',
    shortName: 'Ethereum',
    explorerUrl: 'https://etherscan.io',
    color: '#627eea',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: mainnet,
    rpcUrls: [
      'https://ethereum-rpc.publicnode.com',
      'https://cloudflare-eth.com',
      'https://rpc.flashbots.net',
    ],
  },
  {
    key: 'base',
    family: 'evm',
    name: 'Base',
    shortName: 'Base',
    explorerUrl: 'https://basescan.org',
    color: '#0052ff',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: base,
    rpcUrls: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
  },
  {
    key: 'arbitrum',
    family: 'evm',
    name: 'Arbitrum One',
    shortName: 'Arbitrum',
    explorerUrl: 'https://arbiscan.io',
    color: '#28a0f0',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: arbitrum,
    rpcUrls: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum-one-rpc.publicnode.com'],
  },
  {
    key: 'optimism',
    family: 'evm',
    name: 'OP Mainnet',
    shortName: 'Optimism',
    explorerUrl: 'https://optimistic.etherscan.io',
    color: '#ff0420',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: optimism,
    rpcUrls: ['https://mainnet.optimism.io', 'https://optimism-rpc.publicnode.com'],
  },
  {
    key: 'polygon',
    family: 'evm',
    name: 'Polygon',
    shortName: 'Polygon',
    explorerUrl: 'https://polygonscan.com',
    color: '#8247e5',
    nativeSymbol: 'POL',
    nativeName: 'Polygon',
    nativeDecimals: 18,
    coingeckoId: 'polygon-ecosystem-token',
    viemChain: polygon,
    rpcUrls: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon-rpc.com'],
  },
  {
    key: 'avalanche',
    family: 'evm',
    name: 'Avalanche C-Chain',
    shortName: 'Avalanche',
    explorerUrl: 'https://snowtrace.io',
    color: '#e84142',
    nativeSymbol: 'AVAX',
    nativeName: 'Avalanche',
    nativeDecimals: 18,
    coingeckoId: 'avalanche-2',
    viemChain: avalanche,
    rpcUrls: [
      'https://api.avax.network/ext/bc/C/rpc',
      'https://avalanche-c-chain-rpc.publicnode.com',
    ],
  },
  {
    key: 'bsc',
    family: 'evm',
    name: 'BNB Smart Chain',
    shortName: 'BNB Chain',
    explorerUrl: 'https://bscscan.com',
    color: '#f0b90b',
    nativeSymbol: 'BNB',
    nativeName: 'BNB',
    nativeDecimals: 18,
    coingeckoId: 'binancecoin',
    viemChain: bsc,
    rpcUrls: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.binance.org'],
  },
  {
    key: 'gnosis',
    family: 'evm',
    name: 'Gnosis',
    shortName: 'Gnosis',
    explorerUrl: 'https://gnosisscan.io',
    color: '#04795b',
    nativeSymbol: 'XDAI',
    nativeName: 'xDAI',
    nativeDecimals: 18,
    coingeckoId: 'xdai',
    viemChain: gnosis,
    rpcUrls: ['https://rpc.gnosischain.com', 'https://gnosis-rpc.publicnode.com'],
  },
  {
    key: 'linea',
    family: 'evm',
    name: 'Linea',
    shortName: 'Linea',
    explorerUrl: 'https://lineascan.build',
    color: '#61dfff',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: linea,
    rpcUrls: ['https://rpc.linea.build', 'https://linea-rpc.publicnode.com'],
  },
  {
    key: 'scroll',
    family: 'evm',
    name: 'Scroll',
    shortName: 'Scroll',
    explorerUrl: 'https://scrollscan.com',
    color: '#a67c52',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: scroll,
    rpcUrls: ['https://rpc.scroll.io', 'https://scroll-rpc.publicnode.com'],
  },
  {
    key: 'zksync',
    family: 'evm',
    name: 'ZKsync Era',
    shortName: 'ZKsync',
    explorerUrl: 'https://explorer.zksync.io',
    color: '#8c8dfc',
    nativeSymbol: 'ETH',
    nativeName: 'Ether',
    nativeDecimals: 18,
    coingeckoId: 'ethereum',
    viemChain: zksync,
    rpcUrls: ['https://mainnet.era.zksync.io', 'https://zksync.drpc.org'],
  },
  {
    key: 'solana',
    family: 'solana',
    name: 'Solana',
    shortName: 'Solana',
    explorerUrl: 'https://explorer.solana.com',
    color: '#14f195',
    nativeSymbol: 'SOL',
    nativeName: 'Solana',
    nativeDecimals: 9,
    coingeckoId: 'solana',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    cluster: 'mainnet-beta',
  },
  {
    key: 'tron',
    family: 'tron',
    name: 'Tron',
    shortName: 'Tron',
    explorerUrl: 'https://tronscan.org',
    color: '#ff060a',
    nativeSymbol: 'TRX',
    nativeName: 'TRON',
    nativeDecimals: 6,
    coingeckoId: 'tron',
    apiUrl: 'https://api.trongrid.io',
  },
]

export const VAULT_CHAIN_BY_KEY = Object.fromEntries(
  VAULT_CHAINS.map((chain) => [chain.key, chain]),
) as Record<VaultChainKey, VaultChain>

export function isVaultChainKey(value: unknown): value is VaultChainKey {
  return typeof value === 'string' && value in VAULT_CHAIN_BY_KEY
}

export function isVaultEvmChain(chain: VaultChain): chain is VaultEvmChain {
  return chain.family === 'evm'
}

export function isVaultUtxoChain(chain: VaultChain): chain is VaultUtxoChain {
  return chain.family === 'bitcoin' || chain.family === 'litecoin'
}

export function isVaultSolanaChain(chain: VaultChain): chain is VaultSolanaChain {
  return chain.family === 'solana'
}

export function isVaultTronChain(chain: VaultChain): chain is VaultTronChain {
  return chain.family === 'tron'
}

export function vaultExplorerTxUrl(chain: VaultChain, hash: string): string {
  const safe = encodeURIComponent(hash)
  if (chain.family === 'tron') return `${chain.explorerUrl}/#/transaction/${safe}`
  if (chain.family === 'solana') return `${chain.explorerUrl}/tx/${safe}`
  return `${chain.explorerUrl}/tx/${safe}`
}

export function vaultExplorerAddressUrl(chain: VaultChain, address: string): string {
  const safe = encodeURIComponent(address)
  if (chain.family === 'tron') return `${chain.explorerUrl}/#/address/${safe}`
  if (chain.family === 'solana') return `${chain.explorerUrl}/address/${safe}`
  return `${chain.explorerUrl}/address/${safe}`
}
