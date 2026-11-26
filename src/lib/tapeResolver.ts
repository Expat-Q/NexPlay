import { encodeFunctionData } from 'viem';

export const TAPE_NAME_RESOLVER_ADDRESS: `0x${string}` =
  (process.env.NEXT_PUBLIC_XLAYER_NAME_RESOLVER_ADDRESS as `0x${string}`) ||
  '0x4D769022E37947d528947eD2FDf0e851801CE8dE';

export const TAPE_NAME_RESOLVER_ABI = [
  {
    inputs: [
      { internalType: 'string', name: 'name', type: 'string' },
      { internalType: 'address', name: 'container', type: 'address' },
    ],
    name: 'register',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'string', name: 'name', type: 'string' }],
    name: 'resolve',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'string', name: 'name', type: 'string' }],
    name: 'resolveContainer',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'primaryName',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'string', name: 'name', type: 'string' }],
    name: 'setPrimaryName',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'string', name: 'name', type: 'string' },
      { internalType: 'address', name: 'container', type: 'address' },
    ],
    name: 'setContainer',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'string', name: 'name', type: 'string' },
      { internalType: 'address', name: 'newOwner', type: 'address' },
    ],
    name: 'transferName',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'string', name: 'name', type: 'string' },
      { internalType: 'string', name: 'key', type: 'string' },
      { internalType: 'string', name: 'value', type: 'string' },
    ],
    name: 'setTextRecord',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'string', name: 'name', type: 'string' },
      { internalType: 'string', name: 'key', type: 'string' },
    ],
    name: 'getTextRecord',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

/**
 * Sanitizes and normalizes a `.tape` name.
 * Accepts "alice" or "alice.tape", returns "alice".
 */
export function cleanTapeName(raw: string): string {
  if (!raw) return '';
  let cleaned = raw.trim().toLowerCase();
  if (cleaned.endsWith('.tape')) {
    cleaned = cleaned.slice(0, -5);
  }
  return cleaned;
}

/**
 * Validates a `.tape` name format (3-24 characters, a-z, 0-9, -).
 */
export function isValidTapeName(raw: string): boolean {
  const name = cleanTapeName(raw);
  return /^[a-z0-9-]{3,24}$/.test(name);
}

/**
 * Forward resolution: resolves `.tape` handle to raw wallet address.
 */
export async function resolveTapeName(
  rawName: string,
  publicClient?: any
): Promise<string | null> {
  const name = cleanTapeName(rawName);
  if (!isValidTapeName(name)) return null;

  // 1. If publicClient provided, try on-chain lookup
  if (publicClient?.readContract) {
    try {
      const address = await publicClient.readContract({
        address: TAPE_NAME_RESOLVER_ADDRESS,
        abi: TAPE_NAME_RESOLVER_ABI,
        functionName: 'resolve',
        args: [name],
      });
      if (address && address !== '0x0000000000000000000000000000000000000000') {
        return address as string;
      }
    } catch (err) {
      // Fall through to DB API
    }
  }

  // 2. Fallback to API resolver
  try {
    const res = await fetch(`/api/tape/resolve?name=${encodeURIComponent(name)}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.address) return data.address;
    }
  } catch (err) {
    // Silent ignore
  }

  return null;
}

/**
 * Reverse resolution: resolves raw wallet address to primary `.tape` name (e.g. "player.tape").
 */
export async function lookupPrimaryTapeName(
  address: string,
  publicClient?: any
): Promise<string | null> {
  if (!address || !address.startsWith('0x')) return null;

  // 1. If publicClient provided, try on-chain lookup
  if (publicClient?.readContract) {
    try {
      const name = await publicClient.readContract({
        address: TAPE_NAME_RESOLVER_ADDRESS,
        abi: TAPE_NAME_RESOLVER_ABI,
        functionName: 'primaryName',
        args: [address as `0x${string}`],
      });
      if (name && typeof name === 'string' && name.trim().length > 0) {
        return `${name.trim().toLowerCase()}.tape`;
      }
    } catch (err) {
      // Fall through to DB API
    }
  }

  // 2. Fallback to API reverse lookup
  try {
    const res = await fetch(`/api/tape/reverse?address=${encodeURIComponent(address)}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.name) {
        return data.name.endsWith('.tape') ? data.name : `${data.name}.tape`;
      }
    }
  } catch (err) {
    // Silent ignore
  }

  return null;
}

/**
 * Encodes registration transaction data for TapeNameResolver.
 */
export function encodeRegisterTapeName(name: string, container?: string) {
  const clean = cleanTapeName(name);
  return encodeFunctionData({
    abi: TAPE_NAME_RESOLVER_ABI,
    functionName: 'register',
    args: [clean, (container as `0x${string}`) || '0x0000000000000000000000000000000000000000'],
  });
}
