import { useWatchContractEvent, usePublicClient } from 'wagmi'
import { useState, useCallback, useEffect, useRef } from 'react'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { formatEther, parseAbiItem } from 'viem'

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

const STORAGE_KEY = 'fomo_recent_buys'

interface StoredBuyEvent {
  buyer: string
  roundId: string
  newEndTime: string
  timestamp: number
}

function loadFromStorage(): BuyEvent[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return []
    const parsed: StoredBuyEvent[] = JSON.parse(stored)
    return parsed.map((b) => ({
      buyer: b.buyer,
      roundId: BigInt(b.roundId),
      newEndTime: BigInt(b.newEndTime),
      timestamp: b.timestamp,
    }))
  } catch {
    return []
  }
}

function saveToStorage(buys: BuyEvent[]) {
  const toStore: StoredBuyEvent[] = buys.map((b) => ({
    buyer: b.buyer,
    roundId: b.roundId.toString(),
    newEndTime: b.newEndTime.toString(),
    timestamp: b.timestamp,
  }))
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore))
}

export function useRecentBuys(maxBuys = 10, currentRoundId?: bigint) {
  const [recentBuys, setRecentBuys] = useState<BuyEvent[]>(() => loadFromStorage())
  const publicClient = usePublicClient()
  const hasFetchedRef = useRef(false)
  const lastRoundIdRef = useRef<bigint | undefined>(undefined)

  // Clear localStorage when round changes
  useEffect(() => {
    if (currentRoundId !== undefined && lastRoundIdRef.current !== undefined) {
      if (currentRoundId !== lastRoundIdRef.current) {
        // Round changed - clear old buys
        setRecentBuys([])
        localStorage.removeItem(STORAGE_KEY)
        hasFetchedRef.current = false
      }
    }
    lastRoundIdRef.current = currentRoundId
  }, [currentRoundId])

  // Fetch historical Buy events on mount
  useEffect(() => {
    if (!publicClient || !CONTRACT_ADDRESS || hasFetchedRef.current) return
    if (currentRoundId === undefined) return

    const fetchHistoricalBuys = async () => {
      hasFetchedRef.current = true
      try {
        const logs = await publicClient.getLogs({
          address: CONTRACT_ADDRESS,
          event: parseAbiItem('event Buy(address indexed buyer, uint256 indexed roundId, uint256 newEndTime)'),
          fromBlock: 0n,
          toBlock: 'latest',
        })

        // Filter to current round and convert
        const historicalBuys: BuyEvent[] = logs
          .filter((log) => log.args.roundId === currentRoundId)
          .map((log) => ({
            buyer: log.args.buyer!,
            roundId: log.args.roundId!,
            newEndTime: log.args.newEndTime!,
            timestamp: Date.now(),
          }))
          .reverse() // Most recent first
          .slice(0, maxBuys)

        if (historicalBuys.length > 0) {
          setRecentBuys(historicalBuys)
          saveToStorage(historicalBuys)
        }
      } catch (e) {
        console.error('Failed to fetch historical buys:', e)
      }
    }

    fetchHistoricalBuys()
  }, [publicClient, currentRoundId, maxBuys])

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

      setRecentBuys((prev) => {
        const updated = [...newBuys, ...prev].slice(0, maxBuys)
        saveToStorage(updated)
        return updated
      })
    },
  })

  const clearBuys = useCallback(() => {
    setRecentBuys([])
    localStorage.removeItem(STORAGE_KEY)
  }, [])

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
