import type { NextApiRequest, NextApiResponse } from 'next';
import { ethers } from 'ethers';
import { v4 as uuidv4 } from 'uuid';
import clientPromise from '@/lib/mongodb';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '2mb',
    },
  },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  // 1. Try forwarding to backend REST API
  try {
    const rawUrl =
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_BACKEND_URL ||
      'http://127.0.0.1:8080';
    const backendUrl = rawUrl.replace('localhost', '127.0.0.1').replace(/\/+$/, '');

    const upstream = await fetch(`${backendUrl.replace(/\/+$/, '')}/api/v1/tournaments/reserve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
      },
      body: JSON.stringify(req.body || {}),
    });

    if (upstream.ok) {
      const json = await upstream.json();
      const target = json?.data !== undefined ? json.data : json;
      return res.status(200).json(target);
    }
  } catch (forwardErr) {
    console.warn('[Next.js Reserve] Backend forwarding warning, activating direct DB fallback:', forwardErr);
  }

  // 2. Direct MongoDB fallback: Guarantees 100% reservation uptime
  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const tournamentId = uuidv4();
    const escrowTournamentId = ethers.keccak256(ethers.toUtf8Bytes(String(tournamentId)));

    const creator = req.body?.creatorAddress || req.body?.address || req.body?.createdBy || 'COMMUNITY_FOUNDER';

    await db.collection('tournaments').insertOne({
      id: tournamentId,
      slug: tournamentId,
      status: 'DRAFT',
      createdBy: creator,
      escrowTournamentId,
      escrowTxHash: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      id: tournamentId,
      escrowTournamentId,
      message: 'Tournament id reserved. Use escrowTournamentId for the onchain deposit.',
    });
  } catch (dbErr: any) {
    console.error('[Next.js Reserve] Direct DB fallback error:', dbErr);
    return res.status(500).json({
      success: false,
      error: dbErr?.message || 'Failed to reserve tournament escrow key',
    });
  }
}
