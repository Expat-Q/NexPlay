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
  Eye
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';

export interface WalletNFT {
  id: string;
  tokenId: string;
  name: string;
  collection: string;
  collectionId: string;
  image: string;
  attributes: { trait_type: string; value: string }[];
  isEquipped: boolean;
}

export default function MyNFTsPage() {
  const router = useRouter();
  const { address } = useAccount();

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [equippedTokenId, setEquippedTokenId] = useState<string>('284');

  const walletNFTs: WalletNFT[] = [];

  const filteredNFTs = walletNFTs.filter((nft) => {
    if (selectedCollection === 'all') return true;
    return nft.collectionId === selectedCollection;
  });

  const handleEquip = (nft: WalletNFT, e: React.MouseEvent) => {
    e.stopPropagation();
    setEquippedTokenId(nft.tokenId);
    toast.success(`Equipped ${nft.name} as active in-game avatar!`, { icon: '👑' });
  };

  const handleOpenDetails = (nft: WalletNFT) => {
    router.push(`/nft/${nft.collectionId}/${nft.tokenId}`);
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 20 My NFTs</title>
      </Head>

      {/* Frame 20: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/nft')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                MY WALLET NFTS
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">
                {mounted ? (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Onchain Inventory') : 'Onchain Inventory'}
              </p>
            </div>
          </div>

          <Link href="/customization">
            <button className="px-3 py-1.5 rounded-xl bg-[#2F69FF] text-white text-xs font-semibold flex items-center gap-1 shadow-sm hover:bg-[#2557D6]">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Studio (22)
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Navigation Step Indicator */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-[#131C31] via-[#0E1424] to-[#131C31] border border-[#1E293B] flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#40A2FF] bg-[#2F69FF]/15 px-2 py-0.5 rounded-lg border border-[#2F69FF]/30">
              Frame 20
            </span>
            <span className="text-xs text-[#A0AEC0]">Tap any NFT to view Details (Frame 21)</span>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B7280]" />
        </div>

        {/* Collection Filter Dropdown / Pills */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1 overflow-x-auto scrollbar-none">
          {[
            { id: 'all', label: 'All Collections' },
            { id: 'base-legends', label: 'Base Legends' },
            { id: 'cyber-punks', label: 'Cyber Punks' },
            { id: 'ape-warriors', label: 'Ape Warriors' },
          ].map((col) => {
            const isActive = selectedCollection === col.id;
            return (
              <button
                key={col.id}
                onClick={() => setSelectedCollection(col.id)}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-[#2F69FF] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {col.label}
              </button>
            );
          })}
        </div>

        {/* NFT Grid (Frame 20) */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          {filteredNFTs.length === 0 ? (
            <div className="col-span-2 p-8 text-center text-[#A0AEC0] bg-[#0E1424] rounded-2xl border border-[#1E293B]">
              No NFTs found in your wallet
            </div>
          ) : (
            filteredNFTs.map((nft) => {
              const isEquipped = equippedTokenId === nft.tokenId;
              return (
                <div
                  key={nft.id}
                  onClick={() => handleOpenDetails(nft)}
                  className={`p-3 rounded-2xl border space-y-2.5 transition-all shadow-sm cursor-pointer hover:border-[#2F69FF] ${
                    isEquipped 
                      ? 'bg-[#131C31] border-[#2F69FF] ring-1 ring-[#2F69FF]' 
                      : 'bg-[#0E1424] border-[#1E293B]'
                  }`}
                >
                  {/* NFT Image Container */}
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B]">
                    <img
                      src={nft.image}
                      alt={nft.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform"
                    />
                    {isEquipped && (
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#2F69FF] text-white text-[9px] font-bold shadow-md flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" /> Equipped
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-mono flex items-center gap-1 backdrop-blur-sm">
                      <Eye className="w-2.5 h-2.5" /> View Details (21)
                    </div>
                  </div>

                  {/* Info */}
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-[#A0AEC0] uppercase tracking-wider block">
                      {nft.collection}
                    </span>
                    <h4 className="text-xs font-bold text-white truncate">
                      {nft.name}
                    </h4>
                  </div>

                  {/* Attributes Mini Pill */}
                  <div className="flex flex-wrap gap-1">
                    {nft.attributes.slice(0, 2).map((attr, idx) => (
                      <span 
                        key={idx}
                        className="text-[9px] text-[#6B7280] bg-[#080C14] px-1.5 py-0.5 rounded border border-[#1E293B]"
                      >
                        {attr.value}
                      </span>
                    ))}
                  </div>

                  {/* Action Button */}
                  <button
                    onClick={(e) => handleEquip(nft, e)}
                    className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1 border ${
                      isEquipped
                        ? 'bg-[#22C55E]/15 border-[#22C55E]/30 text-[#22C55E]'
                        : 'bg-[#080C14] hover:bg-[#2F69FF] border-[#1E293B] text-white'
                    }`}
                  >
                    {isEquipped ? 'Active Avatar ✓' : 'Equip as Avatar'}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Studio & Progression Flow Action Cards */}
        <div className="space-y-2 pt-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => router.push('/customization')}
            icon={<SlidersHorizontal className="w-4 h-4" />}
          >
            Open Customization Studio (Frame 22)
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => router.push('/level')}
            icon={<Zap className="w-4 h-4 text-[#FACC15]" />}
          >
            View Level & XP Perks (Frame 24)
          </Button>
        </div>

      </main>

      {/* Frame 20: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
