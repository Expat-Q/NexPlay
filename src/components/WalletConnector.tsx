// src/components/WalletConnector.tsx
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useState, useEffect, useRef } from "react";
import { useAccount, useSignMessage, useDisconnect, useSwitchNetwork, useNetwork } from "wagmi";
import ErrorBoundary from "./ErrorBoundary";
import { WALLETCONNECT_PROJECT_ID } from "../lib/env";
import { toast } from "react-hot-toast";

// Auto-disconnect time in milliseconds (15 minutes)
const AUTO_DISCONNECT_TIME = 15 * 60 * 1000;

export default function WalletConnector() {
  const { isConnected, address } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchNetwork } = useSwitchNetwork();
  const { chain } = useNetwork();
  const [isClient, setIsClient] = useState(false);
  const [hasWalletError, setHasWalletError] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  // Idle Timer Logic
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetIdleTimer = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (isConnected) {
      idleTimerRef.current = setTimeout(() => {
        console.log("User inactive. Auto-disconnecting wallet.");
        disconnect();
        toast('Wallet disconnected due to inactivity', { icon: '🔒' });
      }, AUTO_DISCONNECT_TIME);
    }
  };

  useEffect(() => {
    // Setup event listeners for activity
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    const handleActivity = () => resetIdleTimer();

    if (isConnected) {
      // Initial timer
      resetIdleTimer();
      events.forEach(event => window.addEventListener(event, handleActivity));
    }

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      events.forEach(event => window.removeEventListener(event, handleActivity));
    };
  }, [isConnected, disconnect]);

  // Auto-Switch Network logic
  useEffect(() => {
    if (isConnected && chain?.id !== 84532 && switchNetwork) {
      console.log("Wrong network detected. Attempting auto-switch to Base Sepolia (84532).");
      // Small delay to ensure connector is stable
      const timer = setTimeout(() => {
        switchNetwork(84532);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isConnected, chain, switchNetwork]);

  // Wagmi Sign Message Hook
  const { signMessage, isLoading: isSigning } = useSignMessage({
    message: address ? `Verify ownership of ${address}` : "Verify ownership",
    onSuccess(data) {
      console.log("Signature success:", data);
      setIsVerified(true);
      toast.success("Identity Verified Successfully!");
      // Persist verification in localStorage so they don't sign every reload (optional, but good UX)
      if (address) localStorage.setItem(`verified_${address}`, 'true');
    },
    onError(error) {
      console.error("Signature failed:", error);
      toast.error("Verification failed");
    }
  });

  useEffect(() => {
    setIsClient(true);
    // Check local storage for existing verification
    if (address && localStorage.getItem(`verified_${address}`) === 'true') {
      setIsVerified(true);
    } else {
      setIsVerified(false);
    }
  }, [address]);

  // Auto-Verify Effect
  useEffect(() => {
    const isVerifiedLocal = address && localStorage.getItem(`verified_${address}`) === 'true';
    if (isConnected && address && !isVerified && !isVerifiedLocal && !isSigning) {
      // Short delay to allow wallet to fully initialize or avoid conflict with connection modal
      const timer = setTimeout(() => {
        signMessage();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isConnected, address, isVerified, isSigning, signMessage]);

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
                      className="px-4 py-2 bg-coinbase-blue text-white rounded-lg hover:bg-coinbase-blue-dark transition-colors text-sm font-medium shadow-lg hover:shadow-cyan-500/50"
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
                    {/* Verification Badge */}
                    {!isVerified ? (
                      <button
                        onClick={() => signMessage()}
                        disabled={isSigning}
                        className="hidden md:block px-3 py-1 bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border border-yellow-500/50 rounded-lg text-xs font-bold hover:bg-yellow-500/30 transition-colors"
                      >
                        {isSigning ? "Signing..." : "⚠️ Verify"}
                      </button>
                    ) : (
                      <div className="hidden md:flex items-center gap-1 px-3 py-1 bg-green-500/20 text-green-600 dark:text-green-400 border border-green-500/50 rounded-lg text-xs font-bold">
                        <span>✓</span> Verified
                      </div>
                    )}

                    <button
                      onClick={openAccountModal}
                      type="button"
                      className="px-3 py-2 bg-gray-100 dark:bg-white/10 text-gray-800 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-white/20 transition-colors text-sm font-medium flex items-center gap-2 border border-black/5 dark:border-white/10"
                    >
                      <div className={`w-2 h-2 rounded-full ${isVerified ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
                      {account.displayName}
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