import type { ReactNode } from 'react'
import {
  IconActivity,
  IconEye,
  IconEyeOff,
  IconLock,
  IconReceive,
  IconRefresh,
  IconSend,
  IconSettings,
  IconWallet,
  LogoMark,
} from '../Icons'
import { ThemeSwitcher } from '../ThemeSwitcher'
import { usePortfolio } from '../../state/PortfolioContext'
import { useVault } from '../../state/VaultContext'
import {
  Link,
  type VaultRoute,
  type VaultRouteName,
} from '../../vault/router'

const NAV: { name: VaultRouteName; to: string; label: string; icon: typeof IconWallet }[] = [
  { name: 'portfolio', to: '/app', label: 'Portfolio', icon: IconWallet },
  { name: 'send', to: '/app/send', label: 'Send', icon: IconSend },
  { name: 'receive', to: '/app/receive', label: 'Receive', icon: IconReceive },
  { name: 'activity', to: '/app/activity', label: 'Activity', icon: IconActivity },
  { name: 'settings', to: '/app/settings', label: 'Settings', icon: IconSettings },
]

function pageTitle(route: VaultRoute): string {
  switch (route.name) {
    case 'portfolio':
      return 'Portfolio'
    case 'asset':
      return 'Asset'
    case 'send':
      return 'Send'
    case 'receive':
      return 'Receive'
    case 'activity':
      return 'Activity'
    case 'settings':
      return 'Settings'
    default:
      return 'Not found'
  }
}

export function VaultLayout({ route, children }: { route: VaultRoute; children: ReactNode }) {
  const { lock, settings, updateSettings } = useVault()
  const { refresh, refreshing, errors } = usePortfolio()
  const errorCount = Object.keys(errors).length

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
            <LogoMark size={34} />
          </span>
          <span className="v-brand__text">
            <strong>ChainDesk</strong>
            <small>self-custody wallet</small>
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
                <span className="v-nav__icon">
                  <Icon size={19} />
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
            <p>Keys live only in this browser. Lock the wallet before leaving your device.</p>
            <button type="button" className="v-vault-card__lock" onClick={lock}>
              <IconLock size={15} />
              Lock wallet
            </button>
          </div>
          <Link to="/app/settings" className="v-sidebar__hint">
            <IconSettings size={14} /> Security &amp; backups
          </Link>
          <span className="v-version">ChainDesk v0.2.0 · mainnet</span>
        </div>
      </aside>

      <div className="v-main">
        <header className="v-topbar">
          <div className="v-topbar__left">
            <Link to="/app" className="v-brand v-brand--mobile" aria-label="ChainDesk portfolio">
              <LogoMark size={28} />
            </Link>
            <span className="v-topbar__title">{pageTitle(route)}</span>
            <span className="v-network-pill" title="Real mainnet assets">
              <i />
              Mainnet
            </span>
          </div>
          <div className="v-topbar__right">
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
              {settings.hideBalances ? <IconEyeOff size={18} /> : <IconEye size={18} />}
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
                <IconRefresh size={18} />
              </span>
            </button>
            <ThemeSwitcher compact />
            <button type="button" className="v-lock-btn" onClick={lock}>
              <IconLock size={15} />
              <span>Lock</span>
            </button>
          </div>
        </header>

        <main id="main" className="v-content" tabIndex={-1}>
          {children}
        </main>

        <nav className="v-mobile-nav" aria-label="Mobile navigation">
          {NAV.map((item) => {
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
