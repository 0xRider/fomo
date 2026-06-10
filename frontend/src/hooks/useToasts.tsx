import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export type ToastKind = 'info' | 'success' | 'error' | 'pending'

export interface Toast {
  id: number
  kind: ToastKind
  title: string
  message?: string
  link?: { href: string; label: string }
  durationMs?: number
}

interface ToastContextValue {
  toasts: Toast[]
  push: (toast: Omit<Toast, 'id'>) => number
  update: (id: number, patch: Partial<Omit<Toast, 'id'>>) => void
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const scheduleDismiss = useCallback((id: number, ms: number) => {
    const existing = timersRef.current.get(id)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => dismiss(id), ms)
    timersRef.current.set(id, timer)
  }, [dismiss])

  const push = useCallback((toast: Omit<Toast, 'id'>): number => {
    const id = nextId++
    const full: Toast = { id, ...toast }
    setToasts((prev) => [...prev, full])
    const ms = toast.durationMs ?? (toast.kind === 'error' ? 7000 : toast.kind === 'pending' ? 0 : 4500)
    if (ms > 0) scheduleDismiss(id, ms)
    return id
  }, [scheduleDismiss])

  const update = useCallback((id: number, patch: Partial<Omit<Toast, 'id'>>) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    if (patch.durationMs !== undefined) {
      if (patch.durationMs > 0) scheduleDismiss(id, patch.durationMs)
    } else if (patch.kind && patch.kind !== 'pending') {
      // Auto-dismiss when transitioning out of pending state.
      scheduleDismiss(id, patch.kind === 'error' ? 7000 : 4500)
    }
  }, [scheduleDismiss])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((t) => clearTimeout(t))
      timers.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, push, update, dismiss }}>
      {children}
    </ToastContext.Provider>
  )
}

export function useToasts() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToasts must be used within ToastProvider')
  return ctx
}
