import { useState, useMemo, useEffect, useRef } from 'react'
import { useAccount } from 'wagmi'
import { formatEther } from 'viem'
import { Timer } from './components/Timer'
import { GameStats } from './components/GameStats'
import { BuyButton } from './components/BuyButton'
import { FinalizeButton } from './components/FinalizeButton'
import { RecentBuys } from './components/RecentBuys'
import { WinnerModal } from './components/WinnerModal'
import { ConnectButton } from './components/ConnectButton'
import { Leaderboard } from './components/Leaderboard'
import { LogoWithText } from './components/Logo'
import { DividendsClaim } from './components/DividendsClaim'
import { useGameState } from './hooks/useGameState'
import { useRecentBuys, useRoundEndedEvents } from './hooks/useRecentBuys'
import { usePastWinners } from './hooks/usePastWinners'
import { CONTRACT_ADDRESS } from './contracts/LastBuyerGame'
import './App.css'

function App() {
  const { isConnected, address } = useAccount()
  const { roundId, endTime, pot, lastBuyer, roundActive, totalKeys, currentKeyPrice, isLoading, error } = useGameState()
  const { recentBuys } = useRecentBuys(10, roundId)
  const { lastRoundEnded, clearLastRound } = useRoundEndedEvents()
  const { addWinner } = usePastWinners()
  const processedRoundRef = useRef<bigint | null>(null)

  // Wire up addWinner when a round ends
  useEffect(() => {
    if (lastRoundEnded && lastRoundEnded.roundId !== processedRoundRef.current) {
      processedRoundRef.current = lastRoundEnded.roundId
      addWinner({
        roundId: lastRoundEnded.roundId,
        winner: lastRoundEnded.winner,
        payout: lastRoundEnded.payout,
        blockNumber: 0n, // Not available from event watcher
        transactionHash: '', // Not available from event watcher
      })
    }
  }, [lastRoundEnded, addWinner])

  const [isExpired, setIsExpired] = useState(false)

  const timeRemaining = useMemo(() => {
    if (!endTime) return 0
    const now = Math.floor(Date.now() / 1000)
    return Math.max(0, Number(endTime) - now)
  }, [endTime])

  if (!CONTRACT_ADDRESS) {
    return (
      <div className="app">
        <header>
          <h1>FOMO</h1>
        </header>
        <main className="not-configured">
          <p>Contract address not configured.</p>
          <p>Set VITE_CONTRACT_ADDRESS in your .env file.</p>
        </main>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app">
        <header>
          <h1>FOMO</h1>
          <ConnectButton />
        </header>
        <main className="error">
          <p>Error loading game state</p>
          <p className="error-message">{error.message}</p>
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      <header>
        <LogoWithText />
        <ConnectButton />
      </header>

      <main>
        {isLoading ? (
          <div className="loading">Loading game state...</div>
        ) : (
          <>
            <div className="game-container">
              <Timer endTime={endTime} roundActive={roundActive} onExpired={() => setIsExpired(true)} />

              <GameStats
                pot={pot}
                lastBuyer={lastBuyer}
                roundId={roundId}
                totalKeys={totalKeys}
              />

              <div className="actions">
                <BuyButton
                  isExpired={isExpired && roundActive === true}
                  timeRemaining={timeRemaining}
                  disabled={!isConnected}
                  currentKeyPrice={currentKeyPrice}
                  totalKeys={totalKeys}
                />
                <FinalizeButton
                  isExpired={isExpired || timeRemaining === 0}
                  disabled={!isConnected}
                />
              </div>

              {isConnected && roundId && roundId > BigInt(1) && (
                <DividendsClaim
                  address={address}
                  currentRoundId={roundId}
                />
              )}
            </div>

            <div className="activity-section">
              <RecentBuys buys={recentBuys} />
              <Leaderboard />
            </div>
          </>
        )}
      </main>

      <footer>
        <p>Localhost (Anvil)</p>
        <p className="key-price">
          Current Key Price: {currentKeyPrice ? formatEther(currentKeyPrice) : '0.0005'} ETH
        </p>
        <p className="payout-info">Winner: 50% | Dividends: 30% | Protocol: 10% | Seed: 10%</p>
      </footer>

      <WinnerModal roundEnded={lastRoundEnded} onClose={clearLastRound} />
    </div>
  )
}

export default App
