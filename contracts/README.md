# Smart Contracts for Base Squad App

This directory contains the smart contracts for the Base Squad application.

## Contracts

### SquadNFT.sol
An ERC-721 NFT contract for minting sports squads as NFTs. Key features:
- Mint squads as NFTs for 0.05 ETH
- Vote for squads by sending ETH
- Track squad information (name, sport, formation, players)
- Owner can withdraw collected ETH

## Deployment

### Prerequisites
1. Add your private key to the `.env` file:
   ```
   PRIVATE_KEY=your_private_key_here
   ```

2. Compile the contracts:
   ```bash
   npx hardhat compile
   ```

### Deploy to Base Sepolia (Testnet)
```bash
npx ts-node deploy-sepolia.ts
```

### Deploy to Base Mainnet
```bash
npx ts-node deploy-mainnet.ts
```

## Contract Verification

After deployment, you can verify the contract on BaseScan:

For Sepolia:
```bash
npx hardhat verify --network baseSepolia <contract_address>
```

For Mainnet:
```bash
npx hardhat verify --network base <contract_address>
```

## Environment Variables

The deployment scripts will automatically update your `.env` file with the contract addresses:
- `NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA`
- `NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET`

## Integration with Frontend

The frontend integrates with these contracts through:
- `src/contracts/squadNFT.ts` - Contract interaction helpers
- `src/pages/create/review.tsx` - Minting functionality
- `src/pages/leaderboard.tsx` - Voting functionality

## Contract Functions

### Write Functions
- `mintSquad()` - Mint a new squad NFT (0.05 ETH)
- `voteForSquad()` - Vote for a squad (0.05 ETH)
- `withdraw()` - Owner withdraws contract balance

### Read Functions
- `getSquad()` - Get squad details by token ID
- `getOwnerSquads()` - Get all squads owned by an address
- `totalSupply()` - Get total number of squads minted