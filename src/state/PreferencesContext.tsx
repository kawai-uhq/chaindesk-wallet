import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  CHAIN_BY_KEY,
  DEFAULT_CHAIN_KEY,
  isChainKey,
  type AppChain,
  type ChainKey,
} from '../lib/chains'
import { loadNetworkKey, loadTheme, saveNetworkKey, saveTheme } from '../lib/storage'
import { getDefaultTheme, type ThemeId } from '../lib/themes'

const THEME_COLORS: Record<ThemeId, string> = {
  neon: '#070b14',
  arctic: '#f4f7fb',
  terminal: '#050a06',
  candy: '#1d1130',
  christmas: '#07130f',
}

interface PreferencesValue {
  theme: ThemeId
  setTheme: (theme: ThemeId) => void
  networkKey: ChainKey
  setNetworkKey: (key: ChainKey) => void
  chain: AppChain
}

const PreferencesContext = createContext<PreferencesValue | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => loadTheme() ?? getDefaultTheme())
  const [networkKey, setNetworkKeyState] = useState<ChainKey>(
    () => loadNetworkKey() ?? DEFAULT_CHAIN_KEY,
  )

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next)
    saveTheme(next)
  }, [])

  const setNetworkKey = useCallback((next: ChainKey) => {
    if (!isChainKey(next)) return
    setNetworkKeyState(next)
    saveNetworkKey(next)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', THEME_COLORS[theme])
  }, [theme])

  const value = useMemo<PreferencesValue>(
    () => ({
      theme,
      setTheme,
      networkKey,
      setNetworkKey,
      chain: CHAIN_BY_KEY[networkKey],
    }),
    [theme, setTheme, networkKey, setNetworkKey],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): PreferencesValue {
  const context = useContext(PreferencesContext)
  if (!context) throw new Error('usePreferences must be used inside PreferencesProvider')
  return context
}
