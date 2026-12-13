import { useEffect, useState } from 'react'
import { Sparkline } from './Sparkline'
import { ASSETS } from '../../lib/assets'
import { formatPercent, formatUsd } from '../../lib/format'
import { paginate } from '../../lib/history'
import { fetchTopCoins, movers, type MarketCoin } from '../../lib/market'
import { Link, assetPath } from '../../vault/router'

const PAGE_SIZE = 20

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="l-note">—</span>
  return <span className={value >= 0 ? 'v-up' : 'v-down'}>{formatPercent(value)}</span>
}

function CoinName({ coin }: { coin: MarketCoin }) {
  const asset = ASSETS.find((item) => item.coingeckoId === coin.id)
  const label = (
    <>
      {coin.image ? <img src={coin.image} alt="" width={20} height={20} loading="lazy" referrerPolicy="no-referrer" /> : null}
      <strong>{coin.symbol}</strong>
      <small>{coin.name}</small>
    </>
  )
  // Only coins the wallet supports open an asset page.
  return asset ? (
    <Link to={assetPath(asset.id)} className="l-coin is-supported">
      {label}
    </Link>
  ) : (
    <span className="l-coin">{label}</span>
  )
}

export function TopTokens() {
  const [coins, setCoins] = useState<MarketCoin[]>([])
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  useEffect(() => {
    const controller = new AbortController()
    fetchTopCoins(controller.signal)
      .then(setCoins)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Market data failed to load.')
      })
    return () => controller.abort()
  }, [])

  const { gainers, losers } = movers(coins)
  const view = paginate(coins, page, PAGE_SIZE)

  if (coins.length === 0) {
    return <section className="v-card l-note l-pad">{error ?? 'Loading market data…'}</section>
  }

  return (
    <>
      <div className="l-movers">
        {[
          { title: 'Top gainers', list: gainers },
          { title: 'Top losers', list: losers },
        ].map((group) => (
          <section className="v-card l-pad" key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.list.map((coin) => (
                <li key={coin.id}>
                  <CoinName coin={coin} />
                  <span>{formatUsd(coin.price)}</span>
                  <Change value={coin.change24h} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="v-card l-table">
        <header className="v-card__header">
          <div>
            <h2>Top tokens</h2>
            <p>By market cap · CoinGecko</p>
          </div>
        </header>
        <div className="l-table__scroll">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Token</th>
                <th>Price</th>
                <th>1h</th>
                <th>24h</th>
                <th>7d</th>
                <th>Market cap</th>
                <th>Volume</th>
                <th>Last 7 days</th>
              </tr>
            </thead>
            <tbody>
              {view.items.map((coin) => (
                <tr key={coin.id}>
                  <td>{coin.rank ?? '—'}</td>
                  <td><CoinName coin={coin} /></td>
                  <td>{formatUsd(coin.price)}</td>
                  <td><Change value={coin.change1h} /></td>
                  <td><Change value={coin.change24h} /></td>
                  <td><Change value={coin.change7d} /></td>
                  <td>{formatUsd(coin.marketCap, { compact: true })}</td>
                  <td>{formatUsd(coin.volume, { compact: true })}</td>
                  <td><Sparkline values={coin.spark} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav className="l-pager" aria-label="Token pages">
          <button type="button" className="btn btn--ghost btn--sm" disabled={view.page === 1} onClick={() => setPage(view.page - 1)}>
            Previous
          </button>
          <span>
            {view.page} / {view.pages}
          </span>
          <button type="button" className="btn btn--ghost btn--sm" disabled={view.page === view.pages} onClick={() => setPage(view.page + 1)}>
            Next
          </button>
        </nav>
      </section>
    </>
  )
}
