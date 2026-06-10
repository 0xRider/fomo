import type { PublicClient } from 'viem'
import { FOMO_EVENTS_ABI } from './abi'
import type { ResolvedConfig } from './env'
import {
  getCursor,
  insertBuys,
  insertRounds,
  setCursor,
  type BuyRow,
  type RoundRow,
} from './db'

// Cap chunks per tick to stay well under the Worker CPU budget. With chunk
// size = 9000 blocks and Base producing a block every ~2s, four chunks is
// ~20 hours of chain time per minute — enough to catch up from a cold start
// in a handful of ticks without ever running long.
const MAX_CHUNKS_PER_TICK = 4

export interface IndexResult {
  fromBlock: bigint
  toBlock: bigint
  buys: number
  rounds: number
}

export async function runIndexer(
  client: PublicClient,
  db: D1Database,
  config: ResolvedConfig,
): Promise<IndexResult> {
  const startCursor = await getCursor(db, config.startBlock)
  const latest = await client.getBlockNumber()

  let fromBlock = startCursor + 1n
  let cursor = startCursor
  let totalBuys = 0
  let totalRounds = 0

  if (fromBlock > latest) {
    return { fromBlock, toBlock: cursor, buys: 0, rounds: 0 }
  }

  for (let i = 0; i < MAX_CHUNKS_PER_TICK; i++) {
    if (cursor >= latest) break
    const chunkFrom = cursor + 1n
    const chunkTo =
      chunkFrom + config.logsChunkSize - 1n > latest
        ? latest
        : chunkFrom + config.logsChunkSize - 1n

    const [buyLogs, roundLogs] = await Promise.all([
      client.getLogs({
        address: config.contractAddress,
        event: FOMO_EVENTS_ABI[0],
        fromBlock: chunkFrom,
        toBlock: chunkTo,
      }),
      client.getLogs({
        address: config.contractAddress,
        event: FOMO_EVENTS_ABI[1],
        fromBlock: chunkFrom,
        toBlock: chunkTo,
      }),
    ])

    const buyRows: BuyRow[] = buyLogs.map((log) => ({
      txHash: log.transactionHash,
      logIndex: log.logIndex,
      blockNumber: log.blockNumber,
      blockTime: 0,
      roundId: log.args.roundId!,
      buyer: log.args.buyer!,
      numKeys: log.args.numKeys!,
      cost: log.args.cost!,
      newEndTime: log.args.newEndTime!,
    }))

    const roundRows: RoundRow[] = roundLogs.map((log) => ({
      roundId: log.args.roundId!,
      winner: log.args.winner!,
      payout: log.args.payout!,
      dividendPool: log.args.dividendPool!,
      blockNumber: log.blockNumber,
      blockTime: 0,
      txHash: log.transactionHash,
    }))

    await insertBuys(db, buyRows)
    await insertRounds(db, roundRows)
    await setCursor(db, chunkTo)

    totalBuys += buyRows.length
    totalRounds += roundRows.length
    cursor = chunkTo
  }

  return { fromBlock, toBlock: cursor, buys: totalBuys, rounds: totalRounds }
}
