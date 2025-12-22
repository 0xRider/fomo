import { useAccount, useChainId, useSwitchChain } from 'wagmi'
import { useBuyKey } from '../hooks/useGameActions'
import { useState, useEffect } from 'react'

interface BuyButtonProps {
  isExpired: boolean
  timeRemaining: number
  disabled?: boolean
}

// Localhost Anvil chain
const EXPECTED_CHAIN_ID = 31337

export function BuyButton({ isExpired, timeRemaining, disabled }: BuyButtonProps) {
  const { isConnected } = useAccount()
  const chainId = useChainId()
  const { switchChain } = useSwitchChain()
  const { buy, isPending, isConfirming } = useBuyKey()

  const [clickCooldown, setClickCooldown] = useState(false)

  // Prevent spam clicks
  useEffect(() => {
    if (clickCooldown) {
      const timer = setTimeout(() => setClickCooldown(false), 2000)
      return () => clearTimeout(timer)
    }
  }, [clickCooldown])

  const isWrongNetwork = chainId !== EXPECTED_CHAIN_ID
  const showWarning = timeRemaining > 0 && timeRemaining <= 10
  const isLoading = isPending || isConfirming

  const handleClick = () => {
    if (isWrongNetwork) {
      switchChain({ chainId: EXPECTED_CHAIN_ID })
      return
    }

    if (!isLoading && !clickCooldown && !isExpired) {
      setClickCooldown(true)
      buy()
    }
  }

  const getButtonText = () => {
    if (!isConnected) return 'Connect Wallet'
    if (isWrongNetwork) return 'Switch to Localhost'
    if (isExpired) return 'Round Expired'
    if (isPending) return 'Confirm in Wallet...'
    if (isConfirming) return 'Processing...'
    return 'Buy Key (0.001 ETH)'
  }

  const isDisabled =
    disabled ||
    !isConnected ||
    isExpired ||
    isLoading ||
    clickCooldown

  return (
    <div className="buy-button-container">
      {showWarning && (
        <div className="time-warning">Less than 10 seconds remaining!</div>
      )}
      <button
        className={`buy-button ${isWrongNetwork ? 'switch-network' : ''} ${showWarning ? 'warning' : ''}`}
        onClick={handleClick}
        disabled={isDisabled && !isWrongNetwork}
      >
        {getButtonText()}
      </button>
    </div>
  )
}
