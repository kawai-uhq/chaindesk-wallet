/** Public market data: CoinGecko and the alternative.me Fear & Greed index. */

export interface MarketCoin {
  id: string
  symbol: string
  name: string
  rank: number | null
  price: number
  marketCap: number | null
  volume: number | null
  change1h: number | null
  change24h: number | null
  change7d: number | null
  image?: string
  /** Hourly prices for the last seven days. */
  spark: number[]
}

export interface MarketGlobal {
  marketCap: number | null
  volume: number | null
  marketCapChange24h: number | null
  btcDominance: number | null
}

export interface TrendingCoin {
  id: string
  symbol: string
  name: string
  rank: number | null
  image?: string
}

export interface Sentiment {
  value: number
  label: string
}

export interface PricePoint {
  time: number
  price: number
}

const CACHE_PREFIX = 'chaindesk:market:'
const TTL_MS = 5 * 60_000
const API = 'https://api.coingecko.com/api/v3'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function text(value: unknown, max = 60): string | null {
  return typeof value === 'string' && value.length > 0 ? value.slice(0, max) : null
}

/** Logos are only loaded from CoinGecko's own image hosts (see the page's CSP). */
export function imageUrl(value: unknown): string | undefined {
  return typeof value === 'string' && /^https:\/\/(coin-images|assets)\.coingecko\.com\/[^\s"'<>]+$/.test(value)
    ? value.replace('/large/', '/small/')
    : undefined
}

export function parseMarketCoins(payload: unknown): MarketCoin[] {
  if (!Array.isArray(payload)) return []
  const coins: MarketCoin[] = []
  for (const row of payload) {
    if (!isRecord(row)) continue
    const id = text(row.id, 80)
    const symbol = text(row.symbol, 16)
    const name = text(row.name)
    const price = num(row.current_price)
    if (!id || !symbol || !name || price === null) continue
    const spark = isRecord(row.sparkline_in_7d) && Array.isArray(row.sparkline_in_7d.price)
      ? row.sparkline_in_7d.price.filter((value): value is number => num(value) !== null)
      : []
    coins.push({
      id,
      symbol: symbol.toUpperCase(),
      name,
      price,
      image: imageUrl(row.image),
      rank: num(row.market_cap_rank),
      marketCap: num(row.market_cap),
      volume: num(row.total_volume),
      change1h: num(row.price_change_percentage_1h_in_currency),
      change24h: num(row.price_change_percentage_24h_in_currency) ?? num(row.price_change_percentage_24h),
      change7d: num(row.price_change_percentage_7d_in_currency),
      spark,
    })
  }
  return coins
}

export function parseGlobal(payload: unknown): MarketGlobal | null {
  if (!isRecord(payload) || !isRecord(payload.data)) return null
  const data = payload.data
  const usd = (value: unknown) => (isRecord(value) ? num(value.usd) : null)
  return {
    marketCap: usd(data.total_market_cap),
    volume: usd(data.total_volume),
    marketCapChange24h: num(data.market_cap_change_percentage_24h_usd),
    btcDominance: isRecord(data.market_cap_percentage) ? num(data.market_cap_percentage.btc) : null,
  }
}

export function parseTrending(payload: unknown): TrendingCoin[] {
  if (!isRecord(payload) || !Array.isArray(payload.coins)) return []
  const coins: TrendingCoin[] = []
  for (const row of payload.coins) {
    const item = isRecord(row) && isRecord(row.item) ? row.item : null
    const id = item && text(item.id, 80)
    const symbol = item && text(item.symbol, 16)
    const name = item && text(item.name)
    if (!item || !id || !symbol || !name) continue
    coins.push({ id, symbol: symbol.toUpperCase(), name, rank: num(item.market_cap_rank), image: imageUrl(item.small) })
  }
  return coins.slice(0, 8)
}

export function parseSentiment(payload: unknown): Sentiment | null {
  if (!isRecord(payload) || !Array.isArray(payload.data) || !isRecord(payload.data[0])) return null
  const value = Number(payload.data[0].value)
  const label = text(payload.data[0].value_classification, 30)
  if (!Number.isInteger(value) || value < 0 || value > 100 || !label) return null
  return { value, label }
}

export function parseHistory(payload: unknown): PricePoint[] {
  if (!isRecord(payload) || !Array.isArray(payload.prices)) return []
  return payload.prices.flatMap((row) =>
    Array.isArray(row) && num(row[0]) !== null && num(row[1]) !== null
      ? [{ time: row[0] as number, price: row[1] as number }]
      : [],
  )
}

/**
 * Value of today's holdings at past prices. Series are aligned from their
 * newest point, so a shorter series shortens the chart and never invents data.
 */
export function holdingsSeries(holdings: { amount: number; prices: number[] }[]): number[] {
  const usable = holdings.filter((holding) => holding.amount > 0 && holding.prices.length > 1)
  if (usable.length === 0) return []
  const length = Math.min(...usable.map((holding) => holding.prices.length))
  return Array.from({ length }, (_, index) =>
    usable.reduce(
      (sum, holding) => sum + holding.amount * (holding.prices[holding.prices.length - length + index] as number),
      0,
    ),
  )
}

export function movers(coins: MarketCoin[], count = 5): { gainers: MarketCoin[]; losers: MarketCoin[] } {
  const ranked = coins.filter((coin) => coin.change24h !== null).sort((a, b) => (b.change24h as number) - (a.change24h as number))
  return {
    gainers: ranked.filter((coin) => (coin.change24h as number) > 0).slice(0, count),
    losers: ranked.filter((coin) => (coin.change24h as number) < 0).slice(-count).reverse(),
  }
}

interface Cached {
  at: number
  payload: unknown
}

/** Fetches JSON with a short cache; an older copy is served if the service fails. */
async function cachedJson(key: string, url: string, signal?: AbortSignal): Promise<unknown> {
  let cached: Cached | null = null
  try {
    cached = JSON.parse(window.localStorage.getItem(CACHE_PREFIX + key) ?? 'null') as Cached | null
  } catch {
    cached = null
  }
  if (cached && Date.now() - cached.at < TTL_MS) return cached.payload
  try {
    const response = await fetch(url, { signal, headers: { accept: 'application/json' } })
    if (!response.ok) {
      throw new Error(response.status === 429 ? 'The market data service is busy. Try again in a minute.' : `Market data returned ${response.status}.`)
    }
    const payload: unknown = await response.json()
    try {
      window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), payload }))
    } catch {
      // Caching is optional.
    }
    return payload
  } catch (cause) {
    if (cached) return cached.payload
    throw cause
  }
}

const MARKETS_QUERY = 'vs_currency=usd&sparkline=true&price_change_percentage=1h,24h,7d'

export async function fetchTopCoins(signal?: AbortSignal): Promise<MarketCoin[]> {
  return parseMarketCoins(
    await cachedJson('top', `${API}/coins/markets?${MARKETS_QUERY}&order=market_cap_desc&per_page=100&page=1`, signal),
  )
}

export async function fetchCoins(ids: string[], signal?: AbortSignal): Promise<MarketCoin[]> {
  const list = [...new Set(ids.filter((id) => /^[a-z0-9-]{1,80}$/.test(id)))].sort().join(',')
  if (!list) return []
  return parseMarketCoins(await cachedJson(`ids:${list}`, `${API}/coins/markets?${MARKETS_QUERY}&per_page=250&ids=${list}`, signal))
}

export async function fetchHistory(id: string, days: number, signal?: AbortSignal): Promise<PricePoint[]> {
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return []
  return parseHistory(await cachedJson(`h:${id}:${days}`, `${API}/coins/${id}/market_chart?vs_currency=usd&days=${days}`, signal))
}

export async function fetchGlobal(signal?: AbortSignal): Promise<MarketGlobal | null> {
  return parseGlobal(await cachedJson('global', `${API}/global`, signal))
}

export async function fetchTrending(signal?: AbortSignal): Promise<TrendingCoin[]> {
  return parseTrending(await cachedJson('trending', `${API}/search/trending`, signal))
}

export async function fetchSentiment(signal?: AbortSignal): Promise<Sentiment | null> {
  return parseSentiment(await cachedJson('fng', 'https://api.alternative.me/fng/?limit=1', signal))
}
