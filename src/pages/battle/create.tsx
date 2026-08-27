
import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import { Swords, Share2, Copy, Check, LogIn, Trophy, Flame } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import GameBackButton from '@/components/ui/GameBackButton';
import { resolveAppUsername, resolveAppAvatar, resolveEffectiveWalletAddress } from '@/utils/user';
import { playSound } from '@/utils/sound';

const GAMES = [
  { key: 'chess', name: 'Chess', icon: '/assets/cartoon_ui/purple/shop.png', fallbackEmoji: '♟️' },
  { key: 'ludo', name: 'Ludo', icon: '/assets/cartoon_ui/green/shop.png', fallbackEmoji: '🎲' },
  { key: 'checkers', name: 'Checkers', icon: '/assets/cartoon_ui/blue/shop.png', fallbackEmoji: '🏁' },
];

export default function CreateBattle() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser, login, ready } = usePrivy();

  const [selectedSport, setSelectedSport] = useState<string>('chess');
  const [opponent, setOpponent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [createdBattleId, setCreatedBattleId] = useState<string | null>(null);
  const [hasCopied, setHasCopied] = useState(false);
  const [dbUser, setDbUser] = useState<any>(null);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
  const myUsername = resolveAppUsername({ liveUser: dbUser, privyUser, address: effectiveAddress, fallback: 'Player' });
  const myAvatar = resolveAppAvatar({ liveUser: dbUser, privyUser, address: effectiveAddress, fallback: '/images/chess_3d.jpg' });

  useEffect(() => {
    if (router.query.game) setSelectedSport(String(router.query.game).toLowerCase());
    if (router.query.opponent) setOpponent(String(router.query.opponent));
  }, [router.query]);

  const handleCreate = async () => {
    if (!effectiveAddress && !privyUser) {
      login();
      return;
    }

    setIsLoading(true);
    playSound('button');
    try {
      const { createBattle } = await import('@/lib/backendApi');
      const data = await createBattle({
        creator_wallet: effectiveAddress || '0x0000000000000000000000000000000000000000',
        creator_username: myUsername,
        opponent_username: opponent ? opponent.replace('@', '').trim() : undefined,
        game_type: selectedSport || 'chess',
        creator_avatar: myAvatar,
      });

      if (data.error) throw new Error(data.error);

      const battleId = data.battle?.id || data.id || data._id || data.battle_id;
      if (!battleId) throw new Error('Invalid response from battle server');

      setCreatedBattleId(battleId);
      toast.success('1v1 Battle Created! (5 XP Deducted)', { icon: '⚔️' });
    } catch (error: any) {
      console.error('Create battle error:', error);
      toast.error(error.message || 'Failed to create battle');
    } finally {
      setIsLoading(false);
    }
  };

  const copyLink = () => {
    if (!createdBattleId) return;
    const url = `${window.location.origin}/battle/${createdBattleId}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setHasCopied(true);
      toast.success('Battle invite link copied!', { icon: '📋' });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const shareOnX = () => {
    if (!createdBattleId) return;
    const url = `${window.location.origin}/battle/${createdBattleId}`;
    const cleanOpp = opponent ? `@${opponent.replace('@', '')}` : 'anyone';
    const text = `I challenge ${cleanOpp} to a 1v1 ${selectedSport.toUpperCase()} battle on Base Sport Fantasy! ⚔️🔥\n\nAccept challenge: ${url}`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className={`min-h-screen pb-20 font-sans select-none transition-colors ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>Create 1v1 Battle | Base Sport Fantasy</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 backdrop-blur-xl border-b transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-[#86EFAC]' : 'bg-[#080E1C]/90 border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GameBackButton onClick={() => router.push('/battle')} />
            <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              PRO BATTLE
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {!createdBattleId ? (
          <div className="space-y-4">
            
            {/* Challenger vs Opponent HUD Card */}
            <div className={`p-6 rounded-3xl border-2 transition-all space-y-4 ${
              isLush ? 'bg-white border-[#BBF7D0] shadow-[0_6px_20px_rgba(34,197,94,0.12)]' : 'bg-[#0E1424] border-[#1E293B] shadow-[0_6px_20px_rgba(0,0,0,0.4)]'
            }`}>
              <div className="flex items-center justify-between gap-4">
                
                {/* Challenger (You) */}
                <div className="flex-1 flex flex-col items-center text-center space-y-2">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-3 border-[#38BDF8] shadow-md bg-[#0F172A]">
                    <img
                      src={myAvatar}
                      alt={myUsername}
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = '/images/chess_3d.jpg'; }}
                    />
                  </div>
                  <div className={`w-full px-2 py-1.5 rounded-xl border text-xs font-game truncate ${
                    isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    @{myUsername}
                  </div>
                </div>

                {/* VS Badge */}
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-b from-[#EF4444] to-[#B91C1C] text-white font-game text-xs flex items-center justify-center shadow-[0_4px_12px_rgba(239,68,68,0.5)]">
                  VS
                </div>

                {/* Opponent (Optional Invite) */}
                <div className="flex-1 flex flex-col items-center text-center space-y-2">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-3 border-[#F87171] shadow-md bg-[#0F172A] flex items-center justify-center text-xl font-game text-white/50">
                    {opponent ? opponent.slice(0, 2).toUpperCase() : '?'}
                  </div>
                  <input
                    type="text"
                    value={opponent}
                    onChange={(e) => setOpponent(e.target.value)}
                    placeholder="Opponent Handle"
                    className={`w-full px-2 py-1.5 rounded-xl border text-xs font-game text-center outline-none focus:border-[#F87171] ${
                      isLush ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]' : 'bg-[#080C14] border-[#1E293B] text-white'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Select Game Section */}
            <div className={`p-5 rounded-3xl border-2 transition-all space-y-3 ${
              isLush ? 'bg-white border-[#BBF7D0] shadow-[0_6px_20px_rgba(34,197,94,0.12)]' : 'bg-[#0E1424] border-[#1E293B] shadow-[0_6px_20px_rgba(0,0,0,0.4)]'
            }`}>
              <span className={`text-[11px] font-game uppercase tracking-wider block ${
                isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
              }`}>
                SELECT GAME
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {GAMES.map((g) => {
                  const isSelected = selectedSport === g.key;
                  return (
                    <button
                      key={g.key}
                      onClick={() => {
                        playSound('button');
                        setSelectedSport(g.key);
                      }}
                      className={`p-3.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 ${
                        isSelected
                          ? isLush
                            ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_4px_12px_rgba(34,197,94,0.3)] text-[#15803D]'
                            : 'bg-[#1E293B] border-[#38BDF8] shadow-[0_4px_12px_rgba(56,189,248,0.3)] text-[#38BDF8]'
                          : isLush
                          ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                          : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                      }`}
                    >
                      <span className="text-2xl">{g.fallbackEmoji}</span>
                      <span className="text-[11px] font-game uppercase font-bold">{g.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Create Button */}
            <button
              onClick={handleCreate}
              disabled={isLoading}
              className="w-full game-pill-btn game-pill-orange py-4 text-sm uppercase font-black flex items-center justify-center gap-2"
            >
              {isLoading ? 'INITIATING BATTLE...' : <>CREATE BATTLE (5 XP) ⚔️</>}
            </button>
          </div>
        ) : (
          /* Challenge Ready View */
          <div className={`p-6 rounded-3xl border-2 text-center space-y-4 ${
            isLush ? 'bg-white border-[#BBF7D0] shadow-[0_8px_24px_rgba(34,197,94,0.15)]' : 'bg-[#0E1424] border-[#1E293B] shadow-2xl'
          }`}>
            <div className="w-16 h-16 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/30 flex items-center justify-center mx-auto text-[#22C55E]">
              <Swords className="w-8 h-8" />
            </div>

            <div>
              <h2 className="text-xl font-game uppercase">CHALLENGE READY!</h2>
              <p className={`text-xs mt-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Share this invite link with <span className="font-bold">{opponent || 'your opponent'}</span> to start!
              </p>
            </div>

            {/* Link Box */}
            <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
              isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <code className="text-xs text-[#38BDF8] truncate flex-1 font-mono text-left">
                {`${typeof window !== 'undefined' ? window.location.origin : ''}/battle/${createdBattleId}`}
              </code>
              <button
                onClick={copyLink}
                className="px-3 py-1.5 game-pill-btn game-pill-blue text-[10px] font-game"
              >
                {hasCopied ? 'COPIED!' : 'COPY'}
              </button>
            </div>

            <button
              onClick={shareOnX}
              className="w-full py-3 rounded-2xl bg-black text-white font-game text-xs flex items-center justify-center gap-2 hover:bg-[#1E293B] transition-colors"
            >
              <Share2 className="w-4 h-4" /> SHARE ON X (TWITTER)
            </button>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => router.push(`/battle/${createdBattleId}`)}
                className="game-pill-btn game-pill-blue py-3 text-xs"
              >
                VIEW LOBBY
              </button>
              <button
                onClick={() => router.push(`/game/${selectedSport}/play?matchId=${createdBattleId}&mode=pvp&roomId=${createdBattleId}&host=true`)}
                className="game-pill-btn game-pill-green py-3 text-xs font-black"
              >
                ENTER ARENA 🚀
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
