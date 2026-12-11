import type { Address } from 'viem'
import { useBalance } from 'wagmi'
import { useErc20Balance } from '../hooks/useErc20Balance'
import { useSolanaBalance } from '../hooks/useSolanaBalance'
import {
  explorerAddressUrl,
  type EvmChainConfig,
  type SolanaChainConfig,
} from '../lib/chains'
import { canSend } from '../lib/sendPolicy'
import { formatTokenAmount } from '../lib/format'
import type { TrackedToken } from '../lib/storage'
import { useAppData } from '../state/AppDataContext'
import { useToast } from '../state/ToastContext'
import { AddressText } from './AddressText'
import { Link } from '../router'
import { IconExternal, IconReceive, IconSend, IconTrash } from './Icons'
import { Spinner } from './Spinner'

function Erc20Holding({
  chain,
  token,
  owner,
}: {
  chain: EvmChainConfig
  token: TrackedToken
  owner: Address
}) {
  const { balance, isLoading } = useErc20Balance(chain.id, token.address, owner)

  return (
    <div className="holding-row">
      <span className="holding-row__symbol">{token.symbol}</span>
      <span className="holding-row__name">{token.name}</span>
      <span className="holding-row__amount mono">
        {isLoading ? <Spinner label="Loading token balance" /> : formatTokenAmount(balance ?? 0n, token.decimals, 4)}
      </span>
    </div>
  )
}

function CardFooter({
  chain,
  address,
  isConnected,
  watchedId,
}: {
  chain: EvmChainConfig | SolanaChainConfig
  address: string
  isConnected: boolean
  watchedId?: string
}) {
  const { removeWatched } = useAppData()
  const { push } = useToast()
  const sendable = canSend(chain)

  return (
    <div className="address-card__actions">
      {isConnected ? (
        <Link
          to="/app/send"
          className={`btn btn--primary btn--sm ${sendable ? '' : 'is-disabled'}`.trim()}
          aria-disabled={!sendable}
          onClick={(event) => {
            if (!sendable) {
              event.preventDefault()
              push('Mainnet sends are disabled in ChainDesk v1.', 'info')
            }
          }}
        >
          <IconSend size={15} /> Send
        </Link>
      ) : (
        <span className="chip chip--muted">Read only</span>
      )}
      <Link to="/app/receive" className="btn btn--ghost btn--sm">
        <IconReceive size={15} /> Receive
      </Link>
      <a
        className="btn btn--ghost btn--sm"
        href={explorerAddressUrl(chain, address)}
        target="_blank"
        rel="noreferrer noopener"
      >
        <IconExternal size={15} /> Explorer
      </a>
      {watchedId ? (
        <button
          type="button"
          className="icon-btn icon-btn--danger"
          aria-label="Remove from watchlist"
          title="Remove from watchlist"
          onClick={() => {
            removeWatched(watchedId)
            push('Removed from watchlist', 'info')
          }}
        >
          <IconTrash size={16} />
        </button>
      ) : null}
    </div>
  )
}

export function EvmAddressCard({
  chain,
  address,
  label,
  isConnected,
  watchedId,
  tokens,
}: {
  chain: EvmChainConfig
  address: string
  label: string
  isConnected: boolean
  watchedId?: string
  tokens: TrackedToken[]
}) {
  const owner = address as Address
  const { data: balance, isLoading, isError } = useBalance({
    address: owner,
    chainId: chain.id,
    query: { enabled: Boolean(address) },
  })

  return (
    <article className="address-card">
      <header className="address-card__header">
        <div>
          <span className="address-card__eyebrow">{isConnected ? 'Connected wallet' : 'Watch only'}</span>
          <h3>{label}</h3>
          <AddressText
            address={address}
            href={explorerAddressUrl(chain, address)}
            copyable
            label="Copy wallet address"
          />
        </div>
        <span className={`chip ${isConnected ? 'chip--accent' : 'chip--muted'}`}>
          {isConnected ? 'Signs with wallet' : 'No signing'}
        </span>
      </header>

      <div className="address-card__balance">
        <span>Native balance</span>
        <strong>
          {isLoading ? (
            <Spinner label="Loading balance" />
          ) : isError ? (
            <span className="form-error form-error--inline">RPC error</span>
          ) : (
            <>
              {formatTokenAmount(balance?.value ?? 0n, chain.nativeDecimals, 6)}{' '}
              <small>{chain.nativeSymbol}</small>
            </>
          )}
        </strong>
      </div>

      {tokens.length > 0 ? (
        <div className="address-card__holdings">
          {tokens.map((token) => (
            <Erc20Holding key={token.id} chain={chain} token={token} owner={owner} />
          ))}
        </div>
      ) : null}

      <CardFooter
        chain={chain}
        address={address}
        isConnected={isConnected}
        watchedId={watchedId}
      />
    </article>
  )
}

export function SolanaAddressCard({
  chain,
  address,
  label,
  isConnected,
  watchedId,
}: {
  chain: SolanaChainConfig
  address: string
  label: string
  isConnected: boolean
  watchedId?: string
}) {
  const { balance, loading, error } = useSolanaBalance(chain, address)

  return (
    <article className="address-card">
      <header className="address-card__header">
        <div>
          <span className="address-card__eyebrow">{isConnected ? 'Connected wallet' : 'Watch only'}</span>
          <h3>{label}</h3>
          <AddressText
            address={address}
            href={explorerAddressUrl(chain, address)}
            copyable
            label="Copy wallet address"
          />
        </div>
        <span className={`chip ${isConnected ? 'chip--accent' : 'chip--muted'}`}>
          {isConnected ? 'Signs with wallet' : 'No signing'}
        </span>
      </header>

      <div className="address-card__balance">
        <span>Native balance</span>
        <strong>
          {loading ? (
            <Spinner label="Loading balance" />
          ) : error ? (
            <span className="form-error form-error--inline">{error}</span>
          ) : (
            <>
              {formatTokenAmount(balance ?? 0n, chain.nativeDecimals, 6)} <small>{chain.nativeSymbol}</small>
            </>
          )}
        </strong>
      </div>

      <CardFooter
        chain={chain}
        address={address}
        isConnected={isConnected}
        watchedId={watchedId}
      />
    </article>
  )
}
