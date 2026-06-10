export const LAST_BUYER_GAME_ABI = [
  { type: "constructor", inputs: [{ name: "_dev", type: "address", internalType: "address" }], stateMutability: "nonpayable" },
  { type: "receive", stateMutability: "payable" },

  // ============ Constants ============
  { type: "function", name: "ANTI_SNIPE_EXTENSION", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "ANTI_SNIPE_THRESHOLD", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "BASE_PRICE", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "BUY_DIVIDENDS_BPS", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "DIVIDENDS_BPS", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "MAX_KEYS_PER_BUY", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "MAX_TIME_REMAINING", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "PRICE_INCREMENT", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "PROTOCOL_FEE_BPS", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "SEED_BPS", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "WINNER_BPS", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },

  // ============ Write Functions ============
  { type: "function", name: "buy", inputs: [], outputs: [], stateMutability: "payable" },
  { type: "function", name: "buy", inputs: [{ name: "numKeys", type: "uint256", internalType: "uint256" }], outputs: [], stateMutability: "payable" },
  { type: "function", name: "finalize", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "claimDividends", inputs: [{ name: "_roundId", type: "uint256", internalType: "uint256" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "claimAllDividends", inputs: [], outputs: [{ name: "totalClaimed", type: "uint256", internalType: "uint256" }], stateMutability: "nonpayable" },
  { type: "function", name: "withdrawPending", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setDev", inputs: [{ name: "newDev", type: "address", internalType: "address" }], outputs: [], stateMutability: "nonpayable" },

  // ============ Pricing / Quotes ============
  { type: "function", name: "calculateBuyCost", inputs: [{ name: "numKeys", type: "uint256", internalType: "uint256" }], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "getBuyQuote", inputs: [{ name: "numKeys", type: "uint256", internalType: "uint256" }], outputs: [{ name: "cost", type: "uint256", internalType: "uint256" }, { name: "avgPrice", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "getCurrentKeyPrice", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },

  // ============ State Views ============
  {
    type: "function", name: "getGameState", inputs: [],
    outputs: [
      { name: "_roundId", type: "uint256", internalType: "uint256" },
      { name: "_endTime", type: "uint256", internalType: "uint256" },
      { name: "_pot", type: "uint256", internalType: "uint256" },
      { name: "_lastBuyer", type: "address", internalType: "address" },
      { name: "_roundActive", type: "bool", internalType: "bool" },
      { name: "_totalKeys", type: "uint256", internalType: "uint256" },
      { name: "_currentKeyPrice", type: "uint256", internalType: "uint256" },
    ],
    stateMutability: "view",
  },
  { type: "function", name: "getTimeRemaining", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },

  // ============ Player Views ============
  { type: "function", name: "getPlayerKeys", inputs: [{ name: "player", type: "address", internalType: "address" }], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "getPlayerKeysInRound", inputs: [{ name: "player", type: "address", internalType: "address" }, { name: "_roundId", type: "uint256", internalType: "uint256" }], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  {
    type: "function", name: "getPlayerInfo",
    inputs: [{ name: "_roundId", type: "uint256", internalType: "uint256" }, { name: "player", type: "address", internalType: "address" }],
    outputs: [
      { name: "keys", type: "uint256", internalType: "uint256" },
      { name: "pointsCorrection", type: "int256", internalType: "int256" },
      { name: "withdrawnDividends", type: "uint256", internalType: "uint256" },
    ],
    stateMutability: "view",
  },
  { type: "function", name: "getClaimableDividends", inputs: [{ name: "player", type: "address", internalType: "address" }, { name: "_roundId", type: "uint256", internalType: "uint256" }], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "totalUnclaimedDividends", inputs: [{ name: "player", type: "address", internalType: "address" }], outputs: [{ name: "total", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "pendingWithdrawals", inputs: [{ name: "", type: "address", internalType: "address" }], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },

  // ============ Round History Views ============
  {
    type: "function", name: "getRoundResult", inputs: [{ name: "_roundId", type: "uint256", internalType: "uint256" }],
    outputs: [{
      name: "result", type: "tuple", internalType: "struct FomoGame.RoundResult",
      components: [
        { name: "winner", type: "address", internalType: "address" },
        { name: "potSize", type: "uint256", internalType: "uint256" },
        { name: "winnerPayout", type: "uint256", internalType: "uint256" },
        { name: "dividendsPayout", type: "uint256", internalType: "uint256" },
        { name: "totalKeys", type: "uint256", internalType: "uint256" },
        { name: "endTime", type: "uint256", internalType: "uint256" },
      ],
    }],
    stateMutability: "view",
  },
  {
    type: "function", name: "getLatestRounds", inputs: [{ name: "count", type: "uint256", internalType: "uint256" }],
    outputs: [{
      name: "results", type: "tuple[]", internalType: "struct FomoGame.RoundResultFull[]",
      components: [
        { name: "roundId", type: "uint256", internalType: "uint256" },
        { name: "winner", type: "address", internalType: "address" },
        { name: "potSize", type: "uint256", internalType: "uint256" },
        { name: "totalKeys", type: "uint256", internalType: "uint256" },
        { name: "winnerPayout", type: "uint256", internalType: "uint256" },
        { name: "dividendsPayout", type: "uint256", internalType: "uint256" },
        { name: "seedAmount", type: "uint256", internalType: "uint256" },
      ],
    }],
    stateMutability: "view",
  },
  {
    type: "function", name: "getRoundResultsBatch", inputs: [{ name: "startRound", type: "uint256", internalType: "uint256" }, { name: "count", type: "uint256", internalType: "uint256" }],
    outputs: [{
      name: "results", type: "tuple[]", internalType: "struct FomoGame.RoundResultFull[]",
      components: [
        { name: "roundId", type: "uint256", internalType: "uint256" },
        { name: "winner", type: "address", internalType: "address" },
        { name: "potSize", type: "uint256", internalType: "uint256" },
        { name: "totalKeys", type: "uint256", internalType: "uint256" },
        { name: "winnerPayout", type: "uint256", internalType: "uint256" },
        { name: "dividendsPayout", type: "uint256", internalType: "uint256" },
        { name: "seedAmount", type: "uint256", internalType: "uint256" },
      ],
    }],
    stateMutability: "view",
  },

  // ============ Storage Getters ============
  { type: "function", name: "dev", inputs: [], outputs: [{ name: "", type: "address", internalType: "address" }], stateMutability: "view" },
  { type: "function", name: "dividendRemainder", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "endTime", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "lastBuyer", inputs: [], outputs: [{ name: "", type: "address", internalType: "address" }], stateMutability: "view" },
  {
    type: "function", name: "players",
    inputs: [{ name: "", type: "uint256", internalType: "uint256" }, { name: "", type: "address", internalType: "address" }],
    outputs: [
      { name: "keys", type: "uint256", internalType: "uint256" },
      { name: "pointsCorrection", type: "int256", internalType: "int256" },
      { name: "withdrawnDividends", type: "uint256", internalType: "uint256" },
    ],
    stateMutability: "view",
  },
  { type: "function", name: "pointsPerKey", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "pot", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "roundActive", inputs: [], outputs: [{ name: "", type: "bool", internalType: "bool" }], stateMutability: "view" },
  { type: "function", name: "roundId", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  { type: "function", name: "roundPointsPerKey", inputs: [{ name: "", type: "uint256", internalType: "uint256" }], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },
  {
    type: "function", name: "roundResults",
    inputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    outputs: [
      { name: "winner", type: "address", internalType: "address" },
      { name: "potSize", type: "uint256", internalType: "uint256" },
      { name: "winnerPayout", type: "uint256", internalType: "uint256" },
      { name: "dividendsPayout", type: "uint256", internalType: "uint256" },
      { name: "totalKeys", type: "uint256", internalType: "uint256" },
      { name: "endTime", type: "uint256", internalType: "uint256" },
    ],
    stateMutability: "view",
  },
  { type: "function", name: "totalKeysThisRound", inputs: [], outputs: [{ name: "", type: "uint256", internalType: "uint256" }], stateMutability: "view" },

  // ============ Events ============
  {
    type: "event", name: "Buy", anonymous: false,
    inputs: [
      { name: "buyer", type: "address", indexed: true, internalType: "address" },
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "numKeys", type: "uint256", indexed: false, internalType: "uint256" },
      { name: "cost", type: "uint256", indexed: false, internalType: "uint256" },
      { name: "newEndTime", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event", name: "RoundEnded", anonymous: false,
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "winner", type: "address", indexed: false, internalType: "address" },
      { name: "payout", type: "uint256", indexed: false, internalType: "uint256" },
      { name: "dividendPool", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event", name: "RoundStarted", anonymous: false,
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "endTime", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event", name: "DividendsClaimed", anonymous: false,
    inputs: [
      { name: "player", type: "address", indexed: true, internalType: "address" },
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event", name: "TimerExtended", anonymous: false,
    inputs: [
      { name: "roundId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "newEndTime", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event", name: "PendingWithdrawalCredited", anonymous: false,
    inputs: [
      { name: "recipient", type: "address", indexed: true, internalType: "address" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
    ],
  },
  {
    type: "event", name: "DevUpdated", anonymous: false,
    inputs: [
      { name: "oldDev", type: "address", indexed: true, internalType: "address" },
      { name: "newDev", type: "address", indexed: true, internalType: "address" },
    ],
  },

  // ============ Errors ============
  { type: "error", name: "IncorrectPayment", inputs: [] },
  { type: "error", name: "InvalidAddress", inputs: [] },
  { type: "error", name: "InvalidKeyAmount", inputs: [] },
  { type: "error", name: "InvalidRound", inputs: [] },
  { type: "error", name: "NoDividends", inputs: [] },
  { type: "error", name: "NoPendingWithdrawal", inputs: [] },
  { type: "error", name: "ReentrancyGuardReentrantCall", inputs: [] },
  { type: "error", name: "RoundExpired", inputs: [] },
  { type: "error", name: "RoundNotActive", inputs: [] },
  { type: "error", name: "RoundNotExpired", inputs: [] },
  { type: "error", name: "TransferFailed", inputs: [] },
  { type: "error", name: "Unauthorized", inputs: [] },
] as const;

// Contract address - set this after deployment (VITE_CONTRACT_ADDRESS)
export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS as
  | `0x${string}`
  | undefined;

// Chain id we expect the contract to live on. Defaults to local Anvil (31337).
// Set VITE_CHAIN_ID=84532 for Base Sepolia or 8453 for Base mainnet.
export const EXPECTED_CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID ?? 31337);

// Pricing constants mirrored from the contract for client-side estimation
export const BASE_PRICE = BigInt("500000000000000"); // 0.0005 ETH
export const PRICE_INCREMENT = BigInt("50000000000000"); // 0.00005 ETH
