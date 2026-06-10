import { useAccount, useSwitchChain } from 'wagmi'
import { useFinalize } from '../hooks/useGameActions'
import { useTxToasts } from '../hooks/useTxToasts'
import { CheckIcon } from './Icons'
import { EXPECTED_CHAIN_ID } from '../contracts/LastBuyerGame'
import { getChainMeta } from '../wagmi'

interface FinalizeButtonProps {
  isExpired: boolean
  disabled?: boolean
}

export function FinalizeButton({ isExpired, disabled }: FinalizeButtonProps) {
  // See BuyButton — wallet's actual chain, not the wagmi-configured one.
  const { isConnected, chainId: walletChainId } = useAccount()
  const { switchChain } = useSwitchChain()
  const { finalize, isPending, isConfirming, isSuccess, error, hash } = useFinalize()

  useTxToasts(
    { hash, isPending, isConfirming, isSuccess, error: error as Error | null | undefined },
    { pendingTitle: 'Finalizing round', successTitle: 'Round finalized!', successMessage: 'Prize distributed to last buyer.' }
  )

  const isWrongNetwork = isConnected && walletChainId !== EXPECTED_CHAIN_ID
  const isLoading = isPending || isConfirming

  const handleClick = () => {
    if (isWrongNetwork) {
      switchChain({ chainId: EXPECTED_CHAIN_ID as 31337 | 84532 | 8453 })
      return
    }

    if (!isLoading && isExpired) {
      finalize()
    }
  }

  const getButtonText = () => {
    if (!isConnected) return 'Connect Wallet'
    if (isWrongNetwork) return `Switch to ${getChainMeta(EXPECTED_CHAIN_ID).name}`
    if (isPending) return 'Confirm in Wallet...'
    if (isConfirming) return 'Finalizing...'
    return 'Finalize Round'
  }

  const isDisabled =
    disabled ||
    !isConnected ||
    !isExpired ||
    isLoading

  if (!isExpired) {
    return null
  }

  return (
    <button
      className="finalize-button"
      onClick={handleClick}
      disabled={isDisabled && !isWrongNetwork}
    >
      {!isLoading && isConnected && !isWrongNetwork && (
        <CheckIcon size={18} className="btn-icon" />
      )}
      <span>{getButtonText()}</span>
    </button>
  )
}
