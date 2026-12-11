import { useEffect, useRef, useState } from 'react'
import { THEMES } from '../lib/themes'
import { usePreferences } from '../state/PreferencesContext'
import { IconCheck, IconChevronDown, IconPalette } from './Icons'

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = usePreferences()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const active = THEMES.find((item) => item.id === theme) ?? THEMES[0]

  useEffect(() => {
    if (!open) return
    const handlePointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  return (
    <div className="theme-switcher" ref={rootRef}>
      <button
        type="button"
        className={`btn btn--ghost btn--sm theme-switcher__trigger ${compact ? 'theme-switcher__trigger--compact' : ''}`.trim()}
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <IconPalette size={17} />
        {compact ? <span className="sr-only">Change theme</span> : <span>{active.name}</span>}
        <IconChevronDown size={14} />
      </button>
      {open ? (
        <div className="theme-menu" role="listbox" aria-label="Colour theme">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={item.id === theme}
              className={`theme-menu__item ${item.id === theme ? 'is-active' : ''}`.trim()}
              onClick={() => {
                setTheme(item.id)
                setOpen(false)
              }}
            >
              <span
                className="theme-menu__swatch"
                style={{
                  background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})`,
                }}
              />
              <span className="theme-menu__text">
                <strong>{item.name}</strong>
                <small>{item.description}</small>
              </span>
              {item.id === theme ? <IconCheck size={16} /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
