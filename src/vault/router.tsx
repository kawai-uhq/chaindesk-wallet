import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'

export type VaultRouteName =
  | 'portfolio'
  | 'markets'
  | 'wallet'
  | 'swap'
  | 'asset'
  | 'send'
  | 'receive'
  | 'activity'
  | 'settings'
  | 'not-found'

export interface VaultRoute {
  name: VaultRouteName
  path: string
  assetId?: string
  query: URLSearchParams
}

function parsePath(hash: string): {
  segments: string[]
  query: URLSearchParams
} {
  const raw = hash.replace(/^#/, '').replace(/^\/+/, '').replace(/\/+$/, '')
  const [pathPart, queryPart = ''] = raw.split('?')
  const segments = pathPart
    .split('/')
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment))
  return { segments, query: new URLSearchParams(queryPart) }
}

export function parseVaultRoute(hash: string): VaultRoute {
  const { segments, query } = parsePath(hash)
  const path = segments.join('/')

  if (segments.length === 0 || (segments.length === 1 && segments[0] === 'app')) {
    return { name: 'portfolio', path, query }
  }
  if (segments[0] !== 'app') {
    return { name: 'not-found', path, query }
  }

  switch (segments[1]) {
    case undefined:
      return { name: 'portfolio', path, query }
    case 'asset':
      return segments[2]
        ? { name: 'asset', path, assetId: segments[2], query }
        : { name: 'portfolio', path, query }
    case 'wallet':
      return { name: 'wallet', path, query }
    case 'swap':
      return { name: 'swap', path, query }
    case 'markets':
      return { name: 'markets', path, query }
    case 'send':
      return { name: 'send', path, query }
    case 'receive':
      return { name: 'receive', path, query }
    case 'activity':
      return { name: 'activity', path, query }
    case 'settings':
      return { name: 'settings', path, query }
    default:
      return { name: 'not-found', path, query }
  }
}

export function useVaultRoute(): VaultRoute {
  const [route, setRoute] = useState<VaultRoute>(() => parseVaultRoute(window.location.hash))

  useEffect(() => {
    const handleChange = () => {
      setRoute(parseVaultRoute(window.location.hash))
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    }
    window.addEventListener('hashchange', handleChange)
    return () => window.removeEventListener('hashchange', handleChange)
  }, [])

  return route
}

export function navigate(path: string): void {
  const normalized = path.startsWith('#')
    ? path
    : `#${path.startsWith('/') ? path : `/${path}`}`
  if (window.location.hash === normalized) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  window.location.hash = normalized
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string
  children: ReactNode
}

export function Link({ to, children, onClick, ...rest }: LinkProps) {
  const href = to.startsWith('#') ? to : `#${to.startsWith('/') ? to : `/${to}`}`
  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event)
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return
        }
        event.preventDefault()
        navigate(to)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}

export function assetPath(assetId: string): string {
  return `/app/asset/${encodeURIComponent(assetId)}`
}

export function sendPath(assetId?: string): string {
  return assetId ? `/app/send?asset=${encodeURIComponent(assetId)}` : '/app/send'
}

export function receivePath(assetId?: string): string {
  return assetId ? `/app/receive?asset=${encodeURIComponent(assetId)}` : '/app/receive'
}
