import type { NextApiRequest, NextApiResponse } from 'next';
import { CURATED_STARTER_ITEMS, WalletNFTItem } from '../../../lib/nftDiscovery';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return res.status(200).json({
    success: true,
    totalCount: CURATED_STARTER_ITEMS.length,
    skins: CURATED_STARTER_ITEMS,
  });
}
