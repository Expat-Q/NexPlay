const { ethers } = require('ethers');
const { getDatabase } = require('../config/database.config');
const blockchainConfig = require('../config/blockchain.config');
const { successResponse, errorResponse } = require('../common/responseDto');
const {
  GAME_TYPES,
  normalizeGameType,
  toBytes32,
  normalizeAddress,
  validateAntiCollusion,
  generateUniversalMatchCertificate,
  verifyUniversalMatchCertificate,
  verifyGenesisRelicVoucher,
  getRefereeAddress,
} = require('../games/core/universalMatchCertificate');

// Resilient in-memory LRU cache for certificates (fast reads & offline resilience)
const inMemoryCertificateCache = new Map();

/**
 * Controller for OKX X Layer Circuit Referee & Escrow Engine
 */
class XLayerController {
  /**
   * Helper: Resolves an EVM wallet address from a userId or raw address input
   */
  async resolvePlayerAddress(playerInput, db = null) {
    if (!playerInput) return ethers.ZeroAddress;

    // Check if input is already a valid EVM address
    if (typeof playerInput === 'string' && ethers.isAddress(playerInput.trim())) {
      return ethers.getAddress(playerInput.trim());
    }

    // Try looking up in the database users collection
    if (db) {
      try {
        const user = await db.collection('users').findOne({
          $or: [
            { id: playerInput },
            { userId: playerInput },
            { username: playerInput },
            { address: playerInput },
          ],
        });
        if (user && user.address && ethers.isAddress(user.address)) {
          return ethers.getAddress(user.address);
        }
      } catch (e) {
        // Fall back to pseudonym derivation below
      }
    }

    // Web2 deterministic address fallback
    return normalizeAddress(playerInput);
  }

  /**
   * POST /api/xlayer/verify-match
   * 
   * Accepts match result, validates game state against Circuit Referee anti-collusion
   * thresholds, generates canonical certificate and signed Genesis Relic voucher.
   */
  async verifyMatch(req, res, next) {
    try {
      const {
        matchId,
        tournamentId,
        gameType: reqGameType,
        playerWhite: reqPlayerWhite,
        playerBlack: reqPlayerBlack,
        winner: reqWinner,
        loser: reqLoser,
        moveCount: reqMoveCount,
        boardFinalHash: reqBoardFinalHash,
        terminalState: reqTerminalState,
        endReason: reqEndReason,
        moveNotation: reqMoveNotation,
        moveTrajectory: reqMoveTrajectory,
        trajectory: reqTrajectory,
        moves: reqMoves,
        durationSecs: reqDurationSecs,
        participants: reqParticipants,
      } = req.body || {};

      if (!matchId) {
        return res.status(400).json(
          errorResponse('MISSING_MATCH_ID', 'matchId is required in request body', 400)
        );
      }

      const db = getDatabase();

      // Check if certificate already exists (in-memory cache or MongoDB)
      let existingCert = inMemoryCertificateCache.get(String(matchId)) || null;
      if (!existingCert && db) {
        try {
          existingCert = await db.collection('xlayer_certificates').findOne({ matchId: String(matchId) });
          if (existingCert) inMemoryCertificateCache.set(String(matchId), existingCert);
        } catch (e) {
          // Gracefully continue without DB
        }
      }

      if (existingCert) {
        // Re-verify the certificate to ensure integrity
        const verification = verifyUniversalMatchCertificate(existingCert);
        return res.json(
          successResponse({
            verified: verification.isValid,
            certificate: existingCert,
            voucher: existingCert.relicVoucher,
            isCached: true,
            refereeAddress: getRefereeAddress(),
          })
        );
      }

      // Merge data from database game_sessions or game_results if available
      let sessionData = null;
      let resultData = null;

      if (db) {
        sessionData = await db.collection('game_sessions').findOne({ id: matchId });
        resultData = await db.collection('game_results').findOne({ gameId: matchId });
      }

      // Determine effective parameters
      const effectiveGameType =
        reqGameType || sessionData?.gameType || (matchId.toLowerCase().includes('checker') ? 'CHECKERS' : matchId.toLowerCase().includes('ludo') ? 'LUDO' : 'CHESS');

      let effectiveEndReason =
        reqEndReason || resultData?.reason || sessionData?.reason || 'CHECKMATE';

      // Infer move count
      let effectiveMoveCount = reqMoveCount;
      if (effectiveMoveCount === undefined || effectiveMoveCount === null) {
        if (sessionData?.state?.moveNumber) {
          effectiveMoveCount = sessionData.state.moveNumber;
        } else if (Array.isArray(sessionData?.state?.history)) {
          effectiveMoveCount = sessionData.state.history.length;
        } else if (Array.isArray(sessionData?.state?.moveHistory)) {
          effectiveMoveCount = sessionData.state.moveHistory.length;
        } else {
          effectiveMoveCount = 0;
        }
      }

      // Resolve player addresses
      const rawWhite = reqPlayerWhite || sessionData?.playerWhite || sessionData?.players?.WHITE?.userId;
      const rawBlack = reqPlayerBlack || sessionData?.playerBlack || sessionData?.players?.BLACK?.userId;
      const rawWinner = reqWinner || sessionData?.winnerId || resultData?.winnerId;
      const rawLoser = reqLoser || sessionData?.loserId || resultData?.loserId;

      const playerWhite = await this.resolvePlayerAddress(rawWhite, db);
      const playerBlack = await this.resolvePlayerAddress(rawBlack, db);
      const winner = await this.resolvePlayerAddress(rawWinner, db);
      const loser = await this.resolvePlayerAddress(rawLoser, db);

      // Terminal state / board hash / move trajectory
      const terminalState = reqTerminalState || sessionData?.state || null;
      const durationSecs = reqDurationSecs ?? resultData?.duration ?? 60;

      // Extract generative move trajectory data (array of notations or move vectors)
      const effectiveMoveTrajectory =
        reqMoveTrajectory ||
        reqTrajectory ||
        reqMoves ||
        sessionData?.state?.moveHistory ||
        sessionData?.state?.history ||
        sessionData?.moves ||
        resultData?.moves ||
        null;

      let moveNotation = reqMoveNotation;
      if ((!moveNotation || moveNotation === 'DECISIVE_MOVE') && Array.isArray(effectiveMoveTrajectory) && effectiveMoveTrajectory.length > 0) {
        const lastMove = effectiveMoveTrajectory[effectiveMoveTrajectory.length - 1];
        if (typeof lastMove === 'string' && lastMove.trim()) {
          moveNotation = lastMove.trim();
        } else if (lastMove && typeof lastMove === 'object') {
          moveNotation = String(lastMove.san || lastMove.notation || lastMove.move || `${lastMove.from}-${lastMove.to}` || 'DECISIVE_MOVE');
        }
      }
      if (!moveNotation) {
        moveNotation = (sessionData?.state?.moveHistory?.slice(-1)[0]) || 'DECISIVE_MOVE';
      }

      // Pre-validate with Anti-Collusion Engine
      const validation = validateAntiCollusion({
        gameType: effectiveGameType,
        moveCount: effectiveMoveCount,
        playerWhite,
        playerBlack,
        winner,
        endReason: effectiveEndReason,
        durationSecs,
        participants: reqParticipants,
      });

      if (!validation.isValid) {
        return res.status(400).json(
          errorResponse(validation.code, validation.message, 400, validation.details)
        );
      }

      // Generate canonical certificate and signed vouchers (with trajectory)
      const certificate = await generateUniversalMatchCertificate({
        matchId: String(matchId),
        tournamentId: tournamentId || sessionData?.tournamentId || null,
        gameType: effectiveGameType,
        playerWhite,
        playerBlack,
        winner,
        loser,
        moveCount: effectiveMoveCount,
        boardFinalHash: reqBoardFinalHash,
        terminalState,
        endReason: effectiveEndReason,
        moveNotation,
        moveTrajectory: effectiveMoveTrajectory,
        durationSecs,
        participants: reqParticipants,
      });

      // Cache in memory
      inMemoryCertificateCache.set(String(certificate.matchId), certificate);

      // Persist into MongoDB xlayer_certificates collection
      if (db) {
        try {
          await db.collection('xlayer_certificates').updateOne(
            { matchId: certificate.matchId },
            { $set: certificate },
            { upsert: true }
          );
        } catch (dbErr) {
          console.warn('[XLayerController] DB write notice:', dbErr.message);
        }
      }

      return res.json(
        successResponse({
          verified: true,
          certificate,
          voucher: certificate.relicVoucher,
          isCached: false,
          refereeAddress: getRefereeAddress(),
        })
      );
    } catch (err) {
      if (err.code && err.code.startsWith('ERROR_')) {
        return res.status(400).json(
          errorResponse(err.code, err.message, 400, err.details)
        );
      }
      return next(err);
    }
  }

  /**
   * GET /api/xlayer/relic-eligibility/:matchId
   * 
   * Checks whether a match qualifies for a Proof-of-Checkmate Genesis Relic mint ($0.50 on X Layer).
   */
  async getRelicEligibility(req, res, next) {
    try {
      const { matchId } = req.params;
      if (!matchId) {
        return res.status(400).json(
          errorResponse('MISSING_MATCH_ID', 'matchId URL parameter required', 400)
        );
      }

      const db = getDatabase();

      // 1. Check in-memory cache and xlayer_certificates first
      let cert = inMemoryCertificateCache.get(String(matchId)) || null;
      if (!cert && db) {
        try {
          cert = await db.collection('xlayer_certificates').findOne({ matchId: String(matchId) });
          if (cert) inMemoryCertificateCache.set(String(matchId), cert);
        } catch (e) {
          // Gracefully continue without DB
        }
      }

      // 2. If not certified yet, look up in game_sessions / game_results
      if (!cert && db) {
        const session = await db.collection('game_sessions').findOne({ id: matchId });
        const result = await db.collection('game_results').findOne({ gameId: matchId });

        if (!session && !result) {
          return res.status(404).json(
            errorResponse('MATCH_NOT_FOUND', `No match found with id ${matchId}`, 404)
          );
        }

        const isDraw = (session?.resultType === 'DRAW') || (result?.resultType === 'DRAW');
        const winnerId = session?.winnerId || result?.winnerId;

        if (isDraw || !winnerId) {
          return res.json(
            successResponse({
              eligible: false,
              matchId,
              reason: 'DRAW_OR_UNFINISHED',
              message: 'Only decisive tournament or arena victories qualify for a Genesis Relic mint.',
            })
          );
        }

        // Check moves count against anti-collusion
        const gameType = session?.gameType || 'CHESS';
        const moveCount = session?.state?.moveNumber || session?.state?.history?.length || 0;
        const spec = normalizeGameType(gameType);

        if (spec && moveCount < spec.minMoves) {
          return res.json(
            successResponse({
              eligible: false,
              matchId,
              reason: 'INSUFFICIENT_MOVES',
              message: `Match has ${moveCount} moves; minimum ${spec.minMoves} moves required for Genesis Relic qualification.`,
              requiredMoves: spec.minMoves,
              actualMoves: moveCount,
            })
          );
        }

        // Candidate qualifies - automatically create certificate
        const winnerAddr = await this.resolvePlayerAddress(winnerId, db);
        const loserAddr = await this.resolvePlayerAddress(session?.loserId || result?.loserId, db);

        cert = await generateUniversalMatchCertificate({
          matchId: String(matchId),
          tournamentId: session?.tournamentId || null,
          gameType,
          playerWhite: winnerAddr,
          playerBlack: loserAddr,
          winner: winnerAddr,
          loser: loserAddr,
          moveCount: Math.max(moveCount, spec?.minMoves || 1),
          endReason: result?.reason || session?.reason || 'CHECKMATE',
          durationSecs: result?.duration || 60,
          moveTrajectory: session?.state?.moveHistory || session?.state?.history || null,
        });

        await db.collection('xlayer_certificates').updateOne(
          { matchId: cert.matchId },
          { $set: cert },
          { upsert: true }
        );
      }

      if (!cert) {
        return res.status(404).json(
          errorResponse('MATCH_NOT_FOUND', `No certificate or match found for id ${matchId}`, 404)
        );
      }

      // Check if already claimed
      if (cert.relicClaimed) {
        return res.json(
          successResponse({
            eligible: false,
            matchId,
            reason: 'ALREADY_CLAIMED',
            message: 'Genesis Relic trophy has already been minted for this match.',
            claimedAt: cert.relicClaimedAt,
            tokenId: cert.relicTokenId,
          })
        );
      }

      return res.json(
        successResponse({
          eligible: true,
          matchId: cert.matchId,
          gameType: cert.gameType,
          winner: cert.winner,
          moveCount: cert.moveCount,
          moveNotation: cert.moveNotation,
          relicVoucher: cert.relicVoucher,
          network: 'XLAYER',
          chainId: 195,
          mintFee: '$0.50 (in OKB)',
          refereeAddress: getRefereeAddress(),
        })
      );
    } catch (err) {
      return next(err);
    }
  }

  /**
   * GET /api/xlayer/tournament/:id/escrow-status
   * 
   * Queries on-chain escrow state for a given tournament from TournamentPrizeEscrow.sol
   * on OKX X Layer (Chain IDs 195/196).
   */
  async getTournamentEscrowStatus(req, res, next) {
    try {
      const { id } = req.params;
      const reqChainId = parseInt(req.query.chainId, 10) || 195;

      if (!id) {
        return res.status(400).json(
          errorResponse('MISSING_TOURNAMENT_ID', 'Tournament id is required', 400)
        );
      }

      const tournamentIdBytes32 = toBytes32(id);
      const db = getDatabase();

      // Look up tournament metadata from MongoDB
      let dbTournament = null;
      if (db) {
        dbTournament =
          (await db.collection('xlayer_tournaments').findOne({
            $or: [{ tournamentId: tournamentIdBytes32 }, { tournamentId: id }, { id }],
          })) ||
          (await db.collection('tournaments').findOne({
            $or: [{ id }, { tournamentId: tournamentIdBytes32 }],
          }));
      }

      const chainConfig = blockchainConfig.chains[reqChainId] || blockchainConfig.chains[195];
      const escrowAddress =
        chainConfig?.contracts?.tournamentPrizeEscrow ||
        process.env.XLAYER_TESTNET_ESCROW_ADDRESS ||
        '0x0000000000000000000000000000000000000000';

      const escrowStatusLabels = ['CREATED', 'ACTIVE', 'SETTLED', 'CANCELLED'];
      let onChainResult = null;
      let onChainError = null;

      // Query on-chain contract if valid contract address is configured
      if (escrowAddress && escrowAddress !== ethers.ZeroAddress && chainConfig?.rpcUrl) {
        try {
          const provider = new ethers.JsonRpcProvider(chainConfig.rpcUrl, undefined, {
            staticNetwork: true,
          });

          const minEscrowAbi = [
            'function tournaments(bytes32) view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 minParticipants, uint256 registeredParticipants, uint256 tokenId, bool isNft, uint256 createdAt, uint8 status)',
            'function refereeOracle() view returns (address)',
            'function protocolTreasury() view returns (address)',
          ];

          const contract = new ethers.Contract(escrowAddress, minEscrowAbi, provider);

          // Query tournament entry with a 4s timeout
          const onChainTournament = await Promise.race([
            contract.tournaments(tournamentIdBytes32),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('RPC_TIMEOUT: X Layer node did not respond in 4s')), 4000)
            ),
          ]);

          const sponsor = onChainTournament.sponsor || onChainTournament[1];
          const hasSponsor = sponsor && sponsor !== ethers.ZeroAddress;
          const statusRaw = onChainTournament.status !== undefined ? onChainTournament.status : onChainTournament[9];
          const prizeRaw = onChainTournament.prizeAmount !== undefined ? onChainTournament.prizeAmount : onChainTournament[3];

          onChainResult = {
            found: hasSponsor,
            tournamentId: onChainTournament.tournamentId || onChainTournament[0],
            sponsor: sponsor,
            tokenAddress: onChainTournament.tokenAddress || onChainTournament[2],
            prizeAmountWei: (prizeRaw || 0).toString(),
            prizeAmountFormatted: ethers.formatEther(prizeRaw || 0),
            minParticipants: Number(onChainTournament.minParticipants || onChainTournament[4] || 0),
            registeredParticipants: Number(onChainTournament.registeredParticipants || onChainTournament[5] || 0),
            tokenId: Number(onChainTournament.tokenId || onChainTournament[6] || 0),
            isNft: Boolean(onChainTournament.isNft || onChainTournament[7]),
            createdAt: Number(onChainTournament.createdAt || onChainTournament[8] || 0),
            statusCode: Number(statusRaw || 0),
            status: escrowStatusLabels[Number(statusRaw || 0)] || 'UNKNOWN',
          };
        } catch (contractErr) {
          onChainError = {
            message: contractErr.message,
            code: contractErr.code || 'CONTRACT_QUERY_FAILED',
          };
        }
      }

      return res.json(
        successResponse({
          tournamentId: tournamentIdBytes32,
          rawId: id,
          network: 'XLAYER',
          chainId: reqChainId,
          escrowAddress,
          onChain: onChainResult || {
            found: false,
            status: dbTournament?.status || 'NOT_DEPOSITED',
            note: onChainError ? 'On-chain query bypassed or RPC unavailable' : 'Contract address not configured',
          },
          onChainError: onChainError || null,
          metadata: dbTournament
            ? {
                title: dbTournament.title || dbTournament.name,
                gameType: dbTournament.gameType,
                prizePool: dbTournament.prizePool,
                status: dbTournament.status,
                winners: dbTournament.winners || [],
              }
            : null,
        })
      );
    } catch (err) {
      return next(err);
    }
  }

  /**
   * GET /api/xlayer/config
   * 
   * Returns X Layer network parameters, anti-collusion minimums, and referee oracle address.
   */
  async getConfig(req, res) {
    return res.json(
      successResponse({
        network: 'OKX X Layer',
        chainIds: {
          testnet: 195,
          mainnet: 196,
        },
        refereeAddress: getRefereeAddress(),
        antiCollusionThresholds: {
          chess: GAME_TYPES.CHESS.minMoves,
          checkers: GAME_TYPES.CHECKERS.minMoves,
          ludo: GAME_TYPES.LUDO.minMoves,
        },
        protocolTakeRateBps: 250, // 2.5% protocol fee
        genesisRelicSupplyCap: 10000,
        genesisRelicMintFeeUsd: 0.50,
        islamicCompliance: {
          p2pWagering: 'PERMANENTLY_DISABLED',
          prizePoolModel: "SPONSORED_JU'ALA",
          rake: 'ZERO',
        },
      })
    );
  }

  /**
   * GET /api/xlayer/certificate/:matchId
   * 
   * Fetches an existing certified match record from xlayer_certificates.
   */
  async getCertificate(req, res, next) {
    try {
      const { matchId } = req.params;
      let cert = inMemoryCertificateCache.get(String(matchId)) || null;

      const db = getDatabase();
      if (!cert && db) {
        try {
          cert = await db.collection('xlayer_certificates').findOne({ matchId: String(matchId) });
          if (cert) inMemoryCertificateCache.set(String(matchId), cert);
        } catch (e) {
          // Ignore DB error
        }
      }

      if (!cert) {
        return res.status(404).json(
          errorResponse('NOT_FOUND', `Certificate for match ${matchId} not found`, 404)
        );
      }

      return res.json(successResponse({ certificate: cert }));
    } catch (err) {
      return next(err);
    }
  }

  /**
   * POST /api/xlayer/mark-relic-claimed
   * 
   * Marks a match's relic voucher as claimed/minted.
   */
  async markRelicClaimed(req, res, next) {
    try {
      const { matchId, tokenId, txHash } = req.body || {};
      if (!matchId) {
        return res.status(400).json(errorResponse('MISSING_MATCH_ID', 'matchId required', 400));
      }

      const db = getDatabase();
      if (db) {
        await db.collection('xlayer_certificates').updateOne(
          { matchId: String(matchId) },
          {
            $set: {
              relicClaimed: true,
              relicClaimedAt: new Date(),
              relicTokenId: tokenId || null,
              relicTxHash: txHash || null,
            },
          }
        );
      }

      return res.json(successResponse({ matchId, markedClaimed: true }));
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new XLayerController();
