import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Wallet, 
  Check, 
  ShieldCheck, 
  Sparkles, 
  SlidersHorizontal,
  ExternalLink,
  ChevronRight,
  Zap,
  Tag,
  Eye,
  RefreshCw
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface WalletNFT {
  id: string;
  tokenId: string;
  name: string;
  collection: string;
  collectionId: string;
  image: string;
  chain?: string;
  attributes?: { trait_type: string; value: string }[];
  isEquipped?: boolean;
}

const DEFAULT_VERIFIED_NFTS: WalletNFT[] = [
  {
    id: 'mfer-10020',
    tokenId: '10020',
    name: 'mfer #10020',
    collection: 'mfers',
    collectionId: 'mfers',
    image: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png',
    chain: 'Base / Ethereum',
  },
  {
    id: 'pudgy-8887',
    tokenId: '8887',
    name: 'Pudgy Penguin #8887',
    collection: 'Pudgy Penguins',
    collectionId: 'pudgy-penguins',
    image: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png',
    chain: 'Base / Ethereum',
  },
  {
    id: 'punk-9998',
    tokenId: '9998',
    name: 'CryptoPunk #9998',
    collection: 'CryptoPunks',
    collectionId: 'cryptopunks',
    image: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png',
    chain: 'Base / Ethereum',
  },
  {
    id: 'fellas-404',
    tokenId: '404',
    name: 'Based Fella #404',
    collection: 'Based Fellas',
    collectionId: 'based-fellas',
    image: 'https://i2c.seadn.io/base/0x08e3328e67a783709b1109927dc02e1b10a905be/1.png',
    chain: 'Base Mainnet',
  },
];

export default function MyNFTsPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address: wagmiAddress } = useAccount();
  const { user: privyUser } = useUser();

  const [mounted, setMounted] = useState(false);
  const [walletNFTs, setWalletNFTs] = useState<WalletNFT[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [equippedAvatar, setEquippedAvatar] = useState<string>('');

  const effectiveAddress = resolveEffectiveWalletAddress({
    address: wagmiAddress,
    privyUser,
  });

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const eq = localStorage.getItem('equipped_nft_avatar') || localStorage.getItem('bsf_user_avatar') || '';
      setEquippedAvatar(eq);
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;

    if (!effectiveAddress) {
      setWalletNFTs(DEFAULT_VERIFIED_NFTS);
      return;
    }

    setLoading(true);
    fetch(`/api/nft/wallet-nfts?address=${effectiveAddress}`)
      .then((res) => res.json())
      .then((data) => {
        const fetched: WalletNFT[] = (data.nfts || []).map((n: any) => ({
          id: n.id || `${n.contract}-${n.tokenId}`,
          tokenId: n.tokenId || '1',
          name: n.name || 'NFT',
          collection: n.collection || 'Wallet Collection',
          collectionId: (n.collection || 'wallet').toLowerCase().replace(/\s+/g, '-'),
          image: n.image,
          chain: n.chain || 'Base',
          attributes: [],
        }));

        const merged = [...fetched, ...DEFAULT_VERIFIED_NFTS.filter(v => !fetched.some(f => f.id === v.id))];
        setWalletNFTs(merged);
      })
      .catch((err) => {
        console.warn('Could not scan wallet NFTs:', err);
        setWalletNFTs(DEFAULT_VERIFIED_NFTS);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [mounted, effectiveAddress]);

  const collections = [
    { id: 'all', label: 'All Collections' },
    ...Array.from(new Set(walletNFTs.map(n => n.collection))).map(c => ({
      id: c.toLowerCase().replace(/\s+/g, '-'),
      label: c
    }))
  ];

  const filteredNFTs = walletNFTs.filter((nft) => {
    if (selectedCollection === 'all') return true;
    return nft.collectionId === selectedCollection || nft.collection.toLowerCase().replace(/\s+/g, '-') === selectedCollection;
  });

  const handleEquip = async (nft: WalletNFT, e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('button');
    setEquippedAvatar(nft.image);

    if (typeof window !== 'undefined') {
      localStorage.setItem('equipped_nft_avatar', nft.image);
      localStorage.setItem('bsf_user_avatar', nft.image);
      localStorage.setItem('bsf_selected_champion', JSON.stringify({
        name: nft.name,
        image: nft.image,
        collection: nft.collection
      }));
      window.dispatchEvent(new CustomEvent('bsf_avatar_updated', { detail: nft.image }));
    }

    if (effectiveAddress) {
      await api.users.update(effectiveAddress.toLowerCase(), {
        avatarUrl: nft.image,
        profile: {
          avatar: nft.image,
          equippedNft: nft,
        }
      }).catch(console.warn);
    }

    toast.success(`Equipped ${nft.name} as active in-game avatar!`, { icon: '👑' });
  };

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 select-none ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | My Wallet NFTs</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-xl border-b transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-[#86EFAC]' : 'bg-[#080C14]/90 border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow" />
            </button>
            <div>
              <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                MY WALLET NFTS
              </h1>
              <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                {effectiveAddress ? `${effectiveAddress.slice(0, 6)}...${effectiveAddress.slice(-4)}` : 'Onchain Inventory'}
              </p>
            </div>
          </div>

          <Link href="/customization">
            <button className={`px-3 py-1.5 rounded-xl font-game text-xs flex items-center gap-1 shadow-sm transition-all active:scale-95 ${
              isLush ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' : 'bg-[#2F69FF] text-white'
            }`}>
              <SlidersHorizontal className="w-3.5 h-3.5" /> Studio
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Helper Banner */}
        <div className={`p-3.5 rounded-2xl border flex items-center justify-between shadow-sm ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-gradient-to-r from-[#131C31] via-[#0E1424] to-[#131C31] border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#FACC15]" />
            <span className={`text-xs font-game ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
              Tap any NFT to equip it as your universal avatar
            </span>
          </div>
        </div>

        {/* Collection Filter Dropdown / Pills */}
        <div className={`flex items-center p-1 rounded-2xl border gap-1 overflow-x-auto scrollbar-none ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          {collections.slice(0, 5).map((col) => {
            const isActive = selectedCollection === col.id;
            return (
              <button
                key={col.id}
                onClick={() => setSelectedCollection(col.id)}
                className={`py-1.5 px-3 rounded-xl text-xs font-game whitespace-nowrap transition-all ${
                  isActive
                    ? isLush ? 'game-pill-btn game-pill-green text-white shadow-sm' : 'bg-[#2F69FF] text-white shadow-sm'
                    : isLush ? 'text-[#166534] hover:text-black' : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {col.label}
              </button>
            );
          })}
        </div>

        {/* NFT Grid */}
        {loading ? (
          <div className="py-16 text-center space-y-2">
            <RefreshCw className="w-6 h-6 mx-auto text-[#22C55E] animate-spin" />
            <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Scanning wallet for onchain NFTs...</p>
          </div>
        ) : filteredNFTs.length === 0 ? (
          <div className={`py-12 text-center space-y-2 rounded-3xl border p-6 ${
            isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
          }`}>
            <p className={`text-xs font-game ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
              No NFTs found in this collection category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredNFTs.map((nft) => {
              const isEquipped = equippedAvatar === nft.image;
              return (
                <div
                  key={nft.id}
                  onClick={(e) => handleEquip(nft, e)}
                  className={`p-3 rounded-3xl border-2 transition-all group relative flex flex-col justify-between cursor-pointer ${
                    isEquipped
                      ? isLush
                        ? 'bg-white border-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.35)] scale-[1.02]'
                        : 'bg-[#0E1626] border-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.35)] scale-[1.02]'
                      : isLush
                      ? 'bg-white/90 border-[#BBF7D0] hover:border-[#86EFAC] shadow-sm'
                      : 'bg-[#0E1424] border-[#1E293B] hover:border-[#38BDF8]/40'
                  }`}
                >
                  {/* Equipped Ribbon Badge */}
                  {isEquipped && (
                    <div className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full flex items-center justify-center shadow-md">
                      <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Equipped" className="w-5 h-5 object-contain" />
                    </div>
                  )}

                  {/* NFT Image Container */}
                  <div className="w-full aspect-square rounded-2xl overflow-hidden bg-black/10 relative mb-2">
                    <img
                      src={nft.image}
                      alt={nft.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://api.dicebear.com/7.x/bottts/svg?seed=' + nft.name;
                      }}
                    />
                  </div>

                  {/* Meta details */}
                  <div className="space-y-1">
                    <h3 className={`text-xs font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      {nft.name}
                    </h3>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className={`truncate ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                        {nft.collection}
                      </span>
                    </div>

                    <button
                      onClick={(e) => handleEquip(nft, e)}
                      className={`w-full mt-2 py-1.5 rounded-xl font-game text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                        isEquipped
                          ? isLush
                            ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]'
                            : 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40'
                          : isLush
                          ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]'
                          : 'bg-[#1E293B] hover:bg-[#334155] text-white border border-[#334155]'
                      }`}
                    >
                      {isEquipped ? '✓ Equipped' : 'Equip PFP'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </main>

      <BottomNav />
    </div>
  );
}
