import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Bell, 
  Swords, 
  Trophy, 
  Zap, 
  Gift, 
  Sparkles, 
  Check, 
  Trash2, 
  ChevronRight,
  Clock
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_NAME, NETWORK_LABEL } from '@/lib/env';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

export interface NotificationItem {
  id: string | number;
  type: 'battle' | 'tournament' | 'xp' | 'reward' | 'skin' | 'system';
  title: string;
  desc: string;
  time: string;
  isRead: boolean;
  actionText?: string;
  actionRoute?: string;
  icon: string;
  iconBg: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const [activeTab, setActiveTab] = useState<'all' | 'battles' | 'tournaments' | 'rewards'>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const userId = address ? address.toLowerCase() : null;

    Promise.allSettled([
      userId ? api.progression.getXpHistory(userId) : Promise.resolve({ history: [] }),
      api.matchmaking.getBattles(),
      api.tournaments.list(),
    ]).then(([xpRes, battlesRes, tourneysRes]) => {
      const items: NotificationItem[] = [];

      // 1. 1v1 Battle Challenges (Top Priority)
      if (battlesRes.status === 'fulfilled' && battlesRes.value?.battles) {
        battlesRes.value.battles.forEach((b: any) => {
          items.push({
            id: `battle-${b.id}`,
            type: 'battle',
            title: `⚔️ 1v1 Battle Challenge: ${b.gameType || 'CHESS'}`,
            desc: `Challenger @${b.challengerUsername || b.creator_username || 'Player'} has challenged you to an arena match!`,
            time: 'Active Challenge',
            isRead: false,
            actionText: 'Accept & Enter Battle',
            actionRoute: `/game/${(b.gameType || b.sport || 'chess').toLowerCase()}/play?matchId=${b.id}&mode=pvp`,
            icon: '⚔️',
            iconBg: 'bg-[#EF4444]/20 border-[#EF4444]',
          });
        });
      }

      // 2. XP / Progression Transactions
      if (xpRes.status === 'fulfilled' && xpRes.value?.history) {
        xpRes.value.history.forEach((tx: any, idx: number) => {
          const isCheckIn = tx.source === 'DAILY_CHECKIN' || tx.description?.includes('Daily');
          items.push({
            id: `xp-${tx._id || idx}`,
            type: isCheckIn ? 'reward' : 'xp',
            title: isCheckIn ? '🔥 Daily Login Streak Claimed' : '⚡ Match XP Delta',
            desc: tx.description || `Awarded +${tx.amount} XP`,
            time: tx.createdAt ? new Date(tx.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Recently',
            isRead: false,
            actionText: 'View Profile',
            actionRoute: '/profile',
            icon: isCheckIn ? '🎁' : '🏆',
            iconBg: isCheckIn ? 'bg-[#D97706]/20 border-[#F59E0B]' : 'bg-[#2563EB]/20 border-[#38BDF8]',
          });
        });
      }

      // 3. Tournaments
      if (tourneysRes.status === 'fulfilled' && tourneysRes.value?.tournaments) {
        tourneysRes.value.tournaments.forEach((t: any) => {
          items.push({
            id: `tourney-${t._id || t.id}`,
            type: 'tournament',
            title: `👑 Tournament Cup: ${t.name || 'NexPlay Arena Cup'}`,
            desc: `Prize Pool: ${t.prizePool || '0.25 ETH'} • Max Players: ${t.maxPlayers || 16}`,
            time: t.status === 'LIVE' ? 'In Progress' : 'Registration Open',
            isRead: false,
            actionText: 'View Bracket',
            actionRoute: `/tournaments/${t._id || t.id}`,
            icon: '🏆',
            iconBg: 'bg-[#8B5CF6]/20 border-[#A78BFA]',
          });
        });
      }

      // 4. Default system alert
      items.push({
        id: 'system-status',
        type: 'system',
        title: `⚡ ${NETWORK_NAME} Live Network`,
        desc: `Synchronized with smart contracts on ${NETWORK_LABEL}.`,
        time: 'Connected',
        isRead: true,
        icon: '🛡️',
        iconBg: 'bg-[#22C55E]/20 border-[#22C55E]',
      });

      setNotifications(items);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [address]);

  const handleMarkAllRead = () => {
    playSound('button');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast.success('All notifications marked as read');
  };

  const handleNotificationClick = (item: NotificationItem) => {
    playSound('button');
    setNotifications((prev) => 
      prev.map((n) => n.id === item.id ? { ...n, isRead: true } : n)
    );
    if (item.actionRoute) {
      router.push(item.actionRoute);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'battles') return n.type === 'battle';
    if (activeTab === 'tournaments') return n.type === 'tournament';
    if (activeTab === 'rewards') return n.type === 'reward' || n.type === 'xp';
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Notifications</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-md transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                playSound('button');
                router.push('/');
              }}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow" />
            </button>
            <div>
              <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                NOTIFICATIONS
              </h1>
              <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{unreadCount} Unread Alerts</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleMarkAllRead}
              className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold hover:scale-105 transition-all flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
              <span className="hidden sm:inline">Mark read</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Filter Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'all', label: `All (${notifications.length})` },
            { id: 'battles', label: 'Battles' },
            { id: 'tournaments', label: 'Tourneys' },
            { id: 'rewards', label: 'Rewards' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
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

        {/* Notifications List */}
        <div className="space-y-2.5">
          {loading ? (
            <div className="p-8 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex flex-col items-center justify-center space-y-3">
              <div className="w-6 h-6 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-[#94A3B8]">Loading live notifications...</p>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#131C31] flex items-center justify-center">
                <Bell className="w-5 h-5 text-[#A0AEC0]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">No notifications in this category</h4>
                <p className="text-xs text-[#A0AEC0] mt-1">We&apos;ll alert you when there is an update</p>
              </div>
            </div>
          ) : (
            filteredNotifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-3.5 rounded-2xl border space-y-3 cursor-pointer transition-all shadow-sm ${
                  item.isRead 
                    ? 'bg-[#0E1424]/60 border-[#1E293B] opacity-85' 
                    : 'bg-[#0E1424] border-[#2F69FF]/50 shadow-[0_0_15px_rgba(47,105,255,0.1)]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg border flex-shrink-0 ${item.iconBg}`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white truncate">{item.title}</h4>
                      <span className="text-[10px] text-[#A0AEC0] font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {item.time}
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </div>

                {item.actionText && (
                  <div className="flex justify-end pt-1 border-t border-[#1E293B]/50">
                    <span className="text-xs font-semibold text-[#40A2FF] flex items-center gap-1 hover:underline">
                      {item.actionText} <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

      </main>

      <BottomNav />
    </div>
  );
}
