import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { ethers } from 'ethers';

const ESCROW_CONTRACT_ADDRESS =
  process.env.ESCROW_CONTRACT_ADDRESS ||
  process.env.SEPOLIA_ESCROW_ADDRESS ||
  process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS ||
  '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

const RPC_URL =
  process.env.BASE_SEPOLIA_RPC ||
  process.env.RPC_URL ||
  'https://sepolia.base.org';

const ESCROW_ABI = [
  'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 tokenId, bool isNft, uint256 createdAt, uint8 status)',
  'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
  'function settleTournamentNFT(bytes32 _tournamentId, address _winner) external',
  'function pendingWithdrawalsETH(address) external view returns (uint256)',
  'function pendingWithdrawalsERC20(address, address) external view returns (uint256)',
];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { id } = req.query;
    const { wallet, walletAddress, txHash: providedTxHash } = req.body || {};
    const effectiveWallet = walletAddress || wallet;
    const tournamentId = typeof id === 'string' ? id : (req.body?.tournamentId || '');

    if (!tournamentId) {
      return res.status(400).json({ success: false, error: 'tournamentId is required' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const tournamentsCollection = db.collection('tournaments');

    const cleanId = String(tournamentId).trim();
    let query: any = {
      $or: [{ id: cleanId }, { slug: cleanId }]
    };
    if (ObjectId.isValid(cleanId)) {
      query.$or.push({ _id: new ObjectId(cleanId) });
    }

    const tournament = await tournamentsCollection.findOne(query);
    if (!tournament) {
      return res.status(404).json({ success: false, error: 'Tournament not found' });
    }

    // Verify claimer is champion / winner if wallet provided
    if (effectiveWallet) {
      const w = effectiveWallet.toLowerCase();
      const champWallet = (
        tournament.winner_wallet ||
        tournament.champion?.userId ||
        tournament.champion?.wallet ||
        tournament.championId ||
        ''
      ).toLowerCase();
      
      // Also check 2nd place runner up
      let runnerUpWallet = '';
      if (Array.isArray(tournament.matches) && tournament.matches.length > 0) {
        const lastMatch = tournament.matches[tournament.matches.length - 1];
        const p1 = (lastMatch.player1?.wallet || lastMatch.player1?.userId || '').toLowerCase();
        const p2 = (lastMatch.player2?.wallet || lastMatch.player2?.userId || '').toLowerCase();
        runnerUpWallet = p1 === champWallet ? p2 : p1;
      }

      if (champWallet && champWallet !== w && runnerUpWallet && runnerUpWallet !== w) {
        return res.status(403).json({ success: false, error: 'Only placed tournament winners can claim this prize' });
      }
    }

    let onchainTxHash = providedTxHash || tournament.onchainSettlementTxHash || null;
    let onchainSettled = false;
    let onchainMessage = '';

    // =========================================================================
    // ON-CHAIN ESCROW SETTLEMENT BROADCAST (Using Backend Oracle Relayer)
    // =========================================================================
    const oracleKey = process.env.REFEREE_ORACLE_PRIVATE_KEY || process.env.PRIVATE_KEY;
    const escrowBytes32 = tournament.escrowTournamentId || ethers.keccak256(ethers.toUtf8Bytes(cleanId));

    if (oracleKey && !onchainTxHash) {
      try {
        const provider = new ethers.JsonRpcProvider(RPC_URL);
        const relayerWallet = new ethers.Wallet(oracleKey, provider);
        const escrowContract = new ethers.Contract(ESCROW_CONTRACT_ADDRESS, ESCROW_ABI, relayerWallet);

        // Check onchain tournament status
        const onchainRecord = await escrowContract.tournaments(escrowBytes32);
        const onchainStatus = Number(onchainRecord.status); // 0: CREATED, 1: ACTIVE, 2: SETTLED, 3: CANCELLED
        const prizeAmountBig = onchainRecord.prizeAmount;

        if (onchainStatus === 1 && prizeAmountBig > BigInt(0)) { // ACTIVE & funded onchain
          const winnerAddr = tournament.winner_wallet || tournament.champion?.userId || effectiveWallet;
          
          if (winnerAddr && ethers.isAddress(winnerAddr)) {
            const winners: string[] = [winnerAddr];
            const payouts: bigint[] = [];

            // Check if there is a runner up
            let secondPlaceAddr: string | null = null;
            if (Array.isArray(tournament.matches) && tournament.matches.length > 0) {
              const lastMatch = tournament.matches[tournament.matches.length - 1];
              const p1 = lastMatch.player1?.wallet || lastMatch.player1?.userId;
              const p2 = lastMatch.player2?.wallet || lastMatch.player2?.userId;
              if (p1 && p1.toLowerCase() !== winnerAddr.toLowerCase()) secondPlaceAddr = p1;
              else if (p2 && p2.toLowerCase() !== winnerAddr.toLowerCase()) secondPlaceAddr = p2;
            }

            const maxPlayers = Number(tournament.maxPlayers || 16);
            if (secondPlaceAddr && ethers.isAddress(secondPlaceAddr)) {
              winners.push(secondPlaceAddr);
              if (maxPlayers <= 4) {
                payouts.push((prizeAmountBig * BigInt(70)) / BigInt(100));
                payouts.push((prizeAmountBig * BigInt(30)) / BigInt(100));
              } else {
                payouts.push((prizeAmountBig * BigInt(50)) / BigInt(100));
                payouts.push((prizeAmountBig * BigInt(25)) / BigInt(100));
              }
            } else {
              payouts.push(prizeAmountBig);
            }

            console.log(`[Onchain Claim]: Broadcasting settleTournament for ${cleanId} to ${winners.join(', ')}...`);
            const settleTx = await escrowContract.settleTournament(escrowBytes32, winners, payouts);
            await settleTx.wait(1);

            onchainTxHash = settleTx.hash;
            onchainSettled = true;
            onchainMessage = `Prize of ${ethers.formatUnits(prizeAmountBig, onchainRecord.tokenAddress === ethers.ZeroAddress ? 18 : 6)} successfully transferred onchain!`;
          }
        } else if (onchainStatus === 2) {
          onchainSettled = true;
          onchainMessage = 'Tournament prize was already settled onchain.';
        } else {
          onchainMessage = 'Simulated / Community bracket (No onchain escrow lock).';
        }
      } catch (onchainErr: any) {
        console.warn('[Onchain Claim Warning]:', onchainErr?.message || onchainErr);
        onchainMessage = `Offchain recording complete. (Onchain notice: ${onchainErr?.reason || onchainErr?.message || 'Escrow settlement bypassed'})`;
      }
    }

    // =========================================================================
    // DATABASE RECORDING & REPUTATION XP REWARD
    // =========================================================================
    const updateDoc: any = {
      isClaimed: true,
      claimed: true,
      claimedAt: new Date(),
      claimedBy: effectiveWallet || tournament.winner_wallet || 'CHAMPION',
    };
    if (onchainTxHash) {
      updateDoc.claimTxHash = onchainTxHash;
      updateDoc.onchainSettlementTxHash = onchainTxHash;
      updateDoc.onchainSettlementStatus = 'SETTLED_ONCHAIN';
      updateDoc.onchainSettledAt = new Date();
    }

    await tournamentsCollection.updateOne({ _id: tournament._id }, { $set: updateDoc });

    // Award +1,500 XP to user profile
    const userWallet = effectiveWallet || tournament.winner_wallet;
    if (userWallet) {
      const usersCollection = db.collection('users');
      await usersCollection.updateOne(
        { $or: [{ wallet: userWallet.toLowerCase() }, { id: userWallet }] },
        {
          $inc: { xp: 1500, 'stats.tournamentsWon': 1 },
          $set: { updatedAt: new Date() }
        }
      );
    }

    const explorerUrl = onchainTxHash ? `https://sepolia.basescan.org/tx/${onchainTxHash}` : null;

    return res.status(200).json({
      success: true,
      message: onchainMessage || 'Tournament prize claimed successfully',
      txHash: onchainTxHash,
      explorerUrl,
      onchainSettled,
      claimedAt: updateDoc.claimedAt,
      xpAwarded: 1500,
    });
  } catch (error: any) {
    console.error('Error claiming tournament prize:', error);
    return res.status(500).json({ success: false, error: error.message || 'Internal server error' });
  }
}
