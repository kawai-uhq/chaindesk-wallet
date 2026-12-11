import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ASSETS, coingeckoIdsForAssets } from '../lib/assets'
import { formatUsd } from '../lib/format'
import { loadPortfolio } from '../lib/portfolio'
import { fetchPrices, type PriceMap } from '../lib/prices'
import { useVault } from './VaultContext'

interface PortfolioValue {
  balances: Record<string, bigint>
  errors: Record<string, string>
  prices: PriceMap
  pricesStale: boolean
  loading: boolean
  refreshing: boolean
  fetchedAt: number
  totalUsd: number
  change24h: number | null
  refresh: () => Promise<void>
  fiatFor: (assetId: string) => number | null
}

const PortfolioContext = createContext<PortfolioValue | null>(null)

const PRICE_IDS = coingeckoIdsForAssets(ASSETS)

export function PortfolioProvider({ children }: { children: ReactNode }) {
  const { status, addresses } = useVault()
  const [balances, setBalances] = useState<Record<string, bigint>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [prices, setPrices] = useState<PriceMap>({})
  const [pricesStale, setPricesStale] = useState(false)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [fetchedAt, setFetchedAt] = useState(0)
  const requestId = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)

  const load = useCallback(
    async (initial: boolean) => {
      if (!addresses) return
      const id = requestId.current + 1
      requestId.current = id
      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller
      setLoading(initial)
      setRefreshing(!initial)
      try {
        const [portfolio, priceResult] = await Promise.all([
          loadPortfolio(addresses, controller.signal),
          fetchPrices(PRICE_IDS, controller.signal),
        ])
        if (requestId.current !== id) return
        setBalances(portfolio.balances)
        setErrors(portfolio.errors)
        setPrices(priceResult.prices)
        setPricesStale(priceResult.stale)
        setFetchedAt(portfolio.fetchedAt)
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'AbortError') return
        // Individual balance errors are already collected by the loader. Keep
        // the last good snapshot rather than blanking the portfolio.
      } finally {
        if (requestId.current === id) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [addresses],
  )

  useEffect(() => {
    if (status !== 'unlocked' || !addresses) {
      setBalances({})
      setErrors({})
      return
    }
    void load(true)
    return () => controllerRef.current?.abort()
  }, [addresses, load, status])

  useEffect(() => {
    if (status !== 'unlocked' || !addresses) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(false)
    }, 120_000)
    return () => window.clearInterval(timer)
  }, [addresses, load, status])

  const fiatFor = useCallback(
    (assetId: string): number | null => {
      const asset = ASSETS.find((item) => item.id === assetId)
      const balance = balances[assetId]
      if (!asset || balance === undefined) return null
      const price = prices[asset.coingeckoId]?.usd
      if (price === undefined) return null
      return (Number(balance) / 10 ** asset.decimals) * price
    },
    [balances, prices],
  )

  const { totalUsd, change24h } = useMemo(() => {
    let total = 0
    let weightedChange = 0
    let weightedValue = 0
    for (const asset of ASSETS) {
      const balance = balances[asset.id]
      if (balance === undefined || balance === 0n) continue
      const quote = prices[asset.coingeckoId]
      if (!quote) continue
      const value = (Number(balance) / 10 ** asset.decimals) * quote.usd
      if (!Number.isFinite(value)) continue
      total += value
      if (quote.change24h !== null) {
        weightedChange += value * quote.change24h
        weightedValue += value
      }
    }
    return {
      totalUsd: total,
      change24h: weightedValue > 0 ? weightedChange / weightedValue : null,
    }
  }, [balances, prices])

  const refresh = useCallback(async () => {
    await load(false)
  }, [load])

  const value = useMemo<PortfolioValue>(
    () => ({
      balances,
      errors,
      prices,
      pricesStale,
      loading,
      refreshing,
      fetchedAt,
      totalUsd,
      change24h,
      refresh,
      fiatFor,
    }),
    [
      balances,
      errors,
      prices,
      pricesStale,
      loading,
      refreshing,
      fetchedAt,
      totalUsd,
      change24h,
      refresh,
      fiatFor,
    ],
  )

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>
}

export function usePortfolio(): PortfolioValue {
  const context = useContext(PortfolioContext)
  if (!context) throw new Error('usePortfolio must be used inside PortfolioProvider')
  return context
}

export function useAssetFiat(assetId: string): string {
  const { fiatFor } = usePortfolio()
  return formatUsd(fiatFor(assetId))
}
