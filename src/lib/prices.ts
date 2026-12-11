export interface PriceQuote {
  usd: number
  change24h: number | null
}

export type PriceMap = Record<string, PriceQuote>

export interface PricesResult {
  prices: PriceMap
  fetchedAt: number
  stale: boolean
}

const CACHE_KEY = 'chaindesk:prices:v1'
const CACHE_TTL_MS = 90_000

let memoryCache: { fetchedAt: number; prices: PriceMap } | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function parsePricePayload(payload: unknown): PriceMap {
  if (!isRecord(payload)) return {}
  const prices: PriceMap = {}
  for (const [id, value] of Object.entries(payload)) {
    if (!/^[a-z0-9-]{1,80}$/.test(id) || !isRecord(value)) continue
    const usd = value.usd
    if (typeof usd !== 'number' || !Number.isFinite(usd) || usd < 0) continue
    const change = value.usd_24h_change
    prices[id] = {
      usd,
      change24h:
        typeof change === 'number' && Number.isFinite(change)
          ? change
          : null,
    }
  }
  return prices
}

function readCache(): { fetchedAt: number; prices: PriceMap } | null {
  if (memoryCache) return memoryCache
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return null
    if (typeof parsed.fetchedAt !== 'number') return null
    const prices = parsePricePayload(parsed.prices)
    memoryCache = { fetchedAt: parsed.fetchedAt, prices }
    return memoryCache
  } catch {
    return null
  }
}

function writeCache(prices: PriceMap, fetchedAt: number): void {
  memoryCache = { prices, fetchedAt }
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt, prices }))
  } catch {
    // Price caching is optional.
  }
}

function subset(prices: PriceMap, ids: string[]): PriceMap {
  const result: PriceMap = {}
  for (const id of ids) {
    if (prices[id]) result[id] = prices[id]
  }
  return result
}

export async function fetchPrices(ids: string[], signal?: AbortSignal): Promise<PricesResult> {
  const unique = [...new Set(ids.filter((id) => /^[a-z0-9-]{1,80}$/.test(id)))].sort()
  if (unique.length === 0) return { prices: {}, fetchedAt: 0, stale: false }

  const cached = readCache()
  const now = Date.now()
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    const hit = subset(cached.prices, unique)
    if (Object.keys(hit).length === unique.length) {
      return { prices: hit, fetchedAt: cached.fetchedAt, stale: false }
    }
  }

  try {
    const endpoint = new URL('https://api.coingecko.com/api/v3/simple/price')
    endpoint.searchParams.set('ids', unique.join(','))
    endpoint.searchParams.set('vs_currencies', 'usd')
    endpoint.searchParams.set('include_24hr_change', 'true')
    const response = await fetch(endpoint.toString(), {
      signal,
      headers: { accept: 'application/json' },
      cache: 'no-store',
    })
    if (!response.ok) throw new Error(`Price service returned ${response.status}.`)
    const payload: unknown = await response.json()
    const fresh = parsePricePayload(payload)
    if (Object.keys(fresh).length === 0) throw new Error('No prices returned.')
    const merged = { ...(cached?.prices ?? {}), ...fresh }
    writeCache(merged, now)
    return { prices: subset(merged, unique), fetchedAt: now, stale: false }
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    if (cached) {
      return {
        prices: subset(cached.prices, unique),
        fetchedAt: cached.fetchedAt,
        stale: true,
      }
    }
    return { prices: {}, fetchedAt: 0, stale: true }
  }
}
