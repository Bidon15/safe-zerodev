// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Minimal CREATE2 factory: deploys arbitrary initCode at a deterministic address.
/// addr = keccak256(0xFF ++ address(this) ++ salt ++ keccak256(initCode))[12:]
contract Create2Factory {
    event Deployed(address indexed addr, bytes32 indexed salt);

    /// @dev Reverts if deployment fails or address already in use.
    function deploy(bytes calldata initCode, bytes32 salt) external returns (address addr) {
        assembly {
            let codePtr := add(initCode.offset, 0x0)
            let codeLen := initCode.length
            addr := create2(0, codePtr, codeLen, salt)
        }
        require(addr != address(0), "DEPLOY_FAILED");
        emit Deployed(addr, salt);
    }
}
