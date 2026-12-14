import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  IconActivity,
  IconEye,
  IconEyeOff,
  IconGrid,
  IconLock,
  IconReceive,
  IconRefresh,
  IconSend,
  IconSettings,
  IconSwap,
  IconTrending,
  LogoMark,
} from '../Icons'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { Link, type VaultRoute, type VaultRouteName } from '../../vault/router'

interface NavItem {
  name: VaultRouteName
  to: string
  label: string
  icon: typeof IconGrid
}

const HOME: NavItem = { name: 'portfolio', to: '/app', label: 'Home', icon: IconGrid }
const MARKET: NavItem = { name: 'markets', to: '/app/markets', label: 'Market', icon: IconTrending }
const SWAP: NavItem = { name: 'swap', to: '/app/swap', label: 'Swap', icon: IconSwap }
const SEND: NavItem = { name: 'send', to: '/app/send', label: 'Send', icon: IconSend }
const RECEIVE: NavItem = { name: 'receive', to: '/app/receive', label: 'Receive', icon: IconReceive }
const ACTIVITY: NavItem = { name: 'activity', to: '/app/activity', label: 'Activity', icon: IconActivity }
const SETTINGS: NavItem = { name: 'settings', to: '/app/settings', label: 'Settings', icon: IconSettings }

const RAIL = [HOME, SEND, RECEIVE, SWAP, MARKET, ACTIVITY, SETTINGS]
/** Five thumb targets with Swap in the middle; Send and Receive live on Home. */
const TABS = [HOME, MARKET, SWAP, ACTIVITY, SETTINGS]

/** Asset details and the old wallet address both belong to Home. */
function activeName(name: VaultRoute['name']) {
  return name === 'asset' || name === 'wallet' ? 'portfolio' : name
}

function NavLinks({ items, current, group }: { items: NavItem[]; current: string; group: string }) {
  return items.map((item) => {
    const Icon = item.icon
    const active = current === item.name
    return (
      <Link
        key={item.name}
        to={item.to}
        className={`d-nav ${active ? 'is-active' : ''} ${item.name === 'swap' ? 'd-nav--swap' : ''}`}
        aria-current={active ? 'page' : undefined}
      >
        {active ? <motion.i layoutId={group} className="d-nav__pill" transition={{ type: 'spring', stiffness: 420, damping: 36 }} /> : null}
        <span className="d-nav__icon">
          <Icon size={20} />
        </span>
        <span className="d-nav__label">{item.label}</span>
      </Link>
    )
  })
}

export function VaultLayout({ route, children }: { route: VaultRoute; children: ReactNode }) {
  const { lock, settings, updateSettings } = useVault()
  const { refresh, refreshing } = usePortfolio()
  const current = activeName(route.name)
  const hide = settings.hideBalances

  return (
    <div className="v-shell d-shell">
      <button type="button" className="skip-link" onClick={() => document.getElementById('main')?.focus()}>
        Skip to content
      </button>

      <aside className="d-rail">
        <Link to="/app" className="d-brand">
          <LogoMark size={28} />
          <strong>ChainDesk</strong>
        </Link>
        <nav aria-label="Main navigation">
          <NavLinks items={RAIL} current={current} group="d-rail-pill" />
        </nav>
      </aside>

      <div className="d-main">
        <header className="d-top">
          <Link to="/app" className="d-brand d-brand--phone">
            <LogoMark size={26} />
            <strong>ChainDesk</strong>
          </Link>
          <div className="d-top__actions">
            <button
              type="button"
              className="d-icon"
              aria-label={hide ? 'Show balances' : 'Hide balances'}
              onClick={() => updateSettings({ hideBalances: !hide })}
            >
              {hide ? <IconEyeOff size={18} /> : <IconEye size={18} />}
            </button>
            <button type="button" className="d-icon" aria-label="Refresh balances" onClick={() => void refresh()} disabled={refreshing}>
              <span className={refreshing ? 'v-spin' : ''}>
                <IconRefresh size={18} />
              </span>
            </button>
            <button type="button" className="d-icon" aria-label="Lock wallet" onClick={lock}>
              <IconLock size={18} />
            </button>
          </div>
        </header>

        <main id="main" className="d-content" tabIndex={-1}>
          <motion.div
            key={route.path || 'app'}
            className="v-route"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {children}
          </motion.div>
        </main>

        <nav className="d-tabs" aria-label="Main navigation">
          <NavLinks items={TABS} current={current} group="d-tab-pill" />
        </nav>
      </div>
    </div>
  )
}
