import { useEffect, useSyncExternalStore } from 'react'
import { coingeckoIdsForAssets } from './assets'
import { imageUrl, parseMarketCoins } from './market'

/**
 * Official coin logos. The list for every supported coin is requested at once,
 * so the request says nothing about which coins the user holds.
 */
const KEY = 'chaindesk:coin-icons:v1'
const TTL_MS = 30 * 86_400_000
const RETRY_MS = 60_000

let icons: Record<string, string> = {}
let fetchedAt = 0
let attemptedAt = 0
let restored = false
const listeners = new Set<() => void>()

function restore(): void {
  if (restored) return
  restored = true
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as { at?: number; icons?: Record<string, unknown> } | null
    if (!saved?.icons) return
    for (const [id, value] of Object.entries(saved.icons)) {
      const url = imageUrl(value)
      if (url) icons[id] = url
    }
    fetchedAt = Number(saved.at) || 0
  } catch {
    // Without the cache the logos are simply requested again.
  }
}

async function load(): Promise<void> {
  const now = Date.now()
  if (now - fetchedAt < TTL_MS || now - attemptedAt < RETRY_MS) return
  attemptedAt = now
  try {
    const ids = coingeckoIdsForAssets().join(',')
    const response = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=250&ids=${ids}`)
    if (!response.ok) return
    const next = { ...icons }
    for (const coin of parseMarketCoins(await response.json())) {
      if (coin.image) next[coin.id] = coin.image
    }
    icons = next
    fetchedAt = now
    listeners.forEach((listener) => listener())
    window.localStorage.setItem(KEY, JSON.stringify({ at: now, icons }))
  } catch {
    // The lettered icon stays; a later mount tries again.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useCoinIcon(id: string): string | undefined {
  restore()
  const url = useSyncExternalStore(subscribe, () => icons[id], () => icons[id])
  useEffect(() => {
    void load()
  }, [])
  return url
}
