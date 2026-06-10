import { http, createConfig } from 'wagmi'
import { base, baseSepolia, hardhat } from 'wagmi/chains'
import { EXPECTED_CHAIN_ID } from './contracts/LastBuyerGame'

// Local Anvil chain
const localhost = {
  ...hardhat,
  id: 31337,
  name: 'Localhost',
  rpcUrls: {
    default: { http: ['http://127.0.0.1:8545'] },
  },
} as const

// Only include chains that match the deployment target. Wagmi persists the
// last-used chainId to localStorage and will rehydrate it on reload — if we
// keep all chains here, an old 31337 entry can route reads back to Anvil even
// after switching VITE_CHAIN_ID. By including ONLY the expected chain (and
// Anvil only when targeting it locally), wagmi has no other chain to remember.
const chainsOrdered =
  EXPECTED_CHAIN_ID === base.id
    ? ([base] as const)
    : EXPECTED_CHAIN_ID === baseSepolia.id
      ? ([baseSepolia] as const)
      : ([localhost] as const)

export const config = createConfig({
  chains: chainsOrdered,
  transports: {
    [localhost.id]: http('http://127.0.0.1:8545'),
    [baseSepolia.id]: http(),
    [base.id]: http(),
  },
})

// Friendly metadata used by the UI badge
const CHAIN_META: Record<number, { name: string; short: string; explorer: string; faucet?: string }> = {
  31337: { name: 'Localhost (Anvil)', short: 'LOCAL', explorer: '' },
  84532: { name: 'Base Sepolia', short: 'TESTNET', explorer: 'https://sepolia.basescan.org', faucet: 'https://www.alchemy.com/faucets/base-sepolia' },
  8453: { name: 'Base', short: 'MAINNET', explorer: 'https://basescan.org' },
}

export function getChainMeta(chainId: number = EXPECTED_CHAIN_ID) {
  return CHAIN_META[chainId] ?? { name: `Chain ${chainId}`, short: '?', explorer: '' }
}

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
