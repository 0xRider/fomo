import { useEffect, useState } from 'react'
import { formatEther } from 'viem'
import type { BuyEvent } from '../hooks/useRecentBuys'
import { FlameIcon } from './Icons'

interface LiveTickerProps {
  buys: BuyEvent[]
}

function formatAddr(a: string) {
  if (a === '0x0000000000000000000000000000000000000000') return 'someone'
  return `${a.slice(0, 6)}…${a.slice(-4)}`
}

function timeAgo(ts: number, now: number) {
  const s = Math.max(0, Math.floor((now - ts) / 1000))
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m`
  return `${Math.floor(s / 3600)}h`
}

export function LiveTicker({ buys }: LiveTickerProps) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(id)
  }, [])

  if (buys.length === 0) return null

  // Show last 6 in newest-first order
  const items = buys.slice(0, 6)

  return (
    <div className="live-ticker" aria-label="Recent activity">
      <div className="live-ticker-pulse">
        <span className="live-dot" aria-hidden="true" />
        <span>LIVE</span>
      </div>
      <div className="live-ticker-track">
        {items.map((b, i) => (
          <div key={`${b.txHash ?? b.timestamp}-${i}`} className="live-ticker-item">
            <FlameIcon size={12} />
            <span className="lt-addr">{formatAddr(b.buyer)}</span>
            <span className="lt-action">
              bought {b.numKeys.toString()}
              {b.numKeys === 1n ? ' key' : ' keys'}
            </span>
            <span className="lt-cost">{formatEther(b.cost)} ETH</span>
            <span className="lt-time">{timeAgo(b.timestamp, now)} ago</span>
          </div>
        ))}
      </div>
    </div>
  )
}
