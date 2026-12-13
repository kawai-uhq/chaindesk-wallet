import { Connection } from '@solana/web3.js'

/**
 * Public Solana RPCs often refuse or rate-limit browser requests, so each
 * request moves on to the next endpoint when one answers with an HTTP error.
 */
const ENDPOINTS = [
  'https://solana-rpc.publicnode.com',
  'https://api.mainnet-beta.solana.com',
]

const fallbackFetch: typeof fetch = async (_input, init) => {
  let failure: unknown = new Error('No Solana RPC is reachable.')
  let lastResponse: Response | null = null
  for (const url of ENDPOINTS) {
    try {
      const response = await fetch(url, init)
      if (response.ok) return response
      lastResponse = response
    } catch (cause) {
      failure = cause
    }
  }
  if (lastResponse) return lastResponse
  throw failure
}

export function solanaConnection(): Connection {
  return new Connection(ENDPOINTS[0], {
    commitment: 'confirmed',
    fetch: fallbackFetch,
  })
}
