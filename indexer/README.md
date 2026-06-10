# fomo-indexer

Cloudflare Worker that indexes `Buy` and `RoundEnded` events from the FomoGame contract into a D1 database, and exposes a read API for the frontend.

- **Indexer**: cron-triggered every minute. Chunked `eth_getLogs` against `RPC_URL`, idempotent insert into D1, cursor in `sync_state`.
- **API**: `GET /buys`, `/winners`, `/stats`, `/sync`, `/health`.

## One-time setup (Base Sepolia)

```bash
cd indexer
pnpm install

# Create the D1 database. Copy the `database_id` from the output into
# wrangler.toml under [[d1_databases]].
pnpm db:create

# Apply the schema, locally and remotely.
pnpm db:apply:local
pnpm db:apply:remote
```

After updating `wrangler.toml` with the real `database_id`, verify the binding works:

```bash
pnpm wrangler d1 execute fomo-indexer --remote --command 'SELECT name FROM sqlite_master WHERE type="table"'
```

## Configuration

Edit `wrangler.toml`:

- `CHAIN_ID` — `84532` for Base Sepolia, `8453` for Base mainnet.
- `RPC_URL` — defaults to public RPC. Swap in Alchemy/QuickNode via secret if you outgrow it:
  ```bash
  pnpm wrangler secret put RPC_URL
  ```
- `CONTRACT_ADDRESS` — the deployed FomoGame address.
- `START_BLOCK` — the block at which the contract was deployed (so we don't scan from genesis).
- `LOGS_CHUNK_SIZE` — blocks per `eth_getLogs` call. `9000` stays under most public-RPC caps.
- `ALLOWED_ORIGINS` — comma-separated CORS origins, or `*` to allow all.

## Deploy

```bash
# Base Sepolia (default env)
pnpm run deploy

# Base mainnet (override the production block in wrangler.toml first)
pnpm run deploy:production
```

After the first deploy:

1. Note the worker URL printed by wrangler (e.g. `https://fomo-indexer.<your-subdomain>.workers.dev`).
2. Set `VITE_API_URL=<worker-url>` in `frontend/.env` (and the Cloudflare Pages environment variables for staging/production).
3. Rebuild the frontend.

The first cron tick will start backfilling from `START_BLOCK`. Watch progress with:

```bash
curl https://fomo-indexer.<subdomain>.workers.dev/sync
curl https://fomo-indexer.<subdomain>.workers.dev/stats
```

## Local dev

```bash
# Run the worker locally — also serves the HTTP API at http://localhost:8787
pnpm dev

# Trigger the scheduled handler manually (the cron doesn't fire in dev)
curl 'http://localhost:8787/__scheduled?cron=*+*+*+*+*'
```

`wrangler dev` uses the local D1 instance by default (`wrangler d1 execute --local`).

## API

```
GET /buys?round=<id>&limit=<n>     # default limit=10, max=100; omit `round` for global feed
GET /winners?limit=<n>             # default 20
GET /stats                         # { rounds, uniqueWinners, totalPayoutWei }
GET /sync                          # { lastIndexedBlock }
GET /health                        # { ok, chainId, contract }
```

All responses are JSON. uint256 values are returned as decimal strings; parse with `BigInt(...)`.

## Notes

- `block_time` is currently stored as `0`. We can backfill from `eth_getBlockByNumber` later if the UI needs real timestamps.
- Re-indexing is safe: `INSERT OR IGNORE` keys on `(tx_hash, log_index)` for buys and `round_id` for rounds.
- To reset and reindex, clear `sync_state` and the data tables:
  ```bash
  pnpm wrangler d1 execute fomo-indexer --remote --command 'DELETE FROM buys; DELETE FROM rounds; DELETE FROM sync_state;'
  ```
