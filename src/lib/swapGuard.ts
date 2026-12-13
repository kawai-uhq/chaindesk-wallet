/**
 * Checks a swap transaction built by a third party before it is signed.
 *
 * Only LI.FI's same-chain swap functions are accepted. Their calldata names who
 * receives the output and the least they may receive, and the contract enforces
 * both on-chain, so those fields are decoded and compared with what the user
 * reviewed. Anything unrecognised is refused.
 */

export const LIFI_DIAMOND = '0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE'
export const NATIVE_TOKEN = '0x0000000000000000000000000000000000000000'

/** selector -> whether the last argument is an array of swap steps. */
const FUNCTIONS: Record<string, { multi: boolean }> = {
  '4666fc80': { multi: false }, // swapTokensSingleV3ERC20ToERC20
  '733214a3': { multi: false }, // swapTokensSingleV3ERC20ToNative
  af7060fd: { multi: false }, // swapTokensSingleV3NativeToERC20
  '2c57e884': { multi: true }, // swapTokensMultipleV3ERC20ToNative
  '5fd9ae2e': { multi: true }, // swapTokensMultipleV3ERC20ToERC20
  '736eac0b': { multi: true }, // swapTokensMultipleV3NativeToERC20
  '4630a0d8': { multi: true }, // swapTokensGeneric
}

/** transferFrom: a swap step has no reason to pull tokens this way. */
const TRANSFER_FROM = '23b872dd'
const MAX_STEPS = 8

export interface SwapExpectation {
  chainId: number
  account: string
  /** Token addresses; NATIVE_TOKEN for the chain's own coin. */
  fromToken: string
  toToken: string
  amount: bigint
  minOut: bigint
}

export interface SwapTransaction {
  to: string
  data: string
  value: bigint
  chainId: number
}

interface Step {
  sending: string
  receiving: string
  fromAmount: bigint
  requiresDeposit: boolean
  innerSelector: string
}

function refuse(reason: string): never {
  throw new Error(`Swap refused for your safety: ${reason}.`)
}

const same = (left: string, right: string) => left.toLowerCase() === right.toLowerCase()

export function decodeSwap(data: string): { receiver: string; minOut: bigint; steps: Step[] } {
  if (!/^0x[0-9a-fA-F]+$/.test(data)) refuse('the transaction data is malformed')
  const selector = data.slice(2, 10).toLowerCase()
  const fn = Object.prototype.hasOwnProperty.call(FUNCTIONS, selector) ? FUNCTIONS[selector] : undefined
  if (!fn) refuse('it calls a function this wallet cannot verify')
  const body = data.slice(10)

  const word = (offset: number): bigint => {
    const start = offset * 2
    if (!Number.isSafeInteger(offset) || offset < 0 || start + 64 > body.length) {
      refuse('the transaction data is truncated')
    }
    return BigInt(`0x${body.slice(start, start + 64)}`)
  }
  const index = (offset: number): number => {
    const value = word(offset)
    if (value > BigInt(body.length)) refuse('the transaction data is malformed')
    return Number(value)
  }
  const address = (offset: number): string => {
    const value = word(offset)
    if (value >> 160n !== 0n) refuse('the transaction data contains a bad address')
    return `0x${value.toString(16).padStart(40, '0')}`
  }
  const step = (at: number): Step => {
    const inner = at + index(at + 160)
    const length = index(inner)
    const start = (inner + 32) * 2
    return {
      sending: address(at + 64),
      receiving: address(at + 96),
      fromAmount: word(at + 128),
      requiresDeposit: word(at + 192) !== 0n,
      innerSelector: length >= 4 ? body.slice(start, start + 8).toLowerCase() : '',
    }
  }

  const receiver = address(96)
  const minOut = word(128)
  const at = index(160)
  if (!fn.multi) return { receiver, minOut, steps: [step(at)] }
  const count = index(at)
  if (count < 1 || count > MAX_STEPS) refuse('the route has an unexpected number of steps')
  const base = at + 32
  return { receiver, minOut, steps: Array.from({ length: count }, (_, i) => step(base + index(base + 32 * i))) }
}

export function assertSafeSwap(tx: SwapTransaction, expected: SwapExpectation): void {
  if (tx.chainId !== expected.chainId) refuse('it is for a different network')
  if (!same(tx.to, LIFI_DIAMOND)) refuse('it goes to an unknown contract')
  if (expected.amount <= 0n || expected.minOut <= 0n) refuse('the amounts are empty')
  const nativeIn = same(expected.fromToken, NATIVE_TOKEN)
  if (tx.value !== (nativeIn ? expected.amount : 0n)) refuse('it would send the wrong amount of the network coin')

  const { receiver, minOut, steps } = decodeSwap(tx.data)
  if (!same(receiver, expected.account)) refuse('the output would go to another address')
  if (minOut < expected.minOut) refuse('the guaranteed minimum is lower than shown')
  const first = steps[0] as Step
  const last = steps[steps.length - 1] as Step
  if (!same(first.sending, expected.fromToken)) refuse('it spends a different token')
  if (first.fromAmount !== expected.amount) refuse('it spends a different amount')
  if (!same(last.receiving, expected.toToken)) refuse('it pays out a different token')
  if (steps.slice(1).some((entry) => entry.requiresDeposit)) refuse('it asks to take extra tokens from you')
  if (steps.some((entry) => entry.innerSelector === TRANSFER_FROM)) refuse('it tries to move tokens directly')
}
