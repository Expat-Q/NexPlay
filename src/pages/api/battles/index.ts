import type { NextApiRequest, NextApiResponse } from 'next';
import { getBattles } from './_store';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'GET') {
        const battles = getBattles();
        res.status(200).json(battles);
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
