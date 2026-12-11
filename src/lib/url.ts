/**
 * Only absolute HTTPS links are safe to render from persisted data. This
 * prevents a tampered localStorage entry from injecting `javascript:` or
 * `data:` URLs into an anchor.
 */
export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}
