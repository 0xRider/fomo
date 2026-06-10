import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'fomo_sound_muted'

function readInitial(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(STORAGE_KEY) === '1'
}

const listeners = new Set<(muted: boolean) => void>()

export function isMutedNow(): boolean {
  return readInitial()
}

export function setMutedNow(muted: boolean) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0')
  listeners.forEach((fn) => fn(muted))
}

export function useSoundPref() {
  const [muted, setMutedState] = useState<boolean>(() => readInitial())

  useEffect(() => {
    const fn = (next: boolean) => setMutedState(next)
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }, [])

  const toggle = useCallback(() => {
    setMutedNow(!muted)
  }, [muted])

  return { muted, toggle, setMuted: setMutedNow }
}
