import { describe, expect, it } from 'vitest'
import { deriveVaultAccounts } from './vaultDerive'

/**
 * Addresses for the public BIP-39 test phrase, computed independently of the
 * app's libraries. A change here means existing users would lose sight of their
 * funds: fix the code, never these values.
 */
const PHRASE = `${'abandon '.repeat(11)}about`

describe('wallet addresses never change', () => {
  it('account 0', () => {
    expect(deriveVaultAccounts(PHRASE, 0)).toEqual({
      bitcoin: 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu',
      litecoin: 'ltc1qjmxnz78nmc8nq77wuxh25n2es7rzm5c2rkk4wh',
      evm: '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
      solana: 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk',
      tron: 'TUEZSdKsoDHQMeZwihtdoBiN46zxhGWYdH',
    })
  })

  it('account 1', () => {
    expect(deriveVaultAccounts(PHRASE, 1)).toEqual({
      bitcoin: 'bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g',
      litecoin: 'ltc1qwlezpr3890hcp6vva9twqh27mr6edadreqvhnn',
      evm: '0x6Fac4D18c912343BF86fa7049364Dd4E424Ab9C0',
      solana: 'Hh8QwFUA6MtVu1qAoq12ucvFHNwCcVTV7hpWjeY1Hztb',
      tron: 'TSeJkUh4Qv67VNFwY8LaAxERygNdy6NQZK',
    })
  })
})
