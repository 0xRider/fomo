import { useState, useEffect, useMemo } from 'react'

interface TimerProps {
  endTime: bigint | undefined
  onExpired?: () => void
}

export function Timer({ endTime, onExpired }: TimerProps) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Math.floor(Date.now() / 1000))
    }, 100) // Update frequently for smooth countdown

    return () => clearInterval(interval)
  }, [])

  const { timeRemaining, isExpired, isWarning } = useMemo(() => {
    if (!endTime) {
      return { timeRemaining: 0, isExpired: false, isWarning: false }
    }

    const remaining = Number(endTime) - now
    return {
      timeRemaining: Math.max(0, remaining),
      isExpired: remaining <= 0,
      isWarning: remaining > 0 && remaining <= 10,
    }
  }, [endTime, now])

  useEffect(() => {
    if (isExpired && onExpired) {
      onExpired()
    }
  }, [isExpired, onExpired])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!endTime) {
    return <div className="timer">--:--</div>
  }

  return (
    <div className={`timer ${isExpired ? 'expired' : ''} ${isWarning ? 'warning' : ''}`}>
      <span className="timer-value">{formatTime(timeRemaining)}</span>
      {isWarning && <span className="timer-warning">HURRY!</span>}
      {isExpired && <span className="timer-expired">EXPIRED</span>}
    </div>
  )
}
