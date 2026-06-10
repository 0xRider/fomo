import { formatEther } from 'viem'
import { FlameIcon } from './Icons'

interface WaitingHeroProps {
  roundId: bigint | undefined
  pot: bigint | undefined
  currentKeyPrice: bigint | undefined
}

export function WaitingHero({ roundId, pot, currentKeyPrice }: WaitingHeroProps) {
  const seeded = (pot ?? 0n) > 0n
  return (
    <div className="waiting-hero">
      <div className="waiting-hero-tag">
        <FlameIcon size={14} />
        <span>NEW ROUND</span>
      </div>
      <h2 className="waiting-hero-title">
        Round #{roundId?.toString() ?? '?'} is open
      </h2>
      <p className="waiting-hero-sub">
        First buyer starts the 1-hour timer.{' '}
        {seeded ? (
          <>
            Pot is already seeded with <strong>{formatEther(pot!)} ETH</strong>.
          </>
        ) : (
          <>Pot starts empty — the chair is yours to claim.</>
        )}
      </p>
      {currentKeyPrice !== undefined && (
        <p className="waiting-hero-price">
          First key: <strong>{formatEther(currentKeyPrice)} ETH</strong>
        </p>
      )}
    </div>
  )
}
