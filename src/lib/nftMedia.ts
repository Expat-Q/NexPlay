import { nftTelemetry } from './nftTelemetry';

/**
 * Canonical Multi-Chain NFT Media Resolver & Multi-Gateway Engine
 * Provides resilient URI normalization, prioritized multi-gateway fallback for IPFS/Arweave,
 * payload validation, nested metadata extraction, and telemetry tracking.
 */

export const NFT_PLACEHOLDER_IMAGE = '/assets/avatar_placeholder.png';

export const IPFS_GATEWAYS = [
  'https://cloudflare-ipfs.com/ipfs/',
  'https://ipfs.io/ipfs/',
  'https://dweb.link/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
];

export const ARWEAVE_GATEWAYS = [
  'https://arweave.net/',
  'https://arweave.dev/',
];

// In-memory cache for resolved image URLs
const MEDIA_CACHE = new Map<string, string>();
const MAX_CACHE_SIZE = 1000;

export function resolveNftImageUrl(rawUrl?: string | null): string {

  if (!rawUrl || typeof rawUrl !== 'string') {
    nftTelemetry.recordEvent('NFT_IMAGE_PLACEHOLDER');
    return NFT_PLACEHOLDER_IMAGE;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    nftTelemetry.recordEvent('NFT_IMAGE_PLACEHOLDER');
    return NFT_PLACEHOLDER_IMAGE;
  }

  // Check cache
  const cached = MEDIA_CACHE.get(trimmed);
  if (cached) {
    return cached;
  }

  // 1. Data URLs & Local Asset Paths
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('/') || trimmed.startsWith('./')) {
    // Validate that data URL is actually an image and not HTML
    if (trimmed.startsWith('data:') && !trimmed.startsWith('data:image/')) {
      nftTelemetry.recordEvent('NFT_IMAGE_INVALID_CONTENT_TYPE');
      nftTelemetry.recordEvent('NFT_IMAGE_PLACEHOLDER');
      return NFT_PLACEHOLDER_IMAGE;
    }
    nftTelemetry.recordEvent('NFT_IMAGE_SUCCESS');
    cacheResult(trimmed, trimmed);
    return trimmed;
  }

  // 2. IPFS Schemes (ipfs://<cid> or ipfs://ipfs/<cid>)
  if (trimmed.startsWith('ipfs://')) {
    const cleanCid = trimmed.replace(/^ipfs:\/\/ipfs\//, '').replace(/^ipfs:\/\//, '');
    const resolved = `${IPFS_GATEWAYS[0]}${cleanCid}`;
    nftTelemetry.recordEvent('NFT_GATEWAY_SUCCESS');
    nftTelemetry.recordEvent('NFT_IMAGE_SUCCESS');
    cacheResult(trimmed, resolved);
    return resolved;
  }

  // 3. Embedded /ipfs/ paths
  if (trimmed.includes('/ipfs/')) {
    const ipfsMatch = trimmed.match(/\/ipfs\/([a-zA-Z0-9_\-\.\/]+)/);
    if (ipfsMatch && ipfsMatch[1]) {
      const resolved = `${IPFS_GATEWAYS[0]}${ipfsMatch[1]}`;
      nftTelemetry.recordEvent('NFT_GATEWAY_SUCCESS');
      nftTelemetry.recordEvent('NFT_IMAGE_SUCCESS');
      cacheResult(trimmed, resolved);
      return resolved;
    }
  }

  // 4. Raw IPFS CIDs (Qm... or bafy...)
  if (trimmed.startsWith('Qm') || trimmed.startsWith('bafy') || trimmed.startsWith('bafk')) {
    const resolved = `${IPFS_GATEWAYS[0]}${trimmed}`;
    nftTelemetry.recordEvent('NFT_GATEWAY_SUCCESS');
    nftTelemetry.recordEvent('NFT_IMAGE_SUCCESS');
    cacheResult(trimmed, resolved);
    return resolved;
  }

  // 5. Arweave Schemes (ar://<txId>)
  if (trimmed.startsWith('ar://')) {
    const arId = trimmed.replace('ar://', '');
    const resolved = `${ARWEAVE_GATEWAYS[0]}${arId}`;
    nftTelemetry.recordEvent('NFT_GATEWAY_SUCCESS');
    nftTelemetry.recordEvent('NFT_IMAGE_SUCCESS');
    cacheResult(trimmed, resolved);
    return resolved;
  }

  // 6. Standard HTTP / HTTPS URLs
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    nftTelemetry.recordEvent('NFT_IMAGE_SUCCESS');
    cacheResult(trimmed, trimmed);
    return trimmed;
  }

  nftTelemetry.recordEvent('NFT_IMAGE_FAILURE');
  nftTelemetry.recordEvent('NFT_IMAGE_PLACEHOLDER');
  return NFT_PLACEHOLDER_IMAGE;
}

export const getNftProxyImageUrl = resolveNftImageUrl;

/**
 * Returns prioritized list of gateway URLs for a given IPFS CID.
 */
export function getPrioritizedIpfsGateways(rawUrl: string): string[] {
  if (!rawUrl) return [NFT_PLACEHOLDER_IMAGE];
  const cleanCid = rawUrl.replace(/^ipfs:\/\/ipfs\//, '').replace(/^ipfs:\/\//, '').replace(/^\/ipfs\//, '');
  return IPFS_GATEWAYS.map(gw => `${gw}${cleanCid}`);
}

/**
 * Returns fallback gateway for IPFS retry.
 */
export function getFallbackIpfsGatewayUrl(rawUrl: string, gatewayIndex: number = 1): string {
  if (!rawUrl) return NFT_PLACEHOLDER_IMAGE;
  const cleanCid = rawUrl.replace(/^ipfs:\/\/ipfs\//, '').replace(/^ipfs:\/\//, '').replace(/^\/ipfs\//, '');
  const gw = IPFS_GATEWAYS[gatewayIndex % IPFS_GATEWAYS.length];
  return `${gw}${cleanCid}`;
}

/**
 * Validates whether an image payload or content-type is a renderable image and not HTML / JSON.
 */
export function validateMediaContent(contentOrType: string): { isValid: boolean; contentType?: string; isHtmlOrJson: boolean } {
  const lower = (contentOrType || '').toLowerCase().trim();

  // Rejection check for HTML / JSON error pages
  if (
    lower.includes('text/html') ||
    lower.includes('<!doctype html') ||
    lower.includes('<html') ||
    lower.includes('application/json') ||
    lower.startsWith('{') && lower.endsWith('}')
  ) {
    return { isValid: false, contentType: lower, isHtmlOrJson: true };
  }

  // Accepted image types
  if (
    lower.includes('image/') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.gif') ||
    lower.startsWith('data:image/')
  ) {
    return { isValid: true, contentType: lower, isHtmlOrJson: false };
  }

  return { isValid: true, contentType: 'unknown', isHtmlOrJson: false };
}

/**
 * Safely extracts standard media fields from varied NFT metadata JSON objects.
 */
export function extractMetadataMedia(metadata: any): {
  imageUrl: string | null;
  animationUrl: string | null;
  isRenderableImage: boolean;
} {
  if (!metadata || typeof metadata !== 'object') {
    nftTelemetry.recordEvent('NFT_METADATA_FAILURE');
    return { imageUrl: null, animationUrl: null, isRenderableImage: false };
  }

  nftTelemetry.recordEvent('NFT_METADATA_SUCCESS');

  const rawImage =
    metadata.image ||
    metadata.image_url ||
    metadata.imageUrl ||
    metadata.display_image_url ||
    metadata.artifactUri ||
    metadata.displayUri;

  const rawAnimation =
    metadata.animation_url ||
    metadata.animationUrl ||
    metadata.video ||
    metadata.media;

  const imageUrl = rawImage ? resolveNftImageUrl(rawImage) : null;
  const animationUrl = rawAnimation ? resolveNftImageUrl(rawAnimation) : null;
  const isRenderableImage = !!imageUrl && imageUrl !== NFT_PLACEHOLDER_IMAGE;

  return {
    imageUrl,
    animationUrl,
    isRenderableImage
  };
}

function cacheResult(key: string, val: string): void {
  if (MEDIA_CACHE.size >= MAX_CACHE_SIZE) {
    const firstKey = MEDIA_CACHE.keys().next().value;
    if (firstKey) MEDIA_CACHE.delete(firstKey);
  }
  MEDIA_CACHE.set(key, val);
}
