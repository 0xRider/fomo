import { useReadContract, useBlockNumber } from 'wagmi'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS, EXPECTED_CHAIN_ID } from '../contracts/LastBuyerGame'

export function useGameState() {
  const queryClient = useQueryClient()

  const { data: blockNumber } = useBlockNumber({ watch: true, chainId: EXPECTED_CHAIN_ID as 31337 | 84532 | 8453 })

  const { data, isLoading, error, queryKey } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    functionName: 'getGameState',
    chainId: EXPECTED_CHAIN_ID as 31337 | 84532 | 8453,
  })

  // Refetch on new blocks
  useEffect(() => {
    if (blockNumber) {
      queryClient.invalidateQueries({ queryKey })
    }
  }, [blockNumber, queryClient, queryKey])

  if (!data) {
    return {
      roundId: undefined,
      endTime: undefined,
      pot: undefined,
      lastBuyer: undefined,
      roundActive: undefined,
      totalKeys: undefined,
      currentKeyPrice: undefined,
      isLoading,
      error,
    }
  }

  const [roundId, endTime, pot, lastBuyer, roundActive, totalKeys, currentKeyPrice] = data

  return {
    roundId,
    endTime,
    pot,
    lastBuyer,
    roundActive,
    totalKeys,
    currentKeyPrice,
    isLoading,
    error,
  }
}

export function useBlockTimestamp() {
  const { data: blockNumber } = useBlockNumber({ watch: true })

  // For simplicity, we'll use Date.now() but acknowledge this isn't ideal
  // In production, you'd want to fetch the actual block timestamp
  // For Base L2, timestamps are close enough to wall clock that this works
  return {
    timestamp: blockNumber ? BigInt(Math.floor(Date.now() / 1000)) : undefined,
    blockNumber,
  }
}
