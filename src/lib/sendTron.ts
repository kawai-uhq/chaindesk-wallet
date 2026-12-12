import { secp256k1 } from '@noble/curves/secp256k1.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import type { AssetDefinition } from './assets'
import { verifyTronRawData } from './tronVerify'
import { decodeTronAddress, isTronAddress } from './vaultValidation'
import { VAULT_CHAIN_BY_KEY } from './vaultChains'

const TRON_FEE_LIMIT_SUN = 50_000_000n // 50 TRX cap for TRC-20 transfers.
const TRX_FEE_ESTIMATE_SUN = 270_000n // ~0.27 TRX bandwidth fee when no free bandwidth.
const MAX_SAFE_TRX_SUN = BigInt(Number.MAX_SAFE_INTEGER)

export interface TronTransaction {
  visible?: boolean
  txID: string
  raw_data: Record<string, unknown>
  raw_data_hex: string
  signature?: string[]
}

export interface TronQuote {
  feeEstimate: bigint
  feeLimit: bigint
  note: string
}

export interface TronTransferResult {
  txid: string
  feeLimit: bigint
}

function tronApi(): string {
  const chain = VAULT_CHAIN_BY_KEY.tron
  if (chain.family !== 'tron') throw new Error('TRON is not configured.')
  return chain.apiUrl
}

function assertTronAsset(asset: AssetDefinition): void {
  if (asset.chainKey !== 'tron' || (asset.kind !== 'native' && asset.kind !== 'trc20')) {
    throw new Error('This asset cannot be sent on TRON.')
  }
}

function padHex(value: string, bytes: number): string {
  return value.padStart(bytes * 2, '0')
}

export function tronAddressParameter(address: string): string {
  const decoded = decodeTronAddress(address)
  if (!decoded) throw new Error('Invalid TRON recipient address.')
  return `${'0'.repeat(24)}${bytesToHex(decoded.slice(1))}`
}

export function quoteTronTransfer(asset: AssetDefinition): TronQuote {
  assertTronAsset(asset)
  if (asset.kind === 'native') {
    return {
      feeEstimate: TRX_FEE_ESTIMATE_SUN,
      feeLimit: 0n,
      note: 'TRX transfers are often free while daily bandwidth remains, otherwise roughly 0.27 TRX.',
    }
  }
  return {
    feeEstimate: 0n,
    feeLimit: TRON_FEE_LIMIT_SUN,
    note: `TRC-20 energy is paid from your TRX balance, capped at ${TRON_FEE_LIMIT_SUN / 1_000_000n} TRX. The final fee depends on the recipient and network energy prices.`,
  }
}

async function postJson(url: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  })
  const text = await response.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    throw new Error('TRON node returned an unreadable response.')
  }
  if (!response.ok) throw new Error(`TRON node returned HTTP ${response.status}.`)
  return parsed
}

function tronErrorMessage(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) return ''
  const candidate = payload as { Error?: unknown; message?: unknown; code?: unknown }
  const raw = typeof candidate.Error === 'string'
    ? candidate.Error
    : typeof candidate.message === 'string'
      ? candidate.message
      : typeof candidate.code === 'string'
        ? candidate.code
        : ''
  if (!raw) return ''
  if (/^[0-9a-fA-F]+$/.test(raw) && raw.length % 2 === 0 && raw.length > 8) {
    try {
      return new TextDecoder().decode(hexToBytes(raw)).slice(0, 220)
    } catch {
      return raw.slice(0, 220)
    }
  }
  return raw.slice(0, 220)
}

function isTransaction(value: unknown): value is TronTransaction {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<TronTransaction>
  return (
    typeof candidate.txID === 'string' &&
    typeof candidate.raw_data_hex === 'string' &&
    typeof candidate.raw_data === 'object' &&
    candidate.raw_data !== null
  )
}

async function createTransaction(input: {
  asset: AssetDefinition
  from: string
  to: string
  amount: bigint
}): Promise<TronTransaction> {
  assertTronAsset(input.asset)
  if (!isTronAddress(input.from)) throw new Error('The derived TRON address is invalid.')
  if (!isTronAddress(input.to)) throw new Error('Enter a valid TRON recipient address.')
  if (input.amount <= 0n) throw new Error('Enter an amount greater than zero.')

  if (input.asset.kind === 'native') {
    if (input.amount > MAX_SAFE_TRX_SUN) {
      throw new Error('This amount exceeds the safe transfer range for TRX in this build.')
    }
    const payload = await postJson(`${tronApi()}/wallet/createtransaction`, {
      owner_address: input.from,
      to_address: input.to,
      amount: Number(input.amount),
      visible: true,
    })
    const error = tronErrorMessage(payload)
    if (error) throw new Error(error)
    if (!isTransaction(payload)) throw new Error('TRON did not return a transaction.')
    return payload
  }

  if (!input.asset.contract) throw new Error('TRC-20 contract is missing.')
  const parameter = `${tronAddressParameter(input.to)}${padHex(input.amount.toString(16), 32)}`
  const payload = (await postJson(`${tronApi()}/wallet/triggersmartcontract`, {
    owner_address: input.from,
    contract_address: input.asset.contract,
    function_selector: 'transfer(address,uint256)',
    parameter,
    fee_limit: Number(TRON_FEE_LIMIT_SUN),
    call_value: 0,
    visible: true,
  })) as { result?: { result?: boolean; message?: string }; transaction?: unknown }
  if (!payload.result?.result) {
    throw new Error(tronErrorMessage(payload) || 'The TRC-20 contract rejected the transfer.')
  }
  if (!isTransaction(payload.transaction)) {
    throw new Error('TRON did not return a contract transaction.')
  }
  return payload.transaction
}

export function tronSignatureFromHash(
  hash: Uint8Array,
  privateKey: Uint8Array,
): string {
  if (privateKey.length !== 32) throw new Error('Invalid TRON signing key.')
  const recovered = secp256k1.sign(hash, privateKey, {
    prehash: false,
    lowS: true,
    format: 'recovered',
  })
  if (recovered.length !== 65) throw new Error('Unexpected signature length.')
  // noble's "recovered" encoding is recid || r || s. TRON expects r || s || v.
  const signature = new Uint8Array(65)
  signature.set(recovered.slice(1), 0)
  signature[64] = recovered[0] + 27
  return bytesToHex(signature)
}

function assertMatchesRequest(
  tx: TronTransaction,
  input: { asset: AssetDefinition; from: string; to: string; amount: bigint },
): void {
  const toHexAddress = (address: string) => {
    const decoded = decodeTronAddress(address)
    if (!decoded) throw new Error('Invalid TRON address.')
    return bytesToHex(decoded)
  }
  const native = input.asset.kind === 'native'
  verifyTronRawData(tx.raw_data_hex, {
    owner: toHexAddress(input.from),
    recipient: toHexAddress(input.to),
    amount: input.amount,
    contract: native ? null : toHexAddress(input.asset.contract ?? ''),
    maxFeeLimit: native ? 0n : TRON_FEE_LIMIT_SUN,
  })
  if (bytesToHex(sha256(hexToBytes(tx.raw_data_hex))) !== tx.txID.toLowerCase()) {
    throw new Error('TRON returned a mismatched transaction id. Nothing was signed.')
  }
}

function signTransaction(tx: TronTransaction, privateKey: Uint8Array): string {
  if (privateKey.length !== 32) throw new Error('Invalid TRON signing key.')
  if (!/^[0-9a-fA-F]+$/.test(tx.raw_data_hex) || tx.raw_data_hex.length % 2 !== 0) {
    throw new Error('TRON returned an invalid raw transaction.')
  }
  return tronSignatureFromHash(sha256(hexToBytes(tx.raw_data_hex)), privateKey)
}

export async function sendTronTransfer(input: {
  asset: AssetDefinition
  privateKey: Uint8Array
  from: string
  to: string
  amount: bigint
}): Promise<TronTransferResult> {
  const tx = await createTransaction({
    asset: input.asset,
    from: input.from,
    to: input.to,
    amount: input.amount,
  })
  assertMatchesRequest(tx, input)
  const signature = signTransaction(tx, input.privateKey)
  const broadcast = await postJson(`${tronApi()}/wallet/broadcasttransaction`, {
    ...tx,
    signature: [signature],
  })
  const candidate = broadcast as { result?: boolean; txid?: string; code?: string }
  if (candidate.result !== true) {
    throw new Error(tronErrorMessage(broadcast) || 'TRON rejected the signed transaction.')
  }
  return {
    txid: tx.txID,
    feeLimit: input.asset.kind === 'trc20' ? TRON_FEE_LIMIT_SUN : 0n,
  }
}

export async function tronTransactionStatus(
  txid: string,
): Promise<'confirmed' | 'failed' | 'pending'> {
  try {
    const payload = (await postJson(`${tronApi()}/wallet/gettransactioninfobyid`, {
      value: txid,
    })) as {
      id?: string
      blockNumber?: number
      receipt?: { result?: string }
      result?: string
    }
    if (!payload.id || typeof payload.blockNumber !== 'number') return 'pending'
    return payload.result === 'FAILED' || payload.receipt?.result === 'FAILED'
      ? 'failed'
      : 'confirmed'
  } catch {
    return 'pending'
  }
}

export async function waitForTronConfirmation(
  txid: string,
  timeoutMs = 120_000,
): Promise<'confirmed' | 'failed' | 'pending'> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const payload = (await postJson(`${tronApi()}/wallet/gettransactioninfobyid`, {
        value: txid,
      })) as {
        id?: string
        blockNumber?: number
        receipt?: { result?: string }
        result?: string
      }
      if (payload.id && typeof payload.blockNumber === 'number') {
        if (payload.result === 'FAILED' || payload.receipt?.result === 'FAILED') return 'failed'
        return 'confirmed'
      }
    } catch {
      // Keep polling; a transient node error is not a failed transaction.
    }
    await new Promise((resolve) => setTimeout(resolve, 4_000))
  }
  return 'pending'
}
