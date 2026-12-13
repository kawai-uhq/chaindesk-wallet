import { Connection } from '@solana/web3.js'

/**
 * Public Solana RPCs often refuse or rate-limit browser requests, so each
 * request moves on to the next endpoint when one answers with an HTTP error.
 * A personal endpoint saved in Settings is tried first.
 */
const PUBLIC_ENDPOINTS = [
  'https://solana-rpc.publicnode.com',
  'https://api.mainnet-beta.solana.com',
]
const CUSTOM_KEY = 'chaindesk:solana-rpc'

export function getCustomSolanaRpc(): string {
  try {
    return window.localStorage.getItem(CUSTOM_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Saves an https endpoint, or clears it when empty. */
export function setCustomSolanaRpc(value: string): void {
  const url = value.trim()
  if (url && !/^https:\/\/[^\s]+$/.test(url)) throw new Error('Enter a full https:// address.')
  if (url) window.localStorage.setItem(CUSTOM_KEY, url)
  else window.localStorage.removeItem(CUSTOM_KEY)
}

function endpoints(): string[] {
  const custom = getCustomSolanaRpc()
  return custom ? [custom, ...PUBLIC_ENDPOINTS] : PUBLIC_ENDPOINTS
}

const fallbackFetch: typeof fetch = async (_input, init) => {
  let failure: unknown = new Error('No Solana RPC is reachable.')
  // The first refusal is the informative one: the last public node rejects every browser.
  let firstRefusal: Response | null = null
  for (const url of endpoints()) {
    try {
      const response = await fetch(url, init)
      if (response.ok) return response
      firstRefusal ??= response
    } catch (cause) {
      failure = cause
    }
  }
  if (firstRefusal) return firstRefusal
  throw failure
}

export function solanaConnection(): Connection {
  return new Connection(endpoints()[0] as string, {
    commitment: 'confirmed',
    fetch: fallbackFetch,
  })
}
