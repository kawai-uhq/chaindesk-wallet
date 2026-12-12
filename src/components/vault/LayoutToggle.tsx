import { useId } from 'react'
import { motion } from 'motion/react'
import { LAYOUTS, setLayout, useLayout } from '../../lib/layouts'

export function LayoutToggle() {
  const active = useLayout()
  const pill = useId()

  return (
    <div className="l-toggle" role="group" aria-label="Wallet style">
      {LAYOUTS.map((layout) => (
        <button
          key={layout.id}
          type="button"
          className={layout.id === active ? 'is-active' : ''}
          aria-pressed={layout.id === active}
          title={layout.description}
          onClick={() => setLayout(layout.id)}
        >
          {layout.id === active ? (
            <motion.span
              layoutId={pill}
              className="l-toggle__pill"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              aria-hidden="true"
            />
          ) : null}
          <span>{layout.name}</span>
        </button>
      ))}
    </div>
  )
}
