import { MotionConfig } from 'motion/react'
import { LogoMark } from './components/Icons'
import { Spinner } from './components/Spinner'
import { VaultLayout } from './components/vault/VaultLayout'
import { OnboardingPage } from './pages/vault/Onboarding'
import { UnlockPage } from './pages/vault/Unlock'
import { PortfolioPage } from './pages/vault/Portfolio'
import { MarketsPage } from './pages/vault/Markets'
import { WalletPage } from './pages/vault/Wallet'
import { SwapPage } from './pages/vault/Swap'
import { AssetDetailPage } from './pages/vault/AssetDetail'
import { SendPage } from './pages/vault/Send'
import { ReceivePage } from './pages/vault/Receive'
import { ActivityPage } from './pages/vault/Activity'
import { SettingsPage } from './pages/vault/Settings'
import { ActivityProvider } from './state/ActivityContext'
import { PortfolioProvider } from './state/PortfolioContext'
import { PreferencesProvider } from './state/PreferencesContext'
import { ToastProvider } from './state/ToastContext'
import { VaultProvider, useVault } from './state/VaultContext'
import { Link, useVaultRoute, type VaultRoute } from './vault/router'

function NotFoundPage() {
  return (
    <div className="v-page">
      <div className="v-empty v-empty--page">
        <span className="v-empty__icon">404</span>
        <h1>Page not found</h1>
        <p>The route you opened does not exist in this wallet.</p>
        <Link to="/app" className="btn btn--primary">Back to overview</Link>
      </div>
    </div>
  )
}

function pageForRoute(route: VaultRoute) {
  switch (route.name) {
    case 'portfolio':
      return <PortfolioPage />
    case 'wallet':
      return <WalletPage />
    case 'swap':
      return <SwapPage />
    case 'markets':
      return <MarketsPage />
    case 'asset':
      return <AssetDetailPage route={route} />
    case 'send':
      return <SendPage route={route} />
    case 'receive':
      return <ReceivePage route={route} />
    case 'activity':
      return <ActivityPage />
    case 'settings':
      return <SettingsPage />
    default:
      return <NotFoundPage />
  }
}

function VaultShell() {
  const { status } = useVault()
  const route = useVaultRoute()

  if (status === 'loading') {
    return (
      <div className="v-boot" role="status" aria-live="polite">
        <span className="v-boot__mark">
          <span className="v-brand__mark v-brand__mark--boot"><LogoMark size={48} /></span>
        </span>
        <Spinner label="Opening encrypted vault" />
        <p>Opening your encrypted vault…</p>
      </div>
    )
  }

  if (status === 'unconfigured') {
    return <OnboardingPage />
  }

  if (status === 'locked') {
    return <UnlockPage />
  }

  return <VaultLayout route={route}>{pageForRoute(route)}</VaultLayout>
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PreferencesProvider>
        <ToastProvider>
          <VaultProvider>
            <PortfolioProvider>
              <ActivityProvider>
                <VaultShell />
              </ActivityProvider>
            </PortfolioProvider>
          </VaultProvider>
        </ToastProvider>
      </PreferencesProvider>
    </MotionConfig>
  )
}
