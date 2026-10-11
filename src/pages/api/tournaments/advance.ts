import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { TournamentMatch } from '../../../types/tournament';
import { findTournamentMatchIndex } from '@/lib/tournamentUtils';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    try {
        const { tournamentId, matchId } = req.body;

        if (!tournamentId || !matchId) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournamentsCollection = db.collection('tournaments');
        const battlesCollection = db.collection('battles');

        // 1. Fetch Tournament
        let query: any = { $or: [{ id: String(tournamentId) }, { slug: String(tournamentId) }] };
        if (ObjectId.isValid(String(tournamentId))) {
            query.$or.push({ _id: new ObjectId(String(tournamentId)) });
        }

        const tournament = await tournamentsCollection.findOne(query);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        // 2. Find Match in flattened `matches` array (assuming Start.ts flattened it, but let's check structure)
        // In previous Start.ts, we used a flat `matches` array in the DB update.
        // Let's assume `matches` is the source of truth now.

        const matches = tournament.matches || [];
        const matchIndex = findTournamentMatchIndex(matches, matchId);

        if (matchIndex === -1) {
            return res.status(404).json({ error: 'Match not found' });
        }

        const match = matches[matchIndex];

        if (match.status === 'COMPLETED') {
            return res.status(200).json({ message: 'Match already completed', tournament });
        }

        // Check linked battle (if applicable - for now we might auto-advance based on Score?)
        // The original logic checked `battleId`. If your system relies on battles, keep it.
        // If it relies on `submit_score` updating the match directly, we might just need to check if a winner is set.

        // START_LOGIC_BRANCH: Checking Score-based advancement directly from `submit_score` results
        // If `submit_score` sets the scores, we can determine winner here.

        const p1Score = match.player1?.score;
        const p2Score = match.player2?.score;

        let winnerWallet = null;
        let winnerParticipant = null;

        if (p1Score !== undefined && p2Score !== undefined) {
            // Tie-breaker? Time taken? For now, higher score wins.
            if (p1Score > p2Score) {
                winnerWallet = match.player1.wallet;
                winnerParticipant = match.player1;
            } else if (p2Score > p1Score) {
                winnerWallet = match.player2.wallet;
                winnerParticipant = match.player2;
            } else {
                // Random or Coin flip if tie? Or Time?
                // Default to P1 for MVP
                winnerWallet = match.player1.wallet;
                winnerParticipant = match.player1;
            }
        } else {
            // Logic for checking "Battle" collection if specific battleId exists
            if (match.battleId) {
                let battleQuery: any = { $or: [{ id: String(match.battleId) }] };
                if (ObjectId.isValid(String(match.battleId))) {
                    battleQuery.$or.push({ _id: new ObjectId(String(match.battleId)) });
                }
                const battle = await battlesCollection.findOne(battleQuery);
                if (battle && battle.winner) {
                    winnerWallet = battle.winner;
                    winnerParticipant = match.player1?.wallet === winnerWallet ? match.player1 : match.player2;
                }
            }
        }

        if (!winnerWallet) {
            return res.status(400).json({ error: 'Match not completed or no winner yet' });
        }

        // 3. Update Current Match
        const matchUpdate = {
            [`matches.${matchIndex}.winner_wallet`]: winnerWallet,
            [`matches.${matchIndex}.status`]: 'COMPLETED'
        };

        // 4. Advance to Next Match
        let nextMatchUpdate = {};
        if (match.nextMatchId) {
            const nextMatchIndex = findTournamentMatchIndex(matches, match.nextMatchId);
            if (nextMatchIndex !== -1) {
                const nextMatch = matches[nextMatchIndex];

                // Heuristic: Is Player1 slot empty?
                // We need to check if we are filling p1 or p2.
                // The bracket generator usually implies logical flow. 
                // Simple logic: If p1 is placeholder/empty, fill it. Else p2.

                const isP1Filled = nextMatch.player1 && !nextMatch.player1.placeholder;

                if (!isP1Filled) {
                    nextMatchUpdate = { [`matches.${nextMatchIndex}.player1`]: winnerParticipant };
                } else {
                    nextMatchUpdate = { 
                        [`matches.${nextMatchIndex}.player2`]: winnerParticipant,
                        [`matches.${nextMatchIndex}.status`]: 'READY'
                    };
                }
            }
        } else {
            // Tournament Complete
            nextMatchUpdate = {
                status: 'COMPLETED',
                winner_wallet: winnerWallet,
                completedAt: new Date()
            };
        }

        // 5. Execute DB Update
        await tournamentsCollection.updateOne(
            { _id: tournament._id },
            { $set: { ...matchUpdate, ...nextMatchUpdate } }
        );

        return res.status(200).json({ success: true, winner: winnerWallet });

    } catch (e) {
        console.error(e);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
