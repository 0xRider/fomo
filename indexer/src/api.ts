import type { ResolvedConfig } from './env'

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

function parseLimit(url: URL, fallback = DEFAULT_LIMIT): number {
  const raw = url.searchParams.get('limit')
  if (!raw) return fallback
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(Math.floor(n), MAX_LIMIT)
}

function jsonResponse(
  body: unknown,
  init: ResponseInit & { allowOrigin: string | null },
): Response {
  const headers = new Headers(init.headers)
  headers.set('content-type', 'application/json')
  headers.set('cache-control', 'no-store')
  if (init.allowOrigin) {
    headers.set('access-control-allow-origin', init.allowOrigin)
    headers.set('vary', 'origin')
  }
  return new Response(JSON.stringify(body), { ...init, headers })
}

function resolveAllowOrigin(request: Request, config: ResolvedConfig): string | null {
  const origin = request.headers.get('origin')
  if (config.allowedOrigins === '*') return '*'
  if (!origin) return null
  return config.allowedOrigins.includes(origin) ? origin : null
}

export async function handleHttp(
  request: Request,
  db: D1Database,
  config: ResolvedConfig,
): Promise<Response> {
  const allowOrigin = resolveAllowOrigin(request, config)

  if (request.method === 'OPTIONS') {
    const headers = new Headers()
    if (allowOrigin) {
      headers.set('access-control-allow-origin', allowOrigin)
      headers.set('access-control-allow-methods', 'GET, OPTIONS')
      headers.set('access-control-allow-headers', 'content-type')
      headers.set('access-control-max-age', '86400')
      headers.set('vary', 'origin')
    }
    return new Response(null, { status: 204, headers })
  }

  if (request.method !== 'GET') {
    return jsonResponse({ error: 'method not allowed' }, { status: 405, allowOrigin })
  }

  const url = new URL(request.url)
  try {
    switch (url.pathname) {
      case '/':
      case '/health':
        return jsonResponse(
          { ok: true, chainId: config.chainId, contract: config.contractAddress },
          { allowOrigin },
        )
      case '/buys':
        return jsonResponse(await getBuys(db, url), { allowOrigin })
      case '/winners':
        return jsonResponse(await getWinners(db, url), { allowOrigin })
      case '/stats':
        return jsonResponse(await getStats(db), { allowOrigin })
      case '/sync':
        return jsonResponse(await getSyncState(db), { allowOrigin })
      default:
        return jsonResponse({ error: 'not found' }, { status: 404, allowOrigin })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return jsonResponse({ error: message }, { status: 500, allowOrigin })
  }
}

async function getBuys(db: D1Database, url: URL) {
  const limit = parseLimit(url, 10)
  const roundParam = url.searchParams.get('round')

  const query = roundParam
    ? db
        .prepare(
          `SELECT round_id, buyer, num_keys, cost, new_end_time, block_number, tx_hash, log_index
           FROM buys WHERE round_id = ?
           ORDER BY block_number DESC, log_index DESC LIMIT ?`,
        )
        .bind(Number(roundParam), limit)
    : db
        .prepare(
          `SELECT round_id, buyer, num_keys, cost, new_end_time, block_number, tx_hash, log_index
           FROM buys ORDER BY block_number DESC, log_index DESC LIMIT ?`,
        )
        .bind(limit)

  const { results } = await query.all<{
    round_id: number
    buyer: string
    num_keys: string
    cost: string
    new_end_time: number
    block_number: number
    tx_hash: string
    log_index: number
  }>()

  return {
    buys: results.map((r) => ({
      roundId: r.round_id,
      buyer: r.buyer,
      numKeys: r.num_keys,
      cost: r.cost,
      newEndTime: r.new_end_time,
      blockNumber: r.block_number,
      txHash: r.tx_hash,
      logIndex: r.log_index,
    })),
  }
}

async function getWinners(db: D1Database, url: URL) {
  const limit = parseLimit(url)
  const { results } = await db
    .prepare(
      `SELECT round_id, winner, payout, dividend_pool, block_number, tx_hash
       FROM rounds ORDER BY round_id DESC LIMIT ?`,
    )
    .bind(limit)
    .all<{
      round_id: number
      winner: string
      payout: string
      dividend_pool: string
      block_number: number
      tx_hash: string
    }>()

  return {
    winners: results.map((r) => ({
      roundId: r.round_id,
      winner: r.winner,
      payout: r.payout,
      dividendPool: r.dividend_pool,
      blockNumber: r.block_number,
      txHash: r.tx_hash,
    })),
  }
}

async function getStats(db: D1Database) {
  // Counts are safe in SQL, but payouts are uint256 (often > 2^53) so we sum
  // them in JS as BigInt to avoid precision loss from SUM(CAST(... AS REAL)).
  const [counts, payouts] = await Promise.all([
    db
      .prepare(
        `SELECT COUNT(*) AS rounds, COUNT(DISTINCT winner) AS unique_winners FROM rounds`,
      )
      .first<{ rounds: number; unique_winners: number }>(),
    db.prepare('SELECT payout FROM rounds').all<{ payout: string }>(),
  ])

  let total = 0n
  for (const row of payouts.results) total += BigInt(row.payout)

  return {
    rounds: counts?.rounds ?? 0,
    uniqueWinners: counts?.unique_winners ?? 0,
    totalPayoutWei: total.toString(),
  }
}

async function getSyncState(db: D1Database) {
  const row = await db
    .prepare('SELECT value FROM sync_state WHERE key = ?')
    .bind('last_indexed_block')
    .first<{ value: string }>()
  return { lastIndexedBlock: row?.value ?? null }
}
