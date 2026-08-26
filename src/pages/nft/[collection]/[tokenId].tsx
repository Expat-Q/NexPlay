import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Share2, 
  ShieldCheck, 
  Check, 
  Zap, 
  ExternalLink, 
  Sparkles,
  SlidersHorizontal,
  Crown,
  Flame,
  Award,
  ChevronRight,
  Trophy
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';

export default function NFTDetailPage() {
  const router = useRouter();
  const { collection, tokenId } = router.query;
  const { address } = useAccount();

  const collectionKey = typeof collection === 'string' ? collection : 'base-legends';
  const tokenNumber = typeof tokenId === 'string' ? tokenId : '284';

  const [isEquipped, setIsEquipped] = useState(false);

  // In production, owner address comes from indexed holdings or OpenSea metadata
  const isOwner = Boolean(address);

  const nftData = {
    name: `Base Legend #${tokenNumber}`,
    collectionName: 'Base Legends',
    tier: 'Legendary',
    tierColor: '#FACC15',
    image: '/images/chess_3d.jpg',
    owner: '0x71C...49b8 (You)',
    contract: '0x8f2...91a2',
    network: 'Base',
    stats: [
      { label: 'Tactics Power', value: '+14', color: '#40A2FF' },
      { label: 'XP Multiplier', value: '1.25x', color: '#FACC15' },
      { label: 'Defense Boost', value: '+8', color: '#22C55E' },
      { label: 'Rarity Score', value: 'Top 5%', color: '#8A43FF' },
    ],
    perks: [
      'In-game avatars and aesthetics',
      'Bonus XP on matches',
      'Access to community events',
    ],
  };

  const handleToggleEquip = () => {
    setIsEquipped(!isEquipped);
    toast.success(isEquipped ? 'Unequipped avatar' : 'Equipped as active game avatar & skin!');
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 21 NFT Details</title>
      </Head>

      {/* Frame 21: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/nft/my-nfts')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase truncate max-w-[200px]">
              {nftData.name}
            </h1>
          </div>

          <button
            onClick={() => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText(window.location.href);
                toast.success('NFT link copied!');
              }
            }}
            className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Breadcrumb Flow Pill */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs">
          <div className="flex items-center gap-1.5 text-[#A0AEC0]">
            <Link href="/nft/my-nfts" className="hover:text-white">20. My NFTs</Link>
            <span>➔</span>
            <span className="text-[#2F69FF] font-bold">21. Details</span>
          </div>

          <Link href="/customization" className="text-[11px] font-bold text-[#40A2FF] flex items-center gap-0.5 hover:underline">
            <span>Next: 22. Studio</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Frame 21: Main Artwork Card */}
        <div className="relative rounded-3xl bg-[#0E1424] border border-[#1E293B] p-4 space-y-4 shadow-xl overflow-hidden">
          
          {/* NFT Image Display */}
          <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-[#080C14] border border-[#1E293B]">
            <img
              src={nftData.image}
              alt={nftData.name}
              className="w-full h-full object-cover"
            />

            {/* Top Rarity Badge */}
            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#080C14]/80 backdrop-blur-md border border-[#FACC15]/40 text-[#FACC15] text-[11px] font-bold flex items-center gap-1 shadow-lg">
              <Crown className="w-3 h-3" />
              <span>{nftData.tier}</span>
            </div>

            {/* Ownership Tag - Verified onchain/wallet holding */}
            {isOwner && (
              <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-[#22C55E]/90 backdrop-blur-md text-white text-[10px] font-bold flex items-center gap-1 shadow-md">
                <Check className="w-3 h-3 stroke-[3]" />
                <span>Owned by You</span>
              </div>
            )}
          </div>

          {/* Title & Collection */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#2F69FF] font-bold uppercase tracking-wider">
                {nftData.collectionName}
              </span>
              <span className="text-[10px] text-[#A0AEC0] font-mono">{nftData.network} Chain</span>
            </div>
            <h2 className="text-xl font-black text-white">{nftData.name}</h2>
          </div>

          {/* Stat Matrix Grid (Frame 21) */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1E293B]">
            {nftData.stats.map((st, i) => (
              <div key={i} className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-0.5">
                <span className="text-[10px] text-[#6B7280] block uppercase tracking-wider">{st.label}</span>
                <span className="text-sm font-bold font-mono" style={{ color: st.color }}>
                  {st.value}
                </span>
              </div>
            ))}
          </div>

        </div>

        {/* Frame 21: In-Game Perks & Utilities */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3 shadow-sm">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#FACC15]" /> In-Game Utilities & Perks
          </h3>

          <div className="space-y-2">
            {nftData.perks.map((p, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-[#A0AEC0]">
                <div className="w-4 h-4 rounded-full bg-[#2F69FF]/15 text-[#2F69FF] flex items-center justify-center flex-shrink-0 mt-0.5 text-[10px] font-bold">
                  ✓
                </div>
                <p className="leading-relaxed">{p}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Step-by-Step Action Flow Buttons */}
        <div className="pt-2 space-y-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => router.push('/customization')}
            icon={<SlidersHorizontal className="w-4 h-4" />}
          >
            Customize Avatar & Skins in Studio (Frame 22)
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => router.push(`/nft/${collectionKey}/leaderboard`)}
            icon={<Trophy className="w-4 h-4 text-[#FACC15]" />}
          >
            View Project Leaderboard (Frame 23)
          </Button>
        </div>

      </main>

    </div>
  );
}
