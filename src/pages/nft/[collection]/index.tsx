import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  ShieldCheck, 
  Users, 
  Trophy, 
  Flame, 
  Swords, 
  Sparkles,
  ChevronRight,
  ExternalLink,
  Wallet,
  Play,
  Gamepad2
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import GameSprite from '@/components/ui/GameSprite';
import { playSound } from '@/utils/sound';

export default function ProjectRealmPage() {
  const router = useRouter();
  const { collection } = router.query;
  const collectionKey = typeof collection === 'string' ? collection : 'based-fellas';

  const [activeTab, setActiveTab] = useState<'overview' | 'games' | 'tournaments' | 'leaderboard'>('overview');
  const [projectData, setProjectData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [realmTournaments, setRealmTournaments] = useState<any[]>([]);

  useEffect(() => {
    if (!collectionKey) return;
    setIsLoading(true);
    fetch(`/api/nft/collection?query=${encodeURIComponent(collectionKey)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.collection) {
          setProjectData(data.collection);
        } else {
          setProjectData({
            name: collectionKey.replace(/-/g, ' ').toUpperCase(),
            symbol: 'NFT',
            floorPrice: '0.15 ETH',
            totalVolume: '45 ETH',
            totalSupply: 5000,
            imageUrl: '/images/chess_3d.jpg',
            description: `Official ${collectionKey} Gaming Realm. Holders unlock exclusive tournaments, custom board skins, and 1.5x XP multipliers.`,
          });
        }
      })
      .catch(() => {
        setProjectData({
          name: collectionKey.replace(/-/g, ' ').toUpperCase(),
          symbol: 'NFT',
          floorPrice: '0.15 ETH',
          totalVolume: '45 ETH',
          totalSupply: 5000,
          imageUrl: '/images/chess_3d.jpg',
          description: `Official ${collectionKey} Gaming Realm. Holders unlock exclusive tournaments, custom board skins, and 1.5x XP multipliers.`,
        });
      })
      .finally(() => setIsLoading(false));

    // Fetch live tournaments
    fetch('/api/tournaments/list')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.tournaments)) {
          const matched = data.tournaments.filter((t: any) =>
            (t.organizerName && t.organizerName.toLowerCase().includes(collectionKey.toLowerCase())) ||
            (t.name && t.name.toLowerCase().includes(collectionKey.toLowerCase()))
          );
          setRealmTournaments(matched);
        }
      })
      .catch(() => {});
  }, [collectionKey]);

  const games = [
    {
      id: 'chess',
      name: 'Rapid Blitz Chess 3D',
      desc: '5-minute timed speed chess with project custom skins.',
      image: '/images/chess_3d.jpg',
    },
    {
      id: 'checkers',
      name: 'Tactical 8x8 Checkers 3D',
      desc: 'Jump-heavy fast checkers arena with community rankings.',
      image: '/images/checkers_3d.jpg',
    },
    {
      id: 'ludo',
      name: '4-Player Token Race Ludo 3D',
      desc: 'Real-time 3D dice physics with 4-way prize pools.',
      image: '/images/ludo_3d.jpg',
    }
  ];

  const name = projectData?.name || collectionKey.replace(/-/g, ' ').toUpperCase();
  const image = projectData?.imageUrl || projectData?.bannerUrl || '/images/chess_3d.jpg';

  return (
    <div className="min-h-screen bg-[#070D1B] text-white pb-24 font-sans selection:bg-[#2563EB]/30 select-none relative">
      <Head>
        <title>{name} Realm | Base Sport Fantasy</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#070D1B]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                playSound('button');
                router.push('/nft');
              }}
              className="p-2 rounded-xl bg-[#0B1324] border border-[#1E293B] text-[#94A3B8] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-black text-white tracking-wide uppercase truncate max-w-[220px]">
              {name}
            </h1>
          </div>

          <button
            onClick={() => router.push('/nft')}
            className="px-3 py-1.5 rounded-xl bg-[#0B1324] border border-[#1E293B] text-[#38BDF8] hover:text-white text-xs font-bold flex items-center gap-1"
          >
            <Wallet className="w-3.5 h-3.5" /> My NFTs
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-3 space-y-3.5">
        {/* Hero Realm Banner */}
        <div className="rounded-3xl bg-gradient-to-b from-[#0F172A] to-[#0B1324] border border-[#1E293B] p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-black text-white truncate">{name}</h2>
                <ShieldCheck className="w-4 h-4 text-[#38BDF8] flex-shrink-0" />
              </div>
              <p className="text-[10px] text-[#94A3B8] font-mono uppercase">Official Community Realm</p>
            </div>

            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-black/40 border border-[#1E293B] flex-shrink-0">
              <img
                src={image}
                alt={name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                }}
              />
            </div>
          </div>

          {/* Stats Matrix */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E293B]/70 text-center">
            <div className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B]">
              <span className="text-[9px] text-[#64748B] block">Floor</span>
              <span className="text-xs font-mono font-black text-[#FACC15]">{projectData?.floorPrice || '0.15 ETH'}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B]">
              <span className="text-[9px] text-[#64748B] block">Holders</span>
              <span className="text-xs font-mono font-black text-white">{projectData?.totalSupply || '3,400'}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B]">
              <span className="text-[9px] text-[#64748B] block">Tournaments</span>
              <span className="text-xs font-mono font-black text-[#22C55E]">{realmTournaments.length} Active</span>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center p-1 rounded-2xl bg-[#0B1324] border border-[#1E293B] gap-1">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'games', label: 'Games (3)' },
            { id: 'tournaments', label: `Tourneys (${realmTournaments.length})` },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all text-center ${
                  isActive
                    ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white shadow-md border border-[#60A5FA]'
                    : 'text-[#64748B] hover:text-[#94A3B8]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-[#0B1324] border border-[#1E293B] space-y-2 text-xs leading-relaxed text-[#94A3B8]">
              <span className="text-xs font-black text-white block uppercase">About this Realm</span>
              <p>{projectData?.description || `Welcome to the official ${name} Realm. Holders unlock exclusive ranked leagues, custom board skins, and escrow prize tournaments.`}</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#0B1324] border border-[#1E293B] space-y-2.5">
              <span className="text-xs font-black text-white block uppercase">Holder Perks & Utilities</span>
              <div className="space-y-2 text-xs text-[#94A3B8]">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                  <span>Free entry into weekly sponsored community cups</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                  <span>Equip NFT as your active in-game 3D character piece</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
                  <span>XP multiplier boost (+25% XP on all matches)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'games' && (
          <div className="space-y-2.5">
            {games.map((g) => (
              <div
                key={g.id}
                onClick={() => router.push(`/game/${g.id}/play`)}
                className="p-3.5 rounded-2xl bg-[#0B1324] border border-[#1E293B] hover:border-[#38BDF8]/50 transition-all flex items-center justify-between gap-3 cursor-pointer shadow-sm group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img src={g.image} alt={g.name} className="w-12 h-12 rounded-xl object-cover border border-[#1E293B] bg-black/40 flex-shrink-0" />
                  <div className="min-w-0">
                    <h4 className="text-xs font-black text-white truncate">{g.name}</h4>
                    <p className="text-[10px] text-[#94A3B8] truncate">{g.desc}</p>
                  </div>
                </div>

                <button className="px-3 py-1.5 rounded-xl bg-[#2563EB] group-hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-1 shadow-md flex-shrink-0">
                  <Play className="w-3 h-3 fill-current" />
                  <span>Play</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'tournaments' && (
          <div className="space-y-2.5">
            {realmTournaments.length === 0 ? (
              <div className="p-8 text-center text-[#94A3B8] bg-[#0B1324] rounded-3xl border border-[#1E293B] space-y-2">
                <Trophy className="w-8 h-8 text-[#64748B] mx-auto opacity-50" />
                <p className="text-xs">No active tournaments scheduled for this realm.</p>
                <Link href="/studio?tab=tournaments">
                  <button className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold shadow-sm">
                    Schedule a Tournament in Studio
                  </button>
                </Link>
              </div>
            ) : (
              realmTournaments.map((t) => (
                <div
                  key={t.id}
                  onClick={() => router.push(`/tournaments/${t.id}`)}
                  className="p-3.5 rounded-2xl bg-[#0B1324] border border-[#1E293B] hover:border-[#38BDF8]/50 transition-all flex items-center justify-between gap-3 cursor-pointer shadow-sm"
                >
                  <div className="space-y-1">
                    <h4 className="text-xs font-black text-white">{t.name || t.title}</h4>
                    <div className="flex items-center gap-2 text-[10px] text-[#94A3B8]">
                      <span className="text-[#FACC15] font-bold">{t.prizePool}</span>
                      <span>•</span>
                      <span>{t.format || 'Single Elimination'}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#38BDF8]" />
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
