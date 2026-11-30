import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAccount, useSignMessage } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';
import {
  clearAppAuthSession,
  clearAuthToken,
  getAuthAddress,
  hasAuthToken,
  setWalletSigner,
} from '@/lib/authToken';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID } from '@/lib/env';

function shortAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

/**
 * Bridges Wagmi wallet & Privy social logins into the plain-module session store.
 * Pins the active NexPlay session to the signed-in wallet so switching accounts
 * in Rabby/Ambire never silently switches accounts or auto-creates new users.
 */
export default function SessionBridge({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { authenticated } = usePrivy();
  const { signMessageAsync } = useSignMessage();

  const [mismatchAddress, setMismatchAddress] = useState<string | null>(null);
  const [sessionAddrState, setSessionAddrState] = useState<string | null>(null);
  const [dismissedForAddress, setDismissedForAddress] = useState<string | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);

  useEffect(() => {
    if (!signMessageAsync) {
      setWalletSigner(null);
      return;
    }

    setWalletSigner((message: string) => signMessageAsync({ message }));
    return () => setWalletSigner(null);
  }, [signMessageAsync]);

  useEffect(() => {
    if (!hasAuthToken()) {
      setMismatchAddress(null);
      setSessionAddrState(null);
      return;
    }

    const sessionAddress = getAuthAddress();
    setSessionAddrState(sessionAddress);

    // Only clear session token if user is explicitly disconnected from both Wagmi AND Privy
    if (!isConnected && !authenticated) {
      clearAuthToken();
      setMismatchAddress(null);
      return;
    }

    // If browser wallet switched to a different address, keep the pinned session
    // and surface a non-destructive prompt instead of auto-switching.
    const browserAddr = address?.toLowerCase();
    if (browserAddr && sessionAddress && browserAddr !== sessionAddress) {
      if (dismissedForAddress !== browserAddr) {
        setMismatchAddress(browserAddr);
      }
    } else {
      setMismatchAddress(null);
    }
  }, [address, isConnected, authenticated, dismissedForAddress]);

  const handleKeepCurrent = () => {
    if (mismatchAddress) {
      setDismissedForAddress(mismatchAddress);
    }
    setMismatchAddress(null);
  };

  const handleSwitchAndSignIn = async () => {
    if (!mismatchAddress || isSwitching) return;
    setIsSwitching(true);
    try {
      const targetAddr = mismatchAddress;
      // Check if an account already exists for the new wallet (read-only)
      const lookup = await api.auth.verifyWallet(targetAddr, NETWORK_CHAIN_ID, undefined, undefined, false, false);

      clearAppAuthSession();
      setMismatchAddress(null);
      setDismissedForAddress(null);

      if (lookup?.user && !lookup?.needsOnboarding) {
        // Account exists -> require explicit SIWE signature to sign into it
        const signedIn = await api.auth.verifyWallet(targetAddr, NETWORK_CHAIN_ID, undefined, undefined, true, false);
        if (signedIn?.user) {
          toast.success(`Signed in as @${signedIn.user.username || shortAddr(targetAddr)}`);
          router.reload();
          return;
        }
      }

      // No account exists yet -> send to explicit Sign Up / Onboarding
      toast('New wallet detected — please complete Sign Up', { icon: '👋' });
      router.push('/onboarding');
    } catch (err: any) {
      toast.error(err?.message || 'Wallet sign-in cancelled');
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <>
      {children}
      {mismatchAddress && sessionAddrState && (
        <div className="fixed bottom-20 md:bottom-5 right-4 z-[9999] max-w-sm rounded-2xl bg-white border-2 border-[#86EFAC] shadow-[0_12px_36px_rgba(20,83,45,0.25)] p-4 text-[#0F172A]">
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="text-[11px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
              Wallet Change Detected
            </span>
          </div>
          <p className="text-xs text-[#334155] leading-relaxed mb-3">
            Your browser wallet switched to <strong className="font-mono text-[#0F172A]">{shortAddr(mismatchAddress)}</strong>.
            You are still signed in as <strong className="font-mono text-[#15803D]">{shortAddr(sessionAddrState)}</strong>.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleKeepCurrent}
              className="flex-1 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-bold text-[#334155] transition-colors"
            >
              Keep Current
            </button>
            <button
              type="button"
              disabled={isSwitching}
              onClick={handleSwitchAndSignIn}
              className="flex-1 px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white transition-colors disabled:opacity-60"
            >
              {isSwitching ? 'Signing...' : 'Switch & Sign In'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
