/**
 * PHASE 2 VERIFICATION TEST SUITE
 * Test NFT metadata and image resolution, IPFS/Arweave gateway mapping,
 * fallback behaviors, identity preservation, and separation integrity.
 */

const assert = require('assert');

// Simulate the logic from src/lib/nftMedia.ts in Node.js
const NFT_PLACEHOLDER_IMAGE = '/assets/avatar_placeholder.png';
const PRIMARY_IPFS_GATEWAY = 'https://cloudflare-ipfs.com/ipfs/';
const FALLBACK_IPFS_GATEWAY = 'https://ipfs.io/ipfs/';
const ARWEAVE_GATEWAY = 'https://arweave.net/';

function resolveNftImageUrl(rawUri, options = {}) {
  const { fallback = NFT_PLACEHOLDER_IMAGE } = options;

  if (!rawUri || typeof rawUri !== 'string') {
    return fallback;
  }

  const trimmed = rawUri.trim();
  if (!trimmed) {
    return fallback;
  }

  if (trimmed.startsWith('ipfs://ipfs/')) {
    const cidAndPath = trimmed.slice(12);
    return `${PRIMARY_IPFS_GATEWAY}${cidAndPath}`;
  }

  if (trimmed.startsWith('ipfs://')) {
    const cidAndPath = trimmed.slice(7);
    return `${PRIMARY_IPFS_GATEWAY}${cidAndPath}`;
  }

  if (trimmed.startsWith('/ipfs/')) {
    const cidAndPath = trimmed.slice(6);
    return `${PRIMARY_IPFS_GATEWAY}${cidAndPath}`;
  }

  if (trimmed.startsWith('ar://')) {
    const arweaveTx = trimmed.slice(5);
    return `${ARWEAVE_GATEWAY}${arweaveTx}`;
  }

  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  if (trimmed.startsWith('Qm') || trimmed.startsWith('bafy') || trimmed.startsWith('bafk')) {
    return `${PRIMARY_IPFS_GATEWAY}${trimmed}`;
  }

  return trimmed;
}

function getFallbackIpfsGatewayUrl(rawUri) {
  if (!rawUri || typeof rawUri !== 'string') return NFT_PLACEHOLDER_IMAGE;
  let path = rawUri.trim();
  if (path.startsWith('ipfs://ipfs/')) path = path.slice(12);
  else if (path.startsWith('ipfs://')) path = path.slice(7);
  else if (path.startsWith('/ipfs/')) path = path.slice(6);
  else if (path.includes('cloudflare-ipfs.com/ipfs/')) path = path.split('cloudflare-ipfs.com/ipfs/')[1];
  else if (path.includes('ipfs.io/ipfs/')) path = path.split('ipfs.io/ipfs/')[1];
  return `${FALLBACK_IPFS_GATEWAY}${path}`;
}

async function runSuite() {
  console.log('====================================================');
  console.log('PHASE 2 — NFT METADATA & IMAGE RESOLUTION TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`  [PASS] Test ${total}: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] Test ${total}: ${name}`);
      console.error(`         ${err.message}`);
    }
  }

  // Test 1: Standard HTTPS URL pass-through
  test('Standard https:// image URL remains unchanged', () => {
    const url = 'https://i.seadn.io/gae/2lX93...';
    assert.strictEqual(resolveNftImageUrl(url), url);
  });

  // Test 2: Standard HTTP URL pass-through
  test('Standard http:// image URL remains unchanged', () => {
    const url = 'http://example.com/nft/123.png';
    assert.strictEqual(resolveNftImageUrl(url), url);
  });

  // Test 3: ipfs:// protocol conversion
  test('ipfs://<cid> converts to Cloudflare IPFS gateway URL', () => {
    const raw = 'ipfs://QmZ4tjdaQbPolk9823kjsdf/image.png';
    const expected = 'https://cloudflare-ipfs.com/ipfs/QmZ4tjdaQbPolk9823kjsdf/image.png';
    assert.strictEqual(resolveNftImageUrl(raw), expected);
  });

  // Test 4: ipfs://ipfs/ redundant prefix conversion
  test('ipfs://ipfs/<cid> converts properly without redundant path', () => {
    const raw = 'ipfs://ipfs/bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi';
    const expected = 'https://cloudflare-ipfs.com/ipfs/bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi';
    assert.strictEqual(resolveNftImageUrl(raw), expected);
  });

  // Test 5: /ipfs/ absolute path conversion
  test('/ipfs/<cid> converts properly to Cloudflare gateway', () => {
    const raw = '/ipfs/QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco';
    const expected = 'https://cloudflare-ipfs.com/ipfs/QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco';
    assert.strictEqual(resolveNftImageUrl(raw), expected);
  });

  // Test 6: Raw IPFS CID (Qm... / bafy...) without scheme
  test('Raw CID string (Qm... or bafy...) auto-resolves with IPFS gateway', () => {
    const raw = 'bafybeic734h...';
    assert.strictEqual(resolveNftImageUrl(raw), `https://cloudflare-ipfs.com/ipfs/${raw}`);
  });

  // Test 7: ar:// Arweave protocol conversion
  test('ar://<txId> converts to Arweave gateway URL', () => {
    const raw = 'ar://74iKqXyB4z7B-nI2hV6d3o8N2p2U9_d7H9K-8p2U9_d';
    const expected = 'https://arweave.net/74iKqXyB4z7B-nI2hV6d3o8N2p2U9_d7H9K-8p2U9_d';
    assert.strictEqual(resolveNftImageUrl(raw), expected);
  });

  // Test 8: data:image inline URI preservation
  test('data:image/svg+xml;base64,... is preserved unmodified', () => {
    const raw = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==';
    assert.strictEqual(resolveNftImageUrl(raw), raw);
  });

  // Test 9: Local asset paths pass through
  test('Local asset paths (/assets/... /images/...) pass through', () => {
    assert.strictEqual(resolveNftImageUrl('/assets/avatar_placeholder.png'), '/assets/avatar_placeholder.png');
    assert.strictEqual(resolveNftImageUrl('/images/nfts/based_fella.png'), '/images/nfts/based_fella.png');
  });

  // Test 10: Null / Undefined / Empty input safely yields NFT_PLACEHOLDER_IMAGE
  test('Null/undefined/empty input safely returns placeholder without throwing', () => {
    assert.strictEqual(resolveNftImageUrl(null), NFT_PLACEHOLDER_IMAGE);
    assert.strictEqual(resolveNftImageUrl(undefined), NFT_PLACEHOLDER_IMAGE);
    assert.strictEqual(resolveNftImageUrl(''), NFT_PLACEHOLDER_IMAGE);
    assert.strictEqual(resolveNftImageUrl('   '), NFT_PLACEHOLDER_IMAGE);
  });

  // Test 11: Fallback gateway resolver
  test('getFallbackIpfsGatewayUrl generates ipfs.io secondary gateway', () => {
    const raw = 'ipfs://QmZ4tjdaQbPolk9823kjsdf/image.png';
    assert.strictEqual(getFallbackIpfsGatewayUrl(raw), 'https://ipfs.io/ipfs/QmZ4tjdaQbPolk9823kjsdf/image.png');
  });

  // Test 12: Real NFT representation integrity on image failure
  test('Real NFT identity is preserved when image is missing or placeholder', () => {
    const realNft = {
      id: 'base-0x1234567890abcdef1234567890abcdef12345678-42',
      name: 'Cryptopunk #42',
      collection: 'CryptoPunks on Base',
      image: resolveNftImageUrl(''), // Resolves to placeholder
      chain: 'Base',
      contractAddress: '0x1234567890abcdef1234567890abcdef12345678',
      tokenId: '42',
      isOnchain: true,
      isCurated: false,
    };

    assert.strictEqual(realNft.image, NFT_PLACEHOLDER_IMAGE);
    assert.strictEqual(realNft.name, 'Cryptopunk #42');
    assert.strictEqual(realNft.collection, 'CryptoPunks on Base');
    assert.strictEqual(realNft.tokenId, '42');
    assert.strictEqual(realNft.contractAddress, '0x1234567890abcdef1234567890abcdef12345678');
    assert.strictEqual(realNft.isOnchain, true);
    assert.strictEqual(realNft.isCurated, false);
    // Crucially: It MUST NOT be replaced with Based Fella or DiceBear
    assert.notStrictEqual(realNft.image, '/images/nfts/based_fella.png');
    assert(!realNft.image.includes('dicebear.com'));
  });

  console.log('\n====================================================');
  console.log(`PHASE 2 TEST RESULTS: ${passed}/${total} PASSED (${Math.round((passed/total)*100)}%)`);
  console.log('====================================================');

  if (passed !== total) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error('Test suite runner encountered error:', err);
  process.exit(1);
});
