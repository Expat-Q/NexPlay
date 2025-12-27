
import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { fid, limit = '100' } = req.query;

    if (!fid) {
        return res.status(400).json({ error: 'Missing FID' });
    }

    try {
        const response = await fetch(
            `https://client.warpcast.com/v2/user-following?fid=${fid}&limit=${limit}`,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
                },
            }
        );

        if (!response.ok) {
            throw new Error(`Warpcast API error: ${response.statusText}`);
        }

        const data = await response.json();

        // Transform to our user format
        const users = data.result.users.map((u: any) => ({
            fid: u.fid,
            username: u.username,
            displayName: u.displayName,
            pfp: u.pfp.url,
            bio: u.profile.bio.text
        }));

        res.status(200).json({ users, next: data.next });
    } catch (error: any) {
        console.error('Error fetching following:', error);
        res.status(500).json({ error: 'Failed to fetch following list', details: error.message });
    }
}
