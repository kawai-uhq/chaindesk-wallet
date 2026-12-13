import { describe, expect, it } from 'vitest'
import { activityCsv } from './activityCsv'
import { parseContacts } from './contacts'

describe('activity export', () => {
  it('quotes cells and defuses formulas', () => {
    const csv = activityCsv([
      { date: 0, network: '=1+1', asset: 'A"B', amount: '1', to: 'x', status: 'confirmed', txid: 't' },
    ])
    expect(csv).toContain(`"'=1+1"`)
    expect(csv).toContain('"A""B"')
  })
})

describe('contacts', () => {
  it('drops malformed entries', () => {
    const good = { id: '1', name: 'a', family: 'evm', address: '0x' }
    expect(parseContacts(JSON.stringify([good, { id: 2 }, null]))).toEqual([good])
    expect(parseContacts('not json')).toEqual([])
  })
})
