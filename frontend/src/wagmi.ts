import { http, createConfig } from 'wagmi'
import { base, baseSepolia, hardhat } from 'wagmi/chains'

// Local Anvil chain (same as hardhat but we'll use it for clarity)
const localhost = {
  ...hardhat,
  id: 31337,
  name: 'Localhost',
  rpcUrls: {
    default: { http: ['http://127.0.0.1:8545'] },
  },
} as const

export const config = createConfig({
  chains: [localhost, baseSepolia, base],
  transports: {
    [localhost.id]: http('http://127.0.0.1:8545'),
    [baseSepolia.id]: http(),
    [base.id]: http(),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
