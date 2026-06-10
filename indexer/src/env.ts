export interface Env {
  DB: D1Database
  CHAIN_ID: string
  RPC_URL: string
  CONTRACT_ADDRESS: string
  START_BLOCK: string
  LOGS_CHUNK_SIZE: string
  ALLOWED_ORIGINS: string
}

export interface ResolvedConfig {
  chainId: number
  rpcUrl: string
  contractAddress: `0x${string}`
  startBlock: bigint
  logsChunkSize: bigint
  allowedOrigins: string[] | '*'
}

export function resolveConfig(env: Env): ResolvedConfig {
  const allowed = (env.ALLOWED_ORIGINS ?? '').trim()
  return {
    chainId: Number(env.CHAIN_ID),
    rpcUrl: env.RPC_URL,
    contractAddress: env.CONTRACT_ADDRESS.toLowerCase() as `0x${string}`,
    startBlock: BigInt(env.START_BLOCK ?? '0'),
    logsChunkSize: BigInt(env.LOGS_CHUNK_SIZE ?? '9000'),
    allowedOrigins:
      allowed === '*' || allowed === ''
        ? '*'
        : allowed.split(',').map((s) => s.trim()).filter(Boolean),
  }
}
