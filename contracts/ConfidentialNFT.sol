// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint8, euint32, ebool, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title ConfidentialNFT - NFTs with encrypted attributes
/// @author Zama fhEVM Example
/// @notice A privacy-preserving NFT where traits (rarity, power, luck) are encrypted
/// @dev Uses FHE to keep NFT attributes confidential - only owner can decrypt
contract ConfidentialNFT is ZamaEthereumConfig {

    // ============ Errors ============
    error NotOwner();
    error TokenDoesNotExist();
    error NotApprovedOrOwner();
    error TransferToZeroAddress();
    error MintToZeroAddress();
    error TokenAlreadyMinted();
    error InsufficientPayment();
    error MaxSupplyReached();

    // ============ Events ============
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event NFTMinted(address indexed to, uint256 indexed tokenId);

    // ============ State Variables ============
    string public name;
    string public symbol;
    
    // Mint configuration
    uint256 public constant MINT_PRICE = 0.01 ether;
    uint256 public constant MAX_SUPPLY = 10000;
    uint256 private _currentTokenId;
    address public owner;

    // Encrypted attributes for each NFT
    struct EncryptedAttributes {
        euint8 rarity;      // 1-5 (Common, Uncommon, Rare, Epic, Legendary)
        euint8 power;       // 1-100
        euint8 luck;        // 1-100
        bool exists;
    }

    // Token ownership
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;
    
    // Encrypted attributes per token
    mapping(uint256 => EncryptedAttributes) private _attributes;
    
    // Token URIs
    mapping(uint256 => string) private _tokenURIs;

    // ============ Modifiers ============
    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier tokenExists(uint256 tokenId) {
        if (!_exists(tokenId)) revert TokenDoesNotExist();
        _;
    }

    // ============ Constructor ============
    constructor() {
        name = "Confidential NFT";
        symbol = "CNFT";
        owner = msg.sender;
    }

    // ============ Minting Functions ============

    /// @notice Mint a new NFT with random encrypted attributes
    /// @dev Attributes are generated using FHE randomness
    function mint() external payable {
        if (msg.value < MINT_PRICE) revert InsufficientPayment();
        if (_currentTokenId >= MAX_SUPPLY) revert MaxSupplyReached();
        if (msg.sender == address(0)) revert MintToZeroAddress();

        uint256 tokenId = _currentTokenId;
        _currentTokenId++;

        _mint(msg.sender, tokenId);
        _generateEncryptedAttributes(tokenId, msg.sender);

        emit NFTMinted(msg.sender, tokenId);
    }

    /// @notice Owner can mint for free (airdrop)
    /// @param to The address to mint to
    function ownerMint(address to) external onlyOwner {
        if (_currentTokenId >= MAX_SUPPLY) revert MaxSupplyReached();
        if (to == address(0)) revert MintToZeroAddress();

        uint256 tokenId = _currentTokenId;
        _currentTokenId++;

        _mint(to, tokenId);
        _generateEncryptedAttributes(tokenId, to);

        emit NFTMinted(to, tokenId);
    }

    /// @dev Internal mint function
    function _mint(address to, uint256 tokenId) internal {
        _balances[to]++;
        _owners[tokenId] = to;
        emit Transfer(address(0), to, tokenId);
    }

    /// @dev Generate encrypted random attributes for the NFT
    function _generateEncryptedAttributes(uint256 tokenId, address tokenOwner) internal {
        // Generate and store each attribute
        _attributes[tokenId].rarity = _generateRarity();
        _attributes[tokenId].power = _generatePowerOrLuck();
        _attributes[tokenId].luck = _generatePowerOrLuck();
        _attributes[tokenId].exists = true;

        // Allow the contract and owner to access the encrypted values
        FHE.allowThis(_attributes[tokenId].rarity);
        FHE.allowThis(_attributes[tokenId].power);
        FHE.allowThis(_attributes[tokenId].luck);
        
        FHE.allow(_attributes[tokenId].rarity, tokenOwner);
        FHE.allow(_attributes[tokenId].power, tokenOwner);
        FHE.allow(_attributes[tokenId].luck, tokenOwner);
    }

    /// @dev Generate random rarity 1-5
    function _generateRarity() internal returns (euint8) {
        // Generate [0,8) and cap at [0,4], then add 1 for [1,5]
        euint8 raw = FHE.randEuint8(8);
        ebool exceeds = FHE.gt(raw, FHE.asEuint8(4));
        euint8 capped = FHE.select(exceeds, FHE.asEuint8(4), raw);
        return FHE.add(capped, FHE.asEuint8(1));
    }

    /// @dev Generate random power or luck 1-100
    function _generatePowerOrLuck() internal returns (euint8) {
        // Generate [0,128) and cap at [0,99], then add 1 for [1,100]
        euint8 raw = FHE.randEuint8(128);
        ebool exceeds = FHE.gt(raw, FHE.asEuint8(99));
        euint8 capped = FHE.select(exceeds, FHE.asEuint8(99), raw);
        return FHE.add(capped, FHE.asEuint8(1));
    }

    // ============ Attribute Access (Encrypted) ============

    /// @notice Get encrypted rarity attribute (only owner can decrypt)
    /// @param tokenId The token ID
    /// @return The encrypted rarity value
    function getEncryptedRarity(uint256 tokenId) external view tokenExists(tokenId) returns (euint8) {
        return _attributes[tokenId].rarity;
    }

    /// @notice Get encrypted power attribute (only owner can decrypt)
    /// @param tokenId The token ID
    /// @return The encrypted power value
    function getEncryptedPower(uint256 tokenId) external view tokenExists(tokenId) returns (euint8) {
        return _attributes[tokenId].power;
    }

    /// @notice Get encrypted luck attribute (only owner can decrypt)
    /// @param tokenId The token ID
    /// @return The encrypted luck value
    function getEncryptedLuck(uint256 tokenId) external view tokenExists(tokenId) returns (euint8) {
        return _attributes[tokenId].luck;
    }

    // ============ Encrypted Comparison Functions ============

    /// @notice Compare power of two NFTs (encrypted result)
    /// @param tokenId1 First token ID
    /// @param tokenId2 Second token ID
    /// @return Encrypted boolean: true if token1 has more power
    function comparePower(uint256 tokenId1, uint256 tokenId2) 
        external 
        tokenExists(tokenId1) 
        tokenExists(tokenId2) 
        returns (ebool) 
    {
        ebool result = FHE.gt(_attributes[tokenId1].power, _attributes[tokenId2].power);
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        return result;
    }

    /// @notice Compare rarity of two NFTs (encrypted result)
    /// @param tokenId1 First token ID
    /// @param tokenId2 Second token ID
    /// @return Encrypted boolean: true if token1 is rarer
    function compareRarity(uint256 tokenId1, uint256 tokenId2) 
        external 
        tokenExists(tokenId1) 
        tokenExists(tokenId2) 
        returns (ebool) 
    {
        ebool result = FHE.gt(_attributes[tokenId1].rarity, _attributes[tokenId2].rarity);
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        return result;
    }

    /// @notice Compare luck of two NFTs (encrypted result)
    /// @param tokenId1 First token ID
    /// @param tokenId2 Second token ID
    /// @return Encrypted boolean: true if token1 has more luck
    function compareLuck(uint256 tokenId1, uint256 tokenId2) 
        external 
        tokenExists(tokenId1) 
        tokenExists(tokenId2) 
        returns (ebool) 
    {
        ebool result = FHE.gt(_attributes[tokenId1].luck, _attributes[tokenId2].luck);
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        return result;
    }

    // ============ Encrypted Boost Functions ============

    /// @notice Boost an NFT's power using an encrypted value (owner only)
    /// @param tokenId The token to boost
    /// @param boostAmount The encrypted boost amount
    /// @param inputProof The proof for the encrypted input
    function boostPower(
        uint256 tokenId, 
        externalEuint8 boostAmount, 
        bytes calldata inputProof
    ) external tokenExists(tokenId) {
        if (ownerOf(tokenId) != msg.sender) revert NotApprovedOrOwner();
        
        euint8 encryptedBoost = FHE.fromExternal(boostAmount, inputProof);
        _attributes[tokenId].power = FHE.add(_attributes[tokenId].power, encryptedBoost);
        
        // Cap at 100
        ebool exceeds100 = FHE.gt(_attributes[tokenId].power, FHE.asEuint8(100));
        _attributes[tokenId].power = FHE.select(
            exceeds100, 
            FHE.asEuint8(100), 
            _attributes[tokenId].power
        );

        FHE.allowThis(_attributes[tokenId].power);
        FHE.allow(_attributes[tokenId].power, msg.sender);
    }

    /// @notice Boost an NFT's luck using an encrypted value (owner only)
    /// @param tokenId The token to boost
    /// @param boostAmount The encrypted boost amount
    /// @param inputProof The proof for the encrypted input
    function boostLuck(
        uint256 tokenId, 
        externalEuint8 boostAmount, 
        bytes calldata inputProof
    ) external tokenExists(tokenId) {
        if (ownerOf(tokenId) != msg.sender) revert NotApprovedOrOwner();
        
        euint8 encryptedBoost = FHE.fromExternal(boostAmount, inputProof);
        _attributes[tokenId].luck = FHE.add(_attributes[tokenId].luck, encryptedBoost);
        
        // Cap at 100
        ebool exceeds100 = FHE.gt(_attributes[tokenId].luck, FHE.asEuint8(100));
        _attributes[tokenId].luck = FHE.select(
            exceeds100, 
            FHE.asEuint8(100), 
            _attributes[tokenId].luck
        );

        FHE.allowThis(_attributes[tokenId].luck);
        FHE.allow(_attributes[tokenId].luck, msg.sender);
    }

    // ============ ERC721 Standard Functions ============

    function balanceOf(address _owner) external view returns (uint256) {
        return _balances[_owner];
    }

    function ownerOf(uint256 tokenId) public view returns (address) {
        address tokenOwner = _owners[tokenId];
        if (tokenOwner == address(0)) revert TokenDoesNotExist();
        return tokenOwner;
    }

    function approve(address to, uint256 tokenId) external {
        address tokenOwner = ownerOf(tokenId);
        if (msg.sender != tokenOwner && !_operatorApprovals[tokenOwner][msg.sender]) {
            revert NotApprovedOrOwner();
        }
        _tokenApprovals[tokenId] = to;
        emit Approval(tokenOwner, to, tokenId);
    }

    function getApproved(uint256 tokenId) external view tokenExists(tokenId) returns (address) {
        return _tokenApprovals[tokenId];
    }

    function setApprovalForAll(address operator, bool approved) external {
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address _owner, address operator) external view returns (bool) {
        return _operatorApprovals[_owner][operator];
    }

    function transferFrom(address from, address to, uint256 tokenId) public {
        if (!_isApprovedOrOwner(msg.sender, tokenId)) revert NotApprovedOrOwner();
        if (to == address(0)) revert TransferToZeroAddress();

        // Clear approvals
        delete _tokenApprovals[tokenId];

        _balances[from]--;
        _balances[to]++;
        _owners[tokenId] = to;

        // Transfer encrypted attribute access to new owner
        FHE.allow(_attributes[tokenId].rarity, to);
        FHE.allow(_attributes[tokenId].power, to);
        FHE.allow(_attributes[tokenId].luck, to);

        emit Transfer(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId) external {
        transferFrom(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId, bytes calldata) external {
        transferFrom(from, to, tokenId);
    }

    // ============ View Functions ============

    function totalSupply() external view returns (uint256) {
        return _currentTokenId;
    }

    function tokenURI(uint256 tokenId) external view tokenExists(tokenId) returns (string memory) {
        return _tokenURIs[tokenId];
    }

    function setTokenURI(uint256 tokenId, string calldata uri) external onlyOwner tokenExists(tokenId) {
        _tokenURIs[tokenId] = uri;
    }

    // ============ Internal Functions ============

    function _exists(uint256 tokenId) internal view returns (bool) {
        return _owners[tokenId] != address(0);
    }

    function _isApprovedOrOwner(address spender, uint256 tokenId) internal view returns (bool) {
        address tokenOwner = ownerOf(tokenId);
        return (
            spender == tokenOwner || 
            _tokenApprovals[tokenId] == spender || 
            _operatorApprovals[tokenOwner][spender]
        );
    }

    // ============ Admin Functions ============

    function withdraw() external onlyOwner {
        payable(owner).transfer(address(this).balance);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        owner = newOwner;
    }
}
