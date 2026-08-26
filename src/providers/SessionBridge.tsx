import { useEffect } from 'react';
import { useAccount, useSignMessage } from 'wagmi';
import { clearAuthToken, getAuthAddress, hasAuthToken, setWalletSigner } from '@/lib/authToken';

/**
 * Bridges the wagmi wallet into the plain-module session store.
 *
 * `api.auth.verifyWallet` performs a real SIWE handshake (request nonce → sign →
 * verify), but it is a module function called from ~19 places, not a hook, so it
 * cannot reach `useSignMessage` itself. This component registers the signer once so
 * every one of those call sites keeps working unchanged.
 *
 * It also drops a stored session as soon as it stops matching the connected wallet.
 * Without that, switching accounts (or disconnecting) would leave the previous
 * account's JWT attached to every request — the client would keep acting as the old
 * user while the UI showed the new one.
 */
export default function SessionBridge({ children }: { children: React.ReactNode }) {
  const { address, isConnected } = useAccount();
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
    const walletAddress = address ? address.toLowerCase() : null;

    if (!isConnected || !walletAddress || (sessionAddress && sessionAddress !== walletAddress)) {
      clearAuthToken();
    }
  }, [address, isConnected]);

  return <>{children}</>;
}
