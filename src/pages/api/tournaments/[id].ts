import type { NextApiRequest, NextApiResponse } from 'next';
import { findTournament } from './_store';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    const { id } = req.query;

    if (req.method === 'GET') {
        const tournament = findTournament(id as string);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        return res.status(200).json(tournament);
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
