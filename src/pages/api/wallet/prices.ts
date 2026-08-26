import type { NextApiRequest, NextApiResponse } from 'next';
import axios from 'axios';

interface PriceData {
  usd: number;
  change24h: number;
}

let cachedPrices: Record<string, PriceData> = {
  ethereum: { usd: 2417.92, change24h: -1.46 },
  'usd-coin': { usd: 1.00, change24h: 0.01 },
  binancecoin: { usd: 565.40, change24h: 0.39 },
  'matic-network': { usd: 0.38, change24h: 1.45 },
  arbitrum: { usd: 0.52, change24h: -4.26 },
  optimism: { usd: 1.48, change24h: -4.26 },
  solana: { usd: 142.30, change24h: 3.40 },
  'avalanche-2': { usd: 23.50, change24h: 0.85 }
};

let lastFetchTime = 0;
const CACHE_DURATION = 30000; // 30 seconds

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const now = Date.now();
  if (now - lastFetchTime > CACHE_DURATION) {
    try {
      const response = await axios.get(
        'https://api.coingecko.com/api/v3/simple/price',
        {
          params: {
            ids: 'ethereum,usd-coin,binancecoin,matic-network,arbitrum,optimism,solana,avalanche-2',
            vs_currencies: 'usd',
            include_24hr_change: 'true'
          },
          timeout: 4000
        }
      );

      if (response.data) {
        for (const [key, val] of Object.entries(response.data as Record<string, any>)) {
          if (val && typeof val.usd === 'number') {
            cachedPrices[key] = {
              usd: val.usd,
              change24h: Number((val.usd_24h_change || 0).toFixed(2))
            };
          }
        }
        lastFetchTime = now;
      }
    } catch (e) {
      console.warn('CoinGecko fetch failed, using cached prices:', e);
    }
  }

  // Symbol mapping
  const symbolMap: Record<string, PriceData> = {
    ETH: cachedPrices.ethereum,
    WETH: cachedPrices.ethereum,
    USDC: cachedPrices['usd-coin'],
    BNB: cachedPrices.binancecoin,
    POL: cachedPrices['matic-network'],
    MATIC: cachedPrices['matic-network'],
    ARB: cachedPrices.arbitrum,
    OP: cachedPrices.optimism,
    SOL: cachedPrices.solana,
    AVAX: cachedPrices['avalanche-2']
  };

  return res.status(200).json({
    success: true,
    prices: symbolMap,
    timestamp: lastFetchTime
  });
}
