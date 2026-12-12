import { motion } from 'motion/react'
import { IconActivity, IconEye, IconEyeOff, IconReceive, IconSend, IconTrending } from '../Icons'
import { AnimatedNumber } from './AnimatedNumber'
import { formatPercent, formatUsd } from '../../lib/format'
import { Link, receivePath, sendPath } from '../../vault/router'

export interface HeroProps {
  totalUsd: number
  change24h: number | null
  loading: boolean
  hide: boolean
  assetCount: number
  networkCount: number
  slices: { key: string; color: string; share: number; label: string }[]
  onToggleHide: () => void
}

const ACTIONS = [
  { to: sendPath(), label: 'Send', icon: IconSend },
  { to: receivePath(), label: 'Receive', icon: IconReceive },
  { to: '/app/markets', label: 'Markets', icon: IconTrending },
  { to: '/app/activity', label: 'Activity', icon: IconActivity },
]

function Actions() {
  return (
    <motion.div
      className="l-actions"
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } } }}
    >
      {ACTIONS.map(({ to, label, icon: Icon }) => (
        <motion.div
          key={label}
          variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.93 }}
        >
          <Link to={to} className="l-action">
            <span>
              <Icon size={20} />
            </span>
            {label}
          </Link>
        </motion.div>
      ))}
    </motion.div>
  )
}

function Balance({ totalUsd, loading, hide }: HeroProps) {
  return (
    <div className="l-balance">
      {hide ? '••••••' : loading ? '—' : <AnimatedNumber value={totalUsd} format={formatUsd} />}
    </div>
  )
}

function Change({ change24h, hide }: HeroProps) {
  if (change24h === null || hide) return null
  return (
    <span className={`l-change ${change24h >= 0 ? 'v-up' : 'v-down'}`}>
      {formatPercent(change24h)} 24h
    </span>
  )
}

function Eye({ hide, onToggleHide }: HeroProps) {
  return (
    <button
      type="button"
      className="l-eye"
      onClick={onToggleHide}
      aria-label={hide ? 'Show balances' : 'Hide balances'}
    >
      {hide ? <IconEye size={16} /> : <IconEyeOff size={16} />}
    </button>
  )
}

const RADIUS = 104
/** Gap between arcs, as a fraction of the circle. */
const GAP = 0.008

function Ring({ slices, hide }: Pick<HeroProps, 'slices' | 'hide'>) {
  const visible = hide ? [] : slices
  let offset = 0
  return (
    <svg className="l-ring__svg" viewBox="0 0 240 240" aria-hidden="true">
      <circle className="l-ring__track" cx="120" cy="120" r={RADIUS} />
      <g transform="rotate(-90 120 120)">
        {visible.map((slice, index) => {
          const start = offset
          offset += slice.share
          return (
            <motion.circle
              key={slice.key}
              cx="120"
              cy="120"
              r={RADIUS}
              stroke={slice.color}
              className="l-ring__arc"
              initial={{ pathLength: 0, pathOffset: start }}
              animate={{
                pathLength: Math.max(0.001, slice.share - (visible.length > 1 ? GAP : 0)),
                pathOffset: start,
              }}
              transition={{ duration: 0.9, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] }}
            />
          )
        })}
      </g>
    </svg>
  )
}

export function AuroraHero(props: HeroProps) {
  return (
    <section className="l-aurora">
      <motion.div
        className="l-ring"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
      >
        <Ring slices={props.slices} hide={props.hide} />
        <div className="l-ring__center">
          <small>
            Total balance <Eye {...props} />
          </small>
          <Balance {...props} />
          <Change {...props} />
        </div>
      </motion.div>
      <p className="l-summary">
        {props.assetCount} asset{props.assetCount === 1 ? '' : 's'} on {props.networkCount} network
        {props.networkCount === 1 ? '' : 's'}
      </p>
      <Actions />
    </section>
  )
}

export function PocketHero(props: HeroProps) {
  return (
    <section className="l-pocket">
      <motion.div
        className="l-pocket__card"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
      >
        <motion.i
          className="l-pocket__glow"
          aria-hidden="true"
          animate={{ x: [0, 36, 0], y: [0, 18, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        />
        <span className="l-pocket__label">
          Total assets <Eye {...props} />
        </span>
        <Balance {...props} />
        <Change {...props} />
      </motion.div>
      <Actions />
    </section>
  )
}
