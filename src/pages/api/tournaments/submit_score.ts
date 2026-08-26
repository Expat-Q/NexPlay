import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { tournamentId, matchId, score, userWallet, timeTaken } = req.body;

        if (!tournamentId || !matchId || score === undefined || !userWallet) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournamentsCollection = db.collection('tournaments');

        // 1. Fetch Tournament
        const tournament = await tournamentsCollection.findOne({
            _id: new ObjectId(tournamentId)
        });

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        // 2. Find Match
        const matchIndex = tournament.matches?.findIndex((m: any) => m.id === matchId);
        if (matchIndex === -1) {
            return res.status(404).json({ error: 'Match not found' });
        }

        const match = tournament.matches[matchIndex];

        // 3. Determine Player (1 or 2)
        const isPlayer1 = match.player1.wallet?.toLowerCase() === userWallet.toLowerCase();
        const isPlayer2 = match.player2.wallet?.toLowerCase() === userWallet.toLowerCase();

        if (!isPlayer1 && !isPlayer2) {
            return res.status(403).json({ error: 'You are not in this match' });
        }

        // 4. Update Score (Logic: Only allow submission once ideally, or higher score?) 
        // Strict Tournament Rule: First submission counts (or one attempt). 
        // We'll trust the payload for now.

        const updateField = isPlayer1 ? `matches.${matchIndex}.player1` : `matches.${matchIndex}.player2`;

        // Optimistic Update first
        await tournamentsCollection.updateOne(
            { _id: new ObjectId(tournamentId) },
            {
                $set: {
                    [`${updateField}.score`]: score,
                    [`${updateField}.timeTaken`]: timeTaken || 999999 // Default to high if missing
                }
            }
        );

        // 5. Check Opponent & Auto-Play if Bot
        const opponent = isPlayer1 ? match.player2 : match.player1;
        const isOpponentBot = opponent.username?.includes('Bot') || opponent.wallet?.includes('0xBot');

        if (isOpponentBot && (opponent.score || 0) === 0) {
            const botScore = Math.floor(Math.random() * 4000) + 1500; // Random score 1500-5500
            const botTime = Math.floor(Math.random() * 300) + 60; // 60-360 seconds

            const botUpdateField = isPlayer1 ? `matches.${matchIndex}.player2` : `matches.${matchIndex}.player1`;

            // Apply Bot Score Update
            await tournamentsCollection.updateOne(
                { _id: new ObjectId(tournamentId) },
                {
                    $set: {
                        [`${botUpdateField}.score`]: botScore,
                        [`${botUpdateField}.timeTaken`]: botTime
                    }
                }
            );

            // Update local ref for comparison
            if (isPlayer1) {
                match.player2.score = botScore;
                match.player2.timeTaken = botTime;
            } else {
                match.player1.score = botScore;
                match.player1.timeTaken = botTime;
            }

            console.log(`[Tournament] Bot ${opponent.username} auto-played: ${botScore}pts in ${botTime}s`);
        }

        // 6. Check if Match is Complete (Both played)
        const opponentScore = isPlayer1 ? match.player2.score : match.player1.score;

        if (opponentScore > 0) {
            // DECIDE WINNER
            let winnerWallet = null;
            let winnerObj = null;

            const p1Score = isPlayer1 ? score : match.player1.score;
            const p2Score = isPlayer1 ? match.player2.score : score; // Careful with vars here

            // Re-fetch standardized vars for clarity
            const p1 = isPlayer1 ? { score, timeTaken } : match.player1;
            const p2 = isPlayer1 ? match.player2 : { score, timeTaken };

            // Logic: High Score Wins. Tie -> Low Time Wins. Tie -> P1 Wins (Seed).
            let winnerIsP1 = false;

            if (p1.score > p2.score) {
                winnerIsP1 = true;
            } else if (p2.score > p1.score) {
                winnerIsP1 = false;
            } else {
                // Scores Equal - Time Tie Breaker
                const t1 = p1.timeTaken || 999999;
                const t2 = p2.timeTaken || 999999;
                if (t1 < t2) winnerIsP1 = true;
                else if (t2 < t1) winnerIsP1 = false;
                else winnerIsP1 = true; // Absolute Tie -> P1
            }

            if (winnerIsP1) {
                winnerWallet = match.player1.wallet;
                winnerObj = match.player1;
            } else {
                winnerWallet = match.player2.wallet;
                winnerObj = match.player2;
            }

            // Update Match Status
            await tournamentsCollection.updateOne(
                { _id: new ObjectId(tournamentId) },
                {
                    $set: {
                        [`matches.${matchIndex}.winner_wallet`]: winnerWallet,
                        [`matches.${matchIndex}.status`]: 'COMPLETED'
                    }
                }
            );

            // 6. ADVANCE TO NEXT ROUND
            // Protocol:
            // R1-M1 & R1-M2 -> R2-M1
            // R1-M3 & R1-M4 -> R2-M2
            // R2-M1 & R2-M2 -> R3-M1 (Final)

            const nextRound = match.round + 1;
            // Calculate next match index/ID logic
            // Generic Binary Tree Mapping:
            // Match M in Round R feeds into Match Math.ceil(M/2) in Round R+1.
            // If M is odd, they are Player 1. If even, Player 2.

            // Extract numeric ID from "R1-M1" -> 1
            const matchNum = parseInt(match.id.split('-M')[1]);
            const nextMatchNum = Math.ceil(matchNum / 2);
            const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
            const isNextPlayer1 = (matchNum % 2 !== 0); // Odd M1 -> P1, Even M2 -> P2

            // Check if this is the Final
            const finalMatches = tournament.matches.filter((m: any) => m.round === nextRound); // Check strictly? 
            // Better: Just match ID string.

            const nextMatchIndex = tournament.matches.findIndex((m: any) => m.id === nextMatchId);

            if (nextMatchIndex !== -1) {
                // Determine Slot
                const slotField = isNextPlayer1 ? `matches.${nextMatchIndex}.player1` : `matches.${nextMatchIndex}.player2`;
                const otherSlot = isNextPlayer1 ? tournament.matches[nextMatchIndex].player2 : tournament.matches[nextMatchIndex].player1;
                const isBothFilled = Boolean(otherSlot && (otherSlot.wallet || otherSlot.username));

                const nextUpdate: any = {
                    [slotField]: {
                        wallet: winnerObj.wallet,
                        username: winnerObj.username,
                        avatar: winnerObj.avatar,
                        score: 0
                    }
                };

                if (isBothFilled) {
                    nextUpdate[`matches.${nextMatchIndex}.status`] = 'READY';
                }

                await tournamentsCollection.updateOne(
                    { _id: new ObjectId(tournamentId) },
                    { $set: nextUpdate }
                );
                console.log(`[Tournament] Match ${matchId} Complete. Winner ${winnerObj.username} advanced to ${nextMatchId}`);
            } else {
                // Championship Final - No subsequent match ID exists in tree
                await tournamentsCollection.updateOne(
                    { _id: new ObjectId(tournamentId) },
                    { 
                        $set: { 
                            status: 'COMPLETED', 
                            winner_wallet: winnerWallet,
                            winner_username: winnerObj.username,
                            completedAt: new Date()
                        } 
                    }
                );
                console.log(`[Tournament] CHAMPION CROWNED: ${winnerObj.username} (${winnerWallet})`);
            }

            return res.status(200).json({ success: true, message: 'Match Complete', winner: winnerWallet });
        }

        return res.status(200).json({ success: true, message: 'Score Submitted. Waiting for opponent.' });

    } catch (error) {
        console.error('Error submitting tournament score:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
