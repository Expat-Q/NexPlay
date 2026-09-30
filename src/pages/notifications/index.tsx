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
            title: isCheckIn ? '🔥 Daily Login Streak Claimed' : '⚡ Match $NEX Delta',
            desc: tx.description || `Awarded +${tx.amount} $NEX`,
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
    <div className={`min-h-screen pb-24 font-sans select-none selection:bg-[#22C55E]/30 ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Notifications</title>
      </Head>

      {/* Top Bar Header (Mobile) */}
      <header className={`md:hidden sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-md transition-colors ${
        isLush ? 'bg-[#DCFCE7]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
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
              <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#14532D]' : 'text-white'}`}>
                NOTIFICATIONS
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {unreadCount} Unread Alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleMarkAllRead}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 ${
                isLush 
                  ? 'bg-white border-[#86EFAC] text-[#15803D] hover:bg-[#DCFCE7] shadow-sm' 
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
              <span className="inline">Mark read</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-6 space-y-6 pb-8 md:pb-16">
        
        {/* Desktop Header Bar (>= md) */}
        <div className="hidden md:flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-md flex items-center justify-center overflow-hidden flex-shrink-0">
              <div className="w-full h-full bg-[#080C14] rounded-[14px] flex items-center justify-center">
                <Bell className="w-6 h-6 text-[#22C55E]" />
              </div>
            </div>
            <div>
              <h1 className={`text-2xl font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Activity & Notifications Center
              </h1>
              <p className={`text-xs font-mono mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                Real-time smart contract alerts, challenge invites, and $NEX rewards • <strong className="text-[#22C55E]">{unreadCount} Unread</strong>
              </p>
            </div>
          </div>

          <button
            onClick={handleMarkAllRead}
            className={`px-4 py-2.5 rounded-2xl border text-xs font-game uppercase tracking-wider transition-all flex items-center gap-2 hover:scale-105 active:scale-95 ${
              isLush 
                ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#DCFCE7] shadow-sm' 
                : 'bg-[#131C31] border-[#1E293B] text-white hover:border-[#22C55E]'
            }`}
          >
            <Check className="w-4 h-4 text-[#22C55E]" />
            <span>Mark All Read</span>
          </button>
        </div>

        {/* Filter Tabs */}
        <div className={`flex items-center p-1.5 rounded-2xl border gap-1 shadow-sm max-w-xl ${
          isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          {[
            { id: 'all', label: `All (${notifications.length})` },
            { id: 'battles', label: 'Battles & Challenges' },
            { id: 'tournaments', label: 'Tournaments' },
            { id: 'rewards', label: '$NEX Rewards' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-game tracking-wider transition-all text-center ${
                  isActive
                    ? isLush
                      ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white shadow-md border-t border-[#86EFAC]'
                      : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-white shadow-md border-t border-[#60A5FA]'
                    : isLush 
                      ? 'text-[#166534] hover:text-[#14532D]' 
                      : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Notifications List */}
        <div className="space-y-3 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
          {loading ? (
            <div className={`col-span-2 p-12 rounded-3xl border flex flex-col items-center justify-center space-y-3 ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
            }`}>
              <div className="w-8 h-8 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
              <p className={`text-xs font-bold ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Loading live notifications...</p>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className={`col-span-2 p-12 rounded-3xl border flex flex-col items-center justify-center text-center space-y-3 ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
            }`}>
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                isLush ? 'bg-[#DCFCE7]' : 'bg-[#131C31]'
              }`}>
                <Bell className={`w-7 h-7 ${isLush ? 'text-[#15803D]' : 'text-[#A0AEC0]'}`} />
              </div>
              <div>
                <h4 className={`text-base font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>No alerts in this category</h4>
                <p className={`text-xs mt-1 ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>We&apos;ll notify you when there is an update</p>
              </div>
            </div>
          ) : (
            filteredNotifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-4 md:p-5 rounded-3xl border space-y-3 cursor-pointer transition-all duration-200 group hover:-translate-y-1 ${
                  isLush
                    ? item.isRead
                      ? 'bg-white/90 border-[#BBF7D0] shadow-sm'
                      : 'bg-white border-[#22C55E] shadow-[0_4px_18px_rgba(34,197,94,0.2)]'
                    : item.isRead
                      ? 'bg-[#0E1424]/70 border-[#1E293B]'
                      : 'bg-[#0E1424] border-[#38BDF8]/60 shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border-2 flex-shrink-0 shadow-sm ${item.iconBg}`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className={`text-xs md:text-sm font-game uppercase tracking-wide truncate ${
                        isLush ? 'text-[#0F172A]' : 'text-white'
                      }`}>
                        {item.title}
                      </h4>
                      <span className={`text-[10px] md:text-xs font-mono font-bold flex items-center gap-1 flex-shrink-0 ${
                        isLush ? 'text-[#166534]' : 'text-[#38BDF8]'
                      }`}>
                        <Clock className="w-3 h-3" /> {item.time}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 leading-relaxed ${
                      isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
                    }`}>
                      {item.desc}
                    </p>
                  </div>
                </div>

                {item.actionText && (
                  <div className={`flex justify-end pt-2 border-t ${
                    isLush ? 'border-[#F0FDF4]' : 'border-[#1E293B]/60'
                  }`}>
                    <span className={`text-xs font-game uppercase tracking-wider flex items-center gap-1 group-hover:translate-x-1 transition-transform ${
                      isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                    }`}>
                      {item.actionText} <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

      </main>
    </div>
  );
}
