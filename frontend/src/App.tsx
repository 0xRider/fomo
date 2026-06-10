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
import { LiveTicker } from './components/LiveTicker'
import { NetworkBadge } from './components/NetworkBadge'
import { SoundToggle } from './components/SoundToggle'
import { YourPosition } from './components/YourPosition'
import { AmbientBackground } from './components/AmbientBackground'
import { WaitingHero } from './components/WaitingHero'
import { PotSparkline } from './components/PotSparkline'
import { ToastViewport } from './components/ToastViewport'
import { ToastProvider } from './hooks/useToasts'
import { useGameState } from './hooks/useGameState'
import { useRecentBuys, useRoundEndedEvents } from './hooks/useRecentBuys'
import { usePastWinners } from './hooks/usePastWinners'
import { CONTRACT_ADDRESS } from './contracts/LastBuyerGame'
import './App.css'

function AppInner() {
  const { isConnected, address } = useAccount()
  const { roundId, endTime, pot, lastBuyer, roundActive, totalKeys, currentKeyPrice, isLoading, error } = useGameState()
  const { recentBuys } = useRecentBuys(10, roundId)
  const { lastRoundEnded, clearLastRound } = useRoundEndedEvents()
  const { addWinner } = usePastWinners()
  const processedRoundRef = useRef<bigint | null>(null)

  // Persist past-winner additions on round end
  useEffect(() => {
    if (lastRoundEnded && lastRoundEnded.roundId !== processedRoundRef.current) {
      processedRoundRef.current = lastRoundEnded.roundId
      addWinner({
        roundId: lastRoundEnded.roundId,
        winner: lastRoundEnded.winner,
        payout: lastRoundEnded.payout,
        blockNumber: 0n,
        transactionHash: '',
      })
    }
  }, [lastRoundEnded, addWinner])

  const [isExpired, setIsExpired] = useState(false)

  const timeRemaining = useMemo(() => {
    if (!endTime) return 0
    const now = Math.floor(Date.now() / 1000)
    return Math.max(0, Number(endTime) - now)
  }, [endTime])

  // Trigger a brief "buy pulse" on the game container whenever the buys array grows.
  const [pulseKey, setPulseKey] = useState(0)
  const lastBuyTsRef = useRef<number>(0)
  useEffect(() => {
    if (recentBuys.length === 0) return
    const newest = recentBuys[0].timestamp
    if (newest > lastBuyTsRef.current) {
      lastBuyTsRef.current = newest
      setPulseKey((k) => k + 1)
    }
  }, [recentBuys])

  if (!CONTRACT_ADDRESS) {
    return (
      <div className="app">
        <AmbientBackground />
        <header>
          <LogoWithText />
        </header>
        <main className="not-configured">
          <h2>Contract not configured</h2>
          <p>Set <code>VITE_CONTRACT_ADDRESS</code> in <code>frontend/.env</code> to point at your deployed FomoGame instance.</p>
          <p>For Base Sepolia, also set <code>VITE_CHAIN_ID=84532</code>.</p>
        </main>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app">
        <AmbientBackground />
        <header>
          <LogoWithText />
          <ConnectButton />
        </header>
        <main className="error">
          <h2>Couldn’t load game state</h2>
          <p className="error-message">{error.message}</p>
        </main>
      </div>
    )
  }

  const isWaiting = roundActive === false

  return (
    <div className="app">
      <AmbientBackground />
      <header>
        <LogoWithText />
        <div className="header-right">
          <SoundToggle />
          <ConnectButton />
        </div>
      </header>

      <main>
        {isLoading ? (
          <div className="loading">Loading game state…</div>
        ) : (
          <>
            <LiveTicker buys={recentBuys} />

            <div className={`game-container ${isExpired ? 'is-expired' : ''}`}>
              <div key={pulseKey} className="game-pulse" aria-hidden="true" />

              {isWaiting ? (
                <WaitingHero roundId={roundId} pot={pot} currentKeyPrice={currentKeyPrice} />
              ) : (
                <Timer endTime={endTime} roundActive={roundActive} onExpired={() => setIsExpired(true)} />
              )}

              <GameStats
                pot={pot}
                lastBuyer={lastBuyer}
                roundId={roundId}
                totalKeys={totalKeys}
                yourAddress={address}
              />

              <PotSparkline buys={recentBuys} currentPot={pot ?? 0n} />

              <YourPosition
                address={address}
                totalKeys={totalKeys}
                pot={pot}
                lastBuyer={lastBuyer}
                roundActive={roundActive}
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

              {isConnected && roundId && roundId > 1n && (
                <DividendsClaim address={address} currentRoundId={roundId} />
              )}
            </div>

            <div className="activity-section">
              <RecentBuys buys={recentBuys} yourAddress={address} />
              <Leaderboard />
            </div>
          </>
        )}
      </main>

      <footer>
        <NetworkBadge />
        <p className="payout-info">
          Winner 50% · Dividends 30% · Protocol 10% · Seed 10%
        </p>
        {currentKeyPrice !== undefined && (
          <p className="key-price">
            Next key: {formatEther(currentKeyPrice)} ETH
          </p>
        )}
      </footer>

      <WinnerModal roundEnded={lastRoundEnded} onClose={clearLastRound} />
      <ToastViewport />
    </div>
  )
}

function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  )
}

export default App
