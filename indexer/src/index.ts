import { handleHttp } from './api'
import { resolveConfig, type Env } from './env'
import { runIndexer } from './indexer'
import { createRpcClient } from './rpc'

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const config = resolveConfig(env)
    const client = createRpcClient(config)
    ctx.waitUntil(
      runIndexer(client, env.DB, config)
        .then((result) => {
          console.log(
            `indexer: from=${result.fromBlock} to=${result.toBlock} buys=${result.buys} rounds=${result.rounds}`,
          )
        })
        .catch((err) => {
          console.error('indexer run failed:', err)
        }),
    )
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const config = resolveConfig(env)
    return handleHttp(request, env.DB, config)
  },
} satisfies ExportedHandler<Env>
