import { motion } from 'motion/react'

export function linePath(values: number[], width: number, height: number, pad = 2): string {
  if (values.length < 2) return ''
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width
      const y = pad + (1 - (value - min) / range) * (height - pad * 2)
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

export function Sparkline({ values, width = 96, height = 30 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <span className="l-note">—</span>
  const up = (values[values.length - 1] as number) >= (values[0] as number)
  return (
    <svg className={`l-spark ${up ? 'v-up' : 'v-down'}`} viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
      <motion.path
        d={linePath(values, width, height)}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6 }}
      />
    </svg>
  )
}
