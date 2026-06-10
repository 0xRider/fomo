import { formatEther } from 'viem'
import { useReadContract } from 'wagmi'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { KeyIcon, CoinsIcon } from './Icons'

interface YourPositionProps {
  address: `0x${string}` | undefined
  totalKeys: bigint | undefined
  pot: bigint | undefined
  lastBuyer: string | undefined
  roundActive: boolean | undefined
}

export function YourPosition({ address, totalKeys, pot, lastBuyer, roundActive }: YourPositionProps) {
  const { data: keysData } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    functionName: 'getPlayerKeys',
    args: address ? [address] : undefined,
    query: { enabled: !!CONTRACT_ADDRESS && !!address },
  })

  if (!address) return null
  const yourKeys = keysData ?? 0n
  if (yourKeys === 0n) return null

  const total = totalKeys ?? 0n
  const sharePct = total > 0n ? (Number(yourKeys) / Number(total)) * 100 : 0
  // ~30% of the pot is distributed to keyholders end-of-round (DIVIDENDS_BPS)
  const projectedDividend = pot && total > 0n
    ? (pot * yourKeys * 30n) / (total * 100n)
    : 0n

  const isLeader = !!address && !!lastBuyer && lastBuyer.toLowerCase() === address.toLowerCase()
  const winnerSlice = pot ? (pot * 50n) / 100n : 0n

  return (
    <div className={`your-position ${isLeader ? 'is-leader' : ''}`}>
      <div className="yp-header">
        <span className="yp-title">Your Position</span>
        {isLeader && roundActive && (
          <span className="yp-leader-flag">YOU&apos;RE THE LEADER</span>
        )}
      </div>
      <div className="yp-grid">
        <div className="yp-stat">
          <KeyIcon size={14} />
          <span className="yp-stat-label">Keys</span>
          <span className="yp-stat-value">{yourKeys.toString()}</span>
          <span className="yp-stat-sub">{sharePct.toFixed(1)}% of round</span>
        </div>
        <div className="yp-stat">
          <CoinsIcon size={14} />
          <span className="yp-stat-label">Est. Dividend</span>
          <span className="yp-stat-value">{formatEther(projectedDividend)} ETH</span>
          <span className="yp-stat-sub">@ end of round</span>
        </div>
        {isLeader && (
          <div className="yp-stat highlight">
            <span className="yp-stat-label">If timer ends now</span>
            <span className="yp-stat-value">+{formatEther(winnerSlice)} ETH</span>
            <span className="yp-stat-sub">winner takes 50%</span>
          </div>
        )}
      </div>
    </div>
  )
}
