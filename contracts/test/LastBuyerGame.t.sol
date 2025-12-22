// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test, console} from "forge-std/Test.sol";
import {LastBuyerGame} from "../src/LastBuyerGame.sol";

contract LastBuyerGameTest is Test {
    LastBuyerGame public game;
    address public owner;
    address public player1;
    address public player2;
    address public player3;

    uint256 constant KEY_PRICE = 0.001 ether;
    uint256 constant TIME_EXTENSION = 10 minutes;
    uint256 constant MAX_TIME = 1 hours;
    uint256 constant GRACE_PERIOD = 1 minutes;

    event Buy(address indexed buyer, uint256 roundId, uint256 newEndTime);
    event RoundEnded(uint256 indexed roundId, address winner, uint256 payout);
    event RoundStarted(uint256 indexed roundId, uint256 endTime);

    function setUp() public {
        owner = makeAddr("owner");
        player1 = makeAddr("player1");
        player2 = makeAddr("player2");
        player3 = makeAddr("player3");

        vm.deal(player1, 10 ether);
        vm.deal(player2, 10 ether);
        vm.deal(player3, 10 ether);

        game = new LastBuyerGame(owner);
    }

    // ============ Initial State Tests ============

    function test_InitialState() public view {
        assertEq(game.roundId(), 1);
        assertEq(game.pot(), 0);
        assertEq(game.lastBuyer(), address(0));
        assertEq(game.owner(), owner);
        assertTrue(game.roundActive());
        assertEq(game.endTime(), block.timestamp + MAX_TIME);
    }

    // ============ Buy Function Tests ============

    function test_Buy_Success() public {
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        assertEq(game.pot(), KEY_PRICE);
        assertEq(game.lastBuyer(), player1);
    }

    function test_Buy_EmitsEvent() public {
        // Time extension would be initialEndTime + TIME_EXTENSION,
        // but it gets capped at MAX_TIME from current timestamp
        uint256 expectedEndTime = block.timestamp + MAX_TIME; // Capped

        vm.expectEmit(true, false, false, true);
        emit Buy(player1, 1, expectedEndTime);

        vm.prank(player1);
        game.buy{value: KEY_PRICE}();
    }

    function test_Buy_UpdatesLastBuyer() public {
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();
        assertEq(game.lastBuyer(), player1);

        vm.prank(player2);
        game.buy{value: KEY_PRICE}();
        assertEq(game.lastBuyer(), player2);
    }

    function test_Buy_IncorrectPayment_TooLow() public {
        vm.expectRevert(LastBuyerGame.IncorrectPayment.selector);
        vm.prank(player1);
        game.buy{value: KEY_PRICE - 1}();
    }

    function test_Buy_IncorrectPayment_TooHigh() public {
        vm.expectRevert(LastBuyerGame.IncorrectPayment.selector);
        vm.prank(player1);
        game.buy{value: KEY_PRICE + 1}();
    }

    function test_Buy_RevertsWhenExpired() public {
        // Warp past end time
        vm.warp(game.endTime() + 1);

        vm.expectRevert(LastBuyerGame.RoundExpired.selector);
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();
    }

    // ============ Timer Extension Tests ============

    function test_TimerExtension_Standard() public {
        // Warp forward so there's room to extend
        vm.warp(block.timestamp + 60); // 1 minute in

        uint256 initialEndTime = game.endTime();
        uint256 buyTime = block.timestamp;

        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        // Should extend by TIME_EXTENSION (but capped at MAX_TIME from now)
        uint256 extendedTime = initialEndTime + TIME_EXTENSION;
        uint256 cappedTime = buyTime + MAX_TIME;
        uint256 expectedEndTime = extendedTime < cappedTime ? extendedTime : cappedTime;

        assertEq(game.endTime(), expectedEndTime);
    }

    function test_TimerExtension_Cap() public {
        // Make multiple buys to try to exceed max time
        for (uint i = 0; i < 20; i++) {
            vm.prank(player1);
            game.buy{value: KEY_PRICE}();
        }

        // End time should never exceed MAX_TIME_REMAINING from current timestamp
        assertLe(game.endTime(), block.timestamp + MAX_TIME);
    }

    function test_TimerExtension_GracePeriod() public {
        // Warp to 30 seconds before end (less than GRACE_PERIOD of 1 minute)
        vm.warp(game.endTime() - 30);

        uint256 buyTime = block.timestamp;

        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        // Should set remaining time to GRACE_PERIOD
        assertEq(game.endTime(), buyTime + GRACE_PERIOD);
    }

    function test_TimerExtension_BuyAtLastSecond() public {
        // Warp to 1 second before end
        vm.warp(game.endTime() - 1);

        uint256 buyTime = block.timestamp;

        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        // Should extend to at least GRACE_PERIOD
        assertEq(game.endTime(), buyTime + GRACE_PERIOD);
    }

    function test_TimerExtension_NeverExceedsMax() public {
        // Buy with lots of time remaining
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        // Even with extension, should not exceed max
        assertLe(game.endTime() - block.timestamp, MAX_TIME);
    }

    // ============ Finalize Tests ============

    function test_Finalize_Success() public {
        // Player buys
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        // Warp past end time
        vm.warp(game.endTime() + 1);

        uint256 player1BalanceBefore = player1.balance;
        uint256 ownerBalanceBefore = owner.balance;

        // Anyone can finalize
        vm.prank(player2);
        game.finalize();

        // Check payouts (90% to winner, 10% to owner)
        uint256 expectedWinnerPayout = (KEY_PRICE * 90) / 100;
        uint256 expectedOwnerPayout = (KEY_PRICE * 10) / 100;

        assertEq(player1.balance, player1BalanceBefore + expectedWinnerPayout);
        assertEq(owner.balance, ownerBalanceBefore + expectedOwnerPayout);
    }

    function test_Finalize_EmitsEvent() public {
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        vm.warp(game.endTime() + 1);

        uint256 expectedPayout = (KEY_PRICE * 90) / 100;

        vm.expectEmit(true, false, false, true);
        emit RoundEnded(1, player1, expectedPayout);

        game.finalize();
    }

    function test_Finalize_RevertsBeforeExpiry() public {
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        vm.expectRevert(LastBuyerGame.RoundNotExpired.selector);
        game.finalize();
    }

    function test_Finalize_CorrectPayoutMath() public {
        // Multiple players buy
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();
        vm.prank(player2);
        game.buy{value: KEY_PRICE}();
        vm.prank(player3);
        game.buy{value: KEY_PRICE}();

        uint256 totalPot = 3 * KEY_PRICE;
        uint256 expectedWinnerPayout = (totalPot * 90) / 100;
        uint256 expectedOwnerPayout = (totalPot * 10) / 100;

        vm.warp(game.endTime() + 1);

        uint256 player3BalanceBefore = player3.balance;
        uint256 ownerBalanceBefore = owner.balance;

        game.finalize();

        assertEq(player3.balance, player3BalanceBefore + expectedWinnerPayout);
        assertEq(owner.balance, ownerBalanceBefore + expectedOwnerPayout);
    }

    // ============ Multiple Rounds Tests ============

    function test_MultipleRounds() public {
        // Round 1
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();
        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.roundId(), 2);
        assertTrue(game.roundActive());

        // Round 2
        vm.prank(player2);
        game.buy{value: KEY_PRICE}();
        vm.warp(game.endTime() + 1);
        game.finalize();

        assertEq(game.roundId(), 3);
        assertTrue(game.roundActive());
    }

    function test_NewRoundResetsState() public {
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();
        vm.prank(player2);
        game.buy{value: KEY_PRICE}();

        vm.warp(game.endTime() + 1);
        game.finalize();

        // Check reset state
        assertEq(game.pot(), 0);
        assertEq(game.lastBuyer(), address(0));
        assertTrue(game.roundActive());
    }

    // ============ Edge Cases ============

    function test_FinalizeWithNoBuys() public {
        // Warp past end time without any buys
        vm.warp(game.endTime() + 1);

        uint256 ownerBalanceBefore = owner.balance;

        // Should still work, just no payouts
        game.finalize();

        assertEq(owner.balance, ownerBalanceBefore);
        assertEq(game.roundId(), 2);
    }

    function test_GetTimeRemaining() public {
        uint256 remaining = game.getTimeRemaining();
        assertEq(remaining, MAX_TIME);

        vm.warp(block.timestamp + 100);
        remaining = game.getTimeRemaining();
        assertEq(remaining, MAX_TIME - 100);

        vm.warp(game.endTime() + 1);
        remaining = game.getTimeRemaining();
        assertEq(remaining, 0);
    }

    function test_GetGameState() public {
        vm.prank(player1);
        game.buy{value: KEY_PRICE}();

        (
            uint256 roundId,
            uint256 endTime,
            uint256 pot,
            address lastBuyer,
            bool roundActive
        ) = game.getGameState();

        assertEq(roundId, 1);
        assertGt(endTime, block.timestamp);
        assertEq(pot, KEY_PRICE);
        assertEq(lastBuyer, player1);
        assertTrue(roundActive);
    }

    // ============ Fuzz Tests ============

    function testFuzz_Buy_MultipleTimesNeverExceedsMax(uint8 numBuys) public {
        vm.assume(numBuys > 0 && numBuys < 100);

        for (uint i = 0; i < numBuys; i++) {
            if (block.timestamp >= game.endTime()) break;

            vm.prank(player1);
            game.buy{value: KEY_PRICE}();
        }

        assertLe(game.endTime() - block.timestamp, MAX_TIME);
    }
}
