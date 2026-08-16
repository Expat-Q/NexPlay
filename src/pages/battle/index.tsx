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

export default function BattlesPage() {
  const router = useRouter();
  const { user } = useUser();
  const [activeTab, setActiveTab] = useState<'lobby' | 'challenges' | 'history'>('lobby');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedGameForChallenge, setSelectedGameForChallenge] = useState('CHESS');
  const [wagerAmount, setWagerAmount] = useState('10');
  const [friendUsername, setFriendUsername] = useState('');
  const [battles, setBattles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentUserId = user?.id || 'player_' + (typeof window !== 'undefined' ? localStorage.getItem('guest_id') || 'guest' : 'guest');
  const currentUsername = user?.google?.name || (user?.wallet?.address ? `${user.wallet.address.slice(0, 6)}...` : 'Challenger');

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
      const wagerNum = parseFloat(wagerAmount) || 10;
      const res = await api.matchmaking.createBattle(
        currentUserId,
        currentUsername,
        selectedGameForChallenge.toUpperCase(),
        wagerNum
      );
      toast.success(`1v1 Wager Battle Created for ${wagerNum} USDC!`, { icon: '⚔️' });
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
      router.push(`/game/${gameRoute}/play?battleId=${battle.id}&mode=wager`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to accept battle');
    }
  };

  const activeBattles = battles.filter((b) => b.status === 'PENDING' || b.status === 'STARTED');
  const incomingChallenges = battles.filter((b) => b.status === 'PENDING' && b.challengerId !== currentUserId);
  const battleHistory: any[] = [];

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 1v1 Wager Battles</title>
      </Head>

      {/* Frame 09: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              BATTLES
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadBattles}
              disabled={loading}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
              title="Refresh battles"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="p-2 rounded-xl bg-[#2F69FF] hover:bg-[#2557D6] text-white transition-colors flex items-center gap-1 text-xs font-semibold px-3"
            >
              <Plus className="w-4 h-4" /> Challenge
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 09: Segmented Tabs (Lobby, Challenges, History) */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'lobby', label: 'Lobby' },
            { id: 'challenges', label: 'Challenges (2)' },
            { id: 'history', label: 'History' },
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

        {/* ======================================================== */}
        {/* TAB 1: LOBBY */}
        {/* ======================================================== */}
        {activeTab === 'lobby' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            
            {/* Create Battle Hero Banner Card (Frame 09) */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0E1424] via-[#131C31] to-[#0E1424] border border-[#1E293B] flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#2F69FF] uppercase tracking-wider">
                  <Swords className="w-3.5 h-3.5" /> 1v1 Arena
                </div>
                <h3 className="text-sm font-bold text-white">Create Battle</h3>
                <p className="text-xs text-[#A0AEC0]">Challenge a friend directly</p>
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowCreateModal(true)}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                Create
              </Button>
            </div>

            {/* Active Battles Section (Frame 09) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#FB923C]" /> Active Battles ({activeBattles.length})
                </h3>
              </div>

              {activeBattles.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex flex-col items-center justify-center text-center space-y-3 shadow-sm">
                  <div className="w-12 h-12 rounded-full bg-[#131C31] flex items-center justify-center">
                    <Swords className="w-5 h-5 text-[#A0AEC0]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">No active battles</h4>
                    <p className="text-xs text-[#A0AEC0] mt-1">Start a new match or challenge a friend</p>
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
                        className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-3 shadow-sm hover:border-[#2F69FF]/40 transition-colors"
                      >
                        {/* Left Thumbnail & Info */}
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0 flex items-center justify-center font-bold text-xs text-[#2F69FF] bg-gradient-to-br from-[#131C31] to-[#0E1424]">
                            {battle.gameType?.slice(0, 4) || 'GAME'}
                          </div>
                          <div className="space-y-0.5">
                            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                              {battle.gameType}
                              <span className="text-[#A0AEC0] font-normal">
                                {isMyChallenge ? `(You vs ${battle.opponentUsername || 'Open'})` : `vs @${battle.challengerUsername}`}
                              </span>
                            </h4>
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="text-[#38BDF8] font-bold flex items-center gap-1">
                                <Coins className="w-3 h-3 text-[#FBBF24]" />
                                {battle.wagerAmountUsdc || 10} USDC
                              </span>
                              <span className="text-[#6B7280]">•</span>
                              <span className="text-[#A0AEC0]">
                                {battle.status === 'PENDING' ? 'Waiting for Match' : 'In Progress'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right Action */}
                        {isMyChallenge ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => router.push(`/game/${gameRoute}/play?battleId=${battle.id}&mode=wager`)}
                          >
                            Enter
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleAcceptBattle(battle)}
                          >
                            Accept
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
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => router.push('/game')}
                icon={<Swords className="w-4 h-4" />}
              >
                Find New Match in Arcade
              </Button>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: INCOMING CHALLENGES (Frame 09) */}
        {/* ======================================================== */}
        {activeTab === 'challenges' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <h3 className="text-sm font-bold text-white">Incoming Wagers ({incomingChallenges.length})</h3>

            {incomingChallenges.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-center space-y-2">
                <Users className="w-8 h-8 text-[#6B7280] mx-auto" />
                <h4 className="text-xs font-bold text-white">No incoming challenges</h4>
                <p className="text-[11px] text-[#A0AEC0]">Direct friend invitations will appear here</p>
              </div>
            ) : (
              incomingChallenges.map((challenge) => (
                <div
                  key={challenge.id}
                  className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-white">@{challenge.challengerUsername}</div>
                    <div className="text-[11px] text-[#38BDF8] font-semibold">{challenge.gameType} • {challenge.wagerAmountUsdc} USDC</div>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleAcceptBattle(challenge)}
                  >
                    Accept
                  </Button>
                </div>
              ))
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: BATTLE HISTORY (Frame 09) */}
        {/* ======================================================== */}
        {activeTab === 'history' && (
          <div className="space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Match History</h3>
              <span className="text-xs text-[#A0AEC0]">Last 30 Days</span>
            </div>

            <div className="space-y-2">
              {battleHistory.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#0E1424] border border-[#1E293B] text-center space-y-3">
                  <div className="w-10 h-10 mx-auto rounded-full bg-[#131C31] flex items-center justify-center">
                    <Clock className="w-5 h-5 text-[#A0AEC0]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">No match history yet</h4>
                    <p className="text-xs text-[#A0AEC0] mt-1">Play your first match to see history here</p>
                  </div>
                  <Button variant="primary" size="sm" onClick={() => router.push('/game/chess/play')}>
                    Play Now
                  </Button>
                </div>
              ) : (
                battleHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        item.result === 'win'
                          ? 'bg-[#22C55E]/10 text-[#22C55E] border border-[#22C55E]/30'
                          : 'bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/30'
                      }`}>
                        {item.result === 'win' ? 'W' : 'L'}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">vs @{item.opponent}</h4>
                        <span className="text-[10px] text-[#6B7280]">{item.game} • {item.time}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`text-xs font-bold ${
                        item.result === 'win' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                      }`}>
                        {item.delta}
                      </span>
                      <span className="text-[10px] text-[#6B7280] block">Rating</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </main>

      {/* Frame 09: Create Challenge Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-3xl bg-[#080C14] border border-[#1E293B] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
              <h3 className="text-sm font-bold text-white">Create Direct Challenge</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-[#A0AEC0] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-left">
              <div>
                <label className="text-xs font-medium text-[#A0AEC0] block mb-1">Friend Username</label>
                <input
                  type="text"
                  placeholder="@username"
                  value={friendUsername}
                  onChange={(e) => setFriendUsername(e.target.value.replace('@', ''))}
                  className="w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl px-4 py-2.5 text-xs outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#A0AEC0] block mb-1">Choose Game</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'CHESS', name: 'Chess' },
                    { id: 'CHECKERS', name: 'Checkers' },
                    { id: 'LUDO', name: 'Ludo' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setSelectedGameForChallenge(g.id)}
                      className={`p-2 rounded-xl text-xs font-semibold border transition-all ${
                        selectedGameForChallenge === g.id
                          ? 'bg-[#2F69FF] border-[#2F69FF] text-white'
                          : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0]'
                      }`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#A0AEC0] block mb-1">Wager Amount (USDC)</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {['5', '10', '25', '50'].map((amt) => (
                    <button
                      key={amt}
                      onClick={() => setWagerAmount(amt)}
                      className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        wagerAmount === amt
                          ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]'
                          : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0]'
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
                  className="w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl px-4 py-2 text-xs outline-none"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={isSubmitting}
                onClick={handleSendChallenge}
              >
                {isSubmitting ? 'Creating...' : `Create ${wagerAmount || 10} USDC Battle`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Frame 09: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
