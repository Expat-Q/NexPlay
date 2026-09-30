import React, { useState } from 'react';
import { 
  Sparkles, 
  RefreshCw, 
  Search, 
  ShieldCheck, 
  Layers, 
  Check, 
  Flame, 
  Zap, 
  Globe, 
  ExternalLink,
  ChevronRight,
  X
} from 'lucide-react';
import { useMultiChainNFTs } from '@/hooks/useMultiChainNFTs';
import { SUPPORTED_CHAINS_INDEX, WalletNFTItem, resolveNftImageUrl, NFT_PLACEHOLDER_IMAGE } from '@/lib/nftDiscovery';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
import toast from 'react-hot-toast';

interface MultiChainDiscoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNFT?: (nft: WalletNFTItem) => void;
  liveUser?: any;
}

export default function MultiChainDiscoveryModal({
  isOpen,
  onClose,
  onSelectNFT,
  liveUser,
}: MultiChainDiscoveryModalProps) {
  const { isLush } = useTheme();
  const {
    nfts,
    allNfts,
    isLoading,
    isRefreshing,
    stats,
    selectedChain,
    setSelectedChain,
    searchQuery,
    setSearchQuery,
    selectedAuraFilter,
    setSelectedAuraFilter,
    refresh,
    effectiveAddress,
  } = useMultiChainNFTs({ autoFetch: isOpen, liveUser });

  const [activeNFT, setActiveNFT] = useState<WalletNFTItem | null>(null);

  if (!isOpen) return null;

  const handleEquip = (nft: WalletNFTItem) => {
    playSound('button');
    if (onSelectNFT) {
      onSelectNFT(nft);
    }
    toast.success(`Equipped ${nft.name} from ${nft.chain}!`, {
      icon: '💎',
      style: {
        borderRadius: '12px',
        background: '#0E1626',
        color: '#fff',
        border: '1px solid #38BDF8',
      },
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className={`w-full max-w-xl rounded-[32px] p-5 sm:p-6 space-y-4 shadow-2xl relative max-h-[92vh] flex flex-col border-4 ${
        isLush 
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] text-[#0F172A]' 
          : 'bg-[#0E1626] border-[#1E293B] text-white'
      }`}>
        
        {/* Header */}
        <div className={`flex items-center justify-between pb-3 border-b ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-md ${
              isLush ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' : 'bg-gradient-to-tr from-[#6366F1] to-[#38BDF8] text-white'
            }`}>
              <Globe className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Multi-Chain NFT Discovery
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0052FF]/20 text-[#38BDF8] border border-[#38BDF8]/40 font-bold">
                  16+ EVM Chains
                </span>
              </div>
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                {effectiveAddress ? `Wallet: ${effectiveAddress.slice(0, 6)}...${effectiveAddress.slice(-4)}` : 'Scan any connected Web3 wallet'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                playSound('button');
                refresh();
              }}
              disabled={isLoading || isRefreshing}
              className={`p-2 rounded-xl border transition-all ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' : 'bg-[#080C14] border-[#1E293B] text-[#38BDF8] hover:bg-[#1E293B]'
              }`}
              title="Rescan all blockchains"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing || isLoading ? 'animate-spin text-[#22C55E]' : ''}`} />
            </button>
            <button
              onClick={() => {
                playSound('button');
                onClose();
              }}
              className="w-8 h-8 flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-6 h-6 object-contain filter drop-shadow" />
            </button>
          </div>
        </div>

        {/* Discovery Telemetry HUD */}
        <div className={`p-3 rounded-2xl border flex items-center justify-between text-xs ${
          isLush ? 'bg-white/80 border-[#BBF7D0]' : 'bg-[#080C14]/90 border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-3 sm:gap-4">
            <div>
              <span className="text-[10px] text-[#64748B] block">Clean NFTs</span>
              <strong className="text-sm font-game text-[#38BDF8]">{allNfts.length} Total</strong>
            </div>
            <div className="h-6 w-px bg-slate-700/40" />
            <div>
              <span className="text-[10px] text-[#64748B] block">On-Chain Verified</span>
              <strong className="text-sm font-game text-[#22C55E]">{stats.onchainCount} NFTs</strong>
            </div>
            <div className="h-6 w-px bg-slate-700/40" />
            <div>
              <span className="text-[10px] text-[#64748B] block">Scan Latency</span>
              <strong className="text-sm font-game text-[#F59E0B]">{stats.executionTimeMs}ms</strong>
            </div>
          </div>
          
          {/* Anti-Scam Shield Status */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#22C55E] text-[10px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Anti-Scam Shield Active</span>
            {stats.spamFilteredCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#EF4444]/20 text-[#EF4444] text-[9px]">
                {stats.spamFilteredCount} blocked
              </span>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, collection, or contract..."
              className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
                isLush 
                  ? 'bg-white border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' 
                  : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
              }`}
            />
          </div>

          {/* Aura Tier Filter */}
          <div className="flex items-center gap-1">
            {['all', 'mythic', 'diamond', 'gold'].map((tier) => (
              <button
                key={tier}
                onClick={() => {
                  playSound('button');
                  setSelectedAuraFilter(tier);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-game uppercase tracking-wider transition-all border ${
                  selectedAuraFilter === tier
                    ? isLush ? 'bg-[#22C55E] text-white border-[#22C55E]' : 'bg-[#2563EB] text-white border-[#60A5FA]'
                    : isLush ? 'bg-white border-[#BBF7D0] text-[#475569]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        {/* Chain Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => {
              playSound('button');
              setSelectedChain('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
              selectedChain === 'all'
                ? isLush ? 'bg-[#22C55E] text-white border-[#22C55E] shadow-sm' : 'bg-[#00E5FF]/20 text-[#00E5FF] border-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.3)]'
                : isLush ? 'bg-white border-[#BBF7D0] text-[#475569]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8] hover:text-white'
            }`}
          >
            All Chains ({SUPPORTED_CHAINS_INDEX.length})
          </button>
          {SUPPORTED_CHAINS_INDEX.map((c) => {
            const count = stats.chainBreakdown[c.name] || 0;
            const isSelected = selectedChain.toLowerCase() === c.name.toLowerCase() || selectedChain.toLowerCase() === c.slug.toLowerCase();
            return (
              <button
                key={c.slug}
                onClick={() => {
                  playSound('button');
                  setSelectedChain(c.slug);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all border ${
                  isSelected
                    ? isLush ? 'bg-[#22C55E] text-white border-[#22C55E] shadow-sm' : 'bg-[#2563EB] text-white border-[#60A5FA] shadow-[0_0_10px_rgba(37,99,235,0.4)]'
                    : isLush ? 'bg-white border-[#BBF7D0] text-[#475569]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8] hover:text-white'
                }`}
              >
                <img src={c.logo} alt={c.name} className="w-3.5 h-3.5 rounded-full object-contain" />
                <span>{c.name}</span>
                {count > 0 && (
                  <span className="text-[9px] px-1 rounded-full bg-emerald-500/20 text-emerald-400 font-black">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* NFT Gallery Grid */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3 min-h-[260px] max-h-[380px]">
          {isLoading ? (
            <div className="py-16 text-center space-y-3">
              <RefreshCw className="w-8 h-8 mx-auto text-[#00E5FF] animate-spin" />
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Scanning 16+ EVM chains in parallel across decentralized indexers...
              </p>
            </div>
          ) : nfts.length === 0 ? (
            <div className={`py-12 text-center space-y-2 rounded-2xl border p-4 ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                No NFTs found matching this filter. Try selecting "All Chains".
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {nfts.map((nft) => {
                const isSelected = activeNFT?.id === nft.id;
                return (
                  <div
                    key={nft.id}
                    onClick={() => {
                      playSound('button');
                      setActiveNFT(nft);
                    }}
                    className={`relative rounded-2xl p-2.5 cursor-pointer transition-all border-2 group flex flex-col items-center text-center ${
                      isSelected
                        ? isLush
                          ? 'bg-white border-[#22C55E] shadow-[0_0_15px_rgba(34,197,94,0.4)] scale-[1.02]'
                          : 'bg-[#1E293B] border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.4)] scale-[1.02]'
                        : isLush
                        ? 'bg-white/80 border-[#BBF7D0] hover:border-[#86EFAC] shadow-sm'
                        : 'bg-[#080C14] border-[#1E293B] hover:border-[#38BDF8]/50 hover:bg-[#0E1626]'
                    }`}
                  >
                    {/* Chain Badge */}
                    <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-xs text-[9px] font-bold text-white border border-white/20 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: nft.signatureColor }} />
                      <span>{nft.chain}</span>
                    </div>

                    {/* Aura Badge */}
                    <div className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40 text-[9px] font-game uppercase">
                      {nft.auraTier}
                    </div>

                    {/* Image Preview */}
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-black/20 border border-black/10 mt-5 mb-2 relative">
                      <img
                        src={resolveNftImageUrl(nft.image)}
                        alt={nft.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE;
                        }}
                      />
                    </div>

                    {/* Meta info */}
                    <h4 className={`text-xs font-bold tracking-tight truncate w-full ${
                      isLush ? 'text-[#0F172A]' : 'text-white'
                    }`}>
                      {nft.name}
                    </h4>
                    <span className={`text-[10px] truncate w-full ${
                      isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
                    }`}>
                      {nft.collection}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions & Active NFT 3-Pillar Preview */}
        {activeNFT && (
          <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#38BDF8]/40'
          }`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={resolveNftImageUrl(activeNFT.image)}
                alt={activeNFT.name}
                className="w-10 h-10 rounded-xl object-cover border border-white/10"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE;
                }}
              />
              <div className="min-w-0">
                <h4 className="text-xs font-game text-white truncate">{activeNFT.name}</h4>
                <p className="text-[10px] text-[#38BDF8] truncate">
                  Suggested Style: <strong>{activeNFT.pieceStyleSuggestion}</strong> • Trail: <strong>{activeNFT.trailVfxSuggestion}</strong>
                </p>
              </div>
            </div>
            <button
              onClick={() => handleEquip(activeNFT)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white font-game text-xs shadow-lg flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Equip NFT</span>
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
