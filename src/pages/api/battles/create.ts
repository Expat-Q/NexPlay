import type { NextApiRequest, NextApiResponse } from 'next';
import { addBattle } from './_store';
import { Battle } from '../../../types/battle';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'POST') {
        const { playerAddress, myHandle, opponentHandle, sport } = req.body;

        if (!playerAddress || !myHandle || !opponentHandle || !sport) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const newBattle: Battle = {
            id: `battle_${Date.now()}`,
            sport,
            status: 'PENDING',
            createdAt: Date.now(),
            rulesAccepted: true, // Assumed accepted by the time it hits API
            player1: {
                address: playerAddress,
                twitterHandle: myHandle,
                score: 0
            },
            player2: {
                address: 'waiting...',
                twitterHandle: opponentHandle,
                score: 0
            }
        };

        addBattle(newBattle);
        res.status(201).json(newBattle);
    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
