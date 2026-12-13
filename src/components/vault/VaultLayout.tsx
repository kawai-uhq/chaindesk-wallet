import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
  IconWallet,
  LogoMark,
} from '../Icons'
import { LayoutToggle } from './LayoutToggle'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import { VAULT_CHAINS } from '../../lib/vaultChains'
import {
  Link,
  type VaultRoute,
  type VaultRouteName,
} from '../../vault/router'

const NAV: { name: VaultRouteName; to: string; label: string; icon: typeof IconWallet }[] = [
  { name: 'portfolio', to: '/app', label: 'Overview', icon: IconGrid },
  { name: 'wallet', to: '/app/wallet', label: 'Wallet', icon: IconWallet },
  { name: 'markets', to: '/app/markets', label: 'Market', icon: IconTrending },
  { name: 'swap', to: '/app/swap', label: 'Swap', icon: IconSwap },
  { name: 'send', to: '/app/send', label: 'Send', icon: IconSend },
  { name: 'receive', to: '/app/receive', label: 'Receive', icon: IconReceive },
  { name: 'activity', to: '/app/activity', label: 'Activity', icon: IconActivity },
  { name: 'settings', to: '/app/settings', label: 'Settings', icon: IconSettings },
]

/** The phone bar holds six; Send and Receive are buttons on Overview and Wallet. */
const MOBILE_NAV = NAV.filter((item) => item.name !== 'send' && item.name !== 'receive')

export function VaultLayout({ route, children }: { route: VaultRoute; children: ReactNode }) {
  const { lock, settings, updateSettings } = useVault()
  const { refresh, refreshing, errors } = usePortfolio()
  const errorCount = Object.keys(errors).length
  const autoLock =
    settings.autoLockMinutes === 0
      ? 'Auto-lock is off'
      : `Auto-locks after ${settings.autoLockMinutes} min`

  return (
    <div className="v-shell">
      <button
        type="button"
        className="skip-link"
        onClick={() => document.getElementById('main')?.focus()}
      >
        Skip to content
      </button>

      <aside className="v-sidebar">
        <Link to="/app" className="v-brand" aria-label="ChainDesk portfolio">
          <span className="v-brand__mark">
            <LogoMark size={30} />
          </span>
          <span className="v-brand__text">
            <strong>ChainDesk</strong>
            <small>Multichain wallet</small>
          </span>
        </Link>

        <nav className="v-nav" aria-label="Main navigation">
          <span className="v-nav__label">Wallet</span>
          {NAV.map((item) => {
            const Icon = item.icon
            const active =
              route.name === item.name ||
              (route.name === 'asset' && item.name === 'portfolio')
            return (
              <Link
                key={item.name}
                to={item.to}
                className={`v-nav__link ${active ? 'is-active' : ''}`.trim()}
                aria-current={active ? 'page' : undefined}
              >
                {active ? (
                  <motion.span
                    layoutId="v-nav-active"
                    className="v-nav__active"
                    transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="v-nav__icon">
                  <Icon size={18} />
                </span>
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="v-sidebar__foot">
          <div className="v-vault-card">
            <span className="v-vault-card__status">
              <i />
              Vault unlocked
            </span>
            <span className="v-vault-card__meta">{autoLock}</span>
            <button type="button" className="v-vault-card__lock" onClick={lock}>
              <IconLock size={14} />
              Lock wallet
            </button>
          </div>
          <Link to="/app/settings" className="v-sidebar__hint">
            <IconSettings size={14} /> Security &amp; backups
          </Link>
          <span className="v-version">v0.2.0 · Mainnet</span>
        </div>
      </aside>

      <div className="v-main">
        <header className="v-topbar">
          <div className="v-topbar__left">
            <Link to="/app" className="v-brand v-brand--mobile" aria-label="ChainDesk portfolio">
              <LogoMark size={26} />
            </Link>
            <span className="v-network-pill" title="Real mainnet assets">
              <i />
              Mainnet
            </span>
            <span className="v-topbar__context">
              {VAULT_CHAINS.length} networks · keys on device
            </span>
          </div>
          <div className="v-topbar__right">
            <span className="l-topbar-toggle">
              <LayoutToggle />
            </span>
            {errorCount > 0 ? (
              <button
                type="button"
                className="v-topbar__notice"
                onClick={() => void refresh()}
                title="Some balances could not load. Tap to retry."
              >
                <span>{errorCount} balance issue{errorCount === 1 ? '' : 's'}</span>
              </button>
            ) : null}
            <button
              type="button"
              className="icon-btn"
              aria-label={settings.hideBalances ? 'Show balances' : 'Hide balances'}
              title={settings.hideBalances ? 'Show balances' : 'Hide balances'}
              onClick={() => updateSettings({ hideBalances: !settings.hideBalances })}
            >
              {settings.hideBalances ? <IconEyeOff size={17} /> : <IconEye size={17} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Refresh balances"
              title="Refresh balances"
              onClick={() => void refresh()}
              disabled={refreshing}
            >
              <span className={refreshing ? 'v-spin' : ''}>
                <IconRefresh size={17} />
              </span>
            </button>
            <button type="button" className="v-lock-btn" onClick={lock}>
              <IconLock size={14} />
              <span>Lock</span>
            </button>
          </div>
        </header>

        <main id="main" className="v-content" tabIndex={-1}>
          {route.name === 'portfolio' ? (
            <div className="l-page-toggle">
              <LayoutToggle />
            </div>
          ) : null}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route.path || 'app'}
              className="v-route"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        <nav className="v-mobile-nav" aria-label="Mobile navigation">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon
            const active =
              route.name === item.name ||
              (route.name === 'asset' && item.name === 'portfolio')
            return (
              <Link
                key={item.name}
                to={item.to}
                className={`v-mobile-nav__link ${active ? 'is-active' : ''}`.trim()}
                aria-current={active ? 'page' : undefined}
              >
                {active ? (
                  <motion.span
                    layoutId="v-mobile-nav-active"
                    className="v-mobile-nav__active"
                    transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                    aria-hidden="true"
                  />
                ) : null}
                <Icon size={20} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
