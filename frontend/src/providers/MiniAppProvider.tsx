import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { useMiniApp, type MiniAppContext, type MiniAppUser } from '../hooks/useMiniApp'

interface MiniAppContextValue {
  isInMiniApp: boolean
  isLoading: boolean
  context: MiniAppContext | null
  user: MiniAppUser | null
  isReady: boolean
  setFrameReady: () => Promise<void>
  openUrl: (url: string) => Promise<void>
  close: () => Promise<void>
  composeCast: (text: string, embeds?: string[]) => Promise<void>
  viewProfile: (fid: number) => Promise<void>
}

const MiniAppCtx = createContext<MiniAppContextValue | null>(null)

interface MiniAppProviderProps {
  children: ReactNode
}

export function MiniAppProvider({ children }: MiniAppProviderProps) {
  const miniApp = useMiniApp()

  // Auto-signal ready when context is loaded
  useEffect(() => {
    if (!miniApp.isLoading && miniApp.isInMiniApp && !miniApp.isReady) {
      miniApp.setFrameReady()
    }
  }, [miniApp.isLoading, miniApp.isInMiniApp, miniApp.isReady, miniApp.setFrameReady])

  return (
    <MiniAppCtx.Provider value={miniApp}>
      {children}
    </MiniAppCtx.Provider>
  )
}

export function useMiniAppContext() {
  const context = useContext(MiniAppCtx)
  if (!context) {
    throw new Error('useMiniAppContext must be used within MiniAppProvider')
  }
  return context
}
