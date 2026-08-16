# 📋 Base Sport Fantasy: Production Credentials & Configuration Checklist

This document details every external credential, API key, smart contract address, and wallet requirement needed for production deployment.

---

## 1. Third-Party API Keys & SaaS Accounts

| Service | Environment Variable | Target File | Description | Priority |
|---|---|---|---|:---:|
| **Privy Auth** | `NEXT_PUBLIC_PRIVY_APP_ID` | `.env` & `src/pages/_app.tsx` | Production App ID for social logins (Twitter/X, Farcaster, Email) & embedded wallets. Get at [dashboard.privy.io](https://dashboard.privy.io/). | **High** |
| **OpenSea API** | `OPENSEA_API_KEY` | `backend/.env` | Live multi-chain querying for user NFT holdings and Founder Studio collection imports. Get at [developer.opensea.io](https://developer.opensea.io/). | **Medium** |
| **WalletConnect** | `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | `.env` | QR connection bridge for external mobile wallets (MetaMask, Rainbow, TrustWallet). Get at [cloud.walletconnect.com](https://cloud.walletconnect.com/). | **Medium** |
| **Sentry Monitoring** | `SENTRY_DSN` | `backend/.env` | Application crash and error logging. Get at [sentry.io](https://sentry.io/). | **Optional** |
| **Pinata IPFS** | `PINATA_JWT` | `backend/.env` | Decentralized storage for minted custom pieces and banners. Get at [pinata.cloud](https://pinata.cloud/). | **Optional** |

---

## 2. Web3 Wallets & Onchain Gas Balances

| Wallet / Key | Env Variable | Network | Purpose | Balance Requirement |
|---|---|---|---|---|
| **Platform Referee Oracle** | `PRIVATE_KEY` | Base Sepolia (`84532`) / Base Mainnet (`8453`) | Signs automated smart contract escrow settlements and 1v1 payouts. | Needs ~0.05 ETH for gas. |
| **Contract Deployer** | In-Browser Wallet | Base Sepolia / Base Mainnet | Deploys contracts and configures token addresses. | Needs ETH for contract deployment. |
| **USDC Tokens (Testing)** | In-Browser Wallet | Base Sepolia | Used by players and sponsors to test wagers and prize pools. | Obtainable via [faucet.circle.com](https://faucet.circle.com/). |

---

## 3. Database & Hosting Infrastructure

| Item | Env Variable | Target File | Value / Instructions |
|---|---|---|---|
| **MongoDB Atlas** | `MONGODB_URI` | `backend/.env` | Connection URI for dedicated production cluster from [cloud.mongodb.com](https://cloud.mongodb.com/). |
| **Backend API URL** | `NEXT_PUBLIC_BACKEND_API_URL` | `.env` | Public HTTPS endpoint of your backend (e.g. `https://api.yourdomain.com`). |
| **Frontend Domain** | `NEXT_PUBLIC_APP_URL` | `.env` | Canonical web URL of the frontend miniapp (e.g. `https://app.yourdomain.com`). |

---

## 4. Deployed Smart Contract Addresses

### Base Sepolia Testnet (Chain ID: 84532)
- **Tournament Prize Escrow**: `0x4A591bD5f4bf04f68B84475189Efe4753aC67962`
- **1v1 Wager Escrow (BaseSquadPayment)**: `0x5287BCD4a35F3E174E2c91A151a74BfD9Ef95C4F`
- **Squad NFT Contract**: `0x20AB48008953BaeC4376CC0923cc740ee5252c5c`
- **Circle USDC**: `0x036CbD53842c5426634e7929541eC2318f3dCF7e`

---

## 5. Community Webhooks (Optional)

| Service | Env Variable | Purpose |
|---|---|---|
| **Discord Webhook** | `DISCORD_WEBHOOK_URL` | Posts live match results and tournament winner announcements to Discord channels. |
| **Telegram Bot** | `TELEGRAM_BOT_TOKEN` | Dispatches match notifications and tournament bracket alerts. |
