import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { formatPercent, formatUsd } from '../../lib/format'
import {
  fetchGlobal,
  fetchSentiment,
  fetchTrending,
  type MarketGlobal,
  type Sentiment,
  type TrendingCoin,
} from '../../lib/market'

/** Sentiment gauge, market totals and trending coins. Each part fails alone. */
export function MarketPulse() {
  const [sentiment, setSentiment] = useState<Sentiment | null>(null)
  const [global, setGlobal] = useState<MarketGlobal | null>(null)
  const [trending, setTrending] = useState<TrendingCoin[]>([])

  useEffect(() => {
    const controller = new AbortController()
    fetchSentiment(controller.signal).then(setSentiment).catch(() => {})
    fetchGlobal(controller.signal).then(setGlobal).catch(() => {})
    fetchTrending(controller.signal).then(setTrending).catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <div className="l-pulse">
      <section className="v-card l-pulse__card">
        <h2>Sentiment</h2>
        <svg viewBox="0 0 120 70" className="l-gauge" role="img" aria-label={sentiment ? `Fear and greed ${sentiment.value}: ${sentiment.label}` : 'Sentiment unavailable'}>
          <path d="M12 62 A48 48 0 0 1 108 62" className="l-gauge__track" />
          {sentiment ? (
            <motion.path
              d="M12 62 A48 48 0 0 1 108 62"
              className="l-gauge__value"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: sentiment.value / 100 }}
              transition={{ duration: 0.8 }}
            />
          ) : null}
          <text x="60" y="54" textAnchor="middle">{sentiment?.value ?? '—'}</text>
        </svg>
        <p className="l-note">{sentiment ? `${sentiment.label} · alternative.me` : 'Unavailable'}</p>
      </section>

      <section className="v-card l-pulse__card">
        <h2>Market</h2>
        <dl className="l-stats">
          <div>
            <dt>Market cap</dt>
            <dd>
              {formatUsd(global?.marketCap, { compact: true })}
              {global?.marketCapChange24h != null ? (
                <small className={global.marketCapChange24h >= 0 ? 'v-up' : 'v-down'}> {formatPercent(global.marketCapChange24h)}</small>
              ) : null}
            </dd>
          </div>
          <div>
            <dt>24h volume</dt>
            <dd>{formatUsd(global?.volume, { compact: true })}</dd>
          </div>
          <div>
            <dt>BTC share</dt>
            <dd>{global?.btcDominance != null ? `${global.btcDominance.toFixed(1)}%` : '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="v-card l-pulse__card">
        <h2>Trending</h2>
        {trending.length === 0 ? <p className="l-note">Unavailable</p> : null}
        <ol className="l-trending">
          {trending.slice(0, 5).map((coin) => (
            <li key={coin.id}>
              <strong>
                {coin.image ? <img src={coin.image} alt="" width={16} height={16} referrerPolicy="no-referrer" /> : null}
                {coin.symbol}
              </strong>
              <span>{coin.name}</span>
              <small>{coin.rank ? `#${coin.rank}` : ''}</small>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
