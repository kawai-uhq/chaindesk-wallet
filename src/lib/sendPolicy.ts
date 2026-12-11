import type { AppChain } from './chains'

/**
 * v1 is deliberately testnet-only for writes. Mainnet networks can be added to
 * the selector and read, but the send guard below cannot be bypassed from the UI.
 * Flip this only after the full security checklist (audit, CSP review, threat
 * model) is complete.
 */
export const MAINNET_SENDS_ENABLED = false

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
