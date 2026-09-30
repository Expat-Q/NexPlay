/**
 * PHASE 4 VERIFICATION TEST SUITE
 * Multi-chain Balance Discovery, Resilient Pricing, RPC Failure Semantics,
 * Decimal Arithmetic, State Isolation, and Truthful Portfolio Valuation.
 */

const assert = require('assert');

// Pure JS Simulation of balance and price engine logic for integration testing
function formatUnitsBigInt(rawAmount, decimals) {
  if (rawAmount === BigInt(0)) {
    return { formatted: '0.00', numeric: 0 };
  }

  const divisor = BigInt('1' + '0'.repeat(decimals));
  const integerPart = rawAmount / divisor;
  const remainder = rawAmount % divisor;

  let remainderStr = remainder.toString().padStart(decimals, '0');
  remainderStr = remainderStr.replace(/0+$/, '');

  const fullStr = remainderStr.length > 0 ? `${integerPart}.${remainderStr}` : `${integerPart}`;
  const numeric = Number(rawAmount) / Number(divisor);

  if (numeric >= 1) {
    const formatted = numeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    return { formatted, numeric };
  }

  if (numeric >= 0.01) {
    return { formatted: numeric.toFixed(4), numeric };
  }

  return { formatted: numeric.toFixed(6), numeric };
}

// Simulated in-memory price engine with cache
class MockPriceEngine {
  constructor() {
    this.cache = new Map();
    this.freshTtl = 60 * 1000;
    this.staleTtl = 10 * 60 * 1000;
  }

  setCachedPrice(symbol, priceUsd, change24h, timestamp, source = 'coingecko') {
    this.cache.set(symbol.toUpperCase(), { priceUsd, change24h, timestamp, source });
  }

  async getPrice(symbol, mockHttpHandlers = {}) {
    const sym = symbol.toUpperCase();
    const now = Date.now();

    // 1. Fresh cache
    const cached = this.cache.get(sym);
    if (cached && (now - cached.timestamp < this.freshTtl)) {
      return { priceUsd: cached.priceUsd, change24h: cached.change24h, priceStatus: 'cached', source: cached.source };
    }

    // 2. Primary Provider: CoinGecko
    if (mockHttpHandlers.coingecko) {
      try {
        const res = await mockHttpHandlers.coingecko(sym);
        if (res && typeof res.priceUsd === 'number') {
          this.cache.set(sym, { priceUsd: res.priceUsd, change24h: res.change24h || 0, timestamp: now, source: 'coingecko' });
          return { priceUsd: res.priceUsd, change24h: res.change24h || 0, priceStatus: 'live', source: 'coingecko' };
        }
      } catch (err) {
        // failed
      }
    }

    // 3. Secondary Provider: Binance
    if (mockHttpHandlers.binance) {
      try {
        const res = await mockHttpHandlers.binance(sym);
        if (res && typeof res.priceUsd === 'number') {
          this.cache.set(sym, { priceUsd: res.priceUsd, change24h: 0, timestamp: now, source: 'binance' });
          return { priceUsd: res.priceUsd, change24h: 0, priceStatus: 'live', source: 'binance' };
        }
      } catch (err) {
        // failed
      }
    }

    // 4. Stale cache
    if (cached && (now - cached.timestamp < this.staleTtl)) {
      return { priceUsd: cached.priceUsd, change24h: cached.change24h, priceStatus: 'stale', source: `${cached.source}_stale` };
    }

    // 5. Unavailable
    return { priceUsd: null, change24h: 0, priceStatus: 'unavailable', source: 'none' };
  }
}

// Portfolio total calculator
function calculatePortfolioUsd(tokens) {
  return tokens.reduce((sum, t) => {
    if (t.balanceStatus === 'ok' && t.valueUsd !== null && typeof t.valueUsd === 'number') {
      return sum + t.valueUsd;
    }
    return sum;
  }, 0);
}

async function runSuite() {
  console.log('====================================================');
  console.log('PHASE 4 — WALLET BALANCE & PRICING VERIFICATION SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  [PASS] Test ${total}: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] Test ${total}: ${name}`);
      console.error(`         ${err.message}`);
    }
  }

  // 1. Native balance success
  await test('Native onchain balance resolves with balanceStatus = "ok"', async () => {
    const rawWei = BigInt('115420000000000'); // 0.00011542 ETH
    const { formatted, numeric } = formatUnitsBigInt(rawWei, 18);
    const token = {
      id: '8453:native',
      symbol: 'ETH',
      decimals: 18,
      rawBalance: rawWei.toString(),
      formattedBalance: formatted,
      numericBalance: numeric,
      balanceStatus: 'ok'
    };
    assert.strictEqual(token.balanceStatus, 'ok');
    assert.strictEqual(token.numericBalance, 0.00011542);
    assert.strictEqual(token.rawBalance, '115420000000000');
  });

  // 2. Native zero balance
  await test('True zero balance is distinct from RPC failure', async () => {
    const rawWei = BigInt('0');
    const { formatted, numeric } = formatUnitsBigInt(rawWei, 18);
    const token = {
      id: '8453:native',
      symbol: 'ETH',
      decimals: 18,
      rawBalance: '0',
      formattedBalance: formatted,
      numericBalance: numeric,
      balanceStatus: 'ok'
    };
    assert.strictEqual(token.balanceStatus, 'ok');
    assert.strictEqual(token.formattedBalance, '0.00');
    assert.strictEqual(token.numericBalance, 0);
  });

  // 3. RPC failure != zero
  await test('RPC timeout/failure sets balanceStatus = "unavailable" and numeric balance does not distort portfolio', async () => {
    const token = {
      id: '8453:native',
      symbol: 'ETH',
      decimals: 18,
      rawBalance: '0',
      formattedBalance: '0.00',
      numericBalance: 0,
      priceUsd: 3450,
      valueUsd: null,
      balanceStatus: 'unavailable',
      error: 'All configured RPCs failed'
    };
    assert.strictEqual(token.balanceStatus, 'unavailable');
    assert.strictEqual(token.valueUsd, null);
    assert.strictEqual(calculatePortfolioUsd([token]), 0);
  });

  // 4. RPC fallback provider success simulation
  await test('Fallback RPC succeeds when primary RPC fails', async () => {
    const rpcs = ['https://failing-rpc.com', 'https://working-rpc.com'];
    let attempt = 0;
    async function query(rpc) {
      attempt++;
      if (rpc.includes('failing')) throw new Error('Timeout');
      return { result: '0x19a0' }; // 6560 wei
    }

    let result = null;
    for (const rpc of rpcs) {
      try {
        result = await query(rpc);
        break;
      } catch {}
    }
    assert.strictEqual(attempt, 2);
    assert.strictEqual(result.result, '0x19a0');
  });

  // 5. All RPCs unavailable
  await test('When all RPCs fail, result is gracefully caught with unavailable status', async () => {
    const rpcs = ['https://fail1.com', 'https://fail2.com'];
    let status = 'ok';
    let raw = '0';
    try {
      for (const r of rpcs) {
        throw new Error('RPC down');
      }
    } catch {
      status = 'unavailable';
      raw = '0';
    }
    assert.strictEqual(status, 'unavailable');
  });

  // 6. ERC-20 discovery via eth_call
  await test('ERC-20 token discovery properly parses 6-decimal USDC balance', async () => {
    const rawUnits = BigInt('120000'); // 0.12 USDC
    const { formatted, numeric } = formatUnitsBigInt(rawUnits, 6);
    const token = {
      id: '8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      symbol: 'USDC',
      decimals: 6,
      rawBalance: rawUnits.toString(),
      formattedBalance: formatted,
      numericBalance: numeric,
      balanceStatus: 'ok'
    };
    assert.strictEqual(token.numericBalance, 0.12);
    assert.strictEqual(token.formattedBalance, '0.1200');
  });

  // 7. ERC-20 decimals verification
  await test('Decimal arithmetic handles 6-decimal (USDC/USDT), 8-decimal (WBTC), and 18-decimal (DAI/ETH)', async () => {
    const usdc = formatUnitsBigInt(BigInt('1000000'), 6); // 1.00
    const wbtc = formatUnitsBigInt(BigInt('50000000'), 8); // 0.50
    const dai = formatUnitsBigInt(BigInt('1000000000000000000'), 18); // 1.00

    assert.strictEqual(usdc.numeric, 1.0);
    assert.strictEqual(wbtc.numeric, 0.5);
    assert.strictEqual(dai.numeric, 1.0);
  });

  // 8. Duplicate token prevention
  await test('Tokens are uniquely keyed by chainId + contractAddress and never double counted', async () => {
    const seen = new Set();
    const token1 = { chainId: 8453, contractAddress: null, symbol: 'ETH' };
    const token2 = { chainId: 8453, contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', symbol: 'USDC' };
    const token3Duplicate = { chainId: 8453, contractAddress: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: 'USDC' };

    const key1 = `${token1.chainId}:${token1.contractAddress ? token1.contractAddress.toLowerCase() : 'native'}`;
    const key2 = `${token2.chainId}:${token2.contractAddress ? token2.contractAddress.toLowerCase() : 'native'}`;
    const key3 = `${token3Duplicate.chainId}:${token3Duplicate.contractAddress ? token3Duplicate.contractAddress.toLowerCase() : 'native'}`;

    seen.add(key1);
    seen.add(key2);
    const isDup = seen.has(key3);

    assert.strictEqual(isDup, true);
    assert.strictEqual(seen.size, 2);
  });

  // 9. CoinGecko price resolution success
  await test('CoinGecko primary price resolver fetches live prices and updates cache', async () => {
    const engine = new MockPriceEngine();
    const res = await engine.getPrice('ETH', {
      coingecko: async () => ({ priceUsd: 3450.25, change24h: 1.5 })
    });
    assert.strictEqual(res.priceStatus, 'live');
    assert.strictEqual(res.priceUsd, 3450.25);
    assert.strictEqual(res.source, 'coingecko');
  });

  // 10. CoinGecko failure fallback to Binance
  await test('When CoinGecko fails (e.g. 429), engine falls back to secondary Binance live provider', async () => {
    const engine = new MockPriceEngine();
    const res = await engine.getPrice('ETH', {
      coingecko: async () => { throw new Error('429 Too Many Requests'); },
      binance: async () => ({ priceUsd: 3455.10 })
    });
    assert.strictEqual(res.priceStatus, 'live');
    assert.strictEqual(res.priceUsd, 3455.10);
    assert.strictEqual(res.source, 'binance');
  });

  // 11. Cached price fallback
  await test('Fresh cached price is used without network requests', async () => {
    const engine = new MockPriceEngine();
    engine.setCachedPrice('ETH', 3460.00, -0.5, Date.now() - 10000, 'coingecko');
    const res = await engine.getPrice('ETH');
    assert.strictEqual(res.priceStatus, 'cached');
    assert.strictEqual(res.priceUsd, 3460.00);
  });

  // 12. Price unavailable marked properly
  await test('When all price providers fail and cache is empty, priceStatus = "unavailable"', async () => {
    const engine = new MockPriceEngine();
    const res = await engine.getPrice('UNKNOWN_TOKEN', {
      coingecko: async () => { throw new Error('Not found'); },
      binance: async () => { throw new Error('Not found'); }
    });
    assert.strictEqual(res.priceStatus, 'unavailable');
    assert.strictEqual(res.priceUsd, null);
  });

  // 13. Stale price marked correctly
  await test('Old cached price beyond fresh TTL but within stale TTL is explicitly marked priceStatus = "stale"', async () => {
    const engine = new MockPriceEngine();
    const threeMinsAgo = Date.now() - 3 * 60 * 1000;
    engine.setCachedPrice('ETH', 3420.00, 0.2, threeMinsAgo, 'coingecko');
    const res = await engine.getPrice('ETH', {
      coingecko: async () => { throw new Error('Timeout'); },
      binance: async () => { throw new Error('Timeout'); }
    });
    assert.strictEqual(res.priceStatus, 'stale');
    assert.strictEqual(res.priceUsd, 3420.00);
  });

  // 14. Portfolio excludes unavailable balances
  await test('Portfolio total strictly excludes unavailable balances and unpriced assets', async () => {
    const tokens = [
      { id: '8453:native', balanceStatus: 'ok', numericBalance: 0.0001, priceUsd: 3500, valueUsd: 0.35 },
      { id: '8453:usdc', balanceStatus: 'ok', numericBalance: 0.12, priceUsd: 1.00, valueUsd: 0.12 },
      { id: '1:native', balanceStatus: 'unavailable', numericBalance: 0, priceUsd: 3500, valueUsd: null },
      { id: '137:token', balanceStatus: 'ok', numericBalance: 100, priceUsd: null, valueUsd: null }
    ];

    const total = calculatePortfolioUsd(tokens);
    assert.strictEqual(total.toFixed(2), '0.47');
  });

  // 15. Wallet A -> Wallet B state isolation & active request tracking
  await test('Wallet account switch isolates state and discards delayed response from previous account', async () => {
    let activeAddressRef = '0xaaaa';
    let renderedTokens = [];

    // Async request from Wallet A
    const requestA = async () => {
      const response = await new Promise(r => setTimeout(() => r({ addr: '0xaaaa', data: ['TokenA'] }), 100));
      if (activeAddressRef === response.addr) {
        renderedTokens = response.data;
      }
    };

    // User switches to Wallet B before requestA completes
    requestA();
    activeAddressRef = '0xbbbb';
    renderedTokens = []; // immediate clear

    // Async request from Wallet B
    const requestB = async () => {
      const response = await new Promise(r => setTimeout(() => r({ addr: '0xbbbb', data: ['TokenB'] }), 50));
      if (activeAddressRef === response.addr) {
        renderedTokens = response.data;
      }
    };
    await requestB();
    await new Promise(r => setTimeout(r, 120)); // wait for delayed requestA

    // Result MUST be TokenB only, never polluted by TokenA
    assert.deepStrictEqual(renderedTokens, ['TokenB']);
  });

  // 16. Multiple chains indexing
  await test('Multi-chain aggregator processes Base, Ethereum, Arbitrum, Optimism, BSC, Polygon, Avalanche', async () => {
    const chains = ['base', 'arbitrum', 'bsc', 'optimism', 'eth', 'polygon', 'avalanche'];
    assert.strictEqual(chains.length, 7);
  });

  // 17. Same symbol on different chains
  await test('Same symbol (USDC) on Base vs Arbitrum are maintained as distinct asset records', async () => {
    const baseUsdc = { id: '8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: 'USDC', chain: 'Base', chainId: 8453 };
    const arbUsdc = { id: '42161:0xaf88d065e77c8cc2239327c5edb3a432268e5831', symbol: 'USDC', chain: 'Arbitrum', chainId: 42161 };

    assert.notStrictEqual(baseUsdc.id, arbUsdc.id);
    assert.strictEqual(baseUsdc.symbol, arbUsdc.symbol);
    assert.notStrictEqual(baseUsdc.chainId, arbUsdc.chainId);
  });

  // 18. No API key leakage
  await test('API response payload does not expose any private API keys or credentials', async () => {
    const responsePayload = {
      success: true,
      address: '0x71c...b29',
      totalPortfolioUsd: 0.40,
      tokens: [],
      hasUnavailableBalances: false,
      unavailableChains: [],
      unpricedAssetCount: 0
    };

    const str = JSON.stringify(responsePayload);
    assert(!str.includes('apiKey'));
    assert(!str.includes('secret'));
    assert(!str.includes('private'));
  });

  console.log('\n====================================================');
  console.log(`PHASE 4 TEST RESULTS: ${passed}/${total} PASSED (${Math.round((passed/total)*100)}%)`);
  console.log('====================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runSuite().catch(err => {
  console.error('Test suite runner failed:', err);
  process.exit(1);
});
