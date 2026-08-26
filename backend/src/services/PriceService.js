const axios = require('axios');

/**
 * Native-token USD rates for the chains we display.
 *
 * Deliberately conservative: if every source fails we return null rather than a
 * stale-but-plausible number. A wrong USD figure next to a buy button is worse
 * than a dash, because the user may size a trade off it.
 */

/** OpenSea chain slug -> CoinGecko id for that chain's native token. */
const NATIVE_TOKEN_IDS = {
  base: 'ethereum',
  ethereum: 'ethereum',
  arbitrum: 'ethereum',
  optimism: 'ethereum',
  zora: 'ethereum',
  blast: 'ethereum',
  polygon: 'matic-network',
  avalanche: 'avalanche-2',
};

/** Symbols that can appear in an OpenSea price payload -> CoinGecko id. */
const SYMBOL_IDS = {
  ETH: 'ethereum',
  WETH: 'ethereum',
  POL: 'matic-network',
  MATIC: 'matic-network',
  AVAX: 'avalanche-2',
  USDC: 'usd-coin',
  USDT: 'tether',
  DAI: 'dai',
};

const CACHE_TTL_MS = 120000; // 2 minutes — fresh enough to quote, cheap enough to poll

class PriceService {
  constructor() {
    this.cache = new Map(); // coingeckoId -> { usd, timestamp }
    this.inFlight = new Map(); // coingeckoId -> Promise, dedupes concurrent fetches
  }

  /** USD rate for a CoinGecko id, or null when unavailable. */
  async getUsdRate(coingeckoId) {
    if (!coingeckoId) return null;

    const cached = this.cache.get(coingeckoId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) return cached.usd;

    // Collapse simultaneous callers onto a single upstream request.
    if (this.inFlight.has(coingeckoId)) return this.inFlight.get(coingeckoId);

    const promise = this.fetchUsdRate(coingeckoId).finally(() => this.inFlight.delete(coingeckoId));
    this.inFlight.set(coingeckoId, promise);
    return promise;
  }

  async fetchUsdRate(coingeckoId) {
    try {
      const response = await axios.get('https://api.coingecko.com/api/v3/simple/price', {
        params: { ids: coingeckoId, vs_currencies: 'usd' },
        timeout: 5000,
        headers: {
          accept: 'application/json',
          ...(process.env.COINGECKO_API_KEY ? { 'x-cg-demo-api-key': process.env.COINGECKO_API_KEY } : {}),
        },
      });

      const usd = response.data?.[coingeckoId]?.usd;
      if (typeof usd !== 'number' || !Number.isFinite(usd) || usd <= 0) return this.serveStale(coingeckoId);

      this.cache.set(coingeckoId, { usd, timestamp: Date.now() });
      return usd;
    } catch (err) {
      console.warn(`[PriceService] ${coingeckoId} rate unavailable: ${err.message}`);
      return this.serveStale(coingeckoId);
    }
  }

  /**
   * On upstream failure, reuse a rate up to 30 minutes old. Past that we return
   * null so the UI shows a dash instead of an outdated quote.
   */
  serveStale(coingeckoId) {
    const cached = this.cache.get(coingeckoId);
    if (cached && Date.now() - cached.timestamp < 30 * 60 * 1000) return cached.usd;
    return null;
  }

  /** USD rate for a chain's native token. */
  async getNativeTokenUsd(chainSlug) {
    return this.getUsdRate(NATIVE_TOKEN_IDS[String(chainSlug || '').toLowerCase()]);
  }

  /** USD rate for a currency symbol as it appears in OpenSea price payloads. */
  async getSymbolUsd(symbol) {
    return this.getUsdRate(SYMBOL_IDS[String(symbol || '').toUpperCase()]);
  }

  /** Convenience: ETH/USD, the rate the wallet's portfolio total needs. */
  async getEthUsd() {
    return this.getUsdRate('ethereum');
  }

  /**
   * Fetches every distinct symbol in one request and returns a
   * `{ SYMBOL: usdRate | null }` map. Unknown symbols map to null.
   */
  async getRatesForSymbols(symbols = []) {
    const wanted = Array.from(new Set(symbols.map((s) => String(s || '').toUpperCase()).filter(Boolean)));
    const ids = Array.from(new Set(wanted.map((s) => SYMBOL_IDS[s]).filter(Boolean)));
    const result = {};

    if (ids.length === 0) {
      for (const symbol of wanted) result[symbol] = null;
      return result;
    }

    const stale = ids.filter((id) => {
      const cached = this.cache.get(id);
      return !cached || Date.now() - cached.timestamp >= CACHE_TTL_MS;
    });

    if (stale.length > 0) {
      try {
        const response = await axios.get('https://api.coingecko.com/api/v3/simple/price', {
          params: { ids: stale.join(','), vs_currencies: 'usd' },
          timeout: 5000,
          headers: {
            accept: 'application/json',
            ...(process.env.COINGECKO_API_KEY ? { 'x-cg-demo-api-key': process.env.COINGECKO_API_KEY } : {}),
          },
        });

        for (const id of stale) {
          const usd = response.data?.[id]?.usd;
          if (typeof usd === 'number' && Number.isFinite(usd) && usd > 0) {
            this.cache.set(id, { usd, timestamp: Date.now() });
          }
        }
      } catch (err) {
        console.warn(`[PriceService] batch rate fetch failed: ${err.message}`);
      }
    }

    for (const symbol of wanted) {
      const id = SYMBOL_IDS[symbol];
      result[symbol] = id ? this.cache.get(id)?.usd ?? this.serveStale(id) : null;
    }

    return result;
  }
}

module.exports = new PriceService();
module.exports.NATIVE_TOKEN_IDS = NATIVE_TOKEN_IDS;
module.exports.SYMBOL_IDS = SYMBOL_IDS;
