import { useState, useEffect, useMemo } from 'react'
import { useTimerSounds } from '../hooks/useSound'

interface TimerProps {
  endTime: bigint | undefined
  roundActive: boolean | undefined
  onExpired?: () => void
}

export function Timer({ endTime, roundActive, onExpired }: TimerProps) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Math.floor(Date.now() / 1000))
    }, 100) // Update frequently for smooth countdown

    return () => clearInterval(interval)
  }, [])

  const isWaiting = roundActive === false

  const { timeRemaining, isExpired, isWarning, isCritical } = useMemo(() => {
    if (!endTime || isWaiting) {
      return { timeRemaining: 0, isExpired: false, isWarning: false, isCritical: false }
    }

    const remaining = Number(endTime) - now
    return {
      timeRemaining: Math.max(0, remaining),
      isExpired: remaining <= 0,
      isWarning: remaining > 0 && remaining <= 600, // 10 minutes
      isCritical: remaining > 0 && remaining <= 60, // 1 minute
    }
  }, [endTime, now, isWaiting])

  // Play sounds based on timer state
  useTimerSounds(timeRemaining, isExpired)

  useEffect(() => {
    if (isExpired && onExpired) {
      onExpired()
    }
  }, [isExpired, onExpired])

  const formatTime = (seconds: number) => {
    if (seconds >= 3600) {
      const hrs = Math.floor(seconds / 3600)
      const mins = Math.floor((seconds % 3600) / 60)
      const secs = seconds % 60
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!endTime && !isWaiting) {
    return <div className="timer">--:--</div>
  }

  // Show waiting state when round is not active
  if (isWaiting) {
    return (
      <div className="timer waiting">
        <span className="timer-value">1:00:00</span>
        <span className="timer-waiting">Awaiting first buy · timer starts on click</span>
      </div>
    )
  }

  const getTimerClass = () => {
    if (isExpired) return 'timer expired'
    if (isCritical) return 'timer critical'
    if (isWarning) return 'timer warning'
    return 'timer'
  }

  return (
    <div className={getTimerClass()}>
      <span className="timer-value">{formatTime(timeRemaining)}</span>
      {isCritical && !isExpired && <span className="timer-warning">FINAL MINUTE!</span>}
      {isWarning && !isCritical && !isExpired && <span className="timer-warning">ENDING SOON</span>}
      {isExpired && <span className="timer-expired">EXPIRED</span>}
    </div>
  )
}
