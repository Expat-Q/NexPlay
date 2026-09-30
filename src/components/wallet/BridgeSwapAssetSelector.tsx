import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Check, ChevronDown, X, Globe, Layers, CheckCircle2 } from 'lucide-react';
import { chainRegistry, ChainConfig, TokenConfig } from '@/lib/chainRegistry';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

export interface BridgeTokenItem {
  id: string; // `${chainId}:${contractAddress || 'native'}`
  symbol: string;
  name: string;
  chain: string;
  chainSlug: string;
  chainId: number;
  decimals: number;
  contractAddress?: string;
  tokenLogo: string;
  chainBadgeLogo: string;
  chainColor: string;
  rawAmount: number;
  formattedAmount: string;
  rateUsd: number;
  balanceUsd: number;
  change24h: number;
  balanceStatus?: 'ok' | 'unavailable' | 'unsupported';
  priceStatus?: 'live' | 'cached' | 'stale' | 'unavailable';
}

interface BridgeSwapAssetSelectorProps {
  isOpen: boolean;
  mode: 'from' | 'to';
  selectedToken: BridgeTokenItem | null;
  onSelectToken: (token: BridgeTokenItem) => void;
  onClose: () => void;
  liveTokens?: BridgeTokenItem[];
  initialChainId?: number;
}

export const BridgeSwapAssetSelector: React.FC<BridgeSwapAssetSelectorProps> = ({
  isOpen,
  mode,
  selectedToken,
  onSelectToken,
  onClose,
  liveTokens = [],
  initialChainId
}) => {
  const { theme } = useTheme();
  const isLush = theme === 'lush';
  const containerRef = useRef<HTMLDivElement>(null);
  const chainDropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Enabled EVM chains from canonical chainRegistry
  const availableChains = useMemo(() => {
    return chainRegistry.getEnabledChains();
  }, []);

  // Selected Chain inside the Bridge Selector (Isolated from Send selector)
  const [selectedChainId, setSelectedChainId] = useState<number>(() => {
    if (selectedToken?.chainId) return selectedToken.chainId;
    if (initialChainId) return initialChainId;
    return 8453; // Default to Base
  });

  const [isChainDropdownOpen, setIsChainDropdownOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');

  const currentChain = useMemo(() => {
    return availableChains.find(c => c.chainId === selectedChainId) || availableChains[0];
  }, [availableChains, selectedChainId]);

  // Sync chain when selected token or initialChainId changes on open
  useEffect(() => {
    if (isOpen) {
      if (selectedToken?.chainId) {
        setSelectedChainId(selectedToken.chainId);
      } else if (initialChainId) {
        setSelectedChainId(initialChainId);
      }
      setIsChainDropdownOpen(false);
      setSearchQuery('');
      // Focus search after render
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, selectedToken, initialChainId]);

  // Handle Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isChainDropdownOpen) {
          setIsChainDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isChainDropdownOpen, onClose]);

  // Handle outside clicks
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (isChainDropdownOpen && chainDropdownRef.current && !chainDropdownRef.current.contains(target)) {
        setIsChainDropdownOpen(false);
        return;
      }
      if (containerRef.current && !containerRef.current.contains(target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, isChainDropdownOpen, onClose]);

  // Build complete chain-aware tokens for the chosen chain (including zero-balance assets)
  const chainTokens = useMemo(() => {
    if (!currentChain) return [];

    const tokenMap = new Map<string, BridgeTokenItem>();

    // 1. Add Native Currency (e.g. ETH on Base, BNB on BSC, POL on Polygon)
    const nativeKey = `${currentChain.chainId}:native`;
    const userNative = liveTokens.find(
      t => t.chainId === currentChain.chainId && (!t.contractAddress || t.contractAddress === '0x0000000000000000000000000000000000000000' || t.contractAddress.toLowerCase() === 'native')
    );

    tokenMap.set(nativeKey, {
      id: nativeKey,
      symbol: currentChain.nativeCurrency.symbol,
      name: currentChain.nativeCurrency.name,
      chain: currentChain.name,
      chainSlug: currentChain.slug,
      chainId: currentChain.chainId,
      decimals: currentChain.nativeCurrency.decimals,
      contractAddress: undefined,
      tokenLogo: currentChain.nativeCurrency.logo,
      chainBadgeLogo: currentChain.badgeLogo,
      chainColor: currentChain.color,
      rawAmount: userNative?.rawAmount || 0,
      formattedAmount: userNative?.formattedAmount || '0.00',
      rateUsd: userNative?.rateUsd || (currentChain.nativeCurrency.symbol === 'ETH' ? 2425.00 : currentChain.nativeCurrency.symbol === 'BNB' ? 590.00 : currentChain.nativeCurrency.symbol === 'POL' ? 0.38 : currentChain.nativeCurrency.symbol === 'AVAX' ? 28.00 : 1.00),
      balanceUsd: userNative?.balanceUsd || 0,
      change24h: userNative?.change24h || 0,
      balanceStatus: userNative?.balanceStatus || 'ok',
      priceStatus: userNative?.priceStatus || 'live'
    });

    // 2. Add Configured Canonical ERC-20 Tokens (Guarantees zero-balance tokens are selectable)
    if (Array.isArray(currentChain.configuredTokens)) {
      currentChain.configuredTokens.forEach((tok: TokenConfig) => {
        const cleanAddr = tok.contractAddress.toLowerCase();
        const key = `${currentChain.chainId}:${cleanAddr}`;
        const userTok = liveTokens.find(
          t => t.chainId === currentChain.chainId && t.contractAddress && t.contractAddress.toLowerCase() === cleanAddr
        );

        tokenMap.set(key, {
          id: key,
          symbol: tok.symbol,
          name: tok.name,
          chain: currentChain.name,
          chainSlug: currentChain.slug,
          chainId: currentChain.chainId,
          decimals: tok.decimals,
          contractAddress: tok.contractAddress,
          tokenLogo: tok.logo,
          chainBadgeLogo: currentChain.badgeLogo,
          chainColor: currentChain.color,
          rawAmount: userTok?.rawAmount || 0,
          formattedAmount: userTok?.formattedAmount || '0.00',
          rateUsd: userTok?.rateUsd || (tok.symbol.includes('USD') ? 1.00 : tok.symbol === 'WETH' ? 2425.00 : 1.00),
          balanceUsd: userTok?.balanceUsd || 0,
          change24h: userTok?.change24h || 0,
          balanceStatus: userTok?.balanceStatus || 'ok',
          priceStatus: userTok?.priceStatus || 'live'
        });
      });
    }

    // 3. Add any additional discovered liveTokens for this chain
    liveTokens
      .filter(t => t.chainId === currentChain.chainId)
      .forEach(tok => {
        const key = `${tok.chainId}:${(tok.contractAddress || 'native').toLowerCase()}`;
        if (!tokenMap.has(key)) {
          tokenMap.set(key, tok);
        }
      });

    return Array.from(tokenMap.values());
  }, [currentChain, liveTokens]);

  // Filter tokens by search query within the selected chain
  const filteredTokens = useMemo(() => {
    if (!searchQuery.trim()) return chainTokens;
    const q = searchQuery.toLowerCase().trim();
    return chainTokens.filter(
      t =>
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        (t.contractAddress && t.contractAddress.toLowerCase().includes(q))
    );
  }, [chainTokens, searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label={`Select ${mode === 'from' ? 'source' : 'destination'} token`}
      aria-modal="true"
      onClick={(e) => e.stopPropagation()}
      className={`absolute inset-x-2 top-14 bottom-3 z-50 rounded-3xl p-4 shadow-2xl flex flex-col border-2 animate-in fade-in zoom-in-95 duration-150 ${
        isLush
          ? 'bg-white/95 backdrop-blur-md border-[#BBF7D0] text-[#0F172A]'
          : 'bg-[#0B101D]/98 backdrop-blur-md border-[#2563EB]/40 text-white shadow-[0_10px_30px_rgba(0,0,0,0.8)]'
      }`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-1.5">
          <span className={`text-xs font-game uppercase tracking-wide ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
            {mode === 'from' ? 'Select Source Asset' : 'Select Destination Asset'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Token Selector"
          className={`p-1 rounded-xl transition-colors ${
            isLush ? 'hover:bg-[#F0FDF4] text-[#64748B]' : 'hover:bg-[#1E293B] text-[#94A3B8] hover:text-white'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Stage 1: Chain / Network Selector Dropdown */}
      <div ref={chainDropdownRef} className="relative py-2 flex-shrink-0 z-30">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[11px] font-bold uppercase tracking-wider ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
            Network
          </span>

          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isChainDropdownOpen}
            aria-label="Select chain network"
            onClick={() => {
              playSound('button');
              setIsChainDropdownOpen(prev => !prev);
            }}
            className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer min-w-[160px] shadow-sm ${
              isLush
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]'
                : 'bg-[#0E1528] border-[#1E293B] text-white hover:border-[#38BDF8]/50 hover:bg-[#131F38]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={currentChain?.badgeLogo}
                alt={currentChain?.name}
                className="w-4 h-4 object-contain rounded-full flex-shrink-0"
              />
              <span className="truncate">{currentChain?.name || 'Select Network'}</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 flex-shrink-0 ${isChainDropdownOpen ? 'rotate-180 text-[#38BDF8]' : 'text-[#64748B]'}`} />
          </button>
        </div>

        {/* Dropdown Menu Overlay */}
        {isChainDropdownOpen && (
          <div
            role="listbox"
            aria-label="Available EVM Networks"
            className={`absolute right-0 top-11 w-full max-w-[260px] rounded-2xl border shadow-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150 z-40 max-h-56 overflow-y-auto scrollbar-none ${
              isLush
                ? 'bg-white border-[#BBF7D0] text-[#0F172A]'
                : 'bg-[#0E1528] border-[#2563EB]/40 text-white shadow-[0_8px_24px_rgba(0,0,0,0.85)]'
            }`}
          >
            <div className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider border-b ${
              isLush ? 'border-[#E2E8F0] text-[#64748B]' : 'border-white/10 text-[#64748B]'
            }`}>
              Select Network
            </div>
            {availableChains.map((c) => {
              const isSelected = c.chainId === selectedChainId;
              return (
                <button
                  key={c.chainId}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    playSound('button');
                    setSelectedChainId(c.chainId);
                    setIsChainDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                    isSelected
                      ? isLush
                        ? 'bg-[#DCFCE7] text-[#166534] border border-[#22C55E]'
                        : 'bg-[#1E3A8A]/40 text-white border border-[#3B82F6]'
                      : isLush
                      ? 'hover:bg-[#F0FDF4] text-[#334155]'
                      : 'hover:bg-[#1E293B] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={c.badgeLogo}
                      alt={c.name}
                      className="w-4 h-4 object-contain rounded-full flex-shrink-0"
                    />
                    <span className="truncate">{c.name}</span>
                    <span className={`text-[10px] font-mono px-1 rounded ${
                      isLush ? 'bg-white/80 text-[#64748B]' : 'bg-[#080C14] text-[#64748B]'
                    }`}>
                      {c.nativeCurrency.symbol}
                    </span>
                  </div>
                  {isSelected && (
                    <Check className={`w-3.5 h-3.5 flex-shrink-0 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Stage 2: Token Search Input */}
      <div className="relative flex items-center mb-2 flex-shrink-0">
        <Search className={`w-3.5 h-3.5 absolute left-3 pointer-events-none ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Search ${currentChain?.name || ''} tokens...`}
          className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none transition-all ${
            isLush
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#22C55E]'
              : 'bg-[#080C14] border-[#1E293B] text-white placeholder-[#64748B] focus:border-[#38BDF8]'
          }`}
        />
      </div>

      {/* Stage 3: Token List for Chosen Chain */}
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 scrollbar-none">
        {filteredTokens.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#64748B]">
            No tokens found on {currentChain?.name} matching &quot;{searchQuery}&quot;
          </div>
        ) : (
          filteredTokens.map((t) => {
            const isSelected =
              selectedToken?.chainId === t.chainId &&
              ((!selectedToken.contractAddress && !t.contractAddress) ||
                (selectedToken.contractAddress &&
                  t.contractAddress &&
                  selectedToken.contractAddress.toLowerCase() === t.contractAddress.toLowerCase()));

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playSound('button');
                  onSelectToken(t);
                  onClose();
                }}
                className={`w-full text-left p-2.5 rounded-2xl border transition-all flex items-center justify-between cursor-pointer group active:scale-[0.99] ${
                  isSelected
                    ? isLush
                      ? 'bg-[#DCFCE7] border-[#22C55E]'
                      : 'bg-[#1E3A8A]/30 border-[#3B82F6]'
                    : isLush
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] hover:border-[#22C55E]'
                    : 'bg-[#080C14] border-[#1E293B] hover:border-[#38BDF8]/40 hover:bg-[#0E1528]'
                }`}
              >
                {/* Left: Token Icon + Symbol + Chain */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-8 h-8 flex-shrink-0">
                    <img
                      src={t.tokenLogo}
                      alt={t.symbol}
                      onError={(e) => {
                        // Safe fallback to chain badge
                        (e.target as HTMLImageElement).src = t.chainBadgeLogo;
                      }}
                      className="w-full h-full object-contain rounded-full bg-[#1E293B]/20"
                    />
                    <div
                      className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full border border-black overflow-hidden flex items-center justify-center shadow-xs"
                      style={{ backgroundColor: t.chainColor }}
                    >
                      <img
                        src={t.chainBadgeLogo}
                        alt={t.chain}
                        className="w-2.5 h-2.5 object-contain"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-black truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        {t.symbol}
                      </span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                        isLush ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#1E293B] text-[#38BDF8]'
                      }`}>
                        {t.chain}
                      </span>
                    </div>
                    <p className={`text-[10px] truncate max-w-[120px] ${isLush ? 'text-[#64748B]' : 'text-[#64748B]'}`}>
                      {t.name}
                    </p>
                  </div>
                </div>

                {/* Right: Balance + USD value */}
                <div className="text-right font-mono flex-shrink-0">
                  <div className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    {t.formattedAmount}
                  </div>
                  <div className={`text-[10px] ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                    ${t.balanceUsd > 0 ? t.balanceUsd.toFixed(2) : '0.00'}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
