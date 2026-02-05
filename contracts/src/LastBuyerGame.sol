// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title LastBuyerGame V3
/// @notice A Fomo-style last-buyer-wins game with bonding curve pricing and points-per-share dividends
/// @dev Uses timestamp-based logic, no block number reliance. Gas-efficient dividend distribution.
contract LastBuyerGame is ReentrancyGuard {
    // ============ Constants ============

    // Pricing
    uint256 public constant BASE_PRICE = 0.0005 ether;
    uint256 public constant PRICE_INCREMENT = 0.00005 ether;
    uint256 public constant MAX_KEYS_PER_BUY = 1000;

    // Timer
    uint256 public constant TIME_EXTENSION = 20 minutes;
    uint256 public constant MAX_TIME_REMAINING = 1 hours;

    // Payouts (end of round)
    uint256 public constant WINNER_BPS = 5000;        // 50% to winner
    uint256 public constant DIVIDENDS_BPS = 3000;     // 30% to key holders
    uint256 public constant PROTOCOL_FEE_BPS = 1000;  // 10% to protocol
    uint256 public constant SEED_BPS = 1000;          // 10% carried to next round

    // Per-buy distribution
    uint256 public constant BUY_DIVIDENDS_BPS = 2500; // 25% of each buy to existing holders

    // Points-per-share magnitude for precision
    uint256 internal constant MAGNITUDE = 2**128;

    // ============ Structs ============

    struct Player {
        uint256 keys;
        int256 pointsCorrection;
        uint256 withdrawnDividends;
    }

    struct RoundResult {
        address winner;
        uint256 potSize;
        uint256 winnerPayout;
        uint256 dividendsPayout;
        uint256 totalKeys;
        uint256 endTime;
    }

    struct RoundResultFull {
        uint256 roundId;
        address winner;
        uint256 potSize;
        uint256 totalKeys;
        uint256 winnerPayout;
        uint256 dividendsPayout;
        uint256 seedAmount;
    }

    // ============ State Variables ============

    uint256 public roundId;
    uint256 public endTime;
    uint256 public pot;
    address public lastBuyer;
    address public owner;
    bool public roundActive;
    uint256 public totalKeysThisRound;

    // Points-per-share dividend tracking
    uint256 public pointsPerKey;
    uint256 public dividendRemainder;

    // Per-round PPK snapshots (prevents cross-round leakage)
    mapping(uint256 => uint256) public roundPointsPerKey;

    // Per-player, per-round tracking
    mapping(uint256 => mapping(address => Player)) public players;

    // Round history
    mapping(uint256 => RoundResult) public roundResults;

    // ============ Events ============

    event Buy(address indexed buyer, uint256 roundId, uint256 numKeys, uint256 cost, uint256 newEndTime);
    event RoundEnded(uint256 indexed roundId, address winner, uint256 payout, uint256 dividendPool);
    event RoundStarted(uint256 indexed roundId, uint256 endTime);
    event DividendsClaimed(address indexed player, uint256 indexed roundId, uint256 amount);
    event EmergencyWithdraw(address indexed owner, uint256 amount);
    event TimerExtended(uint256 indexed roundId, uint256 newEndTime);

    // ============ Errors ============

    error RoundNotActive();
    error RoundExpired();
    error IncorrectPayment();
    error RoundNotExpired();
    error TransferFailed();
    error NotOwner();
    error InvalidKeyAmount();
    error InvalidRound();
    error NoDividends();
    error InvalidAddress();

    // ============ Constructor ============

    constructor(address _owner) {
        if (_owner == address(0)) revert InvalidAddress();
        owner = _owner;
        roundId = 1;
        roundActive = false;

        emit RoundStarted(roundId, 0);
    }

    // ============ External Functions ============

    /// @notice Buy multiple keys using bonding curve pricing
    /// @param numKeys Number of keys to purchase
    function buy(uint256 numKeys) external payable nonReentrant {
        if (numKeys == 0 || numKeys > MAX_KEYS_PER_BUY) revert InvalidKeyAmount();

        // Start round if waiting for first buyer
        if (!roundActive) {
            _activateRound();
        }

        if (block.timestamp >= endTime) revert RoundExpired();

        // Calculate cost via bonding curve
        uint256 cost = calculateBuyCost(numKeys);
        if (msg.value != cost) revert IncorrectPayment();

        // Distribute 25% to existing key holders BEFORE adding buyer's keys
        uint256 dividendAmount = 0;
        if (totalKeysThisRound > 0) {
            dividendAmount = (msg.value * BUY_DIVIDENDS_BPS) / 10000;
            pointsPerKey += (dividendAmount * MAGNITUDE) / totalKeysThisRound;
        }

        // Remaining goes to pot
        pot += (msg.value - dividendAmount);

        // Update player keys with points correction
        Player storage player = players[roundId][msg.sender];
        player.keys += numKeys;
        player.pointsCorrection -= int256(pointsPerKey * numKeys);

        totalKeysThisRound += numKeys;
        lastBuyer = msg.sender;

        // Extend timer
        uint256 newEndTime = _extendTimer();

        emit Buy(msg.sender, roundId, numKeys, cost, newEndTime);
    }

    /// @notice Buy a single key (backward-compatible)
    function buy() external payable nonReentrant {
        // Start round if waiting for first buyer
        if (!roundActive) {
            _activateRound();
        }

        if (block.timestamp >= endTime) revert RoundExpired();

        // Calculate cost for single key
        uint256 cost = getCurrentKeyPrice();
        if (msg.value != cost) revert IncorrectPayment();

        // Distribute 25% to existing key holders BEFORE adding buyer's keys
        uint256 dividendAmount = 0;
        if (totalKeysThisRound > 0) {
            dividendAmount = (msg.value * BUY_DIVIDENDS_BPS) / 10000;
            pointsPerKey += (dividendAmount * MAGNITUDE) / totalKeysThisRound;
        }

        // Remaining goes to pot
        pot += (msg.value - dividendAmount);

        // Update player keys with points correction
        Player storage player = players[roundId][msg.sender];
        player.keys += 1;
        player.pointsCorrection -= int256(pointsPerKey * 1);

        totalKeysThisRound += 1;
        lastBuyer = msg.sender;

        // Extend timer
        uint256 newEndTime = _extendTimer();

        emit Buy(msg.sender, roundId, 1, cost, newEndTime);
    }

    /// @notice Finalize the round and distribute prizes
    /// @dev Anyone can call this after the round expires
    function finalize() external nonReentrant {
        if (!roundActive) revert RoundNotActive();
        if (block.timestamp < endTime) revert RoundNotExpired();

        // Safety: This shouldn't happen with start-on-first-buy, but protect funds
        if (lastBuyer == address(0) || totalKeysThisRound == 0) {
            _startNewRound();
            return;
        }

        uint256 currentRoundId = roundId;
        address winner = lastBuyer;
        uint256 currentPot = pot;

        // Calculate payouts (50/30/10/10)
        uint256 winnerPayout = (currentPot * WINNER_BPS) / 10000;
        uint256 dividendsPayout = (currentPot * DIVIDENDS_BPS) / 10000;
        uint256 protocolFee = (currentPot * PROTOCOL_FEE_BPS) / 10000;
        uint256 seed = currentPot - winnerPayout - dividendsPayout - protocolFee;

        // Distribute end-of-round dividends via points-per-share
        if (totalKeysThisRound > 0) {
            pointsPerKey += (dividendsPayout * MAGNITUDE) / totalKeysThisRound;
        }

        // Snapshot pointsPerKey for this round
        roundPointsPerKey[currentRoundId] = pointsPerKey;

        // Store round result
        roundResults[currentRoundId] = RoundResult({
            winner: winner,
            potSize: currentPot,
            winnerPayout: winnerPayout,
            dividendsPayout: dividendsPayout,
            totalKeys: totalKeysThisRound,
            endTime: block.timestamp
        });

        // Set pot to seed amount for next round
        pot = seed;
        lastBuyer = address(0);
        roundActive = false;

        // Transfer winnings using call
        if (winnerPayout > 0 && winner != address(0)) {
            (bool winnerSuccess, ) = winner.call{value: winnerPayout}("");
            if (!winnerSuccess) revert TransferFailed();
        }

        // Transfer protocol fee
        if (protocolFee > 0) {
            (bool ownerSuccess, ) = owner.call{value: protocolFee}("");
            if (!ownerSuccess) revert TransferFailed();
        }

        emit RoundEnded(currentRoundId, winner, winnerPayout, dividendsPayout);

        // Start new round
        _startNewRound();
    }

    /// @notice Claim dividends from a completed round
    /// @param _roundId The round to claim dividends from
    function claimDividends(uint256 _roundId) external nonReentrant {
        if (_roundId == 0 || _roundId >= roundId) revert InvalidRound();

        Player storage player = players[_roundId][msg.sender];
        uint256 owed = _dividendsOf(_roundId, msg.sender);
        if (owed == 0) revert NoDividends();

        player.withdrawnDividends += owed;

        (bool success, ) = msg.sender.call{value: owed}("");
        if (!success) revert TransferFailed();

        emit DividendsClaimed(msg.sender, _roundId, owed);
    }

    /// @notice Claim dividends from all completed rounds
    /// @return totalClaimed Total amount claimed across all rounds
    function claimAllDividends() external nonReentrant returns (uint256 totalClaimed) {
        for (uint256 r = 1; r < roundId; r++) {
            uint256 owed = _dividendsOf(r, msg.sender);
            if (owed > 0) {
                players[r][msg.sender].withdrawnDividends += owed;
                totalClaimed += owed;
                emit DividendsClaimed(msg.sender, r, owed);
            }
        }
        if (totalClaimed == 0) revert NoDividends();

        (bool success, ) = msg.sender.call{value: totalClaimed}("");
        if (!success) revert TransferFailed();
    }

    /// @notice Emergency withdraw all funds (owner only)
    /// @dev Use only in case of critical bug - resets round state
    function emergencyWithdraw() external nonReentrant {
        if (msg.sender != owner) revert NotOwner();

        uint256 balance = address(this).balance;

        // Reset state
        pot = 0;
        lastBuyer = address(0);
        roundActive = false;
        totalKeysThisRound = 0;
        pointsPerKey = 0;

        // Transfer all funds to owner
        if (balance > 0) {
            (bool success, ) = owner.call{value: balance}("");
            if (!success) revert TransferFailed();
        }

        emit EmergencyWithdraw(owner, balance);

        // Start fresh round
        _startNewRound();
    }

    // ============ View Functions ============

    /// @notice Get the current price for the next key
    /// @return Current key price in wei
    function getCurrentKeyPrice() public view returns (uint256) {
        return BASE_PRICE + (totalKeysThisRound * PRICE_INCREMENT);
    }

    /// @notice Calculate the total cost to buy a number of keys
    /// @param numKeys Number of keys to buy
    /// @return Total cost in wei
    function calculateBuyCost(uint256 numKeys) public view returns (uint256) {
        if (numKeys == 0) return 0;
        uint256 firstPrice = getCurrentKeyPrice();
        uint256 lastPrice = firstPrice + ((numKeys - 1) * PRICE_INCREMENT);
        return (numKeys * (firstPrice + lastPrice)) / 2;
    }

    /// @notice Get a quote for buying keys
    /// @param numKeys Number of keys to buy
    /// @return cost Total cost in wei
    /// @return avgPrice Average price per key
    function getBuyQuote(uint256 numKeys) external view returns (uint256 cost, uint256 avgPrice) {
        cost = calculateBuyCost(numKeys);
        avgPrice = numKeys > 0 ? cost / numKeys : 0;
    }

    /// @notice Get the number of keys a player owns in the current round
    /// @param player Address to check
    /// @return Number of keys owned
    function getPlayerKeys(address player) external view returns (uint256) {
        return players[roundId][player].keys;
    }

    /// @notice Get the number of keys a player owns in a specific round
    /// @param player Address to check
    /// @param _roundId Round to check
    /// @return Number of keys owned
    function getPlayerKeysInRound(address player, uint256 _roundId) external view returns (uint256) {
        return players[_roundId][player].keys;
    }

    /// @notice Get the result of a completed round
    /// @param _roundId Round to query
    /// @return result The round result struct
    function getRoundResult(uint256 _roundId) external view returns (RoundResult memory result) {
        return roundResults[_roundId];
    }

    /// @notice Get claimable dividends for a player in a round
    /// @param player Address to check
    /// @param _roundId Round to check
    /// @return Claimable dividend amount in wei
    function getClaimableDividends(address player, uint256 _roundId) external view returns (uint256) {
        if (_roundId == 0 || _roundId >= roundId) return 0;
        return _dividendsOf(_roundId, player);
    }

    /// @notice Get the time remaining in the current round
    /// @return Time remaining in seconds, 0 if waiting or expired
    function getTimeRemaining() external view returns (uint256) {
        if (!roundActive) {
            return 0;
        }
        if (block.timestamp >= endTime) {
            return 0;
        }
        return endTime - block.timestamp;
    }

    /// @notice Get the current game state
    /// @return _roundId Current round ID
    /// @return _endTime End timestamp
    /// @return _pot Current pot size
    /// @return _lastBuyer Current last buyer
    /// @return _roundActive Whether round is active
    /// @return _totalKeys Total keys sold this round
    /// @return _currentKeyPrice Current price for next key
    function getGameState()
        external
        view
        returns (
            uint256 _roundId,
            uint256 _endTime,
            uint256 _pot,
            address _lastBuyer,
            bool _roundActive,
            uint256 _totalKeys,
            uint256 _currentKeyPrice
        )
    {
        return (roundId, endTime, pot, lastBuyer, roundActive, totalKeysThisRound, getCurrentKeyPrice());
    }

    /// @notice Get the latest N completed rounds
    /// @param count Number of rounds to fetch
    /// @return results Array of round results
    function getLatestRounds(uint256 count) external view returns (RoundResultFull[] memory results) {
        if (roundId <= 1) return new RoundResultFull[](0);

        uint256 numCompleted = roundId - 1;
        uint256 numToFetch = count < numCompleted ? count : numCompleted;

        results = new RoundResultFull[](numToFetch);

        for (uint256 i = 0; i < numToFetch; i++) {
            uint256 rid = roundId - 1 - i;
            RoundResult storage r = roundResults[rid];
            results[i] = RoundResultFull({
                roundId: rid,
                winner: r.winner,
                potSize: r.potSize,
                totalKeys: r.totalKeys,
                winnerPayout: r.winnerPayout,
                dividendsPayout: r.dividendsPayout,
                seedAmount: (r.potSize * SEED_BPS) / 10000
            });
        }
    }

    /// @notice Get a batch of round results starting from a specific round
    /// @param startRound First round to fetch
    /// @param count Number of rounds to fetch
    /// @return results Array of round results
    function getRoundResultsBatch(uint256 startRound, uint256 count) external view returns (RoundResultFull[] memory results) {
        if (startRound == 0 || startRound >= roundId) return new RoundResultFull[](0);

        uint256 available = roundId - startRound;
        uint256 numToFetch = count < available ? count : available;

        results = new RoundResultFull[](numToFetch);

        for (uint256 i = 0; i < numToFetch; i++) {
            uint256 rid = startRound + i;
            RoundResult storage r = roundResults[rid];
            results[i] = RoundResultFull({
                roundId: rid,
                winner: r.winner,
                potSize: r.potSize,
                totalKeys: r.totalKeys,
                winnerPayout: r.winnerPayout,
                dividendsPayout: r.dividendsPayout,
                seedAmount: (r.potSize * SEED_BPS) / 10000
            });
        }
    }

    /// @notice Get total unclaimed dividends for a player across all completed rounds
    /// @param player Address to check
    /// @return total Total unclaimed dividends in wei
    function totalUnclaimedDividends(address player) external view returns (uint256 total) {
        for (uint256 r = 1; r < roundId; r++) {
            total += _dividendsOf(r, player);
        }
    }

    /// @notice Get player info for a specific round
    /// @param _roundId Round to check
    /// @param player Address to check
    /// @return keys Number of keys owned
    /// @return pointsCorrection Points correction value
    /// @return withdrawnDividends Amount already withdrawn
    function getPlayerInfo(uint256 _roundId, address player) external view returns (
        uint256 keys,
        int256 pointsCorrection,
        uint256 withdrawnDividends
    ) {
        Player storage p = players[_roundId][player];
        return (p.keys, p.pointsCorrection, p.withdrawnDividends);
    }

    // ============ Internal Functions ============

    /// @dev Calculate dividends owed to a player for a specific round
    function _dividendsOf(uint256 _roundId, address addr) internal view returns (uint256) {
        Player storage p = players[_roundId][addr];
        if (p.keys == 0) return 0;

        // Use snapshot for completed rounds, live value for current
        uint256 ppk = _roundId < roundId ? roundPointsPerKey[_roundId] : pointsPerKey;
        int256 totalEarned = int256(ppk * p.keys) + p.pointsCorrection;
        if (totalEarned < 0) return 0;

        uint256 earned = uint256(totalEarned) / MAGNITUDE;
        if (earned <= p.withdrawnDividends) return 0;
        return earned - p.withdrawnDividends;
    }

    /// @dev Activate a waiting round (called on first buy)
    function _activateRound() internal {
        endTime = block.timestamp + MAX_TIME_REMAINING;
        roundActive = true;
        pointsPerKey = 0;

        emit RoundStarted(roundId, endTime);
    }

    /// @dev Extend the timer with flat extension (no grace period)
    /// @return newEndTime The new end time
    function _extendTimer() internal returns (uint256 newEndTime) {
        newEndTime = block.timestamp + TIME_EXTENSION;

        // Cap at max
        if (newEndTime > block.timestamp + MAX_TIME_REMAINING) {
            newEndTime = block.timestamp + MAX_TIME_REMAINING;
        }

        if (newEndTime > endTime) {
            endTime = newEndTime;
            emit TimerExtended(roundId, newEndTime);
        }

        return endTime;
    }

    /// @dev Prepare for next round (waiting state)
    function _startNewRound() internal {
        roundId++;
        roundActive = false;
        totalKeysThisRound = 0;
        endTime = 0;
        pointsPerKey = 0;

        emit RoundStarted(roundId, 0);
    }
}
