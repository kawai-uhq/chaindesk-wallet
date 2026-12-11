import type { ReactNode } from 'react'
import { Link } from '../router'
import { usePreferences } from '../state/PreferencesContext'
import { ConnectButton } from '../components/ConnectButton'
import { NetworkSwitcher } from '../components/NetworkSwitcher'
import { ThemeSwitcher } from '../components/ThemeSwitcher'
import {
  IconActivity,
  IconGrid,
  IconReceive,
  IconSend,
  IconSettings,
  LogoMark,
} from '../components/Icons'
import type { Route, RouteName } from '../router'

const NAV: { name: RouteName; to: string; label: string; icon: typeof IconGrid }[] = [
  { name: 'overview', to: '/app', label: 'Overview', icon: IconGrid },
  { name: 'send', to: '/app/send', label: 'Send', icon: IconSend },
  { name: 'receive', to: '/app/receive', label: 'Receive', icon: IconReceive },
  { name: 'activity', to: '/app/activity', label: 'Activity', icon: IconActivity },
  { name: 'settings', to: '/app/settings', label: 'Settings', icon: IconSettings },
]

export function AppLayout({ route, children }: { route: Route; children: ReactNode }) {
  const { chain } = usePreferences()

  return (
    <div className="app-shell">
      <button
        type="button"
        className="skip-link"
        onClick={() => document.getElementById('main')?.focus()}
      >
        Skip to content
      </button>
      <aside className="app-sidebar">
        <Link to="/" className="brand" aria-label="ChainDesk home">
          <LogoMark size={34} />
          <span className="brand__text">
            <strong>ChainDesk</strong>
            <small>multichain desk</small>
          </span>
        </Link>

        <nav className="app-nav" aria-label="Main navigation">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.name}
                to={item.to}
                className={`app-nav__link ${route.name === item.name ? 'is-active' : ''}`.trim()}
                aria-current={route.name === item.name ? 'page' : undefined}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="app-sidebar__foot">
          <div className="sidebar-card">
            <span className="sidebar-card__eyebrow">Security model</span>
            <strong>Keys stay in your wallet</strong>
            <p>ChainDesk never has a seed-phrase input. It only reads addresses and asks your wallet to sign.</p>
            <Link to="/" className="text-link">
              Read the model
            </Link>
          </div>
          <span className="app-version">v0.1.0 · testnet build</span>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-topbar__left">
            <Link to="/" className="brand brand--mobile" aria-label="ChainDesk home">
              <LogoMark size={28} />
              <span className="brand__text">
                <strong>ChainDesk</strong>
              </span>
            </Link>
            <NetworkSwitcher showLabel />
          </div>
          <div className="app-topbar__right">
            <ThemeSwitcher compact />
            <ConnectButton compact />
          </div>
        </header>

        <div className={`network-notice ${chain.testnet ? 'network-notice--testnet' : 'network-notice--readonly'}`} role="note">
          <span className="network-notice__dot" style={{ background: chain.color }} />
          <span>
            <strong>{chain.name}</strong>
            <span className="network-notice__sep">·</span>
            {chain.testnet
              ? 'Testnet assets have no real value.'
              : 'Mainnet is read-only in v1 — sending disabled.'}
          </span>
          {chain.testnet && chain.faucetUrl ? (
            <a
              className="network-notice__link"
              href={chain.faucetUrl}
              target="_blank"
              rel="noreferrer noopener"
            >
              Get test funds
            </a>
          ) : null}
        </div>

        <main id="main" className="app-content" tabIndex={-1}>
          {children}
        </main>

        <nav className="mobile-nav" aria-label="Mobile navigation">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.name}
                to={item.to}
                className={`mobile-nav__link ${route.name === item.name ? 'is-active' : ''}`.trim()}
                aria-current={route.name === item.name ? 'page' : undefined}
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

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p className="page-header__description">{description}</p> : null}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </header>
  )
}
