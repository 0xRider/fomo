🔥 Fomo-Style Onchain Game (Base L2) — Fullstack Spec 0. Objective

Build a modernized Fomo-style last-buyer-wins game deployed on Base that avoids known Ethereum L1 failures (high gas, infinite extensions, block stuffing).

The app should be:

Cheap to play

Fast and responsive

MEV-resistant by design

Simple enough to ship as a v1

1. High-Level Architecture
   Stack

Smart Contracts: Solidity (Foundry)

Chain: Base (EVM L2)

Frontend: React + TypeScript + Vite

Wallet: wagmi + viem

Indexer: viem event listeners (no subgraph in v1)

Deployment: hardhat/foundry + simple env config

2. Smart Contract Specification
   Contract: LastBuyerGame.sol
   Core Game Rules

Players buy “keys” by sending ETH

Each purchase:

Adds to the pot

Sets lastBuyer

Extends the game timer

When timer expires:

Last buyer wins majority of the pot

Round resets

Constants
BASE_KEY_PRICE = 0.001 ether
TIME_EXTENSION = 30 seconds
MAX_TIME_REMAINING = 5 minutes
GRACE_PERIOD = 5 seconds
PROTOCOL_FEE = 10%

State Variables
uint256 public roundId;
uint256 public endTime;
uint256 public pot;
address public lastBuyer;

address public owner;
bool public roundActive;

Buy Logic
function buy() external payable

Requirements:

roundActive == true

block.timestamp < endTime

msg.value == BASE_KEY_PRICE

Effects:

Add msg.value to pot

Update lastBuyer

Extend timer:

If remaining time < GRACE_PERIOD, set remaining time to GRACE_PERIOD

Else extend by TIME_EXTENSION

Never exceed MAX_TIME_REMAINING

Emit:

event Buy(address indexed buyer, uint256 roundId, uint256 newEndTime);

Finalize Logic
function finalize() external

Requirements:

block.timestamp >= endTime

roundActive == true

Effects:

90% pot → lastBuyer

10% pot → owner

Reset pot

Increment roundId

Start new round automatically

Emit:

event RoundEnded(
uint256 indexed roundId,
address winner,
uint256 payout
);

Anyone can call finalize (no keeper).

Admin
constructor(address \_owner)

Owner receives protocol fees only.
No pausing or upgrade logic in v1.

3. Security Constraints (Must Enforce)

No infinite timer extension

No reliance on block numbers

Timestamp-based logic only

Reentrancy protection

Use call over transfer

Public finalize (no trust assumptions)

4. Foundry Test Requirements

Write tests for:

Timer extension cap

Grace period behavior

Buying at last second

Finalize after expiry

Multiple rounds

No finalize before expiry

Correct payout math

5. Frontend App
   Pages

/ — main game screen

UI Elements

Current pot (ETH)

Countdown timer (derived from onchain endTime)

Last buyer address

Buy button

Finalize button (only enabled if expired)

Timer Rules

Timer MUST be computed from:

endTime - currentBlockTimestamp

Never rely on client wall-clock time

Auto-refresh on new blocks

Wallet Integration

Connect wallet

Detect network

Prompt switch to Base

Disable buy if:

Wrong network

Game expired

Wallet not connected

Buy UX

Fixed price button

Show warning if <10s remaining

Prevent accidental spam clicks

6. Event Indexing

Listen to:

Buy
RoundEnded

Use events to:

Update UI state

Animate pot increases

Display recent buys (last 10)

7. Deployment
   Smart Contracts

Deploy to Base Sepolia first

Configurable via .env

Export deployed address to frontend

Frontend

Environment variables for:

Contract address

Chain ID

Production build ready

8. Non-Goals (Explicitly Excluded)

NFTs

Bonding curves

Referral systems

Commit-reveal (future version)

Subgraphs

Backend servers

9. Future-Ready (Do Not Implement Now)

Commit-reveal buys

Multiple concurrent rooms

NFT keys

App-token integration

Anti-bot heuristics

10. Deliverables

Claude Code should output:

Solidity contract

Foundry tests

Frontend React app

wagmi/viem integration

Deployment instructions

README with setup steps

11. Success Criteria

Game can be played cheaply on Base

Timer behaves predictably

Endgame cannot be trivially griefed

Fullstack app runs locally in <5 minutes

End of Spec
