/**
 * Reads several accounts. Some public nodes refuse the batch request while
 * still answering single lookups, so that is the fallback.
 */
export async function readAccounts<K, V>(
  keys: K[],
  batch: (keys: K[]) => Promise<(V | null)[]>,
  single: (key: K) => Promise<V | null>,
  concurrency = 2,
): Promise<PromiseSettledResult<V | null>[]> {
  try {
    const values = await batch(keys)
    return values.map((value) => ({ status: 'fulfilled', value }))
  } catch {
    const results: PromiseSettledResult<V | null>[] = []
    for (let start = 0; start < keys.length; start += concurrency) {
      results.push(...(await Promise.allSettled(keys.slice(start, start + concurrency).map(single))))
    }
    return results
  }
}
