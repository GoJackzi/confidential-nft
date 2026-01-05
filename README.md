# 🔐 Confidential NFT

> **Privacy-preserving NFTs with encrypted attributes powered by Zama fhEVM**

![Confidential NFT](https://img.shields.io/badge/fhEVM-Powered-8B5CF6)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636)
![License](https://img.shields.io/badge/License-MIT-green)

## 🌟 Overview

Confidential NFT is a cutting-edge NFT collection that leverages **Fully Homomorphic Encryption (FHE)** to keep NFT attributes private. Unlike traditional NFTs where all metadata is public, Confidential NFTs have encrypted attributes that only the owner can decrypt and reveal.

### Key Features

- 🔒 **Encrypted Attributes**: Rarity, Power, and Luck are stored as encrypted values on-chain
- 🎲 **FHE Randomness**: Attributes are generated using FHE random number generation
- 🔑 **Owner-Only Decryption**: Only the token owner can request attribute decryption via Gateway
- ⚔️ **Encrypted Comparisons**: Compare NFT power/rarity without revealing actual values
- ⚡ **Power Boosts**: Upgrade attributes using encrypted values (strategy stays secret!)
- 🔄 **Automatic Access Transfer**: When you transfer an NFT, decryption rights transfer too

## 📋 NFT Attributes

| Attribute | Range | Description |
|-----------|-------|-------------|
| ⭐ **Rarity** | 1-5 | Common, Uncommon, Rare, Epic, Legendary |
| ⚡ **Power** | 1-100 | Combat/utility strength |
| 🍀 **Luck** | 1-100 | Affects random outcomes |

## 🚀 Quick Start

### Prerequisites

- Node.js v20+
- npm or yarn
- MetaMask or compatible wallet
- Sepolia testnet ETH (for deployment/testing)

### Installation

```bash
# Clone the repository (or use as-is)
cd confidential-nft

# Install dependencies
npm install

# Set up environment variables
npx hardhat vars set MNEMONIC
npx hardhat vars set INFURA_API_KEY

# Optional: For contract verification
npx hardhat vars set ETHERSCAN_API_KEY
```

### Compile Contracts

```bash
npm run compile
```

### Run Tests (Local)

```bash
# Start local fhEVM node
npx hardhat node

# In another terminal, run tests
npm run test
```

### Deploy

```bash
# Deploy to local network
npx hardhat deploy --network localhost --tags ConfidentialNFT

# Deploy to Sepolia testnet
npx hardhat deploy --network sepolia --tags ConfidentialNFT

# Verify on Etherscan
npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

## 📁 Project Structure

```
confidential-nft/
├── contracts/
│   ├── ConfidentialNFT.sol    # Main NFT contract with FHE
│   └── FHECounter.sol         # Example counter (template)
├── deploy/
│   ├── deploy.ts              # Original template deploy
│   └── deployConfidentialNFT.ts # Confidential NFT deploy
├── frontend/
│   ├── index.html             # Main HTML
│   ├── styles.css             # Premium styling
│   └── app.js                 # Web3 integration
├── test/
│   ├── ConfidentialNFT.ts     # Comprehensive tests
│   └── FHECounter.ts          # Template tests
├── hardhat.config.ts          # Hardhat configuration
└── package.json               # Dependencies
```

## 🔧 Contract Functions

### Minting

```solidity
// Public mint (0.01 ETH)
function mint() external payable

// Owner airdrop (free)
function ownerMint(address to) external onlyOwner
```

### Reading Encrypted Attributes

```solidity
// Returns encrypted euint8 values (only owner can decrypt)
function getEncryptedRarity(uint256 tokenId) external view returns (euint8)
function getEncryptedPower(uint256 tokenId) external view returns (euint8)
function getEncryptedLuck(uint256 tokenId) external view returns (euint8)
```

### Decryption via Gateway

```solidity
// Request decryption (async via Gateway)
function requestRevealAttributes(uint256 tokenId) external returns (uint256 requestId)

// Gateway callback (emits AttributesRevealed event)
function revealCallback(uint256 requestId, uint8 rarity, uint8 power, uint8 luck) external
```

### Encrypted Operations

```solidity
// Compare power of two NFTs (returns encrypted boolean)
function comparePower(uint256 tokenId1, uint256 tokenId2) external view returns (ebool)

// Boost power with encrypted value
function boostPower(uint256 tokenId, externalEuint8 boostAmount, bytes calldata inputProof) external
```

## 🎨 Frontend

The project includes a beautiful, responsive frontend for interacting with the contract.

### Running the Frontend

```bash
# Option 1: Simple HTTP server
cd frontend
npx serve .

# Option 2: Python
cd frontend
python -m http.server 8080

# Option 3: Open index.html directly in browser
```

### Frontend Features

- 💎 Premium dark theme with glassmorphism
- 🎬 Smooth animations and micro-interactions
- 📱 Fully responsive design
- 🦊 MetaMask integration
- 🃏 Collection gallery with reveal functionality

### Configuring the Frontend

After deploying your contract, update `frontend/app.js`:

```javascript
const CONFIG = {
    contractAddress: "YOUR_DEPLOYED_CONTRACT_ADDRESS",
    chainId: 11155111, // Sepolia
    // ...
};
```

## 🧪 Testing

The test suite covers:

- ✅ Contract deployment
- ✅ Minting functionality
- ✅ Encrypted attribute generation
- ✅ Attribute decryption
- ✅ Encrypted comparisons
- ✅ Power boosts
- ✅ Transfers with access rights
- ✅ Approvals
- ✅ Admin functions

```bash
# Run all tests
npm run test

# Run with coverage
npm run coverage

# Run specific test file
npx hardhat test test/ConfidentialNFT.ts
```

## 🔐 How FHE Works

1. **Encryption**: Values are encrypted using Zama's FHE scheme
2. **Computation**: Operations like `FHE.add()`, `FHE.gt()` work on encrypted data
3. **Access Control**: `FHE.allow()` grants decryption rights to specific addresses
4. **Decryption**: Gateway handles async decryption requests

```solidity
// Example: Generate random encrypted rarity
euint8 rarity = FHE.rem(FHE.randomEuint8(), FHE.asEuint8(5));
rarity = FHE.add(rarity, FHE.asEuint8(1)); // 1-5

// Allow owner to decrypt
FHE.allow(rarity, tokenOwner);
```

## 📚 Resources

- [Zama fhEVM Documentation](https://docs.zama.ai/fhevm)
- [Hardhat Plugin Guide](https://docs.zama.ai/protocol/solidity-guides/development-guide/hardhat)
- [FHE Operations Reference](https://docs.zama.ai/protocol/solidity-guides/fhevm-library/operations)
- [Gateway & Decryption](https://docs.zama.ai/protocol/solidity-guides/fhevm-library/gateway)

## 🤝 Contributing

Contributions are welcome! Please read the contributing guidelines first.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- GitHub Issues: [Report bugs or request features](https://github.com/zama-ai/fhevm/issues)
- Discord: [Zama Community](https://discord.gg/zama)

---

Built with ❤️ using [Zama fhEVM](https://zama.ai)
