export interface TokenConfig {
  symbol: string;
  name: string;
  contractAddress: string;
  decimals: number;
  logo: string;
  isConfigured?: boolean;
}

export interface ChainConfig {
  chainId: number;
  name: string;
  slug: string;
  type: 'evm' | 'solana' | 'other';
  nativeCurrency: {
    symbol: string;
    name: string;
    decimals: number;
    logo: string;
  };
  rpcUrls: string[];
  explorerUrl?: string;
  color: string;
  badgeLogo: string;
  enabled: boolean;
  configuredTokens: TokenConfig[];
}

export const DEFAULT_CHAINS: Record<string, ChainConfig> = {
  base: {
    chainId: 8453,
    name: 'Base',
    slug: 'base',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://mainnet.base.org',
      'https://base-rpc.publicnode.com',
      'https://1rpc.io/base'
    ],
    explorerUrl: 'https://basescan.org',
    color: '#0052FF',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', isConfigured: true },
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'DAI', name: 'Dai Stablecoin', contractAddress: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'AERO', name: 'Aerodrome', contractAddress: '0x940181a94A35A4569E4529A3CDfB74e48FD98762', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', isConfigured: true },
      { symbol: 'WETH', name: 'Wrapped Ether', contractAddress: '0x4200000000000000000000000000000000000006', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true }
    ]
  },
  baseSepolia: {
    chainId: 84532,
    name: 'Base Sepolia',
    slug: 'base-sepolia',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH (Testnet)',
      name: 'Sepolia Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://sepolia.base.org',
      'https://base-sepolia-rpc.publicnode.com'
    ],
    explorerUrl: 'https://sepolia.basescan.org',
    color: '#0052FF',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin (Testnet)', contractAddress: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', isConfigured: true }
    ]
  },
  xlayer: {
    chainId: 196,
    name: 'OKX X Layer',
    slug: 'xlayer',
    type: 'evm',
    nativeCurrency: {
      symbol: 'OKB',
      name: 'OKB',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/okx/info/logo.png'
    },
    rpcUrls: [
      'https://xlayerrpc.okx.com',
      'https://rpc.xlayer.tech'
    ],
    explorerUrl: 'https://www.okx.com/web3/explorer/xlayer',
    color: '#000000',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/okx/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDT', name: 'Tether USD (X Layer)', contractAddress: '0x1E4a5963aBFD975d8c9021ce480b42188849D41d', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'USDC', name: 'USD Coin (X Layer)', contractAddress: '0x74b7f730761B01C530fB24Ec380481232ea22aC0', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', isConfigured: true },
      { symbol: 'WOKB', name: 'Wrapped OKB', contractAddress: '0xe538905cf8410324e03a5a23c1c177a474d59b2b', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/okx/info/logo.png', isConfigured: true }
    ]
  },
  xlayerTestnet: {
    chainId: 1952,
    name: 'OKX X Layer Testnet',
    slug: 'xlayer-testnet',
    type: 'evm',
    nativeCurrency: {
      symbol: 'OKB',
      name: 'Testnet OKB',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/okx/info/logo.png'
    },
    rpcUrls: [
      'https://testrpc.xlayer.tech',
      'https://xlayertestrpc.okx.com'
    ],
    explorerUrl: 'https://www.okx.com/web3/explorer/xlayer-test',
    color: '#000000',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/okx/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDT', name: 'Tether USD (Testnet)', contractAddress: '0x0000000000000000000000000000000000000000', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true }
    ]
  },
  sepolia: {
    chainId: 11155111,
    name: 'Ethereum Sepolia',
    slug: 'sepolia',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH (Sepolia)',
      name: 'Sepolia Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://rpc.sepolia.org',
      'https://ethereum-sepolia-rpc.publicnode.com',
      'https://1rpc.io/sepolia'
    ],
    explorerUrl: 'https://sepolia.etherscan.io',
    color: '#627EEA',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin (Sepolia)', contractAddress: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true }
    ]
  },
  arbitrumSepolia: {
    chainId: 421614,
    name: 'Arbitrum Sepolia',
    slug: 'arbitrum-sepolia',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH (Arb Sepolia)',
      name: 'Arbitrum Sepolia Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://sepolia-rollup.arbitrum.io/rpc',
      'https://arbitrum-sepolia.publicnode.com'
    ],
    explorerUrl: 'https://sepolia.arbiscan.io',
    color: '#28A0F0',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin (Arb Sepolia)', contractAddress: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png', isConfigured: true }
    ]
  },
  optimismSepolia: {
    chainId: 11155420,
    name: 'Optimism Sepolia',
    slug: 'optimism-sepolia',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH (OP Sepolia)',
      name: 'Optimism Sepolia Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://sepolia.optimism.io',
      'https://optimism-sepolia.publicnode.com'
    ],
    explorerUrl: 'https://sepolia-optimism.etherscan.io',
    color: '#FF0420',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin (OP Sepolia)', contractAddress: '0x5fd84259d66Cd46123540766Be93DFE6D43130D7', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png', isConfigured: true }
    ]
  },
  polygonAmoy: {
    chainId: 80002,
    name: 'Polygon Amoy',
    slug: 'polygon-amoy',
    type: 'evm',
    nativeCurrency: {
      symbol: 'POL (Amoy)',
      name: 'Polygon Amoy POL',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png'
    },
    rpcUrls: [
      'https://rpc-amoy.polygon.technology',
      'https://polygon-amoy-bor-rpc.publicnode.com'
    ],
    explorerUrl: 'https://amoy.polygonscan.com',
    color: '#8247E5',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin (Amoy)', contractAddress: '0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png', isConfigured: true }
    ]
  },
  bscTestnet: {
    chainId: 97,
    name: 'BNB Testnet',
    slug: 'bsc-testnet',
    type: 'evm',
    nativeCurrency: {
      symbol: 'tBNB',
      name: 'Testnet BNB',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png'
    },
    rpcUrls: [
      'https://data-seed-prebsc-1-s1.binance.org:8545',
      'https://bsc-testnet.publicnode.com'
    ],
    explorerUrl: 'https://testnet.bscscan.com',
    color: '#F3BA2F',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png',
    enabled: true,
    configuredTokens: []
  },
  arbitrum: {
    chainId: 42161,
    name: 'Arbitrum',
    slug: 'arbitrum',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://arb1.arbitrum.io/rpc',
      'https://arbitrum-one-rpc.publicnode.com',
      'https://1rpc.io/arb'
    ],
    explorerUrl: 'https://arbiscan.io',
    color: '#28A0F0',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png', isConfigured: true },
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'ARB', name: 'Arbitrum', contractAddress: '0x912CE59144191C1204E64559FE8253a0e49E6548', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png', isConfigured: true },
      { symbol: 'WETH', name: 'Wrapped Ether', contractAddress: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true }
    ]
  },
  bsc: {
    chainId: 56,
    name: 'BNB Chain',
    slug: 'bsc',
    type: 'evm',
    nativeCurrency: {
      symbol: 'BNB',
      name: 'BNB',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png'
    },
    rpcUrls: [
      'https://bsc-dataseed.binance.org',
      'https://bsc.publicnode.com',
      'https://1rpc.io/bnb'
    ],
    explorerUrl: 'https://bscscan.com',
    color: '#F3BA2F',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0x55d398326f99059fF775485246999027B3197955', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png', isConfigured: true },
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png', isConfigured: true }
    ]
  },
  optimism: {
    chainId: 10,
    name: 'Optimism',
    slug: 'optimism',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://mainnet.optimism.io',
      'https://optimism-rpc.publicnode.com',
      'https://1rpc.io/op'
    ],
    explorerUrl: 'https://optimistic.etherscan.io',
    color: '#FF0420',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png', isConfigured: true },
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'OP', name: 'Optimism', contractAddress: '0x4200000000000000000000000000000000000042', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png', isConfigured: true }
    ]
  },
  eth: {
    chainId: 1,
    name: 'Ethereum',
    slug: 'ethereum',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: [
      'https://cloudflare-eth.com',
      'https://rpc.ankr.com/eth',
      'https://ethereum-rpc.publicnode.com',
      'https://1rpc.io/eth'
    ],
    explorerUrl: 'https://etherscan.io',
    color: '#627EEA',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'DAI', name: 'Dai Stablecoin', contractAddress: '0x6B175474E89094C44Da98b954EedeAC495271d0F', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'LINK', name: 'Chainlink', contractAddress: '0x514910771AF9Ca656af840dff83E8264EcF986CA', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true },
      { symbol: 'UNI', name: 'Uniswap', contractAddress: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984', decimals: 18, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', isConfigured: true }
    ]
  },
  polygon: {
    chainId: 137,
    name: 'Polygon',
    slug: 'polygon',
    type: 'evm',
    nativeCurrency: {
      symbol: 'POL',
      name: 'Polygon Ecosystem Token',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png'
    },
    rpcUrls: [
      'https://polygon-rpc.com',
      'https://polygon-bor-rpc.publicnode.com',
      'https://1rpc.io/matic'
    ],
    explorerUrl: 'https://polygonscan.com',
    color: '#8247E5',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png', isConfigured: true },
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png', isConfigured: true }
    ]
  },
  avalanche: {
    chainId: 43114,
    name: 'Avalanche',
    slug: 'avalanche',
    type: 'evm',
    nativeCurrency: {
      symbol: 'AVAX',
      name: 'Avalanche',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png'
    },
    rpcUrls: [
      'https://api.avax.network/ext/bc/C/rpc',
      'https://avalanche.public-rpc.com'
    ],
    explorerUrl: 'https://snowtrace.io',
    color: '#E84142',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png',
    enabled: true,
    configuredTokens: [
      { symbol: 'USDC', name: 'USD Coin', contractAddress: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png', isConfigured: true },
      { symbol: 'USDT', name: 'Tether USD', contractAddress: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7', decimals: 6, logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png', isConfigured: true }
    ]
  },
  abstract: {
    chainId: 2741,
    name: 'Abstract',
    slug: 'abstract',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: ['https://api.mainnet.abs.xyz'],
    color: '#00FA9A',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    enabled: true,
    configuredTokens: []
  },
  blast: {
    chainId: 81457,
    name: 'Blast',
    slug: 'blast',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: ['https://rpc.blast.io'],
    color: '#FCFC03',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/blast/info/logo.png',
    enabled: true,
    configuredTokens: []
  },
  zora: {
    chainId: 7777777,
    name: 'Zora',
    slug: 'zora',
    type: 'evm',
    nativeCurrency: {
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
    },
    rpcUrls: ['https://rpc.zora.energy'],
    color: '#000000',
    badgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    enabled: true,
    configuredTokens: []
  }
};

class ChainRegistry {
  private chains: Map<string, ChainConfig> = new Map();

  constructor() {
    for (const [key, conf] of Object.entries(DEFAULT_CHAINS)) {
      this.chains.set(conf.slug.toLowerCase(), conf);
      this.chains.set(String(conf.chainId), conf);
    }
  }

  public registerChain(config: ChainConfig): void {
    this.chains.set(config.slug.toLowerCase(), config);
    this.chains.set(String(config.chainId), config);
  }

  public getChain(identifier: string | number): ChainConfig | undefined {
    return this.chains.get(String(identifier).toLowerCase());
  }

  public getAllChains(): ChainConfig[] {
    const unique = new Map<number, ChainConfig>();
    Array.from(this.chains.values()).forEach(chain => {
      unique.set(chain.chainId, chain);
    });
    return Array.from(unique.values());
  }

  public getEnabledChains(): ChainConfig[] {
    return this.getAllChains().filter(c => c.enabled);
  }
}

export const chainRegistry = new ChainRegistry();
