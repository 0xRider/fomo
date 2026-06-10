import { useCallback, useRef, useEffect } from 'react'
import { isMutedNow } from './useSoundPref'

// Generate simple beep sounds using Web Audio API
function createBeepSound(frequency: number, duration: number, volume: number = 0.3): () => void {
  return () => {
    if (isMutedNow()) return
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)

      oscillator.frequency.value = frequency
      oscillator.type = 'sine'
      gainNode.gain.value = volume

      oscillator.start()
      oscillator.stop(audioContext.currentTime + duration)
    } catch (e) {
      // Audio not supported
    }
  }
}

export function useGameSounds() {
  const lastWarningTime = useRef<number>(0)
  const hasPlayedCritical = useRef<boolean>(false)

  // Reset critical sound flag when time goes back up
  const resetCriticalSound = useCallback(() => {
    hasPlayedCritical.current = false
  }, [])

  // Warning beep (10 min remaining)
  const playWarningBeep = useCallback(() => {
    const now = Date.now()
    // Don't spam - only play every 30 seconds
    if (now - lastWarningTime.current > 30000) {
      createBeepSound(800, 0.15, 0.2)()
      lastWarningTime.current = now
    }
  }, [])

  // Critical beep (1 min remaining) - more urgent
  const playCriticalBeep = useCallback(() => {
    if (!hasPlayedCritical.current) {
      // Play three quick beeps
      createBeepSound(1000, 0.1, 0.3)()
      setTimeout(() => createBeepSound(1000, 0.1, 0.3)(), 150)
      setTimeout(() => createBeepSound(1200, 0.15, 0.3)(), 300)
      hasPlayedCritical.current = true
    }
  }, [])

  // Win sound
  const playWinSound = useCallback(() => {
    // Ascending happy notes
    createBeepSound(523, 0.15, 0.3)() // C
    setTimeout(() => createBeepSound(659, 0.15, 0.3)(), 150) // E
    setTimeout(() => createBeepSound(784, 0.15, 0.3)(), 300) // G
    setTimeout(() => createBeepSound(1047, 0.25, 0.3)(), 450) // High C
  }, [])

  // Buy confirmation sound
  const playBuySound = useCallback(() => {
    createBeepSound(600, 0.08, 0.15)()
  }, [])

  return {
    playWarningBeep,
    playCriticalBeep,
    playWinSound,
    playBuySound,
    resetCriticalSound,
  }
}

export function useTimerSounds(timeRemaining: number, isExpired: boolean) {
  const { playWarningBeep, playCriticalBeep, resetCriticalSound } = useGameSounds()
  const prevTimeRef = useRef<number>(timeRemaining)

  useEffect(() => {
    // Reset if time went back up (new round)
    if (timeRemaining > prevTimeRef.current + 60) {
      resetCriticalSound()
    }
    prevTimeRef.current = timeRemaining

    if (isExpired) return

    // Critical: under 1 minute
    if (timeRemaining <= 60 && timeRemaining > 0) {
      playCriticalBeep()
    }
    // Warning: under 10 minutes
    else if (timeRemaining <= 600 && timeRemaining > 60) {
      playWarningBeep()
    }
  }, [timeRemaining, isExpired, playWarningBeep, playCriticalBeep, resetCriticalSound])
}
