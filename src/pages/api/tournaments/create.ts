import type { NextApiRequest, NextApiResponse } from 'next';
import { v4 as uuidv4 } from 'uuid';
import { ethers } from 'ethers';
import clientPromise from '@/lib/mongodb';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '15mb',
    },
  },
};

function getBackendBaseUrl(): string {
  const envUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://127.0.0.1:8080';

  return envUrl.replace('localhost', '127.0.0.1').replace(/\/+$/, '');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  const authHeader = req.headers.authorization;

  // 1. Try forwarding to backend REST API
  try {
    const upstream = await fetch(`${getBackendBaseUrl()}/api/v1/tournaments/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify(req.body || {}),
    });

    const text = await upstream.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    if (upstream.ok && json) {
      return res.status(upstream.status).json(json);
    }
  } catch (forwardErr) {
    console.warn('[Next.js Create] Backend forwarding warning, falling back to direct DB creation:', forwardErr);
  }

  // 2. Direct MongoDB fallback: Guarantees tournament is published even if backend is offline
  try {
    const { id, name, title, escrowTxHash, createdBy, organizerWallet } = req.body || {};
    const tournamentTitle = name || title;

    if (!tournamentTitle) {
      return res.status(400).json({ success: false, error: 'Tournament name is required' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    const creator = createdBy || organizerWallet || 'COMMUNITY_FOUNDER';
    const tournamentId = id || uuidv4();
    const escrowTournamentId = ethers.keccak256(ethers.toUtf8Bytes(String(tournamentId)));

    const tournamentDoc = {
      ...req.body,
      id: tournamentId,
      slug: tournamentId,
      name: tournamentTitle,
      title: tournamentTitle,
      status: 'REGISTRATION_OPEN',
      createdBy: creator,
      escrowTournamentId,
      escrowTxHash: escrowTxHash || null,
      registeredCount: Array.isArray(req.body.participants) ? req.body.participants.length : 0,
      currentPlayers: Array.isArray(req.body.participants) ? req.body.participants.length : 0,
      participants: Array.isArray(req.body.participants) ? req.body.participants : [],
      matches: Array.isArray(req.body.matches) ? req.body.matches : [],
      updatedAt: new Date(),
    };

    if (id) {
      await db.collection('tournaments').updateOne(
        { id },
        {
          $set: tournamentDoc,
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true }
      );
    } else {
      (tournamentDoc as any).createdAt = new Date();
      await db.collection('tournaments').insertOne(tournamentDoc);
    }

    return res.status(200).json({
      success: true,
      tournament: tournamentDoc,
      id: tournamentId,
      message: 'Tournament created and published successfully',
    });
  } catch (dbErr: any) {
    console.error('[Next.js Create] Direct DB fallback error:', dbErr);
    return res.status(500).json({
      success: false,
      error: dbErr?.message || 'Failed to create tournament',
    });
  }
}
