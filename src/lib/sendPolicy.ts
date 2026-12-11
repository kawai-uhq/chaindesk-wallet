import type { AppChain } from './chains'

/**
 * Sending is enabled on mainnet and testnet. Mainnet transactions are always
 * signed locally: by the encrypted vault in the primary wallet flow, or by the
 * user's connected extension in the legacy external-wallet flow. The vault UI
 * still requires a first-send acknowledgement before broadcasting.
 */
export const MAINNET_SENDS_ENABLED = true

export function canSend(chain: AppChain): boolean {
  return chain.testnet || MAINNET_SENDS_ENABLED
}

export function sendDisabledReason(chain: AppChain): string | null {
  if (canSend(chain)) return null
  return `${chain.name} is read-only in ChainDesk v1. Switch to a testnet network to send a transaction.`
}

export function assertSendEnabled(chain: AppChain): void {
  if (!canSend(chain)) {
    throw new Error(sendDisabledReason(chain) ?? 'Sending is disabled on this network.')
  }
}
