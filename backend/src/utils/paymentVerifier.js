const { ethers } = require('ethers');

// Initialize provider (Base Sepolia)
const NETWORK_RPC = process.env.NETWORK_RPC || 'https://sepolia.base.org';
const provider = new ethers.JsonRpcProvider(NETWORK_RPC);

// The Admin Wallet that MUST receive the funds
// Hardcoded fallback matches src/lib/env.ts for safety
const ADMIN_WALLET = process.env.ADMIN_WALLET ||
    process.env.NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA ||
    "0x61846dcd0c6cc7e4d7c640ebfb1d0a2c159b632e";

/**
 * Verify a transaction on the blockchain
 * @param {string} txHash - The transaction hash to verify
 * @param {string} expectedAmount - Expected amount in ETH (e.g. "0.00035")
 * @returns {Promise<{valid: boolean, error?: string}>}
 */
async function verifyTransaction(txHash, expectedAmount) {
    try {
        if (!txHash || !txHash.startsWith('0x')) {
            return { valid: false, error: 'Invalid transaction hash format' };
        }

        console.log(`[Verifier] Checking TX: ${txHash} for ${expectedAmount} ETH`);

        // 1. Fetch Transaction
        const tx = await provider.getTransaction(txHash);
        if (!tx) {
            return { valid: false, error: 'Transaction not found on chain' };
        }

        // 2. Fetch Receipt (Confirm it was mined and successful)
        const receipt = await provider.getTransactionReceipt(txHash);
        if (!receipt) {
            return { valid: false, error: 'Transaction pending or not mined' };
        }
        if (receipt.status !== 1) {
            return { valid: false, error: 'Transaction status is failed/reverted' };
        }

        // 3. Verify Recipient (Defeats "Change Recipient" Attack)
        if (!tx.to) {
            return { valid: false, error: 'Transaction is a contract creation, not a transfer' };
        }

        if (tx.to.toLowerCase() !== ADMIN_WALLET.toLowerCase()) {
            return {
                valid: false,
                error: `Invalid Recipient. Sent to: ${tx.to}, Expected: ${ADMIN_WALLET}`
            };
        }

        // 4. Verify Amount
        // ethers v6 uses value directly as bigint
        const requiredWei = ethers.parseEther(expectedAmount);
        if (tx.value < requiredWei) {
            const paidEth = ethers.formatEther(tx.value);
            return {
                valid: false,
                error: `Insufficient payment. Paid: ${paidEth} ETH, Required: ${expectedAmount} ETH`
            };
        }

        console.log(`[Verifier] TX Validated: ${txHash}`);
        return { valid: true };

    } catch (error) {
        console.error('Payment Verification Error:', error);
        return { valid: false, error: error.message };
    }
}

module.exports = { verifyTransaction };
