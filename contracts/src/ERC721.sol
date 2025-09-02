// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract Simple721 is ERC721, Ownable {
    uint256 public nextId;
    string private _baseTokenURI;

    /// @param name_ Token collection name
    /// @param symbol_ Token symbol
    /// @param baseURI_ Base metadata URI (e.g., "ipfs://CID/") — tokenURI will be baseURI_ + tokenId
    /// @param initialOwner The account that should be the Owner (your Safe smart account)
    constructor(string memory name_, string memory symbol_, string memory baseURI_, address initialOwner)
        ERC721(name_, symbol_)
        Ownable(initialOwner)
    {
        _baseTokenURI = baseURI_;
    }

    /// @notice Mint to an address. Restricted to owner (your Safe or relayer policy).
    function mint(address to) external onlyOwner returns (uint256 tokenId) {
        tokenId = nextId++;
        _safeMint(to, tokenId);
    }

    /// @notice Update base URI if you need to rotate metadata location
    function setBaseURI(string calldata newBase) external onlyOwner {
        _baseTokenURI = newBase;
    }

    /// @dev ERC721 reads this when building tokenURI
    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }
}
