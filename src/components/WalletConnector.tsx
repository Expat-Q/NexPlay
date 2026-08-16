// src/components/WalletConnector.tsx
import { useState, useEffect, useRef } from "react";
import { useAccount, useSignMessage, useDisconnect, useSwitchNetwork, useNetwork } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";
import ErrorBoundary from "./ErrorBoundary";
import { toast } from "react-hot-toast";

// Auto-disconnect time in milliseconds (15 minutes)
const AUTO_DISCONNECT_TIME = 24 * 60 * 60 * 1000; // 24 hours

export default function WalletConnector() {
  const { isConnected, address } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchNetwork } = useSwitchNetwork();
  const { chain } = useNetwork();
  const { login, logout, authenticated, user } = usePrivy();

  const [isClient, setIsClient] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Idle Timer Logic
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetIdleTimer = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (isConnected) {
      idleTimerRef.current = setTimeout(() => {
        console.log("User inactive. Auto-disconnecting wallet.");
        disconnect();
        logout(); // Ensure Privy also logs out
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
  }, [isConnected, disconnect, logout]);

  // Auto-Switch Network logic - Handled by Privy mostly, but keeping for safety if Wagmi desyncs
  const TARGET_CHAIN_ID = 84532; // Base Sepolia
  useEffect(() => {
    if (isConnected && chain?.id !== TARGET_CHAIN_ID && switchNetwork) {
      const timer = setTimeout(() => {
        try {
          switchNetwork(TARGET_CHAIN_ID);
        } catch (e) { console.error("Auto-switch failed", e); }
      }, 1500); // 1.5s delay to avoid conflict with initial load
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
      if (address) localStorage.setItem(`verified_${address}`, 'true');
    },
    onError(error) {
      console.error("Signature failed:", error);
      toast.error("Verification failed");
    }
  });

  useEffect(() => {
    setIsClient(true);
    if (address && localStorage.getItem(`verified_${address}`) === 'true') {
      setIsVerified(true);
    } else {
      setIsVerified(false);
    }
  }, [address]);

  // Auto-Verify Effect
  // REMOVED: Caused unwanted signature popups on load. 
  // User must intentionally click "Verify" if needed.
  /*
  useEffect(() => {
    const isVerifiedLocal = address && localStorage.getItem(`verified_${address}`) === 'true';
    if (isConnected && address && !isVerified && !isVerifiedLocal && !isSigning) {
      const timer = setTimeout(() => {
        signMessage();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isConnected, address, isVerified, isSigning, signMessage]);
  */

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

  if (!isClient) return <div className="px-4 py-2 bg-gray-200 rounded-lg text-gray-500 text-sm">Loading...</div>;

  // Render
  if (!authenticated && !isConnected) {
    return (
      <button
        onClick={login}
        type="button"
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium shadow-lg hover:shadow-cyan-500/50"
      >
        Connect Wallet
      </button>
    );
  }

  // Network Check UI
  if (chain && chain.id !== TARGET_CHAIN_ID) {
    return (
      <button
        onClick={() => switchNetwork?.(TARGET_CHAIN_ID)}
        type="button"
        className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
      >
        Wrong Network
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

      {/* Wallet Dropdown */}
      <div className="relative" ref={wrapperRef}>
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="flex items-center gap-2 px-3 py-2 bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-lg border border-black/5 dark:border-white/10 transition-colors"
        >
          <div className={`w-2 h-2 rounded-full ${isVerified ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
          <span className="text-xs font-mono text-gray-900 dark:text-white font-bold hidden sm:inline">
            {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "User"}
          </span>
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 text-gray-500 transition-transform ${showMenu ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>

        {showMenu && (
          <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#1A1C35] rounded-xl shadow-xl border border-gray-200 dark:border-white/10 overflow-hidden z-50 animate-fadeIn">
            <div className="p-2">
              <div className="px-3 py-2 text-xs text-gray-500 border-b border-gray-100 dark:border-white/5 mb-1">
                Connected
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(address || "");
                  toast.success("Address copied!");
                  setShowMenu(false);
                }}
                className="w-full text-left px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg transition-colors flex items-center gap-2"
              >
                <span>📄</span> Copy Address
              </button>
              <button
                onClick={() => {
                  disconnect(); // Wagmi disconnect
                  logout(); // Privy logout
                  if (typeof window !== 'undefined') {
                    sessionStorage.removeItem('bsf_onboarding_done');
                    localStorage.removeItem('bsf_custom_username');
                    localStorage.removeItem('bsf_user_profile');
                  }
                  setShowMenu(false);
                  toast.success("Disconnected");
                }}
                className="w-full text-left px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-colors flex items-center gap-2"
              >
                <span>🚪</span> Disconnect
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}