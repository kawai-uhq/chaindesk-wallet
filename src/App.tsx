import { AppLayout } from './components/AppLayout'
import { ThemeEffects } from './components/ThemeEffects'
import { useRoute, type Route } from './router'
import { ActivityPage } from './pages/Activity'
import { LandingPage } from './pages/Landing'
import { NotFoundPage } from './pages/NotFound'
import { OverviewPage } from './pages/Overview'
import { ReceivePage } from './pages/Receive'
import { SendPage } from './pages/Send'
import { SettingsPage } from './pages/Settings'
import { AppDataProvider } from './state/AppDataContext'
import { PreferencesProvider } from './state/PreferencesContext'
import { RefreshProvider } from './state/RefreshContext'
import { ToastProvider } from './state/ToastContext'
import { EvmProvider } from './wallet/EvmProvider'
import { SolanaProvider } from './wallet/SolanaProvider'
import { WalletUiProvider } from './wallet/WalletUiContext'

function pageForRoute(route: Route) {
  switch (route.name) {
    case 'overview':
      return <OverviewPage />
    case 'send':
      return <SendPage />
    case 'receive':
      return <ReceivePage />
    case 'activity':
      return <ActivityPage />
    case 'settings':
      return <SettingsPage />
    default:
      return <NotFoundPage />
  }
}

function Shell() {
  const route = useRoute()

  if (route.name === 'landing') {
    return <LandingPage />
  }

  return <AppLayout route={route}>{pageForRoute(route)}</AppLayout>
}

export default function App() {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <EvmProvider>
          <SolanaProvider>
            <RefreshProvider>
              <AppDataProvider>
                <WalletUiProvider>
                  <ThemeEffects />
                  <Shell />
                </WalletUiProvider>
              </AppDataProvider>
            </RefreshProvider>
          </SolanaProvider>
        </EvmProvider>
      </ToastProvider>
    </PreferencesProvider>
  )
}
