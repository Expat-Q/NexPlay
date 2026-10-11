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
  RefreshCw,
  CheckCircle2,
  LayoutList
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { resolveEffectiveWalletAddress, resolveAppUsername } from '@/utils/user';
import toast from 'react-hot-toast';
import TournamentBracketTree from '@/components/tournament/TournamentBracketTree';
import { formatPrizeBadge } from '@/lib/tournamentUtils';
import { getAuthToken } from '@/lib/authToken';

export interface BracketMatch {
  id: string;
  round: number;
  scheduledTime?: string;
  player1CheckedIn?: boolean;
  player2CheckedIn?: boolean;
  forfeited?: boolean;
  forfeitedPlayer?: string;
  p1: { username: string; avatar?: string; score: number; isWinner?: boolean; isYou?: boolean; wallet?: string };
  p2: { username: string; avatar?: string; score: number; isWinner?: boolean; isYou?: boolean; wallet?: string };
  status: 'live' | 'upcoming' | 'finished' | 'COMPLETED' | string;
}

export default function TournamentBracketPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const { isLush } = useTheme();

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
  const playerName = resolveAppUsername({ privyUser, address, fallback: 'You' });

  const [tournament, setTournament] = useState<any>(null);
  const [viewMode, setViewMode] = useState<'diagram' | 'cards'>('diagram');
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [checkingInMatchId, setCheckingInMatchId] = useState<string | null>(null);
  const [isClaimingPrize, setIsClaimingPrize] = useState(false);

  // Instant Cache Hydration
  useEffect(() => {
    if (!tournamentId || typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('nexplay_cached_tournaments') || localStorage.getItem('bsf_created_tournaments');
      if (stored) {
        const list = JSON.parse(stored);
        const match = list.find((t: any) => t.id === tournamentId || t._id === tournamentId || t.slug === tournamentId);
        if (match) {
          setTournament(match);
          setLoading(false);
        }
      }
    } catch (e) {}
  }, [tournamentId]);

  const fetchTournamentData = () => {
    if (!tournamentId) return;
    fetch(`/api/tournaments/${tournamentId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.tournament) setTournament(data.tournament);
      })
      .catch(console.warn)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTournamentData();
  }, [tournamentId]);

  // Handle 5-Minute Check-In
  const handleCheckIn = async (matchId: string) => {
    if (!effectiveAddress) {
      toast.error('Please connect your wallet to check in');
      return;
    }
    playSound('button');
    setCheckingInMatchId(matchId);

    // Optimistically reflect check-in in local React state immediately
    const effAddr = effectiveAddress.toLowerCase();
    setTournament((prev: any) => {
      if (!prev || !prev.matches) return prev;
      const updatedMatches = prev.matches.map((m: any) => {
        const isTarget = m.id === matchId || (matchId.startsWith('R') && `R${m.round}-M${m.matchNumber}` === matchId);
        if (isTarget) {
          const isP1 = (m.player1?.wallet || '').toLowerCase() === effAddr || 
                       (m.player1?.userId || '').toLowerCase() === effAddr ||
                       (m.player1?.address || '').toLowerCase() === effAddr ||
                       (m.player1?.username || '').toLowerCase() === (playerName || '').toLowerCase();
          return {
            ...m,
            player1CheckedIn: isP1 ? true : m.player1CheckedIn,
            player2CheckedIn: !isP1 ? true : m.player2CheckedIn,
          };
        }
        return m;
      });
      return { ...prev, matches: updatedMatches };
    });

    try {
      const token = getAuthToken();
      const res = await fetch('/api/tournaments/check_in', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          tournamentId,
          matchId,
          userWallet: effectiveAddress,
          token: token || undefined,
        })
      }).then(r => r.json());

      if (res.success) {
        if (res.forfeited) {
          playSound('win');
          toast.success(res.message, { icon: '🏆', duration: 5000 });
        } else {
          toast.success(res.message || 'Checked in successfully! Match is ready.', { icon: '✅' });
        }
        // Background sync to ensure full tree alignment
        fetchTournamentData();
      } else {
        toast.error(res.error || 'Failed to check in');
        // Rollback on actual rejection
        fetchTournamentData();
      }
    } catch (e: any) {
      toast.error(e.message || 'Check-in failed');
      fetchTournamentData();
    } finally {
      setCheckingInMatchId(null);
    }
  };

  const maxPlayers = Number(tournament?.maxPlayers) || 16;
  const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));

  const participants = tournament?.participants || [];
  const matchesData = tournament?.matches || [];

  const getRoundMatches = (roundNum: number): BracketMatch[] => {
    const matchesInThisRound = maxPlayers / Math.pow(2, roundNum);
    const roundMatches: BracketMatch[] = [];

    // Calculate scheduled window for this round
    const tourneyStart = tournament?.startTime ? new Date(tournament.startTime).getTime() : Date.now();
    const roundStartMs = tourneyStart + (roundNum - 1) * 15 * 60 * 1000;
    const roundEndMs = roundStartMs + 15 * 60 * 1000;
    const formatTime = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const scheduledWindowStr = `${formatTime(roundStartMs)} – ${formatTime(roundEndMs)}`;

    for (let m = 0; m < matchesInThisRound; m++) {
      const matchKey = `R${roundNum}-M${m + 1}`;
      const existingMatch = matchesData.find((match: any) => match.id === matchKey || (match.round === roundNum && match.matchNumber === m + 1));

      if (existingMatch) {
        const p1Id = (existingMatch.player1?.wallet || existingMatch.player1?.userId || '').toLowerCase();
        const p2Id = (existingMatch.player2?.wallet || existingMatch.player2?.userId || '').toLowerCase();
        const winnerWallet = (existingMatch.winner_wallet || '').toLowerCase();
        const effAddr = (effectiveAddress || '').toLowerCase();

        roundMatches.push({
          id: existingMatch.id || matchKey,
          round: roundNum,
          scheduledTime: scheduledWindowStr,
          player1CheckedIn: Boolean(existingMatch.player1CheckedIn),
          player2CheckedIn: Boolean(existingMatch.player2CheckedIn),
          forfeited: Boolean(existingMatch.forfeited),
          forfeitedPlayer: existingMatch.forfeitedPlayer,
          p1: {
            username: existingMatch.player1?.username || 'TBD',
            avatar: existingMatch.player1?.avatar,
            score: existingMatch.player1?.score || 0,
            isWinner: Boolean(
              (existingMatch.winner && existingMatch.winner === existingMatch.player1?.username) ||
              (winnerWallet && p1Id && winnerWallet === p1Id)
            ),
            isYou: Boolean(effAddr && p1Id && p1Id === effAddr),
            wallet: existingMatch.player1?.wallet || existingMatch.player1?.userId,
          },
          p2: {
            username: existingMatch.player2?.username || 'TBD',
            avatar: existingMatch.player2?.avatar,
            score: existingMatch.player2?.score || 0,
            isWinner: Boolean(
              (existingMatch.winner && existingMatch.winner === existingMatch.player2?.username) ||
              (winnerWallet && p2Id && winnerWallet === p2Id)
            ),
            isYou: Boolean(effAddr && p2Id && p2Id === effAddr),
            wallet: existingMatch.player2?.wallet || existingMatch.player2?.userId,
          },
          status: existingMatch.status || 'upcoming',
        });
      } else {
        const p1Index = m * 2;
        const p2Index = m * 2 + 1;
        const player1 = roundNum === 1 ? participants[p1Index] : null;
        const player2 = roundNum === 1 ? participants[p2Index] : null;
        const p1Addr = (player1?.wallet || player1?.userId || '').toLowerCase();
        const p2Addr = (player2?.wallet || player2?.userId || '').toLowerCase();
        const effAddr = (effectiveAddress || '').toLowerCase();

        roundMatches.push({
          id: matchKey,
          round: roundNum,
          scheduledTime: scheduledWindowStr,
          p1: {
            username: player1?.username || (roundNum === 1 ? `Seed #${p1Index + 1}` : 'TBD'),
            avatar: player1?.avatar,
            score: 0,
            isYou: Boolean(effAddr && p1Addr && p1Addr === effAddr),
            wallet: player1?.wallet || player1?.userId,
          },
          p2: {
            username: player2?.username || (roundNum === 1 ? `Seed #${p2Index + 1}` : 'TBD'),
            avatar: player2?.avatar,
            score: 0,
            isYou: Boolean(effAddr && p2Addr && p2Addr === effAddr),
            wallet: player2?.wallet || player2?.userId,
          },
          status: roundNum === 1 && player1 && player2 ? 'live' : 'upcoming',
        });
      }
    }

    return roundMatches;
  };

  const activeMatches = getRoundMatches(selectedRound);
  const tournamentTitle = tournament?.name || tournament?.title || 'Interactive Bracket';

  if (loading && !tournament) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center space-y-2 select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
      }`}>
        <Head>
          <title>Tournament Bracket | NexPlay</title>
        </Head>
        <RefreshCw className={`w-8 h-8 animate-spin ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
        <p className={`text-xs font-game tracking-wider uppercase ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
          Loading Bracket...
        </p>
      </div>
    );
  }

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

      <main className={`relative mx-auto px-4 pt-3 md:pt-6 space-y-3.5 md:space-y-6 z-10 transition-all duration-300 ${
        viewMode === 'diagram' ? 'max-w-xl md:max-w-7xl' : 'max-w-md md:max-w-5xl'
      }`}>
        
        {/* Header Bar with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId}`)} />
            <h1 className={`text-base font-game uppercase truncate max-w-[220px] md:max-w-md ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              {tournament?.tournamentType === 'LEADERBOARD' ? 'STANDINGS' : 'LIVE BRACKET'}
            </h1>
          </div>

          <div className="md:hidden">
            <ThemeToggle />
          </div>
        </div>

        {/* Championship Completed Podium Link & Winner Manual Claim Banner */}
        {String(tournament?.status).toUpperCase() === 'COMPLETED' && (
          <div className="space-y-2">
            <div
              onClick={() => {
                playSound('button');
                router.push(`/tournaments/${tournamentId}/champion`);
              }}
              className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between group shadow-lg ${
                isLush 
                  ? 'bg-[#FEF9C3] border-[#FACC15] text-[#854D0E] hover:bg-[#FEF08A]' 
                  : 'bg-gradient-to-r from-[#854D0E]/40 via-[#A16207]/30 to-[#0F172A] border-[#FACC15]/60 text-white hover:border-[#FACC15]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🏆</span>
                <div>
                  <h3 className="text-xs font-game uppercase font-bold tracking-wider">Tournament Concluded</h3>
                  <p className="text-[10px] text-[#FACC15] font-mono">
                    Winner: {tournament?.champion?.username || tournament?.winner_username || tournament?.winner || 'Champion Crowned'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-game uppercase px-2.5 py-1 rounded-xl bg-[#FACC15] text-black font-bold shadow-sm group-hover:scale-105 transition-transform">
                View Podium
              </span>
            </div>

            {/* Winner Manual Prize Claim Banner */}
            {(() => {
              const effAddr = (effectiveAddress || '').toLowerCase();
              const champWallet = (tournament?.winner_wallet || tournament?.champion?.userId || tournament?.champion?.wallet || tournament?.championId || '').toLowerCase();
              const isChampion = Boolean(effAddr && champWallet && effAddr === champWallet);
              const isClaimed = Boolean(tournament?.prizeClaimed || tournament?.prizeEntitlement?.isClaimed);

              if (!isChampion) return null;

              if (isClaimed) {
                return (
                  <div className="p-3 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/40 text-center text-xs font-mono text-[#22C55E] flex items-center justify-center gap-2 shadow-md">
                    <span>✅</span>
                    <span>Prize Claimed Successfully! ({tournament?.prizePool || 'USDC'})</span>
                  </div>
                );
              }

              return (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FACC15]/20 via-[#EAB308]/20 to-[#CA8A04]/20 border-2 border-[#FACC15] text-center space-y-2 shadow-xl">
                  <div className="text-xs font-game uppercase text-[#FACC15] font-black tracking-wider flex items-center justify-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FACC15]" />
                    <span>You Won This Tournament!</span>
                  </div>
                  <p className="text-[11px] text-[#CBD5E1] font-sans">
                    Claim your entitled prize reward ({tournament?.prizePool || 'USDC'}) directly to your wallet.
                  </p>
                  <button
                    disabled={isClaimingPrize}
                    onClick={async () => {
                      setIsClaimingPrize(true);
                      playSound('win');
                      try {
                        const token = getAuthToken();
                        const res = await fetch(`/api/tournaments/${tournamentId}/claim`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { Authorization: `Bearer ${token}` } : {}),
                          },
                          body: JSON.stringify({ wallet: effectiveAddress }),
                        }).then(r => r.json());

                        if (res.success || res.status === 'success') {
                          toast.success('🎉 Prize claimed successfully!', { icon: '🏆', duration: 6000 });
                          fetchTournamentData();
                        } else {
                          toast.error(res.message || res.error || 'Failed to claim prize');
                        }
                      } catch (err: any) {
                        toast.error(err.message || 'Error claiming prize');
                      } finally {
                        setIsClaimingPrize(false);
                      }
                    }}
                    className="w-full py-3 game-pill-btn game-pill-gold text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5"
                  >
                    <Trophy className="w-4 h-4 fill-black" />
                    <span>{isClaimingPrize ? 'Claiming Prize...' : 'Claim Prize Reward'}</span>
                  </button>
                </div>
              );
            })()}
          </div>
        )}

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
                  {[...participants]
                    .map((player: any) => ({
                      ...player,
                      calculatedPoints: (player.points !== undefined) ? Number(player.points) : ((player.wins || 0) * 3 + (player.draws || 0))
                    }))
                    .sort((a, b) => b.calculatedPoints - a.calculatedPoints || (b.wins || 0) - (a.wins || 0))
                    .map((player: any, idx: number) => {
                      const isYou = Boolean(effectiveAddress && player.wallet?.toLowerCase() === effectiveAddress.toLowerCase());
                      const points = player.calculatedPoints;
                    return (
                      <div
                        key={player.wallet || idx}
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
          /* Tournament Type: SINGLE ELIMINATION BRACKET */
          <div className="space-y-3.5">
            {/* View Mode Toggle: Diagram View vs Cards View */}
            <div className={`p-1 rounded-2xl border flex items-center gap-1 shadow-sm ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#090E1B] border-[#1E293B]'
            }`}>
              <button
                onClick={() => {
                  playSound('button');
                  setViewMode('diagram');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-game uppercase tracking-wider transition-all touch-target ${
                  viewMode === 'diagram'
                    ? isLush
                      ? 'bg-[#22C55E] text-white font-bold shadow-md'
                      : 'bg-gradient-to-r from-[#FACC15] via-[#EAB308] to-[#CA8A04] text-black font-black shadow-md'
                    : isLush
                    ? 'text-[#64748B] hover:text-[#0F172A]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>Tree Bracket View</span>
              </button>
              <button
                onClick={() => {
                  playSound('button');
                  setViewMode('cards');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-game uppercase tracking-wider transition-all touch-target ${
                  viewMode === 'cards'
                    ? isLush
                      ? 'bg-[#22C55E] text-white font-bold shadow-md'
                      : 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB] text-white font-black shadow-md'
                    : isLush
                    ? 'text-[#64748B] hover:text-[#0F172A]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Match Cards View</span>
              </button>
            </div>

            {/* Content for Active View Mode */}
            {viewMode === 'diagram' ? (
              <TournamentBracketTree
                tournament={tournament}
                effectiveAddress={effectiveAddress}
                onCheckIn={handleCheckIn}
                checkingInMatchId={checkingInMatchId}
                onEnterArena={(matchId) => {
                  playSound('button');
                  const game = (tournament?.gameKey || 'chess').toLowerCase();
                  const targetMatch = (tournament?.matches || []).find((m: any) => 
                    m.id === matchId || 
                    (matchId.startsWith('R') && `R${m.round}-M${m.matchNumber}` === matchId)
                  );
                  const effAddr = (effectiveAddress || '').toLowerCase();
                  const p1Addr = (targetMatch?.player1?.wallet || targetMatch?.player1?.userId || '').toLowerCase();
                  const isP1 = Boolean(effAddr && p1Addr && effAddr === p1Addr);
                  const assignedSide = isP1
                    ? (game === 'checkers' ? 'LIGHT' : game === 'ludo' ? 'BLUE' : 'WHITE')
                    : (game === 'checkers' ? 'DARK' : game === 'ludo' ? 'RED' : 'BLACK');
                  const oppName = isP1 ? targetMatch?.player2?.username : targetMatch?.player1?.username;
                  router.push(`/game/${game}/play?tournamentId=${tournamentId}&matchId=${matchId}&side=${assignedSide}&opponent=${encodeURIComponent(oppName || 'Opponent')}`);
                }}
                isLush={isLush}
              />
            ) : (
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
                      {/* Match Header with Scheduled Time & Status */}
                      <div className="flex items-center justify-between text-[10px] pb-1 border-b border-white/5">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-mono font-bold ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                            Match #{idx + 1}
                          </span>
                          {match.scheduledTime && (
                            <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${isLush ? 'bg-[#F0FDF4] text-[#166534]' : 'bg-[#1E293B] text-[#38BDF8]'}`}>
                              🕒 {match.scheduledTime}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {match.forfeited && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/40 uppercase">
                              No-Show Forfeit
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${
                            isMatchLive
                              ? 'bg-[#22C55E]/20 text-[#16A34A] border border-[#22C55E]/40'
                              : match.status === 'COMPLETED'
                              ? isLush ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#22C55E]/15 text-[#22C55E]'
                              : isLush
                              ? 'bg-[#F1F5F9] text-[#64748B]'
                              : 'bg-black/40 text-[#94A3B8]'
                          }`}>
                            {match.status}
                          </span>
                        </div>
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
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs font-bold truncate max-w-[120px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                                {match.p1.username}
                              </span>
                              {match.p1.isYou && (
                                <span className="text-[8px] px-1.5 py-0.5 bg-[#2563EB] text-white rounded font-black">YOU</span>
                              )}
                            </div>
                            {match.player1CheckedIn ? (
                              <span className="text-[8px] font-mono text-[#22C55E] flex items-center gap-0.5">
                                <CheckCircle2 className="w-2.5 h-2.5" /> Checked In
                              </span>
                            ) : (
                              <span className="text-[8px] font-mono text-[#94A3B8]">Awaiting Check-In</span>
                            )}
                          </div>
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
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs font-bold truncate max-w-[120px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                                {match.p2.username}
                              </span>
                              {match.p2.isYou && (
                                <span className="text-[8px] px-1.5 py-0.5 bg-[#2563EB] text-white rounded font-black">YOU</span>
                              )}
                            </div>
                            {match.player2CheckedIn ? (
                              <span className="text-[8px] font-mono text-[#22C55E] flex items-center gap-0.5">
                                <CheckCircle2 className="w-2.5 h-2.5" /> Checked In
                              </span>
                            ) : (
                              <span className="text-[8px] font-mono text-[#94A3B8]">Awaiting Check-In</span>
                            )}
                          </div>
                        </div>
                        <span className={`font-mono font-black text-xs ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{match.p2.score}</span>
                      </div>

                      {/* Check-In & Action CTA for User Match */}
                      {(match.p1.isYou || match.p2.isYou) && match.status !== 'COMPLETED' && (
                        <div className="space-y-1.5 pt-1">
                          {(() => {
                            const isTourneyLive = (tournament?.status === 'LIVE' || tournament?.status === 'IN_PROGRESS') && (tournament?.matches?.length > 0);
                            if (!isTourneyLive) {
                              return (
                                <div className={`p-2.5 rounded-xl text-center text-[11px] font-mono leading-relaxed border ${
                                  isLush
                                    ? 'bg-[#FEF9C3] border-[#FDE047] text-[#854D0E]'
                                    : 'bg-[#1E293B]/80 border-[#FACC15]/30 text-[#FACC15]'
                                }`}>
                                  ⏳ Waiting for tournament to start ({participants.length}/{maxPlayers} players registered)
                                </div>
                              );
                            }

                            const tourneyStartStr = tournament?.startedAt || tournament?.startTime || tournament?.tournamentStartAt || tournament?.startDate;
                            const tourneyStartMs = tourneyStartStr ? new Date(tourneyStartStr).getTime() : 0;
                            const isStarted = tourneyStartMs > 0 ? (Date.now() >= tourneyStartMs) : true;

                            if (!isStarted) {
                              return (
                                <div className={`p-2.5 rounded-xl text-center text-[11px] font-mono leading-relaxed border ${
                                  isLush
                                    ? 'bg-[#FEF9C3] border-[#FDE047] text-[#854D0E]'
                                    : 'bg-[#1E293B]/80 border-[#FACC15]/30 text-[#FACC15]'
                                }`}>
                                  🕒 Check-in opens when the tournament starts ({new Date(tourneyStartMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                                </div>
                              );
                            }

                            const isNotCheckedIn = (match.p1.isYou && !match.player1CheckedIn) || (match.p2.isYou && !match.player2CheckedIn);

                            if (isNotCheckedIn) {
                              return (
                                <button
                                  disabled={checkingInMatchId === match.id}
                                  onClick={() => handleCheckIn(match.id)}
                                  className="w-full py-3 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:translate-y-0.5 transition-all"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>{checkingInMatchId === match.id ? 'Checking In...' : 'Check In (I\'m Ready • 5m Window)'}</span>
                                </button>
                              );
                            }

                            return (
                              <div className="space-y-1.5">
                                {(match.player1CheckedIn && match.player2CheckedIn) || isMatchLive ? (
                                  <button
                                    onClick={() => {
                                      playSound('button');
                                      const game = (tournament?.gameKey || 'chess').toLowerCase();
                                      const isP1 = match.p1.isYou;
                                      const assignedSide = isP1
                                        ? (game === 'checkers' ? 'LIGHT' : game === 'ludo' ? 'BLUE' : 'WHITE')
                                        : (game === 'checkers' ? 'DARK' : game === 'ludo' ? 'RED' : 'BLACK');
                                      const oppName = isP1 ? match.p2.username : match.p1.username;
                                      router.push(`/game/${game}/play?tournamentId=${tournamentId}&matchId=${match.id}&side=${assignedSide}&opponent=${encodeURIComponent(oppName || 'Opponent')}`);
                                    }}
                                    className="w-full py-3 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:translate-y-0.5 transition-all"
                                  >
                                    <Play className="w-3.5 h-3.5 fill-white" />
                                    <span>Enter Live Match Arena</span>
                                  </button>
                                ) : (
                                  <div className="space-y-1.5">
                                    <div className={`p-2.5 rounded-xl text-center text-[11px] font-mono leading-relaxed border ${
                                      isLush
                                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                                        : 'bg-[#070D1B] border-[#0284C7]/30 text-[#38BDF8]'
                                    }`}>
                                      {"✅ You're Checked In • Waiting for Opponent (Auto-advances if no-show after 5 mins)"}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      </main>
    </div>
  );
}
