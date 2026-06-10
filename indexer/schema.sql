-- Cursor + arbitrary key/value indexer state.
CREATE TABLE IF NOT EXISTS sync_state (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Buy events. Idempotent on (tx_hash, log_index) so cron re-runs that
-- re-cover the same block range can't insert duplicates.
CREATE TABLE IF NOT EXISTS buys (
  tx_hash       TEXT NOT NULL,
  log_index     INTEGER NOT NULL,
  block_number  INTEGER NOT NULL,
  block_time    INTEGER NOT NULL,
  round_id      INTEGER NOT NULL,
  buyer         TEXT NOT NULL,
  num_keys      TEXT NOT NULL,    -- uint256 as decimal string
  cost          TEXT NOT NULL,    -- uint256 as decimal string (wei)
  new_end_time  INTEGER NOT NULL, -- unix seconds
  PRIMARY KEY (tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_buys_round_block ON buys (round_id, block_number DESC, log_index DESC);
CREATE INDEX IF NOT EXISTS idx_buys_buyer ON buys (buyer, block_number DESC);

-- RoundEnded events. One row per round, keyed by round_id.
CREATE TABLE IF NOT EXISTS rounds (
  round_id        INTEGER PRIMARY KEY,
  winner          TEXT NOT NULL,
  payout          TEXT NOT NULL,    -- wei
  dividend_pool   TEXT NOT NULL,    -- wei
  block_number    INTEGER NOT NULL,
  block_time      INTEGER NOT NULL,
  tx_hash         TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rounds_block ON rounds (block_number DESC);
