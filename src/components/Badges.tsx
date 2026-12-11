import type { AppChain } from '../lib/chains'

export function NetworkBadge({ chain }: { chain: AppChain }) {
  return (
    <span
      className={`badge ${chain.testnet ? 'badge--testnet' : 'badge--readonly'}`}
      title={
        chain.testnet
          ? 'Testnet: assets are free faucet funds and have no real value.'
          : 'Mainnet is read-only in ChainDesk v1.'
      }
    >
      <span className="badge__dot" style={{ background: chain.color }} />
      {chain.testnet ? 'Testnet' : 'Read only'}
    </span>
  )
}


