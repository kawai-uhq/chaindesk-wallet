/**
 * Verifies a TronGrid-built transaction before it is signed.
 *
 * The signature covers only `raw_data_hex`, so that protobuf is decoded here and
 * every field is compared with what the user reviewed. Unknown, repeated or
 * missing fields are rejected. No imports, so it can be tested on its own.
 */

export interface TronIntent {
  /** 21-byte addresses (0x41 prefix) as lowercase hex. */
  owner: string
  recipient: string
  /** Base units: sun for TRX, token units for TRC-20. */
  amount: bigint
  /** 21-byte token contract hex, or null for a native TRX transfer. */
  contract: string | null
  maxFeeLimit: bigint
}

type Value = bigint | Uint8Array

const BAD = 'TRON node returned a transaction that does not match your request. Nothing was signed.'

function fail(): never {
  throw new Error(BAD)
}

function readVarint(data: Uint8Array, at: number): [bigint, number] {
  let value = 0n
  for (let shift = 0n; shift < 70n; shift += 7n) {
    const byte = data[at++]
    if (byte === undefined) fail()
    value |= BigInt(byte & 0x7f) << shift
    if (byte < 0x80) return [value, at]
  }
  return fail()
}

function readMessage(data: Uint8Array, allowed: number[]): Map<number, Value> {
  const fields = new Map<number, Value>()
  let at = 0
  while (at < data.length) {
    const [tag, afterTag] = readVarint(data, at)
    const field = Number(tag >> 3n)
    const wire = Number(tag & 7n)
    if (!allowed.includes(field) || fields.has(field)) fail()
    const [head, afterHead] = readVarint(data, afterTag)
    if (wire === 0) {
      fields.set(field, head)
      at = afterHead
    } else if (wire === 2) {
      at = afterHead + Number(head)
      if (at > data.length) fail()
      fields.set(field, data.subarray(afterHead, at))
    } else {
      fail()
    }
  }
  return fields
}

function bytes(value: Value | undefined): Uint8Array {
  return value instanceof Uint8Array ? value : fail()
}

function int(value: Value | undefined): bigint {
  if (value === undefined) return 0n
  return typeof value === 'bigint' ? value : fail()
}

function hex(value: Uint8Array): string {
  return Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function verifyTronRawData(rawDataHex: string, intent: TronIntent): void {
  if (!/^(?:[0-9a-fA-F]{2})+$/.test(rawDataHex)) fail()
  const data = Uint8Array.from(rawDataHex.match(/../g) ?? [], (pair) => parseInt(pair, 16))

  // ref_block_bytes, ref_block_num, ref_block_hash, expiration, contract, timestamp, fee_limit.
  // Field 10 (memo) and anything else is refused.
  const raw = readMessage(data, [1, 3, 4, 8, 11, 14, 18])
  const contract = readMessage(bytes(raw.get(11)), [1, 2])
  const native = intent.contract === null
  const type = native ? 1n : 31n
  if (int(contract.get(1)) !== type) fail()

  const parameter = readMessage(bytes(contract.get(2)), [1, 2])
  const typeName = native ? 'TransferContract' : 'TriggerSmartContract'
  if (new TextDecoder().decode(bytes(parameter.get(1))) !== `type.googleapis.com/protocol.${typeName}`) {
    fail()
  }

  const feeLimit = int(raw.get(18))
  if (feeLimit > intent.maxFeeLimit) fail()

  if (native) {
    const body = readMessage(bytes(parameter.get(2)), [1, 2, 3])
    if (hex(bytes(body.get(1))) !== intent.owner) fail()
    if (hex(bytes(body.get(2))) !== intent.recipient) fail()
    if (int(body.get(3)) !== intent.amount) fail()
    return
  }

  // call_value (3), call_token_value (5) and token_id (6) must be absent or zero.
  const body = readMessage(bytes(parameter.get(2)), [1, 2, 3, 4, 5, 6])
  if (hex(bytes(body.get(1))) !== intent.owner) fail()
  if (hex(bytes(body.get(2))) !== intent.contract) fail()
  if (int(body.get(3)) !== 0n || int(body.get(5)) !== 0n || int(body.get(6)) !== 0n) fail()

  const expected =
    'a9059cbb' +
    intent.recipient.slice(2).padStart(64, '0') +
    intent.amount.toString(16).padStart(64, '0')
  if (hex(bytes(body.get(4))) !== expected) fail()
}
