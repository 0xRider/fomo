#!/bin/bash
set -e

# Anvil's first test account
PRIVATE_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
OWNER_ADDRESS="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
RPC_URL="http://127.0.0.1:8545"

# Check if Anvil is running
if ! nc -z 127.0.0.1 8545 2>/dev/null; then
    echo "Starting Anvil..."
    anvil > /dev/null 2>&1 &
    ANVIL_PID=$!
    echo "Anvil started (PID: $ANVIL_PID)"

    # Wait for Anvil to be ready
    for i in {1..30}; do
        if nc -z 127.0.0.1 8545 2>/dev/null; then
            break
        fi
        sleep 0.2
    done
else
    echo "Anvil already running"
fi

# Deploy
echo "Deploying contract..."
cd "$(dirname "$0")"

OUTPUT=$(PRIVATE_KEY=$PRIVATE_KEY OWNER_ADDRESS=$OWNER_ADDRESS \
    forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast 2>&1)

# Extract contract address from output
CONTRACT_ADDRESS=$(echo "$OUTPUT" | grep "LastBuyerGame V2 deployed to:" | awk '{print $NF}')

if [ -z "$CONTRACT_ADDRESS" ]; then
    echo "$OUTPUT"
    echo "Failed to extract contract address"
    exit 1
fi

echo ""
echo "================================"
echo "Contract deployed to: $CONTRACT_ADDRESS"
echo "================================"
echo ""

# Update frontend .env if it exists
FRONTEND_ENV="../frontend/.env"
if [ -f "$FRONTEND_ENV" ]; then
    # Update existing VITE_CONTRACT_ADDRESS or add it
    if grep -q "VITE_CONTRACT_ADDRESS" "$FRONTEND_ENV"; then
        sed -i '' "s/VITE_CONTRACT_ADDRESS=.*/VITE_CONTRACT_ADDRESS=$CONTRACT_ADDRESS/" "$FRONTEND_ENV"
    else
        echo "VITE_CONTRACT_ADDRESS=$CONTRACT_ADDRESS" >> "$FRONTEND_ENV"
    fi

    if grep -q "VITE_CHAIN_ID" "$FRONTEND_ENV"; then
        sed -i '' "s/VITE_CHAIN_ID=.*/VITE_CHAIN_ID=31337/" "$FRONTEND_ENV"
    else
        echo "VITE_CHAIN_ID=31337" >> "$FRONTEND_ENV"
    fi
    echo "Updated frontend/.env"
else
    echo "VITE_CONTRACT_ADDRESS=$CONTRACT_ADDRESS" > "$FRONTEND_ENV"
    echo "VITE_CHAIN_ID=31337" >> "$FRONTEND_ENV"
    echo "Created frontend/.env"
fi

echo ""
echo "Ready! Run 'npm run dev' to start the frontend"
