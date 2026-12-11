import { useEffect, useRef } from 'react'
import { usePreferences } from '../state/PreferencesContext'

interface Flake {
  x: number
  y: number
  radius: number
  speed: number
  drift: number
  phase: number
  opacity: number
}

function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let flakes: Flake[] = []
    let frame = 0

    const makeFlakes = () => {
      const count = Math.min(90, Math.max(26, Math.round(width / 22)))
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() * 2.2,
        speed: 0.18 + Math.random() * 0.55,
        drift: 0.1 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.18 + Math.random() * 0.5,
      }))
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      makeFlakes()
    }

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height)
      for (const flake of flakes) {
        context.beginPath()
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2)
        context.fillStyle = `rgba(255, 248, 220, ${flake.opacity})`
        context.fill()
        if (!reduced) {
          flake.y += flake.speed
          flake.x += Math.sin(time / 2800 + flake.phase) * flake.drift
          if (flake.y - flake.radius > height) {
            flake.y = -flake.radius
            flake.x = Math.random() * width
          }
          if (flake.x < -flake.radius) flake.x = width + flake.radius
          if (flake.x > width + flake.radius) flake.x = -flake.radius
        }
      }
      if (!reduced) frame = window.requestAnimationFrame(draw)
    }

    resize()
    draw(0)
    window.addEventListener('resize', resize)

    return () => {
      window.removeEventListener('resize', resize)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />
}

export function ThemeEffects() {
  const { theme } = usePreferences()
  return theme === 'christmas' ? <Snowfall /> : null
}
