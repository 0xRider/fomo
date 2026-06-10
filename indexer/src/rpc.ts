import { createPublicClient, http, type PublicClient } from 'viem'
import type { ResolvedConfig } from './env'

export function createRpcClient(config: ResolvedConfig): PublicClient {
  return createPublicClient({
    transport: http(config.rpcUrl, {
      // Public RPCs are sometimes flaky — let viem retry briefly before we bail
      // and let the next cron tick pick up where we left off.
      retryCount: 2,
      retryDelay: 250,
      timeout: 15_000,
    }),
  })
}
