import { describe, expect, it } from 'vitest'
import { isHttpsUrl } from './url'

describe('isHttpsUrl', () => {
  it('accepts absolute https links', () => {
    expect(isHttpsUrl('https://sepolia.etherscan.io/tx/0xabc')).toBe(true)
    expect(isHttpsUrl('https://explorer.solana.com/tx/sig?cluster=devnet')).toBe(true)
  })

  it('rejects other schemes and malformed values', () => {
    expect(isHttpsUrl('http://example.com')).toBe(false)
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpsUrl('data:text/html,hi')).toBe(false)
    expect(isHttpsUrl('/relative')).toBe(false)
    expect(isHttpsUrl('')).toBe(false)
  })
})
