import type { NextApiRequest, NextApiResponse } from 'next';
import axios from 'axios';

export interface TokenBalanceItem {
  id: string;
  symbol: string;
  name: string;
  chain: string;
  chainSlug: string;
  chainId: number;
  decimals: number;
  contractAddress?: string;
  rawAmount: number;
  formattedAmount: string;
  tokenLogo: string;
  chainBadgeLogo: string;
  chainColor: string;
  rateUsd: number;
  balanceUsd: number;
  change24h: number;
}

// Chain metadata mapping including Abstract, Blast, Zora, Avalanche, Robinhood Arbitrum Orbit
const CHAIN_INFO: Record<string, { name: string; slug: string; chainId: number; color: string; badge: string; nativeSymbol: string }> = {
  base: {
    name: 'Base',
    slug: 'base',
    chainId: 8453,
    color: '#0052FF',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
    nativeSymbol: 'ETH'
  },
  arbitrum: {
    name: 'Arbitrum',
    slug: 'arbitrum',
    chainId: 42161,
    color: '#28A0F0',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png',
    nativeSymbol: 'ETH'
  },
  bsc: {
    name: 'BNB Chain',
    slug: 'bsc',
    chainId: 56,
    color: '#F3BA2F',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png',
    nativeSymbol: 'BNB'
  },
  optimism: {
    name: 'Optimism',
    slug: 'optimism',
    chainId: 10,
    color: '#FF0420',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png',
    nativeSymbol: 'ETH'
  },
  eth: {
    name: 'Ethereum',
    slug: 'ethereum',
    chainId: 1,
    color: '#627EEA',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    nativeSymbol: 'ETH'
  },
  polygon: {
    name: 'Polygon',
    slug: 'polygon',
    chainId: 137,
    color: '#8247E5',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
    nativeSymbol: 'POL'
  },
  abstract: {
    name: 'Abstract',
    slug: 'abstract',
    chainId: 2741,
    color: '#00FA9A',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    nativeSymbol: 'ETH'
  },
  blast: {
    name: 'Blast',
    slug: 'blast',
    chainId: 81457,
    color: '#FCFC03',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/blast/info/logo.png',
    nativeSymbol: 'ETH'
  },
  zora: {
    name: 'Zora',
    slug: 'zora',
    chainId: 7777777,
    color: '#000000',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    nativeSymbol: 'ETH'
  },
  avalanche: {
    name: 'Avalanche',
    slug: 'avalanche',
    chainId: 43114,
    color: '#E84142',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png',
    nativeSymbol: 'AVAX'
  },
  robinhood: {
    name: 'Robinhood',
    slug: 'robinhood',
    chainId: 4668,
    color: '#00C805',
    badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png',
    nativeSymbol: 'ETH'
  }
};

const FALLBACK_RPCS: Record<string, string[]> = {
  base: [
    'https://mainnet.base.org',
    'https://base-rpc.publicnode.com',
    'https://1rpc.io/base'
  ],
  arbitrum: [
    'https://arb1.arbitrum.io/rpc',
    'https://arbitrum-one-rpc.publicnode.com',
    'https://1rpc.io/arb'
  ],
  bsc: [
    'https://bsc-dataseed.binance.org',
    'https://bsc.publicnode.com',
    'https://1rpc.io/bnb'
  ],
  optimism: [
    'https://mainnet.optimism.io',
    'https://optimism-rpc.publicnode.com',
    'https://1rpc.io/op'
  ],
  eth: [
    'https://cloudflare-eth.com',
    'https://rpc.ankr.com/eth',
    'https://ethereum-rpc.publicnode.com',
    'https://1rpc.io/eth'
  ],
  polygon: [
    'https://polygon-rpc.com',
    'https://polygon-bor-rpc.publicnode.com',
    'https://1rpc.io/matic'
  ],
  abstract: [
    'https://api.mainnet.abs.xyz'
  ],
  blast: [
    'https://rpc.blast.io'
  ],
  zora: [
    'https://rpc.zora.energy'
  ],
  avalanche: [
    'https://api.avax.network/ext/bc/C/rpc',
    'https://avalanche.public-rpc.com'
  ],
  robinhood: [
    'https://rpc.robinhood.com'
  ]
};

function formatSubscriptPrecision(raw: number): string {
  if (!raw || raw === 0) return '0.00';
  if (raw >= 1) return raw.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  if (raw >= 0.01) return raw.toFixed(4);

  const str = raw.toFixed(10);
  const match = str.match(/^0\.0(0+)(\d{2,4})/);
  if (match) {
    const zeroCount = match[1].length + 1;
    const digits = match[2];
    const subscripts = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
    const subStr = String(zeroCount).split('').map(d => subscripts[parseInt(d)]).join('');
    return `0.0${subStr}${digits}`;
  }
  return raw.toFixed(6);
}

async function queryRpcBalance(rpcs: string[], address: string): Promise<number> {
  for (const rpc of rpcs) {
    try {
      const res = await axios.post(
        rpc,
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'eth_getBalance',
          params: [address, 'latest']
        },
        { timeout: 3000 }
      );
      if (res.data && res.data.result) {
        const wei = BigInt(res.data.result);
        return Number(wei) / 1e18;
      }
    } catch {
      continue;
    }
  }
  return 0;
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

  try {
    let priceMap: Record<string, { usd: number; change24h: number }> = {
      ETH: { usd: 2425.39, change24h: -3.63 },
      USDC: { usd: 1.00, change24h: -0.07 },
      BNB: { usd: 696.10, change24h: 1.31 },
      POL: { usd: 0.38, change24h: 1.45 },
      ARB: { usd: 0.52, change24h: -3.61 },
      OP: { usd: 1.48, change24h: -3.58 },
      SOL: { usd: 142.30, change24h: 3.40 },
      AVAX: { usd: 23.50, change24h: 0.85 }
    };

    try {
      const priceRes = await axios.get(
        'https://api.coingecko.com/api/v3/simple/price',
        {
          params: {
            ids: 'ethereum,usd-coin,binancecoin,matic-network,arbitrum,optimism,solana,avalanche-2',
            vs_currencies: 'usd',
            include_24hr_change: 'true'
          },
          timeout: 3000
        }
      );
      if (priceRes.data) {
        const d = priceRes.data;
        if (d.ethereum) priceMap.ETH = { usd: d.ethereum.usd, change24h: Number(d.ethereum.usd_24h_change?.toFixed(2) || -3.63) };
        if (d['usd-coin']) priceMap.USDC = { usd: d['usd-coin'].usd, change24h: Number(d['usd-coin'].usd_24h_change?.toFixed(2) || -0.07) };
        if (d.binancecoin) priceMap.BNB = { usd: d.binancecoin.usd, change24h: Number(d.binancecoin.usd_24h_change?.toFixed(2) || 1.31) };
        if (d['matic-network']) priceMap.POL = { usd: d['matic-network'].usd, change24h: Number(d['matic-network'].usd_24h_change?.toFixed(2) || 1.45) };
        if (d.arbitrum) priceMap.ARB = { usd: d.arbitrum.usd, change24h: Number(d.arbitrum.usd_24h_change?.toFixed(2) || -3.61) };
        if (d.optimism) priceMap.OP = { usd: d.optimism.usd, change24h: Number(d.optimism.usd_24h_change?.toFixed(2) || -3.58) };
        if (d.solana) priceMap.SOL = { usd: d.solana.usd, change24h: Number(d.solana.usd_24h_change?.toFixed(2) || 3.40) };
        if (d['avalanche-2']) priceMap.AVAX = { usd: d['avalanche-2'].usd, change24h: Number(d['avalanche-2'].usd_24h_change?.toFixed(2) || 0.85) };
      }
    } catch {
      // Fallback prices
    }

    const discoveredTokens: TokenBalanceItem[] = [];

    // Query Ankr Multichain Indexer
    try {
      const ankrRes = await axios.post(
        'https://rpc.ankr.com/multichain',
        {
          jsonrpc: '2.0',
          method: 'ankr_getAccountBalance',
          params: {
            blockchain: ['base', 'arbitrum', 'bsc', 'optimism', 'eth', 'polygon', 'avalanche'],
            walletAddress: cleanAddress,
            onlyWhitelisted: false
          },
          id: 1
        },
        { timeout: 3500 }
      );

      if (ankrRes.data && ankrRes.data.result && Array.isArray(ankrRes.data.result.assets)) {
        for (const asset of ankrRes.data.result.assets) {
          const rawUnits = parseFloat(asset.balance || '0');
          if (rawUnits > 0) {
            const chainKey = (asset.blockchain || 'eth').toLowerCase();
            const chainMeta = CHAIN_INFO[chainKey] || CHAIN_INFO.eth;
            const sym = asset.tokenSymbol || 'TOKEN';
            const priceInfo = priceMap[sym] || (sym === 'ETH' || sym === 'WETH' ? priceMap.ETH : { usd: parseFloat(asset.tokenPrice || '0') || 1.0, change24h: 0 });

            discoveredTokens.push({
              id: `${chainMeta.slug}-${asset.contractAddress || sym.toLowerCase()}`,
              symbol: sym,
              name: asset.tokenName || sym,
              chain: chainMeta.name,
              chainSlug: chainMeta.slug,
              chainId: chainMeta.chainId,
              decimals: asset.tokenDecimals || 18,
              contractAddress: asset.contractAddress,
              rawAmount: rawUnits,
              formattedAmount: formatSubscriptPrecision(rawUnits),
              tokenLogo: asset.thumbnailUrl || (sym === 'BNB' ? 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png' : 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'),
              chainBadgeLogo: chainMeta.badge,
              chainColor: chainMeta.color,
              rateUsd: priceInfo.usd,
              balanceUsd: rawUnits * priceInfo.usd,
              change24h: priceInfo.change24h
            });
          }
        }
      }
    } catch {
      // Fallback
    }

    // Parallel RPC Matrix Query for Base, Arbitrum, BSC, OP, ETH, Polygon, Abstract, Blast, Zora
    const rpcKeys = Object.keys(FALLBACK_RPCS);
    await Promise.all(
      rpcKeys.map(async (chainKey) => {
        const chainMeta = CHAIN_INFO[chainKey];
        if (!chainMeta) return;

        const raw = await queryRpcBalance(FALLBACK_RPCS[chainKey], cleanAddress);
        const sym = chainMeta.nativeSymbol;
        const priceInfo = priceMap[sym] || priceMap.ETH;
        const exists = discoveredTokens.some(t => t.chainSlug === chainMeta.slug && t.symbol === sym && !t.contractAddress);
        
        if (!exists) {
          discoveredTokens.push({
            id: `${chainMeta.slug}-${sym.toLowerCase()}`,
            symbol: sym,
            name: sym,
            chain: chainMeta.name,
            chainSlug: chainMeta.slug,
            chainId: chainMeta.chainId,
            decimals: 18,
            rawAmount: raw,
            formattedAmount: formatSubscriptPrecision(raw),
            tokenLogo: sym === 'BNB' 
              ? 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png' 
              : sym === 'POL' 
              ? 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png' 
              : 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
            chainBadgeLogo: chainMeta.badge,
            chainColor: chainMeta.color,
            rateUsd: priceInfo.usd,
            balanceUsd: raw * priceInfo.usd,
            change24h: priceInfo.change24h
          });
        }
      })
    );

    // Sort tokens: High USD value first, then positive balances, then zero balances
    discoveredTokens.sort((a, b) => {
      if (b.balanceUsd !== a.balanceUsd) return b.balanceUsd - a.balanceUsd;
      if (b.rawAmount !== a.rawAmount) return b.rawAmount - a.rawAmount;
      return 0;
    });

    const totalPortfolioUsd = discoveredTokens.reduce((sum, t) => sum + t.balanceUsd, 0);

    return res.status(200).json({
      success: true,
      address: cleanAddress,
      totalPortfolioUsd,
      tokens: discoveredTokens,
      priceMap
    });
  } catch (error: any) {
    console.error('Multi-chain balance fetch error:', error);
    return res.status(500).json({ error: 'Failed to aggregate balances' });
  }
}
