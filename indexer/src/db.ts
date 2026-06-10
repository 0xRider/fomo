const SYNC_KEY = 'last_indexed_block'

export async function getCursor(db: D1Database, startBlock: bigint): Promise<bigint> {
  const row = await db
    .prepare('SELECT value FROM sync_state WHERE key = ?')
    .bind(SYNC_KEY)
    .first<{ value: string }>()
  if (!row) return startBlock - 1n
  return BigInt(row.value)
}

export async function setCursor(db: D1Database, block: bigint): Promise<void> {
  await db
    .prepare(
      `INSERT INTO sync_state (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .bind(SYNC_KEY, block.toString())
    .run()
}

export interface BuyRow {
  txHash: string
  logIndex: number
  blockNumber: bigint
  blockTime: number
  roundId: bigint
  buyer: string
  numKeys: bigint
  cost: bigint
  newEndTime: bigint
}

export interface RoundRow {
  roundId: bigint
  winner: string
  payout: bigint
  dividendPool: bigint
  blockNumber: bigint
  blockTime: number
  txHash: string
}

export async function insertBuys(db: D1Database, rows: BuyRow[]): Promise<void> {
  if (rows.length === 0) return
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO buys
      (tx_hash, log_index, block_number, block_time, round_id, buyer, num_keys, cost, new_end_time)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  await db.batch(
    rows.map((r) =>
      stmt.bind(
        r.txHash,
        r.logIndex,
        Number(r.blockNumber),
        r.blockTime,
        Number(r.roundId),
        r.buyer.toLowerCase(),
        r.numKeys.toString(),
        r.cost.toString(),
        Number(r.newEndTime),
      ),
    ),
  )
}

export async function insertRounds(db: D1Database, rows: RoundRow[]): Promise<void> {
  if (rows.length === 0) return
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO rounds
      (round_id, winner, payout, dividend_pool, block_number, block_time, tx_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  await db.batch(
    rows.map((r) =>
      stmt.bind(
        Number(r.roundId),
        r.winner.toLowerCase(),
        r.payout.toString(),
        r.dividendPool.toString(),
        Number(r.blockNumber),
        r.blockTime,
        r.txHash,
      ),
    ),
  )
}
