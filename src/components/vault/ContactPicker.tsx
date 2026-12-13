import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { loadContacts, storeContacts, type Contact } from '../../lib/contacts'
import { shortenAddress } from '../../lib/format'

interface ContactPickerProps {
  family: string
  /** Current recipient field value. */
  value: string
  /** True when `value` is a valid address for this family. */
  valid: boolean
  onPick: (address: string) => void
}

export function ContactPicker({ family, value, valid, onPick }: ContactPickerProps) {
  const [contacts, setContacts] = useState(loadContacts)
  const [name, setName] = useState('')
  const address = value.trim()
  const visible = contacts.filter((contact) => contact.family === family)
  const saved = visible.find((contact) => contact.address === address)

  function update(next: Contact[]) {
    setContacts(next)
    storeContacts(next)
  }

  function save() {
    if (!name.trim() || !valid || saved) return
    update([
      ...contacts,
      { id: `${Date.now()}`, name: name.trim().slice(0, 30), family, address },
    ])
    setName('')
  }

  return (
    <div className="l-contacts">
      {visible.length > 0 ? (
        <ul aria-label="Saved addresses">
          <AnimatePresence initial={false}>
            {visible.map((contact) => (
              <motion.li
                key={contact.id}
                layout
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className={contact === saved ? 'is-active' : ''}
              >
                <button type="button" onClick={() => onPick(contact.address)}>
                  <strong>{contact.name}</strong>
                  <small>{shortenAddress(contact.address, 6, 4)}</small>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${contact.name}`}
                  onClick={() => update(contacts.filter((item) => item.id !== contact.id))}
                >
                  ×
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : null}
      {valid && !saved ? (
        <div className="l-contacts__save">
          <input
            className="input"
            value={name}
            maxLength={30}
            placeholder="Name this address"
            aria-label="Contact name"
            onChange={(event) => setName(event.target.value)}
          />
          <button type="button" className="btn btn--ghost btn--sm" onClick={save} disabled={!name.trim()}>
            Save
          </button>
        </div>
      ) : null}
    </div>
  )
}
