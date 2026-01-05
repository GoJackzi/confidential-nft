/**
 * Confidential NFT - Frontend Application
 * Powered by Zama fhEVM
 */

// Contract ABI (subset of functions we need)
const CONTRACT_ABI = [
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function totalSupply() view returns (uint256)",
    "function balanceOf(address owner) view returns (uint256)",
    "function ownerOf(uint256 tokenId) view returns (address)",
    "function mint() payable",
    "function getEncryptedRarity(uint256 tokenId) view returns (bytes32)",
    "function getEncryptedPower(uint256 tokenId) view returns (bytes32)",
    "function getEncryptedLuck(uint256 tokenId) view returns (bytes32)",
    "function requestRevealAttributes(uint256 tokenId) returns (uint256)",
    "function transferFrom(address from, address to, uint256 tokenId)",
    "event NFTMinted(address indexed to, uint256 indexed tokenId)",
    "event AttributesRevealed(uint256 indexed tokenId, uint8 rarity, uint8 power, uint8 luck)",
    "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
];

// Configuration
const CONFIG = {
    contractAddress: "0xFbfa0670eF083C88953Cb25fd229B7d85829C943", // Deployed on Sepolia
    chainId: 11155111, // Sepolia
    chainName: "Sepolia",
    rpcUrl: "https://eth-sepolia.g.alchemy.com/v2/RSaO0kH_yHZrcI8-GfcF4YOT3t4bSDpQ",
    explorerUrl: "https://sepolia.etherscan.io",
    mintPrice: "0.01"
};

// Rarity names
const RARITY_NAMES = ["", "Common", "Uncommon", "Rare", "Epic", "Legendary"];
const RARITY_COLORS = ["", "#9CA3AF", "#10B981", "#3B82F6", "#8B5CF6", "#F59E0B"];

// App State
let state = {
    connected: false,
    account: null,
    provider: null,
    signer: null,
    contract: null,
    userNFTs: [],
    totalMinted: 0
};

// DOM Elements
const elements = {
    connectBtn: document.getElementById('connectBtn'),
    mintBtn: document.getElementById('mintBtn'),
    mintFromCollection: document.getElementById('mintFromCollection'),
    mintModal: document.getElementById('mintModal'),
    revealModal: document.getElementById('revealModal'),
    closeModal: document.getElementById('closeModal'),
    closeRevealModal: document.getElementById('closeRevealModal'),
    confirmMint: document.getElementById('confirmMint'),
    confirmReveal: document.getElementById('confirmReveal'),
    collectionGrid: document.getElementById('collectionGrid'),
    totalMinted: document.getElementById('totalMinted'),
    toast: document.getElementById('toast'),
    particles: document.getElementById('particles'),
    revealCard: document.getElementById('revealCard'),
    mintSpinner: document.getElementById('mintSpinner'),
    mintBtnText: document.getElementById('mintBtnText'),
    revealSpinner: document.getElementById('revealSpinner'),
    revealBtnText: document.getElementById('revealBtnText')
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initParticles();
    initEventListeners();
    checkWalletConnection();
});

// Create floating particles
function initParticles() {
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.left = `${Math.random() * 100}%`;
        particle.style.top = `${Math.random() * 100}%`;
        particle.style.animationDelay = `${Math.random() * 15}s`;
        particle.style.animationDuration = `${15 + Math.random() * 10}s`;
        elements.particles.appendChild(particle);
    }
}

// Event Listeners
function initEventListeners() {
    elements.connectBtn.addEventListener('click', connectWallet);
    elements.mintBtn.addEventListener('click', openMintModal);
    elements.mintFromCollection.addEventListener('click', openMintModal);
    elements.closeModal.addEventListener('click', closeMintModal);
    elements.closeRevealModal.addEventListener('click', closeRevealModal);
    elements.confirmMint.addEventListener('click', handleMint);
    elements.confirmReveal.addEventListener('click', handleReveal);

    // Close modals on backdrop click
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', () => {
            closeMintModal();
            closeRevealModal();
        });
    });

    // Smooth scroll for nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.querySelector(link.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

// Check if already connected
async function checkWalletConnection() {
    if (typeof window.ethereum !== 'undefined') {
        try {
            const accounts = await window.ethereum.request({ method: 'eth_accounts' });
            if (accounts.length > 0) {
                await connectWallet();
            }
        } catch (error) {
            console.log('Not connected');
        }
    }

    // Update stats even if not connected
    updateStats();
}

// Connect Wallet
async function connectWallet() {
    if (typeof window.ethereum === 'undefined') {
        showToast('Please install MetaMask to use this dApp', 'error');
        return;
    }

    try {
        // Request account access
        const accounts = await window.ethereum.request({
            method: 'eth_requestAccounts'
        });

        if (accounts.length === 0) {
            showToast('No accounts found', 'error');
            return;
        }

        // Initialize ethers
        state.provider = new ethers.BrowserProvider(window.ethereum);
        state.signer = await state.provider.getSigner();
        state.account = accounts[0];
        state.connected = true;

        // Check network
        const network = await state.provider.getNetwork();
        if (Number(network.chainId) !== CONFIG.chainId) {
            showToast(`Please switch to ${CONFIG.chainName} network`, 'error');
            await switchNetwork();
            return;
        }

        // Initialize contract if address is set
        if (CONFIG.contractAddress) {
            state.contract = new ethers.Contract(
                CONFIG.contractAddress,
                CONTRACT_ABI,
                state.signer
            );
        }

        // Update UI
        updateConnectButton();
        await loadUserNFTs();
        await updateStats();

        showToast('Wallet connected successfully!', 'success');

        // Listen for account changes
        window.ethereum.on('accountsChanged', handleAccountChange);
        window.ethereum.on('chainChanged', () => window.location.reload());

    } catch (error) {
        console.error('Connection error:', error);
        showToast('Failed to connect wallet', 'error');
    }
}

// Switch to correct network
async function switchNetwork() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: `0x${CONFIG.chainId.toString(16)}` }]
        });
    } catch (error) {
        console.error('Network switch error:', error);
        showToast('Please switch to Sepolia network manually', 'error');
    }
}

// Handle account change
async function handleAccountChange(accounts) {
    if (accounts.length === 0) {
        state.connected = false;
        state.account = null;
        updateConnectButton();
        showToast('Wallet disconnected', 'error');
    } else {
        state.account = accounts[0];
        state.signer = await state.provider.getSigner();
        if (CONFIG.contractAddress) {
            state.contract = new ethers.Contract(
                CONFIG.contractAddress,
                CONTRACT_ABI,
                state.signer
            );
        }
        updateConnectButton();
        await loadUserNFTs();
    }
}

// Update connect button
function updateConnectButton() {
    if (state.connected && state.account) {
        const shortAddress = `${state.account.slice(0, 6)}...${state.account.slice(-4)}`;
        elements.connectBtn.innerHTML = `
            <span class="btn-icon">✓</span>
            <span class="btn-text">${shortAddress}</span>
        `;
        elements.connectBtn.classList.add('connected');
    } else {
        elements.connectBtn.innerHTML = `
            <span class="btn-icon">🔐</span>
            <span class="btn-text">Connect Wallet</span>
        `;
        elements.connectBtn.classList.remove('connected');
    }
}

// Update statistics
async function updateStats() {
    if (state.contract) {
        try {
            const totalSupply = await state.contract.totalSupply();
            state.totalMinted = Number(totalSupply);
            elements.totalMinted.textContent = state.totalMinted.toLocaleString();
        } catch (error) {
            console.log('Could not fetch stats:', error);
        }
    }
}

// Load user's NFTs
async function loadUserNFTs() {
    if (!state.connected || !state.contract) {
        renderCollection([]);
        return;
    }

    try {
        const balance = await state.contract.balanceOf(state.account);
        const nfts = [];

        // Get total supply to iterate through tokens
        const totalSupply = await state.contract.totalSupply();

        for (let i = 0; i < Number(totalSupply); i++) {
            try {
                const owner = await state.contract.ownerOf(i);
                if (owner.toLowerCase() === state.account.toLowerCase()) {
                    nfts.push({
                        tokenId: i,
                        encryptedRarity: null,
                        encryptedPower: null,
                        encryptedLuck: null,
                        revealed: false
                    });
                }
            } catch (e) {
                // Token doesn't exist or error
            }
        }

        state.userNFTs = nfts;
        renderCollection(nfts);

    } catch (error) {
        console.error('Error loading NFTs:', error);
        renderCollection([]);
    }
}

// Render collection
function renderCollection(nfts) {
    if (nfts.length === 0) {
        elements.collectionGrid.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🔐</div>
                <h3>No NFTs Yet</h3>
                <p>Connect your wallet and mint your first Confidential NFT</p>
                <button class="primary-btn" id="mintFromCollectionInner">Mint Now</button>
            </div>
        `;
        document.getElementById('mintFromCollectionInner')?.addEventListener('click', openMintModal);
        return;
    }

    elements.collectionGrid.innerHTML = nfts.map(nft => `
        <div class="collection-card" data-token-id="${nft.tokenId}">
            <div class="nft-image">
                <span class="token-id">#${nft.tokenId}</span>
                <div class="mystery-display">🔐</div>
            </div>
            <div class="card-info">
                <div class="card-name">Confidential #${nft.tokenId}</div>
                <div class="card-status">
                    <span class="lock-icon">🔒</span>
                    <span>Attributes Encrypted</span>
                </div>
            </div>
            <div class="card-actions">
                <button class="card-btn reveal" onclick="openRevealModal(${nft.tokenId})">Reveal</button>
                <button class="card-btn boost" onclick="openBoostModal(${nft.tokenId})">Boost</button>
            </div>
        </div>
    `).join('');
}

// Open Mint Modal
function openMintModal() {
    if (!state.connected) {
        showToast('Please connect your wallet first', 'error');
        return;
    }
    elements.mintModal.classList.add('active');
}

// Close Mint Modal
function closeMintModal() {
    elements.mintModal.classList.remove('active');
}

// Handle Mint
async function handleMint() {
    if (!state.connected || !state.contract) {
        showToast('Please connect your wallet first', 'error');
        return;
    }

    // Show loading state
    elements.mintSpinner.classList.remove('hidden');
    elements.mintBtnText.textContent = 'Minting...';
    elements.confirmMint.disabled = true;

    try {
        const mintPrice = ethers.parseEther(CONFIG.mintPrice);
        const tx = await state.contract.mint({ value: mintPrice });

        showToast('Transaction submitted! Waiting for confirmation...', 'success');

        const receipt = await tx.wait();

        // Find the NFTMinted event
        const mintEvent = receipt.logs.find(log => {
            try {
                const parsed = state.contract.interface.parseLog(log);
                return parsed?.name === 'NFTMinted';
            } catch {
                return false;
            }
        });

        if (mintEvent) {
            const parsed = state.contract.interface.parseLog(mintEvent);
            const tokenId = parsed.args.tokenId;
            showToast(`NFT #${tokenId} minted successfully!`, 'success');
        } else {
            showToast('NFT minted successfully!', 'success');
        }

        closeMintModal();
        await loadUserNFTs();
        await updateStats();

    } catch (error) {
        console.error('Mint error:', error);
        if (error.code === 'ACTION_REJECTED') {
            showToast('Transaction cancelled', 'error');
        } else {
            showToast('Minting failed. Please try again.', 'error');
        }
    } finally {
        elements.mintSpinner.classList.add('hidden');
        elements.mintBtnText.textContent = 'Confirm Mint';
        elements.confirmMint.disabled = false;
    }
}

// Open Reveal Modal
window.openRevealModal = function (tokenId) {
    if (!state.connected) {
        showToast('Please connect your wallet first', 'error');
        return;
    }

    // Populate reveal card
    elements.revealCard.innerHTML = `
        <div class="reveal-header">
            <div class="reveal-icon">🔐</div>
            <div>
                <div class="reveal-title">Confidential NFT</div>
                <div class="reveal-id">Token #${tokenId}</div>
            </div>
        </div>
        <div class="reveal-attributes">
            <div class="reveal-attr">
                <span class="reveal-attr-label">⭐ Rarity</span>
                <span class="reveal-attr-value encrypted">████</span>
            </div>
            <div class="reveal-attr">
                <span class="reveal-attr-label">⚡ Power</span>
                <span class="reveal-attr-value encrypted">████</span>
            </div>
            <div class="reveal-attr">
                <span class="reveal-attr-label">🍀 Luck</span>
                <span class="reveal-attr-value encrypted">████</span>
            </div>
        </div>
    `;

    elements.revealModal.dataset.tokenId = tokenId;
    elements.revealModal.classList.add('active');
};

// Close Reveal Modal
function closeRevealModal() {
    elements.revealModal.classList.remove('active');
}

// Handle Reveal
async function handleReveal() {
    const tokenId = elements.revealModal.dataset.tokenId;

    if (!state.connected || !state.contract) {
        showToast('Please connect your wallet first', 'error');
        return;
    }

    elements.revealSpinner.classList.remove('hidden');
    elements.revealBtnText.textContent = 'Requesting...';
    elements.confirmReveal.disabled = true;

    try {
        const tx = await state.contract.requestRevealAttributes(tokenId);
        showToast('Decryption request submitted!', 'success');

        const receipt = await tx.wait();

        showToast('Decryption requested! Attributes will be revealed via Gateway callback.', 'success');
        closeRevealModal();

        // Listen for AttributesRevealed event
        state.contract.on('AttributesRevealed', (revealedTokenId, rarity, power, luck) => {
            if (Number(revealedTokenId) === Number(tokenId)) {
                showRevealedAttributes(tokenId, rarity, power, luck);
            }
        });

    } catch (error) {
        console.error('Reveal error:', error);
        if (error.code === 'ACTION_REJECTED') {
            showToast('Transaction cancelled', 'error');
        } else if (error.message.includes('DecryptionPending')) {
            showToast('Decryption already pending for this NFT', 'error');
        } else {
            showToast('Reveal request failed', 'error');
        }
    } finally {
        elements.revealSpinner.classList.add('hidden');
        elements.revealBtnText.textContent = 'Request Decryption';
        elements.confirmReveal.disabled = false;
    }
}

// Show revealed attributes
function showRevealedAttributes(tokenId, rarity, power, luck) {
    const card = document.querySelector(`[data-token-id="${tokenId}"]`);
    if (card) {
        const rarityName = RARITY_NAMES[rarity] || 'Unknown';
        const rarityColor = RARITY_COLORS[rarity] || '#FFFFFF';

        card.querySelector('.card-status').innerHTML = `
            <span style="color: ${rarityColor}">⭐ ${rarityName}</span>
            <span>⚡ ${power}</span>
            <span>🍀 ${luck}</span>
        `;
    }

    showToast(`NFT #${tokenId} revealed: ${RARITY_NAMES[rarity]}, Power ${power}, Luck ${luck}`, 'success');
}

// Open Boost Modal (placeholder)
window.openBoostModal = function (tokenId) {
    showToast('Boost feature coming soon!', 'success');
};

// Show Toast
function showToast(message, type = 'success') {
    const toast = elements.toast;
    toast.className = `toast ${type} show`;
    toast.querySelector('.toast-icon').textContent = type === 'success' ? '✓' : '✗';
    toast.querySelector('.toast-message').textContent = message;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}

// Utility: Format address
function formatAddress(address) {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Initialize scroll animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe elements for scroll animations
document.querySelectorAll('.feature-card, .step').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    observer.observe(el);
});

// Demo mode for testing without contract
window.enableDemoMode = function () {
    console.log('Demo mode enabled - simulating NFT data');
    state.userNFTs = [
        { tokenId: 0, revealed: false },
        { tokenId: 1, revealed: false },
        { tokenId: 2, revealed: false }
    ];
    renderCollection(state.userNFTs);
    elements.totalMinted.textContent = '3';
};

console.log('Confidential NFT dApp loaded!');
console.log('To test without a deployed contract, run: enableDemoMode()');
