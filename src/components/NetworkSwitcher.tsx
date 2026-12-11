import { CHAIN_BY_KEY, CHAIN_GROUPS, type ChainKey } from '../lib/chains'
import { usePreferences } from '../state/PreferencesContext'
import { IconChevronDown } from './Icons'

export function NetworkSwitcher({ showLabel = true }: { showLabel?: boolean }) {
  const { networkKey, setNetworkKey } = usePreferences()

  return (
    <label className={`network-switcher ${showLabel ? '' : 'network-switcher--icon'}`.trim()}>
      <span className="sr-only">Select network</span>
      <span
        className="network-switcher__dot"
        style={{ background: CHAIN_BY_KEY[networkKey].color }}
        aria-hidden="true"
      />
      <select
        value={networkKey}
        onChange={(event) => setNetworkKey(event.target.value as ChainKey)}
        aria-label="Select network"
      >
        {CHAIN_GROUPS.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.keys.map((key) => {
              const chain = CHAIN_BY_KEY[key]
              return (
                <option key={key} value={key}>
                  {chain.name}
                  {chain.testnet ? '' : ' — read only'}
                </option>
              )
            })}
          </optgroup>
        ))}
      </select>
      <IconChevronDown size={14} className="network-switcher__chevron" />
    </label>
  )
}
