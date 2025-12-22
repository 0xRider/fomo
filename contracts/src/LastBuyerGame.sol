// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title LastBuyerGame
/// @notice A Fomo-style last-buyer-wins game on Base L2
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
    uint256 public constant BASE_KEY_PRICE = 0.001 ether;
    uint256 public constant TIME_EXTENSION = 10 minutes;
    uint256 public constant MAX_TIME_REMAINING = 1 hours;
    uint256 public constant GRACE_PERIOD = 1 minutes;
    uint256 public constant PROTOCOL_FEE_BPS = 1000; // 10% in basis points

    // ============ State Variables ============
    uint256 public roundId;
    uint256 public endTime;
    uint256 public pot;
    address public lastBuyer;
    address public owner;
    bool public roundActive;

    // ============ Events ============
    event Buy(address indexed buyer, uint256 roundId, uint256 newEndTime);
    event RoundEnded(uint256 indexed roundId, address winner, uint256 payout);
    event RoundStarted(uint256 indexed roundId, uint256 endTime);

    // ============ Errors ============
    error RoundNotActive();
    error RoundExpired();
    error IncorrectPayment();
    error RoundNotExpired();
    error TransferFailed();

    // ============ Constructor ============
    constructor(address _owner) {
        owner = _owner;
        _status = NOT_ENTERED;
        _startNewRound();
    }

    // ============ External Functions ============

    /// @notice Buy a key to become the last buyer
    /// @dev Extends the timer and adds to the pot
    function buy() external payable nonReentrant {
        if (!roundActive) revert RoundNotActive();
        if (block.timestamp >= endTime) revert RoundExpired();
        if (msg.value != BASE_KEY_PRICE) revert IncorrectPayment();

        // Add to pot
        pot += msg.value;

        // Update last buyer
        lastBuyer = msg.sender;

        // Calculate new end time
        uint256 timeRemaining = endTime - block.timestamp;
        uint256 newEndTime;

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

        emit Buy(msg.sender, roundId, newEndTime);
    }

    /// @notice Finalize the round and distribute prizes
    /// @dev Anyone can call this after the round expires
    function finalize() external nonReentrant {
        if (!roundActive) revert RoundNotActive();
        if (block.timestamp < endTime) revert RoundNotExpired();

        uint256 currentRoundId = roundId;
        address winner = lastBuyer;
        uint256 currentPot = pot;

        // Calculate payouts
        uint256 protocolFee = (currentPot * PROTOCOL_FEE_BPS) / 10000;
        uint256 winnerPayout = currentPot - protocolFee;

        // Reset state before transfers
        pot = 0;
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

        emit RoundEnded(currentRoundId, winner, winnerPayout);

        // Start new round
        _startNewRound();
    }

    // ============ View Functions ============

    /// @notice Get the time remaining in the current round
    /// @return Time remaining in seconds, 0 if expired
    function getTimeRemaining() external view returns (uint256) {
        if (!roundActive || block.timestamp >= endTime) {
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
    function getGameState()
        external
        view
        returns (
            uint256 _roundId,
            uint256 _endTime,
            uint256 _pot,
            address _lastBuyer,
            bool _roundActive
        )
    {
        return (roundId, endTime, pot, lastBuyer, roundActive);
    }

    // ============ Internal Functions ============

    /// @dev Start a new round
    function _startNewRound() internal {
        roundId++;
        endTime = block.timestamp + MAX_TIME_REMAINING;
        roundActive = true;

        emit RoundStarted(roundId, endTime);
    }
}
