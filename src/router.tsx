import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'

export type RouteName = 'landing' | 'overview' | 'send' | 'receive' | 'activity' | 'settings' | 'not-found'

export interface Route {
  name: RouteName
  path: string
}

const ROUTES: Record<string, RouteName> = {
  '': 'landing',
  app: 'overview',
  'app/send': 'send',
  'app/receive': 'receive',
  'app/activity': 'activity',
  'app/settings': 'settings',
}

export function parseRoute(hash: string): Route {
  const path = hash
    .replace(/^#/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .split('?')[0]
  return { name: ROUTES[path] ?? 'not-found', path }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const handleChange = () => {
      setRoute(parseRoute(window.location.hash))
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
