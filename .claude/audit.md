# FomoGame.sol Security Audit Report

**Contract:** `src/FomoGame.sol`
**Solidity:** ^0.8.20 | **Framework:** Foundry | **Target:** Base L2

---

## CRITICAL

### C-1: `finalize()` Permanently Bricks on Failed ETH Transfer

**Lines 238-248** — If `lastBuyer` is a contract that reverts on ETH receipt (no `receive()`/`fallback()`), `finalize()` reverts every time. The round can **never end**. All ETH in the contract — pot, seed, unclaimed dividends from all prior rounds — is permanently locked. Same risk exists if `dev` address ever stops accepting ETH.

```solidity
// Lines 240-241: reverts entire finalize if winner can't receive ETH
(bool winnerSuccess, ) = winner.call{value: winnerPayout}("");
if (!winnerSuccess) revert TransferFailed();
```

**Attack:** Deploy contract with no `receive()` → call `buy()` near round end → become `lastBuyer` → `finalize()` permanently reverts.

**Fix:** Use pull pattern — on transfer failure, credit to a `pendingWithdrawals` mapping instead of reverting:

```solidity
(bool success, ) = winner.call{value: winnerPayout}("");
if (!success) pendingWithdrawals[winner] += winnerPayout;
```

---

### C-2: Unused `dividendRemainder` — Dividend Dust Lost Forever

**Line 72** declares `uint256 public dividendRemainder` but it is **never written to**. Every PPK calculation (lines 136, 217) drops the remainder from integer division:

```solidity
pointsPerKey += (dividendAmount * MAGNITUDE) / totalKeysThisRound;
// remainder = (dividendAmount * MAGNITUDE) % totalKeysThisRound is silently lost
```

This happens on every buy and every finalize. The contract accumulates stuck ETH with no recovery mechanism. While individually small, after thousands of transactions this becomes material.

**Fix:** Track remainder and roll it into the pot:

```solidity
uint256 ppkIncrease = (dividendAmount * MAGNITUDE) / totalKeysThisRound;
dividendRemainder += dividendAmount - (ppkIncrease * totalKeysThisRound) / MAGNITUDE;
pointsPerKey += ppkIncrease;
```

---

## HIGH

### H-1: `claimAllDividends()` Unbounded Loop — DOS After Many Rounds

**Lines 276-288** — Iterates every completed round (`for r = 1; r < roundId`). After hundreds of rounds, this exceeds block gas limit and becomes uncallable. Same issue with `totalUnclaimedDividends()` view (line 441).

**Fix:** Add paginated batch claim:

```solidity
function claimDividendsBatch(uint256 fromRound, uint256 toRound) external nonReentrant { ... }
```

### H-2: No Emergency Controls

The v2/v3 versions had `Pausable` + `Ownable`. FomoGame has **zero admin controls**:

- No pause mechanism if a bug is found
- `dev` address is immutable (set once in constructor, line 107)
- No way to recover stuck ETH from accounting errors
- Combined with C-1: if `dev` becomes a reverting contract, game is permanently bricked

**Fix:** Add minimal admin: `setDev()`, emergency `pause()`, and an ETH sweep for unaccounted balance.

### H-3: Duplicated `buy()` Logic — Divergence Risk

**Lines 118-154 and 157-191** — Two `buy()` functions with ~30 lines of identical logic. Any bug fix or feature change must be applied to both, or they silently diverge.

**Fix:** Extract shared logic into `_buy(uint256 numKeys, uint256 cost) internal`.

---

## MEDIUM

### M-1: First Buyer Gets No Per-Buy Dividends

**Lines 132-137** — When `totalKeysThisRound == 0`, the 25% dividend is skipped; 100% goes to pot. Every subsequent buyer pays 25% to existing holders. First buyer subsidizes everyone else, creating a game-theoretic incentive to never go first.

This is inherent to the design but worth documenting. Consider adding the first buyer's 25% to the seed pot instead.

### M-2: Front-Running `finalize()`

A mempool observer can see a pending `finalize()` and front-run it with a `buy()` to become `lastBuyer` and win the pot. On Base L2, the sequencer model makes this less exploitable than on L1, but it's still possible via the sequencer itself.

### M-3: Seed Rounding Asymmetry

**Line 213** — `seed = currentPot - winnerPayout - dividendsPayout - protocolFee` uses remainder after three truncating divisions. Seed always gets the rounding benefit (up to 3 wei extra per round). Accumulates over many rounds.

### M-4: No `receive()`/`fallback()` — Force-Sent ETH Stuck

ETH force-sent via `selfdestruct` creates a balance-vs-accounting mismatch with no recovery path.

---

## LOW

### L-1: Dead Code in `_extendTimer()`

**Lines 492-494** — The cap check `if (newEndTime > block.timestamp + MAX_TIME_REMAINING)` can never be true since `TIME_EXTENSION (20min) < MAX_TIME_REMAINING (1hr)`. Dead code.

### L-2: Constructor Emits Duplicate `RoundStarted`

**Line 111** emits `RoundStarted(1, 0)`, then `_activateRound()` emits `RoundStarted(1, endTime)` on first buy. Confuses indexers.

### L-3: No Mid-Round Dividend Claims

Players can't claim per-buy dividends until finalization. Long rounds lock liquidity.

### L-4: No BPS Sum Assertion

`WINNER_BPS + DIVIDENDS_BPS + PROTOCOL_FEE_BPS + SEED_BPS = 10000` — correct, but no compile-time/runtime check.

---

## INFORMATIONAL

- **I-1:** `dividendRemainder` declared but never written (line 72) — remove or use
- **I-2:** `Buy` event missing `indexed` on `roundId`
- **I-3:** `RoundResultFull.seedAmount` recomputed from `potSize`, may diverge from actual seed due to rounding
- **I-4:** No event emitted for per-buy dividend distributions

---

## Summary

| Severity | Count | Must Fix Before Deploy |
| -------- | ----- | ---------------------- |
| CRITICAL | 2     | Yes                    |
| HIGH     | 3     | Yes                    |
| MEDIUM   | 4     | Recommended            |
| LOW      | 4     | Optional               |
| INFO     | 4     | Optional               |

**The contract is NOT safe for mainnet deployment.** C-1 alone is a game-breaking vulnerability — a single malicious contract as `lastBuyer` permanently freezes all funds.

---

## Comparison with fomo3d-v3.sol

| Issue                   | v3 (ClawdFomo3D)                                                                       | FomoGame                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| C-1 (transfer bricking) | **Sidesteps** — uses ERC20 `safeTransfer` which doesn't trigger `receive()`            | **Vulnerable** — native ETH `.call{value}` reverts on contracts without `receive()` |
| C-2 (dividend dust)     | **Fixed** — tracks `dividendRemainder`, rolls into next round pot (lines 211-214, 429) | **Broken** — variable declared but never written                                    |
| H-1 (unbounded loop)    | **Same problem** — `claimAllDividends()` iterates all rounds                           | **Same problem**                                                                    |
| H-2 (no admin)          | **Fixed** — has `Ownable` + `Pausable`                                                 | **Missing**                                                                         |

**Key insight:** V3 avoids C-1 by using ERC20 tokens, but FomoGame uses native ETH, so **the pull-pattern fix is still required**. The dust tracking from v3 (lines 211-214 + line 429) should be ported directly.

---

### Priority Remediation Order

1. **C-1** — Pull pattern for winner/dev payouts in `finalize()` (no v3 equivalent — must implement fresh)
2. **C-2** — Port dividend remainder tracking from v3 (lines 211-214, 429-430)
3. **H-1** — Paginated `claimDividendsBatch()` (neither version has this)
4. **H-2** — Add `setDev()` + emergency pause (port pattern from v3)
5. **H-3** — Deduplicate `buy()` into shared internal function

### Files to Modify

- `src/FomoGame.sol` — all fixes
- `test/FomoGame.t.sol` — add tests for: reverting winner contract, paginated claims, dev update, pause

### Verification

1. `forge test` — all existing tests pass
2. New test: deploy attacker contract with no `receive()`, make it `lastBuyer`, verify `finalize()` still succeeds (credits pending withdrawal)
3. New test: run 200+ rounds, verify `claimDividendsBatch()` works within gas limits
4. New test: verify `setDev()` access control
5. `forge test --gas-report` — check gas costs remain reasonable
