import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import { Swords, Share2, Copy, Check, LogIn, Trophy, Flame } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Battle } from '@/types/battle';
import { api } from '@/lib/api';
import { getBattle } from '@/lib/backendApi';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import GameBackButton from '@/components/ui/GameBackButton';
import { resolveAppUsername, resolveAppAvatar, resolveEffectiveWalletAddress } from '@/utils/user';
import { playSound } from '@/utils/sound';
import { toastConfirm } from '@/utils/toastConfirm';

export default function BattleDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser, login, ready } = usePrivy();

  const [battle, setBattle] = useState<Battle | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const [dbUser, setDbUser] = useState<any>(null);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
  const currentUsername = resolveAppUsername({ liveUser: dbUser, privyUser, address: effectiveAddress, fallback: 'Player' });
  const currentAvatar = resolveAppAvatar({ liveUser: dbUser, privyUser, address: effectiveAddress, fallback: '/images/chess_3d.jpg' });

  // Fetch battle details
  const fetchBattleData = async () => {
    if (!id) return;
    try {
      const data = await api.matchmaking.getBattle(id as string);
      if (data?.battle) {
        setBattle(data.battle);
      } else {
        const legacyData = await getBattle(id as string);
        if (legacyData) setBattle(legacyData);
      }
    } catch (error: any) {
      try {
        const legacyData = await getBattle(id as string);
        if (legacyData) setBattle(legacyData);
      } catch (legacyErr) {
        console.warn('Error fetching battle:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    fetchBattleData();
    const interval = setInterval(fetchBattleData, 6000);
    return () => clearInterval(interval);
  }, [id]);

  // Poll for status change to ACTIVE
  useEffect(() => {
    if (!battle || battle.status !== 'PENDING') return;

    const interval = setInterval(async () => {
      try {
        const refreshed = await getBattle(battle.id);
        if (refreshed && (refreshed.status === 'ACTIVE' || refreshed.status === 'ACCEPTED' || refreshed.status === 'STARTED')) {
          setBattle(refreshed);
          toast.success('Battle Accepted! Entering arena...', { icon: '⚔️' });
          const sportKey = (refreshed.sport || 'chess').toLowerCase();
          setTimeout(() => {
            router.push(`/game/${sportKey}/play?matchId=${refreshed.id}&mode=pvp&roomId=${refreshed.id}`);
          }, 1000);
        }
      } catch (e) {
        // ignore polling error
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [battle?.id, battle?.status]);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/battle/${battle?.id || id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setHasCopied(true);
      toast.success('Battle invite link copied!', { icon: '📋' });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const handlePlayGame = () => {
    if (!battle) return;
    const sportKey = (battle.sport || 'chess').toLowerCase();
    router.push(`/game/${sportKey}/play?matchId=${battle.id}&mode=pvp&roomId=${battle.id}`);
  };

  const handleAcceptChallenge = async () => {
    if (!battle) return;
    if (!effectiveAddress && !privyUser) {
      login();
      return;
    }

    setSubmitting(true);
    playSound('button');
    try {
      const { acceptBattle } = await import('@/lib/backendApi');
      const data = await acceptBattle({
        battleId: battle.id,
        userAddress: effectiveAddress || '0x0000000000000000000000000000000000000000',
        userHandle: currentUsername,
        userAvatar: currentAvatar,
      });

      toast.success('Challenge Accepted! Entering arena...', { icon: '🔥' });
      if (data?.battle) setBattle(data.battle);

      const sportKey = (battle.sport || 'chess').toLowerCase();
      const opp = (battle.player1 as any)?.username || battle.player1?.twitterHandle || 'Challenger';
      setTimeout(() => {
        router.push(`/game/${sportKey}/play?matchId=${battle.id}&mode=pvp&roomId=${battle.id}&opponent=${encodeURIComponent(opp)}`);
      }, 1000);
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'Failed to accept battle');
      setSubmitting(false);
    }
  };

  const handleDeclineChallenge = async () => {
    if (!battle) return;

    toastConfirm('Decline this 1v1 battle challenge?', async () => {
      try {
        const { cancelBattle } = await import('@/lib/backendApi');
        await cancelBattle({ battleId: battle.id, userAddress: effectiveAddress || '' });
        toast.success('Battle challenge declined');
        router.push('/battle');
      } catch (e: any) {
        toast.error(e.message || 'Failed to decline');
      }
    });
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center font-sans ${isLush ? 'bg-[#F0FDF4]' : 'bg-[#080C14]'}`}>
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin w-10 h-10 border-4 border-t-transparent border-[#22C55E] rounded-full"></div>
          <span className={`text-xs font-game uppercase tracking-widest ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>Loading Arena...</span>
        </div>
      </div>
    );
  }

  if (!battle) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-6 text-center font-sans ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
      }`}>
        <div className={`p-8 rounded-3xl border-2 max-w-md w-full space-y-4 ${
          isLush ? 'bg-white border-[#BBF7D0] shadow-[0_8px_24px_rgba(34,197,94,0.15)]' : 'bg-[#0E1424] border-[#1E293B] shadow-2xl'
        }`}>
          <div className="w-16 h-16 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center mx-auto text-[#EF4444]">
            <Swords className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-game uppercase">Battle Not Found</h1>
          <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
            This battle challenge may have expired, finished, or been removed.
          </p>
          <div className="pt-2 flex gap-3">
            <button
              onClick={() => router.push('/battle')}
              className="flex-1 game-pill-btn game-pill-blue py-3 text-xs"
            >
              ARENA LOBBY
            </button>
            <button
              onClick={() => router.push('/battle/create')}
              className="flex-1 game-pill-btn game-pill-green py-3 text-xs"
            >
              NEW BATTLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  const p1Address = battle.player1?.address?.toLowerCase() || '';
  const myAddress = (effectiveAddress || '').toLowerCase();
  const isPlayer1 = !!(myAddress && p1Address && myAddress === p1Address);
  const isPending = battle.status === 'PENDING';

  const p1Name = (battle.player1 as any)?.username || battle.player1?.twitterHandle || 'Challenger';
  const p1Avatar = battle.player1?.avatar || '/images/chess_3d.jpg';
  const p2Name = (battle.player2 as any)?.username || battle.player2?.twitterHandle || 'Opponent';
  const p2Avatar = battle.player2?.avatar || '/images/chess_3d.jpg';
  const wagerAmt = (battle as any).wagerAmountUsdc;

  return (
    <div className={`min-h-screen pb-20 font-sans select-none transition-colors ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>1v1 Battle | @{p1Name} vs @{p2Name}</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 backdrop-blur-xl border-b transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-[#86EFAC]' : 'bg-[#080E1C]/90 border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GameBackButton onClick={() => router.push('/battle')} />
            <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              1V1 ARENA CHALLENGE
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 hover:scale-105 active:scale-95 flex items-center justify-center transition-all p-1.5"
              title="Share Challenge"
            >
              {hasCopied ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Share2 className="w-4 h-4 text-[#38BDF8]" />}
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Match Header Tag */}
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-game uppercase px-3 py-1 rounded-full border-2 ${
            isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-[#1E293B] text-[#38BDF8] border-[#334155]'
          }`}>
            🎮 {battle.sport || 'CHESS'} • {battle.status}
          </span>
          <span className={`text-[11px] font-game uppercase ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
            STAKES: {wagerAmt ? `${wagerAmt} USDC` : 'FRIENDLY (5 $NEX)'}
          </span>
        </div>

        {/* Challenger Card (Player 1) */}
        <div className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center text-center space-y-3 relative ${
          isLush 
            ? 'bg-white border-[#BBF7D0] shadow-[0_6px_20px_rgba(34,197,94,0.12)]' 
            : 'bg-[#0E1424] border-[#1E293B] shadow-[0_6px_20px_rgba(0,0,0,0.4)]'
        }`}>
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#38BDF8] shadow-lg bg-[#0F172A]">
              <img
                src={p1Avatar}
                alt={p1Name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                }}
              />
            </div>
            <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full bg-[#38BDF8] text-black text-[9px] font-game uppercase tracking-wider font-black shadow-sm">
              CHALLENGER
            </span>
          </div>

          <div>
            <h3 className="text-lg font-game uppercase">@{p1Name}</h3>
            <span className="text-[11px] text-[#38BDF8] font-game uppercase tracking-wider font-bold">
              {isPlayer1 ? 'YOU' : 'CHALLENGER'}
            </span>
          </div>

          {/* Score Display */}
          <div className={`w-full py-3 px-4 rounded-2xl border ${
            isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
          }`}>
            <span className="text-[10px] text-[#94A3B8] font-game uppercase tracking-wider block">SCORE</span>
            <span className="text-2xl font-game">{battle.player1?.score || 0}</span>
          </div>
        </div>

        {/* VS Badge */}
        <div className="flex items-center justify-center -my-2 relative z-10">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-[#EF4444] to-[#B91C1C] border-2 border-white text-white font-game text-sm flex items-center justify-center shadow-[0_4px_12px_rgba(239,68,68,0.5)]">
            VS
          </div>
        </div>

        {/* Opponent Card (Player 2) */}
        <div className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center text-center space-y-3 relative ${
          isLush 
            ? 'bg-white border-[#BBF7D0] shadow-[0_6px_20px_rgba(34,197,94,0.12)]' 
            : 'bg-[#0E1424] border-[#1E293B] shadow-[0_6px_20px_rgba(0,0,0,0.4)]'
        }`}>
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#F87171] shadow-lg bg-[#0F172A]">
              <img
                src={p2Avatar}
                alt={p2Name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                }}
              />
            </div>
            <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full bg-[#F87171] text-black text-[9px] font-game uppercase tracking-wider font-black shadow-sm">
              OPPONENT
            </span>
          </div>

          <div>
            <h3 className="text-lg font-game uppercase">@{p2Name}</h3>
            <span className="text-[11px] text-[#F87171] font-game uppercase tracking-wider font-bold">
              {!isPlayer1 ? 'YOU' : 'OPPONENT'}
            </span>
          </div>

          {/* Score Display */}
          <div className={`w-full py-3 px-4 rounded-2xl border ${
            isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
          }`}>
            <span className="text-[10px] text-[#94A3B8] font-game uppercase tracking-wider block">SCORE</span>
            <span className="text-2xl font-game">{battle.player2?.score || 0}</span>
          </div>

          {/* Action Buttons */}
          <div className="w-full pt-2">
            {isPending && !isPlayer1 ? (
              <div className="grid grid-cols-2 gap-3 w-full">
                <button
                  onClick={handleDeclineChallenge}
                  disabled={submitting}
                  className="game-pill-btn game-pill-red py-3 text-xs uppercase"
                >
                  DECLINE (-10 $NEX)
                </button>
                <button
                  onClick={handleAcceptChallenge}
                  disabled={submitting}
                  className="game-pill-btn game-pill-green py-3 text-xs uppercase font-black"
                >
                  {submitting ? 'JOINING...' : 'ACCEPT (-5 $NEX)'}
                </button>
              </div>
            ) : isPending && isPlayer1 ? (
              <div className="space-y-2 w-full">
                <button
                  onClick={handleCopyLink}
                  className="w-full game-pill-btn game-pill-blue py-3 text-xs uppercase flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4" /> SHARE INVITE LINK
                </button>
                <button
                  onClick={handlePlayGame}
                  className="w-full game-pill-btn game-pill-green py-3 text-xs uppercase font-black"
                >
                  ENTER ARENA ⚔️
                </button>
              </div>
            ) : (
              <button
                onClick={handlePlayGame}
                className="w-full game-pill-btn game-pill-green py-3 text-xs uppercase font-black"
              >
                ENTER ARENA ⚔️
              </button>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}
