import { describe, expect, it } from 'vitest'
import { holdingsSeries, imageUrl, movers, parseMarketCoins, parseSentiment } from './market'

const coin = (id: string, change: number) => ({
  id, symbol: id, name: id, current_price: 1, price_change_percentage_24h: change,
})

describe('market data', () => {
  it('drops malformed rows', () => {
    expect(parseMarketCoins([coin('btc', 1), { id: 'x' }, null])).toHaveLength(1)
    expect(parseMarketCoins({ error: 'rate limited' })).toEqual([])
  })

  it('separates gainers from losers', () => {
    const result = movers(parseMarketCoins([coin('a', 5), coin('b', -9), coin('c', -1), coin('d', 2)]))
    expect(result.gainers.map((c) => c.id)).toEqual(['a', 'd'])
    expect(result.losers.map((c) => c.id)).toEqual(['b', 'c'])
  })

  it('aligns holdings on the newest price', () => {
    expect(holdingsSeries([{ amount: 2, prices: [1, 2, 3] }, { amount: 1, prices: [10, 20] }])).toEqual([14, 26])
    expect(holdingsSeries([{ amount: 0, prices: [1, 2] }])).toEqual([])
  })

  it('rejects an out-of-range sentiment value', () => {
    expect(parseSentiment({ data: [{ value: '42', value_classification: 'Fear' }] })).toEqual({ value: 42, label: 'Fear' })
    expect(parseSentiment({ data: [{ value: '420', value_classification: 'x' }] })).toBeNull()
  })

  it('only accepts logo addresses on CoinGecko image hosts', () => {
    expect(imageUrl('https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png')).toEqual(
      'https://coin-images.coingecko.com/coins/images/1/small/bitcoin.png',
    )
    expect([imageUrl('https://evil.example/x.png')]).toEqual([undefined])
  })
})
