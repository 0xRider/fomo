import { useEffect, useRef } from 'react'

interface ConfettiProps {
  active: boolean
  durationMs?: number
  particleCount?: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vrot: number
  size: number
  color: string
  shape: 'rect' | 'circle' | 'tri'
  life: number
}

const COLORS = ['#ff6b6b', '#feca57', '#4ade80', '#8b5cf6', '#22d3ee', '#fb923c']

export function Confetti({ active, durationMs = 2400, particleCount = 140 }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const particlesRef = useRef<Particle[]>([])
  const rafRef = useRef<number | null>(null)
  const startRef = useRef<number>(0)

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const resize = () => {
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const w = canvas.clientWidth
    // Spawn from top, mostly downward — feels like a celebratory burst
    particlesRef.current = Array.from({ length: particleCount }, () => ({
      x: w / 2 + (Math.random() - 0.5) * w * 0.3,
      y: -10 - Math.random() * 30,
      vx: (Math.random() - 0.5) * 6,
      vy: 2 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.3,
      size: 4 + Math.random() * 8,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      shape: (['rect', 'circle', 'tri'] as const)[Math.floor(Math.random() * 3)],
      life: 1,
    }))

    startRef.current = performance.now()

    const tick = (ts: number) => {
      const elapsed = ts - startRef.current
      const w2 = canvas.clientWidth
      const h2 = canvas.clientHeight

      ctx.clearRect(0, 0, w2, h2)

      const fadeStart = durationMs * 0.6
      const fadeFactor = elapsed > fadeStart ? Math.max(0, 1 - (elapsed - fadeStart) / (durationMs - fadeStart)) : 1

      for (const p of particlesRef.current) {
        p.vy += 0.12 // gravity
        p.vx *= 0.995
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vrot
        p.life = fadeFactor

        ctx.save()
        ctx.globalAlpha = p.life
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        } else if (p.shape === 'circle') {
          ctx.beginPath()
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.moveTo(0, -p.size / 2)
          ctx.lineTo(p.size / 2, p.size / 2)
          ctx.lineTo(-p.size / 2, p.size / 2)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
      }

      if (elapsed < durationMs) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        ctx.clearRect(0, 0, w2, h2)
        particlesRef.current = []
      }
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      window.removeEventListener('resize', resize)
      const w3 = canvas.clientWidth
      const h3 = canvas.clientHeight
      ctx.clearRect(0, 0, w3, h3)
    }
  }, [active, durationMs, particleCount])

  return (
    <canvas
      ref={canvasRef}
      className="confetti-canvas"
      aria-hidden="true"
    />
  )
}
