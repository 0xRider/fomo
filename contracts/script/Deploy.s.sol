// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {LastBuyerGame} from "../src/LastBuyerGame.sol";

contract DeployScript is Script {
    function run() public {
        address owner = vm.envAddress("OWNER_ADDRESS");

        vm.startBroadcast();

        LastBuyerGame game = new LastBuyerGame(owner);

        console.log("LastBuyerGame deployed to:", address(game));
        console.log("Owner:", owner);

        vm.stopBroadcast();
    }
}
