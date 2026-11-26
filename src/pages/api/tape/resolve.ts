import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { cleanTapeName, isValidTapeName } from '@/lib/tapeResolver';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name } = req.query;
  if (!name || typeof name !== 'string') {
    return res.status(400).json({ error: 'Name parameter required' });
  }

  const clean = cleanTapeName(name);
  if (!isValidTapeName(clean)) {
    return res.status(400).json({ error: 'Invalid tape name format' });
  }

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    // 1. Check direct tape names registry collection
    const record = await db.collection('tape_names').findOne({ name: clean });
    if (record?.owner) {
      return res.status(200).json({
        found: true,
        name: `${clean}.tape`,
        address: record.owner,
        container: record.container || record.owner,
        source: 'registry',
      });
    }

    // 2. Check users collection
    const user = await db.collection('users').findOne({
      $or: [
        { tapeName: clean },
        { tapeName: `${clean}.tape` },
        { username: clean },
      ],
    });

    if (user?.address) {
      return res.status(200).json({
        found: true,
        name: `${clean}.tape`,
        address: user.address,
        container: user.container || user.address,
        source: 'user',
      });
    }

    return res.status(200).json({
      found: false,
      name: `${clean}.tape`,
      address: null,
      container: null,
      source: null,
    });
  } catch (err: any) {
    console.error('[Tape Resolve API] Error:', err);
    return res.status(500).json({ error: err.message || 'Internal error' });
  }
}
