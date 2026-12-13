import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import { motion } from 'motion/react'
import { linePath } from './Sparkline'
import { ASSETS } from '../../lib/assets'
import { formatPercent, formatUsd } from '../../lib/format'
import { fetchCoins, fetchHistory, holdingsSeries } from '../../lib/market'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'

const RANGES = [
  { id: '1d', label: '1D' },
  { id: '1w', label: '1W' },
  { id: '1m', label: '1M' },
] as const
type Range = (typeof RANGES)[number]['id']

/** Free price services rate-limit, so only the largest holdings are charted. */
const MAX_COINS = 8
const WIDTH = 600
const HEIGHT = 150

export function BalanceChart() {
  const { balances, prices } = usePortfolio()
  const { settings } = useVault()
  const [range, setRange] = useState<Range>('1d')
  const [series, setSeries] = useState<number[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [hover, setHover] = useState<number | null>(null)

  const holdings = useMemo(() => {
    const amounts = new Map<string, number>()
    for (const asset of ASSETS) {
      const balance = balances[asset.id] ?? 0n
      if (balance === 0n) continue
      amounts.set(asset.coingeckoId, (amounts.get(asset.coingeckoId) ?? 0) + Number(balance) / 10 ** asset.decimals)
    }
    return [...amounts]
      .map(([id, amount]) => ({ id, amount, value: amount * (prices[id]?.usd ?? 0) }))
      .sort((left, right) => right.value - left.value)
      .slice(0, MAX_COINS)
  }, [balances, prices])

  // Refetch only when the holdings themselves change, not on every price tick.
  const key = holdings.map((holding) => `${holding.id}:${holding.amount}`).sort().join('|')

  useEffect(() => {
    if (holdings.length === 0) {
      setSeries([])
      setState('ready')
      return
    }
    const controller = new AbortController()
    setState('loading')
    setHover(null)
    const load = async () => {
      if (range === '1m') {
        const rows: { amount: number; prices: number[] }[] = []
        for (const holding of holdings) {
          const points = await fetchHistory(holding.id, 30, controller.signal)
          rows.push({ amount: holding.amount, prices: points.map((point) => point.price) })
        }
        return holdingsSeries(rows)
      }
      const coins = await fetchCoins(holdings.map((holding) => holding.id), controller.signal)
      return holdingsSeries(
        holdings.map((holding) => {
          const spark = coins.find((coin) => coin.id === holding.id)?.spark ?? []
          return { amount: holding.amount, prices: range === '1d' ? spark.slice(-25) : spark }
        }),
      )
    }
    load()
      .then((next) => {
        if (controller.signal.aborted) return
        setSeries(next)
        setState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('error')
      })
    return () => controller.abort()
  }, [key, range])

  const first = series[0]
  const last = series[series.length - 1]
  const shown = hover === null ? last : series[hover]
  const change = first && shown !== undefined ? ((shown - first) / first) * 100 : null
  const hide = settings.hideBalances
  const path = linePath(series, WIDTH, HEIGHT, 6)

  function onMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    setHover(Math.round(ratio * (series.length - 1)))
  }

  return (
    <section className="v-card l-chart">
      <header className="l-chart__head">
        <div>
          <h2>Value history</h2>
          <p className="l-note">
            {!hide && shown !== undefined ? formatUsd(shown) : hide ? '••••' : '—'}
            {change !== null && !hide ? (
              <span className={change >= 0 ? 'v-up' : 'v-down'}> {formatPercent(change)}</span>
            ) : null}
          </p>
        </div>
        <div className="l-seg" role="group" aria-label="Chart range">
          {RANGES.map((entry) => (
            <button key={entry.id} type="button" className={range === entry.id ? 'is-active' : ''} aria-pressed={range === entry.id} onClick={() => setRange(entry.id)}>
              {entry.label}
            </button>
          ))}
        </div>
      </header>

      {hide ? (
        <p className="l-chart__empty">Balances are hidden.</p>
      ) : path && state === 'ready' ? (
        <svg
          className="l-chart__svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Value of current holdings over ${range}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <motion.path key={`fill-${range}`} d={`${path} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z`} className="l-chart__fill" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
          <motion.path key={range} d={path} className="l-chart__line" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7 }} />
          {hover !== null ? (
            <line className="l-chart__cursor" x1={(hover / (series.length - 1)) * WIDTH} x2={(hover / (series.length - 1)) * WIDTH} y1="0" y2={HEIGHT} />
          ) : null}
        </svg>
      ) : (
        <p className="l-chart__empty">
          {state === 'loading'
            ? 'Loading chart…'
            : state === 'error'
              ? 'The price service is unavailable or busy. Try again in a minute.'
              : 'Receive crypto to see a chart.'}
        </p>
      )}
      <p className="l-chart__caveat">Estimate: your current holdings at past prices, not your past balance.</p>
    </section>
  )
}
