/**
 * Universal Multi-Chain NFT Discovery Engine & Aesthetic Classification SDK
 * Supports 20+ EVM Blockchains with resilient multi-gateway resolution and procedural aesthetic categorization.
 */

import { OPENSEA_CHARACTERS } from '../utils/user';
export { 
  resolveNftImageUrl, 
  NFT_PLACEHOLDER_IMAGE, 
  getNftProxyImageUrl, 
  getFallbackIpfsGatewayUrl,
  IPFS_GATEWAYS,
  ARWEAVE_GATEWAYS,
  validateMediaContent,
  extractMetadataMedia
} from './nftMedia';
export {
  evaluateNftTrust,
  filterNftsForWalletDisplay,
  type NftTrustAssessment,
  type NftTrustStatus,
  type NftDisplayStatus,
  type NftOwnershipStatus,
  type NftItemInput
} from './nftTrustEngine';
export { nftTelemetry, type NftMetricsReport } from './nftTelemetry';

export interface WalletNFTItem {
  id: string;
  tokenId: string;
  name: string;
  collection: string;
  chain: string;
  chainId: number;
  image: string;
  animationUrl?: string;
  contract: string;
  isOnchain?: boolean;
  isCurated?: boolean;
  isSpam?: boolean;
  spamReason?: string;
  trustStatus?: 'trusted' | 'unknown' | 'suspicious' | 'blocked';
  displayStatus?: 'visible' | 'hidden' | 'blocked';
  ownershipStatus?: 'owned' | 'curated' | 'delegated';
  isAvatarEligible?: boolean;
  tokenType?: 'ERC-721' | 'ERC-1155' | string;
  description?: string;
  attributes?: Array<{ trait_type: string; value: string | number }>;
  
  // Procedural Aesthetic Classification & Recommendations
  auraTier: 'default' | 'bronze' | 'silver' | 'gold' | 'diamond' | 'mythic';
  signatureColor: string; // Hex color code
  pieceStyleSuggestion: 'classic' | 'acrylic' | 'cyber_mecha' | 'neon_spectral' | 'obsidian_gold';
  arenaSuggestion: 'cyber_rooftop' | 'deep_space' | 'casino_penthouse' | 'colosseum' | 'default';
  trailVfxSuggestion: 'none' | 'fire_ember' | 'blue_lightning' | 'cosmic_dust' | 'matrix_rain';
}

export interface ChainIndexerConfig {
  name: string;
  slug: string;
  chainId: number;
  url: string;
  logo: string;
  color: string;
  currency: string;
  explorer: string;
}

export interface DiscoveryStats {
  executionTimeMs: number;
  totalFound: number;
  onchainCount: number;
  curatedCount: number;
  spamFilteredCount: number;
  chainsScanned: number;
  chainsSucceeded: number;
  chainsFailed: number;
  chainBreakdown: Record<string, number>;
}

export const SUPPORTED_CHAINS_INDEX: ChainIndexerConfig[] = [
  {
    name: 'Base',
    slug: 'base',
    chainId: 8453,
    url: 'https://base.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
    color: '#0052FF',
    currency: 'ETH',
    explorer: 'https://basescan.org',
  },
  {
    name: 'Ethereum',
    slug: 'ethereum',
    chainId: 1,
    url: 'https://eth.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    color: '#627EEA',
    currency: 'ETH',
    explorer: 'https://etherscan.io',
  },
  {
    name: 'Polygon',
    slug: 'polygon',
    chainId: 137,
    url: 'https://polygon.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
    color: '#8247E5',
    currency: 'POL',
    explorer: 'https://polygonscan.com',
  },
  {
    name: 'Arbitrum',
    slug: 'arbitrum',
    chainId: 42161,
    url: 'https://arbitrum.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png',
    color: '#28A0F0',
    currency: 'ETH',
    explorer: 'https://arbiscan.io',
  },
  {
    name: 'Optimism',
    slug: 'optimism',
    chainId: 10,
    url: 'https://optimism.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png',
    color: '#FF0420',
    currency: 'ETH',
    explorer: 'https://optimistic.etherscan.io',
  },
  {
    name: 'Zora',
    slug: 'zora',
    chainId: 7777777,
    url: 'https://explorer.zora.energy/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    color: '#5B8CFF',
    currency: 'ETH',
    explorer: 'https://zorascan.co',
  },
  {
    name: 'BNB Chain',
    slug: 'bsc',
    chainId: 56,
    url: 'https://bsc.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png',
    color: '#F3BA2F',
    currency: 'BNB',
    explorer: 'https://bscscan.com',
  },
  {
    name: 'Avalanche',
    slug: 'avalanche',
    chainId: 43114,
    url: 'https://avax.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png',
    color: '#E84142',
    currency: 'AVAX',
    explorer: 'https://snowtrace.io',
  },
  {
    name: 'Blast',
    slug: 'blast',
    chainId: 81457,
    url: 'https://blast.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/blast/info/logo.png',
    color: '#FCFC03',
    currency: 'ETH',
    explorer: 'https://blastscan.io',
  },
  {
    name: 'Linea',
    slug: 'linea',
    chainId: 59144,
    url: 'https://linea.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/linea/info/logo.png',
    color: '#121212',
    currency: 'ETH',
    explorer: 'https://lineascan.build',
  },
  {
    name: 'Scroll',
    slug: 'scroll',
    chainId: 534352,
    url: 'https://scroll.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/scroll/info/logo.png',
    color: '#FFE7B9',
    currency: 'ETH',
    explorer: 'https://scrollscan.com',
  },
  {
    name: 'Mode',
    slug: 'mode',
    chainId: 34443,
    url: 'https://explorer.mode.network/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/mode/info/logo.png',
    color: '#DFFE00',
    currency: 'ETH',
    explorer: 'https://modescan.io',
  },
  {
    name: 'Gnosis',
    slug: 'gnosis',
    chainId: 100,
    url: 'https://gnosis.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/gnosis/info/logo.png',
    color: '#133629',
    currency: 'xDAI',
    explorer: 'https://gnosisscan.io',
  },
  {
    name: 'Celo',
    slug: 'celo',
    chainId: 42220,
    url: 'https://celo.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/celo/info/logo.png',
    color: '#35D07F',
    currency: 'CELO',
    explorer: 'https://celoscan.io',
  },
  {
    name: 'Taiko',
    slug: 'taiko',
    chainId: 167000,
    url: 'https://taiko.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/taiko/info/logo.png',
    color: '#E81899',
    currency: 'ETH',
    explorer: 'https://taikoscan.io',
  },
  {
    name: 'Base Sepolia',
    slug: 'base-sepolia',
    chainId: 84532,
    url: 'https://base-sepolia.blockscout.com/api/v2',
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
    color: '#0052FF',
    currency: 'ETH',
    explorer: 'https://sepolia.basescan.org',
  },
];

/**
 * Deterministically derives a signature hex color from an NFT contract, token ID, or name.
 */
export function deriveNFTColor(seed: string): string {
  if (!seed) return '#00E5FF';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  
  const PALETTES = [
    '#00E5FF', // Cyber Cyan
    '#38BDF8', // Sky Blue
    '#3B82F6', // Royal Base Blue
    '#8B5CF6', // Purple Glow
    '#EC4899', // Neon Pink
    '#F59E0B', // Amber Gold
    '#10B981', // Emerald Green
    '#06B6D4', // Deep Teal
    '#EF4444', // Crimson Flame
    '#A855F7', // Mythic Violet
  ];
  
  const index = Math.abs(hash) % PALETTES.length;
  return PALETTES[index];
}

/**
 * Computes the recommended Aura Tier for an NFT based on traits, chain, and token parameters.
 */
export function deriveNFTAura(nft: Partial<WalletNFTItem>): 'default' | 'bronze' | 'silver' | 'gold' | 'diamond' | 'mythic' {
  const name = (nft.name || '').toLowerCase();
  const collection = (nft.collection || '').toLowerCase();
  
  if (name.includes('punk') || collection.includes('punk') || name.includes('bayc') || collection.includes('bored ape')) {
    return 'mythic';
  }
  if (name.includes('pudgy') || collection.includes('pudgy') || name.includes('mfer') || collection.includes('mfer')) {
    return 'diamond';
  }
  if (name.includes('fella') || collection.includes('based fellas') || name.includes('gold') || name.includes('legendary')) {
    return 'gold';
  }
  if (nft.isOnchain) {
    return 'silver';
  }
  return 'bronze';
}

/**
 * Fetches NFTs across all supported chains concurrently for any connected EVM wallet address.
 */
export async function fetchMultiChainWalletNFTs(
  address: string,
  options?: { refresh?: boolean; chain?: string }
): Promise<{
  nfts: WalletNFTItem[];
  stats: DiscoveryStats;
}> {
  if (!address || !address.startsWith('0x')) {
    return {
      nfts: [],
      stats: {
        executionTimeMs: 0,
        totalFound: 0,
        onchainCount: 0,
        curatedCount: 0,
        spamFilteredCount: 0,
        chainsScanned: 0,
        chainsSucceeded: 0,
        chainsFailed: 0,
        chainBreakdown: {},
      },
    };
  }

  const queryParams = new URLSearchParams({
    address: address.toLowerCase(),
    ...(options?.refresh ? { refresh: 'true' } : {}),
    ...(options?.chain ? { chain: options.chain } : {}),
  });

  const response = await fetch(`/api/nft/wallet-nfts?${queryParams.toString()}`);
  if (!response.ok) {
    throw new Error(`NFT discovery failed with status ${response.status}`);
  }

  const data = await response.json();
  return {
    nfts: data.nfts || [],
    stats: {
      executionTimeMs: data.executionTimeMs || 0,
      totalFound: data.totalCount || 0,
      onchainCount: data.onchainCount || 0,
      curatedCount: data.curatedCount || 0,
      spamFilteredCount: data.spamFilteredCount || 0,
      chainsScanned: data.chainsScanned || SUPPORTED_CHAINS_INDEX.length,
      chainsSucceeded: data.chainsSucceeded || 0,
      chainsFailed: data.chainsFailed || 0,
      chainBreakdown: data.chainBreakdown || {},
    },
  };
}

/**
 * NexPlay Curated Starter Character Skins.
 * Explicitly marked as curated cosmetics (`isCurated: true`, `isOnchain: false`).
 * These are used across Customization, Starter Loadouts, and Onboarding.
 */
export const CURATED_STARTER_ITEMS: WalletNFTItem[] = OPENSEA_CHARACTERS.map((char, index) => {
  const color = deriveNFTColor(char.name + char.collection);
  return {
    id: `curated-${char.id}`,
    tokenId: `${index + 100}`,
    name: char.name,
    collection: char.collection,
    chain: char.chain || 'Base',
    chainId: char.chain === 'Ethereum' ? 1 : 8453,
    image: char.image,
    contract: char.contractAddress || '0x0000000000000000000000000000000000000000',
    isOnchain: false,
    isCurated: true,
    isSpam: false,
    tokenType: 'ERC-721',
    description: `Official ${char.collection} curated playable character skin.`,
    auraTier: deriveNFTAura({ name: char.name, collection: char.collection, isOnchain: false }),
    signatureColor: color,
    pieceStyleSuggestion: index % 2 === 0 ? 'cyber_mecha' : 'obsidian_gold',
    arenaSuggestion: index % 3 === 0 ? 'cyber_rooftop' : 'casino_penthouse',
    trailVfxSuggestion: index % 2 === 0 ? 'blue_lightning' : 'fire_ember',
  };
});

/**
 * Fetches NexPlay Curated Starter Skins from the dedicated endpoint or returns local definitions.
 */
export async function fetchCuratedStarterSkins(): Promise<WalletNFTItem[]> {
  try {
    const res = await fetch('/api/nft/curated-skins');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.skins)) return data.skins;
    }
  } catch {}
  return CURATED_STARTER_ITEMS;
}

