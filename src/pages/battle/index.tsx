import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Swords, 
  Plus, 
  Search, 
  ArrowLeft, 
  Users, 
  Clock, 
  Flame, 
  Trophy, 
  Check, 
  X,
  Sparkles,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Coins,
  RefreshCw
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { WAGERS_ENABLED, REAL_MONEY_DISABLED_MESSAGE } from '@/lib/env';
import { resolveAppUsername } from '@/utils/user';

export default function BattlesPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { user } = useUser();
  const [activeTab, setActiveTab] = useState<'lobby' | 'challenges' | 'history'>('lobby');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedGameForChallenge, setSelectedGameForChallenge] = useState('CHESS');
  const [wagerAmount, setWagerAmount] = useState(WAGERS_ENABLED ? '10' : '0');
  const [friendUsername, setFriendUsername] = useState('');
  const [battles, setBattles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentUserId = user?.id || 'player_' + (typeof window !== 'undefined' ? localStorage.getItem('guest_id') || 'guest' : 'guest');
  const currentUsername = resolveAppUsername({ privyUser: user, fallback: 'Challenger' });

  const loadBattles = async () => {
    setLoading(true);
    try {
      const res = await api.matchmaking.getBattles();
      if (res?.battles) {
        setBattles(res.battles);
      }
    } catch (err: any) {
      console.warn('Could not load battles:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBattles();
  }, []);

  const handleSendChallenge = async () => {
    setIsSubmitting(true);
    try {
      // v1: wagers are flagged off, so no stake is ever sent or implied.
      const wagerNum = WAGERS_ENABLED ? (parseFloat(wagerAmount) || 10) : 0;
      const res = await api.matchmaking.createBattle(
        currentUserId,
        currentUsername,
        selectedGameForChallenge.toUpperCase(),
        wagerNum
      );
      toast.success(
        WAGERS_ENABLED
          ? `1v1 Wager Battle Created for ${wagerNum} USDC!`
          : 'Friendly 1v1 Battle Created!',
        { icon: '⚔️' }
      );
      setShowCreateModal(false);
      setFriendUsername('');
      loadBattles();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create challenge');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcceptBattle = async (battle: any) => {
    try {
      await api.matchmaking.acceptBattle(battle.id, currentUserId, currentUsername);
      toast.success('Battle Accepted! Entering Arena...', { icon: '🔥' });
      const gameRoute = battle.gameType?.toLowerCase() || 'chess';
      router.push(`/game/${gameRoute}/play?matchId=${battle.id}&mode=wager`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to accept battle');
    }
  };

  const activeBattles = battles.filter((b) => b.status === 'PENDING' || b.status === 'STARTED');
  const incomingChallenges = battles.filter((b) => b.status === 'PENDING' && b.challengerId !== currentUserId);
  const battleHistory: any[] = [];

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>{WAGERS_ENABLED ? 'Base Sport Fantasy | 1v1 Wager Battles' : 'Base Sport Fantasy | 1v1 Battles'}</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-xl transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080E1C]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow" />
            </button>
            <h1 className={`text-lg font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              1V1 WAGER BATTLES
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadBattles}
              disabled={loading}
              className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 hover:scale-105 active:scale-95 flex items-center justify-center transition-all p-1.5"
              title="Refresh battles"
            >
              <RefreshCw className={`w-4 h-4 text-[#38BDF8] ${loading ? 'animate-spin' : ''}`} />
            </button>
            <Button
              variant="game-gold"
              size="sm"
              onClick={() => setShowCreateModal(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              CREATE
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Segmented Tabs (Lobby, Challenges, History) */}
        <div className="flex items-center p-1.5 rounded-2xl bg-[#080E1C] border border-[#1E293B] gap-1.5 shadow-inner">
          {[
            { id: 'lobby', label: 'ARENA LOBBY' },
            { id: 'challenges', label: 'CHALLENGES' },
            { id: 'history', label: 'HISTORY' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-game transition-all text-center uppercase tracking-wider touch-target ${
                  isActive
                    ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_2px_8px_rgba(37,99,235,0.6)]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: LOBBY */}
        {activeTab === 'lobby' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            
            {/* Create Battle Hero Banner Card */}
            <div className="p-4 rounded-3xl bg-gradient-to-b from-[#0E1626] to-[#080E1C] border-t-2 border-t-[#FACC15]/40 border-x border-b border-[#1E293B] flex items-center justify-between shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-game text-[#FACC15] uppercase tracking-wider">
                  <Swords className="w-3.5 h-3.5" /> HIGH STAKES ARENA
                </div>
                <h3 className="text-base font-game text-white uppercase">CUSTOM WAGER</h3>
                <p className="text-xs text-[#94A3B8]">{WAGERS_ENABLED ? 'Challenge a friend directly with USDC escrow' : 'Challenge a friend directly for rating and XP'}</p>
              </div>

              <Button
                variant="game-gold"
                size="md"
                onClick={() => setShowCreateModal(true)}
                icon={<Plus className="w-4 h-4" />}
              >
                CREATE
              </Button>
            </div>

            {/* Active Battles Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-game text-white flex items-center gap-1.5 uppercase tracking-wider">
                  <Flame className="w-4 h-4 text-[#FB923C]" /> ACTIVE BATTLES ({activeBattles.length})
                </h3>
              </div>

              {activeBattles.length === 0 ? (
                <div className="p-8 rounded-3xl bg-[#0E1626] border border-[#1E293B] flex flex-col items-center justify-center text-center space-y-3 shadow-inner">
                  <div className="w-14 h-14 rounded-2xl bg-[#080E1C] border border-[#1E293B] flex items-center justify-center shadow-md">
                    <Swords className="w-6 h-6 text-[#38BDF8]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-game text-white uppercase">NO OPEN BATTLES</h4>
                    <p className="text-xs text-[#94A3B8] mt-1">Create your wager room or challenge a player</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeBattles.map((battle) => {
                    const isMyChallenge = battle.challengerId === currentUserId;
                    const gameRoute = (battle.gameType || 'chess').toLowerCase();

                    return (
                      <div
                        key={battle.id}
                        className="p-3.5 rounded-3xl bg-gradient-to-b from-[#0E1626] to-[#080E1C] border border-[#1E293B] flex items-center justify-between gap-3 shadow-[0_4px_12px_rgba(0,0,0,0.5)] hover:border-[#38BDF8]/50 transition-all"
                      >
                        {/* Left Thumbnail & Info */}
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[#080E1C] border-2 border-[#38BDF8] flex-shrink-0 flex items-center justify-center font-game text-xs text-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.3)]">
                            {battle.gameType?.slice(0, 4) || 'GAME'}
                          </div>
                          <div className="space-y-0.5">
                            <h4 className="text-xs font-game text-white flex items-center gap-1.5">
                              {battle.gameType}
                              <span className="text-[#94A3B8] font-normal text-[11px]">
                                {isMyChallenge ? `(You vs ${battle.opponentUsername || 'Open'})` : `vs @${battle.challengerUsername}`}
                              </span>
                            </h4>
                            <div className="flex items-center gap-2 text-[11px]">
                              {WAGERS_ENABLED ? (
                                <span className="text-[#FACC15] font-game font-bold flex items-center gap-1">
                                  <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
                                  {battle.wagerAmountUsdc || 10} USDC
                                </span>
                              ) : (
                                <span className="text-[#38BDF8] font-game font-bold flex items-center gap-1">
                                  <Swords className="w-3.5 h-3.5 text-[#38BDF8]" />
                                  Friendly
                                </span>
                              )}
                              <span className="text-[#64748B]">•</span>
                              <span className="text-[#94A3B8] text-[10px]">
                                {battle.status === 'PENDING' ? 'Waiting for Match' : 'In Progress'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right Action */}
                        {isMyChallenge ? (
                          <Button
                            variant="game-primary"
                            size="sm"
                            onClick={() => router.push(`/game/${gameRoute}/play?battleId=${battle.id}&mode=wager`)}
                          >
                            ENTER
                          </Button>
                        ) : (
                          <Button
                            variant="game-green"
                            size="sm"
                            onClick={() => handleAcceptBattle(battle)}
                          >
                            ACCEPT
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Find Match CTA */}
            <div className="pt-2">
              <Button
                variant="game-green"
                size="xl"
                fullWidth
                onClick={() => router.push('/')}
                icon={<Swords className="w-5 h-5" />}
              >
                FIND INSTANT 1V1 MATCH
              </Button>
            </div>

          </div>
        )}

        {/* TAB 2: INCOMING CHALLENGES */}
        {activeTab === 'challenges' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <h3 className="text-xs font-game text-white uppercase tracking-wider">INCOMING WAGERS ({incomingChallenges.length})</h3>

            {incomingChallenges.length === 0 ? (
              <div className="p-8 rounded-3xl bg-[#0E1626] border border-[#1E293B] text-center space-y-2">
                <Users className="w-8 h-8 text-[#64748B] mx-auto" />
                <h4 className="text-xs font-game text-white uppercase">NO INCOMING CHALLENGES</h4>
                <p className="text-[11px] text-[#94A3B8]">Direct friend invitations will appear here</p>
              </div>
            ) : (
              incomingChallenges.map((challenge) => (
                <div
                  key={challenge.id}
                  className="p-3.5 rounded-3xl bg-[#0E1626] border border-[#1E293B] flex items-center justify-between shadow-md"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-game text-white">@{challenge.challengerUsername}</div>
                    <div className="text-[11px] font-game text-[#38BDF8]">{challenge.gameType}{WAGERS_ENABLED ? ` • ${challenge.wagerAmountUsdc} USDC` : ' • Friendly'}</div>
                  </div>

                  <Button
                    variant="game-green"
                    size="sm"
                    onClick={() => handleAcceptBattle(challenge)}
                  >
                    ACCEPT
                  </Button>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: BATTLE HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-game text-white uppercase tracking-wider">MATCH HISTORY</h3>
              <span className="text-xs text-[#94A3B8]">Last 30 Days</span>
            </div>

            <div className="space-y-2">
              {battleHistory.length === 0 ? (
                <div className="p-8 rounded-3xl bg-[#0E1626] border border-[#1E293B] text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-[#080E1C] border border-[#1E293B] flex items-center justify-center">
                    <Clock className="w-5 h-5 text-[#38BDF8]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-game text-white uppercase">NO MATCH HISTORY YET</h4>
                    <p className="text-xs text-[#94A3B8] mt-1">Play your first battle to see history here</p>
                  </div>
                  <Button variant="game-green" size="md" onClick={() => router.push('/game/chess/play')}>
                    PLAY NOW
                  </Button>
                </div>
              ) : (
                battleHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[#0E1626] border border-[#1E293B] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl font-game flex items-center justify-center text-xs ${
                        item.result === 'win'
                          ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                          : 'bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40'
                      }`}>
                        {item.result === 'win' ? 'W' : 'L'}
                      </div>
                      <div>
                        <h4 className="text-xs font-game text-white">vs @{item.opponent}</h4>
                        <span className="text-[10px] text-[#64748B]">{item.game} • {item.time}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`text-xs font-game ${
                        item.result === 'win' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                      }`}>
                        {item.delta}
                      </span>
                      <span className="text-[10px] text-[#64748B] block">Rating</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </main>

      {/* Create Challenge Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150 select-none">
          <div className="w-full max-w-sm rounded-[32px] bg-gradient-to-b from-[#182848] via-[#0E1A33] to-[#080E1C] border-4 border-[#2563EB] p-5 space-y-4 shadow-[0_0_50px_rgba(37,99,235,0.6)]">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-base font-game text-white uppercase tracking-wider">CREATE WAGER BATTLE</h3>
              <button
                onClick={() => {
                  playSound('button');
                  setShowCreateModal(false);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
              >
                <img src="/assets/cartoon_ui/blue/close.png" alt="Close" className="w-full h-full object-contain" />
              </button>
            </div>

            <div className="space-y-3 text-left">
              <div>
                <label className="text-xs font-game text-[#94A3B8] uppercase block mb-1">Friend Username</label>
                <input
                  type="text"
                  placeholder="@username"
                  value={friendUsername}
                  onChange={(e) => setFriendUsername(e.target.value.replace('@', ''))}
                  className="w-full bg-[#080E1C] border-2 border-[#1E293B] focus:border-[#38BDF8] text-white rounded-2xl px-4 py-2.5 text-xs outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-game text-[#94A3B8] uppercase block mb-1">Choose Game</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'CHESS', name: 'Chess' },
                    { id: 'CHECKERS', name: 'Checkers' },
                    { id: 'LUDO', name: 'Ludo' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        playSound('button');
                        setSelectedGameForChallenge(g.id);
                      }}
                      className={`p-2.5 rounded-2xl text-xs font-game uppercase tracking-wide border-2 transition-all ${
                        selectedGameForChallenge === g.id
                          ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] border-[#38BDF8] text-white shadow-md'
                          : 'bg-[#080E1C] border-[#1E293B] text-[#94A3B8]'
                      }`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              </div>

              {WAGERS_ENABLED ? (
                <div>
                  <label className="text-xs font-game text-[#94A3B8] uppercase block mb-1">Wager Amount (USDC)</label>
                  <div className="grid grid-cols-4 gap-1.5 mb-2">
                    {['5', '10', '25', '50'].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => {
                          playSound('button');
                          setWagerAmount(amt);
                        }}
                        className={`py-2 rounded-xl text-xs font-game border-2 transition-all ${
                          wagerAmount === amt
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8] shadow-sm'
                            : 'bg-[#080E1C] border-[#1E293B] text-[#94A3B8]'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    placeholder="Custom USDC amount"
                    value={wagerAmount}
                    onChange={(e) => setWagerAmount(e.target.value)}
                    className="w-full bg-[#080E1C] border-2 border-[#1E293B] focus:border-[#38BDF8] text-white rounded-2xl px-4 py-2 text-xs outline-none"
                  />
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-[#080E1C] border-2 border-[#1E293B] flex items-start gap-2.5">
                  <span className="text-base leading-none mt-0.5">🛡️</span>
                  <div>
                    <p className="text-xs font-game text-[#94A3B8] uppercase tracking-wide">Stakes</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                      {REAL_MONEY_DISABLED_MESSAGE} This match is played for rating and XP only.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 space-y-2">
              <Button
                variant="game-gold"
                size="lg"
                fullWidth
                disabled={isSubmitting}
                onClick={handleSendChallenge}
              >
                {isSubmitting
                  ? 'CREATING...'
                  : WAGERS_ENABLED
                  ? `CREATE ${wagerAmount || 10} USDC BATTLE`
                  : 'CREATE FRIENDLY BATTLE'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
