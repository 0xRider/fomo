// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {LastBuyerGame} from "../src/LastBuyerGame.sol";

contract SimulateGameScript is Script {
    // Anvil's default test accounts
    address constant PLAYER1 = 0x70997970C51812dc3A010C7d01b50e0d17dc79C8;
    address constant PLAYER2 = 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC;
    address constant PLAYER3 = 0x90F79bf6EB2c4f870365E785982E1f101E93b906;

    uint256 constant PLAYER1_KEY = 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d;
    uint256 constant PLAYER2_KEY = 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a;
    uint256 constant PLAYER3_KEY = 0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6;

    function run() public {
        address gameAddress = vm.envAddress("GAME_ADDRESS");
        LastBuyerGame game = LastBuyerGame(gameAddress);

        uint256 keyPrice = game.BASE_KEY_PRICE();

        console.log("=== Simulating Game Activity ===");
        console.log("Game address:", gameAddress);
        console.log("Current round:", game.roundId());
        console.log("Current pot:", game.pot());

        // Player 1 buys
        vm.startBroadcast(PLAYER1_KEY);
        game.buy{value: keyPrice}();
        vm.stopBroadcast();
        console.log("Player 1 bought a key");

        // Player 2 buys
        vm.startBroadcast(PLAYER2_KEY);
        game.buy{value: keyPrice}();
        vm.stopBroadcast();
        console.log("Player 2 bought a key");

        // Player 3 buys
        vm.startBroadcast(PLAYER3_KEY);
        game.buy{value: keyPrice}();
        vm.stopBroadcast();
        console.log("Player 3 bought a key");

        // Player 1 buys again
        vm.startBroadcast(PLAYER1_KEY);
        game.buy{value: keyPrice}();
        vm.stopBroadcast();
        console.log("Player 1 bought another key");

        // Final state
        console.log("");
        console.log("=== Final State ===");
        console.log("Pot:", game.pot());
        console.log("Last buyer:", game.lastBuyer());
        console.log("Time remaining:", game.getTimeRemaining());
    }
}
