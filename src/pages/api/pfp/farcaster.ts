import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const { username } = req.query;

    if (!username || typeof username !== 'string') {
        return res.status(400).json({ error: 'Username required' });
    }

    let targetUrl = `https://unavatar.io/twitter/${username}`;

    try {
        // 1. Try to find Farcaster PFP first
        const response = await fetch(`https://client.warpcast.com/v2/user-by-username?username=${username}`);
        if (response.ok) {
            const data = await response.json();
            const pfpUrl = data.result?.user?.pfp?.url;
            if (pfpUrl) {
                targetUrl = pfpUrl;
            }
        }
    } catch (error) {
        console.error('Error fetching Farcaster info:', error);
    }

    // 2. Proxy the image data (solves CORS)
    try {
        const fetchOptions = {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
            }
        };

        let imageRes = await fetch(targetUrl, fetchOptions);

        if (!imageRes.ok) {
            console.warn(`[Proxy] Failed to fetch ${targetUrl}, Status: ${imageRes.status}`);
            return res.redirect(307, 'https://unavatar.io/placeholder');
        }

        // Forward content headers
        const contentType = imageRes.headers.get('content-type');
        if (contentType) res.setHeader('Content-Type', contentType);

        res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=43200');

        // Stream the image body to response
        const arrayBuffer = await imageRes.arrayBuffer();
        res.send(Buffer.from(arrayBuffer));

    } catch (error) {
        console.error('Error proxying image:', error);
        // Fallback on severe network error (like ECONNRESET)
        res.redirect(307, 'https://unavatar.io/placeholder');
    }
}
