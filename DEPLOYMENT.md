# Deployment Guide

This project requires a split deployment strategy due to the backend's need for persistent processes (Blockchain Indexer, WebSocket listeners).

## Architecture
- **Backend**: Deployed to **Render** (Web Service). Runs Express API + Background Indexer.
- **Frontend**: Deployed to **Vercel** (Standard Next.js). Connects to the Render Backend.

---

## Part 1: Backend Deployment (Render)

1.  **Push your code** to GitHub (Use the `main` branch).
2.  Go to [Render Dashboard](https://dashboard.render.com/).
3.  Click **New +** -> **Web Service**.
4.  Connect your repository.
5.  **Configure Service**:
    *   **Root Directory**: `backend` (Important!)
    *   **Runtime**: `Node`
    *   **Branch**: `main`
    *   **Build Command**: `npm install`
    *   **Start Command**: `bash startup.sh` (or `npm start`)
    *   **Plan**: Free (or Starter if you need 24/7 uptime - Free spins down on inactivity).
6.  **Environment Variables**:
    Add the variables from your local `.env`. Key ones include:
    *   `MONGODB_URI`: Your MongoDB connection string.
    *   `RPC_URL`: RPC URL for the blockchain (e.g., Alchemy/Infura).
    *   `CONTRACT_ADDRESS`: The address of your smart contract.
    *   `PRIVATE_KEY`: (If needed by backend for transactions).
7.  **Deploy**.
8.  **Copy URL**: Once live, copy your backend URL (e.g., `https://base-miniapp-backend.onrender.com`).

---

## Part 2: Frontend Deployment (Vercel)

1.  Go to [Vercel Dashboard](https://vercel.com/dashboard).
2.  **Add New...** -> **Project**.
3.  Import the **SAME** repository.
4.  **Configure Project**:
    *   **Root Directory**: `./` (Leave as default).
    *   **Framework Preset**: **Next.js**.
    *   **Build Settings**:
        *   **Build Command**: `npm run build` (Default)
        *   **Output Directory**: **Leave Empty** (Default).
            *   *Note: If you previously set this to "out", please DELETE it.*
        *   **Install Command**: `npm install --legacy-peer-deps` (Toggle Override and paste this EXACT command).
    *   **Environment Variables**:
        *   `NEXT_PUBLIC_BACKEND_API_URL`: **Paste your Render Backend URL here** (No trailing slash).
        *   `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID`: Your WalletConnect ID.
        *   `NEXT_PUBLIC_ALCHEMY_ID`: Your Alchemy ID.
5.  **Deploy**.
    *   *Note: Ensure you are deploying the `main` branch.*

## Local Development (Testing the Setup)

1.  Start Backend:
    ```bash
    cd backend
    npm install
    npm start
    # Runs on http://localhost:3000
    ```

2.  Start Frontend:
    ```bash
    # In root directory
    npm install --legacy-peer-deps
    npm run dev
    # Runs on http://localhost:3002
    ```
