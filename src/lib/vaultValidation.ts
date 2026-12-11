import { Address } from '@scure/btc-signer'
import { base58 } from '@scure/base'
import { sha256 } from '@noble/hashes/sha2.js'
import { isAddress } from 'viem'
import { isSolanaAddress } from './validation'
import { BTC_NET, LTC_NET } from './vaultDerive'
import type { VaultChain } from './vaultChains'

const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/
const TRON_ADDRESS_PATTERN = /^T[1-9A-HJ-NP-Za-km-z]{33}$/

export function isBitcoinAddress(value: string): boolean {
  try {
    Address(BTC_NET).decode(value.trim())
    return true
  } catch {
    return false
  }
}

export function isLitecoinAddress(value: string): boolean {
  try {
    Address(LTC_NET).decode(value.trim())
    return true
  } catch {
    return false
  }
}

export function decodeTronAddress(value: string): Uint8Array | null {
  const trimmed = value.trim()
  if (!TRON_ADDRESS_PATTERN.test(trimmed)) return null
  try {
    const bytes = base58.decode(trimmed)
    if (bytes.length !== 25 || bytes[0] !== 0x41) return null
    const payload = bytes.slice(0, 21)
    const checksum = sha256(sha256(payload)).slice(0, 4)
    for (let index = 0; index < 4; index += 1) {
      if (bytes[21 + index] !== checksum[index]) return null
    }
    return payload
  } catch {
    return null
  }
}

export function isTronAddress(value: string): boolean {
  return decodeTronAddress(value) !== null
}

export function isEvmAddress(value: string): boolean {
  const trimmed = value.trim()
  if (!EVM_ADDRESS_PATTERN.test(trimmed)) return false
  return isAddress(trimmed)
}

export function validateVaultRecipient(chain: VaultChain, value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter a recipient address.'

  if (chain.family === 'bitcoin') {
    return isBitcoinAddress(trimmed)
      ? null
      : 'Enter a valid Bitcoin mainnet address (bc1…, 1… or 3…).'
  }
  if (chain.family === 'litecoin') {
    return isLitecoinAddress(trimmed)
      ? null
      : 'Enter a valid Litecoin mainnet address (ltc1…, L… or M…).'
  }
  if (chain.family === 'evm') {
    if (!EVM_ADDRESS_PATTERN.test(trimmed)) {
      return 'Enter a valid 0x… EVM address (42 characters).'
    }
    if (!isAddress(trimmed)) {
      return 'That address has an invalid checksum. Copy it again from the destination wallet.'
    }
    return null
  }
  if (chain.family === 'solana') {
    return isSolanaAddress(trimmed) ? null : 'Enter a valid base58 Solana address.'
  }
  if (!isTronAddress(trimmed)) {
    return 'Enter a valid TRON address starting with T (34 characters).'
  }
  return null
}

export function addressesEqualForChain(
  chain: VaultChain,
  left: string,
  right: string,
): boolean {
  const a = left.trim()
  const b = right.trim()
  if (chain.family === 'evm') return a.toLowerCase() === b.toLowerCase()
  if (chain.family === 'bitcoin' || chain.family === 'litecoin') {
    return a.toLowerCase() === b.toLowerCase()
  }
  return a === b
}
