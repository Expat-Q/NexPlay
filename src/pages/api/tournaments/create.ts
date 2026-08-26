import { NextApiRequest, NextApiResponse } from 'next';

/**
 * Tournament creation forwarder.
 *
 * This route used to write to the `tournaments` collection directly, with no
 * authentication at all, and it silently dropped `escrowTxHash` — so a founder could
 * fund an onchain prize pool, be shown a success toast, and have the escrow reference
 * discarded. It also minted its own id scheme, which meant the backend's escrow key
 * (`escrowTournamentId`) was never derived for anything created through the studio.
 *
 * Creation now has a single writer: `POST /api/v1/tournaments/create` on the backend,
 * which requires a verified session, derives and persists the bytes32 escrow key, and
 * refuses an escrowTxHash while onchain prizes are flagged off. This handler only
 * forwards the request (with the caller's Authorization header) so same-origin callers
 * keep working.
 */

function getBackendBaseUrl(): string {
  const envUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL;

  return (envUrl || 'http://localhost:8080').replace(/\/+$/, '');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      error: 'A verified wallet session is required to create a tournament.',
    });
  }

  try {
    const upstream = await fetch(`${getBackendBaseUrl()}/api/v1/tournaments/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(req.body || {}),
    });

    const text = await upstream.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      return res.status(502).json({
        success: false,
        error: `Unexpected response from tournament service: ${text.slice(0, 200)}`,
      });
    }

    return res.status(upstream.status).json(json);
  } catch (error: any) {
    console.error('Error forwarding tournament creation:', error);
    return res.status(502).json({
      success: false,
      error: error?.message || 'Tournament service unreachable',
    });
  }
}
