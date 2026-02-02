import { useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS, BASE_PRICE, PRICE_INCREMENT } from '../contracts/LastBuyerGame'

// Calculate buy cost for multiple keys using arithmetic sum formula
export function calculateBuyCost(numKeys: number, totalKeysThisRound: bigint): bigint {
  if (numKeys <= 0) return BigInt(0)
  const firstPrice = BASE_PRICE + (totalKeysThisRound * PRICE_INCREMENT)
  const lastPrice = firstPrice + (BigInt(numKeys - 1) * PRICE_INCREMENT)
  return (BigInt(numKeys) * (firstPrice + lastPrice)) / BigInt(2)
}

export function useBuyKey() {
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract()

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  const buy = (numKeys: number = 1, cost: bigint) => {
    if (!CONTRACT_ADDRESS) {
      console.error('Contract address not set')
      return
    }
    if (numKeys === 1) {
      // Use the no-argument version for single key
      writeContract({
        address: CONTRACT_ADDRESS,
        abi: LAST_BUYER_GAME_ABI,
        functionName: 'buy',
        value: cost,
      })
    } else {
      // Use the multi-key version
      writeContract({
        address: CONTRACT_ADDRESS,
        abi: LAST_BUYER_GAME_ABI,
        functionName: 'buy',
        args: [BigInt(numKeys)],
        value: cost,
      })
    }
  }

  return {
    buy,
    isPending,
    isConfirming,
    isSuccess,
    error,
    hash,
    reset,
  }
}

export function useFinalize() {
  const { writeContract, data: hash, isPending, error } = useWriteContract()

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  const finalize = () => {
    if (!CONTRACT_ADDRESS) {
      console.error('Contract address not set')
      return
    }
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: LAST_BUYER_GAME_ABI,
      functionName: 'finalize',
    })
  }

  return {
    finalize,
    isPending,
    isConfirming,
    isSuccess,
    error,
    hash,
  }
}

export function useClaimDividends() {
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract()

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  const claim = (roundId: bigint) => {
    if (!CONTRACT_ADDRESS) {
      console.error('Contract address not set')
      return
    }
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: LAST_BUYER_GAME_ABI,
      functionName: 'claimDividends',
      args: [roundId],
    })
  }

  return {
    claim,
    isPending,
    isConfirming,
    isSuccess,
    error,
    hash,
    reset,
  }
}

export function usePlayerKeys(address: `0x${string}` | undefined) {
  const { data, isLoading, refetch } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    functionName: 'getPlayerKeys',
    args: address ? [address] : undefined,
    query: {
      enabled: !!CONTRACT_ADDRESS && !!address,
    },
  })

  return {
    playerKeys: data ?? BigInt(0),
    isLoading,
    refetch,
  }
}

export function useClaimableDividends(address: `0x${string}` | undefined, roundId: bigint) {
  const { data, isLoading, refetch } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    functionName: 'getClaimableDividends',
    args: address ? [address, roundId] : undefined,
    query: {
      enabled: !!CONTRACT_ADDRESS && !!address && roundId > BigInt(0),
    },
  })

  return {
    claimable: data ?? BigInt(0),
    isLoading,
    refetch,
  }
}

export function useBuyQuote(numKeys: number) {
  const { data, isLoading } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    functionName: 'getBuyQuote',
    args: [BigInt(numKeys)],
    query: {
      enabled: !!CONTRACT_ADDRESS && numKeys > 0,
    },
  })

  return {
    cost: data?.[0] ?? BigInt(0),
    avgPrice: data?.[1] ?? BigInt(0),
    isLoading,
  }
}
