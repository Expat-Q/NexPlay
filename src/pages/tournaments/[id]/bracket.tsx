import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Trophy, 
  Swords, 
  Sparkles,
  Maximize2,
  List,
  GitBranch,
  ChevronRight,
  Zap,
  CheckCircle2,
  Play
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { api } from '@/lib/api';

import { playSound } from '@/utils/sound';

export interface BracketNode {
  id: string;
  p1: { name: string; score?: number; isWinner?: boolean; isYou?: boolean };
  p2: { name: string; score?: number; isWinner?: boolean; isYou?: boolean };
  status: 'live' | 'upcoming' | 'finished';
}

export default function TournamentBracketPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  const [viewMode, setViewMode] = useState<'diagram' | 'list'>('diagram');
  const [selectedRound, setSelectedRound] = useState<'r16' | 'qf' | 'finals'>('r16');
  const [tournament, setTournament] = useState<any>(null);

  useEffect(() => {
    if (!tournamentId) return;
    api.tournaments.get(tournamentId)
      .then((data) => setTournament(data.tournament || data))
      .catch(console.warn);
  }, [tournamentId]);

  // Request browser notification permission for match alerts
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  // Dynamic tournament game image background
  const tournamentImages: Record<string, string> = {
    'base-community-cup': '/images/chess_3d.jpg',
    'ludo-legends-cup': '/images/ludo_3d.jpg',
    'checkers-master-open': '/images/checkers_3d.jpg',
  };

  const bgImage = tournament?.gameType === 'LUDO' 
    ? '/images/ludo_3d.jpg' 
    : tournament?.gameType === 'CHECKERS' 
    ? '/images/checkers_3d.jpg' 
    : (tournamentImages[tournamentId] || '/images/chess_3d.jpg');

  // Diagrammatic tree data
  const r16Nodes: BracketNode[] = [];
  const qfNodes: BracketNode[] = [];
  const finalsNode: BracketNode | null = null;

  const handleGoToMatch = (roundName = 'Round 1', opponentName = 'Opponent') => {
    playSound('button');
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Tournament Match Ready! ⚔️', {
          body: `Your match in ${roundName} against ${opponentName} is starting now!`,
          icon: '/images/gold_trophy.jpg',
        });
      } catch (e) {}
    }
    router.push(`/tournaments/${tournamentId}/match?round=${encodeURIComponent(roundName)}&opponent=${encodeURIComponent(opponentName)}`);
  };

  const maxPlayers = tournament?.maxPlayers || 8;

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | Tournament Bracket</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push(`/tournaments/${tournamentId}/lobby`)}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              BRACKET
            </h1>
          </div>

          {/* View Switcher: Diagrammatic vs List */}
          <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
            <button
              onClick={() => setViewMode('diagram')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                viewMode === 'diagram' ? 'bg-[#2F69FF] text-white' : 'text-[#A0AEC0]'
              }`}
              title="Diagrammatic Tree View"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span className="text-[11px] font-medium">Tree</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                viewMode === 'list' ? 'bg-[#2F69FF] text-white' : 'text-[#A0AEC0]'
              }`}
              title="List View"
            >
              <List className="w-3.5 h-3.5" />
              <span className="text-[11px] font-medium">List</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Banner: Active Match Notification */}
        <div 
          onClick={() => handleGoToMatch('Round 1', 'Challenger')}
          className="p-3.5 rounded-2xl bg-gradient-to-r from-[#2F69FF]/20 via-[#131C31] to-[#2F69FF]/20 border border-[#2F69FF] flex items-center justify-between cursor-pointer hover:scale-[1.01] transition-transform shadow-[0_0_15px_rgba(47,105,255,0.2)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2F69FF] flex items-center justify-center text-white shadow-sm">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">YOUR MATCH IS READY!</span>
                <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-ping" />
              </div>
              <p className="text-[10px] text-[#A0AEC0]">Round 1 — Tap to enter</p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs font-bold text-[#40A2FF]">
            <span>Enter Match</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* 1. DIAGRAMMATIC TREE VIEW */}
        {viewMode === 'diagram' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[#2F69FF]" /> {maxPlayers}-Player Elimination Tree
              </span>
              <span className="text-[11px] text-[#6B7280] italic">Tap match to view ➔</span>
            </div>

            {/* Scrollable Landscape Diagram Container with 3D Game Background */}
            <div className="relative w-full rounded-2xl bg-[#0E1424] border border-[#1E293B] p-4 overflow-x-auto scrollbar-thin shadow-xl">
              
              {/* Subtle 3D Game Artwork Background (Frame 14) */}
              <div className="absolute right-0 top-0 bottom-0 w-3/4 opacity-20 pointer-events-none overflow-hidden select-none">
                <img
                  src={bgImage}
                  alt="Tournament Game"
                  className="w-full h-full object-cover object-right"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0E1424] via-transparent to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E1424]/80 via-transparent to-[#0E1424]/80" />
              </div>

              {/* Foreground Bracket Tree */}
              <div className="relative z-10 min-w-[580px] flex items-center justify-between gap-6 py-2">
                
                {/* Column 1: Round of 16 */}
                <div className="w-40 space-y-4 flex-shrink-0">
                  <div className="text-[10px] font-bold text-[#40A2FF] uppercase tracking-wider mb-2 text-center bg-[#131C31]/90 backdrop-blur-sm py-1 rounded-lg border border-[#1E293B]">
                    Round of 16
                  </div>

                  {r16Nodes.length === 0 ? (
                    <div className="text-center p-4 text-xs text-[#A0AEC0] bg-[#080C14]/90 rounded-xl border border-[#1E293B]">Bracket will be available once the tournament begins.</div>
                  ) : (
                    r16Nodes.map((m) => (
                      <div 
                        key={m.id} 
                        onClick={() => handleGoToMatch('Round of 16', m.p2.name)}
                        className={`p-2 rounded-xl border space-y-1 text-xs shadow-sm cursor-pointer transition-all hover:border-[#2F69FF] ${
                          m.p1.isYou ? 'bg-[#131C31]/95 border-[#2F69FF]' : 'bg-[#080C14]/90 border-[#1E293B]'
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg flex items-center justify-between ${
                          m.p1.isYou ? 'bg-[#2F69FF]/20 text-[#40A2FF] font-bold' : 'text-white'
                        }`}>
                          <span className="truncate max-w-[85px]">@{m.p1.name} {m.p1.isYou && '(YOU)'}</span>
                          {m.p1.isYou ? (
                            <span className="text-[9px] text-[#22C55E] font-bold animate-pulse">PLAY ➔</span>
                          ) : m.p1.isWinner && (
                            <span className="text-[9px] text-[#22C55E]">✓</span>
                          )}
                        </div>
                        <div className="p-1.5 rounded-lg flex items-center justify-between text-[#6B7280]">
                          <span className="truncate max-w-[85px]">@{m.p2.name}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* SVG Connector Branch 1 */}
                <div className="flex flex-col justify-around h-64 text-[#2F69FF]">
                  <div className="w-4 border-t-2 border-r-2 border-b-2 border-[#1E293B] h-20 rounded-r-lg" />
                  <div className="w-4 border-t-2 border-r-2 border-b-2 border-[#1E293B] h-20 rounded-r-lg" />
                </div>

                {/* Column 2: Quarter Finals */}
                <div className="w-40 space-y-12 flex-shrink-0">
                  <div className="text-[10px] font-bold text-[#22C55E] uppercase tracking-wider mb-2 text-center bg-[#131C31]/90 backdrop-blur-sm py-1 rounded-lg border border-[#1E293B]">
                    Quarter Finals
                  </div>

                  {qfNodes.map((m) => (
                    <div 
                      key={m.id} 
                      onClick={() => handleGoToMatch('Quarter Finals', m.p2.name)}
                      className="p-2 rounded-xl bg-[#080C14]/90 backdrop-blur-sm border border-[#1E293B] space-y-1 text-xs shadow-sm cursor-pointer hover:border-[#22C55E]"
                    >
                      <div className={`p-1.5 rounded-lg flex items-center justify-between ${
                        m.p1.isYou ? 'bg-[#131C31] text-[#2F69FF] font-bold border border-[#2F69FF]/50' : 'text-white'
                      }`}>
                        <span className="truncate max-w-[85px]">@{m.p1.name}</span>
                        {m.p1.isWinner && <span className="text-[9px] text-[#22C55E]">✓</span>}
                      </div>
                      <div className="p-1.5 rounded-lg flex items-center justify-between text-[#6B7280]">
                        <span className="truncate max-w-[85px]">@{m.p2.name}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* SVG Connector Branch 2 */}
                <div className="flex flex-col justify-around h-64 text-[#2F69FF]">
                  <div className="w-4 border-t-2 border-r-2 border-b-2 border-[#1E293B] h-32 rounded-r-lg" />
                </div>

                {/* Column 3: Grand Championship & 3D Trophy */}
                <div className="w-44 flex flex-col items-center justify-center space-y-3 flex-shrink-0 text-center">
                  <div className="text-[10px] font-bold text-[#FACC15] uppercase tracking-wider bg-[#131C31]/90 backdrop-blur-sm py-1 px-3 rounded-lg border border-[#1E293B]">
                    Championship
                  </div>

                  <div 
                    onClick={() => router.push(`/tournaments/${tournamentId}/champion`)}
                    className="w-20 h-20 rounded-2xl bg-[#080C14]/90 backdrop-blur-sm border border-[#FACC15]/40 flex items-center justify-center p-2 shadow-[0_0_25px_rgba(250,204,21,0.5)] cursor-pointer hover:scale-105 transition-transform"
                  >
                    <img
                      src="/images/gold_trophy.jpg"
                      alt="Gold Trophy"
                      className="w-full h-full object-contain"
                    />
                  </div>

                  {finalsNode && (
                    <div className="w-full p-2 rounded-xl bg-[#080C14]/90 backdrop-blur-sm border border-[#2F69FF] space-y-1 text-xs">
                      <div className="p-1.5 rounded-lg bg-[#131C31] text-[#22C55E] font-bold flex items-center justify-between">
                        <span className="truncate max-w-[90px]">@{finalsNode.p1.name}</span>
                        <span className="text-[9px]">👑 1st</span>
                      </div>
                      <div className="p-1.5 rounded-lg text-[#6B7280] flex items-center justify-between">
                        <span className="truncate max-w-[90px]">@{finalsNode.p2.name}</span>
                        <span className="text-[9px]">2nd</span>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 2. LIST VIEW (ROUND-BY-ROUND BREAKDOWN) */}
        {/* ======================================================== */}
        {viewMode === 'list' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
              {[
                { id: 'r16', label: 'Round of 16' },
                { id: 'qf', label: 'Quarter Finals' },
                { id: 'finals', label: 'Championship' },
              ].map((rd) => {
                const isActive = selectedRound === rd.id;
                return (
                  <button
                    key={rd.id}
                    onClick={() => setSelectedRound(rd.id as any)}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                      isActive ? 'bg-[#2F69FF] text-white shadow-sm' : 'text-[#A0AEC0] hover:text-white'
                    }`}
                  >
                    {rd.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {r16Nodes.length === 0 ? (
                <div className="text-center py-8 text-sm text-[#A0AEC0]">Bracket will be available once the tournament begins.</div>
              ) : (
                r16Nodes.map((m) => (
                  <div 
                    key={m.id} 
                    onClick={() => handleGoToMatch('Round of 16', m.p2.name)}
                    className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2 shadow-sm cursor-pointer hover:border-[#2F69FF]"
                  >
                    <div className={`p-2.5 rounded-xl flex items-center justify-between ${
                      m.p1.isYou ? 'bg-[#131C31] border border-[#2F69FF]' : 'bg-[#080C14]'
                    }`}>
                      <span className="text-xs font-bold text-white">@{m.p1.name} {m.p1.isYou && '(YOU)'}</span>
                      {m.p1.isYou ? (
                        <span className="text-xs font-bold text-[#2F69FF] flex items-center gap-1">
                          <Play className="w-3 h-3 fill-[#2F69FF]" /> Play Match
                        </span>
                      ) : m.p1.isWinner && (
                        <span className="text-xs font-bold text-[#22C55E]">WIN ➔</span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#080C14] flex items-center justify-between text-[#6B7280]">
                      <span className="text-xs font-semibold">@{m.p2.name}</span>
                      <span className="text-[10px]">Opponent</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Action Buttons: Direct Flow into Frame 15 Match */}
        <div className="pt-2 space-y-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => handleGoToMatch('Round of 16', 'Opponent')}
            icon={<Swords className="w-4 h-4" />}
          >
            Enter Round of 16 Match (Frame 15)
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => router.push(`/tournaments/${tournamentId}/champion`)}
            icon={<Trophy className="w-4 h-4" />}
          >
            View Champion Podium & Rewards (Frame 17)
          </Button>
        </div>

      </main>

    </div>
  );
}
