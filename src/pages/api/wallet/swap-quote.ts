import type { NextApiRequest, NextApiResponse } from 'next';
import { 
  calculateSwapQuote, 
  validateSwapInput, 
  SwapQuoteRequest 
} from '../../../lib/swapEngine';
import { getPricesForSymbols } from '../../../lib/priceEngine';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const request: SwapQuoteRequest = req.body;

    if (!request || !request.fromToken || !request.toToken) {
      return res.status(400).json({ error: 'Missing swap quote parameters' });
    }

    // 1. Validate
    const validation = validateSwapInput(request);
    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error, code: validation.code });
    }

    // 2. Fetch market rates for both assets
    const prices = await getPricesForSymbols([request.fromToken.symbol, request.toToken.symbol]);
    const fromUsdRate = prices[request.fromToken.symbol.toUpperCase()]?.priceUsd || (request.fromToken.symbol === 'USDC' ? 1 : 2400);
    const toUsdRate = prices[request.toToken.symbol.toUpperCase()]?.priceUsd || (request.toToken.symbol === 'USDC' ? 1 : 2400);

    // 3. Compute quote
    const quote = calculateSwapQuote(request, {
      fromUsdRate,
      toUsdRate,
    });

    return res.status(200).json({
      success: quote.status === 'available',
      quote
    });
  } catch (err: any) {
    console.error('Swap quote API error:', err);
    return res.status(500).json({ error: 'Failed to compute swap quote', message: err.message });
  }
}
