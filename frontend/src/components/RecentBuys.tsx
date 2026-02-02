import type { BuyEvent } from '../hooks/useRecentBuys'
import { FlameIcon } from './Icons'

interface RecentBuysProps {
  buys: BuyEvent[]
}

export function RecentBuys({ buys }: RecentBuysProps) {
  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  const formatTime = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000)
    if (seconds < 60) return `${seconds}s ago`
    const minutes = Math.floor(seconds / 60)
    return `${minutes}m ago`
  }

  if (buys.length === 0) {
    return (
      <div className="recent-buys">
        <h3>
          <FlameIcon size={16} className="section-icon" />
          <span>Recent Buys</span>
        </h3>
        <p className="no-buys">No buys yet this session</p>
      </div>
    )
  }

  return (
    <div className="recent-buys">
      <h3>
        <FlameIcon size={16} className="section-icon" />
        <span>Recent Buys</span>
      </h3>
      <ul>
        {buys.map((buy, index) => (
          <li key={`${buy.buyer}-${buy.timestamp}-${index}`} className="buy-item">
            <span className="buyer">{formatAddress(buy.buyer)}</span>
            <span className="time">{formatTime(buy.timestamp)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
