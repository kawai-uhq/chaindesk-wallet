import { useState, type CSSProperties } from 'react'
import type { AssetDefinition } from '../../lib/assets'
import { useCoinIcon } from '../../lib/coinIcons'

interface AssetIconProps {
  asset: AssetDefinition
  size?: number
  className?: string
}

function glyph(asset: AssetDefinition) {
  if (asset.symbol === 'ETH') {
    return (
      <g fill="#fff">
        <path d="M16 6.4 23.1 16 16 20.2 8.9 16 16 6.4Z" opacity="0.95" />
        <path d="M16 21.7 23.1 17.5 16 25.6 8.9 17.5 16 21.7Z" opacity="0.7" />
      </g>
    )
  }
  if (asset.symbol === 'SOL') {
    return (
      <g fill="#0b1220">
        <path d="M9.4 10.3c.2-.2.5-.4.8-.4h11.3l-2.9 2.9c-.2.2-.5.4-.8.4H6.5l2.9-2.9Z" />
        <path d="M9.4 16.1c.2-.2.5-.4.8-.4h11.3l-2.9 2.9c-.2.2-.5.4-.8.4H6.5l2.9-2.9Z" opacity="0.85" />
        <path d="M9.4 21.9c.2-.2.5-.4.8-.4h11.3l-2.9 2.9c-.2.2-.5.4-.8.4H6.5l2.9-2.9Z" opacity="0.7" />
      </g>
    )
  }
  if (asset.symbol === 'TRX') {
    return (
      <g fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round">
        <path d="M5.5 8.5 26 7l-8 18L5.5 8.5Z" />
        <path d="m10.5 12.5 11-2.6-5 9.8" opacity="0.75" />
      </g>
    )
  }
  const text =
    asset.symbol === 'BTC' || asset.symbol === 'WBTC' || asset.symbol === 'cbBTC'
      ? '₿'
      : asset.symbol === 'LTC'
        ? 'Ł'
        : asset.symbol === 'USDT'
          ? '₮'
          : asset.symbol === 'USDC' || asset.symbol === 'DAI'
            ? '$'
            : asset.symbol.slice(0, 4)
  const fontSize = text.length >= 4 ? 12 : text.length === 3 ? 13.5 : 17
  return (
    <text
      x="16"
      y="16"
      textAnchor="middle"
      dominantBaseline="central"
      fill="#fff"
      fontSize={fontSize}
      fontWeight="800"
      fontFamily="ui-sans-serif, system-ui, sans-serif"
      letterSpacing="-0.5"
    >
      {text}
    </text>
  )
}

export function AssetIcon({ asset, size = 38, className = '' }: AssetIconProps) {
  const url = useCoinIcon(asset.coingeckoId)
  const [failed, setFailed] = useState<string>()
  const logo = url && url !== failed ? url : undefined
  const style: CSSProperties = {
    width: size,
    height: size,
    background: logo ? 'transparent' : asset.color,
  }
  return (
    <span
      className={`v-asset-icon ${className}`.trim()}
      style={style}
      role="img"
      aria-label={`${asset.name} (${asset.symbol})`}
    >
      {logo ? (
        <img src={logo} alt="" width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(logo)} />
      ) : (
        <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
          {glyph(asset)}
        </svg>
      )}
    </span>
  )
}
