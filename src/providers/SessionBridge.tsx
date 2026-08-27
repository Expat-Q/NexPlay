import { useEffect } from 'react';
import { useAccount, useSignMessage } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import { clearAuthToken, getAuthAddress, hasAuthToken, setWalletSigner } from '@/lib/authToken';
import { resolveEffectiveWalletAddress } from '@/utils/user';

/**
 * Bridges Wagmi wallet & Privy social logins into the plain-module session store.
 */
export default function SessionBridge({ children }: { children: React.ReactNode }) {
  const { address, isConnected } = useAccount();
  const { user: privyUser, authenticated } = usePrivy();
  const { signMessageAsync } = useSignMessage();

  useEffect(() => {
    if (!signMessageAsync) {
      setWalletSigner(null);
      return;
    }

    setWalletSigner((message: string) => signMessageAsync({ message }));
    return () => setWalletSigner(null);
  }, [signMessageAsync]);

  useEffect(() => {
    if (!hasAuthToken()) return;

    const sessionAddress = getAuthAddress();
    const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

    // Only clear session token if user is explicitly disconnected from both Wagmi AND Privy,
    // or if the session token belongs to a completely different wallet.
    if ((!isConnected && !authenticated) || (!effectiveAddress) || (sessionAddress && effectiveAddress && sessionAddress !== effectiveAddress)) {
      clearAuthToken();
    }
  }, [address, isConnected, privyUser, authenticated]);

  return <>{children}</>;
}
