import { usePastWinners, formatWinnerPayout } from '../hooks/usePastWinners'
import { TrophyIcon, ChartIcon, UserIcon, CoinsIcon } from './Icons'

export function Leaderboard() {
  const { winners, isLoading } = usePastWinners()

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  if (isLoading) {
    return (
      <div className="leaderboard">
        <h3>
          <TrophyIcon size={16} className="section-icon" />
          <span>Past Winners</span>
        </h3>
        <p className="loading-text">Loading...</p>
      </div>
    )
  }

  if (winners.length === 0) {
    return (
      <div className="leaderboard">
        <h3>
          <TrophyIcon size={16} className="section-icon" />
          <span>Past Winners</span>
        </h3>
        <p className="no-winners">No winners yet. Be the first!</p>
      </div>
    )
  }

  // Calculate stats
  const totalPayout = winners.reduce((sum, w) => sum + w.payout, 0n)
  const uniqueWinners = new Set(winners.map((w) => w.winner)).size

  return (
    <div className="leaderboard">
      <h3>
        <TrophyIcon size={16} className="section-icon" />
        <span>Past Winners</span>
      </h3>

      <div className="leaderboard-stats">
        <div className="lb-stat">
          <ChartIcon size={14} className="lb-icon" />
          <span className="lb-stat-value">{winners.length}</span>
          <span className="lb-stat-label">Rounds</span>
        </div>
        <div className="lb-stat">
          <CoinsIcon size={14} className="lb-icon" />
          <span className="lb-stat-value">{formatWinnerPayout(totalPayout)}</span>
          <span className="lb-stat-label">Total Won</span>
        </div>
        <div className="lb-stat">
          <UserIcon size={14} className="lb-icon" />
          <span className="lb-stat-value">{uniqueWinners}</span>
          <span className="lb-stat-label">Winners</span>
        </div>
      </div>

      <ul className="winners-list">
        {winners.slice(0, 10).map((winner) => (
          <li key={winner.transactionHash} className="winner-item">
            <div className="winner-round">#{winner.roundId.toString()}</div>
            <div className="winner-address">{formatAddress(winner.winner)}</div>
            <div className="winner-payout">{formatWinnerPayout(winner.payout)}</div>
          </li>
        ))}
      </ul>

      {winners.length > 10 && (
        <p className="more-winners">+ {winners.length - 10} more rounds</p>
      )}
    </div>
  )
}
