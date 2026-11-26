import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { ethers } from 'ethers';
import { XLAYER_TESTNET_ESCROW, BASE_SEPOLIA_ESCROW } from '@/lib/escrowRegistry';
import { resolveRankedPlayers, calculateTournamentPayouts } from '@/utils/payoutCalculator';

const BASE_RPC_URL =
  process.env.BASE_SEPOLIA_RPC ||
  process.env.RPC_URL ||
  'https://sepolia.base.org';

const XLAYER_RPC_URL =
  process.env.XLAYER_TESTNET_RPC ||
  'https://testrpc.xlayer.tech';

const BASE_ESCROW_CONTRACT_ADDRESS =
  process.env.ESCROW_CONTRACT_ADDRESS ||
  process.env.SEPOLIA_ESCROW_ADDRESS ||
  process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS ||
  BASE_SEPOLIA_ESCROW ||
  '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

const XLAYER_ESCROW_CONTRACT_ADDRESS =
  process.env.XLAYER_TESTNET_ESCROW_ADDRESS ||
  process.env.NEXT_PUBLIC_XLAYER_TESTNET_ESCROW_ADDRESS ||
  XLAYER_TESTNET_ESCROW ||
  '0x977228EF2918835B6529775bF19a50082dC35073';

const BASE_ESCROW_ABI = [
  'function owner() external view returns (address)',
  'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 createdAt, uint8 status)',
  'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
  'function settleTournamentNFT(bytes32 _tournamentId, address _winner) external',
  'function pendingWithdrawalsETH(address) external view returns (uint256)',
  'function pendingWithdrawalsERC20(address, address) external view returns (uint256)',
];

const XLAYER_ESCROW_ABI = [
  'function owner() external view returns (address)',
  'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 minParticipants, uint256 registeredParticipants, uint256 tokenId, bool isNft, uint256 createdAt, uint8 status)',
  'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
  'function settleBracket(bytes32 _tournamentId, address _champion) external',
  'function pendingWithdrawalsOKB(address) external view returns (uint256)',
  'function pendingWithdrawalsERC20(address, address) external view returns (uint256)',
];

function buildExplorerUrl(txHash: string | null | undefined, isXLayer: boolean, chainId: number): string | null {
  if (!txHash || !txHash.startsWith('0x')) return null;
  if (isXLayer) {
    if (chainId === 196) {
      return `https://www.okx.com/web3/explorer/xlayer/tx/${txHash}`;
    }
    return `https://www.okx.com/web3/explorer/xlayer-test/tx/${txHash}`;
  }

  if (chainId === 8453) {
    return `https://basescan.org/tx/${txHash}`;
  }
  return `https://sepolia.basescan.org/tx/${txHash}`;
}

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

    // Determine target network from chainId or prizeToken
    const rawChainId = Number(tournament.chainId || tournament.networkChainId) || 0;
    const prizeToken = String(tournament.prizeToken || tournament.currency || '').trim().toUpperCase();
    const networkField = String(tournament.chain || tournament.network || '').trim().toLowerCase();
    const poolField = String(tournament.prizePool || '').trim().toLowerCase();

    const isXLayer =
      rawChainId === 1952 ||
      rawChainId === 195 ||
      rawChainId === 196 ||
      prizeToken === 'OKB' ||
      networkField.includes('xlayer') ||
      poolField.includes('xlayer') ||
      poolField.includes('okb');

    const targetChainId = rawChainId || (isXLayer ? 195 : 84532);
    const effectiveRpcUrl = isXLayer ? XLAYER_RPC_URL : BASE_RPC_URL;
    const effectiveEscrowAddress = isXLayer ? XLAYER_ESCROW_CONTRACT_ADDRESS : BASE_ESCROW_CONTRACT_ADDRESS;
    const effectiveEscrowAbi = isXLayer ? XLAYER_ESCROW_ABI : BASE_ESCROW_ABI;
    const networkName = isXLayer ? 'X Layer' : 'Base';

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

    // Idempotency: If already claimed, return success immediately
    if (tournament.prizeClaimed || tournament.isClaimed || tournament.claimed || tournament.prizeEntitlement?.isClaimed) {
      const existingTx = tournament.claimTxHash || tournament.onchainSettlementTxHash || null;
      return res.status(200).json({
        success: true,
        alreadyClaimed: true,
        message: 'Tournament prize has already been claimed',
        txHash: existingTx,
        explorerUrl: buildExplorerUrl(existingTx, isXLayer, targetChainId),
        onchainSettled: tournament.onchainSettlementStatus === 'SETTLED_ONCHAIN',
        network: isXLayer ? 'XLAYER' : 'BASE',
        chainId: targetChainId,
        claimedAt: tournament.prizeClaimedAt || tournament.claimedAt || new Date(),
        xpAwarded: 0,
      });
    }

    let onchainTxHash = null;
    let onchainSettled = false;
    let onchainMessage = '';

    // Verify providedTxHash onchain if supplied by client
    if (providedTxHash && typeof providedTxHash === 'string' && providedTxHash.startsWith('0x') && providedTxHash.length === 66) {
      try {
        const provider = new ethers.JsonRpcProvider(effectiveRpcUrl);
        const receipt = await provider.getTransactionReceipt(providedTxHash);
        if (receipt && receipt.status === 1) {
          if (receipt.to && receipt.to.toLowerCase() === effectiveEscrowAddress.toLowerCase()) {
            onchainTxHash = providedTxHash;
            onchainSettled = true;
          } else {
            return res.status(400).json({ success: false, error: 'WRONG_CONTRACT: Provided tx does not target the tournament escrow contract' });
          }
        } else {
          return res.status(400).json({ success: false, error: 'INVALID_TX: Provided transaction is unconfirmed or reverted onchain' });
        }
      } catch (clientTxErr: any) {
        return res.status(400).json({ success: false, error: `CANNOT_VERIFY_TX: ${clientTxErr.message}` });
      }
    }

    // =========================================================================
    // ON-CHAIN ESCROW SETTLEMENT BROADCAST (Using Backend Oracle Relayer)
    // =========================================================================
    const oracleKey =
      process.env.REFEREE_ORACLE_PRIVATE_KEY ||
      process.env.CIRCUIT_REFEREE_PRIVATE_KEY ||
      process.env.DEPLOYER_PRIVATE_KEY ||
      process.env.PRIVATE_KEY;

    let escrowBytes32 = tournament.escrowTournamentId || ethers.keccak256(ethers.toUtf8Bytes(cleanId));

    if (oracleKey && !onchainTxHash) {
      try {
        const provider = new ethers.JsonRpcProvider(effectiveRpcUrl);
        const relayerWallet = new ethers.Wallet(oracleKey, provider);
        const escrowContract = new ethers.Contract(effectiveEscrowAddress, effectiveEscrowAbi, relayerWallet);

        let onchainRecord = await escrowContract.tournaments(escrowBytes32);
        const getStatus = (rec: any) => Number(rec.status !== undefined ? rec.status : rec[rec.length - 1]);
        const getPrize = (rec: any) => BigInt(rec.prizeAmount !== undefined ? rec.prizeAmount : (rec[3] || 0));

        // Check if DB key is funded; if not and escrowTxHash exists, inspect the tx input for the funded bytes32 key
        if (getStatus(onchainRecord) === 0 && tournament.escrowTxHash) {
          try {
            const depositTx = await provider.getTransaction(tournament.escrowTxHash);
            if (depositTx?.data && depositTx.data.length >= 74) {
              const resolvedKey = '0x' + depositTx.data.slice(10, 74);
              const testRecord = await escrowContract.tournaments(resolvedKey);
              if (getStatus(testRecord) === 1) {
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

        const onchainStatus = getStatus(onchainRecord); // 0: CREATED, 1: ACTIVE, 2: SETTLED, 3: CANCELLED
        const prizeAmountBig = getPrize(onchainRecord);
        const tokenAddress = onchainRecord.tokenAddress || onchainRecord[2] || ethers.ZeroAddress;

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
            console.log(`[Onchain Claim]: Broadcasting settleTournament on ${networkName} for ${cleanId} to ${winners.join(', ')}... Total: ${prizeAmountBig}, Deployer Fee: ${feeAmount}, Distributable: ${distributablePrize}`);
            const settleTx = await escrowContract.settleTournament(escrowBytes32, winners, payouts);
            
            // Mark SUBMITTED before waiting
            await tournamentsCollection.updateOne(
              { _id: tournament._id },
              { $set: { claimTxHash: settleTx.hash, onchainSettlementTxHash: settleTx.hash, onchainSettlementStatus: 'SUBMITTED' } }
            );

            const receipt = await settleTx.wait(1);
            if (receipt && receipt.status === 1) {
              onchainTxHash = settleTx.hash;
              onchainSettled = true;
              const decimals = tokenAddress === ethers.ZeroAddress ? 18 : 6;
              onchainMessage = `Prize of ${ethers.formatUnits(prizeAmountBig, decimals)} successfully transferred onchain!`;
            } else {
              return res.status(500).json({ success: false, error: `ONCHAIN_TX_REVERTED: Settlement transaction reverted on ${networkName}` });
            }
          }
        } else if (onchainStatus === 2) {
          onchainSettled = true;
          onchainMessage = 'Tournament prize was already settled onchain.';
        } else {
          onchainMessage = 'Simulated / Community bracket (No onchain escrow lock).';
        }
      } catch (onchainErr: any) {
        console.warn(`[Onchain Claim Error on ${networkName}]:`, onchainErr?.message || onchainErr);
        if (tournament.isEscrowEnabled || tournament.escrowTxHash) {
          return res.status(500).json({ success: false, error: `ONCHAIN_CLAIM_FAILED: ${onchainErr?.reason || onchainErr?.message || 'Escrow settlement reverted'}` });
        }
        onchainMessage = `Offchain recording complete. (Notice: ${onchainErr?.reason || onchainErr?.message || 'Escrow settlement bypassed'})`;
      }
    }

    // =========================================================================
    // DATABASE RECORDING & REPUTATION XP REWARD (Synchronized across all fields)
    // =========================================================================
    const now = new Date();
    const updateDoc: any = {
      prizeClaimed: true,
      isClaimed: true,
      claimed: true,
      claimedAt: now,
      prizeClaimedAt: now,
      claimedBy: effectiveWallet || tournament.winner_wallet || 'CHAMPION',
      prizeClaimedBy: effectiveWallet || tournament.winner_wallet || 'CHAMPION',
      'prizeEntitlement.isClaimed': true,
      'prizeEntitlement.claimedAt': now,
      'prizeEntitlement.claimedBy': (effectiveWallet || tournament.winner_wallet || '').toLowerCase(),
      updatedAt: now,
    };
    if (onchainTxHash) {
      updateDoc.claimTxHash = onchainTxHash;
      updateDoc.onchainSettlementTxHash = onchainTxHash;
      updateDoc.prizeClaimTxHash = onchainTxHash;
      updateDoc.onchainSettlementStatus = onchainSettled ? 'SETTLED_ONCHAIN' : 'COMMUNITY_OFFCHAIN';
      updateDoc.onchainSettledAt = now;
    } else {
      updateDoc.onchainSettlementStatus = onchainSettled ? 'SETTLED_ONCHAIN' : 'COMMUNITY_OFFCHAIN';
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

    const explorerUrl = buildExplorerUrl(onchainTxHash, isXLayer, targetChainId);

    return res.status(200).json({
      success: true,
      message: onchainMessage || 'Tournament prize claimed successfully',
      txHash: onchainTxHash,
      explorerUrl,
      onchainSettled,
      network: isXLayer ? 'XLAYER' : 'BASE',
      chainId: targetChainId,
      claimedAt: updateDoc.claimedAt,
      xpAwarded: 1500,
    });
  } catch (error: any) {
    console.error('Error claiming tournament prize:', error);
    return res.status(500).json({ success: false, error: error.message || 'Internal server error' });
  }
}
