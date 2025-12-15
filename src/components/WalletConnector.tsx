// src/components/WalletConnector.tsx
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import ErrorBoundary from "./ErrorBoundary";
import { WALLETCONNECT_PROJECT_ID } from "../lib/env";

export default function WalletConnector() {
  const { isConnected, address } = useAccount();
  const [isClient, setIsClient] = useState(false);
  const [hasWalletError, setHasWalletError] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Check if we have a valid WalletConnect project ID
  const hasValidProjectId = Boolean(WALLETCONNECT_PROJECT_ID && WALLETCONNECT_PROJECT_ID !== "YOUR_PROJECT_ID_HERE");

  // Auto-signup / save user when wallet connects
  useEffect(() => {
    if (isConnected && address) {
      const registerUser = async () => {
        try {
          await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3000'}/api/users/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              wallet: address,
              username: `User ${address.slice(0, 6)}...${address.slice(-4)}`
            })
          });
        } catch (error) {
          console.error("Auto-signup error:", error);
        }
      };
      registerUser();
    }
  }, [isConnected, address]);

  if (!isClient) {
    return (
      <div className="px-4 py-2 bg-gray-200 rounded-lg text-gray-500 text-sm">
        Loading...
      </div>
    );
  }

  // If no valid project ID, show a disabled state
  if (!hasValidProjectId) {
    return (
      <div className="px-4 py-2 bg-gray-200 rounded-lg text-gray-500 text-sm cursor-not-allowed" title="WalletConnect not configured">
        Wallet Disabled
      </div>
    );
  }

  // If we detected a wallet error, show a simplified version
  if (hasWalletError) {
    return (
      <div className="px-4 py-2 bg-yellow-100 rounded-lg text-yellow-800 text-sm">
        Wallet temporarily unavailable
      </div>
    );
  }

  return (
    <ErrorBoundary
      fallback={
        <div
          className="px-4 py-2 bg-yellow-100 rounded-lg text-yellow-800 text-sm cursor-pointer"
          onClick={() => setHasWalletError(false)}
          title="Click to retry"
        >
          Wallet connection issue - Click to retry
        </div>
      }
    >
      <ConnectButton.Custom>
        {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
          return (
            <div
              {...(!mounted && {
                'aria-hidden': true,
                'style': {
                  opacity: 0,
                  pointerEvents: 'none',
                  userSelect: 'none',
                },
              })}
            >
              {(() => {
                if (!isConnected) {
                  return (
                    <button
                      onClick={openConnectModal}
                      type="button"
                      className="px-4 py-2 bg-coinbase-blue text-white rounded-lg hover:bg-coinbase-blue-dark transition-colors text-sm font-medium"
                    >
                      Connect Wallet
                    </button>
                  );
                }

                if (chain.unsupported) {
                  return (
                    <button
                      onClick={openChainModal}
                      type="button"
                      className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
                    >
                      Wrong network
                    </button>
                  );
                }

                return (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={openAccountModal}
                      type="button"
                      className="px-3 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium flex items-center gap-2"
                    >
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      {account.displayName}
                      {account.displayBalance
                        ? ` (${account.displayBalance})`
                        : ''}
                    </button>
                  </div>
                );
              })()}
            </div>
          );
        }}
      </ConnectButton.Custom>
    </ErrorBoundary>
  );
}