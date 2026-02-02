import { sdk } from '@farcaster/miniapp-sdk'
import { useState, useEffect, useCallback } from 'react'

export interface MiniAppUser {
  fid: number
  username?: string
  displayName?: string
  pfpUrl?: string
}

export interface MiniAppContext {
  user?: MiniAppUser
  location?: {
    type: string
    cast?: {
      fid: number
      hash: string
    }
  }
  client?: {
    clientFid: number
    added: boolean
  }
}

export function useMiniApp() {
  const [isInMiniApp, setIsInMiniApp] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [context, setContext] = useState<MiniAppContext | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    const initMiniApp = async () => {
      try {
        const inMiniApp = await sdk.isInMiniApp()
        setIsInMiniApp(inMiniApp)

        if (inMiniApp) {
          const ctx = await sdk.context
          setContext(ctx as MiniAppContext)
        }
      } catch (error) {
        console.error('Error initializing mini app:', error)
        setIsInMiniApp(false)
      } finally {
        setIsLoading(false)
      }
    }

    initMiniApp()
  }, [])

  const setFrameReady = useCallback(async () => {
    if (isInMiniApp && !isReady) {
      try {
        await sdk.actions.ready()
        setIsReady(true)
      } catch (error) {
        console.error('Error signaling ready:', error)
      }
    }
  }, [isInMiniApp, isReady])

  const openUrl = useCallback(async (url: string) => {
    if (isInMiniApp) {
      try {
        await sdk.actions.openUrl(url)
      } catch (error) {
        // Fallback to regular window open
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }, [isInMiniApp])

  const close = useCallback(async () => {
    if (isInMiniApp) {
      try {
        await sdk.actions.close()
      } catch (error) {
        console.error('Error closing mini app:', error)
      }
    }
  }, [isInMiniApp])

  const composeCast = useCallback(async (text: string, embeds?: string[]) => {
    if (isInMiniApp) {
      try {
        // SDK expects embeds as tuple of up to 2 strings
        const embedUrls = embeds?.slice(0, 2) as [] | [string] | [string, string] | undefined
        await sdk.actions.composeCast({
          text,
          embeds: embedUrls
        })
      } catch (error) {
        console.error('Error composing cast:', error)
      }
    }
  }, [isInMiniApp])

  const viewProfile = useCallback(async (fid: number) => {
    if (isInMiniApp) {
      try {
        await sdk.actions.viewProfile({ fid })
      } catch (error) {
        console.error('Error viewing profile:', error)
      }
    }
  }, [isInMiniApp])

  return {
    isInMiniApp,
    isLoading,
    context,
    user: context?.user ?? null,
    isReady,
    setFrameReady,
    openUrl,
    close,
    composeCast,
    viewProfile,
  }
}
