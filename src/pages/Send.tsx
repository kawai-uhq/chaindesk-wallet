import { PageHeader } from '../components/AppLayout'
import { NetworkSwitcher } from '../components/NetworkSwitcher'
import { IconLock, IconShield, IconWallet } from '../components/Icons'
import { isEvmChain } from '../lib/chains'
import { canSend } from '../lib/sendPolicy'
import { usePreferences } from '../state/PreferencesContext'
import { EvmSendPanel } from './send/EvmSendPanel'
import { SolanaSendPanel } from './send/SolanaSendPanel'

export function SendPage() {
  const { chain, setNetworkKey } = usePreferences()
  const sendable = canSend(chain)

  return (
    <>
      <PageHeader
        eyebrow="Send"
        title="Sign from your wallet"
        description="Review the details here, then approve in MetaMask or Phantom. Mainnet writes are deliberately disabled in v1."
        actions={<NetworkSwitcher />}
      />

      {!sendable ? (
        <div className="send-connect panel">
          <span className="panel__icon">
            <IconLock size={22} />
          </span>
          <h2>Read-only network</h2>
          <p>
            {chain.name} is visible so you can watch balances, but ChainDesk v1 will not prepare a
            mainnet transaction. Switch to a testnet to practice sending with free funds.
          </p>
          <div className="empty-state__actions">
            <button type="button" className="btn btn--primary" onClick={() => setNetworkKey('sepolia')}>
              <IconWallet size={17} /> Use Ethereum Sepolia
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setNetworkKey('solana-devnet')}>
              Use Solana Devnet
            </button>
          </div>
        </div>
      ) : isEvmChain(chain) ? (
        <EvmSendPanel key={chain.key} chain={chain} />
      ) : (
        <SolanaSendPanel key={chain.key} chain={chain} />
      )}

      <div className="security-strip">
        <span>
          <IconShield size={17} />
          <strong>Non-custodial:</strong> ChainDesk never sees your key or seed phrase.
        </span>
        <span>
          <IconLock size={17} />
          <strong>Testnet writes:</strong> mainnet chains stay read-only.
        </span>
      </div>
    </>
  )
}
