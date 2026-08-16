import React, { useState } from 'react';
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
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export interface NotificationItem {
  id: number;
  type: 'battle' | 'tournament' | 'xp' | 'reward' | 'skin';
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
  const [activeTab, setActiveTab] = useState<'all' | 'battles' | 'tournaments' | 'rewards'>('all');

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast.success('All notifications marked as read');
  };

  const handleNotificationClick = (item: NotificationItem) => {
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
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 33 Notifications</title>
      </Head>

      {/* Frame 33: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                NOTIFICATIONS
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">{unreadCount} Unread Alerts</p>
            </div>
          </div>

          <button
            onClick={handleMarkAllRead}
            className="text-xs font-semibold text-[#40A2FF] hover:underline"
          >
            Mark all read
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 33: Filter Tabs */}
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

        {/* Notifications List (Frame 33) */}
        <div className="space-y-2.5">
          {filteredNotifications.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#131C31] flex items-center justify-center">
                <Bell className="w-5 h-5 text-[#A0AEC0]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">No notifications yet</h4>
                <p className="text-xs text-[#A0AEC0] mt-1">We&apos;ll alert you when there&apos;s an update</p>
              </div>
            </div>
          ) : (
            filteredNotifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-3.5 rounded-2xl border space-y-3 cursor-pointer transition-all shadow-sm ${
                  !item.isRead 
                    ? 'bg-[#131C31] border-[#2F69FF]/60 hover:border-[#2F69FF]' 
                    : 'bg-[#0E1424] border-[#1E293B] hover:border-[#2F69FF]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#080C14] border border-[#1E293B] flex items-center justify-center text-lg flex-shrink-0 shadow-sm">
                      {item.icon}
                    </div>

                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-white">{item.title}</h4>
                        {!item.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#2F69FF] animate-pulse" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#A0AEC0] leading-snug">{item.desc}</p>
                    </div>
                  </div>

                  <span className="text-[10px] text-[#6B7280] font-mono flex-shrink-0">{item.time}</span>
                </div>

                {/* Action Button Strip if present */}
                {item.actionText && (
                  <div className="pt-2 border-t border-[#1E293B]/70 flex items-center justify-between">
                    <span className="text-[10px] text-[#6B7280]">Tap to open</span>
                    <button className="text-xs font-bold text-[#40A2FF] hover:text-white flex items-center gap-1">
                      <span>{item.actionText}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

      </main>

      {/* Frame 33: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
