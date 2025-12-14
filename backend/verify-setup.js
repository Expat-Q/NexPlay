#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('Verifying Base Miniapp Backend Setup...\n');

// Check if required directories exist
const requiredDirs = ['src/api', 'src/db', 'src/indexer', 'src/utils'];
const missingDirs = [];

for (const dir of requiredDirs) {
  const fullPath = path.join(__dirname, dir);
  if (!fs.existsSync(fullPath)) {
    missingDirs.push(dir);
  }
}

if (missingDirs.length > 0) {
  console.error('❌ Missing directories:', missingDirs.join(', '));
  process.exit(1);
} else {
  console.log('✅ All required directories present');
}

// Check if required files exist
const requiredFiles = [
  'src/db/schema.sql',
  'src/db/connection.js',
  'src/db/init.js',
  'src/indexer/contractABI.js',
  'src/indexer/index.js',
  'src/api/users.js',
  'src/api/squads.js',
  'src/api/leaderboard.js',
  'src/api/pendingTx.js',
  'src/api/metadata.js',
  'src/utils/ipfs.js',
  'src/utils/monitoring.js',
  '.env',
  'package.json'
];

const missingFiles = [];

for (const file of requiredFiles) {
  const fullPath = path.join(__dirname, file);
  if (!fs.existsSync(fullPath)) {
    missingFiles.push(file);
  }
}

if (missingFiles.length > 0) {
  console.error('❌ Missing files:', missingFiles.join(', '));
  process.exit(1);
} else {
  console.log('✅ All required files present');
}

// Check if required scripts are in package.json
const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
const requiredScripts = ['start', 'dev', 'indexer', 'deploy'];

const missingScripts = [];

for (const script of requiredScripts) {
  if (!packageJson.scripts[script]) {
    missingScripts.push(script);
  }
}

if (missingScripts.length > 0) {
  console.error('❌ Missing scripts in package.json:', missingScripts.join(', '));
  process.exit(1);
} else {
  console.log('✅ All required scripts present in package.json');
}

// Check if required dependencies are installed
const requiredDependencies = ['ethers', 'pg', 'express', 'cors', 'dotenv', 'ipfs-http-client', 'winston'];

const missingDependencies = [];

for (const dep of requiredDependencies) {
  if (!packageJson.dependencies[dep]) {
    missingDependencies.push(dep);
  }
}

if (missingDependencies.length > 0) {
  console.error('❌ Missing dependencies in package.json:', missingDependencies.join(', '));
  process.exit(1);
} else {
  console.log('✅ All required dependencies present in package.json');
}

console.log('\n🎉 Backend setup verification completed successfully!');
console.log('\nNext steps:');
console.log('1. Update the .env file with your configuration');
console.log('2. Initialize the database: npm run deploy');
console.log('3. Start the API server: npm start');
console.log('4. Start the blockchain indexer: npm run indexer');