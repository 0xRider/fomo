import { formatEther } from 'viem'

interface GameStatsProps {
  pot: bigint | undefined
  lastBuyer: string | undefined
  roundId: bigint | undefined
}

export function GameStats({ pot, lastBuyer, roundId }: GameStatsProps) {
  const formatAddress = (address: string) => {
    if (address === '0x0000000000000000000000000000000000000000') {
      return 'No one yet'
    }
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  return (
    <div className="game-stats">
      <div className="stat">
        <label>Round</label>
        <span className="stat-value">#{roundId?.toString() ?? '-'}</span>
      </div>

      <div className="stat pot">
        <label>Pot</label>
        <span className="stat-value">
          {pot !== undefined ? `${formatEther(pot)} ETH` : '-'}
        </span>
      </div>

      <div className="stat">
        <label>Last Buyer</label>
        <span className="stat-value address">
          {lastBuyer ? formatAddress(lastBuyer) : '-'}
        </span>
      </div>
    </div>
  )
}
