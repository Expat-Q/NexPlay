import type { NextApiRequest, NextApiResponse } from 'next';
import axios from 'axios';

export interface OnchainTx {
  hash: string;
  from: string;
  to: string;
  value: string;
  valueFormatted: string;
  tokenSymbol: string;
  timeStamp: string;
  isError: boolean;
  type: 'send' | 'receive' | 'contract' | 'delegation';
  chain: string;
  blockNumber: string;
}

const EXPLORER_APIS = [
  {
    name: 'Base',
    url: (addr: string) => `https://base.blockscout.com/api?module=account&action=txlist&address=${addr}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`,
    symbol: 'ETH'
  },
  {
    name: 'Arbitrum',
    url: (addr: string) => `https://arbitrum.blockscout.com/api?module=account&action=txlist&address=${addr}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`,
    symbol: 'ETH'
  },
  {
    name: 'Optimism',
    url: (addr: string) => `https://optimism.blockscout.com/api?module=account&action=txlist&address=${addr}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`,
    symbol: 'ETH'
  },
  {
    name: 'Ethereum',
    url: (addr: string) => `https://eth.blockscout.com/api?module=account&action=txlist&address=${addr}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`,
    symbol: 'ETH'
  },
  {
    name: 'Polygon',
    url: (addr: string) => `https://polygon.blockscout.com/api?module=account&action=txlist&address=${addr}&startblock=0&endblock=99999999&page=1&offset=20&sort=desc`,
    symbol: 'POL'
  }
];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { address, limit = '10' } = req.query;

  if (!address || typeof address !== 'string') {
    return res.status(400).json({ error: 'Address parameter is required' });
  }

  const cleanAddress = address.trim().toLowerCase();
  const maxLimit = parseInt(limit as string) || 10;

  try {
    const allTxs: OnchainTx[] = [];

    const promises = EXPLORER_APIS.map(async (exp) => {
      try {
        const response = await axios.get(exp.url(cleanAddress), { timeout: 4000 });
        if (response.data && Array.isArray(response.data.result)) {
          for (const tx of response.data.result) {
            const isSender = (tx.from || '').toLowerCase() === cleanAddress;
            const isReceiver = (tx.to || '').toLowerCase() === cleanAddress;
            const valWei = BigInt(tx.value || '0');
            const valEth = Number(valWei) / 1e18;

            let type: 'send' | 'receive' | 'contract' | 'delegation' = 'contract';
            if (tx.input && (tx.input.startsWith('0x5c19a95c') || tx.input.startsWith('0x7c025200') || tx.input.toLowerCase().includes('delegate'))) {
              type = 'delegation';
            } else if (isSender && isReceiver) {
              type = 'send';
            } else if (isSender) {
              type = 'send';
            } else if (isReceiver) {
              type = 'receive';
            }

            allTxs.push({
              hash: tx.hash,
              from: tx.from,
              to: tx.to,
              value: tx.value,
              valueFormatted: valEth > 0 ? (valEth >= 0.0001 ? valEth.toFixed(4) : valEth.toFixed(6)) : '0.00',
              tokenSymbol: exp.symbol,
              timeStamp: tx.timeStamp ? new Date(parseInt(tx.timeStamp) * 1000).toISOString() : new Date().toISOString(),
              isError: tx.isError === '1',
              type,
              chain: exp.name,
              blockNumber: tx.blockNumber
            });
          }
        }
      } catch {
        // Skip slow explorer
      }
    });

    await Promise.all(promises);

    // Sort by newest timestamp first
    allTxs.sort((a, b) => new Date(b.timeStamp).getTime() - new Date(a.timeStamp).getTime());

    const totalCount = allTxs.length;
    const paginatedTxs = allTxs.slice(0, maxLimit);

    return res.status(200).json({
      success: true,
      address: cleanAddress,
      transactions: paginatedTxs,
      totalCount,
      hasMore: totalCount > maxLimit
    });
  } catch (error: any) {
    console.error('Error fetching multi-chain transactions:', error);
    return res.status(200).json({
      success: true,
      address: cleanAddress,
      transactions: [],
      totalCount: 0,
      hasMore: false
    });
  }
}
