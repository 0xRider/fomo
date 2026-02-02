import { useState, useEffect } from 'react'
import { formatEther } from 'viem'
import { useClaimDividends, useClaimableDividends } from '../hooks/useGameActions'

interface DividendsClaimProps {
  address: `0x${string}` | undefined
  currentRoundId: bigint
}

export function DividendsClaim({ address, currentRoundId }: DividendsClaimProps) {
  const [selectedRound, setSelectedRound] = useState<bigint | null>(null)
  const { claim, isPending, isConfirming, isSuccess, reset } = useClaimDividends()

  // Check last 5 rounds for claimable dividends
  const roundsToCheck = []
  for (let i = 1; i <= 5; i++) {
    const roundId = currentRoundId - BigInt(i)
    if (roundId > BigInt(0)) {
      roundsToCheck.push(roundId)
    }
  }

  // Get claimable amounts for each round
  const claimableAmounts = roundsToCheck.map((roundId) => {
    const { claimable } = useClaimableDividends(address, roundId)
    return { roundId, claimable }
  }).filter(({ claimable }) => claimable > BigInt(0))

  // Reset after successful claim
  useEffect(() => {
    if (isSuccess) {
      setSelectedRound(null)
      reset()
    }
  }, [isSuccess, reset])

  const handleClaim = (roundId: bigint) => {
    setSelectedRound(roundId)
    claim(roundId)
  }

  const totalClaimable = claimableAmounts.reduce(
    (acc, { claimable }) => acc + claimable,
    BigInt(0)
  )

  if (claimableAmounts.length === 0) {
    return null
  }

  return (
    <div className="dividends-claim">
      <h3>Claimable Dividends</h3>
      <div className="dividends-total">
        Total: {formatEther(totalClaimable)} ETH
      </div>
      <div className="dividends-list">
        {claimableAmounts.map(({ roundId, claimable }) => (
          <div key={roundId.toString()} className="dividend-row">
            <span className="round-label">Round {roundId.toString()}</span>
            <span className="dividend-amount">{formatEther(claimable)} ETH</span>
            <button
              className="claim-btn"
              onClick={() => handleClaim(roundId)}
              disabled={isPending || isConfirming}
            >
              {selectedRound === roundId && (isPending || isConfirming)
                ? 'Claiming...'
                : 'Claim'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
