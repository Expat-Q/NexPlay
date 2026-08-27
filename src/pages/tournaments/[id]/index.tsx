import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Clock, 
  Users, 
  ShieldCheck, 
  Sparkles, 
  ExternalLink,
  GitBranch,
  Flame,
  Swords,
  Coins,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount } from 'wagmi';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import toast from 'react-hot-toast';

export default function TournamentDetailsPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { address } = useAccount();

  const [activeTab, setActiveTab] = useState<'about' | 'rules' | 'prizes' | 'participants'>('about');
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tournamentId) return;
    setLoading(true);
    fetch(`/api/tournaments/${tournamentId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.tournament) {
          setTournament(data.tournament);
        }
      })
      .catch((err) => console.warn('Tournament fetch error:', err))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070D1B] text-white flex flex-col items-center justify-center space-y-2 select-none">
        <RefreshCw className="w-8 h-8 text-[#38BDF8] animate-spin" />
        <p className="text-xs text-[#94A3B8]">Loading tournament arena...</p>
      </div>
    );
  }

  const tournamentTitle = tournament?.name || tournament?.title || 'Tournament Arena';
  const tournamentGame = tournament?.game || `${tournament?.gameType || 'CHESS'} • ${tournament?.format || 'Elimination'}`;
  const tournamentImage = tournament?.bannerImage || tournament?.image || (tournament?.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : tournament?.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : '/images/chess_3d.jpg');
  const isLive = String(tournament?.status).toUpperCase() === 'LIVE';

  const rawPrize = parseInt((tournament?.prizePool || '1.0').replace(/[^0-9.]/g, '') || '1', 10) || 1;
  const currency = (tournament?.prizePool || 'ETH').replace(/[0-9.\s]/g, '') || 'ETH';

  const prizeDistribution = [
    { place: '1st Place (Champion)', reward: `${(rawPrize * 0.5).toFixed(2)} ${currency}`, xp: '+1,500 XP', icon: '🥇' },
    { place: '2nd Place (Runner-up)', reward: `${(rawPrize * 0.25).toFixed(2)} ${currency}`, xp: '+800 XP', icon: '🥈' },
    { place: '3rd - 4th Semifinalists', reward: `${(rawPrize * 0.125).toFixed(2)} ${currency}`, xp: '+400 XP', icon: '🥉' },
    { place: '5th - 8th Quarterfinalists', reward: `${(rawPrize * 0.03125).toFixed(2)} ${currency}`, xp: '+200 XP', icon: '🎖️' },
  ];

  const maxPlayers = tournament?.maxPlayers || 16;
  const registeredCount = Array.isArray(tournament?.participants) ? tournament.participants.length : (tournament?.registeredCount || 0);
  const isUserRegistered = Boolean(
    address && (tournament?.participants || []).some(
      (p: any) => p.wallet?.toLowerCase() === address.toLowerCase() || p.userId?.toLowerCase() === address.toLowerCase()
    )
  );

  const participantsList = tournament?.participants || [];

  return (
    <div className="min-h-screen bg-[#070D1B] text-white pb-28 font-sans selection:bg-[#2F69FF]/30 select-none relative overflow-x-hidden">
      <Head>
        <title>{tournamentTitle} | Arena Details</title>
      </Head>

      {/* Top Ambient Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[280px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />

      <main className="relative max-w-md mx-auto px-4 pt-3 space-y-3.5 z-10">
        
        {/* Header Bar with 3D Back Sprite */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push('/tournaments')} />
            <div>
              <h1 className="text-base font-black text-white tracking-tight uppercase truncate max-w-[200px]">
                {tournamentTitle}
              </h1>
              <p className="text-[10px] text-[#38BDF8] font-mono">
                {tournament?.organizerName || 'Official Sponsored Cup'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 font-mono font-black text-xs text-[#FACC15] bg-[#0E1626] px-2.5 py-1 rounded-xl border border-[#FACC15]/30 shadow-md">
            <img src="/assets/cartoon_ui/yellow/trophy.png" alt="Prize" className="w-4 h-4 object-contain" />
            <span>{tournament?.prizePool}</span>
          </div>
        </div>

        {/* Hero Card Banner with 3D Artwork */}
        <div className="relative rounded-3xl bg-[#0E1626]/95 border-2 border-[#38BDF8]/40 p-4 shadow-xl space-y-3 overflow-hidden">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider inline-flex items-center gap-1 ${
                isLive ? 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40' : 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
              }`}>
                {isLive && <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />}
                {isLive ? 'LIVE NOW' : 'UPCOMING CUP'}
              </span>
              <h2 className="text-base font-black text-white">{tournamentTitle}</h2>
              <p className="text-xs text-[#94A3B8] font-mono">{tournamentGame}</p>
            </div>

            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-black/60 border border-white/20 flex-shrink-0 shadow-lg">
              <img src={tournamentImage} alt={tournamentTitle} className="w-full h-full object-cover" />
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#1E293B] text-center">
            <div className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B]">
              <span className="text-[9px] text-[#94A3B8] uppercase block">Format</span>
              <span className="text-xs font-black text-white font-mono">{tournament?.format || `${maxPlayers} Players`}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B]">
              <span className="text-[9px] text-[#94A3B8] uppercase block">Clock</span>
              <span className="text-xs font-black text-white font-mono">{tournament?.matchDuration || '5m Blitz'}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B]">
              <span className="text-[9px] text-[#94A3B8] uppercase block">Entry</span>
              <span className="text-xs font-black text-[#22C55E] font-mono">{tournament?.entryFee || 'Free'}</span>
            </div>
          </div>

          {/* OpenSea Link Badge if NFT-gated */}
          {tournament?.openSeaUrl && (
            <div className="p-2.5 rounded-2xl bg-[#070D1B] border border-[#38BDF8]/30 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs text-[#CBD5E1]">
                <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
                <span>Verified OpenSea Collection</span>
              </div>
              <button
                onClick={() => window.open(tournament.openSeaUrl, '_blank')}
                className="text-[10px] text-[#38BDF8] hover:underline flex items-center gap-1 font-bold"
              >
                <span>View on OpenSea</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#090E1B] border border-[#1E293B]">
          {[
            { id: 'about', label: 'About' },
            { id: 'prizes', label: 'Prizes' },
            { id: 'rules', label: 'Rules' },
            { id: 'participants', label: `Players (${registeredCount}/${maxPlayers})` },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
                className={`flex-1 py-1.5 rounded-xl text-[10px] font-black tracking-wider uppercase transition-all ${
                  isSelected
                    ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] border-b-2 border-b-[#1E3A8A] shadow-md'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="p-4 rounded-3xl bg-[#0E1626]/90 border border-[#1E293B] shadow-lg min-h-[180px]">
          {activeTab === 'about' && (
            <div className="space-y-2.5 text-xs leading-relaxed text-[#CBD5E1]">
              <p>{tournament?.description}</p>
              <div className="p-3 rounded-2xl bg-[#070D1B] border border-[#1E293B] space-y-1.5">
                <span className="font-bold text-[#FACC15] block">🏆 Championship Perks:</span>
                <ul className="space-y-1 text-[11px] text-[#94A3B8]">
                  <li>• Automated server-authoritative move validation.</li>
                  <li>• Instant prize distribution to connected wallet upon finals victory.</li>
                  <li>• 1.5x XP multipliers for tournament standings.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'prizes' && (
            <div className="space-y-2">
              {prizeDistribution.map((p, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-[#070D1B] border border-[#1E293B] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{p.icon}</span>
                    <div>
                      <h4 className="text-xs font-bold text-white">{p.place}</h4>
                      <span className="text-[10px] text-[#38BDF8] font-mono">{p.xp}</span>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-black text-[#FACC15]">{p.reward}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="space-y-2 text-xs text-[#CBD5E1]">
              <div className="p-2.5 rounded-xl bg-[#070D1B] border border-[#1E293B]">
                1. Single Elimination format with {maxPlayers} total bracket seeds.
              </div>
              <div className="p-2.5 rounded-xl bg-[#070D1B] border border-[#1E293B]">
                2. Clock speed: {tournament?.matchDuration || '5m Rapid Blitz'} per player.
              </div>
              <div className="p-2.5 rounded-xl bg-[#070D1B] border border-[#1E293B]">
                3. 30-Second Reconnection Grace Period for network disconnections.
              </div>
              <div className="p-2.5 rounded-xl bg-[#070D1B] border border-[#1E293B]">
                4. Winning players advance automatically to the next bracket round.
              </div>
            </div>
          )}

          {activeTab === 'participants' && (
            <div className="space-y-2">
              {participantsList.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#94A3B8]">
                  No players registered yet. Be the first to claim Seed #1!
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {participantsList.map((player: any, idx: number) => (
                    <div key={idx} className="p-2 rounded-xl bg-[#070D1B] border border-[#1E293B] flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg overflow-hidden bg-black/60 border border-white/20 flex-shrink-0">
                        <img
                          src={player.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${player.wallet || idx}`}
                          alt={player.username}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${player.wallet || idx}`;
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">{player.username}</h4>
                        <span className="text-[9px] font-mono text-[#38BDF8]">Seed #{player.seed || idx + 1}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons: View Bracket / Standings & Register */}
        <div className="space-y-2 pt-1">
          <button
            onClick={() => {
              playSound('button');
              router.push(`/tournaments/${tournamentId}/bracket`);
            }}
            className="w-full py-2.5 rounded-2xl bg-[#0E1626] hover:bg-[#131E33] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 border border-[#1E293B] shadow-md transition-colors"
          >
            {tournament?.tournamentType === 'LEADERBOARD' ? (
              <>
                <Trophy className="w-4 h-4 text-[#FACC15]" />
                <span>View Tournament Standings & Rankings</span>
              </>
            ) : (
              <>
                <GitBranch className="w-4 h-4 text-[#38BDF8]" />
                <span>View Interactive Bracket</span>
              </>
            )}
          </button>

          {isUserRegistered ? (
            <button
              onClick={() => {
                playSound('button');
                router.push(`/tournaments/${tournamentId}/lobby`);
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(34,197,94,0.5)] border-t border-t-[#86EFAC] border-b-2 border-b-[#14532D] active:scale-95 transition-all"
            >
              <Swords className="w-4 h-4" />
              <span>Enter Match Lobby (Registered)</span>
            </button>
          ) : (
            <button
              onClick={() => {
                playSound('button');
                router.push(`/tournaments/${tournamentId}/tasks`);
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#00E5FF] text-white font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_4px_18px_rgba(37,99,235,0.6)] border-t border-t-[#93C5FD] border-b-2 border-b-[#0F172A] active:scale-95 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>Register & Claim Seat</span>
            </button>
          )}
        </div>

      </main>

      <BottomNav />
    </div>
  );
}
