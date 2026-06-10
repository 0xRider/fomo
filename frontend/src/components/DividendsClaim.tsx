import { useEffect, useState } from 'react'
import { formatEther } from 'viem'
import { useReadContract } from 'wagmi'
import { useClaimDividends } from '../hooks/useGameActions'
import { useTxToasts } from '../hooks/useTxToasts'
import { LAST_BUYER_GAME_ABI, CONTRACT_ADDRESS } from '../contracts/LastBuyerGame'
import { CoinsIcon } from './Icons'

interface DividendsClaimProps {
  address: `0x${string}` | undefined
  currentRoundId: bigint
}

const ROUNDS_TO_CHECK = 5

interface DividendRowProps {
  address: `0x${string}`
  roundId: bigint
  isClaimingThisRound: boolean
  disabled: boolean
  onClaim: (roundId: bigint) => void
  onAmount: (roundId: bigint, amount: bigint) => void
}

function DividendRow({ address, roundId, isClaimingThisRound, disabled, onClaim, onAmount }: DividendRowProps) {
  const { data: claimable } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: LAST_BUYER_GAME_ABI,
    functionName: 'getClaimableDividends',
    args: [address, roundId],
    query: { enabled: !!CONTRACT_ADDRESS && roundId > 0n },
  })

  const amount = claimable ?? 0n

  useEffect(() => {
    onAmount(roundId, amount)
  }, [roundId, amount, onAmount])

  if (amount <= 0n) return null

  return (
    <div className="dividend-row">
      <span className="round-label">Round #{roundId.toString()}</span>
      <span className="dividend-amount">{formatEther(amount)} ETH</span>
      <button
        className="claim-btn"
        onClick={() => onClaim(roundId)}
        disabled={disabled}
      >
        {isClaimingThisRound ? 'Claiming…' : 'Claim'}
      </button>
    </div>
  )
}

export function DividendsClaim({ address, currentRoundId }: DividendsClaimProps) {
  const [selectedRound, setSelectedRound] = useState<bigint | null>(null)
  const [amounts, setAmounts] = useState<Record<string, bigint>>({})
  const { claim, isPending, isConfirming, isSuccess, hash, error, reset } = useClaimDividends()

  useTxToasts(
    { hash, isPending, isConfirming, isSuccess, error: error as Error | null | undefined },
    { pendingTitle: 'Claiming dividends', successTitle: 'Dividends claimed!', successMessage: 'ETH credited to your wallet.' }
  )

  // Stable list of round ids to inspect — defines hook count for the children.
  const roundsToCheck: bigint[] = []
  for (let i = 1; i <= ROUNDS_TO_CHECK; i++) {
    const rid = currentRoundId - BigInt(i)
    if (rid > 0n) roundsToCheck.push(rid)
  }

  useEffect(() => {
    if (isSuccess) {
      setSelectedRound(null)
      reset()
    }
  }, [isSuccess, reset])

  const handleClaim = (rid: bigint) => {
    setSelectedRound(rid)
    claim(rid)
  }

  const handleAmount = (rid: bigint, amount: bigint) => {
    setAmounts((prev) => {
      const key = rid.toString()
      if (prev[key] === amount) return prev
      return { ...prev, [key]: amount }
    })
  }

  const totalClaimable = Object.values(amounts).reduce((acc, n) => acc + n, 0n)
  const hasAny = Object.values(amounts).some((n) => n > 0n)

  if (!address || roundsToCheck.length === 0) return null

  return (
    <div className={`dividends-claim ${hasAny ? '' : 'dividends-claim-hidden'}`}
         style={hasAny ? undefined : { display: 'none' }}>
      <h3>
        <CoinsIcon size={14} />
        <span>Claimable Dividends</span>
      </h3>
      <div className="dividends-total">
        {formatEther(totalClaimable)} ETH
      </div>
      <div className="dividends-list">
        {roundsToCheck.map((rid) => (
          <DividendRow
            key={rid.toString()}
            address={address}
            roundId={rid}
            isClaimingThisRound={selectedRound === rid && (isPending || isConfirming)}
            disabled={isPending || isConfirming}
            onClaim={handleClaim}
            onAmount={handleAmount}
          />
        ))}
      </div>
    </div>
  )
}
