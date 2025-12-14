# Base Miniapp Backend

This is the backend service for the Base Miniapp that handles:

1. Listening to blockchain events from the SquadNFT contract
2. Storing data in PostgreSQL database
3. Providing REST APIs for the frontend
4. Managing IPFS metadata storage
5. Computing leaderboard rankings

## Setup

1. Install PostgreSQL database (version 12 or higher)
2. Create a database named `base_miniapp`
3. Update the `.env` file with your database credentials
4. Install dependencies: `npm install`
5. Initialize the database: `node src/db/init.js`

## Running the Services

### Start the backend API server:
```bash
npm start
```

### Start the blockchain indexer:
```bash
npm run indexer
```

## Environment Variables

Copy `.env.example` to `.env` and update the values:

- `DATABASE_URL`: PostgreSQL connection string
- `RPC_URL`: Ethereum RPC endpoint (Base Sepolia for testnet)
- `CONTRACT_ADDRESS`: Deployed SquadNFT contract address
- `IPFS_HOST`: IPFS node host
- `IPFS_PORT`: IPFS node port
- `IPFS_PROTOCOL`: IPFS protocol (http/https)

## Database Schema

The database schema is defined in `src/db/schema.sql` and includes tables for:
- Users
- Squads
- Votes
- Pending transactions
- Leaderboard
- Distributions

## Architecture

1. **Blockchain Indexer**: Listens to SquadMinted and SquadVoted events from the contract
2. **Database**: Stores all application data and computed leaderboard
3. **REST API**: Provides endpoints for frontend to query data
4. **IPFS Integration**: Handles metadata storage and retrieval

## Development

For development with auto-restart:
```bash
npm run dev
```