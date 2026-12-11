import {
  VAULT_CHAIN_BY_KEY,
  type VaultChainKey,
} from './vaultChains'

export type AssetKind = 'native' | 'erc20' | 'spl' | 'trc20'
export type AssetCategory = 'native' | 'stablecoin' | 'wrapped' | 'governance'

export interface AssetDefinition {
  id: string
  symbol: string
  name: string
  chainKey: VaultChainKey
  kind: AssetKind
  decimals: number
  /** Contract / mint / TRC-20 address for tokens. */
  contract?: string
  coingeckoId: string
  color: string
  category: AssetCategory
}

export const ASSETS: AssetDefinition[] = [
  {
    id: 'btc',
    symbol: 'BTC',
    name: 'Bitcoin',
    chainKey: 'bitcoin',
    kind: 'native',
    decimals: 8,
    coingeckoId: 'bitcoin',
    color: '#f7931a',
    category: 'native',
  },
  {
    id: 'ltc',
    symbol: 'LTC',
    name: 'Litecoin',
    chainKey: 'litecoin',
    kind: 'native',
    decimals: 8,
    coingeckoId: 'litecoin',
    color: '#a6a9aa',
    category: 'native',
  },
  {
    id: 'eth-ethereum',
    symbol: 'ETH',
    name: 'Ether',
    chainKey: 'ethereum',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'ethereum',
    color: '#627eea',
    category: 'native',
  },
  {
    id: 'eth-base',
    symbol: 'ETH',
    name: 'Ether',
    chainKey: 'base',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'ethereum',
    color: '#627eea',
    category: 'native',
  },
  {
    id: 'eth-arbitrum',
    symbol: 'ETH',
    name: 'Ether',
    chainKey: 'arbitrum',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'ethereum',
    color: '#627eea',
    category: 'native',
  },
  {
    id: 'eth-optimism',
    symbol: 'ETH',
    name: 'Ether',
    chainKey: 'optimism',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'ethereum',
    color: '#627eea',
    category: 'native',
  },
  {
    id: 'pol-polygon',
    symbol: 'POL',
    name: 'Polygon',
    chainKey: 'polygon',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'polygon-ecosystem-token',
    color: '#8247e5',
    category: 'native',
  },
  {
    id: 'avax-avalanche',
    symbol: 'AVAX',
    name: 'Avalanche',
    chainKey: 'avalanche',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'avalanche-2',
    color: '#e84142',
    category: 'native',
  },
  {
    id: 'bnb-bsc',
    symbol: 'BNB',
    name: 'BNB',
    chainKey: 'bsc',
    kind: 'native',
    decimals: 18,
    coingeckoId: 'binancecoin',
    color: '#f0b90b',
    category: 'native',
  },
  {
    id: 'sol',
    symbol: 'SOL',
    name: 'Solana',
    chainKey: 'solana',
    kind: 'native',
    decimals: 9,
    coingeckoId: 'solana',
    color: '#14f195',
    category: 'native',
  },
  {
    id: 'trx',
    symbol: 'TRX',
    name: 'TRON',
    chainKey: 'tron',
    kind: 'native',
    decimals: 6,
    coingeckoId: 'tron',
    color: '#ff060a',
    category: 'native',
  },

  // Stablecoins — Ethereum
  {
    id: 'usdt-ethereum',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 6,
    contract: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },
  {
    id: 'usdc-ethereum',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 6,
    contract: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'dai-ethereum',
    symbol: 'DAI',
    name: 'Dai',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 18,
    contract: '0x6b175474e89094c44da98b954eedeac495271d0f',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — Base
  {
    id: 'usdc-base',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'base',
    kind: 'erc20',
    decimals: 6,
    contract: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'dai-base',
    symbol: 'DAI',
    name: 'Dai',
    chainKey: 'base',
    kind: 'erc20',
    decimals: 18,
    contract: '0x50c5725949a6f0c72e6c4a641f24049a917db0cb',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — Arbitrum
  {
    id: 'usdt-arbitrum',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'arbitrum',
    kind: 'erc20',
    decimals: 6,
    contract: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },
  {
    id: 'usdc-arbitrum',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'arbitrum',
    kind: 'erc20',
    decimals: 6,
    contract: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'dai-arbitrum',
    symbol: 'DAI',
    name: 'Dai',
    chainKey: 'arbitrum',
    kind: 'erc20',
    decimals: 18,
    contract: '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — Optimism
  {
    id: 'usdt-optimism',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'optimism',
    kind: 'erc20',
    decimals: 6,
    contract: '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },
  {
    id: 'usdc-optimism',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'optimism',
    kind: 'erc20',
    decimals: 6,
    contract: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'dai-optimism',
    symbol: 'DAI',
    name: 'Dai',
    chainKey: 'optimism',
    kind: 'erc20',
    decimals: 18,
    contract: '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — Polygon
  {
    id: 'usdt-polygon',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'polygon',
    kind: 'erc20',
    decimals: 6,
    contract: '0xc2132d05d31c914a87c6611c10748aeb04b58e8f',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },
  {
    id: 'usdc-polygon',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'polygon',
    kind: 'erc20',
    decimals: 6,
    contract: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'dai-polygon',
    symbol: 'DAI',
    name: 'Dai',
    chainKey: 'polygon',
    kind: 'erc20',
    decimals: 18,
    contract: '0x8f3cf7ad23cd3cadbd9735aff958023239c6a063',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — Avalanche
  {
    id: 'usdt-avalanche',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'avalanche',
    kind: 'erc20',
    decimals: 6,
    contract: '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },
  {
    id: 'usdc-avalanche',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'avalanche',
    kind: 'erc20',
    decimals: 6,
    contract: '0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'daie-avalanche',
    symbol: 'DAI.e',
    name: 'Dai',
    chainKey: 'avalanche',
    kind: 'erc20',
    decimals: 18,
    contract: '0xd586e7f844cea2f87f50152665bcbc2c279d8d70',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — BNB Chain
  {
    id: 'usdt-bsc',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'bsc',
    kind: 'erc20',
    decimals: 18,
    contract: '0x55d398326f99059ff775485246999027b3197955',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },
  {
    id: 'usdc-bsc',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'bsc',
    kind: 'erc20',
    decimals: 18,
    contract: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'dai-bsc',
    symbol: 'DAI',
    name: 'Dai',
    chainKey: 'bsc',
    kind: 'erc20',
    decimals: 18,
    contract: '0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3',
    coingeckoId: 'dai',
    color: '#f5ac37',
    category: 'stablecoin',
  },

  // Stablecoins — Solana
  {
    id: 'usdc-solana',
    symbol: 'USDC',
    name: 'USD Coin',
    chainKey: 'solana',
    kind: 'spl',
    decimals: 6,
    contract: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    coingeckoId: 'usd-coin',
    color: '#2775ca',
    category: 'stablecoin',
  },
  {
    id: 'usdt-solana',
    symbol: 'USDT',
    name: 'Tether USD',
    chainKey: 'solana',
    kind: 'spl',
    decimals: 6,
    contract: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },

  // Stablecoins — Tron
  {
    id: 'usdt-tron',
    symbol: 'USDT',
    name: 'Tether USD (TRC-20)',
    chainKey: 'tron',
    kind: 'trc20',
    decimals: 6,
    contract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    coingeckoId: 'tether',
    color: '#26a17b',
    category: 'stablecoin',
  },

  // Wrapped BTC
  {
    id: 'wbtc-ethereum',
    symbol: 'WBTC',
    name: 'Wrapped Bitcoin',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 8,
    contract: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599',
    coingeckoId: 'wrapped-bitcoin',
    color: '#f09242',
    category: 'wrapped',
  },
  {
    id: 'wbtc-arbitrum',
    symbol: 'WBTC',
    name: 'Wrapped Bitcoin',
    chainKey: 'arbitrum',
    kind: 'erc20',
    decimals: 8,
    contract: '0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f',
    coingeckoId: 'wrapped-bitcoin',
    color: '#f09242',
    category: 'wrapped',
  },
  {
    id: 'wbtc-optimism',
    symbol: 'WBTC',
    name: 'Wrapped Bitcoin',
    chainKey: 'optimism',
    kind: 'erc20',
    decimals: 8,
    contract: '0x68f180fcce6836688e9084f035309e29bf0a2095',
    coingeckoId: 'wrapped-bitcoin',
    color: '#f09242',
    category: 'wrapped',
  },
  {
    id: 'wbtc-polygon',
    symbol: 'WBTC',
    name: 'Wrapped Bitcoin',
    chainKey: 'polygon',
    kind: 'erc20',
    decimals: 8,
    contract: '0x1bfd67037b42cf73acf2047067bd4f2c47d9bfd6',
    coingeckoId: 'wrapped-bitcoin',
    color: '#f09242',
    category: 'wrapped',
  },
  {
    id: 'cbbtc-base',
    symbol: 'cbBTC',
    name: 'Coinbase Wrapped BTC',
    chainKey: 'base',
    kind: 'erc20',
    decimals: 8,
    contract: '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',
    coingeckoId: 'coinbase-wrapped-btc',
    color: '#0052ff',
    category: 'wrapped',
  },

  // Large governance / ecosystem tokens
  {
    id: 'link-ethereum',
    symbol: 'LINK',
    name: 'Chainlink',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 18,
    contract: '0x514910771af9ca656af840dff83e8264ecf986ca',
    coingeckoId: 'chainlink',
    color: '#2a5ada',
    category: 'governance',
  },
  {
    id: 'uni-ethereum',
    symbol: 'UNI',
    name: 'Uniswap',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 18,
    contract: '0x1f9840a85d5af5bf1d1762f925bdaddc4201f984',
    coingeckoId: 'uniswap',
    color: '#ff007a',
    category: 'governance',
  },
  {
    id: 'aave-ethereum',
    symbol: 'AAVE',
    name: 'Aave',
    chainKey: 'ethereum',
    kind: 'erc20',
    decimals: 18,
    contract: '0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9',
    coingeckoId: 'aave',
    color: '#b6509e',
    category: 'governance',
  },
  {
    id: 'arb-arbitrum',
    symbol: 'ARB',
    name: 'Arbitrum',
    chainKey: 'arbitrum',
    kind: 'erc20',
    decimals: 18,
    contract: '0x912ce59144191c1204e64559fe8253a0e49e6548',
    coingeckoId: 'arbitrum',
    color: '#12aaff',
    category: 'governance',
  },
  {
    id: 'op-optimism',
    symbol: 'OP',
    name: 'Optimism',
    chainKey: 'optimism',
    kind: 'erc20',
    decimals: 18,
    contract: '0x4200000000000000000000000000000000000042',
    coingeckoId: 'optimism',
    color: '#ff0420',
    category: 'governance',
  },
]

export const ASSET_BY_ID = Object.fromEntries(ASSETS.map((asset) => [asset.id, asset])) as Record<
  string,
  AssetDefinition
>

export function getAsset(id: string): AssetDefinition | undefined {
  return ASSET_BY_ID[id]
}

export function assetsForChain(chainKey: VaultChainKey): AssetDefinition[] {
  return ASSETS.filter((asset) => asset.chainKey === chainKey)
}

export function nativeAssetForChain(chainKey: VaultChainKey): AssetDefinition {
  const native = ASSETS.find(
    (asset) => asset.chainKey === chainKey && asset.kind === 'native',
  )
  if (!native) throw new Error(`No native asset registered for ${chainKey}.`)
  return native
}

export function findAssetByContract(
  chainKey: VaultChainKey,
  contract: string,
): AssetDefinition | undefined {
  const normalized = contract.trim().toLowerCase()
  return ASSETS.find(
    (asset) =>
      asset.chainKey === chainKey &&
      asset.contract !== undefined &&
      asset.contract.toLowerCase() === normalized,
  )
}

export function chainNameForAsset(asset: AssetDefinition): string {
  return VAULT_CHAIN_BY_KEY[asset.chainKey].shortName
}

export function coingeckoIdsForAssets(assets: AssetDefinition[] = ASSETS): string[] {
  return [...new Set(assets.map((asset) => asset.coingeckoId))]
}

/** Curated ordering for empty/zero-balance sections. */
export const ASSET_ORDER = ASSETS.map((asset) => asset.id)
