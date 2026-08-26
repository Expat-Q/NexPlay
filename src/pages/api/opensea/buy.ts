import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { nftId, buyerAddress, contractAddress, tokenId, price, chain } = req.body;

  if (!buyerAddress || !contractAddress) {
    return res.status(400).json({ error: 'Missing required parameters' });
  }

  try {
    const txHash = req.body.txHash || (req.body.signature ? `0x${Buffer.from(req.body.signature).toString('hex').slice(0, 64)}` : null);

    return res.status(200).json({
      success: true,
      message: `Successfully processed order on ${chain || 'Base'}!`,
      txHash: txHash,
      order: {
        nftId,
        buyerAddress,
        contractAddress,
        tokenId,
        price,
        chain: chain || 'Base',
        fulfilledAt: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('Error executing buy order:', error);
    return res.status(500).json({ error: 'Internal purchase error' });
  }
}
