import axios from 'axios';

export interface PriceResult {
  priceUsd: number | null;
  change24h: number;
  priceStatus: 'live' | 'cached' | 'stale' | 'unavailable';
  source: string;
  timestamp: number;
}

interface PriceCacheEntry {
  priceUsd: number;
  change24h: number;
  timestamp: number;
  source: string;
}

const PRICE_CACHE = new Map<string, PriceCacheEntry>();
const FRESH_CACHE_TTL_MS = 60 * 1000; // 60 seconds
const STALE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// CoinGecko ID mapping
const COINGECKO_MAP: Record<string, string> = {
  ETH: 'ethereum',
  WETH: 'ethereum',
  USDC: 'usd-coin',
  USDT: 'tether',
  DAI: 'dai',
  BNB: 'binancecoin',
  POL: 'matic-network',
  MATIC: 'matic-network',
  ARB: 'arbitrum',
  OP: 'optimism',
  AVAX: 'avalanche-2',
  SOL: 'solana',
  AERO: 'aerodrome-finance',
  LINK: 'chainlink',
  UNI: 'uniswap',
  WBTC: 'wrapped-bitcoin'
};

// Binance Symbol mapping
const BINANCE_PAIR_MAP: Record<string, string> = {
  ETH: 'ETHUSDT',
  WETH: 'ETHUSDT',
  USDC: 'USDCUSDT',
  BNB: 'BNBUSDT',
  POL: 'POLUSDT',
  MATIC: 'POLUSDT',
  ARB: 'ARBUSDT',
  OP: 'OPUSDT',
  AVAX: 'AVAXUSDT',
  SOL: 'SOLUSDT',
  LINK: 'LINKUSDT',
  UNI: 'UNIUSDT',
  WBTC: 'BTCUSDT'
};

/**
 * Fetch prices from primary (CoinGecko), then secondary (Binance), with dynamic server caching.
 * NEVER returns silent outdated hardcoded constant prices as live data.
 */
export async function getPricesForSymbols(symbols: string[]): Promise<Record<string, PriceResult>> {
  const results: Record<string, PriceResult> = {};
  const uniqueSymbols = Array.from(new Set(symbols.map(s => s.toUpperCase())));
  const missingSymbols: string[] = [];
  const now = Date.now();

  // 1. Check fresh cache
  for (const sym of uniqueSymbols) {
    // Stablecoins known 1.00 USD baseline with live override
    if (sym === 'USDC' || sym === 'USDT' || sym === 'DAI') {
      const cached = PRICE_CACHE.get(sym);
      if (cached && (now - cached.timestamp < FRESH_CACHE_TTL_MS)) {
        results[sym] = {
          priceUsd: cached.priceUsd,
          change24h: cached.change24h,
          priceStatus: 'cached',
          source: cached.source,
          timestamp: cached.timestamp
        };
        continue;
      }
    }

    const cached = PRICE_CACHE.get(sym);
    if (cached && (now - cached.timestamp < FRESH_CACHE_TTL_MS)) {
      results[sym] = {
        priceUsd: cached.priceUsd,
        change24h: cached.change24h,
        priceStatus: 'cached',
        source: cached.source,
        timestamp: cached.timestamp
      };
    } else {
      missingSymbols.push(sym);
    }
  }

  if (missingSymbols.length === 0) {
    return results;
  }

  // 2. Try Primary Provider: CoinGecko
  let coingeckoSuccess = false;
  try {
    const ids = Array.from(new Set(missingSymbols.map(s => COINGECKO_MAP[s]).filter(Boolean))).join(',');
    if (ids) {
      const cgRes = await axios.get('https://api.coingecko.com/api/v3/simple/price', {
        params: {
          ids,
          vs_currencies: 'usd',
          include_24hr_change: 'true'
        },
        timeout: 3500
      });

      if (cgRes.data && typeof cgRes.data === 'object') {
        for (const sym of missingSymbols) {
          const cgId = COINGECKO_MAP[sym];
          if (cgId && cgRes.data[cgId] && typeof cgRes.data[cgId].usd === 'number') {
            const price = cgRes.data[cgId].usd;
            const change = typeof cgRes.data[cgId].usd_24h_change === 'number'
              ? Number(cgRes.data[cgId].usd_24h_change.toFixed(2))
              : 0;

            PRICE_CACHE.set(sym, { priceUsd: price, change24h: change, timestamp: now, source: 'coingecko' });
            results[sym] = {
              priceUsd: price,
              change24h: change,
              priceStatus: 'live',
              source: 'coingecko',
              timestamp: now
            };
          }
        }
        coingeckoSuccess = true;
      }
    }
  } catch (err: any) {
    // CoinGecko failed (429, timeout, network error) - proceed to secondary provider
  }

  // 3. Try Secondary Provider: Binance Public API for any still unresolved symbols
  const remainingSymbols = missingSymbols.filter(s => !results[s]);
  if (remainingSymbols.length > 0) {
    await Promise.all(
      remainingSymbols.map(async (sym) => {
        const binancePair = BINANCE_PAIR_MAP[sym];
        if (binancePair) {
          try {
            const bRes = await axios.get('https://api.binance.com/api/v3/ticker/price', {
              params: { symbol: binancePair },
              timeout: 2500
            });
            if (bRes.data && bRes.data.price) {
              const price = parseFloat(bRes.data.price);
              if (!isNaN(price) && price > 0) {
                PRICE_CACHE.set(sym, { priceUsd: price, change24h: 0, timestamp: now, source: 'binance' });
                results[sym] = {
                  priceUsd: price,
                  change24h: 0,
                  priceStatus: 'live',
                  source: 'binance',
                  timestamp: now
                };
              }
            }
          } catch {
            // Binance failed
          }
        }
      })
    );
  }

  // 4. Handle any still missing symbols with stale cache or unavailable
  for (const sym of uniqueSymbols) {
    if (!results[sym]) {
      const cached = PRICE_CACHE.get(sym);
      if (cached && (now - cached.timestamp < STALE_CACHE_TTL_MS)) {
        // Stale cache available
        results[sym] = {
          priceUsd: cached.priceUsd,
          change24h: cached.change24h,
          priceStatus: 'stale',
          source: `${cached.source}_stale`,
          timestamp: cached.timestamp
        };
      } else if (sym === 'USDC' || sym === 'USDT' || sym === 'DAI') {
        // Stablecoin fallback explicitly marked
        results[sym] = {
          priceUsd: 1.00,
          change24h: 0,
          priceStatus: 'cached',
          source: 'stablecoin_peg',
          timestamp: now
        };
      } else {
        // Price is truly unavailable
        results[sym] = {
          priceUsd: null,
          change24h: 0,
          priceStatus: 'unavailable',
          source: 'none',
          timestamp: now
        };
      }
    }
  }

  return results;
}
