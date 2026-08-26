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

        const tournament = await tournamentsCollection.findOne({ _id: new ObjectId(tournamentId) });

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        if (tournament.status !== 'UPCOMING' && tournament.status !== 'OPEN') {
            return res.status(400).json({ error: 'Tournament already started or completed' });
        }

        const participants = tournament.participants || [];
        let requiredSize = tournament.maxPlayers || 8; // Default to 8 if missing

        // ADAPTIVE SIZING: If we start with <= 4 players, downgrade to 4-player bracket
        // This prevents generating empty rounds (BYEs) for 8-player slots.
        if (participants.length <= 4) {
            requiredSize = 4;
        }

        if (participants.length < requiredSize) {
            // For MVP testing, maybe allow manual start? 
            // But user asked for readiness, so let's stick to rules or allow force start if admin.
            // Let's assume strict for now, but maybe allow >2 for demo.
            if (participants.length < 2) {
                return res.status(400).json({ error: 'Not enough participants to start' });
            }
        }

        // Shuffle participants
        const shuffled = [...participants].sort(() => Math.random() - 0.5);
        const matches = [];

        // Simple Bracket Generation (Works for 4 or 8)
        // We'll generate a flat list of matches with IDs

        let matchCount = 0;
        const generateMatchId = (r: number, m: number) => `R${r}-M${m}`;

        // Round 1 (Round of 16) - If 16 players
        if (requiredSize === 16 || participants.length > 8) {
            // R1: 8 matches
            for (let i = 0; i < 8; i++) {
                matches.push({
                    id: generateMatchId(1, i + 1),
                    round: 1,
                    player1: shuffled[i * 2] || { username: 'BYE', wallet: null },
                    player2: shuffled[i * 2 + 1] || { username: 'BYE', wallet: null },
                    winner_wallet: null,
                    status: 'PENDING',
                    nextMatchId: generateMatchId(2, Math.floor(i / 2) + 1)
                });
            }
            // R2: 4 matches (QF)
            for (let i = 0; i < 4; i++) {
                matches.push({
                    id: generateMatchId(2, i + 1),
                    round: 2,
                    player1: { placeholder: true },
                    player2: { placeholder: true },
                    winner_wallet: null,
                    status: 'SCHEDULED',
                    nextMatchId: generateMatchId(3, Math.floor(i / 2) + 1)
                });
            }
            // R3: 2 matches (SF)
            for (let i = 0; i < 2; i++) {
                matches.push({
                    id: generateMatchId(3, i + 1),
                    round: 3,
                    player1: { placeholder: true },
                    player2: { placeholder: true },
                    winner_wallet: null,
                    status: 'SCHEDULED',
                    nextMatchId: generateMatchId(4, 1)
                });
            }
            // R4: 1 match (Final)
            matches.push({
                id: generateMatchId(4, 1),
                round: 4,
                player1: { placeholder: true },
                player2: { placeholder: true },
                winner_wallet: null,
                status: 'SCHEDULED'
            });

        } else if (requiredSize === 8 || participants.length > 4) {
            // R1: 4 matches
            for (let i = 0; i < 4; i++) {
                matches.push({
                    id: generateMatchId(1, i + 1),
                    round: 1,
                    player1: shuffled[i * 2] || { username: 'BYE', wallet: null },
                    player2: shuffled[i * 2 + 1] || { username: 'BYE', wallet: null },
                    winner_wallet: null,
                    status: 'PENDING',
                    nextMatchId: generateMatchId(2, Math.floor(i / 2) + 1)
                });
            }
            // R2: 2 matches (Semis)
            for (let i = 0; i < 2; i++) {
                matches.push({
                    id: generateMatchId(2, i + 1),
                    round: 2,
                    player1: { placeholder: true }, // Waiting for winner
                    player2: { placeholder: true },
                    winner_wallet: null,
                    status: 'SCHEDULED',
                    nextMatchId: generateMatchId(3, 1)
                });
            }
            // R3: 1 match (Final)
            matches.push({
                id: generateMatchId(3, 1),
                round: 3,
                player1: { placeholder: true },
                player2: { placeholder: true },
                winner_wallet: null,
                status: 'SCHEDULED'
            });

        } else {
            // Semi Finals (Round 1) - If 4 players
            for (let i = 0; i < 2; i++) {
                matches.push({
                    id: generateMatchId(1, i + 1),
                    round: 1,
                    player1: shuffled[i * 2] || { username: 'BYE', wallet: null },
                    player2: shuffled[i * 2 + 1] || { username: 'BYE', wallet: null },
                    winner_wallet: null,
                    status: 'PENDING',
                    nextMatchId: generateMatchId(2, 1) // Both go to R2-M1
                });
            }
            // R2: 1 match (Final)
            matches.push({
                id: generateMatchId(2, 1),
                round: 2,
                player1: { placeholder: true },
                player2: { placeholder: true },
                winner_wallet: null,
                status: 'SCHEDULED'
            });
        }

        // Update DB
        await tournamentsCollection.updateOne(
            { _id: new ObjectId(tournamentId) },
            {
                $set: {
                    status: 'LIVE',
                    matches: matches,
                    startedAt: new Date()
                }
            }
        );

        return res.status(200).json({ success: true, message: "Tournament Started", matches });

    } catch (e) {
        console.error(e);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
