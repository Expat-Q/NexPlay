import type { NextApiRequest, NextApiResponse } from 'next';
import { addBattle } from './_store';
import { Battle } from '../../../types/battle';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'POST') {
        const { playerAddress, myHandle, opponentHandle, sport, creator_avatar } = req.body;

        if (!playerAddress || !myHandle || !sport) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const newBattle: Battle = {
            id: `battle_${Date.now()}`,
            sport,
            status: 'PENDING',
            createdAt: Date.now(),
            rulesAccepted: true,
            player1: {
                address: playerAddress,
                twitterHandle: myHandle,
                score: 0,
                avatar: creator_avatar
            },
            player2: opponentHandle ? {
                address: 'waiting...',
                twitterHandle: opponentHandle,
                score: 0
            } : undefined
        };

        addBattle(newBattle);
        res.status(201).json(newBattle);
    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
