import type { RoundEndedEvent } from '../hooks/useRecentBuys'
import { formatPayoutDisplay } from '../hooks/useRecentBuys'

interface WinnerModalProps {
  roundEnded: RoundEndedEvent | null
  onClose: () => void
}

export function WinnerModal({ roundEnded, onClose }: WinnerModalProps) {
  if (!roundEnded) return null

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Round #{roundEnded.roundId.toString()} Ended!</h2>
        <div className="winner-info">
          <p className="winner-label">Winner</p>
          <p className="winner-address">{formatAddress(roundEnded.winner)}</p>
          <p className="payout-label">Payout</p>
          <p className="payout-amount">{formatPayoutDisplay(roundEnded.payout)}</p>
        </div>
        <button className="modal-close" onClick={onClose}>
          Continue Playing
        </button>
      </div>
    </div>
  )
}
