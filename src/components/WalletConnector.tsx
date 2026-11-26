// src/components/WalletConnector.tsx
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";
import { useAccount, useSignMessage, useDisconnect, useSwitchNetwork, useNetwork, usePublicClient } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";
import ErrorBoundary from "./ErrorBoundary";
import { toast } from "react-hot-toast";
import { api } from "@/lib/api";
import { NETWORK_CHAIN_ID } from "@/lib/env";
import { lookupPrimaryTapeName } from "@/lib/tapeResolver";
import ClaimTapeNameModal from "@/components/profile/ClaimTapeNameModal";
import { 
  getOkxWallet, 
  isOkxWalletDetected, 
  connectOkxWallet, 
  switchOrAddChain 
} from "@/lib/okxWallet";
import { 
  ChevronDown, 
  Copy, 
  Tag, 
  LogOut, 
  ShieldCheck, 
  ArrowRight, 
  Check, 
  Sparkles 
} from "lucide-react";

// Auto-disconnect time in milliseconds (24 hours)
const AUTO_DISCONNECT_TIME = 24 * 60 * 60 * 1000;

export interface SupportedNetworkItem {
  chainId: number;
  name: string;
  shortName: string;
  isTestnet: boolean;
  color: string;
  dotColor: string;
  symbol: string;
}

export const ARENA_SUPPORTED_NETWORKS: SupportedNetworkItem[] = [
  {
    chainId: 8453,
    name: "Base Mainnet",
    shortName: "Base",
    isTestnet: false,
    color: "#0052FF",
    dotColor: "bg-blue-500",
    symbol: "ETH",
  },
  {
    chainId: 84532,
    name: "Base Sepolia",
    shortName: "Base Sepolia",
    isTestnet: true,
    color: "#0052FF",
    dotColor: "bg-blue-400",
    symbol: "ETH",
  },
  {
    chainId: 196,
    name: "OKX X Layer",
    shortName: "X Layer",
    isTestnet: false,
    color: "#000000",
    dotColor: "bg-emerald-500",
    symbol: "OKB",
  },
  {
    chainId: 1952,
    name: "OKX X Layer Testnet",
    shortName: "X Layer Test",
    isTestnet: true,
    color: "#000000",
    dotColor: "bg-amber-400",
    symbol: "OKB",
  },
  {
    chainId: 195,
    name: "OKX X Layer Test (195)",
    shortName: "X Layer 195",
    isTestnet: true,
    color: "#000000",
    dotColor: "bg-amber-400",
    symbol: "OKB",
  },
];

export default function WalletConnector() {
  const router = useRouter();
  const { isConnected, address } = useAccount();
  const { disconnect } = useDisconnect();
  const { switchNetwork } = useSwitchNetwork();
  const { chain } = useNetwork();
  const { logout, authenticated } = usePrivy();

  const [isClient, setIsClient] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isSwitchingChain, setIsSwitchingChain] = useState(false);
  const [tapeName, setTapeName] = useState<string | null>(null);
  const [isClaimTapeModalOpen, setIsClaimTapeModalOpen] = useState(false);
  const publicClient = usePublicClient();

  // Resolve .tape primary name alias
  useEffect(() => {
    let isMounted = true;
    if (!address) {
      setTapeName(null);
      return;
    }
    lookupPrimaryTapeName(address, publicClient)
      .then((name) => {
        if (isMounted) setTapeName(name);
      })
      .catch(() => {
        if (isMounted) setTapeName(null);
      });
    return () => {
      isMounted = false;
    };
  }, [address, publicClient]);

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

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Idle Timer Logic
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetIdleTimer = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (isConnected) {
      idleTimerRef.current = setTimeout(() => {
        disconnect();
        logout();
        toast('Wallet disconnected due to inactivity');
      }, AUTO_DISCONNECT_TIME);
    }
  };

  useEffect(() => {
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    const handleActivity = () => resetIdleTimer();

    if (isConnected) {
      resetIdleTimer();
      events.forEach(event => window.addEventListener(event, handleActivity));
    }

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      events.forEach(event => window.removeEventListener(event, handleActivity));
    };
  }, [isConnected, disconnect, logout]);

  // Multi-Chain Network Alignment
  const VALID_CHAIN_IDS = [8453, 84532, 196, 195, 1952];
  const TARGET_CHAIN_ID = NETWORK_CHAIN_ID;

  useEffect(() => {
    if (isConnected && chain?.id && !VALID_CHAIN_IDS.includes(chain.id) && switchNetwork) {
      const timer = setTimeout(() => {
        try {
          switchNetwork(TARGET_CHAIN_ID);
        } catch (e) { console.error("Auto-switch failed", e); }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isConnected, chain, switchNetwork, TARGET_CHAIN_ID]);

  const [isSigning, setIsSigning] = useState(false);
  const signMessage = async () => {
    if (!address) return;
    setIsSigning(true);
    try {
      await api.auth.verifyWallet(address, chain?.id, undefined, undefined, true);
      setIsVerified(true);
      toast.success("Identity verified successfully");
      localStorage.setItem(`verified_${address.toLowerCase()}`, 'true');
    } catch (error) {
      console.error("Signature failed:", error);
      toast.error("Verification cancelled or failed");
    } finally {
      setIsSigning(false);
    }
  };

  useEffect(() => {
    if (address && localStorage.getItem(`verified_${address.toLowerCase()}`) === 'true') {
      setIsVerified(true);
    } else {
      setIsVerified(false);
    }
  }, [address]);

  // Auto-signup / save user when wallet connects
  useEffect(() => {
    if (isConnected && address) {
      api.auth.verifyWallet(address, chain?.id).catch((err) => {
        console.warn("Auto-signup warning:", err.message);
      });
    }
  }, [isConnected, address, chain?.id]);

  // Handle switching network
  const handleSelectNetwork = async (targetChainId: number) => {
    if (chain?.id === targetChainId) return;

    setIsSwitchingChain(true);
    const targetNet = ARENA_SUPPORTED_NETWORKS.find(n => n.chainId === targetChainId);
    const netName = targetNet?.name || `Chain ${targetChainId}`;

    try {
      const injectedSuccess = await switchOrAddChain(targetChainId);
      if (injectedSuccess) {
        toast.success(`Switched network to ${netName}`);
        return;
      }

      if (switchNetwork) {
        switchNetwork(targetChainId);
        toast.success(`Switching network to ${netName}...`);
      } else {
        toast.error(`Please switch to ${netName} inside your wallet.`);
      }
    } catch (err: any) {
      console.warn("Network switch error:", err);
      if (switchNetwork) {
        try {
          switchNetwork(targetChainId);
        } catch (wagmiErr) {
          toast.error(err?.message || `Failed to switch to ${netName}`);
        }
      } else {
        toast.error(err?.message || `Failed to switch to ${netName}`);
      }
    } finally {
      setIsSwitchingChain(false);
    }
  };

  if (!isClient) {
    return <div className="h-9 px-3.5 bg-gray-100 dark:bg-white/5 rounded-xl text-gray-400 text-xs font-bold animate-pulse flex items-center">Loading...</div>;
  }

  // Render Disconnected State: Direct unauthenticated users to Onboarding
  if (!authenticated && !isConnected) {
    return (
      <button
        onClick={() => router.push('/onboarding')}
        type="button"
        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] hover:from-[#15803D] hover:to-[#16A34A] text-white font-game text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-[0_2px_10px_rgba(34,197,94,0.3)] hover:scale-105 active:scale-95 transition-all"
      >
        <span>Sign In</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    );
  }

  // Active Network Resolution
  const activeChainId = chain?.id || TARGET_CHAIN_ID;
  const currentNetwork = ARENA_SUPPORTED_NETWORKS.find(n => n.chainId === activeChainId) || {
    chainId: activeChainId,
    name: chain?.name || `Chain ${activeChainId}`,
    shortName: chain?.name || `${activeChainId}`,
    isTestnet: true,
    color: '#3B82F6',
    dotColor: 'bg-blue-500',
    symbol: 'GAS',
  };

  return (
    <div className="relative" ref={wrapperRef}>
      {/* Consolidated Single Web3 HUD Pill */}
      <button
        onClick={() => setShowMenu(!showMenu)}
        type="button"
        className="flex items-center gap-2 px-3 py-1.5 bg-gray-100/90 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-xl border border-black/10 dark:border-white/10 transition-all text-xs shadow-sm"
      >
        <span className={`w-2 h-2 rounded-full ${currentNetwork.dotColor}`} />
        <span className="font-mono text-[11px] font-bold text-gray-500 dark:text-gray-400 border-r border-black/10 dark:border-white/10 pr-2 hidden sm:inline">
          {currentNetwork.shortName}
        </span>
        <span className="font-mono text-xs font-black text-gray-900 dark:text-white">
          {tapeName || (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Player")}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${showMenu ? 'rotate-180' : ''}`} />
      </button>

      {/* Unified Web3 Identity & Network Menu */}
      {showMenu && (
        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#0E1424] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden z-50 animate-fadeIn p-2 space-y-2 backdrop-blur-xl">
          {/* Identity & .tape name */}
          {tapeName ? (
            <div className="p-2.5 bg-gradient-to-r from-emerald-500/15 to-cyan-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span className="text-xs font-mono font-black text-gray-900 dark:text-white tracking-wide">
                  {tapeName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setIsClaimTapeModalOpen(true);
                }}
                className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Change
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                setIsClaimTapeModalOpen(true);
              }}
              className="w-full p-2.5 bg-[#DCFCE7] dark:bg-emerald-500/15 hover:bg-[#BBF7D0] dark:hover:bg-emerald-500/25 border border-[#86EFAC] dark:border-emerald-500/30 rounded-xl text-xs font-black text-[#15803D] dark:text-emerald-300 flex items-center justify-between transition-colors shadow-sm"
            >
              <span className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" />
                <span>Claim .tape Handle</span>
              </span>
              <span className="text-[10px] font-mono text-[#16A34A] dark:text-emerald-300 font-black">FREE</span>
            </button>
          )}

          {/* Account Address & Copy */}
          <div className="p-2.5 bg-gray-50 dark:bg-black/30 rounded-xl border border-gray-100 dark:border-white/5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-gray-400">
              <span>Connected Address</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">{currentNetwork.symbol}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-gray-800 dark:text-gray-200 truncate">
                {address}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(address || "");
                  toast.success("Address copied to clipboard");
                  setShowMenu(false);
                }}
                className="p-1 rounded-md hover:bg-gray-200 dark:hover:bg-white/10 text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors"
                title="Copy Address"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Network Switcher Strip */}
          <div className="pt-1">
            <div className="px-2 pb-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400">
              Active Network
            </div>
            <div className="space-y-1">
              {ARENA_SUPPORTED_NETWORKS.map((net) => {
                const isSelected = net.chainId === activeChainId;
                return (
                  <button
                    key={net.chainId}
                    type="button"
                    onClick={() => {
                      handleSelectNetwork(net.chainId);
                      setShowMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-between ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${net.dotColor}`} />
                      <span>{net.name}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-blue-500" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Verification Signature (if unverified) */}
          {!isVerified && (
            <button
              onClick={() => {
                setShowMenu(false);
                signMessage();
              }}
              disabled={isSigning}
              className="w-full text-left px-2.5 py-2 text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/10 rounded-lg transition-colors flex items-center gap-2 border border-amber-500/20"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSigning ? "Signing..." : "Verify Identity Signature"}</span>
            </button>
          )}

          {/* Disconnect */}
          <div className="pt-1 border-t border-gray-100 dark:border-white/5">
            <button
              onClick={() => {
                disconnect();
                logout();
                if (typeof window !== 'undefined') {
                  sessionStorage.removeItem('bsf_onboarding_done');
                  localStorage.removeItem('bsf_custom_username');
                  localStorage.removeItem('bsf_user_profile');
                }
                setShowMenu(false);
                toast.success("Disconnected");
              }}
              className="w-full text-left px-2.5 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-colors flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Disconnect</span>
            </button>
          </div>
        </div>
      )}

      {/* Claim .tape Name Modal */}
      <ClaimTapeNameModal
        isOpen={isClaimTapeModalOpen}
        onClose={() => setIsClaimTapeModalOpen(false)}
        onSuccess={(registeredName) => {
          setTapeName(registeredName);
        }}
      />
    </div>
  );
}