import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    try {
        const { tournamentId } = req.body;

        if (!tournamentId) {
            return res.status(400).json({ error: 'Missing tournamentId' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournamentsCollection = db.collection('tournaments');

        let query: any = { $or: [{ id: String(tournamentId) }, { slug: String(tournamentId) }] };
        if (ObjectId.isValid(String(tournamentId))) {
            query.$or.push({ _id: new ObjectId(String(tournamentId)) });
        }

        const tournament = await tournamentsCollection.findOne(query);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        if (tournament.status !== 'UPCOMING' && tournament.status !== 'OPEN') {
            return res.status(400).json({ error: 'Tournament already started or completed' });
        }

        const participants = tournament.participants || [];
        const requiredSize = Number(tournament.maxPlayers) || 8;

        if (participants.length < requiredSize) {
            return res.status(400).json({ 
                error: `Cannot start tournament until all ${requiredSize} player slots are filled (currently ${participants.length}/${requiredSize}).` 
            });
        }

        // Shuffle participants
        const shuffled = [...participants].sort(() => Math.random() - 0.5);
        const matches = [];

        const N = requiredSize;
        const totalRounds = Math.ceil(Math.log2(N));
        const generateMatchId = (r: number, m: number) => `R${r}-M${m}`;

        // Round 1: N/2 matches with 100% real human participants (0 BYEs)
        const round1Count = N / 2;
        for (let i = 0; i < round1Count; i++) {
            matches.push({
                id: generateMatchId(1, i + 1),
                round: 1,
                player1: shuffled[i * 2],
                player2: shuffled[i * 2 + 1],
                winner_wallet: null,
                status: 'PENDING',
                nextMatchId: generateMatchId(2, Math.floor(i / 2) + 1)
            });
        }

        // Subsequent Rounds
        let currentRoundMatchCount = round1Count / 2;
        for (let r = 2; r <= totalRounds; r++) {
            for (let i = 0; i < currentRoundMatchCount; i++) {
                matches.push({
                    id: generateMatchId(r, i + 1),
                    round: r,
                    player1: { placeholder: true },
                    player2: { placeholder: true },
                    winner_wallet: null,
                    status: 'SCHEDULED',
                    ...(r < totalRounds ? { nextMatchId: generateMatchId(r + 1, Math.floor(i / 2) + 1) } : {})
                });
            }
            currentRoundMatchCount = currentRoundMatchCount / 2;
        }

        // Update DB
        await tournamentsCollection.updateOne(
            { _id: tournament._id },
            {
                $set: {
                    status: 'LIVE',
                    matches: matches,
                    startedAt: new Date().toISOString(),
                    startTime: new Date().toISOString()
                }
            }
        );

        return res.status(200).json({ success: true, message: "Tournament Started", matches });

    } catch (e) {
        console.error(e);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
