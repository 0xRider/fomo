import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS, KEY_PRICE } from '../contracts/LastBuyerGame'

export function useBuyKey() {
  const { writeContract, data: hash, isPending, error } = useWriteContract()

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  })

  const buy = () => {
    if (!CONTRACT_ADDRESS) {
      console.error('Contract address not set')
      return
    }
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: LAST_BUYER_GAME_ABI,
      functionName: 'buy',
      value: KEY_PRICE,
    })
  }

  return {
    buy,
    isPending,
    isConfirming,
    isSuccess,
    error,
    hash,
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
