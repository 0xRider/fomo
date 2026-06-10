import { useEffect, useState } from 'react'
import { usePublicClient } from 'wagmi'
import { parseAbiItem, formatEther } from 'viem'
import { CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { INDEXER_BASE_URL, fetchWinners } from '../api/indexer'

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

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        const restored = parsed.map((w: { roundId: string; payout: string; blockNumber: string; winner: string; transactionHash: string }) => ({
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

  useEffect(() => {
    if (!CONTRACT_ADDRESS) return
    const controller = new AbortController()

    const persist = (rows: PastWinner[]) => {
      setWinners(rows)
      const toStore = rows.map((w) => ({
        ...w,
        roundId: w.roundId.toString(),
        payout: w.payout.toString(),
        blockNumber: w.blockNumber.toString(),
      }))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore))
    }

    const run = async () => {
      try {
        if (INDEXER_BASE_URL) {
          const rows = await fetchWinners(100, controller.signal)
          persist(
            rows.map((w) => ({
              roundId: BigInt(w.roundId),
              winner: w.winner,
              payout: BigInt(w.payout),
              blockNumber: BigInt(w.blockNumber),
              transactionHash: w.txHash,
            })),
          )
          return
        }

        // Fallback: scan chain logs directly. Only safe on Anvil — public RPCs
        // cap log ranges and will reject `fromBlock: 0`.
        if (!publicClient) return
        const logs = await publicClient.getLogs({
          address: CONTRACT_ADDRESS,
          event: parseAbiItem('event RoundEnded(uint256 indexed roundId, address winner, uint256 payout, uint256 dividendPool)'),
          fromBlock: 0n,
          toBlock: 'latest',
        })
        const rows: PastWinner[] = logs
          .map((log) => ({
            roundId: log.args.roundId!,
            winner: log.args.winner!,
            payout: log.args.payout!,
            blockNumber: log.blockNumber,
            transactionHash: log.transactionHash,
          }))
          .sort((a, b) => Number(b.roundId - a.roundId))
        persist(rows)
      } catch (e) {
        if ((e as { name?: string }).name !== 'AbortError') {
          console.error('Failed to fetch past winners:', e)
        }
      }
    }

    run()
    return () => controller.abort()
  }, [publicClient])

  const addWinner = (winner: PastWinner) => {
    setWinners((prev) => {
      const updated = [winner, ...prev]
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
