import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { logAdminAction } from '@/lib/audit';
import { verifyAdminAuth } from '@/lib/adminAuth';
import { findTournamentMatchIndex } from '@/lib/tournamentUtils';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {
        const { tournamentId, matchId, winnerWallet } = req.body;

        if (!tournamentId || !matchId || !winnerWallet) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournamentsCollection = db.collection('tournaments');

        // 1. Fetch Tournament
        let query: any = { $or: [{ id: String(tournamentId) }, { slug: String(tournamentId) }] };
        if (ObjectId.isValid(String(tournamentId))) {
            query.$or.push({ _id: new ObjectId(String(tournamentId)) });
        }

        const tournament = await tournamentsCollection.findOne(query);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        // 2. Find Match
        const matchIndex = findTournamentMatchIndex(tournament.matches, matchId);
        if (matchIndex === -1) {
            return res.status(404).json({ error: 'Match not found' });
        }

        const match = tournament.matches[matchIndex];

        // 3. Validate Winner
        const isPlayer1 = match.player1.wallet?.toLowerCase() === winnerWallet.toLowerCase();
        const isPlayer2 = match.player2.wallet?.toLowerCase() === winnerWallet.toLowerCase();

        if (!isPlayer1 && !isPlayer2) {
            return res.status(400).json({ error: 'Winner wallet does not match any player in this match' });
        }

        const winnerObj = isPlayer1 ? match.player1 : match.player2;

        // 4. Force Update This Match
        await tournamentsCollection.updateOne(
            { _id: tournament._id },
            {
                $set: {
                    [`matches.${matchIndex}.winner_wallet`]: winnerWallet,
                    [`matches.${matchIndex}.status`]: 'COMPLETED',
                    [`matches.${matchIndex}.manual_override`]: true // Audit flag
                }
            }
        );

        // 5. ADVANCE TO NEXT ROUND (Copied & Simplified from submit_score)
        const nextRound = match.round + 1;
        const matchNum = parseInt(match.id.split('-M')[1]);
        const nextMatchNum = Math.ceil(matchNum / 2);
        const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
        const isNextPlayer1 = (matchNum % 2 !== 0);

        const nextMatchIndex = tournament.matches.findIndex((m: any) => m.id === nextMatchId);

        if (nextMatchIndex !== -1) {
            const slotField = isNextPlayer1 ? `matches.${nextMatchIndex}.player1` : `matches.${nextMatchIndex}.player2`;

            await tournamentsCollection.updateOne(
                { _id: tournament._id },
                {
                    $set: {
                        [slotField]: {
                            wallet: winnerObj.wallet,
                            username: winnerObj.username,
                            avatar: winnerObj.avatar,
                            score: 0
                        }
                    }
                }
            );
            console.log(`[Admin] Forced Match ${matchId}. Winner ${winnerObj.username} advanced to ${nextMatchId}`);
        } else {
            // Check if Grand Final
            // Assuming 3 rounds for 8 players, or just check if it was last round
            const totalRounds = Math.log2(tournament.maxPlayers);
            if (match.round === totalRounds) {
                await tournamentsCollection.updateOne(
                    { _id: tournament._id },
                    { $set: { status: 'COMPLETED', winner_wallet: winnerWallet } }
                );
                console.log(`[Admin] Forced CHAMPION: ${winnerObj.username}`);
            }
        }

        // Log Action
        await logAdminAction('FORCE_MATCH_WINNER', {
            tournamentId,
            matchId,
            winnerWallet,
            matchBefore: {
                p1: match.player1.username,
                p2: match.player2.username
            }
        });

        return res.status(200).json({ success: true, message: `Match ${matchId} fixed. Winner: ${winnerObj.username}` });

    } catch (error) {
        console.error('Error forcing match winner:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
