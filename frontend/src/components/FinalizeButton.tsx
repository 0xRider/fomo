import { useAccount, useChainId, useSwitchChain } from 'wagmi'
import { useFinalize } from '../hooks/useGameActions'
import { CheckIcon } from './Icons'

interface FinalizeButtonProps {
  isExpired: boolean
  disabled?: boolean
}

// Localhost Anvil chain
const EXPECTED_CHAIN_ID = 31337

export function FinalizeButton({ isExpired, disabled }: FinalizeButtonProps) {
  const { isConnected } = useAccount()
  const chainId = useChainId()
  const { switchChain } = useSwitchChain()
  const { finalize, isPending, isConfirming } = useFinalize()

  const isWrongNetwork = chainId !== EXPECTED_CHAIN_ID
  const isLoading = isPending || isConfirming

  const handleClick = () => {
    if (isWrongNetwork) {
      switchChain({ chainId: EXPECTED_CHAIN_ID })
      return
    }

    if (!isLoading && isExpired) {
      finalize()
    }
  }

  const getButtonText = () => {
    if (!isConnected) return 'Connect Wallet'
    if (isWrongNetwork) return 'Switch Network'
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
