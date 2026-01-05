import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
    const { deployer } = await hre.getNamedAccounts();
    const { deploy } = hre.deployments;

    console.log("Deploying ConfidentialNFT with account:", deployer);

    const deployedConfidentialNFT = await deploy("ConfidentialNFT", {
        from: deployer,
        log: true,
        waitConfirmations: 1,
    });

    console.log(`✅ ConfidentialNFT deployed at: ${deployedConfidentialNFT.address}`);
    console.log(`\n📋 Contract Details:`);
    console.log(`   Name: Confidential NFT`);
    console.log(`   Symbol: CNFT`);
    console.log(`   Max Supply: 10,000`);
    console.log(`   Mint Price: 0.01 ETH`);
    console.log(`\n🔐 Features:`);
    console.log(`   - Encrypted Rarity (1-5)`);
    console.log(`   - Encrypted Power (1-100)`);
    console.log(`   - Encrypted Luck (1-100)`);
    console.log(`   - Only owner can decrypt attributes`);
};

export default func;
func.id = "deploy_confidentialNFT";
func.tags = ["ConfidentialNFT"];
