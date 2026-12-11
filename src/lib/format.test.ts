import { describe, expect, it } from 'vitest'
import {
  formatFee,
  formatGwei,
  formatTokenAmount,
  isValidDecimalInput,
  parseTokenAmount,
  shortenAddress,
  shortenHash,
  toDecimalString,
} from './format'

describe('formatTokenAmount', () => {
  it('returns a dash for missing values', () => {
    expect(formatTokenAmount(null, 18)).toBe('—')
    expect(formatTokenAmount(undefined, 6)).toBe('—')
  })

  it('formats whole values without a decimal point', () => {
    expect(formatTokenAmount(0n, 18)).toBe('0')
    expect(formatTokenAmount(10n ** 18n, 18)).toBe('1')
    expect(formatTokenAmount(2_500n * 10n ** 6n, 6)).toBe('2,500')
  })

  it('formats fractional values and trims trailing zeros', () => {
    expect(formatTokenAmount(1_500_000_000_000_000_000n, 18)).toBe('1.5')
    expect(formatTokenAmount(1_234_567n, 6)).toBe('1.234567')
    expect(formatTokenAmount(1_200_000n, 6)).toBe('1.2')
  })

  it('caps the fraction at maxFraction', () => {
    expect(formatTokenAmount(1_234_567_890n, 9, 3)).toBe('1.234')
  })

  it('marks tiny non-zero values instead of showing zero', () => {
    expect(formatTokenAmount(1n, 18, 6)).toBe('<0.000001')
    expect(formatTokenAmount(1n, 3, 2)).toBe('<0.01')
  })

  it('handles negative values', () => {
    expect(formatTokenAmount(-1_500_000n, 6)).toBe('-1.5')
  })

  it('rejects invalid decimal configurations', () => {
    expect(formatTokenAmount(1n, -1)).toBe('—')
    expect(formatTokenAmount(1n, 1.5)).toBe('—')
  })

  it('formats fees with a symbol', () => {
    expect(formatFee(21_000_000_000_000n, 18, 'ETH')).toBe('0.000021 ETH')
    expect(formatFee(null, 18, 'ETH')).toBe('—')
  })

  it('formats gwei', () => {
    expect(formatGwei(1_500_000_000n)).toBe('1.5 gwei')
    expect(formatGwei(null)).toBe('—')
  })
})

describe('parseTokenAmount', () => {
  it('parses whole and fractional amounts exactly', () => {
    expect(parseTokenAmount('1', 18)).toEqual({ ok: true, value: 10n ** 18n })
    expect(parseTokenAmount('1.5', 18)).toEqual({
      ok: true,
      value: 1_500_000_000_000_000_000n,
    })
    expect(parseTokenAmount('.5', 6)).toEqual({ ok: true, value: 500_000n })
    expect(parseTokenAmount('1,000.25', 2)).toEqual({ ok: true, value: 100_025n })
  })

  it('rejects empty, zero, and malformed input', () => {
    for (const input of ['', '   ', '0', '0.0', 'abc', '1.2.3', '-1', '1e18']) {
      expect(parseTokenAmount(input, 18).ok).toBe(false)
    }
  })

  it('rejects more precision than the asset supports', () => {
    const result = parseTokenAmount('0.0000001', 6)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/6 decimal places/)
  })

  it('handles zero-decimal assets', () => {
    expect(parseTokenAmount('42', 0)).toEqual({ ok: true, value: 42n })
    expect(parseTokenAmount('42.1', 0).ok).toBe(false)
  })
})

describe('address helpers', () => {
  it('shortens long addresses and leaves short ones alone', () => {
    expect(shortenAddress('0x1234567890abcdef1234567890abcdef12345678')).toBe('0x12…5678')
    expect(shortenAddress('0x1234')).toBe('0x1234')
    expect(shortenAddress('', 4, 4)).toBe('')
  })

  it('shortens hashes with a wider prefix', () => {
    expect(shortenHash('0x' + 'ab'.repeat(32), 6)).toBe('0xababab…ababab')
  })
})

describe('decimal string helpers', () => {
  it('converts base units back to plain decimal strings', () => {
    expect(toDecimalString(0n, 18)).toBe('0')
    expect(toDecimalString(1_500_000_000_000_000_000n, 18)).toBe('1.5')
    expect(toDecimalString(42n, 0)).toBe('42')
    expect(toDecimalString(-5n, 6)).toBe('0')
  })

  it('validates partial decimal input for controlled fields', () => {
    expect(isValidDecimalInput('1.5', 2)).toBe(true)
    expect(isValidDecimalInput('1.234', 2)).toBe(false)
    expect(isValidDecimalInput('abc', 18)).toBe(false)
    expect(isValidDecimalInput('', 18)).toBe(true)
  })
})
