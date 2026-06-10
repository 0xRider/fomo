import { useEffect, useRef } from 'react'
import { useToasts } from './useToasts'
import { getChainMeta } from '../wagmi'
import { EXPECTED_CHAIN_ID } from '../contracts/LastBuyerGame'

type ToastId = number | null

interface TxState {
  hash?: `0x${string}`
  isPending?: boolean
  isConfirming?: boolean
  isSuccess?: boolean
  error?: Error | null
}

interface UseTxToastsOptions {
  pendingTitle: string
  successTitle: string
  errorTitle?: string
  successMessage?: string
}

// Drive a toast lifecycle from a wagmi write hook's state.
export function useTxToasts(state: TxState, opts: UseTxToastsOptions) {
  const { push, update } = useToasts()
  const idRef = useRef<ToastId>(null)
  const phaseRef = useRef<'idle' | 'pending' | 'confirming' | 'success' | 'error'>('idle')

  const meta = getChainMeta(EXPECTED_CHAIN_ID)
  const explorerLink = (hash: string) =>
    meta.explorer ? { href: `${meta.explorer}/tx/${hash}`, label: 'View on explorer' } : undefined

  useEffect(() => {
    // Sign-in-wallet phase
    if (state.isPending && phaseRef.current === 'idle') {
      const id = push({
        kind: 'pending',
        title: opts.pendingTitle,
        message: 'Confirm the transaction in your wallet…',
      })
      idRef.current = id
      phaseRef.current = 'pending'
      return
    }

    // Submitted → confirming on chain
    if (state.isConfirming && phaseRef.current !== 'confirming' && idRef.current !== null) {
      update(idRef.current, {
        kind: 'pending',
        title: opts.pendingTitle,
        message: 'Waiting for confirmation…',
        link: state.hash ? explorerLink(state.hash) : undefined,
      })
      phaseRef.current = 'confirming'
    }

    // Success
    if (state.isSuccess && phaseRef.current !== 'success') {
      if (idRef.current !== null) {
        update(idRef.current, {
          kind: 'success',
          title: opts.successTitle,
          message: opts.successMessage,
          link: state.hash ? explorerLink(state.hash) : undefined,
        })
      } else {
        push({
          kind: 'success',
          title: opts.successTitle,
          message: opts.successMessage,
          link: state.hash ? explorerLink(state.hash) : undefined,
        })
      }
      phaseRef.current = 'success'
      idRef.current = null
    }

    // Error
    if (state.error && phaseRef.current !== 'error') {
      const errMsg = humanizeError(state.error)
      if (idRef.current !== null) {
        update(idRef.current, {
          kind: 'error',
          title: opts.errorTitle ?? 'Transaction failed',
          message: errMsg,
        })
      } else {
        push({
          kind: 'error',
          title: opts.errorTitle ?? 'Transaction failed',
          message: errMsg,
        })
      }
      phaseRef.current = 'error'
      idRef.current = null
    }

    // Reset back to idle once the state has cleared (allows re-issue)
    if (!state.isPending && !state.isConfirming && !state.isSuccess && !state.error) {
      phaseRef.current = 'idle'
      idRef.current = null
    }
  }, [state.isPending, state.isConfirming, state.isSuccess, state.error, state.hash, push, update, opts.pendingTitle, opts.successTitle, opts.successMessage, opts.errorTitle])
}

function humanizeError(err: Error): string {
  const msg = err.message || 'Unknown error'
  // Common wagmi/viem prefixes are noisy. Surface the most informative part.
  const lower = msg.toLowerCase()
  if (lower.includes('user rejected') || lower.includes('user denied')) return 'You rejected the transaction.'
  if (lower.includes('insufficient funds')) return 'Insufficient ETH for this transaction.'
  if (lower.includes('roundexpired')) return 'Round expired before this buy landed.'
  if (lower.includes('roundnotexpired')) return 'Round has not expired yet.'
  if (lower.includes('roundnotactive')) return 'Round is not active.'
  if (lower.includes('incorrectpayment')) return 'Price changed before tx landed. Try again.'
  if (lower.includes('nodividends')) return 'Nothing to claim for this round.'

  // Trim long viem error messages
  const firstLine = msg.split('\n')[0]
  return firstLine.length > 140 ? firstLine.slice(0, 137) + '…' : firstLine
}
