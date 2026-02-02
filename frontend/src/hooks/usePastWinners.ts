import { useEffect, useState } from 'react'
import { usePublicClient } from 'wagmi'
import { parseAbiItem, formatEther } from 'viem'
import { CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'

export interface PastWinner {
  roundId: bigint
  winner: string
  payout: bigint
  blockNumber: bigint
  transactionHash: string
}

const STORAGE_KEY = 'fomo_past_winners'

export function usePastWinners() {
  const [winners, setWinners] = useState<PastWinner[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const publicClient = usePublicClient()

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        // Convert string values back to bigint
        const restored = parsed.map((w: any) => ({
          ...w,
          roundId: BigInt(w.roundId),
          payout: BigInt(w.payout),
          blockNumber: BigInt(w.blockNumber),
        }))
        setWinners(restored)
      } catch (e) {
        console.error('Failed to parse stored winners:', e)
      }
    }
    setIsLoading(false)
  }, [])

  // Fetch historical events
  useEffect(() => {
    if (!publicClient || !CONTRACT_ADDRESS) return

    const fetchPastWinners = async () => {
      try {
        const logs = await publicClient.getLogs({
          address: CONTRACT_ADDRESS,
          event: parseAbiItem('event RoundEnded(uint256 indexed roundId, address winner, uint256 payout)'),
          fromBlock: 0n,
          toBlock: 'latest',
        })

        const pastWinners: PastWinner[] = logs.map((log) => ({
          roundId: log.args.roundId!,
          winner: log.args.winner!,
          payout: log.args.payout!,
          blockNumber: log.blockNumber,
          transactionHash: log.transactionHash,
        }))

        // Sort by round ID descending (most recent first)
        pastWinners.sort((a, b) => Number(b.roundId - a.roundId))

        setWinners(pastWinners)

        // Store in localStorage (convert bigints to strings for JSON)
        const toStore = pastWinners.map((w) => ({
          ...w,
          roundId: w.roundId.toString(),
          payout: w.payout.toString(),
          blockNumber: w.blockNumber.toString(),
        }))
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore))
      } catch (e) {
        console.error('Failed to fetch past winners:', e)
      }
    }

    fetchPastWinners()
  }, [publicClient])

  // Add new winner when round ends
  const addWinner = (winner: PastWinner) => {
    setWinners((prev) => {
      const updated = [winner, ...prev]
      // Store in localStorage
      const toStore = updated.map((w) => ({
        ...w,
        roundId: w.roundId.toString(),
        payout: w.payout.toString(),
        blockNumber: w.blockNumber.toString(),
      }))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore))
      return updated
    })
  }

  return { winners, isLoading, addWinner }
}

export function formatWinnerPayout(payout: bigint): string {
  const eth = formatEther(payout)
  const num = parseFloat(eth)
  if (num >= 1) {
    return `${num.toFixed(2)} ETH`
  }
  return `${num.toFixed(4)} ETH`
}
