import React, { useState } from 'react';
import { Sparkles, RefreshCw, Globe, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';
import { useMultiChainNFTs } from '@/hooks/useMultiChainNFTs';
import { SUPPORTED_CHAINS_INDEX, WalletNFTItem } from '@/lib/nftDiscovery';

interface EquipNftAvatarModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatar: string;
  onAvatarEquipped: (newAvatarUrl: string) => void;
  username: string;
  liveUser?: any;
}

export default function EquipNftAvatarModal({
  isOpen,
  onClose,
  currentAvatar,
  onAvatarEquipped,
  liveUser,
}: EquipNftAvatarModalProps) {
  const { isLush } = useTheme();
  const {
    nfts,
    isLoading,
    isRefreshing,
    selectedChain,
    setSelectedChain,
    refresh,
    effectiveAddress,
  } = useMultiChainNFTs({ autoFetch: isOpen, liveUser });

  const [selectedNft, setSelectedNft] = useState<WalletNFTItem | null>(null);
  const [isEquipping, setIsEquipping] = useState(false);

  if (!isOpen) return null;

  const handleEquip = async () => {
    if (!selectedNft) return;
    playSound('button');
    setIsEquipping(true);

    try {
      // 1. Cache immediately in localStorage for instant universal UI reflection
      if (typeof window !== 'undefined') {
        localStorage.setItem('equipped_nft_avatar', selectedNft.image);
        localStorage.setItem('bsf_user_avatar', selectedNft.image);
        localStorage.setItem('bsf_selected_champion', JSON.stringify({
          name: selectedNft.name,
          image: selectedNft.image,
          collection: selectedNft.collection,
          chain: selectedNft.chain,
        }));

        try {
          const storedProfile = localStorage.getItem('bsf_user_profile');
          const parsed = storedProfile ? JSON.parse(storedProfile) : {};
          parsed.avatar = selectedNft.image;
          parsed.pfp = selectedNft.image;
          parsed.equippedNft = selectedNft;
          localStorage.setItem('bsf_user_profile', JSON.stringify(parsed));
        } catch (e) {}

        window.dispatchEvent(new CustomEvent('bsf_avatar_updated', { detail: selectedNft.image }));
      }

      // 2. Persist to MongoDB backend across devices
      if (effectiveAddress) {
        await api.users.update(effectiveAddress.toLowerCase(), {
          avatarUrl: selectedNft.image,
          profile: {
            avatar: selectedNft.image,
            equippedNft: selectedNft,
          }
        }).catch(console.warn);
      }

      if (liveUser?.id) {
        await api.users.update(liveUser.id, {
          avatarUrl: selectedNft.image,
          profile: {
            avatar: selectedNft.image,
            equippedNft: selectedNft,
          }
        }).catch(console.warn);
      }

      onAvatarEquipped(selectedNft.image);
      toast.success(`Equipped ${selectedNft.name} as your avatar!`, {
        icon: '💎',
        style: {
          borderRadius: '12px',
          background: '#0E1626',
          color: '#fff',
          border: '1px solid #38BDF8',
        },
      });
      onClose();
    } catch (err: any) {
      console.error('Equip error:', err);
      toast.error('Failed to equip NFT avatar.');
    } finally {
      setIsEquipping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className={`w-full max-w-lg rounded-[32px] p-5 space-y-4 shadow-2xl relative max-h-[90vh] flex flex-col border-4 ${
        isLush 
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] text-[#0F172A]' 
          : 'bg-[#0F172A] border-[#1E293B] text-white'
      }`}>
        
        {/* Header */}
        <div className={`flex items-center justify-between pb-3 border-b ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shadow-md ${
              isLush ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' : 'bg-gradient-to-tr from-[#6366F1] to-[#38BDF8] text-white'
            }`}>
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`text-sm font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Multi-Chain NFT Avatar
              </h3>
              <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                {effectiveAddress ? `Wallet: ${effectiveAddress.slice(0, 6)}...${effectiveAddress.slice(-4)}` : 'Select any NFT you own across 16+ EVM chains'}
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
              className={`p-1.5 rounded-xl border transition-all ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#15803D]' : 'bg-[#080C14] border-[#1E293B] text-[#38BDF8]'
              }`}
              title="Rescan on-chain assets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing || isLoading ? 'animate-spin text-[#22C55E]' : ''}`} />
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

        {/* Chain Selector Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
          <button
            onClick={() => {
              playSound('button');
              setSelectedChain('all');
            }}
            className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border transition-all ${
              selectedChain === 'all'
                ? isLush ? 'bg-[#22C55E] text-white border-[#22C55E]' : 'bg-[#2563EB] text-white border-[#60A5FA]'
                : isLush ? 'bg-white border-[#BBF7D0] text-[#475569]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
            }`}
          >
            All Chains
          </button>
          {SUPPORTED_CHAINS_INDEX.slice(0, 8).map((c) => {
            const isSelected = selectedChain.toLowerCase() === c.name.toLowerCase() || selectedChain.toLowerCase() === c.slug.toLowerCase();
            return (
              <button
                key={c.slug}
                onClick={() => {
                  playSound('button');
                  setSelectedChain(c.slug);
                }}
                className={`px-2 py-1 rounded-xl font-bold whitespace-nowrap flex items-center gap-1 border transition-all ${
                  isSelected
                    ? isLush ? 'bg-[#22C55E] text-white border-[#22C55E]' : 'bg-[#2563EB] text-white border-[#60A5FA]'
                    : isLush ? 'bg-white border-[#BBF7D0] text-[#475569]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                }`}
              >
                <img src={c.logo} alt={c.name} className="w-3 h-3 rounded-full object-contain" />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        {/* NFT Grid Container */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3 min-h-[220px] max-h-[360px]">
          {isLoading ? (
            <div className="py-12 text-center space-y-2">
              <RefreshCw className="w-6 h-6 mx-auto text-[#22C55E] animate-spin" />
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Scanning 16+ EVM chains for verified NFTs...</p>
            </div>
          ) : nfts.length === 0 ? (
            <div className={`py-8 text-center space-y-2 rounded-2xl border p-4 ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>No NFTs detected in connected wallet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {nfts.map((nft) => {
                const isSelected = selectedNft?.id === nft.id || (!selectedNft && currentAvatar === nft.image);
                return (
                  <div
                    key={nft.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedNft(nft);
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
                    <div className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-full bg-black/70 text-[8px] font-bold text-white border border-white/20">
                      {nft.chain}
                    </div>

                    {/* Checkmark indicator */}
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full flex items-center justify-center shadow-md">
                        <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-5 h-5 object-contain" />
                      </div>
                    )}

                    {/* Image Preview */}
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-black/10 border border-black/10 mt-3 mb-2 relative">
                      <img
                        src={nft.image}
                        alt={nft.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/images/nfts/based_fella.png';
                        }}
                      />
                    </div>

                    {/* Meta info */}
                    <h4 className={`text-[11px] font-bold tracking-tight truncate w-full ${
                      isLush ? 'text-[#0F172A]' : 'text-white'
                    }`}>
                      {nft.name}
                    </h4>
                    <span className={`text-[9px] truncate w-full ${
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

        {/* Footer Actions */}
        <div className={`border-t pt-3 flex items-center gap-2 ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className={`flex-1 py-3 rounded-2xl border font-game text-xs transition-all ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#166534] hover:bg-[#F0FDF4]' : 'bg-[#080C14] hover:bg-[#1E293B] text-[#94A3B8] border-[#1E293B]'
            }`}
          >
            Cancel
          </button>
          <button
            disabled={!selectedNft || isEquipping}
            onClick={handleEquip}
            className={`flex-1 py-3 text-xs shadow-lg flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
              selectedNft && !isEquipping
                ? isLush ? 'game-pill-btn game-pill-green' : 'rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white font-game'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed rounded-2xl font-game'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEquipping ? 'Equipping...' : 'Equip as PFP'}</span>
          </button>
        </div>

      </div>
    </div>
  );
}
