import { useEffect } from 'react'
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'

interface AnimatedNumberProps {
  value: number
  format: (value: number) => string
  className?: string
}

/**
 * Eases between balance snapshots instead of snapping to a new total when
 * prices refresh. Mounting at the current value keeps toggles quiet.
 */
export function AnimatedNumber({ value, format, className }: AnimatedNumberProps) {
  const reduced = useReducedMotion()
  const number = useMotionValue(value)
  const text = useTransform(number, (latest) => format(latest))

  useEffect(() => {
    if (reduced) {
      number.set(value)
      return
    }
    if (number.get() === value) return
    const controls = animate(number, value, {
      duration: 0.85,
      ease: [0.16, 1, 0.3, 1],
    })
    return () => controls.stop()
  }, [number, reduced, value])

  return <motion.span className={className}>{text}</motion.span>
}
