import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { isAuthorizedWallet } from '@/lib/serverAuth';
import { findTournamentMatchIndex } from '@/lib/tournamentUtils';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { tournamentId, matchId, score, userWallet, timeTaken } = req.body;

        if (!tournamentId || !matchId || score === undefined || !userWallet) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        if (!isAuthorizedWallet(req, userWallet)) {
            return res.status(401).json({ error: 'Unauthorized: Cryptographic session verification failed for this wallet' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournamentsCollection = db.collection('tournaments');

        // 1. Fetch Tournament by ObjectId or string id
        let query: any = {
            $or: [
                { id: tournamentId },
                { slug: tournamentId },
            ]
        };
        if (ObjectId.isValid(tournamentId)) {
            query.$or.push({ _id: new ObjectId(tournamentId) });
        }
        const tournament = await tournamentsCollection.findOne(query);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        // Continuous NFT Holding Verification Throughout Tournament Match Submission
        if (tournament.isNftGated && tournament.contractAddress) {
            const { verifyNftHolding } = await import('@/lib/nftGating');
            const holdsNft = await verifyNftHolding(userWallet, tournament.contractAddress);
            if (!holdsNft) {
                return res.status(403).json({
                    error: `NFT Holding Required: You must continue to hold at least 1 NFT from collection (${tournament.contractAddress}) to submit scores and advance in this tournament.`
                });
            }
        }

        // 1.5. Check if LEADERBOARD Tournament Mode
        if (tournament.tournamentType === 'LEADERBOARD') {
            const isWin = req.body.status === 'win' || req.body.status === 'WIN' || score > 0;
            const isDraw = req.body.status === 'draw';
            const ptsToAdd = isWin ? 3 : (isDraw ? 1 : 0);

            const participants = Array.isArray(tournament.participants) ? tournament.participants : [];
            const pIdx = participants.findIndex(
                (p: any) => p.wallet?.toLowerCase() === userWallet.toLowerCase() || p.userId?.toLowerCase() === userWallet.toLowerCase()
            );

            if (pIdx !== -1) {
                const currentPts = participants[pIdx].points || (participants[pIdx].wins || 0) * 3 + (participants[pIdx].draws || 0);
                const updateDoc: any = {
                    $set: {
                        [`participants.${pIdx}.points`]: currentPts + ptsToAdd,
                        [`participants.${pIdx}.updatedAt`]: new Date().toISOString()
                    },
                    $inc: {
                        [`participants.${pIdx}.${isWin ? 'wins' : isDraw ? 'draws' : 'losses'}`]: 1
                    }
                };
                await tournamentsCollection.updateOne({ _id: tournament._id }, updateDoc);
            }

            return res.status(200).json({
                success: true,
                message: `Leaderboard score recorded (+${ptsToAdd} pts)`,
                pointsAdded: ptsToAdd
            });
        }

        // 2. Find Match
        if (!Array.isArray(tournament.matches)) {
            return res.status(404).json({ error: 'Tournament matches not initialized' });
        }

        const matchIndex = findTournamentMatchIndex(tournament.matches, matchId);
        if (matchIndex === -1) {
            return res.status(404).json({ error: 'Match not found' });
        }

        const match = tournament.matches[matchIndex];

        // 3. Determine Player (1 or 2)
        const isPlayer1 = match.player1?.wallet?.toLowerCase() === userWallet.toLowerCase();
        const isPlayer2 = match.player2?.wallet?.toLowerCase() === userWallet.toLowerCase();

        if (!isPlayer1 && !isPlayer2) {
            return res.status(403).json({ error: 'You are not in this match' });
        }

        // 4. Update Score
        const updateField = isPlayer1 ? `matches.${matchIndex}.player1` : `matches.${matchIndex}.player2`;

        // Optimistic Update first
        await tournamentsCollection.updateOne(
            { _id: tournament._id },
            {
                $set: {
                    [`${updateField}.score`]: score,
                    [`${updateField}.timeTaken`]: timeTaken || 999999 // Default to high if missing
                }
            }
        );

        // 5. Check Opponent: Handle BYE and Bot Auto-Play
        const opponent = isPlayer1 ? match.player2 : match.player1;
        const isOpponentBye = !opponent || opponent.username === 'BYE' || !opponent.wallet;
        const isOpponentBot = Boolean(opponent?.username?.includes('Bot') || opponent?.wallet?.includes('0xBot'));

        if (isOpponentBye) {
            // Instant BYE advancement
            const p1Obj = isPlayer1 ? match.player1 : match.player2;
            const winnerWallet = p1Obj?.wallet || userWallet;
            const winnerUsername = p1Obj?.username || 'Player';

            await tournamentsCollection.updateOne(
                { _id: tournament._id },
                {
                    $set: {
                        [`matches.${matchIndex}.winner_wallet`]: winnerWallet,
                        [`matches.${matchIndex}.winner`]: winnerUsername,
                        [`matches.${matchIndex}.status`]: 'COMPLETED'
                    }
                }
            );

            // Advance to next round
            const currentRound = Number(match.round || 1);
            const maxPlayers = Number(tournament.maxPlayers || 16);
            const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));
            const nextRound = currentRound + 1;
            const matchNum = Number(match.matchNumber) || parseInt(String(match.id).match(/M(\d+)/i)?.[1] || '1', 10);
            const nextMatchNum = Math.ceil(matchNum / 2);
            const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
            const isNextPlayer1 = (matchNum % 2 !== 0);

            const nextMatchIndex = findTournamentMatchIndex(tournament.matches, nextMatchId);
            if (nextMatchIndex !== -1) {
                const slotField = isNextPlayer1 ? `matches.${nextMatchIndex}.player1` : `matches.${nextMatchIndex}.player2`;
                const otherSlot = isNextPlayer1 ? tournament.matches[nextMatchIndex]?.player2 : tournament.matches[nextMatchIndex]?.player1;
                const isBothFilled = Boolean(otherSlot && (otherSlot.wallet || otherSlot.username));

                const nextUpdate: any = {
                    [slotField]: {
                        wallet: p1Obj?.wallet,
                        username: p1Obj?.username,
                        avatar: p1Obj?.avatar,
                        score: 0
                    }
                };
                if (isBothFilled) nextUpdate[`matches.${nextMatchIndex}.status`] = 'live';

                await tournamentsCollection.updateOne(
                    { _id: tournament._id },
                    { $set: nextUpdate }
                );
            }

            return res.status(200).json({ success: true, message: 'BYE Match Advanced', winner: winnerWallet });
        }

        if (isOpponentBot && (opponent?.score === undefined || opponent?.score === null || opponent?.score === 0)) {
            const botScore = Math.floor(Math.random() * 4000) + 1500; // Random score 1500-5500
            const botTime = Math.floor(Math.random() * 300) + 60; // 60-360 seconds

            const botUpdateField = isPlayer1 ? `matches.${matchIndex}.player2` : `matches.${matchIndex}.player1`;

            // Apply Bot Score Update
            await tournamentsCollection.updateOne(
                { _id: tournament._id },
                {
                    $set: {
                        [`${botUpdateField}.score`]: botScore,
                        [`${botUpdateField}.timeTaken`]: botTime
                    }
                }
            );

            // Update local ref for comparison
            if (isPlayer1 && match.player2) {
                match.player2.score = botScore;
                match.player2.timeTaken = botTime;
            } else if (match.player1) {
                match.player1.score = botScore;
                match.player1.timeTaken = botTime;
            }

            console.log(`[Tournament] Bot ${opponent?.username} auto-played: ${botScore}pts in ${botTime}s`);
        }

        // 6. Check if Match is Complete (Direct Win, Direct Loss/Resignation, or Both played)
        const isDirectWin = req.body.status === 'win' || req.body.status === 'WIN';
        const isDirectLoss = req.body.status === 'loss' || req.body.status === 'LOSS' || req.body.reason === 'resigned' || req.body.reason === 'RESIGNATION';
        const opponentScore = isPlayer1 ? match.player2?.score : match.player1?.score;

        if (isDirectWin || isDirectLoss || (opponentScore !== undefined && opponentScore !== null)) {
            // DECIDE WINNER
            let winnerWallet = null;
            let winnerObj = null;

            if (isDirectWin) {
                winnerWallet = isPlayer1 ? match.player1?.wallet : match.player2?.wallet;
                winnerObj = isPlayer1 ? match.player1 : match.player2;
            } else if (isDirectLoss) {
                // If this player lost or resigned, the opposing contestant automatically advances!
                winnerWallet = isPlayer1 ? match.player2?.wallet : match.player1?.wallet;
                winnerObj = isPlayer1 ? match.player2 : match.player1;
            } else {
                const p1Score = isPlayer1 ? score : (match.player1?.score ?? 0);
                const p2Score = isPlayer1 ? (match.player2?.score ?? 0) : score;

                const p1 = isPlayer1 ? { ...match.player1, score, timeTaken: timeTaken || 999999 } : match.player1;
                const p2 = isPlayer1 ? match.player2 : { ...match.player2, score, timeTaken: timeTaken || 999999 };

                // Logic: High Score Wins. Tie -> Low Time Wins. Tie -> P1 Wins (Seed).
                let winnerIsP1 = false;

                if (p1Score > p2Score) {
                    winnerIsP1 = true;
                } else if (p2Score > p1Score) {
                    winnerIsP1 = false;
                } else {
                    // Scores Equal - Time Tie Breaker
                    const t1 = p1?.timeTaken || 999999;
                    const t2 = p2?.timeTaken || 999999;
                    if (t1 < t2) winnerIsP1 = true;
                    else if (t2 < t1) winnerIsP1 = false;
                    else winnerIsP1 = true; // Absolute Tie -> P1
                }

                if (winnerIsP1) {
                    winnerWallet = match.player1?.wallet;
                    winnerObj = match.player1;
                } else {
                    winnerWallet = match.player2?.wallet;
                    winnerObj = match.player2;
                }
            }

            const winnerUsername = winnerObj?.username || winnerObj?.name || 'Winner';

            const finalP1Score = isPlayer1 ? (score || 1) : (match.player1?.score ?? 0);
            const finalP2Score = isPlayer1 ? (match.player2?.score ?? 0) : (score || 1);

            // Update Match Status and Scores
            await tournamentsCollection.updateOne(
                { _id: tournament._id },
                {
                    $set: {
                        [`matches.${matchIndex}.player1.score`]: finalP1Score,
                        [`matches.${matchIndex}.player2.score`]: finalP2Score,
                        [`matches.${matchIndex}.winner_wallet`]: winnerWallet,
                        [`matches.${matchIndex}.winner`]: winnerUsername,
                        [`matches.${matchIndex}.status`]: 'COMPLETED'
                    }
                }
            );

            // 7. ADVANCE TO NEXT ROUND
            const currentRound = Number(match.round || 1);
            const maxPlayers = Number(tournament.maxPlayers || 16);
            const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));
            const nextRound = currentRound + 1;

            const matchNum = Number(match.matchNumber) || parseInt(String(match.id).match(/M(\d+)/i)?.[1] || '1', 10);
            const nextMatchNum = Math.ceil(matchNum / 2);
            const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
            const isNextPlayer1 = (matchNum % 2 !== 0); // Odd M1 -> P1, Even M2 -> P2

            const nextMatchIndex = findTournamentMatchIndex(tournament.matches, nextMatchId);

            if (nextMatchIndex !== -1) {
                // Determine Slot
                const slotField = isNextPlayer1 ? `matches.${nextMatchIndex}.player1` : `matches.${nextMatchIndex}.player2`;
                const otherSlot = isNextPlayer1 ? tournament.matches[nextMatchIndex]?.player2 : tournament.matches[nextMatchIndex]?.player1;
                const isBothFilled = Boolean(otherSlot && (otherSlot.wallet || otherSlot.username));

                const nextUpdate: any = {
                    [slotField]: {
                        wallet: winnerObj?.wallet,
                        username: winnerObj?.username,
                        avatar: winnerObj?.avatar,
                        score: 0
                    }
                };

                if (isBothFilled) {
                    nextUpdate[`matches.${nextMatchIndex}.status`] = 'live';
                }

                await tournamentsCollection.updateOne(
                    { _id: tournament._id },
                    { $set: nextUpdate }
                );
                console.log(`[Tournament] Match ${matchId} Complete. Winner ${winnerUsername} advanced to ${nextMatchId}`);
            } else if (currentRound >= totalRounds) {
                // Championship Final - reached the final round and no subsequent match
                await tournamentsCollection.updateOne(
                    { _id: tournament._id },
                    { 
                        $set: { 
                            status: 'COMPLETED', 
                            winner_wallet: winnerWallet,
                            winner_username: winnerUsername,
                            champion: { userId: winnerWallet, username: winnerUsername },
                            championId: winnerWallet,
                            onchainSettlementStatus: 'PENDING_RETRY',
                            completedAt: new Date()
                        } 
                    }
                );
                console.log(`[Tournament] CHAMPION CROWNED: ${winnerUsername} (${winnerWallet})`);
            }

            return res.status(200).json({ success: true, message: 'Match Complete', winner: winnerWallet });
        }

        return res.status(200).json({ success: true, message: 'Score Submitted. Waiting for opponent.' });

    } catch (error) {
        console.error('Error submitting tournament score:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
