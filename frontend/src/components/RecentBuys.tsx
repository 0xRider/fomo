import { useEffect, useState } from 'react'
import { formatEther } from 'viem'
import type { BuyEvent } from '../hooks/useRecentBuys'
import { FlameIcon } from './Icons'

interface RecentBuysProps {
  buys: BuyEvent[]
  yourAddress?: string
}

function formatAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export function RecentBuys({ buys, yourAddress }: RecentBuysProps) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(id)
  }, [])

  const formatTime = (timestamp: number) => {
    const seconds = Math.floor((now - timestamp) / 1000)
    if (seconds < 60) return `${seconds}s ago`
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    return `${Math.floor(minutes / 60)}h ago`
  }

  return (
    <div className="recent-buys">
      <h3>
        <FlameIcon size={16} className="section-icon" />
        <span>Recent Buys</span>
      </h3>
      {buys.length === 0 ? (
        <p className="no-buys">No buys yet this round</p>
      ) : (
        <ul>
          {buys.map((buy, index) => {
            const isYou =
              yourAddress && buy.buyer.toLowerCase() === yourAddress.toLowerCase()
            return (
              <li
                key={`${buy.buyer}-${buy.timestamp}-${index}`}
                className={`buy-item ${index === 0 ? 'new' : ''} ${isYou ? 'is-you' : ''}`}
              >
                <span className="buyer">
                  {isYou ? 'You' : formatAddress(buy.buyer)}
                </span>
                <span className="buy-meta">
                  <span className="buy-keys">
                    {buy.numKeys.toString()}
                    {buy.numKeys === 1n ? ' key' : ' keys'}
                  </span>
                  <span className="buy-cost">{formatEther(buy.cost)} ETH</span>
                </span>
                <span className="time">{formatTime(buy.timestamp)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
