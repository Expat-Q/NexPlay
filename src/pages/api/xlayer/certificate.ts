import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { matchId } = req.query;
  if (!matchId || typeof matchId !== 'string') {
    return res.status(400).json({ error: 'matchId query parameter required' });
  }

  const rawUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    'http://127.0.0.1:8080';
  const backendUrl = rawUrl.replace('localhost', '127.0.0.1').replace(/\/+$/, '');

  try {
    const upstream = await fetch(`${backendUrl}/api/v1/xlayer/relic-eligibility/${encodeURIComponent(matchId)}`);
    const json = await upstream.json();
    return res.status(upstream.status).json(json);
  } catch (err: any) {
    console.error('[XLayer Certificate Proxy] Error:', err);
    return res.status(500).json({ error: err.message || 'Failed to fetch certificate from backend' });
  }
}
