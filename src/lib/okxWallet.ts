/**
 * OKX Web3 Wallet & X Layer Network Helper
 * Supports injected window.okxwallet provider, EIP-6963 discovery,
 * and seamless network switching/adding for OKX X Layer (196 / 195) and Base (8453 / 84532).
 */

export interface OkxChainParams {
  chainId: string; // hex
  chainName: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  rpcUrls: string[];
  blockExplorerUrls: string[];
}

export const XLAYER_MAINNET_PARAMS: OkxChainParams = {
  chainId: '0xc4', // 196
  chainName: 'OKX X Layer',
  nativeCurrency: {
    name: 'OKB',
    symbol: 'OKB',
    decimals: 18,
  },
  rpcUrls: ['https://xlayerrpc.okx.com', 'https://rpc.xlayer.tech'],
  blockExplorerUrls: ['https://www.okx.com/web3/explorer/xlayer'],
};

export const XLAYER_TESTNET_PARAMS: OkxChainParams = {
  chainId: '0x7a0', // 1952 (OKX X Layer Testnet)
  chainName: 'OKX X Layer Testnet',
  nativeCurrency: {
    name: 'OKB',
    symbol: 'OKB',
    decimals: 18,
  },
  rpcUrls: ['https://testrpc.xlayer.tech', 'https://xlayertestrpc.okx.com'],
  blockExplorerUrls: ['https://www.okx.com/web3/explorer/xlayer-test'],
};

export const BASE_MAINNET_PARAMS: OkxChainParams = {
  chainId: '0x2105', // 8453
  chainName: 'Base',
  nativeCurrency: {
    name: 'Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
  blockExplorerUrls: ['https://basescan.org'],
};

export const BASE_SEPOLIA_PARAMS: OkxChainParams = {
  chainId: '0x14a34', // 84532
  chainName: 'Base Sepolia',
  nativeCurrency: {
    name: 'Sepolia Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: ['https://sepolia.base.org', 'https://base-sepolia-rpc.publicnode.com'],
  blockExplorerUrls: ['https://sepolia.basescan.org'],
};

export const CHAIN_PARAMS_MAP: Record<number, OkxChainParams> = {
  196: XLAYER_MAINNET_PARAMS,
  1952: XLAYER_TESTNET_PARAMS,
  195: XLAYER_TESTNET_PARAMS,
  8453: BASE_MAINNET_PARAMS,
  84532: BASE_SEPOLIA_PARAMS,
};

/**
 * Returns the injected OKX Web3 Wallet provider if present in browser.
 */
export function getOkxWallet(): any | null {
  if (typeof window === 'undefined') return null;
  const win = window as any;
  if (win.okxwallet) return win.okxwallet;
  if (win.ethereum?.isOkxWallet) return win.ethereum;
  return null;
}

/**
 * Checks whether the OKX Web3 Wallet extension / mobile provider is detected.
 */
export function isOkxWalletDetected(): boolean {
  return getOkxWallet() !== null;
}

/**
 * Directly requests accounts from OKX Web3 Wallet.
 */
export async function connectOkxWallet(): Promise<string[]> {
  const provider = getOkxWallet();
  if (!provider) {
    if (typeof window !== 'undefined') {
      window.open('https://www.okx.com/web3', '_blank', 'noopener,noreferrer');
    }
    throw new Error('OKX Web3 Wallet is not installed. Please install it from https://www.okx.com/web3');
  }
  const accounts = await provider.request({ method: 'eth_requestAccounts' });
  return accounts as string[];
}

/**
 * Cleanly switch to or add the specified network on the active injected provider (OKX or MetaMask).
 */
export async function switchOrAddChain(
  targetChainId: number,
  fallbackProvider?: any
): Promise<boolean> {
  const provider = fallbackProvider || getOkxWallet() || (typeof window !== 'undefined' ? (window as any).ethereum : null);
  if (!provider || !provider.request) {
    return false;
  }

  const hexChainId = `0x${targetChainId.toString(16)}`;
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: hexChainId }],
    });
    return true;
  } catch (switchError: any) {
    // Error code 4902 indicates that the chain has not been added to the wallet yet
    if (switchError?.code === 4902 || switchError?.message?.includes('4902') || switchError?.data?.originalError?.code === 4902) {
      const chainConfig = CHAIN_PARAMS_MAP[targetChainId];
      if (chainConfig) {
        try {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [chainConfig],
          });
          return true;
        } catch (addError) {
          console.error('[NetworkSwitcher] Failed to add chain:', addError);
          throw addError;
        }
      }
    }
    console.warn('[NetworkSwitcher] Failed to switch chain:', switchError);
    throw switchError;
  }
}
