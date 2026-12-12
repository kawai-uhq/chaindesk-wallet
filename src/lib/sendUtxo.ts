import { secp256k1 } from '@noble/curves/secp256k1.js'
import { hexToBytes } from '@noble/hashes/utils.js'
import { p2wpkh, Transaction } from '@scure/btc-signer'
import { BTC_NET, LTC_NET } from './vaultDerive'
import type { VaultUtxoChain } from './vaultChains'

export interface EsploraUtxo {
  txid: string
  vout: number
  value: number
  status: { confirmed: boolean }
}

export interface UtxoQuote {
  fee: bigint
  change: bigint
  inputCount: number
  vsize: number
  feeRate: number
}

export interface UtxoSpendInfo {
  utxos: EsploraUtxo[]
  feeRate: number
  balance: bigint
}

export interface UtxoTransferResult {
  txid: string
  fee: bigint
  feeRate: number
}

const DUST = 546n
const MIN_FEE_RATE = 1
const MAX_FEE_RATE = 300

function networkFor(chain: VaultUtxoChain) {
  return chain.family === 'bitcoin' ? BTC_NET : LTC_NET
}

function assertMainnetUtxo(chain: VaultUtxoChain): void {
  if (chain.family !== 'bitcoin' && chain.family !== 'litecoin') {
    throw new Error('Unsupported UTXO network.')
  }
}

function timeoutSignal(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(20_000)
  if (signal && typeof AbortSignal.any === 'function') {
    return AbortSignal.any([signal, timeout])
  }
  return signal ?? timeout
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal: timeoutSignal(signal),
    headers: { accept: 'application/json' },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`Explorer returned HTTP ${response.status}.`)
  return response.json()
}

export function utxoFeeRateFromEstimates(payload: unknown): number {
  if (typeof payload !== 'object' || payload === null) return 2
  const estimates = payload as Record<string, unknown>
  for (const target of ['2', '3', '6', '1']) {
    const value = estimates[target]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return Math.min(MAX_FEE_RATE, Math.max(MIN_FEE_RATE, Math.ceil(value)))
    }
  }
  return 2
}

export function estimateVsize(inputCount: number, outputCount: number): number {
  // P2WPKH: ~68 vB per input, ~31 vB per P2WPKH output, ~11 vB overhead.
  return 11 + Math.max(1, inputCount) * 68 + Math.max(1, outputCount) * 31
}

export function quoteUtxoSpend(
  utxos: EsploraUtxo[],
  target: bigint,
  feeRate: number,
): UtxoQuote {
  if (target <= 0n) throw new Error('Enter an amount greater than zero.')
  const sorted = [...utxos].sort((left, right) => right.value - left.value)
  let total = 0n
  const picked: EsploraUtxo[] = []

  for (const utxo of sorted) {
    if (!Number.isFinite(utxo.value) || utxo.value <= 0) continue
    picked.push(utxo)
    total += BigInt(utxo.value)
    const vsizeWithChange = estimateVsize(picked.length, 2)
    const feeWithChange = BigInt(vsizeWithChange * feeRate)
    if (total >= target + feeWithChange) {
      const change = total - target - feeWithChange
      if (change >= DUST) {
        return {
          fee: feeWithChange,
          change,
          inputCount: picked.length,
          vsize: vsizeWithChange,
          feeRate,
        }
      }
      const vsizeNoChange = estimateVsize(picked.length, 1)
      const feeNoChange = BigInt(vsizeNoChange * feeRate)
      if (total >= target + feeNoChange) {
        return {
          fee: total - target,
          change: 0n,
          inputCount: picked.length,
          vsize: vsizeNoChange,
          feeRate,
        }
      }
    }
  }

  throw new Error('Not enough confirmed funds to cover the amount plus the network fee.')
}

export async function loadFeeRate(
  chain: VaultUtxoChain,
  signal?: AbortSignal,
): Promise<number> {
  try {
    const estimates = await fetchJson(`${chain.esploraUrl}/fee-estimates`, signal)
    return utxoFeeRateFromEstimates(estimates)
  } catch {
    return 2
  }
}

export async function loadUtxos(
  chain: VaultUtxoChain,
  address: string,
  signal?: AbortSignal,
): Promise<EsploraUtxo[]> {
  const payload = await fetchJson(
    `${chain.esploraUrl}/address/${encodeURIComponent(address)}/utxo`,
    signal,
  )
  if (!Array.isArray(payload)) throw new Error('The explorer did not return UTXOs.')
  return payload
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .map((entry) => {
      const status =
        typeof entry.status === 'object' && entry.status !== null
          ? (entry.status as { confirmed?: unknown })
          : {}
      return {
        txid: typeof entry.txid === 'string' ? entry.txid : '',
        vout: typeof entry.vout === 'number' ? entry.vout : -1,
        value: typeof entry.value === 'number' ? entry.value : -1,
        status: { confirmed: status.confirmed === true },
      } satisfies EsploraUtxo
    })
    .filter(
      (utxo) =>
        /^[0-9a-fA-F]{64}$/.test(utxo.txid) &&
        utxo.vout >= 0 &&
        utxo.value > 0,
    )
}

export async function loadUtxoSpendInfo(
  chain: VaultUtxoChain,
  address: string,
  signal?: AbortSignal,
): Promise<UtxoSpendInfo> {
  const [utxos, feeRate] = await Promise.all([
    loadUtxos(chain, address, signal),
    loadFeeRate(chain, signal),
  ])
  // Only confirmed coins are spendable. A pending receive can disappear if the
  // sender replaces the transaction, so spending it would put the recipient at
  // risk. The portfolio total still includes pending value until it confirms.
  const spendable = utxos.filter((utxo) => utxo.status.confirmed)
  const balance = spendable.reduce((sum, utxo) => sum + BigInt(utxo.value), 0n)
  return { utxos: spendable, feeRate, balance }
}

export function maxUtxoSpend(info: UtxoSpendInfo): bigint {
  if (info.utxos.length === 0) return 0n
  const fee = BigInt(estimateVsize(info.utxos.length, 1) * info.feeRate)
  return info.balance > fee ? info.balance - fee : 0n
}

export async function utxoTransactionStatus(
  chain: VaultUtxoChain,
  txid: string,
  signal?: AbortSignal,
): Promise<'confirmed' | 'pending'> {
  try {
    const payload = await fetchJson(
      `${chain.esploraUrl}/tx/${encodeURIComponent(txid)}/status`,
      signal,
    )
    if (typeof payload === 'object' && payload !== null) {
      return (payload as { confirmed?: unknown }).confirmed === true ? 'confirmed' : 'pending'
    }
    return 'pending'
  } catch {
    return 'pending'
  }
}

export async function sendUtxoTransfer(input: {
  chain: VaultUtxoChain
  privateKey: Uint8Array
  fromAddress: string
  toAddress: string
  amount: bigint
  /** The fee shown on the review screen. */
  maxFee: bigint
  signal?: AbortSignal
}): Promise<UtxoTransferResult> {
  assertMainnetUtxo(input.chain)
  if (input.amount <= 0n) throw new Error('Enter an amount greater than zero.')
  if (input.toAddress.trim().toLowerCase() === input.fromAddress.trim().toLowerCase()) {
    throw new Error('The recipient is the same as the sending address.')
  }

  const network = networkFor(input.chain)
  const info = await loadUtxoSpendInfo(input.chain, input.fromAddress, input.signal)
  const quote = quoteUtxoSpend(info.utxos, input.amount, info.feeRate)
  if (quote.fee > input.maxFee) {
    throw new Error('The network fee went up since you reviewed it. Go back and review again.')
  }
  const selected = [...info.utxos]
    .sort((left, right) => right.value - left.value)
    .slice(0, quote.inputCount)

  const publicKey = secp256k1.getPublicKey(input.privateKey, true)
  const payment = p2wpkh(publicKey, network)
  if (!payment.script || !payment.address) {
    throw new Error('Could not construct the sending script.')
  }

  const tx = new Transaction()
  for (const utxo of selected) {
    tx.addInput({
      txid: hexToBytes(utxo.txid),
      index: utxo.vout,
      witnessUtxo: {
        script: payment.script,
        amount: BigInt(utxo.value),
      },
    })
  }
  tx.addOutputAddress(input.toAddress, input.amount, network)
  if (quote.change >= DUST) {
    tx.addOutputAddress(input.fromAddress, quote.change, network)
  }
  tx.sign(input.privateKey)
  tx.finalize()

  const raw = tx.hex
  const txid = tx.id
  const response = await fetch(`${input.chain.esploraUrl}/tx`, {
    method: 'POST',
    signal: timeoutSignal(input.signal),
    headers: { 'content-type': 'text/plain' },
    body: raw,
  })
  const body = await response.text()
  if (!response.ok) {
    throw new Error(body.trim().slice(0, 220) || 'The network rejected this transaction.')
  }
  const returned = body.trim()
  if (/^[0-9a-fA-F]{64}$/.test(returned) && returned.toLowerCase() !== txid.toLowerCase()) {
    throw new Error('The explorer returned a different transaction id. Check Activity before retrying.')
  }
  return { txid, fee: tx.fee, feeRate: info.feeRate }
}
