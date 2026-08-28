import React, { useState, useEffect } from 'react';
import { Sparkles, Check, ExternalLink, ShieldCheck, X, RefreshCw } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { api } from '@/lib/api';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';

export interface NFTItem {
  id: string;
  name: string;
  collection: string;
  image: string;
  chain?: string;
  isOnchain?: boolean;
}

// Top-tier verified base collections available for selection as fallback/demo
const VERIFIED_COLLECTION_NFTS: NFTItem[] = [
  {
    id: 'mfer-10020',
    name: 'mfer #10020',
    collection: 'mfers',
    image: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png',
    chain: 'Base / Ethereum',
    isOnchain: true,
  },
  {
    id: 'pudgy-8887',
    name: 'Pudgy Penguin #8887',
    collection: 'Pudgy Penguins',
    image: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png',
    chain: 'Base / Ethereum',
    isOnchain: true,
  },
  {
    id: 'punk-9998',
    name: 'CryptoPunk #9998',
    collection: 'CryptoPunks',
    image: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png',
    chain: 'Base / Ethereum',
    isOnchain: true,
  },
  {
    id: 'fellas-404',
    name: 'Based Fella #404',
    collection: 'Based Fellas',
    image: 'https://i2c.seadn.io/base/0x08e3328e67a783709b1109927dc02e1b10a905be/1.png',
    chain: 'Base Mainnet',
    isOnchain: true,
  },
  {
    id: 'cyberkong-772',
    name: 'CyberKong #772',
    collection: 'CyberKongz',
    image: 'https://i2c.seadn.io/ethereum/0x57a204aa1042f6e66dd7730813f4024114d74f37/1000.png',
    chain: 'Base / Ethereum',
    isOnchain: true,
  },
];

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
  username,
  liveUser,
}: EquipNftAvatarModalProps) {
  const { address: wagmiAddress } = useAccount();
  const { user: privyUser } = useUser();
  const { isLush } = useTheme();

  const [walletNfts, setWalletNfts] = useState<NFTItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedNft, setSelectedNft] = useState<NFTItem | null>(null);
  const [isEquipping, setIsEquipping] = useState(false);

  // Resolve wallet address universally for both Web3 and Social login users
  const effectiveAddress = resolveEffectiveWalletAddress({
    address: wagmiAddress,
    privyUser,
    liveUser,
  });

  // Fetch real onchain NFTs from connected wallet
  useEffect(() => {
    if (!isOpen) return;

    if (!effectiveAddress) {
      setWalletNfts(VERIFIED_COLLECTION_NFTS);
      return;
    }

    setLoading(true);
    fetch(`/api/nft/wallet-nfts?address=${effectiveAddress}`)
      .then((res) => res.json())
      .then((data) => {
        const fetched: NFTItem[] = (data.nfts || []).map((n: any) => ({
          id: n.id || `${n.contract}-${n.tokenId}`,
          name: n.name || 'NFT',
          collection: n.collection || 'Wallet Collection',
          image: n.image,
          chain: n.chain || 'Base',
          isOnchain: n.isOnchain ?? true,
        }));

        // Merge user's onchain NFTs with top-tier collection NFTs
        const merged = [...fetched, ...VERIFIED_COLLECTION_NFTS.filter(v => !fetched.some(f => f.id === v.id))];
        setWalletNfts(merged);
      })
      .catch((err) => {
        console.warn('Could not query NFT assets, using fallback verified collection:', err);
        setWalletNfts(VERIFIED_COLLECTION_NFTS);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isOpen, effectiveAddress]);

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
          collection: selectedNft.collection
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
      <div className={`w-full max-w-md rounded-[32px] p-5 space-y-4 shadow-2xl relative max-h-[90vh] flex flex-col border-4 ${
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
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`text-sm font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Equip Wallet NFT PFP
              </h3>
              <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                {effectiveAddress ? `Wallet: ${effectiveAddress.slice(0, 6)}...${effectiveAddress.slice(-4)}` : 'Select any NFT you own as in-game PFP'}
              </p>
            </div>
          </div>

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

        {/* NFT Grid Container */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3 min-h-[220px]">
          {loading ? (
            <div className="py-12 text-center space-y-2">
              <RefreshCw className="w-6 h-6 mx-auto text-[#22C55E] animate-spin" />
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Scanning wallet for verified NFTs...</p>
            </div>
          ) : walletNfts.length === 0 ? (
            <div className={`py-8 text-center space-y-2 rounded-2xl border p-4 ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>No NFTs detected in connected wallet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {walletNfts.map((nft) => {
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
                    {/* Checkmark indicator */}
                    {isSelected && (
                      <div className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full flex items-center justify-center shadow-md">
                        <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-5 h-5 object-contain" />
                      </div>
                    )}

                    {/* Image Preview */}
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-black/10 border border-black/10 mb-2 relative">
                      <img
                        src={nft.image}
                        alt={nft.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://api.dicebear.com/7.x/bottts/svg?seed=' + nft.name;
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
