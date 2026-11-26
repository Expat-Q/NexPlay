const { ethers } = require('ethers');

const blockchainConfig = require('../config/blockchain.config');

// The payment contract lives on the escrow chain, not the app's default network.
const NETWORK_RPC =
  process.env.NETWORK_RPC || blockchainConfig.chains[blockchainConfig.escrowChainId]?.rpcUrl;
const provider = NETWORK_RPC ? new ethers.JsonRpcProvider(NETWORK_RPC, undefined, { staticNetwork: true }) : null;

// The Admin Wallet that MUST receive the funds
// Hardcoded fallback matches src/lib/env.ts for safety
const ADMIN_WALLET = process.env.ADMIN_WALLET ||
    process.env.CONTRACT_ADDRESS ||
    process.env.NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA ||
    "0x5287BCD4a35F3E174E2c91A151a74BfD9Ef95C4F";

// ERC20 Transfer Function Selector (keccak256("transfer(address,uint256)"))
// 0xa9059cbb
const ERC20_TRANSFER_SELECTOR = "0xa9059cbb";

/**
 * Verify a transaction on the blockchain (ETH or ERC20)
 * @param {string} txHash - The transaction hash to verify
 * @param {string} expectedAmount - Expected value. For ETH use "0.00035". For USDC use "0.5" (human readable).
 * @param {boolean} isERC20 - Set to true for USDC/ERC20 verification
 * @returns {Promise<{valid: boolean, error?: string}>}
 */
async function verifyTransaction(txHash, expectedAmount, isERC20 = false) {
    try {
        if (!txHash || !txHash.startsWith('0x')) {
            return { valid: false, error: 'Invalid transaction hash format' };
        }

        console.log(`[Verifier] Checking TX: ${txHash} for ${expectedAmount} ${isERC20 ? 'USDC' : 'ETH'}`);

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

        // 3. Verify Recipient & Amount
        if (isERC20) {
            // --- ERC20 VERIFICATION ---
            // For ERC20, tx.to is the Token Contract, NOT the Admin Wallet.
            // The actual recipient is inside tx.data (encoded).

            if (!tx.data || tx.data === '0x') {
                return { valid: false, error: 'This is not an ERC20 transfer (no data)' };
            }

            const allowedTokens = ['0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'.toLowerCase()];
            if (!tx.to || !allowedTokens.includes(tx.to.toLowerCase())) {
                return { valid: false, error: 'Invalid token contract' };
            }

            // Start parsing data
            // Function Signature (First 4 bytes)
            const selector = tx.data.slice(0, 10); // "0x" + 8 chars
            if (selector.toLowerCase() !== ERC20_TRANSFER_SELECTOR) {
                return { valid: false, error: `Invalid Method: ${selector}, Expected transfer(0xa9059cbb)` };
            }

            // Decode Parameters using Interface
            const iface = new ethers.Interface(["function transfer(address to, uint256 amount)"]);
            let decoded;
            try {
                decoded = iface.decodeFunctionData("transfer", tx.data);
            } catch (e) {
                return { valid: false, error: 'Failed to decode ERC20 data' };
            }

            const recipient = decoded[0];
            const amount = decoded[1]; // BigInt

            // Check Recipient
            if (recipient.toLowerCase() !== ADMIN_WALLET.toLowerCase()) {
                return {
                    valid: false,
                    error: `Invalid ERC20 Recipient. Sent to: ${recipient}, Expected: ${ADMIN_WALLET}`
                };
            }

            // Check Amount (USDC has 6 decimals)
            const requiredUnits = ethers.parseUnits(expectedAmount, 6);
            if (amount < requiredUnits) {
                return {
                    valid: false,
                    error: `Insufficient USDC. Paid: ${ethers.formatUnits(amount, 6)}, Required: ${expectedAmount}`
                };
            }

        } else {
            // --- ETH VERIFICATION ---
            if (!tx.to) {
                return { valid: false, error: 'Transaction is a contract creation' };
            }

            if (tx.to.toLowerCase() !== ADMIN_WALLET.toLowerCase()) {
                return {
                    valid: false,
                    error: `Invalid Recipient. Sent to: ${tx.to}, Expected: ${ADMIN_WALLET}`
                };
            }

            // Verify Amount (ETH has 18 decimals)
            const requiredWei = ethers.parseEther(expectedAmount);
            if (tx.value < requiredWei) {
                const paidEth = ethers.formatEther(tx.value);
                return {
                    valid: false,
                    error: `Insufficient payment. Paid: ${paidEth} ETH, Required: ${expectedAmount} ETH`
                };
            }
        }

        console.log(`[Verifier] TX Validated: ${txHash}`);
        return { valid: true };

    } catch (error) {
        console.error('Payment Verification Error:', error);
        return { valid: false, error: error.message };
    }
}

module.exports = { verifyTransaction };
