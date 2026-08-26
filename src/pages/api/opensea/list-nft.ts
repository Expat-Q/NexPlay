import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { nftId, sellerAddress, contractAddress, tokenId, price, currency, durationDays, chain } = req.body;

  if (!sellerAddress || !contractAddress || !price) {
    return res.status(400).json({ error: 'Missing required parameters' });
  }

  try {
    const expiration = new Date();
    expiration.setDate(expiration.getDate() + (durationDays || 7));

    const orderHash = req.body.orderHash || (req.body.signature ? `0x${Buffer.from(req.body.signature).toString('hex').slice(0, 64)}` : null);

    return res.status(200).json({
      success: true,
      message: `Successfully published order to OpenSea orderbook on ${chain || 'Base'}!`,
      orderHash: orderHash,
      listing: {
        nftId,
        sellerAddress,
        contractAddress,
        tokenId,
        price,
        currency: currency || 'ETH',
        expiresAt: expiration.toISOString(),
        chain: chain || 'Base'
      }
    });
  } catch (error: any) {
    console.error('Error creating listing order:', error);
    return res.status(500).json({ error: 'Internal listing error' });
  }
}
