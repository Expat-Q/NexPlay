/**
 * NexPlay Verified Arena — Multi-Chain Tournament Prize Escrow Registry
 * Maps supported networks to their authoritative on-chain escrow contracts and ABIs.
 */

export const XLAYER_TESTNET_ESCROW = '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3' as const;
export const BASE_SEPOLIA_ESCROW = '0x4A591bD5f4bf04f68B84475189Efe4753aC67962' as const;

export const ESCROW_CONTRACT_ADDRESSES: Record<number, `0x${string}`> = {
  // OKX X Layer Testnet (Chain ID 1952 / 195)
  1952: (process.env.NEXT_PUBLIC_XLAYER_TESTNET_ESCROW_ADDRESS || XLAYER_TESTNET_ESCROW) as `0x${string}`,
  195: (process.env.NEXT_PUBLIC_XLAYER_TESTNET_ESCROW_ADDRESS || XLAYER_TESTNET_ESCROW) as `0x${string}`,
  // OKX X Layer Mainnet (Chain ID 196)
  196: (process.env.NEXT_PUBLIC_XLAYER_MAINNET_ESCROW_ADDRESS || XLAYER_TESTNET_ESCROW) as `0x${string}`,
  // Base Sepolia Testnet (Chain ID 84532)
  84532: (process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS || BASE_SEPOLIA_ESCROW) as `0x${string}`,
  // Base Mainnet (Chain ID 8453)
  8453: (process.env.NEXT_PUBLIC_BASE_ESCROW_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`,
};

export function getEscrowContractAddress(chainId?: number): `0x${string}` {
  if (!chainId) return (process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS || BASE_SEPOLIA_ESCROW) as `0x${string}`;
  return ESCROW_CONTRACT_ADDRESSES[chainId] || (process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS || BASE_SEPOLIA_ESCROW) as `0x${string}`;
}

export function isXLayerChain(chainId?: number): boolean {
  return chainId === 1952 || chainId === 195 || chainId === 196;
}

export const UNIVERSAL_ESCROW_ABI = [
  // OKX X Layer Native Token Funding
  {
    inputs: [{ name: '_tournamentId', type: 'bytes32' }],
    name: 'fundTournamentOKB',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [
      { name: '_tournamentId', type: 'bytes32' },
      { name: '_minParticipants', type: 'uint256' },
    ],
    name: 'fundTournamentOKB',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  // Base / Ethereum Native Token Funding
  {
    inputs: [{ name: '_tournamentId', type: 'bytes32' }],
    name: 'fundTournamentETH',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  // Multi-Chain ERC-20 Token Funding (USDT / USDC)
  {
    inputs: [
      { name: '_tournamentId', type: 'bytes32' },
      { name: '_tokenAddress', type: 'address' },
      { name: '_prizeAmount', type: 'uint256' },
    ],
    name: 'fundTournamentERC20',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: '_tournamentId', type: 'bytes32' },
      { name: '_nftContract', type: 'address' },
      { name: '_tokenId', type: 'uint256' },
    ],
    name: 'fundTournamentNFT',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // Payout Settlements
  {
    inputs: [
      { name: '_tournamentId', type: 'bytes32' },
      { name: '_champion', type: 'address' },
    ],
    name: 'settleBracket',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;
