// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import {Create2Factory} from "../src/Factory.sol";

contract DeployFactory is Script {
    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);
        Create2Factory factory = new Create2Factory();
        vm.stopBroadcast();
        console2.log("Create2Factory:", address(factory));
    }
}
