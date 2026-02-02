import { formatEther } from 'viem'
import { HistoryIcon, EthIcon, UserIcon, KeyIcon } from './Icons'

interface GameStatsProps {
  pot: bigint | undefined
  lastBuyer: string | undefined
  roundId: bigint | undefined
  totalKeys?: bigint
}

export function GameStats({ pot, lastBuyer, roundId, totalKeys }: GameStatsProps) {
  const formatAddress = (address: string) => {
    if (address === '0x0000000000000000000000000000000000000000') {
      return 'No one yet'
    }
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  return (
    <div className="game-stats">
      <div className="stat">
        <div className="stat-icon">
          <HistoryIcon size={16} />
        </div>
        <label>Round</label>
        <span className="stat-value">#{roundId?.toString() ?? '-'}</span>
      </div>

      <div className="stat pot">
        <div className="stat-icon pot-icon">
          <EthIcon size={20} />
        </div>
        <label>Pot</label>
        <span className="stat-value">
          {pot !== undefined ? `${formatEther(pot)} ETH` : '-'}
        </span>
      </div>

      <div className="stat">
        <div className="stat-icon">
          <KeyIcon size={16} />
        </div>
        <label>Keys Sold</label>
        <span className="stat-value">{totalKeys?.toString() ?? '0'}</span>
      </div>

      <div className="stat">
        <div className="stat-icon">
          <UserIcon size={16} />
        </div>
        <label>Leader</label>
        <span className="stat-value address">
          {lastBuyer ? formatAddress(lastBuyer) : '-'}
        </span>
      </div>
    </div>
  )
}
