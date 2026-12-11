import { PublicKey } from '@solana/web3.js'
import { isAddress } from 'viem'
import type { AppChain } from './chains'
import { parseTokenAmount } from './format'

const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/

export function isEvmAddress(value: string): boolean {
  return EVM_ADDRESS_PATTERN.test(value.trim())
}

export function isSolanaAddress(value: string): boolean {
  try {
    // PublicKey accepts base58 strings of the right length.
    new PublicKey(value.trim())
    return true
  } catch {
    return false
  }
}

export function isValidAddressForChain(chain: AppChain, value: string): boolean {
  return chain.kind === 'evm' ? isEvmAddress(value) : isSolanaAddress(value)
}

/**
 * Returns an error message, or null when the recipient is valid.
 * EVM mixed-case addresses must pass EIP-55 checksum validation.
 */
export function validateRecipient(chain: AppChain, value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter a recipient address.'

  if (chain.kind === 'evm') {
    if (!EVM_ADDRESS_PATTERN.test(trimmed)) {
      return 'Enter a valid 0x… EVM address (42 characters).'
    }
    if (!isAddress(trimmed)) {
      return 'That address has an invalid checksum. Copy it again from your wallet.'
    }
    return null
  }

  if (!isSolanaAddress(trimmed)) {
    return 'Enter a valid base58 Solana address.'
  }
  return null
}

export interface AmountValidation {
  value?: bigint
  error?: string
}

export function validateAmount(
  input: string,
  decimals: number,
  balance?: bigint,
): AmountValidation {
  const parsed = parseTokenAmount(input, decimals)
  if (!parsed.ok) return { error: parsed.error }
  if (balance !== undefined && parsed.value > balance) {
    return { error: 'Amount is larger than the available balance.' }
  }
  return { value: parsed.value }
}

/**
 * EVM addresses are case-insensitive hex; Solana addresses are case-sensitive
 * base58. Lower-casing Solana keys would merge distinct accounts.
 */
export function addressesEqual(kind: 'evm' | 'solana', a: string, b: string): boolean {
  const left = a.trim()
  const right = b.trim()
  return kind === 'evm' ? left.toLowerCase() === right.toLowerCase() : left === right
}

export function isSameAddress(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function isZeroEvmAddress(value: string): boolean {
  return /^0x0{40}$/i.test(value.trim())
}

export function normalizeLabel(label: string): string {
  return label.trim().replace(/\s+/g, ' ').slice(0, 40)
}

export function looksLikeAddress(value: string): boolean {
  const trimmed = value.trim()
  return isEvmAddress(trimmed) || isSolanaAddress(trimmed)
}
