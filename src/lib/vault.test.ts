import { describe, expect, it } from 'vitest'
import { secp256k1 } from '@noble/curves/secp256k1.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import { PublicKey } from '@solana/web3.js'
import {
  MIN_KDF_ITERATIONS,
  createVaultRecord,
  decryptVaultRecord,
  parseVaultRecord,
  passwordStrength,
  validateNewPassword,
} from './vaultCrypto'
import {
  deriveAccount,
  deriveVaultAccounts,
  tronAddressFromPrivateKey,
} from './vaultDerive'
import {
  generateRecoveryPhrase,
  isValidRecoveryPhrase,
  normalizeRecoveryPhrase,
  verificationQuestions,
} from './vaultMnemonic'
import {
  isBitcoinAddress,
  isEvmAddress,
  isLitecoinAddress,
  isTronAddress,
  validateVaultRecipient,
} from './vaultValidation'
import { parsePricePayload } from './prices'
import { estimateVsize, quoteUtxoSpend, utxoFeeRateFromEstimates } from './sendUtxo'
import { tronSignatureFromHash } from './sendTron'
import { createActivityEntry } from './vaultActivity'
import { VAULT_CHAINS, VAULT_CHAIN_BY_KEY } from './vaultChains'
import { parseVaultRoute } from '../vault/router'
import {
  associatedTokenAddress,
  createTransferCheckedInstruction,
} from './solanaToken'
import { ASSETS, nativeAssetForChain } from './assets'

const TEST_PHRASE =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

describe('recovery phrases', () => {
  it('generates valid 12 and 24 word phrases', () => {
    expect(isValidRecoveryPhrase(generateRecoveryPhrase(128))).toBe(true)
    expect(isValidRecoveryPhrase(generateRecoveryPhrase(256))).toBe(true)
  })

  it('normalizes whitespace and case', () => {
    expect(normalizeRecoveryPhrase(`  ${TEST_PHRASE.toUpperCase()}  `)).toBe(TEST_PHRASE)
  })

  it('rejects invalid phrases and bad checksums', () => {
    expect(isValidRecoveryPhrase('abandon '.repeat(12))).toBe(false)
    expect(isValidRecoveryPhrase('')).toBe(false)
  })

  it('creates three distinct verification questions', () => {
    const questions = verificationQuestions(TEST_PHRASE)
    expect(questions).toHaveLength(3)
    expect(new Set(questions.map((question) => question.index)).size).toBe(3)
    for (const question of questions) {
      expect(TEST_PHRASE.split(' ')[question.index]).toBe(question.word)
    }
  })
})

describe('HD derivation', () => {
  it('matches the BIP84 Bitcoin test vector', () => {
    expect(deriveAccount(TEST_PHRASE, 'bitcoin').address).toBe(
      'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu',
    )
  })

  it('matches the standard EVM test vector', () => {
    expect(deriveAccount(TEST_PHRASE, 'evm').address).toBe(
      '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
    )
  })

  it('derives valid Litecoin, Solana and TRON addresses', () => {
    const accounts = deriveVaultAccounts(TEST_PHRASE)
    expect(isBitcoinAddress(accounts.bitcoin)).toBe(true)
    expect(isLitecoinAddress(accounts.litecoin)).toBe(true)
    expect(accounts.litecoin.startsWith('ltc1q')).toBe(true)
    expect(accounts.solana.length).toBeGreaterThanOrEqual(32)
    expect(isTronAddress(accounts.tron)).toBe(true)
    expect(accounts.evm).toMatch(/^0x[0-9a-fA-F]{40}$/)
  })

  it('derives a TRON address from a private key consistently', () => {
    const account = deriveAccount(TEST_PHRASE, 'tron')
    expect(tronAddressFromPrivateKey(account.privateKey)).toBe(account.address)
    expect(isTronAddress(account.address)).toBe(true)
  })

  it('produces a different account for a different index', () => {
    expect(deriveAccount(TEST_PHRASE, 'evm', 1).address).not.toBe(
      deriveAccount(TEST_PHRASE, 'evm', 0).address,
    )
  })
})

describe('vault encryption', () => {
  it('round-trips a recovery phrase and rejects the wrong password', async () => {
    const record = await createVaultRecord(TEST_PHRASE, 'correct horse battery staple', MIN_KDF_ITERATIONS, 123)
    expect(parseVaultRecord(JSON.parse(JSON.stringify(record)))).toEqual(record)
    await expect(
      decryptVaultRecord(record, 'correct horse battery staple'),
    ).resolves.toMatchObject({ recoveryPhrase: TEST_PHRASE, createdAt: 123 })
    await expect(decryptVaultRecord(record, 'wrong password')).rejects.toThrow(
      /not correct/i,
    )
  })

  it('rejects weak KDF settings and malformed records', () => {
    const record = {
      version: 1,
      createdAt: 0,
      kdf: 'PBKDF2-SHA256',
      iterations: MIN_KDF_ITERATIONS - 1,
      salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
      iv: 'AAAAAAAAAAAAAAAA',
      ciphertext: 'AAAA',
    }
    expect(parseVaultRecord(record)).toBeNull()
    expect(parseVaultRecord({ ...record, iterations: MIN_KDF_ITERATIONS })).not.toBeNull()
  })

  it('validates and scores passwords', () => {
    expect(validateNewPassword('short')).toMatch(/at least/i)
    expect(validateNewPassword('correct horse battery staple')).toBeNull()
    expect(passwordStrength('correct horse battery staple').score).toBeGreaterThanOrEqual(3)
  })
})

describe('asset registry', () => {
  it('ships a broad catalog across every supported network', () => {
    expect(ASSETS.length).toBeGreaterThanOrEqual(140)
    expect(new Set(ASSETS.map((asset) => asset.id)).size).toBe(ASSETS.length)
    for (const chain of VAULT_CHAINS) {
      expect(nativeAssetForChain(chain.key).chainKey).toBe(chain.key)
      const native = ASSETS.filter(
        (asset) => asset.chainKey === chain.key && asset.kind === 'native',
      )
      expect(native).toHaveLength(1)
    }
    for (const asset of ASSETS) {
      expect(VAULT_CHAIN_BY_KEY[asset.chainKey]).toBeDefined()
      if (asset.kind !== 'native') expect(asset.contract).toBeTruthy()
    }
  })

  it('keeps token contracts unique within each network', () => {
    const seen = new Set<string>()
    for (const asset of ASSETS) {
      if (!asset.contract) continue
      const key = `${asset.chainKey}:${asset.contract.toLowerCase()}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
    }
  })
})

describe('price parsing', () => {
  it('keeps valid finite quotes and drops junk', () => {
    const prices = parsePricePayload({
      bitcoin: { usd: 50000, usd_24h_change: 1.5 },
      junk: { usd: Number.NaN, usd_24h_change: 1 },
      other: { usd: -1 },
      bad: 'nope',
    })
    expect(prices).toEqual({ bitcoin: { usd: 50000, change24h: 1.5 } })
  })
})

describe('UTXO fee selection', () => {
  it('estimates a plausible virtual size', () => {
    expect(estimateVsize(1, 2)).toBe(11 + 68 + 62)
  })

  it('selects enough inputs for amount plus fee', () => {
    const quote = quoteUtxoSpend(
      [
        { txid: 'a'.repeat(64), vout: 0, value: 50_000, status: { confirmed: true } },
        { txid: 'b'.repeat(64), vout: 1, value: 100_000, status: { confirmed: true } },
      ],
      120_000n,
      2,
    )
    expect(quote.inputCount).toBe(2)
    expect(quote.fee).toBeGreaterThan(0n)
    expect(quote.change).toBeGreaterThan(0n)
  })

  it('refuses to spend more than available', () => {
    expect(() =>
      quoteUtxoSpend(
        [{ txid: 'a'.repeat(64), vout: 0, value: 1_000, status: { confirmed: true } }],
        10_000n,
        2,
      ),
    ).toThrow(/not enough/i)
  })

  it('parses esplora fee targets', () => {
    expect(utxoFeeRateFromEstimates({ '1': 4.3, '2': 3.1, '6': 2 })).toBe(4)
    expect(utxoFeeRateFromEstimates({})).toBe(2)
  })
})

describe('recipient validation', () => {
  const accounts = deriveVaultAccounts(TEST_PHRASE)

  it('accepts the wallet’s own mainnet addresses', () => {
    expect(isBitcoinAddress(accounts.bitcoin)).toBe(true)
    expect(isLitecoinAddress(accounts.litecoin)).toBe(true)
    expect(isEvmAddress(accounts.evm)).toBe(true)
    expect(isTronAddress(accounts.tron)).toBe(true)
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.bitcoin, accounts.bitcoin)).toBeNull()
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.litecoin, accounts.litecoin)).toBeNull()
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.ethereum, accounts.evm)).toBeNull()
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.solana, accounts.solana)).toBeNull()
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.tron, accounts.tron)).toBeNull()
  })

  it('rejects wrong-network and mistyped addresses', () => {
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.ethereum, accounts.bitcoin)).toMatch(
      /valid 0x/i,
    )
    expect(validateVaultRecipient(VAULT_CHAIN_BY_KEY.bitcoin, accounts.tron)).toMatch(
      /valid Bitcoin/i,
    )
    expect(isEvmAddress('0x9858EfFD232B4033E47d90003D41EC34EcaEda95')).toBe(false)
    const badTron = `${accounts.tron.slice(0, -1)}${accounts.tron.endsWith('a') ? 'b' : 'a'}`
    expect(isTronAddress(badTron)).toBe(false)
  })
})

describe('TRON signing format', () => {
  it('encodes r || s || v and recovers the signing key', () => {
    const account = deriveAccount(TEST_PHRASE, 'tron')
    const hash = sha256(new TextEncoder().encode('chaindesk tron signature test'))
    const signature = hexToBytes(tronSignatureFromHash(hash, account.privateKey))
    expect(signature).toHaveLength(65)
    expect(signature[64]).toBeGreaterThanOrEqual(27)
    expect(signature[64]).toBeLessThanOrEqual(30)

    const nobleEncoding = new Uint8Array(65)
    nobleEncoding[0] = signature[64] - 27
    nobleEncoding.set(signature.slice(0, 64), 1)
    const recovered = secp256k1.recoverPublicKey(nobleEncoding, hash, { prehash: false })
    expect(bytesToHex(recovered)).toBe(
      bytesToHex(secp256k1.getPublicKey(account.privateKey, true)),
    )
  })
})

describe('SPL token instruction encoding', () => {
  const owner = new PublicKey('9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM')
  const mint = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')

  it('derives the canonical associated token account', () => {
    expect(associatedTokenAddress(mint, owner).toBase58()).toBe(
      'FGETo8T8wMcN2wCjav8VK6eh3dLk63evNDPxzLSJra8B',
    )
  })

  it('encodes TransferChecked with mint and decimals', () => {
    const destination = associatedTokenAddress(mint, owner)
    const instruction = createTransferCheckedInstruction(
      owner,
      mint,
      destination,
      owner,
      1_500_000n,
      6,
    )
    expect(instruction.programId.toBase58()).toBe(
      'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    )
    // discriminator 12, u64 LE amount, u8 decimals
    expect(bytesToHex(instruction.data)).toBe('0c60e316000000000006')
    expect(instruction.keys.map((key) => key.pubkey.toBase58())).toEqual([
      owner.toBase58(),
      mint.toBase58(),
      destination.toBase58(),
      owner.toBase58(),
    ])
    expect(instruction.keys[0].isWritable).toBe(true)
    expect(instruction.keys[3].isSigner).toBe(true)
  })

  it('rejects amounts outside the u64 range', () => {
    const destination = associatedTokenAddress(mint, owner)
    expect(() =>
      createTransferCheckedInstruction(
        owner,
        mint,
        destination,
        owner,
        0x1_0000_0000_0000_0000n,
        6,
      ),
    ).toThrow(/u64/i)
  })
})

describe('vault routes', () => {
  it('parses portfolio, asset, send and receive routes', () => {
    expect(parseVaultRoute('').name).toBe('portfolio')
    expect(parseVaultRoute('#/app').name).toBe('portfolio')
    const asset = parseVaultRoute('#/app/asset/usdt-tron')
    expect(asset.name).toBe('asset')
    expect(asset.assetId).toBe('usdt-tron')
    const send = parseVaultRoute('#/app/send?asset=btc')
    expect(send.name).toBe('send')
    expect(send.query.get('asset')).toBe('btc')
    expect(parseVaultRoute('#/app/receive').name).toBe('receive')
    expect(parseVaultRoute('#/app/markets').name).toBe('markets')
    expect(parseVaultRoute('#/app/settings').name).toBe('settings')
    expect(parseVaultRoute('#/unknown').name).toBe('not-found')
  })
})

describe('activity records', () => {
  it('creates a pending sent entry with a wallet fingerprint', () => {
    const entry = createActivityEntry({
      walletId: '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
      assetId: 'btc',
      chainKey: 'bitcoin',
      amount: '100000',
      counterparty: 'bc1qexample',
      txid: 'a'.repeat(64),
      fee: '2000',
    })
    expect(entry.status).toBe('pending')
    expect(entry.direction).toBe('sent')
    expect(entry.walletId).toMatch(/^0x/)
    expect(entry.createdAt).toBeGreaterThan(0)
    expect(entry.fee).toBe('2000')
  })
})
