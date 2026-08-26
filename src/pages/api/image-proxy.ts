import type { NextApiRequest, NextApiResponse } from 'next';

const IPFS_GATEWAYS = [
  'https://gateway.pinata.cloud/ipfs/',
  'https://ipfs.io/ipfs/',
  'https://cloudflare-ipfs.com/ipfs/',
  'https://4everland.io/ipfs/',
  'https://w3s.link/ipfs/',
  'https://dweb.link/ipfs/',
  'https://nftstorage.link/ipfs/',
];

function extractIpfsPath(rawUrl: string): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('ipfs://')) {
    return rawUrl.replace('ipfs://', '');
  }
  const ipfsMatch = rawUrl.match(/\/ipfs\/([a-zA-Z0-9_\-\.\/]+)/);
  if (ipfsMatch && ipfsMatch[1]) {
    return ipfsMatch[1];
  }
  const cidMatch = rawUrl.match(/(Qm[a-zA-Z0-9]{44}|bafy[a-zA-Z0-9]+)(\/.*)?/);
  if (cidMatch) {
    return `${cidMatch[1]}${cidMatch[2] || ''}`;
  }
  const subDomainMatch = rawUrl.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.[a-zA-Z0-9\.\-]+\/?(.*)/);
  if (subDomainMatch && subDomainMatch[1]) {
    return `${subDomainMatch[1]}/${subDomainMatch[2] || ''}`;
  }
  return null;
}

function isSafeUrl(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Block loopback, cloud metadata, private RFC 1918 / RFC 3927 subnets
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { url } = req.query;

  if (!url || typeof url !== 'string') {
    return res.redirect(302, '/images/chess_3d.jpg');
  }

  const rawUrl = decodeURIComponent(url.trim());

  // Handle data URIs directly
  if (rawUrl.startsWith('data:image/')) {
    const parts = rawUrl.split(',');
    const match = rawUrl.match(/data:(.*?);base64/);
    const contentType = match ? match[1] : 'image/png';
    if (parts[1]) {
      const buffer = Buffer.from(parts[1], 'base64');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.send(buffer);
    }
  }

  // Check if it is an IPFS path or URL
  const ipfsPath = extractIpfsPath(rawUrl);

  const candidateUrls: string[] = [];
  if (ipfsPath) {
    for (const gw of IPFS_GATEWAYS) {
      candidateUrls.push(`${gw}${ipfsPath}`);
    }
  } else if (rawUrl.startsWith('ar://')) {
    candidateUrls.push(`https://arweave.net/${rawUrl.replace('ar://', '')}`);
  } else if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    if (isSafeUrl(rawUrl)) {
      candidateUrls.push(rawUrl);
    }
  }

  for (const targetUrl of candidateUrls) {
    if (!isSafeUrl(targetUrl)) continue;
    try {
      const response = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (response.ok) {
        const contentType = response.headers.get('content-type') || 'image/png';
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        return res.send(buffer);
      }
    } catch (e) {
      // Try next gateway
    }
  }

  // Graceful fallback to local chess art
  return res.redirect(302, '/images/chess_3d.jpg');
}
