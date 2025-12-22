import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle } from './_store';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    const { id } = req.query;

    if (req.method === 'GET') {
        const battle = findBattle(id as string);

        if (!battle) {
            return res.status(404).json({ error: 'Battle not found' });
        }

        res.status(200).json(battle);
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
