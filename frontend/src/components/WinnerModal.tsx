import { useAccount } from 'wagmi'
import type { RoundEndedEvent } from '../hooks/useRecentBuys'
import { formatPayoutDisplay } from '../hooks/useRecentBuys'
import { useGameSounds } from '../hooks/useSound'
import { useMiniAppContext } from '../providers/MiniAppProvider'
import { useToasts } from '../hooks/useToasts'
import { useEffect } from 'react'
import { TrophyIcon, XIcon, FarcasterIcon, CopyIcon, SparklesIcon } from './Icons'
import { Confetti } from './Confetti'

interface WinnerModalProps {
  roundEnded: RoundEndedEvent | null
  onClose: () => void
}

export function WinnerModal({ roundEnded, onClose }: WinnerModalProps) {
  const { address } = useAccount()
  const { playWinSound } = useGameSounds()
  const { isInMiniApp, composeCast, openUrl } = useMiniAppContext()
  const { push: pushToast } = useToasts()

  const isCurrentUserWinner = address && roundEnded?.winner.toLowerCase() === address.toLowerCase()

  // Play win sound if current user won
  useEffect(() => {
    if (isCurrentUserWinner) {
      playWinSound()
    }
  }, [isCurrentUserWinner, playWinSound])

  if (!roundEnded) return null

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  const shareOnTwitter = async () => {
    const payout = formatPayoutDisplay(roundEnded.payout)
    const text = isCurrentUserWinner
      ? `I just won ${payout} playing FOMO! Round #${roundEnded.roundId} was intense. Think you can beat me?`
      : `Round #${roundEnded.roundId} of FOMO just ended! Winner took home ${payout}. Will you be next?`

    const url = window.location.href
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
    await openUrl(twitterUrl)
  }

  const shareOnFarcaster = async () => {
    const payout = formatPayoutDisplay(roundEnded.payout)
    const text = isCurrentUserWinner
      ? `I just won ${payout} playing FOMO! Round #${roundEnded.roundId}`
      : `Round #${roundEnded.roundId} ended! Winner: ${payout}`

    if (isInMiniApp) {
      // Use native composeCast when in mini app
      await composeCast(text, [window.location.href])
    } else {
      // Fallback to Warpcast URL
      const url = window.location.href
      const warpcastUrl = `https://warpcast.com/~/compose?text=${encodeURIComponent(text)}&embeds[]=${encodeURIComponent(url)}`
      window.open(warpcastUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      pushToast({ kind: 'success', title: 'Link copied', durationMs: 2500 })
    } catch (e) {
      pushToast({ kind: 'error', title: 'Copy failed', message: 'Your browser blocked clipboard access.' })
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      {isCurrentUserWinner && <Confetti active={true} particleCount={180} durationMs={3200} />}
      <div className={`modal ${isCurrentUserWinner ? 'winner-you' : ''}`} onClick={(e) => e.stopPropagation()}>
        {isCurrentUserWinner && (
          <>
            <div className="sparkle sparkle-1"><SparklesIcon size={24} /></div>
            <div className="sparkle sparkle-2"><SparklesIcon size={20} /></div>
            <div className="sparkle sparkle-3"><SparklesIcon size={28} /></div>
            <div className="sparkle sparkle-4"><SparklesIcon size={18} /></div>
          </>
        )}

        <div className="modal-trophy">
          <TrophyIcon size={48} className={isCurrentUserWinner ? 'trophy-winner' : 'trophy-default'} />
        </div>

        {isCurrentUserWinner ? (
          <h2 className="you-won">You Won!</h2>
        ) : (
          <h2>Round #{roundEnded.roundId.toString()} Ended!</h2>
        )}

        <div className="winner-info">
          <p className="winner-label">Winner</p>
          <p className="winner-address">
            {isCurrentUserWinner ? 'You!' : formatAddress(roundEnded.winner)}
          </p>
          <p className="payout-label">Payout</p>
          <p className="payout-amount">{formatPayoutDisplay(roundEnded.payout)}</p>
        </div>

        <div className="share-buttons">
          <button className="share-btn twitter" onClick={shareOnTwitter}>
            <XIcon size={16} />
            <span>Share</span>
          </button>
          <button className="share-btn farcaster" onClick={shareOnFarcaster}>
            <FarcasterIcon size={16} />
            <span>Cast</span>
          </button>
          <button className="share-btn copy" onClick={copyLink}>
            <CopyIcon size={16} />
            <span>Copy</span>
          </button>
        </div>

        <button className="modal-close" onClick={onClose}>
          {isCurrentUserWinner ? 'Claim Your Glory' : 'Continue Playing'}
        </button>
      </div>
    </div>
  )
}
