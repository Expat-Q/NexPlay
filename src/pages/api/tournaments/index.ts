import type { NextApiRequest, NextApiResponse } from 'next';
import { getTournaments, addTournament } from './_store';
import { Tournament } from '../../../types/tournament';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'GET') {
        const tournaments = getTournaments();
        // Sort by newest first
        const sorted = [...tournaments].sort((a, b) => b.createdAt - a.createdAt);
        return res.status(200).json(sorted);
    } else if (req.method === 'POST') {
        const { name, sport, size, entryFee, prizePool } = req.body;

        if (!name || !sport || !size) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const newTournament: Tournament = {
            id: `tourney_${Date.now()}`,
            name,
            sport,
            size: Number(size),
            entryFee: entryFee || "0",
            prizePool: prizePool || "0 ETH",
            status: 'OPEN',
            createdAt: Date.now(),
            participants: [],
            rounds: [],
            winner: undefined
        };

        addTournament(newTournament);
        return res.status(201).json(newTournament);
    } else {
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
