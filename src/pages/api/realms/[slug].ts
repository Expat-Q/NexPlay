import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

// Built-in verified community presets
const DEFAULT_REALMS: Record<string, any> = {
  pudgy: {
    slug: 'pudgy',
    name: 'Pudgy Penguins Realm',
    tapeDomain: 'pudgy.tape',
    description: 'Official on-chain arcade & esports battleground for Pudgy Penguins and Lil Pudgys.',
    logo: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=150&auto=format&fit=crop&q=80',
    banner: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80',
    gatedNftContract: '0xBd3531dA5CF5857e7CfAA92426877b022e612cf8',
    chainId: 1,
    organizer: '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e',
    gameArenas: ['CHESS', 'CHECKERS', 'LUDO'],
  },
  cyber: {
    slug: 'cyber',
    name: 'Cyber Arcade Guild Realm',
    tapeDomain: 'cyber.tape',
    description: 'Competitive web3 gaming guild powered by TapeOut cryptographic settlement on OKX X Layer.',
    logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80',
    banner: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200&auto=format&fit=crop&q=80',
    gatedNftContract: '0x2ab6C977B312F06B1dFB48316Bd4b41ca88fCEa7',
    chainId: 1952,
    organizer: '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e',
    gameArenas: ['CHESS', 'CHECKERS'],
  },
  nexplay: {
    slug: 'nexplay',
    name: 'NexPlay Genesis Realm',
    tapeDomain: 'nexplay.tape',
    description: 'The master competitive arena of NexPlay on OKX X Layer and Base.',
    logo: '/assets/cartoon_ui/blue/gamepad.png',
    banner: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200&auto=format&fit=crop&q=80',
    gatedNftContract: '0x2ab6C977B312F06B1dFB48316Bd4b41ca88fCEa7',
    chainId: 1952,
    organizer: '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e',
    gameArenas: ['CHESS', 'CHECKERS', 'LUDO'],
  },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { slug } = req.query;
  if (!slug || typeof slug !== 'string') {
    return res.status(400).json({ error: 'Slug parameter required' });
  }

  const cleanSlug = slug.toLowerCase().trim().replace(/\.tape$/, '');

  try {
    let realm = DEFAULT_REALMS[cleanSlug] || null;

    let tournaments: any[] = [];
    try {
      const client = await clientPromise;
      const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

      // Check MongoDB realms collection for custom creator realms
      const dbRealm = await db.collection('community_realms').findOne({ slug: cleanSlug });
      if (dbRealm) {
        realm = { ...realm, ...dbRealm };
      }

      // Query tournaments associated with this realm or creator
      tournaments = await db
        .collection('tournaments')
        .find({
          $or: [
            { realmSlug: cleanSlug },
            { slug: { $regex: new RegExp(cleanSlug, 'i') } },
            { name: { $regex: new RegExp(cleanSlug, 'i') } },
          ],
        })
        .limit(10)
        .toArray();
    } catch (dbErr) {
      console.warn('[Realms API] DB query notice:', dbErr);
    }

    if (!realm) {
      // Dynamic fallback for any custom slug created in GaaS Studio
      realm = {
        slug: cleanSlug,
        name: `${cleanSlug.toUpperCase()} Community Realm`,
        tapeDomain: `${cleanSlug}.tape`,
        description: `Official community gaming arena for ${cleanSlug}.tape holders on OKX X Layer.`,
        logo: '/assets/cartoon_ui/green/gamepad.png',
        banner: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&auto=format&fit=crop&q=80',
        gatedNftContract: null,
        chainId: 1952,
        gameArenas: ['CHESS', 'CHECKERS', 'LUDO'],
      };
    }

    return res.status(200).json({
      success: true,
      realm,
      tournaments: tournaments || [],
    });
  } catch (err: any) {
    console.error('[Realms API] Fatal error:', err);
    return res.status(500).json({ error: err.message || 'Internal error' });
  }
}
