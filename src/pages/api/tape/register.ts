import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { cleanTapeName, isValidTapeName } from '@/lib/tapeResolver';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name, owner, txHash } = req.body || {};
  if (!name || !owner) {
    return res.status(400).json({ error: 'name and owner are required' });
  }

  const clean = cleanTapeName(name);
  if (!isValidTapeName(clean)) {
    return res.status(400).json({ error: 'Invalid name format' });
  }

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    // Upsert into tape_names collection
    await db.collection('tape_names').updateOne(
      { name: clean },
      {
        $set: {
          name: clean,
          owner: owner.toLowerCase(),
          isPrimary: true,
          txHash: txHash || null,
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    // Also update users collection if matched
    await db.collection('users').updateOne(
      { address: { $regex: new RegExp(`^${owner}$`, 'i') } },
      {
        $set: {
          tapeName: `${clean}.tape`,
        },
      }
    );

    return res.status(200).json({
      success: true,
      name: `${clean}.tape`,
      owner,
    });
  } catch (err: any) {
    console.error('[Tape Register API] Error:', err);
    return res.status(500).json({ error: err.message || 'Database error' });
  }
}
