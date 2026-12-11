import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ConnectModal } from '../components/ConnectModal'

interface WalletUiValue {
  isConnectOpen: boolean
  openConnect: () => void
  closeConnect: () => void
}

const WalletUiContext = createContext<WalletUiValue | null>(null)

export function WalletUiProvider({ children }: { children: ReactNode }) {
  const [isConnectOpen, setConnectOpen] = useState(false)
  const openConnect = useCallback(() => setConnectOpen(true), [])
  const closeConnect = useCallback(() => setConnectOpen(false), [])

  const value = useMemo(
    () => ({ isConnectOpen, openConnect, closeConnect }),
    [isConnectOpen, openConnect, closeConnect],
  )

  return (
    <WalletUiContext.Provider value={value}>
      {children}
      <ConnectModal />
    </WalletUiContext.Provider>
  )
}

export function useWalletUi(): WalletUiValue {
  const context = useContext(WalletUiContext)
  if (!context) throw new Error('useWalletUi must be used inside WalletUiProvider')
  return context
}
