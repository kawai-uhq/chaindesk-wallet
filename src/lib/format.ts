export type ParseAmountResult =
  | { ok: true; value: bigint }
  | { ok: false; error: string }

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/**
 * Formats a base-unit integer for display without floating point maths.
 * Tiny non-zero values collapse to `<smallest` instead of `0`.
 */
export function formatTokenAmount(
  value: bigint | null | undefined,
  decimals: number,
  maxFraction = 6,
): string {
  if (value === null || value === undefined) return '—'
  if (!Number.isInteger(decimals) || decimals < 0) return '—'

  const negative = value < 0n
  const absolute = negative ? -value : value
  const whole = absolute / 10n ** BigInt(decimals)
  const remainder = absolute % 10n ** BigInt(decimals)

  const wholeText = groupThousands(whole.toString())
  if (decimals === 0 || remainder === 0n) {
    return `${negative ? '-' : ''}${wholeText}`
  }

  const fractionFull = remainder.toString().padStart(decimals, '0')
  const fraction = fractionFull.slice(0, Math.max(0, maxFraction)).replace(/0+$/, '')

  if (!fraction) {
    if (maxFraction <= 0) return `${negative ? '-' : ''}${wholeText}`
    const smallest = `0.${'0'.repeat(Math.max(0, maxFraction - 1))}1`
    return `${negative ? '-' : ''}<${smallest}`
  }

  return `${negative ? '-' : ''}${wholeText}.${fraction}`
}

/** Convenience helper for gas fees, where 8 significant decimals are plenty. */
export function formatFee(value: bigint | null | undefined, decimals: number, symbol: string): string {
  if (value === null || value === undefined) return '—'
  return `${formatTokenAmount(value, decimals, 8)} ${symbol}`
}

/** Parses a human decimal string into base units, rejecting precision loss. */
export function parseTokenAmount(input: string, decimals: number): ParseAmountResult {
  const cleaned = input.trim().replace(/,/g, '')
  if (!cleaned) return { ok: false, error: 'Enter an amount.' }
  if (!/^\d*\.?\d*$/.test(cleaned)) {
    return { ok: false, error: 'Use digits and a single decimal point.' }
  }
  if (!/[0-9]/.test(cleaned)) return { ok: false, error: 'Enter an amount greater than zero.' }

  const [wholePart = '0', fractionPart = ''] = cleaned.split('.')
  if (fractionPart.length > decimals) {
    return {
      ok: false,
      error: `This asset supports up to ${decimals} decimal place${decimals === 1 ? '' : 's'}.`,
    }
  }

  const fraction = fractionPart.padEnd(decimals, '0')
  try {
    const value = BigInt(wholePart || '0') * 10n ** BigInt(decimals) + BigInt(fraction || '0')
    if (value <= 0n) return { ok: false, error: 'Enter an amount greater than zero.' }
    return { ok: true, value }
  } catch {
    return { ok: false, error: 'Enter a valid amount.' }
  }
}

export function shortenAddress(address: string, start = 4, end = 4): string {
  if (!address) return ''
  if (address.length <= start + end + 3) return address
  return `${address.slice(0, start)}…${address.slice(-end)}`
}

export function shortenHash(hash: string, chars = 6): string {
  return shortenAddress(hash, chars + 2, chars)
}

export function formatGwei(wei: bigint | null | undefined): string {
  if (wei === null || wei === undefined) return '—'
  return `${formatTokenAmount(wei, 9, 3)} gwei`
}

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const deltaSeconds = Math.round((timestamp - now) / 1000)
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const divisions: { amount: number; unit: Intl.RelativeTimeFormatUnit }[] = [
    { amount: 60, unit: 'second' },
    { amount: 60, unit: 'minute' },
    { amount: 24, unit: 'hour' },
    { amount: 7, unit: 'day' },
    { amount: 4.34524, unit: 'week' },
    { amount: 12, unit: 'month' },
    { amount: Number.POSITIVE_INFINITY, unit: 'year' },
  ]

  let duration = deltaSeconds
  for (const division of divisions) {
    if (Math.abs(duration) < division.amount) {
      return formatter.format(Math.round(duration), division.unit)
    }
    duration /= division.amount
  }
  return formatter.format(Math.round(duration), 'year')
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value)
}

export function isValidDecimalInput(input: string, decimals: number): boolean {
  return /^\d*\.?\d*$/.test(input) && (input.split('.')[1]?.length ?? 0) <= decimals
}

export function formatUsd(
  value: number | null | undefined,
  options: { compact?: boolean } = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const absolute = Math.abs(value)
  if (options.compact && absolute >= 1_000_000) {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(value)
  }
  const maximumFractionDigits = absolute >= 1 ? 2 : absolute >= 0.01 ? 4 : 6
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value)
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

export function formatFiatFromBase(
  amount: bigint,
  decimals: number,
  usdPrice: number | null | undefined,
): string {
  if (usdPrice === null || usdPrice === undefined || !Number.isFinite(usdPrice)) return '—'
  if (decimals < 0) return '—'
  const units = Number(amount) / 10 ** decimals
  return formatUsd(units * usdPrice)
}

/** Exact base-unit integer to a plain (no separators) decimal string for inputs. */
export function toDecimalString(value: bigint, decimals: number): string {
  if (value < 0n) return '0'
  if (decimals === 0) return value.toString()
  const whole = value / 10n ** BigInt(decimals)
  const fraction = value % 10n ** BigInt(decimals)
  if (fraction === 0n) return whole.toString()
  const fractionText = fraction.toString().padStart(decimals, '0').replace(/0+$/, '')
  return `${whole}.${fractionText}`
}
