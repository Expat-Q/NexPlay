import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { q } = req.query;
    const apiKey = process.env.NEYNAR_API_KEY;

    if (!q || typeof q !== 'string') {
        return res.status(400).json({ error: 'Query parameter required' });
    }

    if (!apiKey) {
        return res.status(500).json({ error: 'Server misconfiguration: Missing Neynar API Key' });
    }

    try {
        const response = await fetch(`https://api.neynar.com/v2/farcaster/user/search?q=${encodeURIComponent(q)}&limit=8`, {
            headers: {
                'accept': 'application/json',
                'x-api-key': apiKey
            },
        });

        if (!response.ok) {
            throw new Error(`Neynar API error: ${response.status}`);
        }

        const data = await response.json();

        // Transform for frontend compatibility if needed, or pass through
        // Neynar 'result.users' structure is slightly different but robust
        // Let's standardise the output to what our frontend expects: { result: { users: [...] } }
        const users = data.result.users.map((u: any) => ({
            fid: u.fid,
            username: u.username,
            displayName: u.display_name,
            pfp: { url: u.pfp_url },
            followerCount: u.follower_count
        }));

        return res.status(200).json({ result: { users } });

    } catch (error) {
        console.error('Neynar Search Error:', error);
        return res.status(500).json({ error: 'Failed to fetch suggestions', details: error.message || String(error) });
    }
}
