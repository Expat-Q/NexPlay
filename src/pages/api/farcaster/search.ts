import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { q } = req.query;

    if (!q || typeof q !== 'string') {
        return res.status(400).json({ error: 'Query parameter required' });
    }

    try {
        const response = await fetch(`https://api.warpcast.com/v2/search-users?q=${encodeURIComponent(q)}&limit=8`);

        if (!response.ok) {
            throw new Error(`Upstream API error: ${response.status}`);
        }

        const data = await response.json();
        return res.status(200).json(data);
    } catch (error) {
        console.error('Farcaster Proxy Error:', error);
        return res.status(500).json({ error: 'Failed to fetch suggestions' });
    }
}
