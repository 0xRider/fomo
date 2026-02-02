// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title LastBuyerGame V2
/// @notice A Fomo-style last-buyer-wins game with bonding curve pricing and dividends
/// @dev Uses timestamp-based logic, no block number reliance
contract LastBuyerGame {
    // ============ Reentrancy Guard ============
    uint256 private constant NOT_ENTERED = 1;
    uint256 private constant ENTERED = 2;
    uint256 private _status;

    modifier nonReentrant() {
        require(_status != ENTERED, "ReentrancyGuard: reentrant call");
        _status = ENTERED;
        _;
        _status = NOT_ENTERED;
    }

    // ============ Constants ============
    uint256 public constant BASE_PRICE = 0.0005 ether;        // First key price
    uint256 public constant PRICE_INCREMENT = 0.00005 ether;  // +0.00005 per key sold
    uint256 public constant TIME_EXTENSION = 20 minutes;
    uint256 public constant MAX_TIME_REMAINING = 1 hours;
    uint256 public constant GRACE_PERIOD = 2 minutes;
    uint256 public constant WINNER_BPS = 5000;        // 50% to winner
    uint256 public constant DIVIDENDS_BPS = 3000;     // 30% to key holders
    uint256 public constant PROTOCOL_FEE_BPS = 1000;  // 10% to dev
    uint256 public constant SEED_BPS = 1000;          // 10% carried to next round

    // ============ Round Result Struct ============
    struct RoundResult {
        address winner;
        uint256 potSize;
        uint256 winnerPayout;
        uint256 dividendsPayout;
        uint256 totalKeys;
        uint256 endTime;
    }

    // ============ State Variables ============
    uint256 public roundId;
    uint256 public endTime;
    uint256 public pot;
    address public lastBuyer;
    address public owner;
    bool public roundActive;
    uint256 public totalKeysThisRound;

    // Per-player, per-round tracking
    mapping(address => mapping(uint256 => uint256)) public keysOwnedInRound;
    mapping(address => mapping(uint256 => bool)) public hasClaimedRound;

    // Round history
    mapping(uint256 => RoundResult) public roundResults;

    // ============ Events ============
    event Buy(address indexed buyer, uint256 roundId, uint256 numKeys, uint256 cost, uint256 newEndTime);
    event RoundEnded(uint256 indexed roundId, address winner, uint256 payout, uint256 dividendPool);
    event RoundStarted(uint256 indexed roundId, uint256 endTime);
    event DividendsClaimed(address indexed player, uint256 indexed roundId, uint256 amount);
    event EmergencyWithdraw(address indexed owner, uint256 amount);

    // ============ Errors ============
    error RoundNotActive();
    error RoundExpired();
    error IncorrectPayment();
    error RoundNotExpired();
    error TransferFailed();
    error NotOwner();
    error InvalidKeyAmount();
    error RoundNotEnded();
    error AlreadyClaimed();
    error NoKeysInRound();

    // ============ Constructor ============
    constructor(address _owner) {
        owner = _owner;
        _status = NOT_ENTERED;
        roundId = 1;
        roundActive = false;  // Waiting for first buyer

        emit RoundStarted(roundId, 0);  // endTime=0 signals waiting state
    }

    // ============ External Functions ============

    /// @notice Buy multiple keys using bonding curve pricing
    /// @param numKeys Number of keys to purchase
    function buy(uint256 numKeys) external payable nonReentrant {
        if (numKeys == 0) revert InvalidKeyAmount();

        // Start round if waiting for first buyer
        if (!roundActive) {
            _activateRound();
        }

        if (block.timestamp >= endTime) revert RoundExpired();

        // Calculate cost via bonding curve
        uint256 cost = calculateBuyCost(numKeys);
        if (msg.value != cost) revert IncorrectPayment();

        // Update state
        pot += msg.value;
        keysOwnedInRound[msg.sender][roundId] += numKeys;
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

        // Update state
        pot += msg.value;
        keysOwnedInRound[msg.sender][roundId] += 1;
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
            // No buyers somehow - roll everything to next round
            _startNewRound();
            // pot stays intact for next round
            return;
        }

        uint256 currentRoundId = roundId;
        address winner = lastBuyer;
        uint256 currentPot = pot;

        // Calculate payouts with new structure (50/30/10/10)
        uint256 winnerPayout = (currentPot * WINNER_BPS) / 10000;
        uint256 dividendsPayout = (currentPot * DIVIDENDS_BPS) / 10000;
        uint256 protocolFee = (currentPot * PROTOCOL_FEE_BPS) / 10000;
        uint256 seed = currentPot - winnerPayout - dividendsPayout - protocolFee;

        // Store round result (dividends stay in contract for claims)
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
        if (_roundId >= roundId) revert RoundNotEnded();
        if (hasClaimedRound[msg.sender][_roundId]) revert AlreadyClaimed();

        uint256 playerKeys = keysOwnedInRound[msg.sender][_roundId];
        if (playerKeys == 0) revert NoKeysInRound();

        RoundResult storage result = roundResults[_roundId];
        uint256 share = (result.dividendsPayout * playerKeys) / result.totalKeys;

        hasClaimedRound[msg.sender][_roundId] = true;

        if (share > 0) {
            (bool success, ) = msg.sender.call{value: share}("");
            if (!success) revert TransferFailed();
        }

        emit DividendsClaimed(msg.sender, _roundId, share);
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
        return keysOwnedInRound[player][roundId];
    }

    /// @notice Get the number of keys a player owns in a specific round
    /// @param player Address to check
    /// @param _roundId Round to check
    /// @return Number of keys owned
    function getPlayerKeysInRound(address player, uint256 _roundId) external view returns (uint256) {
        return keysOwnedInRound[player][_roundId];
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
        if (_roundId >= roundId || hasClaimedRound[player][_roundId]) return 0;
        uint256 playerKeys = keysOwnedInRound[player][_roundId];
        if (playerKeys == 0) return 0;
        return (roundResults[_roundId].dividendsPayout * playerKeys) / roundResults[_roundId].totalKeys;
    }

    /// @notice Get the time remaining in the current round
    /// @return Time remaining in seconds, 0 if waiting or expired
    function getTimeRemaining() external view returns (uint256) {
        if (!roundActive) {
            return 0;  // Waiting for first buyer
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

    // ============ Internal Functions ============

    /// @dev Activate a waiting round (called on first buy)
    function _activateRound() internal {
        endTime = block.timestamp + MAX_TIME_REMAINING;
        roundActive = true;

        emit RoundStarted(roundId, endTime);
    }

    /// @dev Extend the timer based on current state
    /// @return newEndTime The new end time
    function _extendTimer() internal returns (uint256 newEndTime) {
        // Calculate new end time
        uint256 timeRemaining = endTime - block.timestamp;

        if (timeRemaining < GRACE_PERIOD) {
            // If less than grace period remaining, set to grace period from now
            newEndTime = block.timestamp + GRACE_PERIOD;
        } else {
            // Otherwise extend by TIME_EXTENSION
            newEndTime = endTime + TIME_EXTENSION;
        }

        // Cap at MAX_TIME_REMAINING from now
        uint256 maxEndTime = block.timestamp + MAX_TIME_REMAINING;
        if (newEndTime > maxEndTime) {
            newEndTime = maxEndTime;
        }

        endTime = newEndTime;
        return newEndTime;
    }

    /// @dev Prepare for next round (waiting state)
    function _startNewRound() internal {
        roundId++;
        roundActive = false;  // Wait for first buyer
        totalKeysThisRound = 0;
        endTime = 0;  // Reset - will be set on first buy

        emit RoundStarted(roundId, 0);  // endTime=0 signals waiting
    }
}
