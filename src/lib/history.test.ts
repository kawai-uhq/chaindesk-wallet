import { describe, expect, it } from 'vitest'
import { EMPTY_FILTER, filterHistory, paginate, type HistoryItem } from './history'

const now = 100 * 86_400_000
const items: HistoryItem[] = [
  { createdAt: now, assetId: 'btc', status: 'pending' },
  { createdAt: now - 10 * 86_400_000, assetId: 'sol', status: 'confirmed', kind: 'swap' },
]

describe('history', () => {
  it('filters by period, type, asset and status', () => {
    expect(filterHistory(items, EMPTY_FILTER, now)).toHaveLength(2)
    expect(filterHistory(items, { ...EMPTY_FILTER, days: 7 }, now)).toEqual([items[0]])
    expect(filterHistory(items, { ...EMPTY_FILTER, kind: 'swap' }, now)).toEqual([items[1]])
    expect(filterHistory(items, { ...EMPTY_FILTER, kind: 'send' }, now)).toEqual([items[0]])
    expect(filterHistory(items, { ...EMPTY_FILTER, assetId: 'sol', status: 'pending' }, now)).toEqual([])
  })

  it('pages and clamps the page number', () => {
    expect(paginate([1, 2, 3], 9, 2)).toEqual({ items: [3], page: 2, pages: 2 })
    expect(paginate([], 1, 10)).toEqual({ items: [], page: 1, pages: 1 })
  })
})
