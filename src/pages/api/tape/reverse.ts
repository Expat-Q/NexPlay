import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { address } = req.query;
  if (!address || typeof address !== 'string' || !address.startsWith('0x')) {
    return res.status(400).json({ error: 'Valid 0x address parameter required' });
  }

  const normalized = address.toLowerCase();

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    // 1. Check primary tape name in registry
    const record = await db.collection('tape_names').findOne({
      owner: { $regex: new RegExp(`^${normalized}$`, 'i') },
      isPrimary: true,
    });

    if (record?.name) {
      return res.status(200).json({
        found: true,
        name: `${record.name}.tape`,
        address: normalized,
      });
    }

    // 2. Check users collection
    const user = await db.collection('users').findOne({
      address: { $regex: new RegExp(`^${normalized}$`, 'i') },
    });

    if (user?.tapeName) {
      const clean = user.tapeName.replace(/\.tape$/, '');
      return res.status(200).json({
        found: true,
        name: `${clean}.tape`,
        address: normalized,
      });
    }

    if (user?.username && /^[a-z0-9-]{3,24}$/i.test(user.username)) {
      return res.status(200).json({
        found: true,
        name: `${user.username.toLowerCase()}.tape`,
        address: normalized,
      });
    }

    return res.status(200).json({
      found: false,
      name: null,
      address: normalized,
    });
  } catch (err: any) {
    console.error('[Tape Reverse API] Error:', err);
    return res.status(500).json({ error: err.message || 'Internal error' });
  }
}
