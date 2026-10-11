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

import { resolveRankedPlayers, calculateTournamentPayouts } from '@/utils/payoutCalculator';

const ESCROW_ABI = [
  'function owner() external view returns (address)',
  'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 createdAt, uint8 status)',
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
    let escrowBytes32 = tournament.escrowTournamentId || ethers.keccak256(ethers.toUtf8Bytes(cleanId));

    if (oracleKey && !onchainTxHash) {
      try {
        const provider = new ethers.JsonRpcProvider(RPC_URL);
        const relayerWallet = new ethers.Wallet(oracleKey, provider);
        const escrowContract = new ethers.Contract(ESCROW_CONTRACT_ADDRESS, ESCROW_ABI, relayerWallet);

        // Check if DB key is funded; if not and escrowTxHash exists, inspect the tx input for the funded bytes32 key
        let onchainRecord = await escrowContract.tournaments(escrowBytes32);
        if (Number(onchainRecord.status) === 0 && tournament.escrowTxHash) {
          try {
            const depositTx = await provider.getTransaction(tournament.escrowTxHash);
            if (depositTx?.data && depositTx.data.length >= 74) {
              // The first 32-byte argument of fundTournamentETH / fundTournamentERC20 is at bytes 10..74 (0x + 8 chars func selector + 64 chars bytes32)
              const resolvedKey = '0x' + depositTx.data.slice(10, 74);
              const testRecord = await escrowContract.tournaments(resolvedKey);
              if (Number(testRecord.status) === 1) {
                escrowBytes32 = resolvedKey;
                onchainRecord = testRecord;
                console.log(`[Onchain Claim]: Resolved active funded escrow bytes32 from tx ${tournament.escrowTxHash}: ${resolvedKey}`);
                try {
                  await tournamentsCollection.updateOne(
                    { $or: [{ id: cleanId }, { _id: tournament._id }] },
                    { $set: { escrowTournamentId: resolvedKey } }
                  );
                } catch (dbErr) {
                  console.warn('[Onchain Claim] Could not persist resolved key to DB:', dbErr);
                }
              }
            }
          } catch (resErr) {
            console.warn('[Onchain Claim] Could not resolve bytes32 from escrowTxHash:', resErr);
          }
        }

        const onchainStatus = Number(onchainRecord.status); // 0: CREATED, 1: ACTIVE, 2: SETTLED, 3: CANCELLED
        const prizeAmountBig = onchainRecord.prizeAmount;

        if (onchainStatus === 1 && prizeAmountBig > BigInt(0)) { // ACTIVE & funded onchain
          let contractOwner: string | null = null;
          try {
            contractOwner = await escrowContract.owner();
          } catch {
            contractOwner = process.env.CONTRACT_DEPLOYER_WALLET || process.env.FEE_RECIPIENT_WALLET || '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e';
          }

          const rankedPlayers = resolveRankedPlayers(tournament);
          const maxPlayers = Number(tournament.maxPlayers || 16);
          const { winners, payouts, feeAmount, distributablePrize } = calculateTournamentPayouts(
            prizeAmountBig,
            rankedPlayers,
            maxPlayers,
            contractOwner
          );

          if (winners.length > 0) {
            console.log(`[Onchain Claim]: Broadcasting settleTournament for ${cleanId} to ${winners.join(', ')}... Total: ${prizeAmountBig}, 5% Deployer Fee: ${feeAmount}, 95% Distributable: ${distributablePrize}`);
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
