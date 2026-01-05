import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { ConfidentialNFT, ConfidentialNFT__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
    deployer: HardhatEthersSigner;
    alice: HardhatEthersSigner;
    bob: HardhatEthersSigner;
};

async function deployFixture() {
    const factory = (await ethers.getContractFactory("ConfidentialNFT")) as ConfidentialNFT__factory;
    const nftContract = (await factory.deploy()) as ConfidentialNFT;
    const nftContractAddress = await nftContract.getAddress();

    return { nftContract, nftContractAddress };
}

describe("ConfidentialNFT", function () {
    let signers: Signers;
    let nftContract: ConfidentialNFT;
    let nftContractAddress: string;

    before(async function () {
        const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
        signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
    });

    beforeEach(async function () {
        // Check whether the tests are running against an FHEVM mock environment
        if (!fhevm.isMock) {
            console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
            this.skip();
        }

        ({ nftContract, nftContractAddress } = await deployFixture());
    });

    describe("Deployment", function () {
        it("should have correct name and symbol", async function () {
            expect(await nftContract.name()).to.eq("Confidential NFT");
            expect(await nftContract.symbol()).to.eq("CNFT");
        });

        it("should set deployer as owner", async function () {
            expect(await nftContract.owner()).to.eq(signers.deployer.address);
        });

        it("should have zero total supply initially", async function () {
            expect(await nftContract.totalSupply()).to.eq(0);
        });

        it("should have correct mint price and max supply constants", async function () {
            expect(await nftContract.MINT_PRICE()).to.eq(ethers.parseEther("0.01"));
            expect(await nftContract.MAX_SUPPLY()).to.eq(10000);
        });
    });

    describe("Minting", function () {
        it("should mint NFT with correct payment", async function () {
            const mintPrice = ethers.parseEther("0.01");

            const tx = await nftContract.connect(signers.alice).mint({ value: mintPrice });
            await tx.wait();

            expect(await nftContract.ownerOf(0)).to.eq(signers.alice.address);
            expect(await nftContract.balanceOf(signers.alice.address)).to.eq(1);
            expect(await nftContract.totalSupply()).to.eq(1);
        });

        it("should revert with insufficient payment", async function () {
            const insufficientPayment = ethers.parseEther("0.005");

            await expect(
                nftContract.connect(signers.alice).mint({ value: insufficientPayment })
            ).to.be.revertedWithCustomError(nftContract, "InsufficientPayment");
        });

        it("should allow owner to mint for free", async function () {
            const tx = await nftContract.connect(signers.deployer).ownerMint(signers.alice.address);
            await tx.wait();

            expect(await nftContract.ownerOf(0)).to.eq(signers.alice.address);
        });

        it("should emit NFTMinted event", async function () {
            const mintPrice = ethers.parseEther("0.01");

            await expect(nftContract.connect(signers.alice).mint({ value: mintPrice }))
                .to.emit(nftContract, "NFTMinted")
                .withArgs(signers.alice.address, 0);
        });

        it("should increment token IDs correctly", async function () {
            const mintPrice = ethers.parseEther("0.01");

            await nftContract.connect(signers.alice).mint({ value: mintPrice });
            await nftContract.connect(signers.bob).mint({ value: mintPrice });

            expect(await nftContract.ownerOf(0)).to.eq(signers.alice.address);
            expect(await nftContract.ownerOf(1)).to.eq(signers.bob.address);
            expect(await nftContract.totalSupply()).to.eq(2);
        });
    });

    describe("Encrypted Attributes", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
        });

        it("should generate encrypted rarity attribute", async function () {
            const encryptedRarity = await nftContract.getEncryptedRarity(0);
            // Encrypted value should not be zero (it's initialized)
            expect(encryptedRarity).to.not.eq(ethers.ZeroHash);
        });

        it("should generate encrypted power attribute", async function () {
            const encryptedPower = await nftContract.getEncryptedPower(0);
            expect(encryptedPower).to.not.eq(ethers.ZeroHash);
        });

        it("should generate encrypted luck attribute", async function () {
            const encryptedLuck = await nftContract.getEncryptedLuck(0);
            expect(encryptedLuck).to.not.eq(ethers.ZeroHash);
        });

        it("owner should be able to decrypt rarity", async function () {
            const encryptedRarity = await nftContract.getEncryptedRarity(0);

            const clearRarity = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedRarity,
                nftContractAddress,
                signers.alice,
            );

            // Rarity should be between 1 and 5
            expect(clearRarity).to.be.gte(1);
            expect(clearRarity).to.be.lte(5);
        });

        it("owner should be able to decrypt power", async function () {
            const encryptedPower = await nftContract.getEncryptedPower(0);

            const clearPower = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedPower,
                nftContractAddress,
                signers.alice,
            );

            // Power should be between 1 and 100
            expect(clearPower).to.be.gte(1);
            expect(clearPower).to.be.lte(100);
        });

        it("owner should be able to decrypt luck", async function () {
            const encryptedLuck = await nftContract.getEncryptedLuck(0);

            const clearLuck = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedLuck,
                nftContractAddress,
                signers.alice,
            );

            // Luck should be between 1 and 100
            expect(clearLuck).to.be.gte(1);
            expect(clearLuck).to.be.lte(100);
        });

        it("should revert when querying non-existent token", async function () {
            await expect(nftContract.getEncryptedRarity(999))
                .to.be.revertedWithCustomError(nftContract, "TokenDoesNotExist");
        });
    });

    describe("Encrypted Comparisons", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            // Mint two NFTs
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
            await nftContract.connect(signers.bob).mint({ value: mintPrice });
        });

        it("should compare power of two NFTs (encrypted result)", async function () {
            const encryptedComparison = await nftContract.comparePower(0, 1);
            // Result should be an encrypted boolean (not zero)
            expect(encryptedComparison).to.not.eq(ethers.ZeroHash);
        });

        it("should compare rarity of two NFTs (encrypted result)", async function () {
            const encryptedComparison = await nftContract.compareRarity(0, 1);
            expect(encryptedComparison).to.not.eq(ethers.ZeroHash);
        });

        it("should compare luck of two NFTs (encrypted result)", async function () {
            const encryptedComparison = await nftContract.compareLuck(0, 1);
            expect(encryptedComparison).to.not.eq(ethers.ZeroHash);
        });
    });

    describe("Power Boost", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
        });

        it("should boost NFT power with encrypted value", async function () {
            // Get initial power
            const encryptedPowerBefore = await nftContract.getEncryptedPower(0);
            const clearPowerBefore = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedPowerBefore,
                nftContractAddress,
                signers.alice,
            );

            // Create encrypted boost amount
            const boostAmount = 5;
            const encryptedBoost = await fhevm
                .createEncryptedInput(nftContractAddress, signers.alice.address)
                .add8(boostAmount)
                .encrypt();

            // Apply boost
            const tx = await nftContract
                .connect(signers.alice)
                .boostPower(0, encryptedBoost.handles[0], encryptedBoost.inputProof);
            await tx.wait();

            // Get power after boost
            const encryptedPowerAfter = await nftContract.getEncryptedPower(0);
            const clearPowerAfter = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedPowerAfter,
                nftContractAddress,
                signers.alice,
            );

            // Power should have increased (capped at 100)
            const expectedPower = Math.min(Number(clearPowerBefore) + boostAmount, 100);
            expect(clearPowerAfter).to.eq(expectedPower);
        });

        it("should not allow non-owner to boost power", async function () {
            const boostAmount = 5;
            const encryptedBoost = await fhevm
                .createEncryptedInput(nftContractAddress, signers.bob.address)
                .add8(boostAmount)
                .encrypt();

            await expect(
                nftContract
                    .connect(signers.bob)
                    .boostPower(0, encryptedBoost.handles[0], encryptedBoost.inputProof)
            ).to.be.revertedWithCustomError(nftContract, "NotApprovedOrOwner");
        });

        it("should cap power boost at 100", async function () {
            // Boost by a large amount to test cap
            const boostAmount = 200;
            const encryptedBoost = await fhevm
                .createEncryptedInput(nftContractAddress, signers.alice.address)
                .add8(boostAmount)
                .encrypt();

            const tx = await nftContract
                .connect(signers.alice)
                .boostPower(0, encryptedBoost.handles[0], encryptedBoost.inputProof);
            await tx.wait();

            const encryptedPowerAfter = await nftContract.getEncryptedPower(0);
            const clearPowerAfter = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedPowerAfter,
                nftContractAddress,
                signers.alice,
            );

            // Power should be capped at 100
            expect(clearPowerAfter).to.be.lte(100);
        });
    });

    describe("Luck Boost", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
        });

        it("should boost NFT luck with encrypted value", async function () {
            const encryptedLuckBefore = await nftContract.getEncryptedLuck(0);
            const clearLuckBefore = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedLuckBefore,
                nftContractAddress,
                signers.alice,
            );

            const boostAmount = 10;
            const encryptedBoost = await fhevm
                .createEncryptedInput(nftContractAddress, signers.alice.address)
                .add8(boostAmount)
                .encrypt();

            const tx = await nftContract
                .connect(signers.alice)
                .boostLuck(0, encryptedBoost.handles[0], encryptedBoost.inputProof);
            await tx.wait();

            const encryptedLuckAfter = await nftContract.getEncryptedLuck(0);
            const clearLuckAfter = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedLuckAfter,
                nftContractAddress,
                signers.alice,
            );

            const expectedLuck = Math.min(Number(clearLuckBefore) + boostAmount, 100);
            expect(clearLuckAfter).to.eq(expectedLuck);
        });
    });

    describe("Transfers", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
        });

        it("should transfer NFT to new owner", async function () {
            await nftContract.connect(signers.alice).transferFrom(
                signers.alice.address,
                signers.bob.address,
                0
            );

            expect(await nftContract.ownerOf(0)).to.eq(signers.bob.address);
            expect(await nftContract.balanceOf(signers.alice.address)).to.eq(0);
            expect(await nftContract.balanceOf(signers.bob.address)).to.eq(1);
        });

        it("should transfer encrypted attribute access to new owner", async function () {
            // Transfer to Bob
            await nftContract.connect(signers.alice).transferFrom(
                signers.alice.address,
                signers.bob.address,
                0
            );

            // Bob should now be able to decrypt attributes
            const encryptedRarity = await nftContract.getEncryptedRarity(0);
            const clearRarity = await fhevm.userDecryptEuint(
                FhevmType.euint8,
                encryptedRarity,
                nftContractAddress,
                signers.bob,
            );

            expect(clearRarity).to.be.gte(1);
            expect(clearRarity).to.be.lte(5);
        });

        it("should emit Transfer event", async function () {
            await expect(
                nftContract.connect(signers.alice).transferFrom(
                    signers.alice.address,
                    signers.bob.address,
                    0
                )
            )
                .to.emit(nftContract, "Transfer")
                .withArgs(signers.alice.address, signers.bob.address, 0);
        });

        it("should revert transfer to zero address", async function () {
            await expect(
                nftContract.connect(signers.alice).transferFrom(
                    signers.alice.address,
                    ethers.ZeroAddress,
                    0
                )
            ).to.be.revertedWithCustomError(nftContract, "TransferToZeroAddress");
        });

        it("should revert transfer by non-owner", async function () {
            await expect(
                nftContract.connect(signers.bob).transferFrom(
                    signers.alice.address,
                    signers.bob.address,
                    0
                )
            ).to.be.revertedWithCustomError(nftContract, "NotApprovedOrOwner");
        });
    });

    describe("Approvals", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
        });

        it("should approve address for token", async function () {
            await nftContract.connect(signers.alice).approve(signers.bob.address, 0);
            expect(await nftContract.getApproved(0)).to.eq(signers.bob.address);
        });

        it("should allow approved address to transfer", async function () {
            await nftContract.connect(signers.alice).approve(signers.bob.address, 0);

            await nftContract.connect(signers.bob).transferFrom(
                signers.alice.address,
                signers.bob.address,
                0
            );

            expect(await nftContract.ownerOf(0)).to.eq(signers.bob.address);
        });

        it("should set approval for all", async function () {
            await nftContract.connect(signers.alice).setApprovalForAll(signers.bob.address, true);
            expect(await nftContract.isApprovedForAll(signers.alice.address, signers.bob.address)).to.be.true;
        });

        it("should allow operator to transfer", async function () {
            await nftContract.connect(signers.alice).setApprovalForAll(signers.bob.address, true);

            await nftContract.connect(signers.bob).transferFrom(
                signers.alice.address,
                signers.deployer.address,
                0
            );

            expect(await nftContract.ownerOf(0)).to.eq(signers.deployer.address);
        });

        it("should clear approval after transfer", async function () {
            await nftContract.connect(signers.alice).approve(signers.bob.address, 0);

            await nftContract.connect(signers.bob).transferFrom(
                signers.alice.address,
                signers.bob.address,
                0
            );

            expect(await nftContract.getApproved(0)).to.eq(ethers.ZeroAddress);
        });

        it("should emit Approval event", async function () {
            await expect(nftContract.connect(signers.alice).approve(signers.bob.address, 0))
                .to.emit(nftContract, "Approval")
                .withArgs(signers.alice.address, signers.bob.address, 0);
        });
    });

    describe("Admin Functions", function () {
        it("should allow owner to withdraw funds", async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });

            const balanceBefore = await ethers.provider.getBalance(signers.deployer.address);

            const tx = await nftContract.connect(signers.deployer).withdraw();
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const balanceAfter = await ethers.provider.getBalance(signers.deployer.address);

            expect(balanceAfter - balanceBefore + gasUsed).to.eq(mintPrice);
        });

        it("should allow owner to transfer ownership", async function () {
            await nftContract.connect(signers.deployer).transferOwnership(signers.alice.address);
            expect(await nftContract.owner()).to.eq(signers.alice.address);
        });

        it("should not allow non-owner to withdraw", async function () {
            await expect(
                nftContract.connect(signers.alice).withdraw()
            ).to.be.revertedWithCustomError(nftContract, "NotOwner");
        });

        it("should not allow non-owner to transfer ownership", async function () {
            await expect(
                nftContract.connect(signers.alice).transferOwnership(signers.bob.address)
            ).to.be.revertedWithCustomError(nftContract, "NotOwner");
        });

        it("should not allow non-owner to owner mint", async function () {
            await expect(
                nftContract.connect(signers.alice).ownerMint(signers.bob.address)
            ).to.be.revertedWithCustomError(nftContract, "NotOwner");
        });
    });

    describe("Token URI", function () {
        beforeEach(async function () {
            const mintPrice = ethers.parseEther("0.01");
            await nftContract.connect(signers.alice).mint({ value: mintPrice });
        });

        it("should allow owner to set token URI", async function () {
            const uri = "ipfs://QmTest123";
            await nftContract.connect(signers.deployer).setTokenURI(0, uri);
            expect(await nftContract.tokenURI(0)).to.eq(uri);
        });

        it("should not allow non-owner to set token URI", async function () {
            await expect(
                nftContract.connect(signers.alice).setTokenURI(0, "test")
            ).to.be.revertedWithCustomError(nftContract, "NotOwner");
        });
    });
});
