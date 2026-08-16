import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { api } from '@/lib/api';
import { 
  ArrowLeft, 
  Share2, 
  Trophy, 
  Clock, 
  Users, 
  ShieldCheck, 
  Sparkles, 
  ChevronRight,
  CheckCircle2,
  Gift
} from 'lucide-react';
import Button from '@/components/ui/Button';

export default function TournamentDetailsPage() {
  const router = useRouter();
  const { id } = router.query;

  const [activeTab, setActiveTab] = useState<'about' | 'rules' | 'prizes' | 'participants'>('about');
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      api.tournaments.get(id as string)
        .then(data => { setTournament(data.tournament || data); setLoading(false); })
        .catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [id]);

  const rawPrize = parseInt((tournament?.prizePool || '500').replace(/[^0-9]/g, '') || '500', 10);
  const currency = (tournament?.prizePool || 'USDC').replace(/[0-9\s]/g, '') || 'USDC';

  const prizeDistribution = [
    { place: '1st Place', reward: `${Math.round(rawPrize * 0.5)} ${currency}`, xp: '+1,500 XP', icon: '🥇' },
    { place: '2nd Place', reward: `${Math.round(rawPrize * 0.25)} ${currency}`, xp: '+800 XP', icon: '🥈' },
    { place: '3rd - 4th', reward: `${Math.round(rawPrize * 0.125)} ${currency}`, xp: '+400 XP', icon: '🥉' },
    { place: '5th - 8th', reward: `${Math.round(rawPrize * 0.03125)} ${currency}`, xp: '+200 XP', icon: '🎖️' },
  ];

  const maxPlayers = tournament?.maxPlayers || 8;
  const rulesList = [
    `Single Elimination Bracket (${maxPlayers} Players)`,
    'Match Format: 5m Rapid Blitz Clock per match',
    '30-Second Reconnection Grace Period for network drops',
    'Fair play monitoring with server-authoritative move validation',
  ];

  const participantsList = tournament?.participants || [];

  const handleJoin = () => {
    router.push(`/tournaments/${id || tournament?.id}/tasks`);
  };

  if (loading) {
    return <div className="min-h-screen bg-[#080C14] text-white flex items-center justify-center">Loading tournament...</div>;
  }

  if (!tournament) {
    return (
      <div className="min-h-screen bg-[#080C14] text-white flex flex-col items-center justify-center space-y-4">
        <p>Tournament not found.</p>
        <Button variant="primary" onClick={() => router.push('/tournaments')}>Back to Tournaments</Button>
      </div>
    );
  }

  const tournamentTitle = tournament.name || tournament.title || 'Base Championship';
  const tournamentGame = tournament.gameType ? `${tournament.gameType} • Single Elimination` : (tournament.game || 'Strategy');
  const tournamentImage = tournament.image || (tournament.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : tournament.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : '/images/gold_trophy.jpg');

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | {tournamentTitle}</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/tournaments')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              TOURNAMENT DETAILS
            </h1>
          </div>

          <button
            onClick={() => {}}
            className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Hero Banner Card */}
        <div className="relative rounded-2xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] p-4 overflow-hidden shadow-sm space-y-3">
          
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#FACC15] uppercase tracking-wider flex items-center gap-1">
                <Trophy className="w-3 h-3 text-[#FACC15]" /> Official Tournament
              </span>
              <h2 className="text-lg font-black text-white">{tournamentTitle}</h2>
              <p className="text-xs text-[#A0AEC0]">{tournamentGame}</p>
            </div>

            <div className="w-16 h-16 flex items-center justify-center flex-shrink-0">
              <img
                src={tournamentImage}
                alt="Trophy"
                className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(250,204,21,0.5)]"
              />
            </div>
          </div>

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E293B]/80 text-center">
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[10px] text-[#6B7280] block">Prize Pool</span>
              <span className="text-xs font-bold text-[#FACC15]">{tournament?.prizePool || 'Sponsored'}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[10px] text-[#6B7280] block">Starts</span>
              <span className="text-xs font-bold text-white">
                {tournament?.startTime ? new Date(tournament.startTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Soon'}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[10px] text-[#6B7280] block">Entry</span>
              <span className="text-xs font-bold text-[#22C55E]">{tournament?.entryType || tournament?.entry || 'Free'}</span>
            </div>
          </div>

        </div>

        {/* Frame 11: Sub-Tabs (About, Rules, Prizes, Participants) */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'about', label: 'About' },
            { id: 'rules', label: 'Rules' },
            { id: 'prizes', label: 'Prizes' },
            { id: 'participants', label: 'Players' },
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

        {/* Content Box */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
          {activeTab === 'about' && (
            <div className="space-y-3 text-xs leading-relaxed text-[#A0AEC0]">
              <p>{tournament.description}</p>
              <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-1">
                <span className="text-[11px] font-bold text-white block">Requirements:</span>
                <p className="text-[11px] text-[#6B7280]">Must have an active BSF account and complete community verification tasks.</p>
              </div>
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-white block">Official Tournament Rules</span>
              <ul className="space-y-2 text-xs text-[#A0AEC0]">
                {rulesList.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F69FF] flex-shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'prizes' && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-white block">Prize Distribution</span>
              <div className="space-y-1.5">
                {prizeDistribution.map((p, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{p.icon}</span>
                      <span className="text-xs font-bold text-white">{p.place}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-[#FACC15] block">{p.reward}</span>
                      <span className="text-[10px] text-[#6B7280]">{p.xp}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'participants' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Registered ({participantsList.length})</span>
              </div>
              <div className="space-y-1.5">
                {participantsList.length === 0 ? (
                  <div className="text-center py-4 text-xs text-[#A0AEC0]">No participants yet.</div>
                ) : (
                  participantsList.map((pl: any, i: number) => (
                    <div key={i} className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-[10px] font-bold text-white">
                          {pl.name?.slice(0, 2).toUpperCase() || '?'}
                        </div>
                        <span className="text-xs font-bold text-white">@{pl.name || 'Unknown'}</span>
                      </div>
                      <span className="text-[10px] text-[#A0AEC0]">Level {pl.level || 1} • {pl.rank || 'Unranked'}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Frame 11: Join Tournament CTA Button */}
        <div className="pt-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleJoin}
            icon={<Trophy className="w-4 h-4" />}
          >
            Join Tournament
          </Button>
        </div>

      </main>

    </div>
  );
}
