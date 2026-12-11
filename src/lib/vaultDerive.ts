import { secp256k1 } from '@noble/curves/secp256k1.js'
import { ed25519 } from '@noble/curves/ed25519.js'
import { hmac } from '@noble/hashes/hmac.js'
import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { keccak_256 } from '@noble/hashes/sha3.js'
import { utf8ToBytes } from '@noble/hashes/utils.js'
import { base58 } from '@scure/base'
import { HDKey } from '@scure/bip32'
import { NETWORK as BTC_NETWORK, p2wpkh } from '@scure/btc-signer'
import { getAddress } from 'viem'
import { mnemonicSeed } from './vaultMnemonic'

export type VaultFamily = 'bitcoin' | 'litecoin' | 'evm' | 'solana' | 'tron'

export const BTC_NET = BTC_NETWORK
export const LTC_NET = {
  bech32: 'ltc',
  pubKeyHash: 0x30,
  scriptHash: 0x32,
  wif: 0xb0,
} as const

export interface VaultAccounts {
  bitcoin: string
  litecoin: string
  evm: string
  solana: string
  tron: string
}

export interface DerivedAccount {
  family: VaultFamily
  address: string
  publicKey: Uint8Array
  privateKey: Uint8Array
}

function hdRoot(seed: Uint8Array): HDKey {
  return HDKey.fromMasterSeed(seed)
}

function privateAndPublic(seed: Uint8Array, path: string): {
  privateKey: Uint8Array
  publicKey: Uint8Array
} {
  const child = hdRoot(seed).derive(path)
  if (!child.privateKey || !child.publicKey) {
    throw new Error('Could not derive this account from the recovery phrase.')
  }
  return { privateKey: child.privateKey, publicKey: child.publicKey }
}

function evmAddress(privateKey: Uint8Array): string {
  const uncompressed = secp256k1.getPublicKey(privateKey, false)
  const hash = keccak_256(uncompressed.slice(1))
  return getAddress(`0x${bytesToHex(hash.slice(-20))}`)
}

export function tronAddressFromPrivateKey(privateKey: Uint8Array): string {
  const uncompressed = secp256k1.getPublicKey(privateKey, false)
  const hash = keccak_256(uncompressed.slice(1)).slice(-20)
  const payload = new Uint8Array(21)
  payload[0] = 0x41
  payload.set(hash, 1)
  const checksum = sha256(sha256(payload)).slice(0, 4)
  const full = new Uint8Array(25)
  full.set(payload, 0)
  full.set(checksum, 21)
  return base58.encode(full)
}

function bytesToHex(value: Uint8Array): string {
  let result = ''
  for (const byte of value) result += byte.toString(16).padStart(2, '0')
  return result
}

/**
 * SLIP-0010 Ed25519 derivation. Solana wallets (including Phantom) use an
 * all-hardened path, which is the only branch implemented here on purpose.
 */
export function deriveEd25519(seed: Uint8Array, path: string): Uint8Array {
  const segments = path.replace(/^m\//, '').split('/')
  if (segments.length === 0 || segments.some((segment) => !segment)) {
    throw new Error('Invalid Solana derivation path.')
  }
  let digest = hmac(sha512, utf8ToBytes('ed25519 seed'), seed)
  let key = digest.slice(0, 32)
  let chainCode = digest.slice(32)

  for (const segment of segments) {
    if (!segment.endsWith("'")) {
      throw new Error('Solana derivation only supports hardened segments.')
    }
    const node = Number(segment.slice(0, -1))
    if (!Number.isInteger(node) || node < 0 || node >= 0x80000000) {
      throw new Error('Invalid Solana derivation index.')
    }
    const data = new Uint8Array(37)
    data[0] = 0
    data.set(key, 1)
    new DataView(data.buffer).setUint32(33, node + 0x80000000, false)
    digest = hmac(sha512, chainCode, data)
    key = digest.slice(0, 32)
    chainCode = digest.slice(32)
  }
  return key
}

function deriveFromSeed(seed: Uint8Array, family: VaultFamily, index: number): DerivedAccount {
  if (!Number.isInteger(index) || index < 0 || index > 0x7fffffff) {
    throw new Error('Invalid account index.')
  }

  if (family === 'bitcoin' || family === 'litecoin') {
    const coin = family === 'bitcoin' ? 0 : 2
    const network = family === 'bitcoin' ? BTC_NET : LTC_NET
    const { privateKey, publicKey } = privateAndPublic(
      seed,
      `m/84'/${coin}'/0'/0/${index}`,
    )
    const payment = p2wpkh(publicKey, network)
    if (!payment.address) throw new Error('Could not derive a SegWit address.')
    return { family, address: payment.address, publicKey, privateKey }
  }

  if (family === 'evm') {
    const { privateKey, publicKey } = privateAndPublic(seed, `m/44'/60'/0'/0/${index}`)
    return { family, address: evmAddress(privateKey), publicKey, privateKey }
  }

  if (family === 'tron') {
    const { privateKey, publicKey } = privateAndPublic(seed, `m/44'/195'/0'/0/${index}`)
    return {
      family,
      address: tronAddressFromPrivateKey(privateKey),
      publicKey,
      privateKey,
    }
  }

  const privateKey = deriveEd25519(seed, `m/44'/501'/${index}'/0'`)
  const publicKey = ed25519.getPublicKey(privateKey)
  return { family, address: base58.encode(publicKey), publicKey, privateKey }
}

export function deriveAccount(
  recoveryPhrase: string,
  family: VaultFamily,
  index = 0,
): DerivedAccount {
  return deriveFromSeed(mnemonicSeed(recoveryPhrase), family, index)
}

export function deriveVaultAccounts(recoveryPhrase: string, index = 0): VaultAccounts {
  const seed = mnemonicSeed(recoveryPhrase)
  return {
    bitcoin: deriveFromSeed(seed, 'bitcoin', index).address,
    litecoin: deriveFromSeed(seed, 'litecoin', index).address,
    evm: deriveFromSeed(seed, 'evm', index).address,
    solana: deriveFromSeed(seed, 'solana', index).address,
    tron: deriveFromSeed(seed, 'tron', index).address,
  }
}

export function hiddenDerivationNote(): string {
  return 'ChainDesk derives the same recovery phrase at coin-specific BIP-44/BIP-84 paths. Back up the phrase, not individual addresses.'
}
