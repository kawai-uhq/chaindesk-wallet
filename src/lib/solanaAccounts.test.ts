import { describe, expect, it } from 'vitest'
import { readAccounts } from './solanaAccounts'

describe('readAccounts', () => {
  it('uses the batch result when it works', async () => {
    const result = await readAccounts([1, 2], async () => ['a', null], async () => 'x')
    expect(result.map((entry) => entry.status === 'fulfilled' && entry.value)).toEqual(['a', null])
  })

  it('falls back to single lookups and keeps each failure separate', async () => {
    const result = await readAccounts(
      [1, 2, 3],
      async () => {
        throw new Error('403')
      },
      async (key) => {
        if (key === 2) throw new Error('busy')
        return `v${key}`
      },
    )
    expect(result.map((entry) => entry.status)).toEqual(['fulfilled', 'rejected', 'fulfilled'])
  })
})
