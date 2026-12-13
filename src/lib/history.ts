/** Pure filtering and paging for the transaction history. */

export interface HistoryItem {
  createdAt: number
  assetId: string
  status: 'pending' | 'confirmed' | 'failed'
  kind?: 'send' | 'swap'
}

export interface HistoryFilter {
  days: number | 'all'
  kind: 'all' | 'send' | 'swap'
  assetId: string
  status: 'all' | HistoryItem['status']
}

export const EMPTY_FILTER: HistoryFilter = { days: 'all', kind: 'all', assetId: 'all', status: 'all' }

export function filterHistory<T extends HistoryItem>(items: T[], filter: HistoryFilter, now = Date.now()): T[] {
  const since = filter.days === 'all' ? 0 : now - filter.days * 86_400_000
  return items.filter(
    (item) =>
      item.createdAt >= since &&
      (filter.kind === 'all' || (item.kind ?? 'send') === filter.kind) &&
      (filter.assetId === 'all' || item.assetId === filter.assetId) &&
      (filter.status === 'all' || item.status === filter.status),
  )
}

export function paginate<T>(items: T[], page: number, size: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(Math.max(1, page), pages)
  return { items: items.slice((current - 1) * size, current * size), page: current, pages }
}
