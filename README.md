# Last Buyer Wins

A Fomo-style "last buyer wins" game deployed on Base L2.

## Overview

Players buy keys by sending ETH. Each purchase adds to the pot and extends the countdown timer. When the timer expires, the last buyer wins 90% of the pot.

### Game Rules

- **Key Price**: 0.001 ETH (fixed)
- **Timer Extension**: 30 seconds per buy
- **Max Time**: 5 minutes cap
- **Grace Period**: 5 seconds minimum when buying near expiry
- **Winner Payout**: 90% of pot
- **Protocol Fee**: 10%

## Project Structure

```
fomo/
├── contracts/           # Solidity contracts (Foundry)
│   ├── src/
│   │   └── LastBuyerGame.sol
│   ├── test/
│   │   └── LastBuyerGame.t.sol
│   └── script/
│       └── Deploy.s.sol
└── frontend/           # React frontend (Vite)
    └── src/
        ├── components/
        ├── hooks/
        └── contracts/
```

## Quick Start

### Prerequisites

- Node.js 18+
- [pnpm](https://pnpm.io/installation)
- [Foundry](https://book.getfoundry.sh/getting-started/installation)
- A wallet with Base Sepolia ETH

### 1. Install Dependencies

```bash
# Install frontend dependencies
cd frontend
pnpm install

# Foundry dependencies are already included
```

### 2. Deploy Contract

```bash
cd contracts

# Copy and edit environment file
cp .env.example .env
# Edit .env with your private key and owner address

# Deploy to Base Sepolia
forge script script/Deploy.s.sol:DeployScript \
  --rpc-url $BASE_SEPOLIA_RPC_URL \
  --broadcast \
  --verify
```

### 3. Configure Frontend

```bash
cd frontend

# Copy and edit environment file
cp .env.example .env
# Set VITE_CONTRACT_ADDRESS to your deployed contract address
```

### 4. Run Frontend

```bash
cd frontend
pnpm dev
```

Open http://localhost:5173 in your browser.

## Development

### Smart Contracts

```bash
cd contracts

# Build
forge build

# Test
forge test

# Test with verbosity
forge test -vvv
```

### Frontend

```bash
cd frontend

# Development server
pnpm dev

# Build for production
pnpm build

# Type checking
pnpm typecheck
```

## Contract API

### Write Functions

- `buy()` - Buy a key (requires exactly 0.001 ETH)
- `finalize()` - End round and distribute prizes (anyone can call after expiry)

### Read Functions

- `getGameState()` - Returns (roundId, endTime, pot, lastBuyer, roundActive)
- `getTimeRemaining()` - Returns seconds until round ends

### Events

- `Buy(address indexed buyer, uint256 roundId, uint256 newEndTime)`
- `RoundEnded(uint256 indexed roundId, address winner, uint256 payout)`
- `RoundStarted(uint256 indexed roundId, uint256 endTime)`

## Security Features

- Reentrancy protection on all state-changing functions
- Uses `call` instead of `transfer` for ETH transfers
- Timestamp-based logic (no block number reliance)
- Timer capped to prevent infinite extension
- Grace period to prevent last-second sniping
- Public finalize function (no keeper dependency)

## Network Configuration

### Base Sepolia (Testnet)
- Chain ID: 84532
- RPC: https://sepolia.base.org
- Explorer: https://sepolia.basescan.org

### Base Mainnet
- Chain ID: 8453
- RPC: https://mainnet.base.org
- Explorer: https://basescan.org

## License

MIT
