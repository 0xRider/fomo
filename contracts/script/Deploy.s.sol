// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {LastBuyerGame} from "../src/LastBuyerGame.sol";

contract DeployScript is Script {
    function run() public {
        address owner = vm.envAddress("OWNER_ADDRESS");
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        console.log("Deploying LastBuyerGame V2...");
        console.log("Owner address:", owner);

        vm.startBroadcast(deployerPrivateKey);

        LastBuyerGame game = new LastBuyerGame(owner);

        vm.stopBroadcast();

        console.log("=====================================");
        console.log("LastBuyerGame V2 deployed to:", address(game));
        console.log("Owner:", owner);
        console.log("Base Price:", game.BASE_PRICE());
        console.log("Price Increment:", game.PRICE_INCREMENT());
        console.log("Time Extension:", game.TIME_EXTENSION());
        console.log("Max Time:", game.MAX_TIME_REMAINING());
        console.log("Winner %:", game.WINNER_BPS() / 100, "%");
        console.log("Dividends %:", game.DIVIDENDS_BPS() / 100, "%");
        console.log("Protocol %:", game.PROTOCOL_FEE_BPS() / 100, "%");
        console.log("Seed %:", game.SEED_BPS() / 100, "%");
        console.log("=====================================");
        console.log("");
        console.log("Next steps:");
        console.log("1. Verify on Basescan:");
        console.log("   forge verify-contract <ADDRESS> LastBuyerGame --chain base");
        console.log("2. Update frontend/.env with:");
        console.log("   VITE_CONTRACT_ADDRESS=<ADDRESS>");
    }
}
