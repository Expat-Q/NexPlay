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
        // Fallback to client.warpcast.com (Unofficial/Free)
        const response = await fetch(`https://client.warpcast.com/v2/search-users?q=${encodeURIComponent(q)}&limit=8`, {
            headers: {
                'Content-Type': 'application/json'
            },
        });

        if (!response.ok) {
            throw new Error(`Warpcast API error: ${response.status}`);
        }

        const data = await response.json();

        const users = data.result.users.map((u: any) => ({
            fid: u.fid,
            username: u.username,
            displayName: u.displayName,
            pfp: { url: u.pfp.url },
            followerCount: u.followerCount || 0
        }));

        return res.status(200).json({ result: { users } });

    } catch (error: any) {
        console.error('Search Error:', error);
        return res.status(500).json({ error: 'Failed to fetch suggestions', details: error.message });
    }
}
