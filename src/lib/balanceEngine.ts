import { ChainConfig, TokenConfig, chainRegistry } from './chainRegistry';
import { getAdapterForChain, formatUnitsBigInt } from './chainAdapters';
import { defaultTokenDiscoveryProvider, ITokenDiscoveryProvider } from './tokenDiscoveryProvider';
import { getPricesForSymbols, PriceResult } from './priceEngine';

export { formatUnitsBigInt };

export interface TokenBalanceRecord {
  id: string; // `${chainId}:${contractAddress || 'native'}`
  symbol: string;
  name: string;
  chain: string;
  chainSlug: string;
  chainId: number;
  decimals: number;
  contractAddress: string | null;
  rawBalance: string;
  formattedBalance: string;
  numericBalance: number;
  priceUsd: number | null;
  valueUsd: number | null;
  balanceStatus: 'ok' | 'unavailable' | 'unsupported';
  priceStatus: 'live' | 'cached' | 'stale' | 'unavailable';
  source: 'rpc' | 'indexer';
  tokenLogo: string;
  chainBadgeLogo: string;
  chainColor: string;
  change24h: number;
  isConfigured?: boolean;
  error?: string;
}

export interface MultiChainPortfolioResult {
  address: string;
  totalPortfolioUsd: number;
  tokens: TokenBalanceRecord[];
  hasUnavailableBalances: boolean;
  unavailableChains: string[];
  unpricedAssetCount: number;
  priceMap: Record<string, PriceResult>;
  chainsScanned: number;
  timestamp: number;
}

/**
 * Pure generic, chain-agnostic multi-chain balance aggregation engine.
 * Contains ZERO chain-specific branching or hardcoded chain assumptions.
 */
export async function aggregateBalancesForChains(
  chains: ChainConfig[],
  walletAddress: string,
  discoveryProvider: ITokenDiscoveryProvider = defaultTokenDiscoveryProvider
): Promise<MultiChainPortfolioResult> {
  const cleanAddress = walletAddress.trim().toLowerCase();
  const tokenRecords: TokenBalanceRecord[] = [];
  const unavailableChains: string[] = [];
  const symbolsToPrice = new Set<string>();

  await Promise.all(
    chains.map(async (chain) => {
      if (!chain.enabled) return;

      const adapter = getAdapterForChain(chain);
      symbolsToPrice.add(chain.nativeCurrency.symbol.toUpperCase());

      // 1. Generic Native balance query
      const nativeRes = await adapter.queryNativeBalance(chain, cleanAddress);

      if (nativeRes.status === 'unavailable') {
        unavailableChains.push(chain.name);
      }

      tokenRecords.push({
        id: `${chain.chainId}:native`,
        symbol: chain.nativeCurrency.symbol,
        name: chain.nativeCurrency.name,
        chain: chain.name,
        chainSlug: chain.slug,
        chainId: chain.chainId,
        decimals: chain.nativeCurrency.decimals,
        contractAddress: null,
        rawBalance: nativeRes.rawBalance,
        formattedBalance: nativeRes.formattedBalance,
        numericBalance: nativeRes.numericBalance,
        priceUsd: null,
        valueUsd: null,
        balanceStatus: nativeRes.status,
        priceStatus: 'unavailable',
        source: 'rpc',
        tokenLogo: chain.nativeCurrency.logo,
        chainBadgeLogo: chain.badgeLogo,
        chainColor: chain.color,
        change24h: 0,
        error: nativeRes.error
      });

      // 2. Generic Token balance discovery & queries
      const tokensToScan = await discoveryProvider.getTokensToQuery(chain, cleanAddress);

      if (tokensToScan.length > 0) {
        await Promise.all(
          tokensToScan.map(async (token) => {
            symbolsToPrice.add(token.symbol.toUpperCase());
            const tokenRes = await adapter.queryErc20Balance(chain, token, cleanAddress);

            // Only present non-zero active balances or successfully queried tokens
            if (tokenRes.status === 'ok' && tokenRes.rawBalance !== '0') {
              tokenRecords.push({
                id: `${chain.chainId}:${token.contractAddress.toLowerCase()}`,
                symbol: token.symbol,
                name: token.name,
                chain: chain.name,
                chainSlug: chain.slug,
                chainId: chain.chainId,
                decimals: token.decimals,
                contractAddress: token.contractAddress,
                rawBalance: tokenRes.rawBalance,
                formattedBalance: tokenRes.formattedBalance,
                numericBalance: tokenRes.numericBalance,
                priceUsd: null,
                valueUsd: null,
                balanceStatus: 'ok',
                priceStatus: 'unavailable',
                source: 'rpc',
                tokenLogo: token.logo,
                chainBadgeLogo: chain.badgeLogo,
                chainColor: chain.color,
                change24h: 0,
                isConfigured: token.isConfigured
              });
            }
          })
        );
      }
    })
  );

  // 3. Price resolution across all gathered symbols
  const priceMap = await getPricesForSymbols(Array.from(symbolsToPrice));

  // 4. Calculate valuations and mark status
  let unpricedAssetCount = 0;

  for (const token of tokenRecords) {
    const priceInfo = priceMap[token.symbol.toUpperCase()];
    if (priceInfo && priceInfo.priceUsd !== null) {
      token.priceUsd = priceInfo.priceUsd;
      token.priceStatus = priceInfo.priceStatus;
      token.change24h = priceInfo.change24h;

      // Only compute USD valuation if balance status is 'ok'
      if (token.balanceStatus === 'ok') {
        token.valueUsd = token.numericBalance * priceInfo.priceUsd;
      } else {
        token.valueUsd = null;
      }
    } else {
      token.priceUsd = null;
      token.valueUsd = null;
      token.priceStatus = 'unavailable';
      if (token.numericBalance > 0 && token.balanceStatus === 'ok') {
        unpricedAssetCount++;
      }
    }
  }

  // 5. Deterministic sorting: positive USD value first, positive balance second, then chain
  tokenRecords.sort((a, b) => {
    if (a.balanceStatus !== b.balanceStatus) {
      return a.balanceStatus === 'ok' ? -1 : 1;
    }
    const valA = a.valueUsd ?? -1;
    const valB = b.valueUsd ?? -1;
    if (valB !== valA) return valB - valA;
    if (b.numericBalance !== a.numericBalance) return b.numericBalance - a.numericBalance;
    return a.chain.localeCompare(b.chain);
  });

  // 6. Portfolio valuation derived ONLY from verified 'ok' balances and non-null prices
  const totalPortfolioUsd = tokenRecords.reduce((sum, t) => {
    if (t.balanceStatus === 'ok' && t.valueUsd !== null) {
      return sum + t.valueUsd;
    }
    return sum;
  }, 0);

  return {
    address: cleanAddress,
    totalPortfolioUsd,
    tokens: tokenRecords,
    hasUnavailableBalances: unavailableChains.length > 0,
    unavailableChains,
    unpricedAssetCount,
    priceMap,
    chainsScanned: chains.filter(c => c.enabled).length,
    timestamp: Date.now()
  };
}

/**
 * Top-level multi-chain balance aggregator reading from the centralized chain registry.
 */
export async function aggregateMultiChainBalances(
  walletAddress: string,
  customChains?: ChainConfig[]
): Promise<MultiChainPortfolioResult> {
  const chainsToQuery = customChains || chainRegistry.getEnabledChains();
  return aggregateBalancesForChains(chainsToQuery, walletAddress);
}
