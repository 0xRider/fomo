import { useMemo } from 'react'
import type { BuyEvent } from '../hooks/useRecentBuys'

interface PotSparklineProps {
  buys: BuyEvent[]
  currentPot: bigint
}

// Tiny inline SVG showing pot growth across recent buys this round.
export function PotSparkline({ buys, currentPot }: PotSparklineProps) {
  const points = useMemo(() => {
    if (buys.length < 2) return [] as { x: number; y: number }[]
    // Buys are stored newest-first; reverse for chronological order
    const ordered = [...buys].reverse()
    const series: number[] = []
    let running = 0
    for (const b of ordered) {
      running += Number(b.cost) / 1e18
      series.push(running)
    }
    // Tail value is the current pot, not just sum-of-costs (per-buy dividends are taken out).
    series.push(Number(currentPot) / 1e18)

    const max = Math.max(...series, 0.0001)
    const min = Math.min(...series)
    const range = Math.max(max - min, max * 0.1, 0.0001)
    const width = 100
    const height = 28
    return series.map((v, i) => ({
      x: (i / (series.length - 1)) * width,
      y: height - ((v - min) / range) * (height - 4) - 2,
    }))
  }, [buys, currentPot])

  if (points.length < 2) return null

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ')
  const area = `M0 28 L${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} ${path.slice(2)} L${points[points.length - 1].x.toFixed(2)} 28 Z`

  return (
    <svg className="pot-sparkline" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4ade80" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#4ade80" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#sparkFill)" />
      <path d={path} fill="none" stroke="#4ade80" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
