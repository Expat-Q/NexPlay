#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Starting backend deployment...');

try {
  // Check if we're in the backend directory
  const backendDir = path.resolve(__dirname);
  console.log(`Working in directory: ${backendDir}`);
  
  // Check if node_modules exists
  const nodeModulesExists = fs.existsSync(path.join(backendDir, 'node_modules'));
  if (!nodeModulesExists) {
    console.log('Installing dependencies...');
    execSync('npm install', { stdio: 'inherit' });
  } else {
    console.log('Dependencies already installed');
  }
  
  // Check if .env file exists
  const envExists = fs.existsSync(path.join(backendDir, '.env'));
  if (!envExists) {
    console.log('Creating .env file from example...');
    fs.copyFileSync(
      path.join(backendDir, '.env.example'),
      path.join(backendDir, '.env')
    );
    console.log('Please update the .env file with your configuration values');
  } else {
    console.log('.env file already exists');
  }
  
  // Initialize database
  console.log('Initializing database...');
  execSync('node src/db/init.js', { stdio: 'inherit' });
  
  console.log('\nDeployment completed successfully!');
  console.log('\nNext steps:');
  console.log('1. Update the .env file with your database credentials and other configuration');
  console.log('2. Start the backend server: npm start');
  console.log('3. Start the blockchain indexer: npm run indexer');
  console.log('4. Ensure your PostgreSQL database is running');
  console.log('5. Ensure IPFS node is running (if using IPFS)');
  
} catch (error) {
  console.error('Deployment failed:', error.message);
  process.exit(1);
}