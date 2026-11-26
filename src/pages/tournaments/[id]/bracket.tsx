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
  LayoutList,
  ExternalLink,
  Download,
  Share2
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
import TapeOutCircuitSeal from '@/components/tournament/TapeOutCircuitSeal';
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
  const [claimedExplorerUrl, setClaimedExplorerUrl] = useState<string | null>(null);
  const [claimedTxHash, setClaimedTxHash] = useState<string | null>(null);
  const [leaderboardTab, setLeaderboardTab] = useState<'standings' | 'fixtures'>('standings');
  const [isExporting169, setIsExporting169] = useState(false);

  const handleDownload169 = async () => {
    playSound('button');
    setIsExporting169(true);
    const toastId = toast.loading('Generating 16:9 social bracket card...');
    try {
      const html2canvas = (await import('html2canvas')).default;
      const element = document.getElementById('tournament-export-card-16-9');
      if (!element) {
        toast.error('Card template not found', { id: toastId });
        return;
      }

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#070D1B',
      });

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `${(tournament?.name || 'nexplay-tournament').toLowerCase().replace(/\s+/g, '-')}-bracket-16x9.png`;
      link.href = dataUrl;
      link.click();
      toast.success('16:9 Bracket downloaded! Ready for socials.', { id: toastId });
    } catch (err: any) {
      console.warn('Export 16:9 error:', err);
      toast.error('Could not export image', { id: toastId });
    } finally {
      setIsExporting169(false);
    }
  };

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
    fetch(`/api/tournaments/${tournamentId}?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data.tournament) {
          setTournament(data.tournament);
          try {
            const stored = localStorage.getItem('nexplay_cached_tournaments');
            if (stored) {
              const list = JSON.parse(stored);
              const idx = list.findIndex((t: any) => t.id === tournamentId || t._id === tournamentId || t.slug === tournamentId);
              if (idx !== -1) {
                list[idx] = { ...list[idx], ...data.tournament, status: (data.tournament.status || 'upcoming').toLowerCase() };
                localStorage.setItem('nexplay_cached_tournaments', JSON.stringify(list));
              }
            }
          } catch (e) {}
        }
      })
      .catch(console.warn)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTournamentData();

    // Live 3-second heartbeat to synchronize opponent check-ins and match readiness instantly
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchTournamentData();
      }
    }, 3000);

    return () => clearInterval(interval);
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

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload169}
              disabled={isExporting169}
              className={`py-1.5 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-game uppercase tracking-wider transition shadow-sm active:scale-95 ${
                isLush
                  ? 'bg-white border-[#BBF7D0] text-[#166534] hover:bg-[#F0FDF4]'
                  : 'bg-[#0E1626] border-white/10 text-white hover:bg-white/10'
              }`}
              title="Download 16:9 Social Bracket Card for X / Telegram"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">16:9 Card</span>
            </button>

            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* TapeOut Circuit Verified Seal (Tournament Bracket Header) */}
        <div className="w-full">
          <TapeOutCircuitSeal tournamentId={tournamentId} variant="badge" />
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

            {/* Winner & Runner-Up Prize Notification & Settlement Banner */}
            {(() => {
              const effAddr = (effectiveAddress || '').toLowerCase();
              const champWallet = (tournament?.winner_wallet || tournament?.champion?.userId || tournament?.champion?.wallet || tournament?.championId || '').toLowerCase();
              const isChampion = Boolean(effAddr && champWallet && effAddr === champWallet);

              const finalMatch = (tournament?.matches || []).find((m: any) => m.round === totalRounds || m.id === `R${totalRounds}-M1`);
              const runnerUpObj = finalMatch ? (
                (finalMatch.player1?.wallet || finalMatch.player1?.userId || '').toLowerCase() === champWallet
                  ? finalMatch.player2
                  : finalMatch.player1
              ) : (tournament?.participants?.[1] || null);
              const runnerUpWallet = (runnerUpObj?.wallet || runnerUpObj?.userId || '').toLowerCase();
              const isRunnerUp = Boolean(effAddr && runnerUpWallet && effAddr === runnerUpWallet);

              if (!isChampion && !isRunnerUp) return null;

              // Parse prize amount and calculate exact place rewards
              const parsePrizePool = (rawStr: string) => {
                const match = String(rawStr || '').match(/([0-9.]+)\s*([A-Za-z]+|\$)/);
                if (match) return { amt: parseFloat(match[1]) || 0, curr: match[2] === '$' ? 'USDC' : (match[2] || 'USDC') };
                return { amt: 0, curr: 'OKB' };
              };
              const { amt: totalAmt, curr: poolCurr } = parsePrizePool(tournament?.prizePool);
              const formatAmt = (val: number) => {
                if (val < 0.0001) return val.toFixed(6).replace(/\.?0+$/, '');
                if (val < 1) return val.toFixed(4).replace(/\.?0+$/, '');
                return val.toFixed(2).replace(/\.?0+$/, '');
              };

              const userRewardAmt = isChampion
                ? (maxPlayers <= 4 ? totalAmt * 0.95 * 0.70 : totalAmt * 0.95 * 0.50)
                : (maxPlayers <= 4 ? totalAmt * 0.95 * 0.30 : totalAmt * 0.95 * 0.25);
              const userRewardFormatted = `${formatAmt(userRewardAmt)} ${poolCurr}`;
              const userXP = isChampion ? '+1,500 XP' : '+800 XP';
              const userTitle = isChampion ? '1st Place Champion' : '2nd Place Runner-Up';
              const userIcon = isChampion ? '🥇' : '🥈';

              const activeTx = claimedTxHash || tournament?.claimTxHash || tournament?.onchainSettlementTxHash;
              const poolStr = String(tournament?.prizePool || '').toLowerCase();
              const isXLayer = tournament?.chainId === 195 || tournament?.chainId === 1952 || tournament?.chainId === 196 || poolStr.includes('xlayer') || poolStr.includes('okb');
              const activeExplorerUrl = claimedExplorerUrl || (activeTx ? (
                isXLayer 
                  ? (tournament?.chainId === 196 ? `https://www.okx.com/web3/explorer/xlayer/tx/${activeTx}` : `https://www.okx.com/web3/explorer/xlayer-test/tx/${activeTx}`)
                  : (tournament?.chainId === 8453 ? `https://basescan.org/tx/${activeTx}` : `https://sepolia.basescan.org/tx/${activeTx}`)
              ) : null);

              const isAutoSettled = Boolean(tournament?.onchainSettlementTxHash);
              const isClaimed = Boolean(isAutoSettled || tournament?.prizeClaimed || tournament?.prizeEntitlement?.isClaimed || claimedExplorerUrl || claimedTxHash);

              if (isClaimed) {
                return (
                  <div className={`p-4 rounded-2xl border-2 text-center space-y-2 shadow-lg ${
                    isLush 
                      ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D]' 
                      : 'bg-emerald-950/40 border-[#22C55E]/60 text-white'
                  }`}>
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-xl">{userIcon}</span>
                      <span className="text-xs font-game uppercase font-black tracking-wider text-emerald-400">
                        {userTitle} • Prize Settled & Paid Out
                      </span>
                    </div>
                    <p className={`text-xs font-mono ${isLush ? 'text-emerald-900' : 'text-emerald-200'}`}>
                      Your entitled prize of <span className="font-black text-amber-300">{userRewardFormatted}</span> ({userXP}) was transferred directly to your wallet on-chain!
                    </p>
                    {activeExplorerUrl && (
                      <div className="pt-1">
                        <a
                          href={activeExplorerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 text-xs font-mono text-cyan-300 hover:text-cyan-200 border border-cyan-500/40 transition-all shadow-md active:scale-95"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View Payout on {isXLayer ? 'OKX X Layer Explorer' : 'Basescan'}</span>
                        </a>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FACC15]/20 via-[#EAB308]/20 to-[#CA8A04]/20 border-2 border-[#FACC15] text-center space-y-2.5 shadow-xl">
                  <div className="text-xs font-game uppercase text-[#FACC15] font-black tracking-wider flex items-center justify-center gap-1.5">
                    <span className="text-base">{userIcon}</span>
                    <span>{isChampion ? 'You Won This Tournament!' : 'You Placed 2nd as Runner-Up!'}</span>
                  </div>
                  <p className="text-[11px] text-[#CBD5E1] font-sans">
                    Claim your entitled prize reward ({userRewardFormatted}) directly to your wallet.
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
                          if (res.explorerUrl) {
                            setClaimedExplorerUrl(res.explorerUrl);
                          }
                          if (res.txHash) {
                            setClaimedTxHash(res.txHash);
                          }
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
                    <span>{isClaimingPrize ? 'Claiming Prize...' : `Claim ${userTitle} Prize`}</span>
                  </button>
                  {activeExplorerUrl && (
                    <div className="pt-1">
                      <a
                        href={activeExplorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-950/60 hover:bg-cyan-900/60 text-xs font-mono text-cyan-300 border border-cyan-500/40"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Settlement on {isXLayer ? 'OKX X Layer Explorer' : 'Basescan'}</span>
                      </a>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Tournament Type: LEADERBOARD STANDINGS & FIXTURES VIEW */}
        {tournament?.tournamentType === 'LEADERBOARD' ? (
          <div className="space-y-3">
            {/* Tab Toggle: Standings Table vs My League Fixtures */}
            <div className={`p-1 rounded-2xl border flex items-center gap-1 shadow-sm ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#090E1B] border-[#1E293B]'
            }`}>
              <button
                onClick={() => {
                  playSound('button');
                  setLeaderboardTab('standings');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-game uppercase tracking-wider transition-all touch-target ${
                  leaderboardTab === 'standings'
                    ? isLush
                      ? 'bg-[#22C55E] text-white font-bold shadow-md'
                      : 'bg-gradient-to-r from-[#FACC15] via-[#EAB308] to-[#CA8A04] text-black font-black shadow-md'
                    : isLush
                    ? 'text-[#64748B] hover:text-[#0F172A]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Standings Table</span>
              </button>

              <button
                onClick={() => {
                  playSound('button');
                  setLeaderboardTab('fixtures');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-game uppercase tracking-wider transition-all touch-target ${
                  leaderboardTab === 'fixtures'
                    ? isLush
                      ? 'bg-[#22C55E] text-white font-bold shadow-md'
                      : 'bg-gradient-to-r from-[#FACC15] via-[#EAB308] to-[#CA8A04] text-black font-black shadow-md'
                    : isLush
                    ? 'text-[#64748B] hover:text-[#0F172A]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>My League Fixtures</span>
              </button>
            </div>

            {/* Standings Rules Banner */}
            <div className={`p-3.5 rounded-3xl border space-y-1.5 shadow-md ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#38BDF8]/30'
            }`}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={`flex items-center gap-1 font-game ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Leaderboard Season Rules</span>
                </span>
                <span className={`font-mono text-[10px] ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                  {tournament?.leagueDurationDays ? `${tournament.leagueDurationDays}-Day Window` : (tournament?.durationHours ? `${tournament.durationHours}h Arena` : 'Open Ladder')}
                </span>
              </div>
              <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                Win: <b className={isLush ? 'text-[#0F172A]' : 'text-white'}>+3 pts</b> • Draw: <b className={isLush ? 'text-[#0F172A]' : 'text-white'}>+1 pt</b> • Loss: <b className={isLush ? 'text-[#0F172A]' : 'text-white'}>0 pts</b>. Matches can be played flexibly anytime during the season window!
              </p>
            </div>

            {leaderboardTab === 'standings' ? (
              /* Standings Table */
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
            ) : (
              /* My League Fixtures / All Fixtures */
              <div className={`p-4 rounded-3xl border shadow-xl space-y-3 ${
                isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626]/95 border-[#1E293B]'
              }`}>
                {(() => {
                  const effAddr = (effectiveAddress || '').toLowerCase();
                  const allMatches = matchesData || [];
                  const userMatches = allMatches.filter((m: any) => {
                    const p1 = (m.player1?.wallet || m.player1?.userId || '').toLowerCase();
                    const p2 = (m.player2?.wallet || m.player2?.userId || '').toLowerCase();
                    return effAddr && (p1 === effAddr || p2 === effAddr);
                  });
                  const displayMatches = userMatches.length > 0 ? userMatches : allMatches;
                  const completedCount = displayMatches.filter((m: any) => m.status === 'COMPLETED' || m.status === 'completed' || m.winner).length;

                  return (
                    <>
                      <div className="flex items-center justify-between border-b pb-2">
                        <div>
                          <h3 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                            {userMatches.length > 0 ? 'Your League Schedule' : 'All Season Fixtures'}
                          </h3>
                          <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                            Completed: {completedCount} / {displayMatches.length} Fixtures
                          </p>
                        </div>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-lg border ${
                          isLush ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]' : 'bg-[#10B981]/20 text-[#34D399] border-[#10B981]/40'
                        }`}>
                          Open Window
                        </span>
                      </div>

                      {displayMatches.length === 0 ? (
                        <div className={`py-10 text-center text-xs ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                          Fixtures will be generated when the tournament commences!
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {displayMatches.map((match: any, mIdx: number) => {
                            const p1Wallet = (match.player1?.wallet || match.player1?.userId || '').toLowerCase();
                            const p2Wallet = (match.player2?.wallet || match.player2?.userId || '').toLowerCase();
                            const isP1You = Boolean(effAddr && p1Wallet && p1Wallet === effAddr);
                            const isP2You = Boolean(effAddr && p2Wallet && p2Wallet === effAddr);
                            const opponent = isP1You ? match.player2 : (isP2You ? match.player1 : match.player2);
                            const isCompleted = match.status === 'COMPLETED' || match.status === 'completed' || Boolean(match.winner || match.winner_wallet);
                            const isWinner = isCompleted && Boolean(
                              (match.winner && (match.winner === (isP1You ? match.player1?.username : match.player2?.username))) ||
                              (match.winner_wallet && match.winner_wallet.toLowerCase() === effAddr)
                            );
                            const isDraw = isCompleted && match.status === 'DRAW';

                            return (
                              <div
                                key={match.id || mIdx}
                                className={`p-3 rounded-2xl border transition-all ${
                                  isCompleted
                                    ? isLush ? 'bg-[#F8FAFC] border-gray-200 opacity-90' : 'bg-[#0B132B]/60 border-[#1E293B] opacity-90'
                                    : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B] hover:border-[#38BDF8]/50'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${
                                    isLush ? 'bg-gray-100 text-gray-700' : 'bg-white/10 text-gray-300'
                                  }`}>
                                    Round {match.round || (mIdx + 1)} • Match #{match.matchNumber || (mIdx + 1)}
                                  </span>

                                  {isCompleted ? (
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                      isWinner
                                        ? 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40'
                                        : isDraw
                                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                        : 'bg-red-500/20 text-red-400 border border-red-500/40'
                                    }`}>
                                      {isWinner ? '+3 PTS (WIN)' : isDraw ? '+1 PT (DRAW)' : '0 PTS (LOSS)'}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-mono text-[#38BDF8] flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
                                      Ready to Play
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  {/* Player 1 */}
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <div className="w-7 h-7 rounded-lg overflow-hidden bg-black/40 border border-white/20 flex-shrink-0">
                                      <img
                                        src={match.player1?.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${p1Wallet || 'p1'}`}
                                        alt={match.player1?.username || 'Player 1'}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <span className={`text-xs font-bold truncate ${isP1You ? 'text-[#22C55E]' : isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                                      {match.player1?.username || 'Player 1'} {isP1You && '(You)'}
                                    </span>
                                  </div>

                                  <div className={`px-2 py-0.5 text-[10px] font-black font-mono rounded ${
                                    isLush ? 'bg-gray-100 text-gray-500' : 'bg-white/5 text-gray-400'
                                  }`}>
                                    VS
                                  </div>

                                  {/* Player 2 */}
                                  <div className="flex items-center gap-2 min-w-0 flex-1 justify-end text-right">
                                    <span className={`text-xs font-bold truncate ${isP2You ? 'text-[#22C55E]' : isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                                      {match.player2?.username || 'Player 2'} {isP2You && '(You)'}
                                    </span>
                                    <div className="w-7 h-7 rounded-lg overflow-hidden bg-black/40 border border-white/20 flex-shrink-0">
                                      <img
                                        src={match.player2?.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${p2Wallet || 'p2'}`}
                                        alt={match.player2?.username || 'Player 2'}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Action: Launch Match */}
                                {!isCompleted && (isP1You || isP2You) && (
                                  <div className="mt-2.5 pt-2 border-t border-white/5">
                                    <button
                                      onClick={() => {
                                        playSound('button');
                                        const game = (tournament?.gameKey || 'checkers').toLowerCase();
                                        const assignedSide = isP1You
                                          ? (game === 'checkers' ? 'LIGHT' : game === 'ludo' ? 'BLUE' : 'WHITE')
                                          : (game === 'checkers' ? 'DARK' : game === 'ludo' ? 'RED' : 'BLACK');
                                        const oppName = opponent?.username || 'Opponent';
                                        router.push(`/game/${game}/play?tournamentId=${tournamentId}&matchId=${match.id}&side=${assignedSide}&opponent=${encodeURIComponent(oppName)}`);
                                      }}
                                      className="w-full py-2 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:translate-y-0.5 transition-all"
                                    >
                                      <Play className="w-3.5 h-3.5 fill-white" />
                                      <span>Play Fixture Arena</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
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

      {/* TapeOut Circuit Verified Seal (Tournament Bracket Footer) */}
      <div className="w-full pt-4 pb-2">
        <TapeOutCircuitSeal tournamentId={tournamentId} variant="full" />
      </div>

      {/* 16:9 Offscreen Social Card Template for html2canvas export */}
      <div
        id="tournament-export-card-16-9"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '1280px',
          height: '720px',
          zIndex: -100,
          overflow: 'hidden',
        }}
        className="bg-[#070D1B] text-white p-8 flex flex-col justify-between font-sans relative"
      >
        {/* Ambient Glows */}
        <div className="absolute -top-20 -left-20 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Card Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Trophy className="w-6 h-6 text-yellow-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black font-game tracking-wider uppercase text-white">NEXPLAY</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  OFFICIAL ESPORTS ARENA
                </span>
              </div>
              <p className="text-xs text-gray-400">Provably Fair Web3 Tournaments on Base & OKX X Layer</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Circuit Referee Badge */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <div className="text-left">
                <div className="text-[9px] uppercase tracking-wider font-bold">TapeOut Circuit</div>
                <div className="text-[11px] font-mono font-black">REFEREE SECURED</div>
              </div>
            </div>

            {/* Prize Pool Badge */}
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300">
              <Trophy className="w-5 h-5 text-amber-400" />
              <div className="text-left">
                <div className="text-[9px] uppercase tracking-wider font-bold text-amber-400/80">Prize Pool</div>
                <div className="text-sm font-black font-game text-amber-300">{formatPrizeBadge(tournament?.prizePool)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tournament Title Banner */}
        <div className="flex items-center justify-between py-2 relative z-10">
          <div>
            <h1 className="text-3xl font-black font-game uppercase tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-100 to-amber-200">
              {tournament?.title || tournament?.name || 'Championship Cup'}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-white/10 text-gray-300 uppercase">
                {tournament?.gameType || 'CHECKERS'} 3D
              </span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 uppercase">
                {tournament?.tournamentType === 'LEADERBOARD' ? 'Round-Robin League Season' : 'Single Elimination Bracket'}
              </span>
              <span className="text-xs text-gray-400">
                {participants.length} Competitors Enrolled
              </span>
            </div>
          </div>

          {tournament?.winner && (
            <div className="px-4 py-2 rounded-xl bg-yellow-500/20 border border-yellow-500/50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-yellow-400" />
              <span className="text-xs font-game uppercase text-yellow-300 font-bold">
                Champion: {tournament.winner}
              </span>
            </div>
          )}
        </div>

        {/* Center Arena Content: Top 4 / Finalists or Leaderboard Podium */}
        <div className="flex-1 my-3 bg-[#0E1626]/80 rounded-2xl border border-white/10 p-5 relative z-10 flex flex-col justify-center">
          {tournament?.tournamentType === 'LEADERBOARD' ? (
            /* Leaderboard Table Grid */
            <div className="grid grid-cols-2 gap-3 h-full items-center">
              {[...participants]
                .map((p: any) => ({
                  ...p,
                  pts: p.points !== undefined ? Number(p.points) : ((p.wins || 0) * 3 + (p.draws || 0)),
                }))
                .sort((a, b) => b.pts - a.pts)
                .slice(0, 8)
                .map((player: any, idx: number) => (
                  <div
                    key={player.wallet || idx}
                    className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black font-game text-sm ${
                        idx === 0 ? 'bg-amber-400 text-black' : idx === 1 ? 'bg-slate-300 text-black' : idx === 2 ? 'bg-amber-700 text-white' : 'bg-white/10 text-white'
                      }`}>
                        #{idx + 1}
                      </div>
                      <div className="w-9 h-9 rounded-xl overflow-hidden bg-black/60 border border-white/20">
                        <img
                          src={player.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${player.wallet || idx}`}
                          alt={player.username}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">{player.username}</div>
                        <div className="text-[11px] text-gray-400 font-mono">{player.wins || 0}W - {player.losses || 0}L</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-black font-mono text-amber-300">{player.pts} PTS</div>
                      <div className="text-[10px] text-blue-400 font-mono">
                        {idx === 0 ? 'Champion (50%)' : idx === 1 ? 'Runner-Up (25%)' : idx <= 3 ? 'Semifinalist' : 'Contender'}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            /* Knockout Tree Showcase */
            <div className="grid grid-cols-3 gap-6 h-full items-center">
              {/* Round 1 / Semifinals Column */}
              <div className="space-y-3">
                <div className="text-xs font-game uppercase tracking-wider text-blue-400 text-center">Round 1 Matchups</div>
                {getRoundMatches(1).slice(0, 2).map((match, mIdx) => (
                  <div key={match.id || mIdx} className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-bold truncate max-w-[140px] ${match.p1.isWinner ? 'text-emerald-400 font-black' : 'text-gray-300'}`}>
                        {match.p1.username}
                      </span>
                      <span className="font-mono font-bold text-amber-300">{match.p1.score}</span>
                    </div>
                    <div className="border-t border-white/10 pt-1.5 flex items-center justify-between text-xs">
                      <span className={`font-bold truncate max-w-[140px] ${match.p2.isWinner ? 'text-emerald-400 font-black' : 'text-gray-300'}`}>
                        {match.p2.username}
                      </span>
                      <span className="font-mono font-bold text-amber-300">{match.p2.score}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Finals Column */}
              <div className="space-y-3">
                <div className="text-xs font-game uppercase tracking-wider text-amber-400 text-center">Grand Final</div>
                {getRoundMatches(totalRounds).slice(0, 1).map((match, mIdx) => (
                  <div key={match.id || mIdx} className="p-4 rounded-xl bg-amber-500/10 border-2 border-amber-500/40 space-y-3 shadow-lg">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-base">👑</span>
                        <span className={`font-bold truncate max-w-[130px] ${match.p1.isWinner ? 'text-amber-300 font-black' : 'text-gray-300'}`}>
                          {match.p1.username}
                        </span>
                      </div>
                      <span className="font-mono font-black text-amber-300 text-base">{match.p1.score}</span>
                    </div>
                    <div className="border-t border-amber-500/20 pt-2 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-base">⚔️</span>
                        <span className={`font-bold truncate max-w-[130px] ${match.p2.isWinner ? 'text-amber-300 font-black' : 'text-gray-300'}`}>
                          {match.p2.username}
                        </span>
                      </div>
                      <span className="font-mono font-black text-amber-300 text-base">{match.p2.score}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Champion Podium Column */}
              <div className="h-full flex flex-col items-center justify-center p-4 rounded-xl bg-gradient-to-b from-amber-500/20 via-amber-600/10 to-transparent border border-amber-500/30 text-center space-y-2">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-200 flex items-center justify-center text-3xl shadow-xl shadow-amber-500/30">
                  🏆
                </div>
                <div className="text-xs uppercase tracking-widest text-amber-400 font-game font-black">Tournament Champion</div>
                <div className="text-xl font-black font-game text-white">
                  {tournament?.winner || tournament?.champion?.username || 'Championship In Progress'}
                </div>
                <div className="text-xs font-mono text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30">
                  {formatPrizeBadge(tournament?.prizePool)} Entitled
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-gray-400 relative z-10">
          <div className="flex items-center gap-4">
            <span className="font-game text-white">nexplaygame.xyz</span>
            <span>•</span>
            <span>Automated Referee & Escrow Engine</span>
            <span>•</span>
            <span>On-Chain Verified</span>
          </div>
          <div className="font-mono text-[11px] text-gray-500">
            ID: {tournamentId}
          </div>
        </div>
      </div>

      </main>
    </div>
  );
}
