/** Saved recipients. Public addresses only, stored in this browser. */

export interface Contact {
  id: string
  name: string
  /** Address family: bitcoin, litecoin, evm, solana or tron. */
  family: string
  address: string
}

const KEY = 'chaindesk:contacts:v1'
const MAX_CONTACTS = 200

export function parseContacts(raw: string | null): Contact[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (entry): entry is Contact =>
          typeof entry === 'object' &&
          entry !== null &&
          ['id', 'name', 'family', 'address'].every(
            (key) => typeof (entry as Record<string, unknown>)[key] === 'string',
          ),
      )
      .slice(0, MAX_CONTACTS)
  } catch {
    return []
  }
}

export function loadContacts(): Contact[] {
  try {
    return parseContacts(window.localStorage.getItem(KEY))
  } catch {
    return []
  }
}

export function storeContacts(contacts: Contact[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(contacts.slice(0, MAX_CONTACTS)))
  } catch {
    // The list still works until the tab closes.
  }
}
