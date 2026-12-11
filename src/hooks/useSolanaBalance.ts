import { useEffect, useState } from 'react'
import type { SolanaChainConfig } from '../lib/chains'
import { getSolanaBalance } from '../lib/solana'
import { useRefresh } from '../state/RefreshContext'

interface SolanaBalanceState {
  balance: bigint | undefined
  loading: boolean
  error: string | null
}

export function useSolanaBalance(
  chain: SolanaChainConfig,
  address: string | undefined,
): SolanaBalanceState {
  const { nonce } = useRefresh()
  const [state, setState] = useState<SolanaBalanceState>({
    balance: undefined,
    loading: Boolean(address),
    error: null,
  })

  useEffect(() => {
    if (!address) {
      setState({ balance: undefined, loading: false, error: null })
      return
    }
    let cancelled = false
    setState((current) => ({ ...current, loading: true, error: null }))

    getSolanaBalance(chain, address)
      .then((balance) => {
        if (!cancelled) setState({ balance, loading: false, error: null })
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            balance: undefined,
            loading: false,
            error: 'Could not reach the Solana RPC. Try refreshing.',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [chain, address, nonce])

  return state
}
