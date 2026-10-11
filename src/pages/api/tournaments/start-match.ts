import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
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
        if (!tournament) return res.status(404).json({ error: 'Tournament not found' });

        const matches = Array.isArray(tournament.matches) ? tournament.matches : [];
        const matchIndex = findTournamentMatchIndex(matches, matchId);

        if (matchIndex === -1) {
            return res.status(404).json({ error: 'Match not found in tournament bracket' });
        }

        const match = matches[matchIndex];
        if (match.battleId) {
            return res.status(200).json({ battleId: match.battleId, message: "Battle already exists" });
        }

        // Continuous NFT Holding Verification for Both Participants
        if (tournament.isNftGated && tournament.contractAddress) {
            const { verifyNftHolding } = await import('@/lib/nftGating');
            const p1Wallet = match.player1?.wallet || match.player1?.address;
            const p2Wallet = match.player2?.wallet || match.player2?.address;

            if (p1Wallet && !(await verifyNftHolding(p1Wallet, tournament.contractAddress))) {
                return res.status(403).json({
                    error: `NFT Holding Required: Participant @${match.player1?.username || 'Player 1'} must hold an NFT from (${tournament.contractAddress}) to play.`
                });
            }
            if (p2Wallet && !(await verifyNftHolding(p2Wallet, tournament.contractAddress))) {
                return res.status(403).json({
                    error: `NFT Holding Required: Participant @${match.player2?.username || 'Player 2'} must hold an NFT from (${tournament.contractAddress}) to play.`
                });
            }
        }

        const battleId = `battle_${Date.now()}_${matchId}`;
        const newBattle = {
            id: battleId,
            sport: tournament.gameKey || tournament.gameType || 'chess',
            status: 'ACTIVE',
            createdAt: Date.now(),
            rulesAccepted: true,
            player1: {
                address: match.player1?.wallet || match.player1?.address || '0x0',
                username: match.player1?.username || 'Player 1',
                score: 0
            },
            player2: {
                address: match.player2?.wallet || match.player2?.address || '0x0',
                username: match.player2?.username || 'Player 2',
                score: 0
            },
            tournamentId: tournament.id || tournament._id.toString(),
            matchId
        };

        await battlesCollection.insertOne(newBattle);

        await tournamentsCollection.updateOne(
            { _id: tournament._id },
            {
                $set: {
                    [`matches.${matchIndex}.battleId`]: battleId,
                    [`matches.${matchIndex}.status`]: 'IN_PROGRESS'
                }
            }
        );

        return res.status(200).json({ success: true, battleId });

    } catch (e: any) {
        console.error('Error in start-match:', e);
        return res.status(500).json({ error: e.message || 'Internal server error' });
    }
}
