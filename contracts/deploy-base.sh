#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}FOMO LastBuyerGame - Base Deployment${NC}"
echo "======================================"

# Check for .env file
if [ ! -f .env ]; then
    echo -e "${RED}Error: .env file not found${NC}"
    echo "Copy .env.example to .env and fill in your values:"
    echo "  cp .env.example .env"
    exit 1
fi

# Load environment variables
source .env

# Validate required variables
if [ -z "$PRIVATE_KEY" ] || [ "$PRIVATE_KEY" == "your_private_key_here" ]; then
    echo -e "${RED}Error: PRIVATE_KEY not set in .env${NC}"
    exit 1
fi

if [ -z "$OWNER_ADDRESS" ] || [ "$OWNER_ADDRESS" == "your_owner_address_here" ]; then
    echo -e "${RED}Error: OWNER_ADDRESS not set in .env${NC}"
    exit 1
fi

# Select network
echo ""
echo "Select network:"
echo "  1) Base Sepolia (testnet) - recommended for first deploy"
echo "  2) Base Mainnet"
echo ""
read -p "Enter choice [1-2]: " choice

case $choice in
    1)
        NETWORK="base-sepolia"
        RPC_URL="${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org}"
        CHAIN_ID="84532"
        echo -e "${GREEN}Deploying to Base Sepolia...${NC}"
        ;;
    2)
        NETWORK="base"
        RPC_URL="${BASE_MAINNET_RPC_URL:-https://mainnet.base.org}"
        CHAIN_ID="8453"
        echo -e "${YELLOW}WARNING: Deploying to Base MAINNET!${NC}"
        read -p "Are you sure? (y/N): " confirm
        if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
            echo "Aborted."
            exit 0
        fi
        ;;
    *)
        echo -e "${RED}Invalid choice${NC}"
        exit 1
        ;;
esac

echo ""
echo "Network: $NETWORK"
echo "RPC URL: $RPC_URL"
echo "Owner: $OWNER_ADDRESS"
echo ""

# Deploy
echo -e "${YELLOW}Running deployment...${NC}"

# Build verify flag conditionally — skip if no BASESCAN_API_KEY
VERIFY_FLAG=""
if [ -n "$BASESCAN_API_KEY" ] && [ "$BASESCAN_API_KEY" != "your_basescan_api_key" ]; then
    VERIFY_FLAG="--verify"
fi

forge script script/Deploy.s.sol \
    --rpc-url "$RPC_URL" \
    --broadcast \
    $VERIFY_FLAG \
    -vvvv

# Capture the deployed contract address from the broadcast artifact
BROADCAST_FILE="broadcast/Deploy.s.sol/$CHAIN_ID/run-latest.json"
CONTRACT_ADDRESS=""
if [ -f "$BROADCAST_FILE" ]; then
    # Use python (preinstalled on macOS) for reliable JSON parsing
    CONTRACT_ADDRESS=$(python3 -c "
import json, sys
with open('$BROADCAST_FILE') as f:
    data = json.load(f)
for tx in data.get('transactions', []):
    if tx.get('contractName') == 'FomoGame' and tx.get('contractAddress'):
        print(tx['contractAddress'])
        sys.exit(0)
" 2>/dev/null || true)
fi

echo ""
echo -e "${GREEN}Deployment complete!${NC}"
echo ""

if [ -n "$CONTRACT_ADDRESS" ]; then
    echo -e "${GREEN}Deployed contract: $CONTRACT_ADDRESS${NC}"

    # Offer to update frontend/.env
    FRONTEND_ENV="../frontend/.env"
    if [ -f "$FRONTEND_ENV" ]; then
        read -p "Update $FRONTEND_ENV with this address & chain id? (Y/n): " update
        if [ "$update" != "n" ] && [ "$update" != "N" ]; then
            # Replace or append the two relevant vars
            if grep -q "^VITE_CONTRACT_ADDRESS=" "$FRONTEND_ENV"; then
                # macOS sed needs an empty string for -i
                sed -i '' "s|^VITE_CONTRACT_ADDRESS=.*|VITE_CONTRACT_ADDRESS=$CONTRACT_ADDRESS|" "$FRONTEND_ENV"
            else
                echo "VITE_CONTRACT_ADDRESS=$CONTRACT_ADDRESS" >> "$FRONTEND_ENV"
            fi
            if grep -q "^VITE_CHAIN_ID=" "$FRONTEND_ENV"; then
                sed -i '' "s|^VITE_CHAIN_ID=.*|VITE_CHAIN_ID=$CHAIN_ID|" "$FRONTEND_ENV"
            else
                echo "VITE_CHAIN_ID=$CHAIN_ID" >> "$FRONTEND_ENV"
            fi
            echo -e "${GREEN}Updated $FRONTEND_ENV${NC}"
        fi
    fi
fi

echo ""
echo "Next steps:"
if [ -z "$CONTRACT_ADDRESS" ]; then
    echo "1. Copy the deployed contract address from the output above"
    echo "2. Update frontend/.env:"
    echo "   VITE_CONTRACT_ADDRESS=<your-contract-address>"
    echo "   VITE_CHAIN_ID=$CHAIN_ID"
fi
echo "3. cd ../frontend && pnpm dev"
echo ""
