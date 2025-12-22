import { useWatchContractEvent } from 'wagmi'
import { useState, useCallback } from 'react'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { formatEther } from 'viem'

export interface BuyEvent {
  buyer: string
  roundId: bigint
  newEndTime: bigint
  timestamp: number
}

export interface RoundEndedEvent {
  roundId: bigint
  winner: string
  payout: bigint
  timestamp: number
}

export function useRecentBuys(maxBuys = 10) {
  const [recentBuys, setRecentBuys] = useState<BuyEvent[]>([])

  useWatchContractEvent({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    eventName: 'Buy',
    onLogs(logs) {
      const newBuys = logs.map((log) => ({
        buyer: log.args.buyer!,
        roundId: log.args.roundId!,
        newEndTime: log.args.newEndTime!,
        timestamp: Date.now(),
      }))

      setRecentBuys((prev) => [...newBuys, ...prev].slice(0, maxBuys))
    },
  })

  const clearBuys = useCallback(() => setRecentBuys([]), [])

  return { recentBuys, clearBuys }
}

export function useRoundEndedEvents() {
  const [lastRoundEnded, setLastRoundEnded] = useState<RoundEndedEvent | null>(null)

  useWatchContractEvent({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    eventName: 'RoundEnded',
    onLogs(logs) {
      if (logs.length > 0) {
        const log = logs[logs.length - 1]
        setLastRoundEnded({
          roundId: log.args.roundId!,
          winner: log.args.winner!,
          payout: log.args.payout!,
          timestamp: Date.now(),
        })
      }
    },
  })

  const clearLastRound = useCallback(() => setLastRoundEnded(null), [])

  return { lastRoundEnded, clearLastRound }
}

export function formatPayoutDisplay(payout: bigint): string {
  return `${formatEther(payout)} ETH`
}
