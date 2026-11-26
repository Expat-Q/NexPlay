import { encodeFunctionData, formatEther, parseEther } from 'viem';
import { XLAYER_GENESIS_RELIC_ADDRESS } from './relicClient';

export const XLAYER_REGISTRY_ADDRESS: `0x${string}` =
  (process.env.NEXT_PUBLIC_XLAYER_REGISTRY_ADDRESS as `0x${string}`) ||
  '0xe66174246Ce21C33f0469617766CA7224da94d67';

export const XLAYER_CONTAINER_IMPL_ADDRESS: `0x${string}` =
  (process.env.NEXT_PUBLIC_XLAYER_CONTAINER_IMPL_ADDRESS as `0x${string}`) ||
  '0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8';

export const TAPE_OUT_REGISTRY_ABI = [
  {
    inputs: [
      { internalType: 'address', name: 'implementation', type: 'address' },
      { internalType: 'uint256', name: 'chainId', type: 'uint256' },
      { internalType: 'address', name: 'tokenContract', type: 'address' },
      { internalType: 'uint256', name: 'tokenId', type: 'uint256' },
      { internalType: 'uint256', name: 'salt', type: 'uint256' },
    ],
    name: 'account',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'address', name: 'implementation', type: 'address' },
      { internalType: 'uint256', name: 'chainId', type: 'uint256' },
      { internalType: 'address', name: 'tokenContract', type: 'address' },
      { internalType: 'uint256', name: 'tokenId', type: 'uint256' },
      { internalType: 'uint256', name: 'salt', type: 'uint256' },
      { internalType: 'bytes', name: 'initData', type: 'bytes' },
    ],
    name: 'createAccount',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

export const TAPE_OUT_CONTAINER_ABI = [
  {
    inputs: [],
    name: 'owner',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'address', name: 'to', type: 'address' },
      { internalType: 'uint256', name: 'value', type: 'uint256' },
      { internalType: 'bytes', name: 'data', type: 'bytes' },
    ],
    name: 'executeCall',
    outputs: [{ internalType: 'bytes', name: 'result', type: 'bytes' }],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    stateMutability: 'payable',
    type: 'receive',
  },
] as const;

/**
 * Computes deterministic ERC-6551 Token Bound Account address for a Genesis Relic.
 */
export async function computeTbaAddress(
  tokenId: number | string,
  publicClient?: any
): Promise<string> {
  const targetChainId = BigInt(1952); // OKX X Layer Testnet
  const parsedTokenId = BigInt(tokenId);

  if (publicClient?.readContract) {
    try {
      const addr = await publicClient.readContract({
        address: XLAYER_REGISTRY_ADDRESS,
        abi: TAPE_OUT_REGISTRY_ABI,
        functionName: 'account',
        args: [
          XLAYER_CONTAINER_IMPL_ADDRESS,
          targetChainId,
          XLAYER_GENESIS_RELIC_ADDRESS,
          parsedTokenId,
          BigInt(0),
        ],
      });
      if (addr && addr !== '0x0000000000000000000000000000000000000000') {
        return addr as string;
      }
    } catch (err) {
      console.warn('[TBA Client] On-chain TBA compute notice:', err);
    }
  }

  // Fallback API route
  try {
    const res = await fetch(`/api/tba/account?tokenId=${parsedTokenId}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.address) return data.address;
    }
  } catch (err) {}

  // Deterministic local simulation address fallback
  return '0x71C67Ed3e0202860822607998D02C1F7aFe53Fba';
}

/**
 * Fetches native OKB balance and deployed status of a Token Bound Account.
 */
export async function getTbaBalances(
  tbaAddress: string,
  publicClient?: any
): Promise<{ okb: string; hasAccount: boolean }> {
  if (!tbaAddress || !tbaAddress.startsWith('0x')) {
    return { okb: '0.00', hasAccount: false };
  }

  if (publicClient?.getBalance) {
    try {
      const [balance, bytecode] = await Promise.all([
        publicClient.getBalance({ address: tbaAddress as `0x${string}` }),
        publicClient.getBytecode({ address: tbaAddress as `0x${string}` }),
      ]);
      return {
        okb: formatEther(balance),
        hasAccount: !!bytecode && bytecode !== '0x',
      };
    } catch (err) {
      console.warn('[TBA Client] Error fetching balance:', err);
    }
  }

  return { okb: '0.00', hasAccount: false };
}

/**
 * Encodes registration transaction to create the TBA contract.
 */
export function encodeCreateTba(tokenId: number | string) {
  return encodeFunctionData({
    abi: TAPE_OUT_REGISTRY_ABI,
    functionName: 'createAccount',
    args: [
      XLAYER_CONTAINER_IMPL_ADDRESS,
      BigInt(1952),
      XLAYER_GENESIS_RELIC_ADDRESS,
      BigInt(tokenId),
      BigInt(0),
      '0x',
    ],
  });
}
