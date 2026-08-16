import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Share2, 
  ShieldCheck, 
  Users, 
  Trophy, 
  Flame, 
  Swords, 
  Sparkles,
  ChevronRight,
  ExternalLink,
  Wallet
} from 'lucide-react';
import Button from '@/components/ui/Button';

export default function ProjectRealmPage() {
  const router = useRouter();
  const { collection } = router.query;
  const collectionKey = typeof collection === 'string' ? collection : 'base-legends';

  const [activeTab, setActiveTab] = useState<'overview' | 'games' | 'tournaments' | 'leaderboard'>('overview');

  const projectDetails = {
    name: collectionKey.replace('-', ' ').toUpperCase(),
    symbol: collectionKey === 'base-legends' ? 'BLEGEND' : 'NFT',
    floor: '0.42 ETH',
    volume: '124 ETH',
    holders: '3,240',
    staked: '1,120 NFTs',
    image: '/images/chess_3d.jpg',
    description: 'Welcome to the official Base Legends Realm. Holders unlock exclusive ranked leagues, custom board skins, and weekly USDC tournaments.',
  };

  const communityGames: any[] = [];

  const realmTournaments: any[] = [];

  const leaderboardSample: any[] = [];

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 19 {projectDetails.name} Realm</title>
      </Head>

      {/* Frame 19: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/nft')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase truncate max-w-[200px]">
              {projectDetails.name}
            </h1>
          </div>

          <Link href="/nft/my-nfts">
            <button className="px-3 py-1.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white text-xs font-semibold flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" /> My NFTs
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 19: Hero Project Banner */}
        <div className="rounded-2xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-black text-white">{projectDetails.name}</h2>
                <span className="w-4 h-4 rounded-full bg-[#2F69FF] text-white flex items-center justify-center text-[10px] font-bold">
                  ✓
                </span>
              </div>
              <p className="text-xs text-[#A0AEC0] font-mono">${projectDetails.symbol} • Official Realm</p>
            </div>

            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
              <img
                src={projectDetails.image}
                alt={projectDetails.name}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Project Stats Matrix */}
          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-[#1E293B]/70 text-center">
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block">Floor</span>
              <span className="text-xs font-bold text-white">{projectDetails.floor}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block">Volume</span>
              <span className="text-xs font-bold text-white">{projectDetails.volume}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block">Holders</span>
              <span className="text-xs font-bold text-white">{projectDetails.holders}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block">Staked</span>
              <span className="text-xs font-bold text-[#22C55E]">1,120</span>
            </div>
          </div>
        </div>

        {/* Frame 19: Sub-Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'games', label: 'Games' },
            { id: 'tournaments', label: 'Tourneys' },
            { id: 'leaderboard', label: 'Ranks' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? 'bg-[#2F69FF] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sub-Tab Content */}
        <div className="space-y-3">
          {activeTab === 'overview' && (
            <div className="space-y-3 animate-in fade-in duration-150">
              <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2 text-xs leading-relaxed text-[#A0AEC0]">
                <span className="text-xs font-bold text-white block">About this Realm</span>
                <p>{projectDetails.description}</p>
              </div>

              {/* Community Perks Card */}
              <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2.5">
                <span className="text-xs font-bold text-white block">Holder Perks & Utilities</span>
                <div className="space-y-2 text-xs text-[#A0AEC0]">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2F69FF]" />
                    <span>Free entry into weekly 1,000 USDC invitational cups</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                    <span>Custom 3D in-game game piece renders of your NFT</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
                    <span>XP multiplier boost (+20% XP on all matches)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'games' && (
            <div className="space-y-2.5 animate-in fade-in duration-150">
              {communityGames.length === 0 ? (
                <div className="p-8 text-center text-[#A0AEC0] bg-[#0E1424] rounded-2xl border border-[#1E293B]">
                  No active games
                </div>
              ) : (
                communityGames.map((g) => (
                  <div
                    key={g.gameKey}
                    onClick={() => router.push(`/game/${g.gameKey}/play?mode=ranked`)}
                    className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-all flex items-center justify-between gap-3 cursor-pointer shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                        <img src={g.image} alt={g.name} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{g.name}</h4>
                        <div className="flex items-center gap-2 text-[10px] text-[#A0AEC0]">
                          <span>{g.players}</span>
                          <span>•</span>
                          <span className="text-[#FACC15] font-semibold">{g.pot}</span>
                        </div>
                      </div>
                    </div>

                    <Button variant="primary" size="sm">
                      Play
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'tournaments' && (
            <div className="space-y-2.5 animate-in fade-in duration-150">
              {realmTournaments.length === 0 ? (
                <div className="p-8 text-center text-[#A0AEC0] bg-[#0E1424] rounded-2xl border border-[#1E293B]">
                  No upcoming tournaments
                </div>
              ) : (
                realmTournaments.map((t, i) => (
                  <div
                    key={i}
                    onClick={() => router.push('/tournaments/base-community-cup')}
                    className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2 cursor-pointer hover:border-[#2F69FF]/50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white">{t.title}</h4>
                      <span className="text-xs font-bold text-[#FACC15]">{t.prize}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#A0AEC0]">
                      <span>{t.date}</span>
                      <span className="text-[#22C55E] font-medium">{t.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'leaderboard' && (
            <div className="space-y-2 animate-in fade-in duration-150">
              {leaderboardSample.length === 0 ? (
                <div className="p-8 text-center text-[#A0AEC0] bg-[#0E1424] rounded-2xl border border-[#1E293B]">
                  No leaderboard data yet
                </div>
              ) : (
                leaderboardSample.map((l) => (
                  <div
                    key={l.rank}
                    className="p-3 rounded-xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center text-xs font-bold text-[#A0AEC0]">#{l.rank}</span>
                      <div className="w-8 h-8 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xs font-bold text-white">
                        {l.avatar}
                      </div>
                      <span className="text-xs font-bold text-white">@{l.name}</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#40A2FF]">{l.score}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Primary Action Button */}
        <div className="pt-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => router.push('/nft/my-nfts')}
            icon={<Wallet className="w-4 h-4" />}
          >
            Equip Your Realm NFTs (Frame 20)
          </Button>
        </div>

      </main>

    </div>
  );
}
