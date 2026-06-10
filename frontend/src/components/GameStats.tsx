import { useEffect, useRef, useState } from 'react'
import { formatEther } from 'viem'
import { HistoryIcon, EthIcon, UserIcon, KeyIcon } from './Icons'
import { useAnimatedNumber } from '../hooks/useAnimatedNumber'

interface GameStatsProps {
  pot: bigint | undefined
  lastBuyer: string | undefined
  roundId: bigint | undefined
  totalKeys?: bigint
  yourAddress?: string
}

function formatPotDisplay(num: number): string {
  if (num >= 100) return num.toFixed(2)
  if (num >= 1) return num.toFixed(3)
  if (num >= 0.001) return num.toFixed(5)
  return num.toFixed(6)
}

export function GameStats({ pot, lastBuyer, roundId, totalKeys, yourAddress }: GameStatsProps) {
  const potNum = pot !== undefined ? Number(formatEther(pot)) : 0
  const animatedPot = useAnimatedNumber(potNum, 700)

  // Briefly flash the pot when it grows. Track previous and trigger CSS class.
  const prevPotRef = useRef<number>(potNum)
  const [bump, setBump] = useState(false)
  useEffect(() => {
    if (potNum > prevPotRef.current + 1e-9) {
      setBump(true)
      const id = setTimeout(() => setBump(false), 500)
      prevPotRef.current = potNum
      return () => clearTimeout(id)
    }
    prevPotRef.current = potNum
  }, [potNum])

  const formatAddress = (address: string) => {
    if (address === '0x0000000000000000000000000000000000000000') return 'No one yet'
    if (yourAddress && address.toLowerCase() === yourAddress.toLowerCase()) return 'You'
    return `${address.slice(0, 6)}…${address.slice(-4)}`
  }

  const isYouLeader =
    yourAddress && lastBuyer && lastBuyer.toLowerCase() === yourAddress.toLowerCase()

  return (
    <div className="game-stats">
      <div className="stat">
        <div className="stat-icon">
          <HistoryIcon size={16} />
        </div>
        <label>Round</label>
        <span className="stat-value">#{roundId?.toString() ?? '-'}</span>
      </div>

      <div className={`stat pot ${bump ? 'bump' : ''}`}>
        <div className="stat-icon pot-icon">
          <EthIcon size={20} />
        </div>
        <label>Pot</label>
        <span className="stat-value">
          {pot !== undefined ? `${formatPotDisplay(animatedPot)} ETH` : '-'}
        </span>
      </div>

      <div className="stat">
        <div className="stat-icon">
          <KeyIcon size={16} />
        </div>
        <label>Keys Sold</label>
        <span className="stat-value">{totalKeys?.toString() ?? '0'}</span>
      </div>

      <div className={`stat ${isYouLeader ? 'leader-you' : ''}`}>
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
