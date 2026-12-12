import { describe, expect, it } from 'vitest'
import { verifyTronRawData, type TronIntent } from './tronVerify'

const enc = (n: bigint): number[] => (n < 128n ? [Number(n)] : [Number(n & 127n) | 128, ...enc(n >> 7n)])
const num = (field: number, value: bigint) => [...enc(BigInt(field << 3)), ...enc(value)]
const buf = (field: number, value: number[]) => [...enc(BigInt((field << 3) | 2)), ...enc(BigInt(value.length)), ...value]
const fromHex = (h: string) => (h.match(/../g) ?? []).map((p) => parseInt(p, 16))
const toHex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, '0')).join('')
const text = (s: string) => [...new TextEncoder().encode(s)]

const owner = '41' + '11'.repeat(20)
const to = '41' + '22'.repeat(20)
const attacker = '41' + '99'.repeat(20)
const token = '41' + '33'.repeat(20)

function wrap(type: bigint, name: string, body: number[], extra: number[] = []) {
  const any = [...buf(1, text(`type.googleapis.com/protocol.${name}`)), ...buf(2, body)]
  const contract = [...num(1, type), ...buf(2, any)]
  return toHex([...buf(1, [1, 2]), ...buf(4, [1, 2, 3, 4, 5, 6, 7, 8]), ...num(8, 1_800_000_000_000n), ...buf(11, contract), ...num(14, 1_700_000_000_000n), ...extra])
}
const trx = (recipient: string, amount: bigint, extra?: number[]) =>
  wrap(1n, 'TransferContract', [...buf(1, fromHex(owner)), ...buf(2, fromHex(recipient)), ...num(3, amount)], extra)
const trc20 = (recipient: string, amount: bigint, feeLimit = 50_000_000n) => {
  const data = 'a9059cbb' + recipient.slice(2).padStart(64, '0') + amount.toString(16).padStart(64, '0')
  return wrap(31n, 'TriggerSmartContract', [...buf(1, fromHex(owner)), ...buf(2, fromHex(token)), ...buf(4, fromHex(data))], num(18, feeLimit))
}

const native: TronIntent = { owner, recipient: to, amount: 1_000_000n, contract: null, maxFeeLimit: 0n }
const tokenIntent: TronIntent = { ...native, contract: token, maxFeeLimit: 50_000_000n }

describe('verifyTronRawData', () => {
  it('accepts exactly what was asked for', () => {
    expect(() => verifyTronRawData(trx(to, 1_000_000n), native)).not.toThrow()
    expect(() => verifyTronRawData(trc20(to, 1_000_000n), tokenIntent)).not.toThrow()
  })
  it('rejects a swapped recipient or amount', () => {
    expect(() => verifyTronRawData(trx(attacker, 1_000_000n), native)).toThrow()
    expect(() => verifyTronRawData(trx(to, 999_000_000n), native)).toThrow()
    expect(() => verifyTronRawData(trc20(attacker, 1_000_000n), tokenIntent)).toThrow()
    expect(() => verifyTronRawData(trc20(to, 2_000_000n), tokenIntent)).toThrow()
  })
  it('rejects a changed contract type, high fee limit, memo or garbage', () => {
    expect(() => verifyTronRawData(trx(to, 1_000_000n), tokenIntent)).toThrow()
    expect(() => verifyTronRawData(trc20(to, 1_000_000n, 900_000_000n), tokenIntent)).toThrow()
    expect(() => verifyTronRawData(trx(to, 1_000_000n, buf(10, [1])), native)).toThrow()
    expect(() => verifyTronRawData('ffff', native)).toThrow()
  })
})
