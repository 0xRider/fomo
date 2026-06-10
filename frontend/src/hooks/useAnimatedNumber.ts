import { useEffect, useRef, useState } from 'react'

// Smoothly tween a numeric value to its target with rAF. Used for the pot counter.
export function useAnimatedNumber(target: number, durationMs = 600): number {
  const [value, setValue] = useState(target)
  const fromRef = useRef(target)
  const startRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const targetRef = useRef(target)

  useEffect(() => {
    if (target === targetRef.current) return
    fromRef.current = value
    targetRef.current = target
    startRef.current = null

    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

    const tick = (ts: number) => {
      if (startRef.current === null) startRef.current = ts
      const elapsed = ts - startRef.current
      const t = Math.min(1, elapsed / durationMs)
      const next = fromRef.current + (targetRef.current - fromRef.current) * easeOut(t)
      setValue(next)
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      }
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
    // value intentionally omitted — we only want to retarget when `target` changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, durationMs])

  return value
}
