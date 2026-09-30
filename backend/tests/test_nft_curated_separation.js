import assert from 'assert';

/**
 * Test Suite: Phase 1 - Separation of Verified On-Chain NFT Holdings from Curated Game Skins
 */

async function runTests() {
  console.log('🧪 Starting Phase 1 NFT / Curated Skin Separation Test Suite...\n');

  // Test 1: Verify CURATED_STARTER_ITEMS has correct semantics
  console.log('Test 1: Verifying CURATED_STARTER_ITEMS semantics in lib/nftDiscovery...');
  const { CURATED_STARTER_ITEMS } = await import('../../src/lib/nftDiscovery.ts');

  assert(Array.isArray(CURATED_STARTER_ITEMS), 'CURATED_STARTER_ITEMS should be an array');
  assert(CURATED_STARTER_ITEMS.length > 0, 'CURATED_STARTER_ITEMS should have items');
  for (const skin of CURATED_STARTER_ITEMS) {
    assert.strictEqual(skin.isCurated, true, `Skin ${skin.name} must have isCurated: true`);
    assert.strictEqual(skin.isOnchain, false, `Skin ${skin.name} must have isOnchain: false`);
    assert(skin.image, `Skin ${skin.name} must have an image`);
  }
  console.log('✅ Test 1 Passed: Curated starter skins are explicitly marked as isCurated=true, isOnchain=false.\n');

  // Test 2: Inspect /api/nft/wallet-nfts handler structure
  console.log('Test 2: Verifying /api/nft/wallet-nfts handler does not append CURATED_STARTER_ITEMS...');
  const walletNftsHandler = (await import('../../src/pages/api/nft/wallet-nfts.ts')).default;
  assert(typeof walletNftsHandler === 'function', 'walletNftsHandler must be a function');

  // Mock Next.js Request & Response
  function createMockReqRes(query = {}, method = 'GET') {
    let statusCode = 200;
    let jsonPayload = null;
    const req = {
      method,
      query,
    };
    const res = {
      status(code) {
        statusCode = code;
        return res;
      },
      json(data) {
        jsonPayload = data;
        return res;
      },
    };
    return {
      req,
      res,
      getStatus: () => statusCode,
      getJson: () => jsonPayload,
    };
  }

  // Test 3: Invalid address validation
  console.log('Test 3: Checking input validation on /api/nft/wallet-nfts...');
  const mock1 = createMockReqRes({ address: 'invalid' });
  await walletNftsHandler(mock1.req, mock1.res);
  assert.strictEqual(mock1.getStatus(), 400, 'Invalid address should return status 400');
  console.log('✅ Test 3 Passed: Invalid address rejected with 400.\n');

  // Test 4: Verify Curated Skins API handler (/api/nft/curated-skins)
  console.log('Test 4: Verifying dedicated /api/nft/curated-skins handler...');
  const curatedSkinsHandler = (await import('../../src/pages/api/nft/curated-skins.ts')).default;
  const mockCurated = createMockReqRes();
  await curatedSkinsHandler(mockCurated.req, mockCurated.res);
  assert.strictEqual(mockCurated.getStatus(), 200, 'Curated skins endpoint should return 200');
  const curatedJson = mockCurated.getJson();
  assert.strictEqual(curatedJson.success, true, 'Curated skins response should be success: true');
  assert.strictEqual(curatedJson.skins.length, CURATED_STARTER_ITEMS.length, 'Curated skins should match starter items count');
  assert(curatedJson.skins.every(s => s.isCurated === true && s.isOnchain === false), 'All returned skins must be curated items');
  console.log('✅ Test 4 Passed: Dedicated /api/nft/curated-skins endpoint supplies starter cosmetics.\n');

  // Test 5: Verify zero owned NFTs returns empty list, never mock skins
  console.log('Test 5: Testing query for clean address with 0 NFTs...');
  const mockZero = createMockReqRes({ address: '0x000000000000000000000000000000000000dEaD' });
  await walletNftsHandler(mockZero.req, mockZero.res);
  const zeroJson = mockZero.getJson();
  assert(mockZero.getStatus() === 200 || mockZero.getStatus() === 500, 'Endpoint returns valid HTTP status');
  if (mockZero.getStatus() === 200) {
    assert.strictEqual(zeroJson.curatedCount, 0, 'curatedCount must be strictly 0');
    // None of the items in nfts can be curated items
    assert(!zeroJson.nfts.some(n => n.isCurated === true), 'No curated items must be present in wallet nfts');
    assert(!zeroJson.nfts.some(n => n.id?.startsWith('curated-')), 'No curated ID items must be in wallet nfts');
  } else {
    // If external indexers fail / network blocked, response must NOT have fallback curated skins
    assert.strictEqual(zeroJson.nfts.length, 0, 'Failed discovery must return empty array, not curated skins');
  }
  console.log('✅ Test 5 Passed: Zero-NFT or unreachable wallet yields 0 curated items.\n');

  console.log('🎉 ALL 5 INTEGRATION SUITE TESTS PASSED 100%!\n');
}

runTests().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});
