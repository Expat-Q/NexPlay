import { nftTelemetry } from './nftTelemetry';

export type NftTrustStatus = 'trusted' | 'unknown' | 'suspicious' | 'blocked';
export type NftDisplayStatus = 'visible' | 'hidden' | 'blocked';
export type NftOwnershipStatus = 'owned' | 'curated' | 'delegated';

export interface NftTrustAssessment {
  trustStatus: NftTrustStatus;
  displayStatus: NftDisplayStatus;
  ownershipStatus: NftOwnershipStatus;
  isAvatarEligible: boolean;
  reasons: string[];
  normalizedIdentity: string; // `${chainId}:${normalizedContract}:${tokenId}`
}

export interface NftItemInput {
  id?: string;
  name?: string;
  collection?: string;
  description?: string;
  image?: string;
  contract?: string;
  contractAddress?: string;
  tokenId?: string;
  chain?: string;
  chainId?: number;
  isOnchain?: boolean;
  isCurated?: boolean;
  source?: 'chain' | 'indexer' | 'marketplace' | 'curated';
  isSpamProviderFlag?: boolean;
}

// Phishing keywords commonly found in airdrop vouchers and wallet drainers
const SCAM_KEYWORDS = [
  'claim reward',
  'claim voucher',
  'airdrop voucher',
  'winner reward',
  'free mint claim',
  'visit to claim',
  'go to claim',
  'connect to claim',
  'whitelist claim',
  'unclaimed reward',
  'free usdt claim',
  'free usdc claim',
  'free eth voucher',
  'season 2 airdrop claim',
  'official voucher claim',
  'uniswap gift voucher',
  'opensea voucher claim',
  'blur reward voucher'
];

// Suspicious Top-Level Domains (TLDs) frequently used exclusively for drainers
const SCAM_TLD_REGEX = /\b[a-zA-Z0-9-]+\.(xyz|top|site|vip|icu|cfd|rest|buzz|cc|link|gift|click|tk|ml|ga|cf|gq|work|online|space|club|kim|sbs|autos|quest|fun)\b/i;

// Phishing URL patterns embedded in token names or collections
const SCAM_URL_REGEX = /(https?:\/\/|www\.)[^\s/$.?#].[^\s]*/i;

// Malicious script payload triggers in SVG or Data URLs
const MALICIOUS_SCRIPT_REGEX = /<script\b|javascript:|onerror\s*=|onload\s*=|onclick\s*=|eval\(|<iframe|<embed|<object/i;

// Known verified / trusted collections
const TRUSTED_COLLECTIONS = [
  'based fellas',
  'dinos of wall street',
  'mfers',
  'pudgy penguins',
  'cryptopunks',
  'bored ape yacht club',
  'azuki',
  'nouns',
  'degen'
];

/**
 * Evaluates an NFT with multi-layered trust signals, separating ownership from UI display,
 * and establishing strict avatar eligibility rules.
 */
export function evaluateNftTrust(nft: NftItemInput): NftTrustAssessment {
  const name = (nft.name || '').toLowerCase();
  const collection = (nft.collection || '').toLowerCase();
  const description = (nft.description || '').toLowerCase();
  const rawContract = nft.contract || nft.contractAddress || '0x0000000000000000000000000000000000000000';
  const normalizedContract = rawContract.trim().toLowerCase();
  const chainId = nft.chainId || 8453;
  const tokenId = nft.tokenId || '0';
  const normalizedIdentity = `${chainId}:${normalizedContract}:${tokenId}`;

  const reasons: string[] = [];

  // Determine ownership status
  const ownershipStatus: NftOwnershipStatus = nft.isCurated
    ? 'curated'
    : (nft.isOnchain ?? true) ? 'owned' : 'curated';

  // 1. Curated Items: Always trusted
  if (nft.isCurated || nft.source === 'curated') {
    return {
      trustStatus: 'trusted',
      displayStatus: 'visible',
      ownershipStatus: 'curated',
      isAvatarEligible: true,
      reasons: ['Curated NexPlay game asset'],
      normalizedIdentity
    };
  }

  // 2. Critical Block Check: Zero address or Malicious script execution payloads
  if (normalizedContract === '0x0000000000000000000000000000000000000000') {
    reasons.push('Invalid zero contract address');
    nftTelemetry.recordEvent('NFT_SCAM_FILTERED');
    return {
      trustStatus: 'blocked',
      displayStatus: 'blocked',
      ownershipStatus,
      isAvatarEligible: false,
      reasons,
      normalizedIdentity
    };
  }

  if (nft.image && MALICIOUS_SCRIPT_REGEX.test(nft.image)) {
    reasons.push('Malicious script execution trigger detected in media resource');
    nftTelemetry.recordEvent('NFT_SCAM_FILTERED');
    return {
      trustStatus: 'blocked',
      displayStatus: 'blocked',
      ownershipStatus,
      isAvatarEligible: false,
      reasons,
      normalizedIdentity
    };
  }

  // 3. Provider/Indexer explicit spam flags
  if (nft.isSpamProviderFlag) {
    reasons.push('Classified as spam by on-chain indexer/security provider');
    nftTelemetry.recordEvent('NFT_SCAM_FILTERED');
    return {
      trustStatus: 'suspicious',
      displayStatus: 'hidden',
      ownershipStatus,
      isAvatarEligible: false,
      reasons,
      normalizedIdentity
    };
  }

  // 4. Phishing URL in token name or collection
  if (SCAM_URL_REGEX.test(name) || SCAM_URL_REGEX.test(collection)) {
    reasons.push('Phishing URL embedded in token name or collection');
    nftTelemetry.recordEvent('NFT_SCAM_FILTERED');
    return {
      trustStatus: 'suspicious',
      displayStatus: 'hidden',
      ownershipStatus,
      isAvatarEligible: false,
      reasons,
      normalizedIdentity
    };
  }

  // 5. Suspicious Phishing TLD in metadata
  if (SCAM_TLD_REGEX.test(name) || SCAM_TLD_REGEX.test(collection) || SCAM_TLD_REGEX.test(description)) {
    reasons.push('Suspicious drainer domain TLD in metadata');
    nftTelemetry.recordEvent('NFT_SUSPICIOUS_FILTERED');
    return {
      trustStatus: 'suspicious',
      displayStatus: 'hidden',
      ownershipStatus,
      isAvatarEligible: false,
      reasons,
      normalizedIdentity
    };
  }

  // 6. Phishing keywords
  for (const keyword of SCAM_KEYWORDS) {
    if (name.includes(keyword) || collection.includes(keyword)) {
      reasons.push(`Phishing/voucher keyword detected: "${keyword}"`);
      nftTelemetry.recordEvent('NFT_SUSPICIOUS_FILTERED');
      return {
        trustStatus: 'suspicious',
        displayStatus: 'hidden',
        ownershipStatus,
        isAvatarEligible: false,
        reasons,
        normalizedIdentity
      };
    }
  }

  // 7. Check for known verified collections
  const isTrustedCollection = TRUSTED_COLLECTIONS.some(
    tc => collection.includes(tc) || name.includes(tc)
  );

  if (isTrustedCollection) {
    nftTelemetry.recordEvent('NFT_AVATAR_ELIGIBLE');
    return {
      trustStatus: 'trusted',
      displayStatus: 'visible',
      ownershipStatus,
      isAvatarEligible: true,
      reasons: ['Verified collection identity'],
      normalizedIdentity
    };
  }

  // 8. Default Unflagged NFT: Classified as 'unknown' (displayed normally, avatar eligible)
  nftTelemetry.recordEvent('NFT_AVATAR_ELIGIBLE');
  return {
    trustStatus: 'unknown',
    displayStatus: 'visible',
    ownershipStatus,
    isAvatarEligible: true,
    reasons: ['Unflagged standard NFT'],
    normalizedIdentity
  };
}

/**
 * Filters a list of NFTs for default wallet display while preserving underlying ownership records.
 */
export function filterNftsForWalletDisplay<T extends NftItemInput>(nfts: T[]): {
  visibleNfts: (T & { trustAssessment: NftTrustAssessment })[];
  hiddenNfts: (T & { trustAssessment: NftTrustAssessment })[];
} {
  const visibleNfts: (T & { trustAssessment: NftTrustAssessment })[] = [];
  const hiddenNfts: (T & { trustAssessment: NftTrustAssessment })[] = [];

  for (const item of nfts) {
    const assessment = evaluateNftTrust(item);
    const enriched = { ...item, trustAssessment: assessment };

    if (assessment.displayStatus === 'visible') {
      visibleNfts.push(enriched);
    } else {
      hiddenNfts.push(enriched);
    }
  }

  return { visibleNfts, hiddenNfts };
}
