import type { NextApiRequest, NextApiResponse } from 'next';
import { aggregateMultiChainBalances, TokenBalanceRecord, MultiChainPortfolioResult } from '../../../lib/balanceEngine';

export interface TokenBalanceItem extends TokenBalanceRecord {
  // Aliases for seamless backward compatibility
  rawAmount: number;
  formattedAmount: string;
  rateUsd: number;
  balanceUsd: number;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { address } = req.query;

  if (!address || typeof address !== 'string') {
    return res.status(400).json({ error: 'Valid wallet address is required' });
  }

  const cleanAddress = address.trim().toLowerCase();
  if (!cleanAddress.startsWith('0x') || cleanAddress.length !== 42) {
    return res.status(400).json({ error: 'Invalid Ethereum/EVM wallet address format' });
  }

  try {
    const portfolio: MultiChainPortfolioResult = await aggregateMultiChainBalances(cleanAddress);

    // Map backwards-compatible fields
    const compatTokens: TokenBalanceItem[] = portfolio.tokens.map(token => ({
      ...token,
      rawAmount: token.numericBalance,
      formattedAmount: token.formattedBalance,
      rateUsd: token.priceUsd ?? 0,
      balanceUsd: token.valueUsd ?? 0
    }));

    return res.status(200).json({
      success: true,
      address: portfolio.address,
      totalPortfolioUsd: portfolio.totalPortfolioUsd,
      tokens: compatTokens,
      hasUnavailableBalances: portfolio.hasUnavailableBalances,
      unavailableChains: portfolio.unavailableChains,
      unpricedAssetCount: portfolio.unpricedAssetCount,
      priceMap: portfolio.priceMap,
      chainsScanned: portfolio.chainsScanned,
      timestamp: portfolio.timestamp
    });
  } catch (error: any) {
    console.error('Multi-chain balance aggregation error:', error);
    return res.status(500).json({ error: 'Failed to aggregate wallet balances' });
  }
}
