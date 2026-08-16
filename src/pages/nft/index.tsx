import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Sparkles, 
  Search, 
  TrendingUp, 
  Flame, 
  ShieldCheck, 
  Users, 
  Trophy, 
  Wallet,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  Crown
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { api } from '@/lib/api';
import DirectMintModal from '@/components/nft/DirectMintModal';
import toast from 'react-hot-toast';

export interface NFTCollection {
  id: string;
  name: string;
  symbol: string;
  floorPrice: string;
  volume24h: string;
  members: string;
  verified: boolean;
  image: string;
  bannerImage?: string;
  activeGames: string[];
  description: string;
}

export default function NFTHubPage() {
  const router = useRouter();
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState<'trending' | 'gaming' | 'volume'>('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDirectMintOpen, setIsDirectMintOpen] = useState(false);
  const [projectsList, setProjectsList] = useState<any[]>([]);

  useEffect(() => {
    api.nft.listProjects()
      .then((data) => {
        if (data.projects && data.projects.length > 0) {
          setProjectsList(data.projects);
        }
      })
      .catch(console.warn);
  }, []);

  const defaultCollections: NFTCollection[] = [
    {
      id: 'squadcraft-nfts',
      name: 'SquadCraft Official',
      symbol: 'SQUAD',
      floorPrice: '0.00 ETH (Free Mint)',
      volume24h: 'Base Sepolia',
      members: 'Live on Base',
      verified: true,
      image: '/images/chess_3d.jpg',
      activeGames: ['Chess', 'Ludo', 'Checkers'],
      description: 'Official verified tournament avatars and 3D board skinner collection.',
    },
    {
      id: 'base-legends',
      name: 'Base Legends',
      symbol: 'BLEGEND',
      floorPrice: '0.42 ETH',
      volume24h: '124 ETH',
      members: '3,240 Holders',
      verified: true,
      image: '/images/gold_trophy.jpg',
      activeGames: ['Chess', 'Checkers'],
      description: 'Tactical warriors realm token-gated on Base chain.',
    },
  ];

  const displayCollections = projectsList.length > 0
    ? projectsList.map((p) => ({
        id: p._id || p.id,
        name: p.name,
        symbol: p.slug?.toUpperCase() || 'REALM',
        floorPrice: 'Sponsored',
        volume24h: 'Base Sepolia',
        members: 'Community Realm',
        verified: true,
        image: p.logoUrl || '/images/chess_3d.jpg',
        activeGames: ['Chess', 'Checkers', 'Ludo'],
        description: p.description || 'Verified GaaS community arcade realm.',
      }))
    : defaultCollections;

  const filteredCollections = displayCollections.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.symbol.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | NFT Realms & Marketplace</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#6B5BFF]/15 border border-[#6B5BFF]/30 text-[#6B5BFF]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                NFT REALMS & SKINS
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">Multi-Chain GaaS Communities</p>
            </div>
          </div>

          <Link href="/studio">
            <button className="px-3 py-1.5 rounded-xl bg-[#131C31] hover:bg-[#1E293B] border border-[#6B5BFF]/40 text-[#6B5BFF] text-xs font-bold transition-all flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-[#FACC15]" /> Studio
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Direct Mint Hero Banner */}
        <div className="p-5 rounded-3xl bg-gradient-to-r from-[#6B5BFF]/20 via-[#131C31] to-[#00E5FF]/20 border border-[#6B5BFF]/40 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#6B5BFF]/20 text-[#00E5FF] border border-[#6B5BFF]/30">
              Live On Base Sepolia
            </span>
            <span className="text-xs font-mono text-[#FACC15]">Free Mint</span>
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-black text-white uppercase tracking-tight">
              Mint Game-Ready NFT Avatars
            </h2>
            <p className="text-xs text-[#A0AEC0]">
              Unlock 3D board backgrounds, custom kill toasts, and +35% holder XP multipliers directly in-app.
            </p>
          </div>

          <Button
            variant="primary"
            className="w-full py-2.5 text-xs font-bold flex items-center justify-center gap-1.5"
            onClick={() => setIsDirectMintOpen(true)}
          >
            <Sparkles className="w-3.5 h-3.5" /> Direct Mint Onchain
          </Button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search NFT realms, collections, or symbols..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#6B5BFF]"
          />
        </div>

        {/* Collections List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#A0AEC0] px-1">
            <span className="font-bold uppercase tracking-wider text-white">Verified Realms</span>
            <span>{filteredCollections.length} Available</span>
          </div>

          {filteredCollections.map((col) => (
            <div
              key={col.id}
              className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#6B5BFF]/50 transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                    <img src={col.image} alt={col.name} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-xs font-bold text-white">{col.name}</h3>
                      {col.verified && <ShieldCheck className="w-3.5 h-3.5 text-[#00E5FF]" />}
                    </div>
                    <span className="text-[10px] text-[#A0AEC0]">{col.members}</span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-black text-white block font-mono">{col.floorPrice}</span>
                  <span className="text-[10px] text-[#22C55E]">{col.volume24h}</span>
                </div>
              </div>

              <p className="text-[11px] text-[#A0AEC0] line-clamp-1">{col.description}</p>

              <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]/60 text-xs">
                <div className="flex items-center gap-1 text-[10px] text-[#A0AEC0]">
                  <span>Games:</span>
                  <span className="text-[#00E5FF] font-semibold">{col.activeGames.join(', ')}</span>
                </div>
                <Link href={`/game/chess/play`}>
                  <button className="px-3 py-1 rounded-lg bg-[#131C31] hover:bg-[#1E293B] text-white text-[11px] font-bold border border-[#1E293B] transition-colors flex items-center gap-1">
                    Play in Realm <ChevronRight className="w-3 h-3" />
                  </button>
                </Link>
              </div>
            </div>
          ))}
        </div>

      </main>

      {/* Direct Mint Modal */}
      <DirectMintModal
        isOpen={isDirectMintOpen}
        onClose={() => setIsDirectMintOpen(false)}
        onMintSuccess={(nft) => {
          toast.success(`Minted ${nft.name} on Base Sepolia!`, { icon: '✨' });
        }}
      />

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}
