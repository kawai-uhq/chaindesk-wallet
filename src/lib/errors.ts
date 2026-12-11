/** Converts wallet/RPC errors into one short, non-sensitive sentence. */
export function humanizeError(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as {
      name?: string
      shortMessage?: string
      message?: string
      cause?: { shortMessage?: string; message?: string }
    }
    const text =
      candidate.shortMessage ??
      candidate.cause?.shortMessage ??
      candidate.message ??
      candidate.cause?.message ??
      ''

    if (/user rejected|rejected the request|denied transaction|user denied/i.test(text)) {
      return 'Request rejected in your wallet.'
    }
    if (/insufficient funds|exceeds the balance/i.test(text)) {
      return 'Insufficient balance for this amount plus the network fee.'
    }
    if (/chain mismatch|does not match the target chain|wrong network/i.test(text)) {
      return 'Your wallet is on the wrong network. Switch networks and try again.'
    }
    if (/gas required exceeds|execution reverted/i.test(text)) {
      return 'The network rejected this transaction. Check the recipient and amount.'
    }
    if (text) return text.split('\n')[0].slice(0, 220)
  }
  return 'Something went wrong while sending. No transaction was recorded unless it appears in Activity.'
}
