
import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { fid, limit = '100', cursor } = req.query;
    const apiKey = process.env.NEYNAR_API_KEY;

    if (!fid) {
        return res.status(400).json({ error: 'Missing FID' });
    }

    if (!apiKey) {
        console.error("Missing NEYNAR_API_KEY");
        return res.status(500).json({ error: 'Server misconfiguration: Missing Neynar API Key' });
    }

    try {
        // Neynar v2 Following API
        const url = `https://api.neynar.com/v2/farcaster/following?fid=${fid}&limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`;

        const response = await fetch(url, {
            headers: {
                'accept': 'application/json',
                'x-api-key': apiKey
            }
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Neynar API error: ${response.status} ${errText}`);
        }

        const data = await response.json();

        // Transform Neynar response to our internal format
        const users = data.users.map((u: any) => ({
            fid: u.fid,
            username: u.username,
            displayName: u.display_name,
            pfp: u.pfp_url,
            bio: u.profile.bio.text
        }));

        res.status(200).json({ users, next: data.next.cursor });
    } catch (error: any) {
        console.error('Error fetching following:', error);
        res.status(500).json({ error: 'Failed to fetch following list', details: error.message });
    }
}
