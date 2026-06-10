import { useWatchContractEvent, usePublicClient } from 'wagmi'
import { useState, useCallback, useEffect, useRef } from 'react'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { formatEther, parseAbiItem } from 'viem'
import { INDEXER_BASE_URL, fetchBuys } from '../api/indexer'

export interface BuyEvent {
  buyer: string
  roundId: bigint
  numKeys: bigint
  cost: bigint
  newEndTime: bigint
  timestamp: number
  txHash?: string
}

export interface RoundEndedEvent {
  roundId: bigint
  winner: string
  payout: bigint
  dividendPool: bigint
  timestamp: number
}

const STORAGE_KEY = 'fomo_recent_buys'

interface StoredBuyEvent {
  buyer: string
  roundId: string
  numKeys: string
  cost: string
  newEndTime: string
  timestamp: number
  txHash?: string
}

function loadFromStorage(): BuyEvent[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return []
    const parsed: StoredBuyEvent[] = JSON.parse(stored)
    return parsed.map((b) => ({
      buyer: b.buyer,
      roundId: BigInt(b.roundId),
      numKeys: BigInt(b.numKeys ?? '1'),
      cost: BigInt(b.cost ?? '0'),
      newEndTime: BigInt(b.newEndTime),
      timestamp: b.timestamp,
      txHash: b.txHash,
    }))
  } catch {
    return []
  }
}

function saveToStorage(buys: BuyEvent[]) {
  const toStore: StoredBuyEvent[] = buys.map((b) => ({
    buyer: b.buyer,
    roundId: b.roundId.toString(),
    numKeys: b.numKeys.toString(),
    cost: b.cost.toString(),
    newEndTime: b.newEndTime.toString(),
    timestamp: b.timestamp,
    txHash: b.txHash,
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
        setRecentBuys([])
        localStorage.removeItem(STORAGE_KEY)
        hasFetchedRef.current = false
      }
    }
    lastRoundIdRef.current = currentRoundId
  }, [currentRoundId])

  // Fetch historical Buy events on mount. Prefer the indexer; fall back to
  // direct chain logs (Anvil only — public RPCs reject `fromBlock: 0`).
  useEffect(() => {
    if (!CONTRACT_ADDRESS || hasFetchedRef.current) return
    if (currentRoundId === undefined) return

    const controller = new AbortController()
    const run = async () => {
      hasFetchedRef.current = true
      try {
        if (INDEXER_BASE_URL) {
          const rows = await fetchBuys({ roundId: currentRoundId, limit: maxBuys }, controller.signal)
          const historical: BuyEvent[] = rows.map((b) => ({
            buyer: b.buyer,
            roundId: BigInt(b.roundId),
            numKeys: BigInt(b.numKeys),
            cost: BigInt(b.cost),
            newEndTime: BigInt(b.newEndTime),
            timestamp: Date.now(),
            txHash: b.txHash,
          }))
          if (historical.length > 0) {
            setRecentBuys(historical)
            saveToStorage(historical)
          }
          return
        }

        if (!publicClient) return
        const logs = await publicClient.getLogs({
          address: CONTRACT_ADDRESS,
          event: parseAbiItem('event Buy(address indexed buyer, uint256 indexed roundId, uint256 numKeys, uint256 cost, uint256 newEndTime)'),
          fromBlock: 0n,
          toBlock: 'latest',
        })

        const historicalBuys: BuyEvent[] = logs
          .filter((log) => log.args.roundId === currentRoundId)
          .map((log) => ({
            buyer: log.args.buyer!,
            roundId: log.args.roundId!,
            numKeys: log.args.numKeys!,
            cost: log.args.cost!,
            newEndTime: log.args.newEndTime!,
            timestamp: Date.now(),
            txHash: log.transactionHash,
          }))
          .reverse()
          .slice(0, maxBuys)

        if (historicalBuys.length > 0) {
          setRecentBuys(historicalBuys)
          saveToStorage(historicalBuys)
        }
      } catch (e) {
        if ((e as { name?: string }).name !== 'AbortError') {
          console.error('Failed to fetch historical buys:', e)
        }
      }
    }

    run()
    return () => controller.abort()
  }, [publicClient, currentRoundId, maxBuys])

  useWatchContractEvent({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    eventName: 'Buy',
    onLogs(logs) {
      const newBuys: BuyEvent[] = logs.map((log) => ({
        buyer: log.args.buyer!,
        roundId: log.args.roundId!,
        numKeys: log.args.numKeys!,
        cost: log.args.cost!,
        newEndTime: log.args.newEndTime!,
        timestamp: Date.now(),
        txHash: log.transactionHash,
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
          dividendPool: log.args.dividendPool ?? 0n,
          timestamp: Date.now(),
        })
      }
    },
  })

  const clearLastRound = useCallback(() => setLastRoundEnded(null), [])

  return { lastRoundEnded, clearLastRound }
}

export function formatPayoutDisplay(payout: bigint): string {
  const eth = formatEther(payout)
  const num = parseFloat(eth)
  if (num >= 1) return `${num.toFixed(3)} ETH`
  if (num >= 0.01) return `${num.toFixed(4)} ETH`
  return `${eth} ETH`
}
