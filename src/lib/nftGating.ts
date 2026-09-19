import { ethers } from 'ethers';

const ERC721_MIN_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
];

const ERC1155_MIN_ABI = [
  'function balanceOf(address account, uint256 id) view returns (uint256)',
];

const RPC_ENDPOINTS = [
  process.env.NEXT_PUBLIC_RPC_URL,
  'https://mainnet.base.org',
  'https://cloudflare-eth.com',
  'https://rpc.ankr.com/eth',
  'https://base-rpc.publicnode.com',
  'https://ethereum-rpc.publicnode.com',
  'https://sepolia.base.org',
].filter(Boolean) as string[];

/**
 * Verifies on-chain if a wallet address currently holds at least 1 token from the specified contract address.
 * Multi-RPC with automatic fallback and ERC-721 / ERC-1155 standard compatibility.
 */
export async function verifyNftHolding(
  walletAddress?: string | null,
  contractAddress?: string | null,
  tokenId?: string | number | null
): Promise<boolean> {
  if (!walletAddress || !contractAddress) return false;

  const cleanWallet = walletAddress.trim();
  const cleanContract = contractAddress.trim();

  if (!ethers.isAddress(cleanWallet) || !ethers.isAddress(cleanContract)) {
    return false;
  }

  for (const rpc of RPC_ENDPOINTS) {
    try {
      const provider = new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true });

      // 1. Try ERC-721 balanceOf(owner)
      try {
        const erc721 = new ethers.Contract(cleanContract, ERC721_MIN_ABI, provider);
        const bal = await erc721.balanceOf(cleanWallet);
        if (BigInt(bal) > BigInt(0)) {
          return true;
        }
      } catch (erc721Err) {
        // If ERC-721 fails, attempt ERC-1155 if tokenId is provided
        if (tokenId !== undefined && tokenId !== null) {
          try {
            const erc1155 = new ethers.Contract(cleanContract, ERC1155_MIN_ABI, provider);
            const bal1155 = await erc1155.balanceOf(cleanWallet, BigInt(tokenId));
            if (BigInt(bal1155) > BigInt(0)) {
              return true;
            }
          } catch (e1155) {
            // Try next RPC
          }
        }
      }
    } catch (rpcErr) {
      continue;
    }
  }

  return false;
}
