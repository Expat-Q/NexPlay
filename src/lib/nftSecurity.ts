/**
 * Web3 Anti-Scam & Phishing Shield for Multi-Chain NFT Discovery
 * Multi-layer heuristic engine that filters out airdrop scams, phishing vouchers, drainers, and malicious scripts.
 */

import { WalletNFTItem } from './nftDiscovery';

// Phishing keywords commonly found in airdrop scams & drainer NFTs
const SCAM_PHISHING_KEYWORDS = [
  'claim',
  'voucher',
  'airdrop',
  'reward',
  'bonus',
  'winner',
  'free mint',
  'freemint',
  'gift',
  'visit:',
  'visit ',
  'go to ',
  't.me/',
  'telegram',
  'verify at',
  'connect to claim',
  'claimable',
  'airdrop pass',
  'allocation',
  'refund',
  'whitelist claim',
  'unclaimed',
  'free usdt',
  'free usdc',
  'free eth',
  'pass claim',
  'season2-claim',
  'season 2 claim',
  'official gift',
  'vip pass claim',
  'claim gift',
  'claim reward',
  'claim here',
  'swap voucher',
  'uniswap gift',
  'blur reward',
  'opensea voucher',
];

// Suspicious Top-Level Domains (TLDs) frequently used exclusively for drainers
const SCAM_TLD_REGEX = /\b[a-zA-Z0-9-]+\.(xyz|top|site|vip|icu|cfd|rest|buzz|cc|link|gift|click|tk|ml|ga|cf|gq|work|online|live|space|club|kim|sbs|autos|quest|fun)\b/i;

// Phishing URL patterns embedded in token names or collections
const SCAM_URL_REGEX = /(https?:\/\/|www\.)[^\s/$.?#].[^\s]*/i;

// Malicious script payload triggers in SVG or Data URLs
const MALICIOUS_SCRIPT_REGEX = /<script\b|javascript:|onerror\s*=|onload\s*=|onclick\s*=|eval\(|<iframe|<embed|<object/i;

export interface SecurityScanResult {
  isSpam: boolean;
  riskLevel: 'safe' | 'suspicious' | 'scam';
  reason?: string;
}

/**
 * Evaluates an NFT item for spam, phishing vouchers, wallet drainer URLs, and malicious scripts.
 */
export function inspectNFTForScam(nft: Partial<WalletNFTItem>): SecurityScanResult {
  const name = (nft.name || '').toLowerCase();
  const collection = (nft.collection || '').toLowerCase();
  const description = (nft.description || '').toLowerCase();
  const image = (nft.image || '').toLowerCase();
  const contract = (nft.contract || '').toLowerCase();

  // 1. Curated verified items are always safe
  if (nft.isCurated) {
    return { isSpam: false, riskLevel: 'safe' };
  }

  // 2. Check for Malicious Script Injection in Images / Data URIs / SVGs
  if (nft.image && MALICIOUS_SCRIPT_REGEX.test(nft.image)) {
    return {
      isSpam: true,
      riskLevel: 'scam',
      reason: 'Malicious script payload detected in image resource',
    };
  }

  // 3. Check for URLs embedded in Name or Collection (classic airdrop voucher scam)
  if (SCAM_URL_REGEX.test(name) || SCAM_URL_REGEX.test(collection)) {
    return {
      isSpam: true,
      riskLevel: 'scam',
      reason: 'Phishing domain embedded in token name or collection',
    };
  }

  // 4. Check for Suspicious Phishing TLDs in Name, Collection, or Description
  if (SCAM_TLD_REGEX.test(name) || SCAM_TLD_REGEX.test(collection) || SCAM_TLD_REGEX.test(description)) {
    return {
      isSpam: true,
      riskLevel: 'scam',
      reason: 'Suspicious phishing domain TLD detected in metadata',
    };
  }

  // 5. Keyword Density Analysis for Phishing / Airdrop Scams
  for (const keyword of SCAM_PHISHING_KEYWORDS) {
    if (name.includes(keyword) || collection.includes(keyword)) {
      return {
        isSpam: true,
        riskLevel: 'scam',
        reason: `Flagged scam/airdrop phishing keyword: "${keyword}"`,
      };
    }
  }

  // 6. Suspicious Description Prompts (e.g. "Visit website to claim...")
  if (description.includes('claim') && (description.includes('http') || description.includes('visit') || description.includes('.com') || description.includes('.org'))) {
    return {
      isSpam: true,
      riskLevel: 'suspicious',
      reason: 'Phishing claim call-to-action in token description',
    };
  }

  // 7. Check for Zero-Address or Null Contract
  if (contract === '0x0000000000000000000000000000000000000000') {
    return {
      isSpam: true,
      riskLevel: 'suspicious',
      reason: 'Invalid contract address',
    };
  }

  return { isSpam: false, riskLevel: 'safe' };
}

/**
 * Filters an array of NFTs, removing all detected spam and phishing tokens.
 */
export function filterSafeNFTs(nfts: WalletNFTItem[]): {
  safeNFTs: WalletNFTItem[];
  quarantinedCount: number;
} {
  const safeNFTs: WalletNFTItem[] = [];
  let quarantinedCount = 0;

  for (const nft of nfts) {
    const scan = inspectNFTForScam(nft);
    if (!scan.isSpam) {
      safeNFTs.push(nft);
    } else {
      quarantinedCount++;
    }
  }

  return { safeNFTs, quarantinedCount };
}
