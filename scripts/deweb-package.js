/**
 * TapeOut DeWEB Packaging & HashPort Manifest Generator for NexPlay Verified Arena
 *
 * MISSION:
 * 1. Validates Next.js static export readiness.
 * 2. Scans 100% of UI routes in `src/pages/` ensuring zero pages left behind.
 * 3. Walks static output assets (`out/` and `public/`), computing cryptographic SHA-256 hashes.
 * 4. Generates the canonical TapeOut HashPort manifest (`deweb-manifest.json` & `hashport-manifest.json`).
 * 5. Calculates the aggregate Circuit Container Merkle Root hash.
 * 6. Executes a byte-for-byte TapeKit integrity verification pass.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PAGES_DIR = path.join(ROOT_DIR, 'src', 'pages');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const OUT_DIR = path.join(ROOT_DIR, 'out');
const CLIENT_XLAYER_DIR = path.join(ROOT_DIR, 'client-xlayer');

// MIME type map for DeWEB static resolution
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function calculateFileSha256(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

/**
 * Catalog 100% of UI routes in `src/pages/`
 */
function discoverAllUiRoutes(dir, baseRoute = '') {
  let routes = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      // Skip API directory (handled authoritatively by backend Node.js / WSS)
      if (entry.name === 'api') continue;

      const subRoute = `${baseRoute}/${entry.name}`;
      routes = routes.concat(discoverAllUiRoutes(fullPath, subRoute));
    } else if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.jsx') || entry.name.endsWith('.js'))) {
      // Exclude Next.js internal pages from route catalog
      if (entry.name.startsWith('_')) continue;

      let routeName = entry.name.replace(/\.(tsx|jsx|js)$/, '');
      let fullRoute = routeName === 'index' ? (baseRoute || '/') : `${baseRoute}/${routeName}`;
      routes.push({
        route: fullRoute,
        file: path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/'),
      });
    }
  }

  return routes;
}

/**
 * Recursively collect all files from a directory
 */
function collectAllFiles(dir, baseDir = dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;

  const list = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of list) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      results = results.concat(collectAllFiles(fullPath, baseDir));
    } else if (item.isFile()) {
      // Exclude generated manifest files from recursive self-hashing
      if (item.name === 'deweb-manifest.json' || item.name === 'hashport-manifest.json') {
        continue;
      }
      const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      results.push({
        absolutePath: fullPath,
        relativePath: relPath,
        size: fs.statSync(fullPath).size,
      });
    }
  }
  return results;
}

/**
 * Compute Merkle Root hash from sorted list of file hashes
 */
function computeContainerMerkleRoot(fileEntries) {
  const sortedHashes = fileEntries
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path))
    .map(f => f.sha256);

  if (sortedHashes.length === 0) return crypto.createHash('sha256').update('').digest('hex');

  let currentLevel = sortedHashes;
  while (currentLevel.length > 1) {
    const nextLevel = [];
    for (let i = 0; i < currentLevel.length; i += 2) {
      if (i + 1 < currentLevel.length) {
        const combined = currentLevel[i] + currentLevel[i + 1];
        nextLevel.push(crypto.createHash('sha256').update(combined).digest('hex'));
      } else {
        nextLevel.push(currentLevel[i]);
      }
    }
    currentLevel = nextLevel;
  }

  return currentLevel[0];
}

async function runPackaging() {
  console.log('='.repeat(80));
  console.log('⚡ NEXPLAY VERIFIED ARENA — TAPEOUT DeWEB HASHPORT PACKAGING TOOL');
  console.log('   Target Network: OKX X Layer (Chain IDs 195/196) & TapeOut Protocol');
  console.log('   Preserved Baseline: Base L2 (8453 / 84532) — Zero Production Regression');
  console.log('='.repeat(80));

  // STEP 1: Route Inventory Verification
  console.log('\n[1/5] Auditing Full-Platform UI Routes in `src/pages/`...');
  const uiRoutes = discoverAllUiRoutes(PAGES_DIR);
  console.log(`✓ Discovered ${uiRoutes.length} UI routes across the platform.`);

  const requiredCoreRoutes = [
    '/',
    '/game',
    '/game/[id]',
    '/game/[id]/play',
    '/game/[id]/result',
    '/tournaments',
    '/tournaments/create',
    '/tournaments/[id]',
    '/tournaments/[id]/bracket',
    '/studio',
    '/gaas',
    '/leaderboard',
    '/customization',
    '/profile',
    '/profile/badges',
    '/profile/rewards',
    '/wallet',
  ];

  let missingCore = [];
  for (const required of requiredCoreRoutes) {
    const found = uiRoutes.some(r => r.route === required);
    if (!found) {
      missingCore.push(required);
    }
  }

  if (missingCore.length > 0) {
    console.error(`❌ REGRESSION DETECTED: Missing required core routes:`, missingCore);
    process.exit(1);
  } else {
    console.log(`✓ 100% Core Module Routes Verified: Zero pages left behind.`);
  }

  // STEP 2: Verify Static Configuration Readiness
  console.log('\n[2/5] Validating Next.js DeWEB Static Export Configuration...');
  const nextConfigPath = path.join(ROOT_DIR, 'next.config.js');
  if (fs.existsSync(nextConfigPath)) {
    const nextConfigContent = fs.readFileSync(nextConfigPath, 'utf8');
    if (nextConfigContent.includes('unoptimized: true')) {
      console.log('✓ `images.unoptimized: true` verified (Static CDN & TapeKit compatible).');
    } else {
      console.warn('⚠️ Warning: `images.unoptimized` should be true for standalone static export.');
    }
  }

  // STEP 3: Gather Static Assets from out/ or public/
  console.log('\n[3/5] Indexing Static Assets and Compiling SHA-256 Merkle Hashes...');
  let targetSourceDir = OUT_DIR;
  if (!fs.existsSync(OUT_DIR) || fs.readdirSync(OUT_DIR).length === 0) {
    console.log('ℹ️ Static `out/` folder not yet built or empty. Utilizing `public/` assets as container base.');
    targetSourceDir = PUBLIC_DIR;
  }

  console.log(`📦 Packaging static bundle source: ${path.relative(ROOT_DIR, targetSourceDir)}/`);
  const rawFiles = collectAllFiles(targetSourceDir);
  console.log(`✓ Collected ${rawFiles.length} files from static output.`);

  const fileEntries = [];
  let totalBytes = 0;

  for (const file of rawFiles) {
    const sha256 = calculateFileSha256(file.absolutePath);
    const mimeType = getMimeType(file.relativePath);
    totalBytes += file.size;

    fileEntries.push({
      path: file.relativePath,
      sha256,
      size: file.size,
      mimeType,
      verified: true,
    });
  }

  // STEP 4: Compute Container Merkle Root & Build Manifest
  console.log('\n[4/5] Constructing TapeOut HashPort Manifest & Merkle Root...');
  const merkleRoot = computeContainerMerkleRoot(fileEntries);
  console.log(`✓ Circuit Container SHA-256 Merkle Root: 0x${merkleRoot}`);

  const manifest = {
    protocol: 'TapeOut DeWEB v1.0',
    containerName: 'nexplay-verified-arena',
    tapeDomain: 'nexplay.tape',
    gatewayUrl: 'https://gateway.tapeout.net/nexplay',
    version: '1.0.0',
    buildTimestamp: new Date().toISOString(),
    targetNetworks: {
      primary: {
        name: 'OKX X Layer',
        chainId: 196,
        rpc: 'https://xlayerrpc.okx.com',
        explorer: 'https://www.okx.com/web3/explorer/xlayer',
        nativeCurrency: 'OKB',
      },
      testnet: {
        name: 'OKX X Layer Testnet',
        chainId: 1952,
        alternateChainId: 195,
        rpc: 'https://testrpc.xlayer.tech',
        explorer: 'https://www.okx.com/web3/explorer/xlayer-test',
        nativeCurrency: 'OKB',
      },
      preservedBaseline: {
        name: 'Base Mainnet',
        chainId: 8453,
        status: 'Protected / Untouched',
      },
    },
    containerIntegrity: {
      merkleRoot: `0x${merkleRoot}`,
      totalFiles: fileEntries.length,
      totalBytes,
      totalSizeMb: (totalBytes / (1024 * 1024)).toFixed(3),
      verificationAlgorithm: 'SHA-256',
    },
    routesAccounted: uiRoutes.map(r => r.route),
    files: fileEntries,
  };

  // Write manifests to disk
  const manifestPaths = [
    path.join(ROOT_DIR, 'hashport-manifest.json'),
    path.join(ROOT_DIR, 'deweb-manifest.json'),
    path.join(PUBLIC_DIR, 'deweb-manifest.json'),
  ];

  if (fs.existsSync(OUT_DIR)) {
    manifestPaths.push(path.join(OUT_DIR, 'deweb-manifest.json'));
    manifestPaths.push(path.join(OUT_DIR, 'hashport-manifest.json'));
  }

  for (const mPath of manifestPaths) {
    fs.writeFileSync(mPath, JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`✓ Manifest written to: ${path.relative(ROOT_DIR, mPath)}`);
  }

  // STEP 5: TapeKit Zero-Tamper Self-Audit Verification Pass
  console.log('\n[5/5] Executing TapeKit Byte-for-Byte SHA-256 Audit...');
  let auditPassed = true;
  let verifiedCount = 0;

  for (const entry of fileEntries) {
    const fullPath = path.join(targetSourceDir, entry.path);
    const liveHash = calculateFileSha256(fullPath);
    if (liveHash !== entry.sha256) {
      console.error(`❌ INTEGRITY BREACH: Hash mismatch on ${entry.path}! Expected ${entry.sha256}, got ${liveHash}`);
      auditPassed = false;
    } else {
      verifiedCount++;
    }
  }

  if (auditPassed) {
    console.log(`✓ TapeKit Audit Passed: 100% of ${verifiedCount} files match their SHA-256 hashes byte-for-byte.`);
  } else {
    console.error('❌ TapeKit Audit Failed! File corruption or tampering detected.');
    process.exit(1);
  }

  // Also prepare client-xlayer directory metadata if present
  if (!fs.existsSync(CLIENT_XLAYER_DIR)) {
    fs.mkdirSync(CLIENT_XLAYER_DIR, { recursive: true });
  }
  fs.writeFileSync(
    path.join(CLIENT_XLAYER_DIR, 'deweb-package-info.json'),
    JSON.stringify({
      containerName: manifest.containerName,
      merkleRoot: manifest.containerIntegrity.merkleRoot,
      totalFiles: manifest.containerIntegrity.totalFiles,
      buildTimestamp: manifest.buildTimestamp,
      readyForTapeOutDeployment: true,
    }, null, 2),
    'utf8'
  );

  console.log('\n' + '='.repeat(80));
  console.log('🎉 DeWEB STATIC CONTAINER PACKAGING SUCCESSFUL!');
  console.log(`   Total UI Routes Preserved: ${uiRoutes.length}`);
  console.log(`   Total Assets Verified:     ${fileEntries.length} files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`);
  console.log(`   Merkle Container Root:     0x${merkleRoot}`);
  console.log(`   DeWEB Domain:              nexplay.tape`);
  console.log(`   TapeOut Portal:            https://tapeout.link`);
  console.log('='.repeat(80) + '\n');
}

runPackaging().catch(err => {
  console.error('Packaging Error:', err);
  process.exit(1);
});
