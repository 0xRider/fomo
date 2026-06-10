import { useAccount, useSwitchChain } from 'wagmi'
import { useBuyKey, useBuyQuote, usePlayerKeys } from '../hooks/useGameActions'
import { useTxToasts } from '../hooks/useTxToasts'
import { useState, useEffect } from 'react'
import { formatEther } from 'viem'
import { KeyIcon, TimerIcon, FlameIcon } from './Icons'
import { EXPECTED_CHAIN_ID } from '../contracts/LastBuyerGame'
import { getChainMeta } from '../wagmi'

const LOADING_MESSAGES = [
  'Securing your position...',
  'Fueling the pot...',
  'Keys are hot!',
  'Stoking the FOMO...',
]

interface BuyButtonProps {
  isExpired: boolean
  timeRemaining: number
  disabled?: boolean
  currentKeyPrice?: bigint
  totalKeys?: bigint
}

export function BuyButton({ isExpired, timeRemaining, disabled, currentKeyPrice, totalKeys: _totalKeys }: BuyButtonProps) {
  // NOTE: use account.chainId (the wallet's actual chain) rather than
  // useChainId(), which only reflects wallet chains that are in wagmi's
  // configured chains list. With chains scoped to the deployment target, a
  // wallet on Ethereum mainnet would otherwise read as the default chain and
  // wrong-network detection would never trigger.
  const { address, isConnected, chainId: walletChainId } = useAccount()
  const { switchChain } = useSwitchChain()
  const { buy, isPending, isConfirming, isSuccess, hash, error, reset } = useBuyKey()
  const { playerKeys } = usePlayerKeys(address)

  useTxToasts(
    { hash, isPending, isConfirming, isSuccess, error },
    { pendingTitle: 'Buying keys', successTitle: 'Keys purchased!', successMessage: 'You are now the leader.' }
  )

  const [numKeys, setNumKeys] = useState(1)
  const [clickCooldown, setClickCooldown] = useState(false)
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0)

  const { cost, avgPrice } = useBuyQuote(numKeys)

  // Rotate loading messages during isConfirming
  useEffect(() => {
    if (!isConfirming) {
      setLoadingMessageIndex(0)
      return
    }
    const interval = setInterval(() => {
      setLoadingMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length)
    }, 1500)
    return () => clearInterval(interval)
  }, [isConfirming])

  // Reset after successful purchase
  useEffect(() => {
    if (isSuccess) {
      setNumKeys(1)
      reset()
    }
  }, [isSuccess, reset])

  // Prevent spam clicks
  useEffect(() => {
    if (clickCooldown) {
      const timer = setTimeout(() => setClickCooldown(false), 2000)
      return () => clearTimeout(timer)
    }
  }, [clickCooldown])

  const isWrongNetwork = isConnected && walletChainId !== EXPECTED_CHAIN_ID
  const showWarning = timeRemaining > 0 && timeRemaining <= 60 // 1 minute warning
  const isLoading = isPending || isConfirming

  const handleClick = () => {
    if (isWrongNetwork) {
      switchChain({ chainId: EXPECTED_CHAIN_ID as 31337 | 84532 | 8453 })
      return
    }

    if (!isLoading && !clickCooldown && !isExpired && cost > BigInt(0)) {
      setClickCooldown(true)
      buy(numKeys, cost)
    }
  }

  const handleNumKeysChange = (value: number) => {
    if (value >= 1 && value <= 100) {
      setNumKeys(value)
    }
  }

  const getButtonText = () => {
    if (!isConnected) return 'Connect Wallet'
    if (isWrongNetwork) return `Switch to ${getChainMeta(EXPECTED_CHAIN_ID).name}`
    if (isExpired) return 'Round Expired'
    if (isPending) return 'Confirm in Wallet...'
    if (isConfirming) return LOADING_MESSAGES[loadingMessageIndex]
    if (cost > BigInt(0)) {
      return `Buy ${numKeys} Key${numKeys > 1 ? 's' : ''} (${formatEther(cost)} ETH)`
    }
    return 'Buy Key'
  }

  const isDisabled =
    disabled ||
    !isConnected ||
    isExpired ||
    isLoading ||
    clickCooldown

  const formatPrice = (price: bigint | undefined) => {
    if (!price) return '...'
    return formatEther(price)
  }

  return (
    <div className="buy-button-container">
      {showWarning && (
        <div className="time-warning">
          <TimerIcon size={14} />
          <span>Less than 1 minute remaining!</span>
        </div>
      )}

      {isConnected && !isExpired && !isWrongNetwork && (
        <div className="key-selector">
          <div className="key-count-row">
            <button
              className="key-adjust-btn"
              onClick={() => handleNumKeysChange(numKeys - 1)}
              disabled={numKeys <= 1 || isLoading}
            >
              -
            </button>
            <input
              type="number"
              value={numKeys}
              onChange={(e) => handleNumKeysChange(parseInt(e.target.value) || 1)}
              min={1}
              max={100}
              disabled={isLoading}
              className="key-input"
            />
            <button
              className="key-adjust-btn"
              onClick={() => handleNumKeysChange(numKeys + 1)}
              disabled={numKeys >= 100 || isLoading}
            >
              +
            </button>
          </div>
          <div className="price-info">
            <span className="price-label">Current Price:</span>
            <span className="price-value">{formatPrice(currentKeyPrice)} ETH</span>
          </div>
          {numKeys > 1 && (
            <div className="price-info">
              <span className="price-label">Avg Price:</span>
              <span className="price-value">{formatPrice(avgPrice)} ETH</span>
            </div>
          )}
          <div className="price-info total">
            <span className="price-label">Total Cost:</span>
            <span className="price-value">{formatPrice(cost)} ETH</span>
          </div>
          {playerKeys > BigInt(0) && (
            <div className="your-keys">
              Your Keys: {playerKeys.toString()}
            </div>
          )}
        </div>
      )}

      <button
        className={`buy-button ${isWrongNetwork ? 'switch-network' : ''} ${showWarning ? 'warning' : ''} ${isLoading ? 'loading-state' : ''}`}
        onClick={handleClick}
        disabled={isDisabled && !isWrongNetwork}
      >
        {isLoading ? (
          <FlameIcon size={20} className="btn-icon loading-icon" />
        ) : (
          !isWrongNetwork && !isExpired && isConnected && (
            <KeyIcon size={20} className="btn-icon" />
          )
        )}
        <span>{getButtonText()}</span>
      </button>
    </div>
  )
}
