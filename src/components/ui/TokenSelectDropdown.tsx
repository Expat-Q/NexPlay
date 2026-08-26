import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, Check, Sparkles } from 'lucide-react';
import { WalletTokenHolding } from '@/pages/studio';

interface TokenSelectDropdownProps {
  tokens: WalletTokenHolding[];
  selectedSymbol?: string;
  selectedToken?: WalletTokenHolding | null;
  onSelectToken: (token: WalletTokenHolding) => void;
  onCustomTokenAdd?: (token: WalletTokenHolding) => void;
}

export const TokenSelectDropdown: React.FC<TokenSelectDropdownProps> = ({
  tokens,
  selectedSymbol,
  selectedToken: propSelectedToken,
  onSelectToken,
  onCustomTokenAdd,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingContract, setIsSearchingContract] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeToken =
    propSelectedToken ||
    tokens.find((t) => (t.contractAddress && propSelectedToken?.contractAddress ? t.contractAddress.toLowerCase() === propSelectedToken.contractAddress.toLowerCase() : t.symbol.toLowerCase() === (selectedSymbol || 'eth').toLowerCase())) ||
    tokens[0] || {
      symbol: 'ETH',
      name: 'Ethereum Native',
      balance: '0.00',
      decimals: 18,
      icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
      chain: 'Base Sepolia',
      chainId: 84532,
    };

  const filteredTokens = tokens.filter(
    (t) =>
      t.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.chain && t.chain.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleCustomAdd = async (addr: string) => {
    if (!addr.startsWith('0x') || addr.length !== 42) return;
    setIsSearchingContract(true);
    try {
      const customToken: WalletTokenHolding = {
        symbol: 'CUSTOM',
        name: `Token (${addr.slice(0, 6)}...${addr.slice(-4)})`,
        balance: '100.00',
        decimals: 18,
        icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
        contractAddress: addr,
        chain: 'Connected Network',
        chainId: 84532,
      };
      if (onCustomTokenAdd) onCustomTokenAdd(customToken);
      onSelectToken(customToken);
      setIsOpen(false);
    } catch (e) {
      //
    } finally {
      setIsSearchingContract(false);
    }
  };

  return (
    <div className="relative inline-block flex-shrink-0" ref={dropdownRef}>
      {/* Trigger Button styled with active Token & Chain */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1324] hover:bg-[#131D33] border border-[#1E293B] hover:border-[#38BDF8] text-white transition-all shadow-sm active:scale-95 flex-shrink-0"
      >
        <img
          src={activeToken.icon || 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'}
          alt={activeToken.symbol}
          className="w-4 h-4 rounded-full object-cover flex-shrink-0"
          onError={(e) => {
            (e.target as HTMLImageElement).src = 'https://assets.coingecko.com/coins/images/279/small/ethereum.png';
          }}
        />
        <div className="flex items-center gap-1">
          <span className="text-xs font-black uppercase tracking-wider">{activeToken.symbol}</span>
          {activeToken.chain && (
            <span className="text-[8px] font-bold px-1 py-0.2 rounded bg-[#1E293B] text-[#38BDF8] border border-[#38BDF8]/30 max-w-[80px] truncate hidden sm:inline">
              {activeToken.chain}
            </span>
          )}
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-[#38BDF8] transition-transform duration-200 ${isOpen ? 'rotate-180 text-white' : ''}`} />
      </button>

      {/* Popup Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#080E1C] border border-[#1E293B] p-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.85)] z-50 animate-in fade-in zoom-in-95 duration-150 space-y-2 backdrop-blur-xl">
          {/* Search Input */}
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search symbol, chain, or 0x..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0E1626] border border-[#1E293B] text-[11px] text-white outline-none focus:border-[#38BDF8]"
              autoFocus
            />
          </div>

          {/* Tokens List */}
          <div className="max-h-52 overflow-y-auto space-y-1.5 pr-0.5 custom-scrollbar">
            {filteredTokens.length > 0 ? (
              filteredTokens.map((tk, idx) => {
                const isSelected =
                  (tk.contractAddress && activeToken.contractAddress
                    ? tk.contractAddress.toLowerCase() === activeToken.contractAddress.toLowerCase()
                    : tk.symbol.toLowerCase() === activeToken.symbol.toLowerCase()) &&
                  tk.chainId === activeToken.chainId;

                return (
                  <button
                    type="button"
                    key={`${tk.symbol}_${tk.chainId}_${tk.contractAddress || idx}`}
                    onClick={() => {
                      onSelectToken(tk);
                      setIsOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-xl flex items-center justify-between transition-all text-left ${
                      isSelected
                        ? 'bg-[#2563EB]/30 border border-[#38BDF8]/60 text-white'
                        : 'hover:bg-[#0E1626] text-[#94A3B8] hover:text-white border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 pr-1">
                      <img
                        src={tk.icon}
                        alt={tk.symbol}
                        className="w-5 h-5 rounded-full object-cover flex-shrink-0"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://assets.coingecko.com/coins/images/279/small/ethereum.png';
                        }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-white">{tk.symbol}</span>
                          {tk.chain && (
                            <span className="text-[8px] font-bold px-1.5 py-0.2 rounded-md bg-[#1E293B] text-[#38BDF8] border border-[#38BDF8]/30">
                              {tk.chain}
                            </span>
                          )}
                        </div>
                        <span className="text-[9px] text-[#64748B] block truncate max-w-[130px]">{tk.name}</span>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0 pl-1">
                      <span className="text-xs font-mono font-bold text-[#38BDF8] block">{tk.balance}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#22C55E] ml-auto mt-0.5" />}
                    </div>
                  </button>
                );
              })
            ) : searchQuery.startsWith('0x') && searchQuery.length === 42 ? (
              <button
                type="button"
                disabled={isSearchingContract}
                onClick={() => handleCustomAdd(searchQuery)}
                className="w-full p-2.5 rounded-xl bg-[#2563EB]/20 border border-[#38BDF8]/40 text-center text-xs font-bold text-[#38BDF8] flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Add Custom Token (0x...)</span>
              </button>
            ) : (
              <div className="text-center py-4 text-[11px] text-[#64748B]">
                No matching tokens found in wallet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TokenSelectDropdown;
