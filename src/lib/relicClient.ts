import { encodeFunctionData, keccak256, toHex } from 'viem';

export const XLAYER_GENESIS_RELIC_ADDRESS: `0x${string}` =
  (process.env.NEXT_PUBLIC_XLAYER_RELIC_ADDRESS as `0x${string}`) ||
  '0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4';

export const XLAYER_RELIC_ABI = [
  {
    inputs: [
      { internalType: 'bytes32', name: '_matchId', type: 'bytes32' },
      { internalType: 'uint8', name: '_gameType', type: 'uint8' },
      { internalType: 'string', name: '_winningMove', type: 'string' },
      { internalType: 'bytes', name: '_trajectory', type: 'bytes' },
      { internalType: 'bytes', name: '_voucherSig', type: 'bytes' },
    ],
    name: 'mintRelicWithTrajectory',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [
      { internalType: 'bytes32', name: '_matchId', type: 'bytes32' },
      { internalType: 'uint8', name: '_gameType', type: 'uint8' },
      { internalType: 'string', name: '_winningMove', type: 'string' },
      { internalType: 'bytes', name: '_voucherSig', type: 'bytes' },
    ],
    name: 'mintRelic',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'mintFee',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: 'player', type: 'address' }],
    name: 'isRelicHolder',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint256', name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'totalSupply',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export interface RelicMovePoint {
  from?: [number, number] | string;
  to?: [number, number] | string;
  piece?: string;
  isCapture?: boolean;
  didCapture?: boolean;
  captured?: string;
  timestamp?: number;
}

export interface RelicVoucher {
  matchId: string;
  winner: string;
  gameType: string;
  gameTypeCode: number;
  winningMove: string;
  trajectory: `0x${string}`;
  moveHistory?: RelicMovePoint[];
  nonce?: string;
  deadline?: number;
  signature: `0x${string}`;
}

export interface RelicCertificateResponse {
  eligible: boolean;
  matchId?: string;
  voucher?: RelicVoucher;
  certificate?: any;
  reason?: string;
  message?: string;
}

export function parseGameTypeCode(gameType: string | number | undefined): number {
  if (typeof gameType === 'number') {
    return gameType;
  }
  if (!gameType) return 1;
  const upper = String(gameType).trim().toUpperCase();
  if (upper === 'CHESS' || upper === '1') return 1;
  if (upper === 'CHECKERS' || upper === 'DRAUGHTS' || upper === '2') return 2;
  if (upper === 'LUDO' || upper === '3') return 3;
  return 1;
}

/**
 * Fetches Circuit Referee certificate and signed Relic voucher for a completed match.
 */
export async function fetchRelicVoucher(matchId: string): Promise<RelicCertificateResponse> {
  try {
    const res = await fetch(`/api/xlayer/certificate?matchId=${encodeURIComponent(matchId)}`);
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      return {
        eligible: false,
        reason: errJson?.error || 'HTTP_ERROR',
        message: errJson?.message || 'Could not verify match qualification',
      };
    }

    const json = await res.json();
    const payload = json?.data !== undefined ? json.data : json;

    const voucher = payload?.relicVoucher || payload?.voucher || payload?.certificate?.relicVoucher;
    const cert = payload?.certificate || payload;

    if (voucher) {
      const rawSig = voucher.voucherSignature || voucher.signature || voucher.rawVoucherSignature;
      const gameTypeVal = voucher.gameType || cert?.gameType || 'CHESS';
      const gameCode = voucher.gameTypeCode !== undefined ? Number(voucher.gameTypeCode) : parseGameTypeCode(gameTypeVal);
      const move = voucher.winningMove || voucher.moveNotation || cert?.moveNotation || 'Checkmate';
      const winner = voucher.winnerAddress || voucher.recipient || voucher.winner || cert?.winner || '';

      const rawTrajectory = voucher.moveTrajectory || cert?.moveTrajectory;
      let trajectoryHex: `0x${string}` = '0x';
      let parsedMoveHistory: RelicMovePoint[] | undefined = undefined;

      if (Array.isArray(rawTrajectory)) {
        parsedMoveHistory = rawTrajectory;
        // Pack into binary hex representation for on-chain contract verification
        try {
          let hexBuffer = '';
          for (const item of rawTrajectory) {
            let fX = 0, fY = 0, tX = 0, tY = 0;
            if (Array.isArray(item.from)) {
              fX = Math.max(0, Math.min(7, Number(item.from[1]) || 0));
              fY = Math.max(0, Math.min(7, Number(item.from[0]) || 0));
            }
            if (Array.isArray(item.to)) {
              tX = Math.max(0, Math.min(7, Number(item.to[1]) || 0));
              tY = Math.max(0, Math.min(7, Number(item.to[0]) || 0));
            }
            hexBuffer += fX.toString(16).padStart(2, '0');
            hexBuffer += fY.toString(16).padStart(2, '0');
            hexBuffer += tX.toString(16).padStart(2, '0');
            hexBuffer += tY.toString(16).padStart(2, '0');
          }
          if (hexBuffer.length > 0) {
            trajectoryHex = `0x${hexBuffer}` as `0x${string}`;
          }
        } catch (e) {}
      } else if (typeof rawTrajectory === 'string' && rawTrajectory.startsWith('0x')) {
        trajectoryHex = rawTrajectory as `0x${string}`;
      } else if (voucher.trajectory && typeof voucher.trajectory === 'string' && voucher.trajectory.startsWith('0x')) {
        trajectoryHex = voucher.trajectory as `0x${string}`;
      }

      if (rawSig) {
        return {
          eligible: true,
          matchId,
          voucher: {
            matchId: voucher.matchId || matchId,
            winner,
            gameType: String(gameTypeVal),
            gameTypeCode: gameCode,
            winningMove: String(move),
            trajectory: trajectoryHex,
            moveHistory: parsedMoveHistory,
            nonce: voucher.nonce,
            deadline: voucher.deadline,
            signature: (rawSig.startsWith('0x') ? rawSig : `0x${rawSig}`) as `0x${string}`,
          },
          certificate: cert,
        };
      }
    }

    return {
      eligible: false,
      reason: payload?.reason || 'INELIGIBLE',
      message: payload?.message || 'Match does not qualify for a Genesis Relic',
    };
  } catch (err: any) {
    return {
      eligible: false,
      reason: 'NETWORK_ERROR',
      message: err.message || 'Network error fetching voucher',
    };
  }
}

/**
 * Encodes the `mintRelicWithTrajectory` function call for NexPlayGenesisRelic.
 */
export function encodeMintRelicWithTrajectory(voucher: RelicVoucher) {
  const matchIdBytes32 = voucher.matchId.startsWith('0x') && voucher.matchId.length === 66
    ? (voucher.matchId as `0x${string}`)
    : keccak256(toHex(voucher.matchId));

  const trajectoryBytes = voucher.trajectory && voucher.trajectory !== '0x'
    ? voucher.trajectory
    : ('0x' as `0x${string}`);

  const gameTypeCode = voucher.gameTypeCode || parseGameTypeCode(voucher.gameType);

  return encodeFunctionData({
    abi: XLAYER_RELIC_ABI,
    functionName: 'mintRelicWithTrajectory',
    args: [
      matchIdBytes32,
      gameTypeCode,
      voucher.winningMove,
      trajectoryBytes,
      voucher.signature,
    ],
  });
}
