// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test, console, Vm} from "forge-std/Test.sol";
import {LastBuyerGame} from "../src/LastBuyerGame.sol";

contract LastBuyerGameTest is Test {
    LastBuyerGame public game;
    address public owner;
    address public player1;
    address public player2;
    address public player3;

    uint256 constant BASE_PRICE = 0.0005 ether;
    uint256 constant PRICE_INCREMENT = 0.00005 ether;
    uint256 constant TIME_EXTENSION = 20 minutes;
    uint256 constant MAX_TIME = 1 hours;
    uint256 constant GRACE_PERIOD = 2 minutes;

    event Buy(address indexed buyer, uint256 roundId, uint256 numKeys, uint256 cost, uint256 newEndTime);
    event RoundEnded(uint256 indexed roundId, address winner, uint256 payout, uint256 dividendPool);
    event RoundStarted(uint256 indexed roundId, uint256 endTime);
    event DividendsClaimed(address indexed player, uint256 indexed roundId, uint256 amount);
    event EmergencyWithdraw(address indexed owner, uint256 amount);

    function setUp() public {
        owner = makeAddr("owner");
        player1 = makeAddr("player1");
        player2 = makeAddr("player2");
        player3 = makeAddr("player3");

        vm.deal(player1, 100 ether);
        vm.deal(player2, 100 ether);
        vm.deal(player3, 100 ether);

        game = new LastBuyerGame(owner);
    }

    // ============ Initial State Tests ============

    function test_InitialState() public view {
        assertEq(game.roundId(), 1);
        assertEq(game.pot(), 0);
        assertEq(game.lastBuyer(), address(0));
        assertEq(game.owner(), owner);
        assertFalse(game.roundActive());  // Waiting for first buyer
        assertEq(game.endTime(), 0);  // Not set until first buy
        assertEq(game.totalKeysThisRound(), 0);
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE);
    }

    // ============ Bonding Curve Tests ============

    function test_BondingCurve_FirstKeyPrice() public view {
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE);
    }

    function test_BondingCurve_PriceIncreasesAfterBuy() public {
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        assertEq(game.getCurrentKeyPrice(), BASE_PRICE + PRICE_INCREMENT);
    }

    function test_BondingCurve_PriceAfter10Keys() public {
        // Buy 10 keys one at a time
        for (uint i = 0; i < 10; i++) {
            uint256 cost = game.getCurrentKeyPrice();
            vm.prank(player1);
            game.buy{value: cost}();
        }

        // Price after 10 keys sold: BASE_PRICE + 10 * PRICE_INCREMENT
        // 0.0005 + 10 * 0.00005 = 0.001 ether
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE + (10 * PRICE_INCREMENT));
    }

    function test_CalculateBuyCost_SingleKey() public view {
        uint256 cost = game.calculateBuyCost(1);
        assertEq(cost, BASE_PRICE);
    }

    function test_CalculateBuyCost_MultipleKeys() public view {
        // For 3 keys starting at 0:
        // Key 1: 0.0005
        // Key 2: 0.00055
        // Key 3: 0.0006
        // Total = 0.00165 ether
        uint256 cost = game.calculateBuyCost(3);
        uint256 firstPrice = BASE_PRICE;
        uint256 lastPrice = BASE_PRICE + (2 * PRICE_INCREMENT);
        uint256 expected = (3 * (firstPrice + lastPrice)) / 2;
        assertEq(cost, expected);
    }

    function test_CalculateBuyCost_AfterSomeKeysSold() public {
        // Buy 5 keys first
        uint256 initialCost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: initialCost}(5);

        // Now calculate cost for 3 more keys
        // Current price: BASE_PRICE + 5 * PRICE_INCREMENT = 0.00075
        // Key 6: 0.00075
        // Key 7: 0.0008
        // Key 8: 0.00085
        uint256 cost = game.calculateBuyCost(3);
        uint256 firstPrice = BASE_PRICE + (5 * PRICE_INCREMENT);
        uint256 lastPrice = firstPrice + (2 * PRICE_INCREMENT);
        uint256 expected = (3 * (firstPrice + lastPrice)) / 2;
        assertEq(cost, expected);
    }

    function test_GetBuyQuote() public view {
        (uint256 cost, uint256 avgPrice) = game.getBuyQuote(10);

        // First key: 0.0005, Last key: 0.00095
        // Total: 10 * (0.0005 + 0.00095) / 2 = 0.00725
        uint256 expectedCost = game.calculateBuyCost(10);
        assertEq(cost, expectedCost);
        assertEq(avgPrice, cost / 10);
    }

    // ============ Multi-Key Purchase Tests ============

    function test_BuyMultipleKeys_Success() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        assertEq(game.pot(), cost);
        assertEq(game.lastBuyer(), player1);
        assertEq(game.totalKeysThisRound(), 5);
        assertEq(game.getPlayerKeys(player1), 5);
    }

    function test_BuyMultipleKeys_EmitsEvent() public {
        uint256 cost = game.calculateBuyCost(3);
        uint256 expectedEndTime = block.timestamp + MAX_TIME; // Capped

        vm.expectEmit(true, false, false, true);
        emit Buy(player1, 1, 3, cost, expectedEndTime);

        vm.prank(player1);
        game.buy{value: cost}(3);
    }

    function test_BuyMultipleKeys_ZeroReverts() public {
        vm.expectRevert(LastBuyerGame.InvalidKeyAmount.selector);
        vm.prank(player1);
        game.buy{value: 0}(0);
    }

    function test_BuyMultipleKeys_IncorrectPayment() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.expectRevert(LastBuyerGame.IncorrectPayment.selector);
        vm.prank(player1);
        game.buy{value: cost - 1}(5);
    }

    // ============ Single Key Purchase Tests (Backward Compatibility) ============

    function test_BuySingleKey_Success() public {
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        assertEq(game.pot(), cost);
        assertEq(game.lastBuyer(), player1);
        assertEq(game.totalKeysThisRound(), 1);
    }

    function test_BuySingleKey_PriceUpdates() public {
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        uint256 cost2 = game.getCurrentKeyPrice();
        assertEq(cost2, cost1 + PRICE_INCREMENT);

        vm.prank(player2);
        game.buy{value: cost2}();

        assertEq(game.getCurrentKeyPrice(), cost2 + PRICE_INCREMENT);
    }

    function test_BuySingleKey_IncorrectPayment() public {
        vm.expectRevert(LastBuyerGame.IncorrectPayment.selector);
        vm.prank(player1);
        game.buy{value: BASE_PRICE - 1}();
    }

    function test_Buy_RevertsWhenExpired() public {
        // First buy to activate round
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        // Get next price before warping
        uint256 nextCost = game.getCurrentKeyPrice();

        vm.warp(game.endTime() + 1);

        vm.expectRevert(LastBuyerGame.RoundExpired.selector);
        vm.prank(player1);
        game.buy{value: nextCost}();
    }

    // ============ Timer Extension Tests ============

    function test_TimerExtension_Standard() public {
        // First buy activates round
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        uint256 initialEndTime = game.endTime();

        vm.warp(block.timestamp + 60);

        uint256 buyTime = block.timestamp;
        uint256 cost2 = game.getCurrentKeyPrice();

        vm.prank(player1);
        game.buy{value: cost2}();

        uint256 extendedTime = initialEndTime + TIME_EXTENSION;
        uint256 cappedTime = buyTime + MAX_TIME;
        uint256 expectedEndTime = extendedTime < cappedTime ? extendedTime : cappedTime;

        assertEq(game.endTime(), expectedEndTime);
    }

    function test_TimerExtension_Cap() public {
        for (uint i = 0; i < 20; i++) {
            uint256 cost = game.getCurrentKeyPrice();
            vm.prank(player1);
            game.buy{value: cost}();
        }

        assertLe(game.endTime(), block.timestamp + MAX_TIME);
    }

    function test_TimerExtension_GracePeriod() public {
        // First buy to activate round
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        vm.warp(game.endTime() - 30);
        uint256 buyTime = block.timestamp;
        uint256 cost = game.getCurrentKeyPrice();

        vm.prank(player1);
        game.buy{value: cost}();

        assertEq(game.endTime(), buyTime + GRACE_PERIOD);
    }

    // ============ Finalize Tests ============

    function test_Finalize_Success() public {
        // Player buys
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        vm.warp(game.endTime() + 1);

        uint256 player1BalanceBefore = player1.balance;
        uint256 ownerBalanceBefore = owner.balance;

        vm.prank(player2);
        game.finalize();

        // Check payouts (50% winner, 10% protocol, 30% dividends, 10% seed)
        uint256 expectedWinnerPayout = (cost * 50) / 100;
        uint256 expectedOwnerPayout = (cost * 10) / 100;

        assertEq(player1.balance, player1BalanceBefore + expectedWinnerPayout);
        assertEq(owner.balance, ownerBalanceBefore + expectedOwnerPayout);
    }

    function test_Finalize_EmitsEvent() public {
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        vm.warp(game.endTime() + 1);

        uint256 expectedPayout = (cost * 50) / 100;
        uint256 expectedDividends = (cost * 30) / 100;

        vm.expectEmit(true, false, false, true);
        emit RoundEnded(1, player1, expectedPayout, expectedDividends);

        game.finalize();
    }

    function test_Finalize_RevertsBeforeExpiry() public {
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        vm.expectRevert(LastBuyerGame.RoundNotExpired.selector);
        game.finalize();
    }

    function test_Finalize_CorrectPayoutMath() public {
        // Multiple players buy multiple keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        uint256 cost3 = game.calculateBuyCost(5);
        vm.prank(player3);
        game.buy{value: cost3}(5);

        uint256 totalPot = cost1 + cost2 + cost3;
        uint256 expectedWinnerPayout = (totalPot * 50) / 100;
        uint256 expectedOwnerPayout = (totalPot * 10) / 100;

        vm.warp(game.endTime() + 1);

        uint256 player3BalanceBefore = player3.balance;
        uint256 ownerBalanceBefore = owner.balance;

        game.finalize();

        assertEq(player3.balance, player3BalanceBefore + expectedWinnerPayout);
        assertEq(owner.balance, ownerBalanceBefore + expectedOwnerPayout);
    }

    function test_Finalize_StoresRoundResult() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);
        game.finalize();

        LastBuyerGame.RoundResult memory result = game.getRoundResult(1);
        assertEq(result.winner, player1);
        assertEq(result.potSize, cost);
        assertEq(result.winnerPayout, (cost * 50) / 100);
        assertEq(result.dividendsPayout, (cost * 30) / 100);
        assertEq(result.totalKeys, 5);
    }

    // ============ Dividend Tests ============

    function test_Dividends_ClaimSuccess() public {
        // Player1 buys 3 keys, Player2 buys 2 keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        uint256 totalPot = cost1 + cost2;
        uint256 dividendPool = (totalPot * 30) / 100;

        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player1 should get 3/5 of dividend pool
        uint256 player1Expected = (dividendPool * 3) / 5;
        uint256 player1BalanceBefore = player1.balance;

        vm.prank(player1);
        game.claimDividends(1);

        assertEq(player1.balance, player1BalanceBefore + player1Expected);
    }

    function test_Dividends_MultiplePlayersCanClaim() public {
        // Player1: 3 keys, Player2: 2 keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        uint256 totalPot = cost1 + cost2;
        uint256 dividendPool = (totalPot * 30) / 100;

        vm.warp(game.endTime() + 1);
        game.finalize();

        // Both players claim
        uint256 player1BalanceBefore = player1.balance;
        uint256 player2BalanceBefore = player2.balance;

        vm.prank(player1);
        game.claimDividends(1);

        vm.prank(player2);
        game.claimDividends(1);

        uint256 player1Expected = (dividendPool * 3) / 5;
        uint256 player2Expected = (dividendPool * 2) / 5;

        assertEq(player1.balance, player1BalanceBefore + player1Expected);
        assertEq(player2.balance, player2BalanceBefore + player2Expected);
    }

    function test_Dividends_CannotClaimTwice() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.warp(game.endTime() + 1);
        game.finalize();

        vm.prank(player1);
        game.claimDividends(1);

        vm.expectRevert(LastBuyerGame.AlreadyClaimed.selector);
        vm.prank(player1);
        game.claimDividends(1);
    }

    function test_Dividends_CannotClaimWithNoKeys() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.warp(game.endTime() + 1);
        game.finalize();

        vm.expectRevert(LastBuyerGame.NoKeysInRound.selector);
        vm.prank(player2);
        game.claimDividends(1);
    }

    function test_Dividends_CannotClaimForActiveRound() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.expectRevert(LastBuyerGame.RoundNotEnded.selector);
        vm.prank(player1);
        game.claimDividends(1);
    }

    function test_Dividends_EmitsEvent() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 dividendPool = (cost * 30) / 100;

        vm.expectEmit(true, true, false, true);
        emit DividendsClaimed(player1, 1, dividendPool);

        vm.prank(player1);
        game.claimDividends(1);
    }

    function test_GetClaimableDividends() public {
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        uint256 totalPot = cost1 + cost2;
        uint256 dividendPool = (totalPot * 30) / 100;

        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 player1Claimable = game.getClaimableDividends(player1, 1);
        uint256 player2Claimable = game.getClaimableDividends(player2, 1);

        assertEq(player1Claimable, (dividendPool * 3) / 5);
        assertEq(player2Claimable, (dividendPool * 2) / 5);
    }

    function test_GetClaimableDividends_ReturnsZeroAfterClaim() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);
        game.finalize();

        vm.prank(player1);
        game.claimDividends(1);

        assertEq(game.getClaimableDividends(player1, 1), 0);
    }

    // ============ Round History Tests ============

    function test_RoundHistory_Stored() public {
        uint256 cost = game.calculateBuyCost(10);
        vm.prank(player1);
        game.buy{value: cost}(10);

        vm.warp(game.endTime() + 1);
        uint256 finalizeTime = block.timestamp;
        game.finalize();

        LastBuyerGame.RoundResult memory result = game.getRoundResult(1);
        assertEq(result.winner, player1);
        assertEq(result.potSize, cost);
        assertEq(result.winnerPayout, (cost * 50) / 100);
        assertEq(result.dividendsPayout, (cost * 30) / 100);
        assertEq(result.totalKeys, 10);
        assertEq(result.endTime, finalizeTime);
    }

    function test_RoundHistory_MultipleRounds() public {
        // Round 1
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Round 2
        uint256 cost2 = game.calculateBuyCost(10);
        vm.prank(player2);
        game.buy{value: cost2}(10);
        vm.warp(game.endTime() + 1);
        game.finalize();

        LastBuyerGame.RoundResult memory result1 = game.getRoundResult(1);
        LastBuyerGame.RoundResult memory result2 = game.getRoundResult(2);

        assertEq(result1.winner, player1);
        assertEq(result1.totalKeys, 5);

        assertEq(result2.winner, player2);
        assertEq(result2.totalKeys, 10);
    }

    // ============ Player Keys Tracking Tests ============

    function test_GetPlayerKeys() public {
        uint256 cost = game.calculateBuyCost(7);
        vm.prank(player1);
        game.buy{value: cost}(7);

        assertEq(game.getPlayerKeys(player1), 7);
        assertEq(game.getPlayerKeys(player2), 0);
    }

    function test_GetPlayerKeysInRound() public {
        // Round 1: player1 buys 5 keys
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Round 2: player1 buys 3 keys
        uint256 cost2 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost2}(3);

        assertEq(game.getPlayerKeysInRound(player1, 1), 5);
        assertEq(game.getPlayerKeysInRound(player1, 2), 3);
    }

    // ============ Multiple Rounds Tests ============

    function test_MultipleRounds() public {
        // Round 1
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();
        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.roundId(), 2);
        assertFalse(game.roundActive());  // Waiting for first buyer
        assertEq(game.totalKeysThisRound(), 0);
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE); // Price resets

        // Round 2 - first buy activates round
        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player2);
        game.buy{value: cost2}();
        assertTrue(game.roundActive());  // Now active
        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.roundId(), 3);
    }

    function test_NewRoundResetsState() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.lastBuyer(), address(0));
        assertEq(game.totalKeysThisRound(), 0);
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE);
        assertFalse(game.roundActive());  // Waiting for first buyer
    }

    // ============ Edge Cases ============

    function test_FinalizeWithNoBuys_RevertsWhenNotActive() public {
        // With start-on-first-buy, round is not active until someone buys
        // So finalize should revert with RoundNotActive
        vm.expectRevert(LastBuyerGame.RoundNotActive.selector);
        game.finalize();
    }

    function test_GetTimeRemaining() public {
        // Before first buy, time remaining is 0 (waiting state)
        uint256 remaining = game.getTimeRemaining();
        assertEq(remaining, 0);

        // First buy activates round
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        remaining = game.getTimeRemaining();
        assertEq(remaining, MAX_TIME);

        vm.warp(block.timestamp + 100);
        remaining = game.getTimeRemaining();
        assertEq(remaining, MAX_TIME - 100);

        vm.warp(game.endTime() + 1);
        remaining = game.getTimeRemaining();
        assertEq(remaining, 0);
    }

    function test_GetGameState() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        (
            uint256 roundId,
            uint256 endTime,
            uint256 pot,
            address lastBuyer,
            bool roundActive,
            uint256 totalKeys,
            uint256 currentKeyPrice
        ) = game.getGameState();

        assertEq(roundId, 1);
        assertGt(endTime, block.timestamp);
        assertEq(pot, cost);
        assertEq(lastBuyer, player1);
        assertTrue(roundActive);
        assertEq(totalKeys, 3);
        assertEq(currentKeyPrice, BASE_PRICE + (3 * PRICE_INCREMENT));
    }

    // ============ Emergency Withdraw Tests ============

    function test_EmergencyWithdraw_Success() public {
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        uint256 totalPot = cost1 + cost2;
        uint256 ownerBalanceBefore = owner.balance;

        vm.prank(owner);
        game.emergencyWithdraw();

        assertEq(owner.balance, ownerBalanceBefore + totalPot);
        assertEq(game.pot(), 0);
        assertEq(game.lastBuyer(), address(0));
        assertEq(game.totalKeysThisRound(), 0);
        assertEq(game.roundId(), 2);
        assertFalse(game.roundActive());  // Waiting for first buyer
    }

    function test_EmergencyWithdraw_OnlyOwner() public {
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        vm.prank(player1);
        vm.expectRevert(LastBuyerGame.NotOwner.selector);
        game.emergencyWithdraw();
    }

    function test_EmergencyWithdraw_EmitsEvent() public {
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        vm.prank(owner);
        vm.expectEmit(true, false, false, true);
        emit EmergencyWithdraw(owner, cost);
        game.emergencyWithdraw();
    }

    // ============ Fuzz Tests ============

    function testFuzz_BondingCurve_CostIncreases(uint8 numKeys) public view {
        vm.assume(numKeys > 0 && numKeys < 100);

        uint256 cost1 = game.calculateBuyCost(numKeys);
        // Simulate buying numKeys by calculating cost for next batch
        uint256 firstPrice = BASE_PRICE + (uint256(numKeys) * PRICE_INCREMENT);
        uint256 lastPrice = firstPrice + ((uint256(numKeys) - 1) * PRICE_INCREMENT);
        uint256 cost2 = (uint256(numKeys) * (firstPrice + lastPrice)) / 2;

        assertGt(cost2, cost1);
    }

    function testFuzz_Buy_MultipleTimesNeverExceedsMax(uint8 numBuys) public {
        vm.assume(numBuys > 0 && numBuys < 50);

        for (uint i = 0; i < numBuys; i++) {
            // Skip if round is active and expired
            if (game.roundActive() && block.timestamp >= game.endTime()) break;

            uint256 cost = game.getCurrentKeyPrice();
            vm.prank(player1);
            game.buy{value: cost}();
        }

        // After at least one buy, round should be active
        if (game.roundActive()) {
            assertLe(game.endTime() - block.timestamp, MAX_TIME);
        }
    }

    // ============ Integration Tests ============

    function test_FullRoundCycle() public {
        // Player1 buys 5 keys (first buy activates round)
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        assertTrue(game.roundActive());  // Round now active

        // Player2 buys 3 keys
        uint256 cost2 = game.calculateBuyCost(3);
        vm.prank(player2);
        game.buy{value: cost2}(3);

        // Player3 buys 2 keys (will be winner)
        uint256 cost3 = game.calculateBuyCost(2);
        vm.prank(player3);
        game.buy{value: cost3}(2);

        uint256 totalPot = cost1 + cost2 + cost3;
        uint256 dividendPool = (totalPot * 30) / 100;

        // End round
        vm.warp(game.endTime() + 1);
        uint256 player3BalanceBefore = player3.balance;
        game.finalize();

        // Winner (player3) gets 50%
        assertEq(player3.balance, player3BalanceBefore + (totalPot * 50) / 100);

        // Players claim dividends
        uint256 player1Dividends = (dividendPool * 5) / 10;
        uint256 player2Dividends = (dividendPool * 3) / 10;
        uint256 player3Dividends = (dividendPool * 2) / 10;

        uint256 player1BalanceBefore = player1.balance;
        vm.prank(player1);
        game.claimDividends(1);
        assertEq(player1.balance, player1BalanceBefore + player1Dividends);

        uint256 player2BalanceBefore = player2.balance;
        vm.prank(player2);
        game.claimDividends(1);
        assertEq(player2.balance, player2BalanceBefore + player2Dividends);

        uint256 player3BalanceBefore2 = player3.balance;
        vm.prank(player3);
        game.claimDividends(1);
        assertEq(player3.balance, player3BalanceBefore2 + player3Dividends);

        // New round in waiting state
        assertEq(game.roundId(), 2);
        assertFalse(game.roundActive());  // Waiting for first buyer
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE);
    }

    function test_ClaimDividendsFromMultipleRounds() public {
        // Round 1: player1 buys all keys
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Round 2: player1 buys all keys again
        // Note: pot includes seed from round 1
        uint256 potBeforeRound2 = game.pot();
        uint256 cost2 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost2}(3);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player1 can claim from both rounds
        uint256 round1Dividends = (cost1 * 30) / 100;
        // Round 2 pot includes seed from round 1
        uint256 round2Pot = potBeforeRound2 + cost2;
        uint256 round2Dividends = (round2Pot * 30) / 100;

        uint256 balanceBefore = player1.balance;

        vm.prank(player1);
        game.claimDividends(1);

        vm.prank(player1);
        game.claimDividends(2);

        assertEq(player1.balance, balanceBefore + round1Dividends + round2Dividends);
    }

    // ============ Start-on-First-Buy Tests ============

    function test_RoundStartsInWaitingState() public view {
        assertFalse(game.roundActive());
        assertEq(game.endTime(), 0);
        assertEq(game.getTimeRemaining(), 0);
    }

    function test_FirstBuyActivatesRound() public {
        assertFalse(game.roundActive());

        uint256 cost = game.getCurrentKeyPrice();
        uint256 buyTime = block.timestamp;

        vm.prank(player1);
        game.buy{value: cost}();

        assertTrue(game.roundActive());
        assertEq(game.endTime(), buyTime + MAX_TIME);
        assertEq(game.getTimeRemaining(), MAX_TIME);
    }

    function test_FirstBuyActivatesRound_MultiKey() public {
        assertFalse(game.roundActive());

        uint256 cost = game.calculateBuyCost(5);
        uint256 buyTime = block.timestamp;

        vm.prank(player1);
        game.buy{value: cost}(5);

        assertTrue(game.roundActive());
        assertEq(game.endTime(), buyTime + MAX_TIME);
        assertEq(game.totalKeysThisRound(), 5);
    }

    function test_FirstBuyEmitsRoundStartedWithEndTime() public {
        uint256 expectedEndTime = block.timestamp + MAX_TIME;

        vm.expectEmit(true, false, false, true);
        emit RoundStarted(1, expectedEndTime);

        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();
    }

    function test_FinalizeTransitionsToWaitingState() public {
        // First buy activates round
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        assertTrue(game.roundActive());

        // End round
        vm.warp(game.endTime() + 1);
        game.finalize();

        // New round should be in waiting state
        assertEq(game.roundId(), 2);
        assertFalse(game.roundActive());
        assertEq(game.endTime(), 0);
    }

    function test_PotCarriesOverBetweenRounds() public {
        // First buy activates round
        uint256 cost = game.calculateBuyCost(10);
        vm.prank(player1);
        game.buy{value: cost}(10);

        // Calculate expected seed (10% of pot)
        uint256 expectedSeed = (cost * 10) / 100;

        // End round
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Pot should contain seed
        assertEq(game.pot(), expectedSeed);

        // Next buy should work and add to pot
        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player2);
        game.buy{value: cost2}();

        assertEq(game.pot(), expectedSeed + cost2);
    }

    function test_CannotFinalizeWhenWaiting() public {
        // Round starts in waiting state
        assertFalse(game.roundActive());

        vm.expectRevert(LastBuyerGame.RoundNotActive.selector);
        game.finalize();
    }

    function test_WaitingStateDoesNotExpire() public {
        // Warp far into the future
        vm.warp(block.timestamp + 365 days);

        // Should still be able to buy (first buy)
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        assertTrue(game.roundActive());
        assertEq(game.lastBuyer(), player1);
    }

    function test_MultipleRoundsWithWaitingState() public {
        // Round 1
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();
        assertTrue(game.roundActive());

        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.roundId(), 2);
        assertFalse(game.roundActive());

        // Round 2
        vm.warp(block.timestamp + 1 days);  // Wait some time
        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player2);
        game.buy{value: cost2}();
        assertTrue(game.roundActive());

        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.roundId(), 3);
        assertFalse(game.roundActive());

        // Round 3
        uint256 cost3 = game.getCurrentKeyPrice();
        vm.prank(player3);
        game.buy{value: cost3}();
        assertTrue(game.roundActive());
    }

    function test_GetGameState_WaitingState() public view {
        (
            uint256 _roundId,
            uint256 _endTime,
            uint256 _pot,
            address _lastBuyer,
            bool _roundActive,
            uint256 _totalKeys,
            uint256 _currentKeyPrice
        ) = game.getGameState();

        assertEq(_roundId, 1);
        assertEq(_endTime, 0);  // Not set
        assertEq(_pot, 0);
        assertEq(_lastBuyer, address(0));
        assertFalse(_roundActive);  // Waiting
        assertEq(_totalKeys, 0);
        assertEq(_currentKeyPrice, BASE_PRICE);
    }
}
