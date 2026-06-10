// Thin client for the Cloudflare indexer worker. Returns null when
// VITE_API_URL is not configured so callers can fall back to chain reads
// (handy for local Anvil dev where no indexer is running).

export const INDEXER_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || null

export interface IndexerBuy {
  roundId: number
  buyer: `0x${string}`
  numKeys: string
  cost: string
  newEndTime: number
  blockNumber: number
  txHash: `0x${string}`
  logIndex: number
}

export interface IndexerWinner {
  roundId: number
  winner: `0x${string}`
  payout: string
  dividendPool: string
  blockNumber: number
  txHash: `0x${string}`
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!INDEXER_BASE_URL) throw new Error('VITE_API_URL not set')
  const res = await fetch(`${INDEXER_BASE_URL}${path}`, { signal })
  if (!res.ok) throw new Error(`indexer ${path} → ${res.status}`)
  return (await res.json()) as T
}

export async function fetchBuys(
  params: { roundId?: bigint; limit?: number } = {},
  signal?: AbortSignal,
): Promise<IndexerBuy[]> {
  const search = new URLSearchParams()
  if (params.roundId !== undefined) search.set('round', params.roundId.toString())
  if (params.limit !== undefined) search.set('limit', String(params.limit))
  const query = search.toString()
  const { buys } = await fetchJson<{ buys: IndexerBuy[] }>(
    `/buys${query ? `?${query}` : ''}`,
    signal,
  )
  return buys
}

export async function fetchWinners(limit = 20, signal?: AbortSignal): Promise<IndexerWinner[]> {
  const { winners } = await fetchJson<{ winners: IndexerWinner[] }>(
    `/winners?limit=${limit}`,
    signal,
  )
  return winners
}
