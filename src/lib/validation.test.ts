import { describe, expect, it } from 'vitest'
import { getChainByKey } from './chains'
import {
  addressesEqual,
  isEvmAddress,
  isSameAddress,
  isSolanaAddress,
  isZeroEvmAddress,
  normalizeLabel,
  validateAmount,
  validateRecipient,
} from './validation'

const sepolia = getChainByKey('sepolia')
const solanaDevnet = getChainByKey('solana-devnet')

describe('isEvmAddress', () => {
  it('accepts 20-byte hex addresses in any case', () => {
    expect(isEvmAddress('0x52908400098527886E0F7030069857D2E4169EE7')).toBe(true)
    expect(isEvmAddress('0x52908400098527886e0f7030069857d2e4169ee7')).toBe(true)
    expect(isEvmAddress('  0x0000000000000000000000000000000000000000  ')).toBe(true)
  })

  it('rejects malformed addresses', () => {
    expect(isEvmAddress('0x123')).toBe(false)
    expect(isEvmAddress('52908400098527886E0F7030069857D2E4169EE7')).toBe(false)
    expect(isEvmAddress('0x' + 'g'.repeat(40))).toBe(false)
    expect(isEvmAddress('')).toBe(false)
  })
})

describe('isSolanaAddress', () => {
  it('accepts valid base58 public keys', () => {
    expect(isSolanaAddress('11111111111111111111111111111111')).toBe(true)
  })

  it('rejects junk and EVM addresses', () => {
    expect(isSolanaAddress('not-a-key')).toBe(false)
    expect(isSolanaAddress('0x52908400098527886E0F7030069857D2E4169EE7')).toBe(false)
    expect(isSolanaAddress('')).toBe(false)
  })
})

describe('validateRecipient', () => {
  it('requires a value', () => {
    expect(validateRecipient(sepolia, '   ')).toMatch(/Enter a recipient/)
  })

  it('accepts a lowercase EVM address', () => {
    expect(validateRecipient(sepolia, '0x52908400098527886e0f7030069857d2e4169ee7')).toBeNull()
  })

  it('accepts a correctly checksummed EVM address', () => {
    expect(validateRecipient(sepolia, '0x52908400098527886E0F7030069857D2E4169EE7')).toBeNull()
  })

  it('rejects an EVM address with a broken checksum', () => {
    const result = validateRecipient(sepolia, '0x52908400098527886E0F7030069857D2E4169Ee7')
    expect(result).toMatch(/checksum/i)
  })

  it('rejects an EVM-shaped address on Solana', () => {
    expect(validateRecipient(solanaDevnet, '0x52908400098527886E0F7030069857D2E4169EE7'))
      .toMatch(/base58/i)
  })

  it('accepts a Solana key on Solana', () => {
    expect(validateRecipient(solanaDevnet, '11111111111111111111111111111111')).toBeNull()
  })
})

describe('validateAmount', () => {
  it('returns parsed base units', () => {
    expect(validateAmount('1.5', 18)).toEqual({ value: 1_500_000_000_000_000_000n })
  })

  it('rejects amounts above the balance', () => {
    const balance = 1_000_000n
    expect(validateAmount('1.000001', 6, balance).error).toMatch(/larger than/)
    expect(validateAmount('1', 6, balance).value).toBe(balance)
  })

  it('passes through parse errors', () => {
    expect(validateAmount('abc', 18).error).toBeTruthy()
  })
})

describe('misc guards', () => {
  it('compares addresses case-insensitively', () => {
    expect(isSameAddress('0xAbC0000000000000000000000000000000000001', '0xabc0000000000000000000000000000000000001'))
      .toBe(true)
    expect(isSameAddress('a', 'b')).toBe(false)
  })

  it('compares EVM addresses case-insensitively and Solana keys exactly', () => {
    expect(addressesEqual('evm', '0xAbC', '0xabc')).toBe(true)
    expect(addressesEqual('solana', 'Abc111', 'abc111')).toBe(false)
    expect(addressesEqual('solana', 'Abc111', 'Abc111')).toBe(true)
    expect(addressesEqual('evm', 'a', 'b')).toBe(false)
  })

  it('detects the zero EVM address', () => {
    expect(isZeroEvmAddress('0x' + '0'.repeat(40))).toBe(true)
    expect(isZeroEvmAddress('0x' + '1'.repeat(40))).toBe(false)
  })

  it('normalizes labels and caps their length', () => {
    expect(normalizeLabel('  My   savings  ')).toBe('My savings')
    expect(normalizeLabel('a'.repeat(80))).toHaveLength(40)
  })
})
