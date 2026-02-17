// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test, console, Vm} from "forge-std/Test.sol";
import {FomoGame} from "../src/FomoGame.sol";

contract FomoGameTest is Test {
    FomoGame public game;
    address public dev;
    address public player1;
    address public player2;
    address public player3;

    uint256 constant BASE_PRICE = 0.0005 ether;
    uint256 constant PRICE_INCREMENT = 0.00005 ether;
    uint256 constant ANTI_SNIPE_THRESHOLD = 5 minutes;
    uint256 constant ANTI_SNIPE_EXTENSION = 5 minutes;
    uint256 constant MAX_TIME = 1 hours;
    uint256 constant MAX_KEYS_PER_BUY = 1000;
    uint256 constant BUY_DIVIDENDS_BPS = 2500; // 25%

    event Buy(address indexed buyer, uint256 indexed roundId, uint256 numKeys, uint256 cost, uint256 newEndTime);
    event RoundEnded(uint256 indexed roundId, address winner, uint256 payout, uint256 dividendPool);
    event RoundStarted(uint256 indexed roundId, uint256 endTime);
    event DividendsClaimed(address indexed player, uint256 indexed roundId, uint256 amount);
    event TimerExtended(uint256 indexed roundId, uint256 newEndTime);
    event PendingWithdrawalCredited(address indexed recipient, uint256 amount);
    event DevUpdated(address indexed oldDev, address indexed newDev);

    function setUp() public {
        dev = makeAddr("dev");
        player1 = makeAddr("player1");
        player2 = makeAddr("player2");
        player3 = makeAddr("player3");

        vm.deal(player1, 100 ether);
        vm.deal(player2, 100 ether);
        vm.deal(player3, 100 ether);

        game = new FomoGame(dev);
    }

    // ============ Initial State Tests ============

    function test_InitialState() public view {
        assertEq(game.roundId(), 1);
        assertEq(game.pot(), 0);
        assertEq(game.lastBuyer(), address(0));
        assertEq(game.dev(), dev);
        assertFalse(game.roundActive());
        assertEq(game.endTime(), 0);
        assertEq(game.totalKeysThisRound(), 0);
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE);
    }

    function test_Constructor_RevertsWithZeroAddress() public {
        vm.expectRevert(FomoGame.InvalidAddress.selector);
        new FomoGame(address(0));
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
        uint256 cost = game.calculateBuyCost(3);
        uint256 firstPrice = BASE_PRICE + (5 * PRICE_INCREMENT);
        uint256 lastPrice = firstPrice + (2 * PRICE_INCREMENT);
        uint256 expected = (3 * (firstPrice + lastPrice)) / 2;
        assertEq(cost, expected);
    }

    function test_GetBuyQuote() public view {
        (uint256 cost, uint256 avgPrice) = game.getBuyQuote(10);

        uint256 expectedCost = game.calculateBuyCost(10);
        assertEq(cost, expectedCost);
        assertEq(avgPrice, cost / 10);
    }

    // ============ Multi-Key Purchase Tests ============

    function test_BuyMultipleKeys_Success() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        // First buy: no dividends distributed, all goes to pot
        assertEq(game.pot(), cost);
        assertEq(game.lastBuyer(), player1);
        assertEq(game.totalKeysThisRound(), 5);
        assertEq(game.getPlayerKeys(player1), 5);
    }

    function test_BuyMultipleKeys_PerBuyDividends() public {
        // Player1 buys 5 keys first
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);

        // First buy: all goes to pot
        assertEq(game.pot(), cost1);

        // Player2 buys 5 keys - 25% goes to existing holders
        uint256 cost2 = game.calculateBuyCost(5);
        uint256 dividendAmount = (cost2 * BUY_DIVIDENDS_BPS) / 10000;
        uint256 potIncrease = cost2 - dividendAmount;

        vm.prank(player2);
        game.buy{value: cost2}(5);

        // Pot should have original + 75% of second buy
        assertEq(game.pot(), cost1 + potIncrease);
    }

    function test_BuyMultipleKeys_ZeroReverts() public {
        vm.expectRevert(FomoGame.InvalidKeyAmount.selector);
        vm.prank(player1);
        game.buy{value: 0}(0);
    }

    function test_BuyMultipleKeys_ExceedsMaxReverts() public {
        vm.expectRevert(FomoGame.InvalidKeyAmount.selector);
        vm.prank(player1);
        game.buy{value: 0}(MAX_KEYS_PER_BUY + 1);
    }

    function test_BuyMultipleKeys_MaxAllowed() public {
        uint256 cost = game.calculateBuyCost(MAX_KEYS_PER_BUY);
        vm.prank(player1);
        game.buy{value: cost}(MAX_KEYS_PER_BUY);

        assertEq(game.totalKeysThisRound(), MAX_KEYS_PER_BUY);
    }

    function test_BuyMultipleKeys_IncorrectPayment() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.expectRevert(FomoGame.IncorrectPayment.selector);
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
        vm.expectRevert(FomoGame.IncorrectPayment.selector);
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

        vm.expectRevert(FomoGame.RoundExpired.selector);
        vm.prank(player1);
        game.buy{value: nextCost}();
    }

    // ============ Timer Extension Tests (Anti-Snipe) ============

    function test_TimerExtension_OnlyWhenBelowThreshold() public {
        // First buy activates round (endTime = now + 1 hour)
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        uint256 initialEndTime = game.endTime();

        // Warp to 50 minutes in — 10 min left, still above 5 min threshold
        vm.warp(block.timestamp + 50 minutes);

        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost2}();

        // No extension — remaining (10 min) >= ANTI_SNIPE_THRESHOLD (5 min)
        assertEq(game.endTime(), initialEndTime);
    }

    function test_TimerExtension_ExtendsWhenBelowThreshold() public {
        // First buy activates round (endTime = now + 1 hour)
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        // Warp to 57 minutes in — only 3 min left, below 5 min threshold
        vm.warp(block.timestamp + 57 minutes);

        uint256 buyTime = block.timestamp;
        uint256 cost2 = game.getCurrentKeyPrice();

        vm.prank(player1);
        game.buy{value: cost2}();

        // Extension: endTime = now + ANTI_SNIPE_EXTENSION (5 min)
        uint256 expectedEndTime = buyTime + ANTI_SNIPE_EXTENSION;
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

    function test_TimerExtension_EmitsEvent() public {
        // First buy activates round
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        // Warp so remaining < threshold (< 5 min)
        vm.warp(block.timestamp + 56 minutes);

        uint256 buyTime = block.timestamp;
        uint256 expectedEndTime = buyTime + ANTI_SNIPE_EXTENSION;
        uint256 cost2 = game.getCurrentKeyPrice();

        vm.expectEmit(true, false, false, true);
        emit TimerExtended(1, expectedEndTime);

        vm.prank(player1);
        game.buy{value: cost2}();
    }

    function test_TimerExtension_NoExtensionIfNotNeeded() public {
        // First buy activates round (endTime = now + 1 hour)
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        uint256 initialEndTime = game.endTime();

        // Buy again immediately — 60 min remaining, well above threshold
        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost2}();

        // EndTime should stay the same
        assertEq(game.endTime(), initialEndTime);
    }

    // ============ Finalize Tests ============

    function test_Finalize_Success() public {
        // Player buys
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        vm.warp(game.endTime() + 1);

        uint256 player1BalanceBefore = player1.balance;
        uint256 devBalanceBefore = dev.balance;

        vm.prank(player2);
        game.finalize();

        // Check payouts (50% winner, 10% protocol)
        uint256 expectedWinnerPayout = (cost * 50) / 100;
        uint256 expectedDevPayout = (cost * 10) / 100;

        assertEq(player1.balance, player1BalanceBefore + expectedWinnerPayout);
        assertEq(dev.balance, devBalanceBefore + expectedDevPayout);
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

        vm.expectRevert(FomoGame.RoundNotExpired.selector);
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

        // Calculate total pot (accounting for per-buy dividends)
        // First buy: all to pot
        // Second buy: 75% to pot
        // Third buy: 75% to pot
        uint256 div2 = (cost2 * BUY_DIVIDENDS_BPS) / 10000;
        uint256 div3 = (cost3 * BUY_DIVIDENDS_BPS) / 10000;
        uint256 totalPot = cost1 + (cost2 - div2) + (cost3 - div3);

        uint256 expectedWinnerPayout = (totalPot * 50) / 100;
        uint256 expectedDevPayout = (totalPot * 10) / 100;

        vm.warp(game.endTime() + 1);

        uint256 player3BalanceBefore = player3.balance;
        uint256 devBalanceBefore = dev.balance;

        game.finalize();

        assertEq(player3.balance, player3BalanceBefore + expectedWinnerPayout);
        assertEq(dev.balance, devBalanceBefore + expectedDevPayout);
    }

    function test_Finalize_StoresRoundResult() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);
        game.finalize();

        FomoGame.RoundResult memory result = game.getRoundResult(1);
        assertEq(result.winner, player1);
        assertEq(result.potSize, cost); // First buy, no dividends taken
        assertEq(result.winnerPayout, (cost * 50) / 100);
        assertEq(result.dividendsPayout, (cost * 30) / 100);
        assertEq(result.totalKeys, 5);
    }

    // ============ Per-Buy Dividend Tests (V3) ============

    function test_PerBuyDividends_EarlyBuyerEarnsMore() public {
        // Player1 buys 1 key first (gets all future per-buy dividends)
        uint256 cost1 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost1}();

        // Player2 buys 9 keys after
        uint256 cost2 = game.calculateBuyCost(9);
        vm.prank(player2);
        game.buy{value: cost2}(9);

        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player1 has 1 key, player2 has 9 keys
        // Player1 should have earned dividends from player2's buy
        uint256 player1Dividends = game.getClaimableDividends(player1, 1);
        uint256 player2Dividends = game.getClaimableDividends(player2, 1);

        // Player1 should have higher per-key return than player2
        // because they got 100% of the per-buy dividend from player2's purchase
        uint256 player1PerKey = player1Dividends; // 1 key
        uint256 player2PerKey = player2Dividends / 9; // 9 keys

        assertGt(player1PerKey, player2PerKey, "Early buyer should earn more per key");
    }

    function test_PerBuyDividends_NoSelfDividends() public {
        // Player1 buys - should not earn dividends from own buy
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        // End round with just one buyer
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player1 should only get end-of-round dividends (30% of pot)
        uint256 player1Dividends = game.getClaimableDividends(player1, 1);
        uint256 expectedEndOfRound = (cost * 30) / 100;

        // Should be exactly the end-of-round dividends (no per-buy dividends since they were first)
        assertEq(player1Dividends, expectedEndOfRound);
    }

    // ============ Dividend Tests (V3 - Points-Per-Share) ============

    function test_Dividends_ClaimSuccess() public {
        // Player1 buys 3 keys, Player2 buys 2 keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player1 can claim dividends
        uint256 player1Claimable = game.getClaimableDividends(player1, 1);
        assertGt(player1Claimable, 0);

        uint256 player1BalanceBefore = player1.balance;

        vm.prank(player1);
        game.claimDividends(1);

        assertEq(player1.balance, player1BalanceBefore + player1Claimable);
    }

    function test_Dividends_MultiplePlayersCanClaim() public {
        // Player1: 3 keys, Player2: 2 keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        uint256 cost2 = game.calculateBuyCost(2);
        vm.prank(player2);
        game.buy{value: cost2}(2);

        vm.warp(game.endTime() + 1);
        game.finalize();

        // Get claimable amounts
        uint256 player1Claimable = game.getClaimableDividends(player1, 1);
        uint256 player2Claimable = game.getClaimableDividends(player2, 1);

        // Both players claim
        uint256 player1BalanceBefore = player1.balance;
        uint256 player2BalanceBefore = player2.balance;

        vm.prank(player1);
        game.claimDividends(1);

        vm.prank(player2);
        game.claimDividends(1);

        assertEq(player1.balance, player1BalanceBefore + player1Claimable);
        assertEq(player2.balance, player2BalanceBefore + player2Claimable);
    }

    function test_Dividends_CannotClaimTwice() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.warp(game.endTime() + 1);
        game.finalize();

        vm.prank(player1);
        game.claimDividends(1);

        vm.expectRevert(FomoGame.NoDividends.selector);
        vm.prank(player1);
        game.claimDividends(1);
    }

    function test_Dividends_CannotClaimWithNoKeys() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.warp(game.endTime() + 1);
        game.finalize();

        vm.expectRevert(FomoGame.NoDividends.selector);
        vm.prank(player2);
        game.claimDividends(1);
    }

    function test_Dividends_CannotClaimForActiveRound() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.expectRevert(FomoGame.InvalidRound.selector);
        vm.prank(player1);
        game.claimDividends(1);
    }

    function test_Dividends_CannotClaimRoundZero() public {
        uint256 cost = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost}(3);

        vm.warp(game.endTime() + 1);
        game.finalize();

        vm.expectRevert(FomoGame.InvalidRound.selector);
        vm.prank(player1);
        game.claimDividends(0);
    }

    function test_Dividends_EmitsEvent() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 claimable = game.getClaimableDividends(player1, 1);

        vm.expectEmit(true, true, false, true);
        emit DividendsClaimed(player1, 1, claimable);

        vm.prank(player1);
        game.claimDividends(1);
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

    // ============ ClaimAllDividends Tests (V3) ============

    function test_ClaimAllDividends_Success() public {
        // Round 1
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Round 2
        uint256 cost2 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost2}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Get claimable from both rounds
        uint256 round1Claimable = game.getClaimableDividends(player1, 1);
        uint256 round2Claimable = game.getClaimableDividends(player1, 2);
        uint256 totalExpected = round1Claimable + round2Claimable;

        uint256 balanceBefore = player1.balance;

        vm.prank(player1);
        uint256 claimed = game.claimAllDividends();

        assertEq(claimed, totalExpected);
        assertEq(player1.balance, balanceBefore + totalExpected);
    }

    function test_ClaimAllDividends_RevertsIfNoDividends() public {
        // Round 1: player1 buys
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player2 has no dividends to claim
        vm.expectRevert(FomoGame.NoDividends.selector);
        vm.prank(player2);
        game.claimAllDividends();
    }

    function test_ClaimAllDividends_EmitsEventsForEachRound() public {
        // Round 1
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Round 2
        uint256 cost2 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost2}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 round1Claimable = game.getClaimableDividends(player1, 1);
        uint256 round2Claimable = game.getClaimableDividends(player1, 2);

        vm.expectEmit(true, true, false, true);
        emit DividendsClaimed(player1, 1, round1Claimable);
        vm.expectEmit(true, true, false, true);
        emit DividendsClaimed(player1, 2, round2Claimable);

        vm.prank(player1);
        game.claimAllDividends();
    }

    function test_TotalUnclaimedDividends() public {
        // Round 1
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Round 2
        uint256 cost2 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost2}(3);
        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 round1Claimable = game.getClaimableDividends(player1, 1);
        uint256 round2Claimable = game.getClaimableDividends(player1, 2);

        uint256 total = game.totalUnclaimedDividends(player1);
        assertEq(total, round1Claimable + round2Claimable);
    }

    // ============ Round History Tests ============

    function test_RoundHistory_Stored() public {
        uint256 cost = game.calculateBuyCost(10);
        vm.prank(player1);
        game.buy{value: cost}(10);

        vm.warp(game.endTime() + 1);
        uint256 finalizeTime = block.timestamp;
        game.finalize();

        FomoGame.RoundResult memory result = game.getRoundResult(1);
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

        FomoGame.RoundResult memory result1 = game.getRoundResult(1);
        FomoGame.RoundResult memory result2 = game.getRoundResult(2);

        assertEq(result1.winner, player1);
        assertEq(result1.totalKeys, 5);

        assertEq(result2.winner, player2);
        assertEq(result2.totalKeys, 10);
    }

    // ============ Batch Read Functions Tests (V3) ============

    function test_GetLatestRounds() public {
        // Create 3 rounds
        for (uint256 i = 0; i < 3; i++) {
            uint256 cost = game.calculateBuyCost(5);
            vm.prank(player1);
            game.buy{value: cost}(5);
            vm.warp(game.endTime() + 1);
            game.finalize();
        }

        FomoGame.RoundResultFull[] memory results = game.getLatestRounds(2);

        assertEq(results.length, 2);
        assertEq(results[0].roundId, 3); // Most recent first
        assertEq(results[1].roundId, 2);
    }

    function test_GetLatestRounds_MoreThanAvailable() public {
        // Create 2 rounds
        for (uint256 i = 0; i < 2; i++) {
            uint256 cost = game.calculateBuyCost(5);
            vm.prank(player1);
            game.buy{value: cost}(5);
            vm.warp(game.endTime() + 1);
            game.finalize();
        }

        FomoGame.RoundResultFull[] memory results = game.getLatestRounds(10);

        assertEq(results.length, 2);
    }

    function test_GetLatestRounds_NoCompletedRounds() public view {
        FomoGame.RoundResultFull[] memory results = game.getLatestRounds(5);
        assertEq(results.length, 0);
    }

    function test_GetRoundResultsBatch() public {
        // Create 5 rounds
        for (uint256 i = 0; i < 5; i++) {
            uint256 cost = game.calculateBuyCost(5);
            vm.prank(player1);
            game.buy{value: cost}(5);
            vm.warp(game.endTime() + 1);
            game.finalize();
        }

        FomoGame.RoundResultFull[] memory results = game.getRoundResultsBatch(2, 3);

        assertEq(results.length, 3);
        assertEq(results[0].roundId, 2);
        assertEq(results[1].roundId, 3);
        assertEq(results[2].roundId, 4);
    }

    function test_GetRoundResultsBatch_InvalidStart() public view {
        FomoGame.RoundResultFull[] memory results = game.getRoundResultsBatch(0, 5);
        assertEq(results.length, 0);
    }

    function test_GetPlayerInfo() public {
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        (uint256 keys, int256 pointsCorrection, uint256 withdrawnDividends) = game.getPlayerInfo(1, player1);

        assertEq(keys, 5);
        assertEq(withdrawnDividends, 0);
        // pointsCorrection will be 0 for first buyer
        assertEq(pointsCorrection, 0);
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
        assertFalse(game.roundActive());
        assertEq(game.totalKeysThisRound(), 0);
        assertEq(game.getCurrentKeyPrice(), BASE_PRICE); // Price resets

        // Round 2 - first buy activates round
        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player2);
        game.buy{value: cost2}();
        assertTrue(game.roundActive());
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
        assertFalse(game.roundActive());
        assertEq(game.pointsPerKey(), 0);
    }

    // ============ Edge Cases ============

    function test_FinalizeWithNoBuys_RevertsWhenNotActive() public {
        vm.expectRevert(FomoGame.RoundNotActive.selector);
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
            uint256 _roundId,
            uint256 _endTime,
            uint256 _pot,
            address _lastBuyer,
            bool _roundActive,
            uint256 _totalKeys,
            uint256 _currentKeyPrice
        ) = game.getGameState();

        assertEq(_roundId, 1);
        assertGt(_endTime, block.timestamp);
        assertEq(_pot, cost);
        assertEq(_lastBuyer, player1);
        assertTrue(_roundActive);
        assertEq(_totalKeys, 3);
        assertEq(_currentKeyPrice, BASE_PRICE + (3 * PRICE_INCREMENT));
    }

    // ============ Fuzz Tests ============

    function testFuzz_BondingCurve_CostIncreases(uint8 numKeys) public view {
        vm.assume(numKeys > 0 && numKeys < 100);

        uint256 cost1 = game.calculateBuyCost(numKeys);
        uint256 firstPrice = BASE_PRICE + (uint256(numKeys) * PRICE_INCREMENT);
        uint256 lastPrice = firstPrice + ((uint256(numKeys) - 1) * PRICE_INCREMENT);
        uint256 cost2 = (uint256(numKeys) * (firstPrice + lastPrice)) / 2;

        assertGt(cost2, cost1);
    }

    function testFuzz_Buy_MultipleTimesNeverExceedsMax(uint8 numBuys) public {
        vm.assume(numBuys > 0 && numBuys < 50);

        for (uint i = 0; i < numBuys; i++) {
            if (game.roundActive() && block.timestamp >= game.endTime()) break;

            uint256 cost = game.getCurrentKeyPrice();
            vm.prank(player1);
            game.buy{value: cost}();
        }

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
        assertTrue(game.roundActive());

        // Player2 buys 3 keys
        uint256 cost2 = game.calculateBuyCost(3);
        vm.prank(player2);
        game.buy{value: cost2}(3);

        // Player3 buys 2 keys (will be winner)
        uint256 cost3 = game.calculateBuyCost(2);
        vm.prank(player3);
        game.buy{value: cost3}(2);

        // End round
        vm.warp(game.endTime() + 1);
        uint256 player3BalanceBefore = player3.balance;

        // Calculate expected winner payout from pot
        uint256 currentPot = game.pot();
        uint256 expectedWinnerPayout = (currentPot * 50) / 100;

        game.finalize();

        // Winner (player3) gets 50% of pot
        assertEq(player3.balance, player3BalanceBefore + expectedWinnerPayout);

        // All players can claim dividends
        uint256 player1Claimable = game.getClaimableDividends(player1, 1);
        uint256 player2Claimable = game.getClaimableDividends(player2, 1);
        uint256 player3Claimable = game.getClaimableDividends(player3, 1);

        assertGt(player1Claimable, 0);
        assertGt(player2Claimable, 0);
        assertGt(player3Claimable, 0);

        // Claim dividends
        vm.prank(player1);
        game.claimDividends(1);

        vm.prank(player2);
        game.claimDividends(1);

        vm.prank(player3);
        game.claimDividends(1);

        // New round in waiting state
        assertEq(game.roundId(), 2);
        assertFalse(game.roundActive());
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
        uint256 cost2 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost2}(3);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Get claimable from both rounds
        uint256 round1Dividends = game.getClaimableDividends(player1, 1);
        uint256 round2Dividends = game.getClaimableDividends(player1, 2);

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
        assertFalse(game.roundActive());

        vm.expectRevert(FomoGame.RoundNotActive.selector);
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
        vm.warp(block.timestamp + 1 days);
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
        assertEq(_endTime, 0);
        assertEq(_pot, 0);
        assertEq(_lastBuyer, address(0));
        assertFalse(_roundActive);
        assertEq(_totalKeys, 0);
        assertEq(_currentKeyPrice, BASE_PRICE);
    }

    // ============ Cross-Round Dividend Isolation Tests (V3) ============

    function test_DividendsIsolatedBetweenRounds() public {
        // Round 1: player1 buys
        uint256 cost1 = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost1}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 round1Dividends = game.getClaimableDividends(player1, 1);

        // Round 2: player2 buys (player1 doesn't participate)
        uint256 cost2 = game.calculateBuyCost(10);
        vm.prank(player2);
        game.buy{value: cost2}(10);
        vm.warp(game.endTime() + 1);
        game.finalize();

        // Player1's round 1 dividends should be unchanged
        assertEq(game.getClaimableDividends(player1, 1), round1Dividends);

        // Player1 should have no dividends in round 2
        assertEq(game.getClaimableDividends(player1, 2), 0);

        // Player2 should have dividends in round 2
        assertGt(game.getClaimableDividends(player2, 2), 0);
    }

    // ============ C-1: Pull Pattern — Reverting Winner Tests ============

    function test_Finalize_RevertingWinner_CreditsWithdrawal() public {
        // Deploy a contract that rejects ETH
        RevertingReceiver attacker = new RevertingReceiver(game);
        vm.deal(address(attacker), 100 ether);

        // Attacker buys a key to become lastBuyer
        attacker.doBuy();

        vm.warp(game.endTime() + 1);

        uint256 expectedWinnerPayout = (game.pot() * 50) / 100;

        // finalize should succeed even though winner can't receive ETH
        game.finalize();

        // Winner payout should be credited to pendingWithdrawals
        assertEq(game.pendingWithdrawals(address(attacker)), expectedWinnerPayout);

        // New round should have started
        assertEq(game.roundId(), 2);
    }

    function test_Finalize_RevertingDev_CreditsWithdrawal() public {
        // Deploy game with a reverting dev
        RevertingReceiver revertingDev = new RevertingReceiver(game); // dummy, won't use this game
        FomoGame gameWithRevertingDev = new FomoGame(address(revertingDev));

        // Player buys a key
        uint256 cost = gameWithRevertingDev.getCurrentKeyPrice();
        vm.prank(player1);
        gameWithRevertingDev.buy{value: cost}();

        vm.warp(gameWithRevertingDev.endTime() + 1);

        uint256 potBefore = gameWithRevertingDev.pot();
        uint256 expectedProtocolFee = (potBefore * 10) / 100;

        // finalize should succeed even though dev can't receive ETH
        gameWithRevertingDev.finalize();

        // Protocol fee should be credited to pendingWithdrawals
        assertEq(gameWithRevertingDev.pendingWithdrawals(address(revertingDev)), expectedProtocolFee);
    }

    function test_WithdrawPending_Success() public {
        // Setup: reverting winner gets credited
        RevertingReceiver attacker = new RevertingReceiver(game);
        vm.deal(address(attacker), 100 ether);
        attacker.doBuy();

        vm.warp(game.endTime() + 1);
        game.finalize();

        uint256 pending = game.pendingWithdrawals(address(attacker));
        assertGt(pending, 0);

        // Now allow the attacker to receive ETH and withdraw
        attacker.setAcceptEth(true);
        uint256 balanceBefore = address(attacker).balance;

        attacker.doWithdrawPending();

        assertEq(address(attacker).balance, balanceBefore + pending);
        assertEq(game.pendingWithdrawals(address(attacker)), 0);
    }

    function test_WithdrawPending_RevertsIfNoPending() public {
        vm.expectRevert(FomoGame.NoPendingWithdrawal.selector);
        vm.prank(player1);
        game.withdrawPending();
    }

    // ============ C-2: Dividend Remainder Tests ============

    function test_DividendRemainder_TrackedOnBuy() public {
        // Player1 buys 3 keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        // Player2 buys 7 keys — remainder may occur during PPK calc
        uint256 cost2 = game.calculateBuyCost(7);
        vm.prank(player2);
        game.buy{value: cost2}(7);

        // dividendRemainder should be >= 0 (might be 0 if division is exact)
        // Just verify it's accessible and doesn't revert
        game.dividendRemainder();
    }

    function test_DividendRemainder_RolledIntoNextRoundPot() public {
        // Player1 buys 3 keys
        uint256 cost1 = game.calculateBuyCost(3);
        vm.prank(player1);
        game.buy{value: cost1}(3);

        // Player2 buys 7 keys to generate remainder
        uint256 cost2 = game.calculateBuyCost(7);
        vm.prank(player2);
        game.buy{value: cost2}(7);

        vm.warp(game.endTime() + 1);

        uint256 potBefore = game.pot();
        uint256 remainderBefore = game.dividendRemainder();

        game.finalize();

        // After finalize, remainder should be 0 (rolled into pot)
        assertEq(game.dividendRemainder(), 0);

        // Next round pot should include the remainder
        if (remainderBefore > 0) {
            // Seed = pot * 10%. The remainder from finalize's own PPK calc is also rolled in.
            // Just verify pot > 0 and remainder was consumed
            assertGt(game.pot(), 0);
        }
    }

    // ============ H-2: setDev Tests ============

    function test_SetDev_Success() public {
        address newDev = makeAddr("newDev");

        vm.prank(dev);
        game.setDev(newDev);

        assertEq(game.dev(), newDev);
    }

    function test_SetDev_RevertsIfNotDev() public {
        vm.expectRevert(FomoGame.Unauthorized.selector);
        vm.prank(player1);
        game.setDev(player1);
    }

    function test_SetDev_RevertsWithZeroAddress() public {
        vm.expectRevert(FomoGame.InvalidAddress.selector);
        vm.prank(dev);
        game.setDev(address(0));
    }

    function test_SetDev_EmitsEvent() public {
        address newDev = makeAddr("newDev");

        vm.expectEmit(true, true, false, false);
        emit DevUpdated(dev, newDev);

        vm.prank(dev);
        game.setDev(newDev);
    }

    function test_SetDev_NewDevReceivesFees() public {
        address newDev = makeAddr("newDev");

        vm.prank(dev);
        game.setDev(newDev);

        // Play a round
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);

        vm.warp(game.endTime() + 1);

        uint256 expectedFee = (game.pot() * 10) / 100;
        uint256 newDevBalanceBefore = newDev.balance;

        game.finalize();

        assertEq(newDev.balance, newDevBalanceBefore + expectedFee);
    }

    // ============ H-3: Buy Deduplication Sanity Tests ============

    function test_BuyDedup_SingleAndMultiProduceSameResult() public {
        // Game A: buy 1 key via buy()
        FomoGame gameA = new FomoGame(dev);
        uint256 costA = gameA.getCurrentKeyPrice();
        vm.prank(player1);
        gameA.buy{value: costA}();

        // Game B: buy 1 key via buy(1)
        FomoGame gameB = new FomoGame(dev);
        uint256 costB = gameB.calculateBuyCost(1);
        vm.prank(player1);
        gameB.buy{value: costB}(1);

        // Both should have identical state
        assertEq(gameA.pot(), gameB.pot());
        assertEq(gameA.totalKeysThisRound(), gameB.totalKeysThisRound());
        assertEq(gameA.lastBuyer(), gameB.lastBuyer());
        assertEq(gameA.getPlayerKeys(player1), gameB.getPlayerKeys(player1));
    }

    // ============ M-4: receive() — Accept Force-Sent ETH Tests ============

    function test_Receive_AcceptsETHDuringActiveRound() public {
        // Activate round first
        uint256 cost = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost}();

        uint256 potBefore = game.pot();

        // Send plain ETH to the contract
        vm.prank(player2);
        (bool success, ) = address(game).call{value: 1 ether}("");
        assertTrue(success);

        assertEq(game.pot(), potBefore + 1 ether);
    }

    function test_Receive_AcceptsETHBetweenRounds() public {
        // Complete a round
        uint256 cost = game.calculateBuyCost(5);
        vm.prank(player1);
        game.buy{value: cost}(5);
        vm.warp(game.endTime() + 1);
        game.finalize();

        assertFalse(game.roundActive());
        uint256 potAfterFinalize = game.pot();

        // Send ETH between rounds — seeds next round's pot
        vm.prank(player2);
        (bool success, ) = address(game).call{value: 2 ether}("");
        assertTrue(success);

        assertEq(game.pot(), potAfterFinalize + 2 ether);

        // Next round picks up the seeded pot
        uint256 cost2 = game.getCurrentKeyPrice();
        vm.prank(player1);
        game.buy{value: cost2}();

        // Pot should include seed + new buy
        assertEq(game.pot(), potAfterFinalize + 2 ether + cost2);
    }

    function test_Receive_AcceptsETHBeforeFirstRound() public {
        assertFalse(game.roundActive());
        assertEq(game.pot(), 0);

        // Send ETH before any round starts
        vm.prank(player1);
        (bool success, ) = address(game).call{value: 0.5 ether}("");
        assertTrue(success);

        assertEq(game.pot(), 0.5 ether);
    }
}

/// @dev Helper contract that rejects ETH by default (for C-1 testing)
contract RevertingReceiver {
    FomoGame public game;
    bool public acceptEth;

    constructor(FomoGame _game) {
        game = _game;
    }

    function setAcceptEth(bool _accept) external {
        acceptEth = _accept;
    }

    function doBuy() external {
        uint256 cost = game.getCurrentKeyPrice();
        game.buy{value: cost}();
    }

    function doWithdrawPending() external {
        game.withdrawPending();
    }

    receive() external payable {
        if (!acceptEth) revert("no eth");
    }
}
