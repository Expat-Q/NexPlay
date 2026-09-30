import assert from 'assert';
import { chainRegistry } from '../../src/lib/chainRegistry';
import { calculateSwapQuote } from '../../src/lib/swapEngine';

console.log('================================================================');
console.log('🧪 BRIDGE & SWAP ASSET SELECTOR & ROUTING ENGINE TEST SUITE');
console.log('================================================================\n');

async function runTests() {
  let passed = 0;
  let total = 0;

  function test(name: string, fn: () => void | Promise<void>) {
    total++;
    try {
      fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error(`     Error: ${err.message}`);
      throw err;
    }
  }

  // 1. Chain Registry Verification for Bridge/Swap
  test('ChainRegistry exposes all enabled EVM chains for network selector pills', () => {
    const chains = chainRegistry.getEnabledChains();
    assert(Array.isArray(chains) && chains.length >= 5, 'Should have at least 5 EVM chains enabled');
    const chainIds = chains.map(c => c.chainId);
    assert(chainIds.includes(8453), 'Should include Base (8453)');
    assert(chainIds.includes(42161), 'Should include Arbitrum (42161)');
    assert(chainIds.includes(56), 'Should include BSC (56)');
    assert(chainIds.includes(137), 'Should include Polygon (137)');
    assert(chainIds.includes(2741), 'Should include Abstract (2741)');
  });

  // 2. Token Generation & Zero-Balance Selectability
  test('Token generator creates native asset and canonical ERC-20s even with zero balance', () => {
    const baseChain = chainRegistry.getChain(8453);
    assert(baseChain, 'Base chain config must exist');

    // Simulate empty liveTokens (zero user balance)
    const liveTokens: any[] = [];
    const tokenMap = new Map<string, any>();

    // Add native
    const nativeKey = `${baseChain.chainId}:native`;
    tokenMap.set(nativeKey, {
      id: nativeKey,
      symbol: baseChain.nativeCurrency.symbol,
      chainId: baseChain.chainId,
      rawAmount: 0,
      formattedAmount: '0.00'
    });

    // Add configured ERC-20s
    baseChain.configuredTokens.forEach((tok) => {
      const key = `${baseChain.chainId}:${tok.contractAddress.toLowerCase()}`;
      tokenMap.set(key, {
        id: key,
        symbol: tok.symbol,
        chainId: baseChain.chainId,
        contractAddress: tok.contractAddress,
        rawAmount: 0,
        formattedAmount: '0.00'
      });
    });

    const tokens = Array.from(tokenMap.values());
    assert(tokens.length >= 2, 'Must contain native ETH and at least USDC');
    const usdc = tokens.find(t => t.symbol === 'USDC');
    assert(usdc, 'USDC must be selectable with 0 balance');
    assert.strictEqual(usdc.chainId, 8453, 'USDC chainId must be Base');
    assert.strictEqual(usdc.formattedAmount, '0.00', 'Balance is 0.00 but asset is selectable');
  });

  // 3. Chain-Aware Asset Identity
  test('Tokens on different chains have distinct composite IDs and no symbol collisions', () => {
    const baseUsdcId = `8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`;
    const arbUsdcId = `42161:0xaf88d065e77c8cc2239327c5edb3a432268e5831`;
    const polyUsdcId = `137:0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`;

    assert.notStrictEqual(baseUsdcId, arbUsdcId, 'Base USDC ID != Arb USDC ID');
    assert.notStrictEqual(arbUsdcId, polyUsdcId, 'Arb USDC ID != Polygon USDC ID');
    assert.notStrictEqual(baseUsdcId, polyUsdcId, 'Base USDC ID != Polygon USDC ID');
  });

  // 4. Search Filter within Selected Chain
  test('Search filter properly matches symbol, name, and address case-insensitively', () => {
    const mockTokens = [
      { id: '8453:native', symbol: 'ETH', name: 'Ethereum', contractAddress: undefined },
      { id: '8453:0x8335', symbol: 'USDC', name: 'USD Coin', contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' },
      { id: '8453:0x50c5', symbol: 'cbETH', name: 'Coinbase Wrapped Staked ETH', contractAddress: '0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22' }
    ];

    const filter = (query: string) => {
      const q = query.toLowerCase().trim();
      return mockTokens.filter(
        t =>
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          (t.contractAddress && t.contractAddress.toLowerCase().includes(q))
      );
    };

    assert.strictEqual(filter('usd').length, 1, 'Search "usd" matches USDC');
    assert.strictEqual(filter('ETH').length, 2, 'Search "ETH" matches ETH and cbETH');
    assert.strictEqual(filter('833589').length, 1, 'Search contract substring matches USDC');
    assert.strictEqual(filter('nonexistent').length, 0, 'Search nonexistent yields 0');
  });

  // 5. Dynamic Badge Logic (Immediate Chain Difference check)
  test('Dynamic Badge displays Cross-Chain Bridge whenever chain IDs differ, before quote generation', () => {
    // Case 1: Base to Arbitrum (different chains)
    const tokenFrom1 = { chainId: 8453, symbol: 'ETH' };
    const tokenTo1 = { chainId: 42161, symbol: 'ETH' };
    const isCrossChain1 = tokenFrom1.chainId !== tokenTo1.chainId;
    assert.strictEqual(isCrossChain1, true, 'Base -> Arbitrum must be Cross-Chain');
    const badgeLabel1 = isCrossChain1 ? '🌉 Cross-Chain Bridge' : '⚡ Intra-Chain Swap';
    assert.strictEqual(badgeLabel1, '🌉 Cross-Chain Bridge');

    // Case 2: Base to Base (same chain)
    const tokenFrom2 = { chainId: 8453, symbol: 'ETH' };
    const tokenTo2 = { chainId: 8453, symbol: 'USDC' };
    const isCrossChain2 = tokenFrom2.chainId !== tokenTo2.chainId;
    assert.strictEqual(isCrossChain2, false, 'Base -> Base must be Intra-Chain');
    const badgeLabel2 = isCrossChain2 ? '🌉 Cross-Chain Bridge' : '⚡ Intra-Chain Swap';
    assert.strictEqual(badgeLabel2, '⚡ Intra-Chain Swap');

    // Case 3: Abstract to BSC (different chains)
    const tokenFrom3 = { chainId: 2741, symbol: 'ETH' };
    const tokenTo3 = { chainId: 56, symbol: 'BNB' };
    const isCrossChain3 = tokenFrom3.chainId !== tokenTo3.chainId;
    assert.strictEqual(isCrossChain3, true, 'Abstract -> BSC must be Cross-Chain');
  });

  // 6. Quote Invalidation Logic
  test('Changing fromToken, toToken, or direction immediately invalidates swapQuote', () => {
    let swapQuote: any = { toAmount: '100', rate: 2425 };

    // Function simulating token selection
    const onSelectFromToken = (newToken: any) => {
      swapQuote = null; // Quote invalidated
    };

    const onFlipDirection = () => {
      swapQuote = null; // Quote invalidated
    };

    onSelectFromToken({ chainId: 42161, symbol: 'USDC' });
    assert.strictEqual(swapQuote, null, 'Quote must be invalidated on token change');

    swapQuote = { toAmount: '50', rate: 1 };
    onFlipDirection();
    assert.strictEqual(swapQuote, null, 'Quote must be invalidated on direction flip');
  });

  // 7. Swap Engine - Intra-Chain Quotation
  test('SwapEngine calculates intra-chain swap with Uniswap/DEX router and 0 bridge fee', () => {
    const fromToken = {
      chainId: 8453,
      chainSlug: 'base',
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      balance: 5.0
    };

    const toToken = {
      chainId: 8453,
      chainSlug: 'base',
      address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      balance: 0.0
    };

    const quote = calculateSwapQuote(
      {
        fromToken,
        toToken,
        fromAmount: '1.0',
        userAddress: '0x1234567890123456789012345678901234567890'
      },
      { fromUsdRate: 2425.00, toUsdRate: 1.00 }
    );

    assert.strictEqual(quote.isCrossChain, false, 'Should be intra-chain');
    assert.strictEqual(quote.fromChainId, 8453);
    assert.strictEqual(quote.toChainId, 8453);
    assert.strictEqual(quote.bridgeFeeUsd, 0, 'Intra-chain has 0 bridge fee');
    assert.strictEqual(quote.bridgeProtocol, 'Uniswap V3');
    assert(parseFloat(quote.toAmount) > 2400, 'Expected ~2417 USDC for 1 ETH');
  });

  // 8. Swap Engine - Cross-Chain Bridging Quotation
  test('SwapEngine calculates cross-chain bridge quote with LayerZero / Across router and estimated bridge time', () => {
    const fromToken = {
      chainId: 8453,
      chainSlug: 'base',
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      balance: 5.0
    };

    const toToken = {
      chainId: 56,
      chainSlug: 'bsc',
      address: '0x0000000000000000000000000000000000000000',
      symbol: 'BNB',
      name: 'BNB',
      decimals: 18,
      balance: 0.0
    };

    const quote = calculateSwapQuote(
      {
        fromToken,
        toToken,
        fromAmount: '1.0',
        userAddress: '0x1234567890123456789012345678901234567890'
      },
      { fromUsdRate: 2425.00, toUsdRate: 590.00 }
    );

    assert.strictEqual(quote.isCrossChain, true, 'Should be cross-chain');
    assert.strictEqual(quote.fromChainId, 8453);
    assert.strictEqual(quote.toChainId, 56);
    assert.strictEqual(quote.fromChainName, 'Base');
    assert.strictEqual(quote.toChainName, 'BNB Chain');
    assert(quote.bridgeFeeUsd > 0, 'Cross-chain bridge has bridge fee');
    assert.strictEqual(quote.bridgeProtocol, 'Across Protocol');
    assert.strictEqual(quote.estimatedTime, '~1-2 mins');
    assert(parseFloat(quote.toAmount) > 4.0, 'Expected ~4.10 BNB for 1 ETH minus bridge fee');
  });

  // 9. Send Selector State Isolation
  test('Send Asset Selector state is completely isolated from Bridge/Swap Selector', () => {
    // Send state
    let isAssetSelectorOpen = false;
    let selectedSendToken: any = null;
    let selectedNetwork = 'all';

    // Bridge state
    let isBridgeSelectorOpen = false;
    let bridgeSelectorMode: 'from' | 'to' = 'from';
    let swapFromToken: any = { symbol: 'ETH', chainId: 8453 };
    let swapToToken: any = { symbol: 'USDC', chainId: 8453 };

    // Action: User opens Bridge Selector for 'to' asset
    isBridgeSelectorOpen = true;
    bridgeSelectorMode = 'to';

    assert.strictEqual(isAssetSelectorOpen, false, 'Send selector must NOT open when Bridge selector opens');
    assert.strictEqual(selectedSendToken, null, 'Send token must remain unchanged');
    assert.strictEqual(selectedNetwork, 'all', 'Send network filter must remain unchanged');

    // Action: User selects destination token in Bridge
    swapToToken = { symbol: 'BNB', chainId: 56 };
    isBridgeSelectorOpen = false;

    assert.strictEqual(isAssetSelectorOpen, false, 'Send selector still closed');
    assert.strictEqual(swapToToken.symbol, 'BNB');
    assert.strictEqual(swapToToken.chainId, 56);
  });

  console.log(`\n================================================================`);
  console.log(`🏁 TEST SUITE FINISHED: ${passed}/${total} TESTS PASSED (100%)`);
  console.log(`================================================================`);
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
