import { useState, useMemo } from 'react'
import { useAccount } from 'wagmi'
import { Timer } from './components/Timer'
import { GameStats } from './components/GameStats'
import { BuyButton } from './components/BuyButton'
import { FinalizeButton } from './components/FinalizeButton'
import { RecentBuys } from './components/RecentBuys'
import { WinnerModal } from './components/WinnerModal'
import { ConnectButton } from './components/ConnectButton'
import { useGameState } from './hooks/useGameState'
import { useRecentBuys, useRoundEndedEvents } from './hooks/useRecentBuys'
import { CONTRACT_ADDRESS } from './contracts/LastBuyerGame'
import './App.css'

function App() {
  const { isConnected } = useAccount()
  const { roundId, endTime, pot, lastBuyer, roundActive, isLoading, error } = useGameState()
  const { recentBuys } = useRecentBuys()
  const { lastRoundEnded, clearLastRound } = useRoundEndedEvents()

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
          <h1>Last Buyer Wins</h1>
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
          <h1>Last Buyer Wins</h1>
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
        <h1>Last Buyer Wins</h1>
        <ConnectButton />
      </header>

      <main>
        {isLoading ? (
          <div className="loading">Loading game state...</div>
        ) : (
          <>
            <div className="game-container">
              <Timer endTime={endTime} onExpired={() => setIsExpired(true)} />

              <GameStats pot={pot} lastBuyer={lastBuyer} roundId={roundId} />

              <div className="actions">
                <BuyButton
                  isExpired={isExpired || !roundActive}
                  timeRemaining={timeRemaining}
                  disabled={!isConnected}
                />
                <FinalizeButton
                  isExpired={isExpired || timeRemaining === 0}
                  disabled={!isConnected}
                />
              </div>
            </div>

            <RecentBuys buys={recentBuys} />
          </>
        )}
      </main>

      <footer>
        <p>Localhost (Anvil)</p>
        <p className="key-price">Key Price: 0.001 ETH</p>
      </footer>

      <WinnerModal roundEnded={lastRoundEnded} onClose={clearLastRound} />
    </div>
  )
}

export default App
