import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Swords, 
  Sparkles, 
  GitBranch, 
  Play, 
  Flame, 
  ShieldCheck, 
  RefreshCw 
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { fetchJson } from '@/lib/api';
import toast from 'react-hot-toast';

export interface BracketMatch {
  id: string;
  round: number;
  p1: { username: string; avatar?: string; score: number; isWinner?: boolean; isYou?: boolean };
  p2: { username: string; avatar?: string; score: number; isWinner?: boolean; isYou?: boolean };
  status: 'live' | 'upcoming' | 'finished';
}

export default function TournamentBracketPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const { isLush } = useTheme();

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  const [tournament, setTournament] = useState<any>(null);
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tournamentId) return;
    setLoading(true);
    fetchJson<{ tournament?: any }>(`/api/tournaments/${tournamentId}`)
      .then((data) => {
        if (data.tournament) setTournament(data.tournament);
      })
      .catch(console.warn)
      .finally(() => setLoading(false));
  }, [tournamentId]);

  const maxPlayers = tournament?.maxPlayers || 16;
  const totalRounds = Math.max(1, Math.log2(maxPlayers));

  const participants = tournament?.participants || [];
  const matchesData = tournament?.matches || [];

  const getRoundMatches = (roundNum: number): BracketMatch[] => {
    const matchesInThisRound = maxPlayers / Math.pow(2, roundNum);
    const roundMatches: BracketMatch[] = [];

    for (let m = 0; m < matchesInThisRound; m++) {
      const matchKey = `R${roundNum}-M${m + 1}`;
      const existingMatch = matchesData.find((match: any) => match.id === matchKey || (match.round === roundNum && match.matchNumber === m + 1));

      if (existingMatch) {
        roundMatches.push({
          id: matchKey,
          round: roundNum,
          p1: {
            username: existingMatch.player1?.username || 'TBD',
            avatar: existingMatch.player1?.avatar,
            score: existingMatch.player1?.score || 0,
            isWinner: existingMatch.winner === existingMatch.player1?.username,
            isYou: Boolean(effectiveAddress && existingMatch.player1?.wallet?.toLowerCase() === effectiveAddress.toLowerCase()),
          },
          p2: {
            username: existingMatch.player2?.username || 'TBD',
            avatar: existingMatch.player2?.avatar,
            score: existingMatch.player2?.score || 0,
            isWinner: existingMatch.winner === existingMatch.player2?.username,
            isYou: Boolean(effectiveAddress && existingMatch.player2?.wallet?.toLowerCase() === effectiveAddress.toLowerCase()),
          },
          status: existingMatch.status || 'upcoming',
        });
      } else {
        const p1Index = m * 2;
        const p2Index = m * 2 + 1;
        const player1 = roundNum === 1 ? participants[p1Index] : null;
        const player2 = roundNum === 1 ? participants[p2Index] : null;

        roundMatches.push({
          id: matchKey,
          round: roundNum,
          p1: {
            username: player1?.username || (roundNum === 1 ? `Seed #${p1Index + 1}` : 'TBD'),
            avatar: player1?.avatar,
            score: 0,
            isYou: Boolean(effectiveAddress && player1?.wallet?.toLowerCase() === effectiveAddress.toLowerCase()),
          },
          p2: {
            username: player2?.username || (roundNum === 1 ? `Seed #${p2Index + 1}` : 'TBD'),
            avatar: player2?.avatar,
            score: 0,
            isYou: Boolean(effectiveAddress && player2?.wallet?.toLowerCase() === effectiveAddress.toLowerCase()),
          },
          status: roundNum === 1 && player1 && player2 ? 'live' : 'upcoming',
        });
      }
    }

    return roundMatches;
  };

  const activeMatches = getRoundMatches(selectedRound);
  const tournamentTitle = tournament?.name || tournament?.title || 'Interactive Bracket';

  return (
    <div className={`min-h-screen pb-28 font-sans select-none relative overflow-x-hidden ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>{tournamentTitle} | Live Bracket</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[260px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      <main className="relative max-w-md mx-auto px-4 pt-3 space-y-3.5 z-10">
        
        {/* Header Bar with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId}`)} />
            <div>
              <h1 className={`text-base font-game uppercase truncate max-w-[180px] ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                {tournament?.tournamentType === 'LEADERBOARD' ? 'STANDINGS' : 'LIVE BRACKET'}
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {tournament?.format || `${maxPlayers} Players`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1 font-mono font-black text-xs px-2.5 py-1 rounded-2xl border shadow-md ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#B45309]' : 'bg-[#0E1626] border-[#FACC15]/30 text-[#FACC15]'
            }`}>
              <img src="/assets/cartoon_ui/yellow/trophy.png" alt="Prize" className="w-4 h-4 object-contain" />
              <span>{tournament?.prizePool}</span>
            </div>
            <ThemeToggle />
          </div>
        </div>

        {/* Tournament Type: LEADERBOARD STANDINGS VIEW */}
        {tournament?.tournamentType === 'LEADERBOARD' ? (
          <div className="space-y-3">
            {/* Standings Rules Banner */}
            <div className={`p-3.5 rounded-3xl border space-y-1.5 shadow-md ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#38BDF8]/30'
            }`}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={`flex items-center gap-1 font-game ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Leaderboard Points Scoring</span>
                </span>
                <span className={`font-mono text-[10px] ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                  {tournament?.durationHours ? `${tournament.durationHours}h Arena` : 'Open Ladder'}
                </span>
              </div>
              <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                Win: <b className={isLush ? 'text-[#0F172A]' : 'text-white'}>+3 pts</b> • Draw: <b className={isLush ? 'text-[#0F172A]' : 'text-white'}>+1 pt</b> • Loss: <b className={isLush ? 'text-[#0F172A]' : 'text-white'}>0 pts</b>. Matches queued in the Arena update standings live!
              </p>
            </div>

            {/* Standings Table */}
            <div className={`p-4 rounded-3xl border shadow-xl space-y-2.5 ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626]/95 border-[#1E293B]'
            }`}>
              <h3 className={`text-xs font-game uppercase tracking-wider flex items-center justify-between border-b pb-2 ${
                isLush ? 'text-[#0F172A] border-[#E2E8F0]' : 'text-white border-[#1E293B]'
              }`}>
                <span>Rankings</span>
                <span className={`text-[10px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  {participants.length} Players Enrolled
                </span>
              </h3>

              {participants.length === 0 ? (
                <div className={`py-10 text-center text-xs ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  No players registered yet. Be the first to register and top the leaderboard!
                </div>
              ) : (
                <div className="space-y-2">
                  {participants.map((player: any, idx: number) => {
                    const isYou = Boolean(effectiveAddress && player.wallet?.toLowerCase() === effectiveAddress.toLowerCase());
                    const points = (player.points !== undefined) ? player.points : ((player.wins || 0) * 3 + (player.draws || 0));
                    return (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-2xl border flex items-center justify-between transition-all ${
                          isYou
                            ? isLush
                              ? 'bg-[#DCFCE7] border-[#22C55E] shadow-sm'
                              : 'bg-[#052E16] border-[#22C55E]/60 shadow-[0_0_12px_rgba(34,197,94,0.25)]'
                            : isLush
                            ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                            : 'bg-[#070D1B] border-[#1E293B]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono font-black text-xs ${
                            idx === 0 ? 'bg-[#FACC15] text-black shadow-sm' : idx === 1 ? 'bg-[#CBD5E1] text-black' : idx === 2 ? 'bg-[#B45309] text-white' : isLush ? 'bg-white border border-[#BBF7D0] text-[#0F172A]' : 'bg-white/10 text-white'
                          }`}>
                            #{idx + 1}
                          </div>

                          <div className="w-8 h-8 rounded-xl overflow-hidden bg-black/60 border border-white/20 flex-shrink-0 shadow-sm">
                            <img
                              src={player.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${player.wallet || idx}`}
                              alt={player.username}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="min-w-0">
                            <h4 className={`text-xs font-bold truncate max-w-[120px] flex items-center gap-1 ${
                              isLush ? 'text-[#0F172A]' : 'text-white'
                            }`}>
                              <span>{player.username}</span>
                              {isYou && <span className={`text-[9px] font-mono ${isLush ? 'text-[#16A34A]' : 'text-[#86EFAC]'}`}>(You)</span>}
                            </h4>
                            <span className={`text-[9px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                              {player.wins || 0}W - {player.losses || 0}L
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className={`text-xs font-black font-mono block ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>
                            {points} PTS
                          </span>
                          <span className={`text-[9px] font-mono ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                            {idx === 0 ? '50% Prize' : idx === 1 ? '25% Prize' : idx <= 3 ? '12.5% Prize' : 'Ranked'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Tournament Type: SINGLE ELIMINATION BRACKET VIEW */
          <div className="space-y-3.5">
            {/* Round Switcher Tabs */}
            <div className={`flex items-center gap-1 p-1.5 rounded-2xl border shadow-inner ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#090E1B] border-[#1E293B]'
            }`}>
              {Array.from({ length: totalRounds }, (_, i) => i + 1).map((roundNum) => {
                const isSelected = selectedRound === roundNum;
                const roundLabel = roundNum === totalRounds ? '🏆 Finals' : roundNum === totalRounds - 1 ? 'Semifinals' : `Round ${roundNum}`;
                return (
                  <button
                    key={roundNum}
                    onClick={() => {
                      playSound('button');
                      setSelectedRound(roundNum);
                    }}
                    className={`flex-1 py-2 rounded-xl text-[10px] font-game uppercase tracking-wider transition-all touch-target ${
                      isSelected
                        ? isLush
                          ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white border-2 border-[#86EFAC] shadow-md'
                          : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] border-b-2 border-b-[#1E3A8A] shadow-md'
                        : isLush
                        ? 'text-[#64748B] hover:text-[#0F172A]'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {roundLabel}
                  </button>
                );
              })}
            </div>

            {/* Bracket Match Cards */}
            {loading ? (
              <div className="py-16 text-center space-y-2">
                <RefreshCw className={`w-6 h-6 mx-auto animate-spin ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                <p className={`text-xs ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Loading bracket tree...</p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeMatches.map((match, idx) => {
                  const isMatchLive = match.status === 'live';
                  return (
                    <div
                      key={match.id}
                      className={`p-3.5 rounded-3xl border transition-all shadow-lg space-y-2.5 ${
                        isMatchLive
                          ? isLush
                            ? 'bg-white border-[#22C55E] shadow-[0_0_15px_rgba(34,197,94,0.2)]'
                            : 'bg-[#0E1626] border-[#38BDF8]/60 shadow-[0_0_15px_rgba(56,189,248,0.2)]'
                          : isLush
                          ? 'bg-white/95 border-[#BBF7D0]'
                          : 'bg-[#0E1626]/90 border-[#1E293B]'
                      }`}
                    >
                      {/* Match Header */}
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`font-mono font-bold ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                          Match #{idx + 1}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${
                          isMatchLive
                            ? 'bg-[#22C55E]/20 text-[#16A34A] border border-[#22C55E]/40'
                            : isLush
                            ? 'bg-[#F1F5F9] text-[#64748B]'
                            : 'bg-black/40 text-[#94A3B8]'
                        }`}>
                          {match.status}
                        </span>
                      </div>

                      {/* Player 1 Node */}
                      <div className={`p-2.5 rounded-2xl flex items-center justify-between border ${
                        match.p1.isWinner
                          ? 'bg-[#22C55E]/15 border-[#22C55E]/40'
                          : match.p1.isYou
                          ? isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#2563EB]/20 border-[#38BDF8]/50 text-white'
                          : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B] text-[#CBD5E1]'
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg overflow-hidden bg-black/60 border border-white/10 flex-shrink-0">
                            <img
                              src={match.p1.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${match.p1.username}`}
                              alt={match.p1.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <span className={`text-xs font-bold truncate max-w-[140px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                            {match.p1.username}
                          </span>
                          {match.p1.isYou && (
                            <span className="text-[8px] px-1.5 py-0.5 bg-[#2563EB] text-white rounded font-black">YOU</span>
                          )}
                        </div>
                        <span className={`font-mono font-black text-xs ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{match.p1.score}</span>
                      </div>

                      {/* VS Indicator */}
                      <div className="flex items-center justify-center">
                        <span className={`text-[9px] font-black tracking-widest uppercase ${isLush ? 'text-[#94A3B8]' : 'text-[#64748B]'}`}>VS</span>
                      </div>

                      {/* Player 2 Node */}
                      <div className={`p-2.5 rounded-2xl flex items-center justify-between border ${
                        match.p2.isWinner
                          ? 'bg-[#22C55E]/15 border-[#22C55E]/40'
                          : match.p2.isYou
                          ? isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#2563EB]/20 border-[#38BDF8]/50 text-white'
                          : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B] text-[#CBD5E1]'
                      }`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg overflow-hidden bg-black/60 border border-white/10 flex-shrink-0">
                            <img
                              src={match.p2.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${match.p2.username}`}
                              alt={match.p2.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <span className={`text-xs font-bold truncate max-w-[140px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                            {match.p2.username}
                          </span>
                          {match.p2.isYou && (
                            <span className="text-[8px] px-1.5 py-0.5 bg-[#2563EB] text-white rounded font-black">YOU</span>
                          )}
                        </div>
                        <span className={`font-mono font-black text-xs ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{match.p2.score}</span>
                      </div>

                      {/* Action CTA if user match */}
                      {(match.p1.isYou || match.p2.isYou) && isMatchLive && (
                        <button
                          onClick={() => {
                            playSound('button');
                            const game = (tournament?.gameKey || 'chess').toLowerCase();
                            router.push(`/game/${game}/play?tournamentId=${tournamentId}&matchId=${match.id}`);
                          }}
                          className="w-full py-3 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:translate-y-0.5 transition-all mt-1"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Play Match Now</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </main>

      <BottomNav />
    </div>
  );
}
