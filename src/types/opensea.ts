/**
 * Shared OpenSea marketplace types.
 *
 * These live here (and not in an API route) so pages can import them without
 * pulling a server-only module — and its payload — into the client bundle.
 */

/** Where a payload came from. Lets the UI distinguish live data from stale cache. */
export type DataSource = 'live' | 'cache' | 'unavailable';

/** OpenSea chain slugs we surface, mapped to their numeric EVM chain id. */
export const OPENSEA_CHAINS = {
  base: 8453,
  ethereum: 1,
  polygon: 137,
  arbitrum: 42161,
  optimism: 10,
  zora: 7777777,
  blast: 81457,
  avalanche: 43114,
} as const;

export type OpenSeaChainSlug = keyof typeof OPENSEA_CHAINS;

/** Human labels for the chain filter, in display order. */
export const CHAIN_LABELS: { slug: 'all' | OpenSeaChainSlug; label: string }[] = [
  { slug: 'all', label: 'All Chains' },
  { slug: 'base', label: 'Base' },
  { slug: 'ethereum', label: 'Ethereum' },
  { slug: 'polygon', label: 'Polygon' },
  { slug: 'arbitrum', label: 'Arbitrum' },
  { slug: 'optimism', label: 'Optimism' },
  { slug: 'zora', label: 'Zora' },
  { slug: 'blast', label: 'Blast' },
  { slug: 'avalanche', label: 'Avalanche' },
];

/** Timeframes accepted by OpenSea's trending/top endpoints. */
export type MarketTimeframe = 'one_hour' | 'one_day' | 'seven_days' | 'thirty_days' | 'all_time';

export const TIMEFRAME_LABELS: { value: MarketTimeframe; label: string }[] = [
  { value: 'one_hour', label: '1h' },
  { value: 'one_day', label: '1d' },
  { value: 'seven_days', label: '7d' },
  { value: 'thirty_days', label: '30d' },
  { value: 'all_time', label: 'All' },
];

/**
 * A price as OpenSea reports it: an integer string in the token's smallest unit.
 * Always format via `formatPrice` rather than rendering `value` directly.
 */
export interface TokenPrice {
  /** Integer string in smallest units, e.g. "45000000000000000". */
  value: string;
  decimals: number;
  currency: string;
  /** Decimal string derived from value/decimals, e.g. "0.045". */
  formatted: string;
  /** Null when no USD rate was available — render a dash, not "$0.00". */
  usd: number | null;
}

export interface MarketCollection {
  slug: string;
  name: string;
  /** Primary chain slug, taken from the collection's first contract. */
  chain: OpenSeaChainSlug | string;
  chainId: number | null;
  contract: string | null;
  imageUrl: string | null;
  bannerUrl: string | null;
  description: string | null;
  verified: boolean;
  openSeaUrl: string;
  /** Null when the stats call failed or the collection has no floor. */
  floorPrice: TokenPrice | null;
  /** Volume over the selected timeframe, in the chain's native token. */
  volume: number | null;
  /** Total all-time volume in native token. */
  totalVolume?: number | null;
  sales: number | null;
  /** Percent change vs the previous snapshot. Null until we have two samples. */
  volumeChangePct: number | null;
  owners: number | null;
  /** Total NFT item supply in collection. */
  totalSupply?: number | null;
  /** Top active offer / highest bid. */
  topOffer?: TokenPrice | string | null;
  topOfferUsd?: number | null;
}

export interface MarketListing {
  /** Stable key: `${chain}-${contract}-${tokenId}-${orderHash}`. */
  id: string;
  orderHash: string;
  protocolAddress: string;
  chain: OpenSeaChainSlug | string;
  chainId: number | null;
  contract: string;
  tokenId: string;
  name: string;
  collectionSlug: string;
  collectionName: string;
  imageUrl: string | null;
  price: TokenPrice;
  openSeaUrl: string;
}

export interface WalletNFT {
  id: string;
  tokenId: string;
  name: string;
  collection: string;
  collectionSlug: string | null;
  chain: string;
  chainId: number | null;
  contract: string;
  contractAddress?: string;
  imageUrl: string | null;
  tokenStandard: string;
}

export interface MarketCollectionsResponse {
  source: DataSource;
  collections: MarketCollection[];
  next: string | null;
  /** Present when source is 'unavailable'. */
  message?: string;
}

export interface MarketListingsResponse {
  source: DataSource;
  listings: MarketListing[];
  next: string | null;
  message?: string;
}

/**
 * Formats an OpenSea integer price string into a short decimal string.
 *
 * Uses string arithmetic rather than Number so large ERC-20 amounts keep full
 * precision, and rather than BigInt so it compiles under the project's ES target.
 */
export function formatPrice(value: string, decimals: number, maxFractionDigits = 4): string {
  const digits = String(value ?? '').trim();
  if (!/^\d+$/.test(digits)) return '0';
  if (decimals <= 0) return digits.replace(/^0+(?=\d)/, '');

  // Pad so there is at least one integer digit ahead of the fractional part.
  const padded = digits.padStart(decimals + 1, '0');
  const whole = padded.slice(0, padded.length - decimals).replace(/^0+(?=\d)/, '');
  const fractionAll = padded.slice(padded.length - decimals);

  const fraction = fractionAll.slice(0, maxFractionDigits).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

/** Compares two prices given as integer strings in the same units. */
export function comparePriceStrings(a: string, b: string): number {
  const x = String(a ?? '0').replace(/^0+(?=\d)/, '');
  const y = String(b ?? '0').replace(/^0+(?=\d)/, '');
  if (x.length !== y.length) return x.length - y.length;
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Renders a TokenPrice for display, e.g. "0.045 ETH". */
export function displayPrice(price: TokenPrice | null): string {
  if (!price) return '—';
  return `${price.formatted} ${price.currency}`;
}

/** Renders the USD side of a TokenPrice, or a dash when no rate was available. */
export function displayUsd(price: TokenPrice | null): string {
  if (!price || price.usd === null) return '—';
  return `$${price.usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
