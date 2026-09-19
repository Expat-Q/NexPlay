import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Users, 
  Search, 
  Swords, 
  UserPlus, 
  MessageSquare, 
  Crown, 
  Eye, 
  Check, 
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

export interface FriendItem {
  id: string;
  username: string;
  handle: string;
  level: number;
  rating: number;
  status: 'in_game' | 'online' | 'offline';
  gameActivity?: string;
  avatar: string;
}

export default function SocialFriendsPage() {
  const router = useRouter();
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState<'friends' | 'following' | 'followers'>('friends');
  const [searchQuery, setSearchQuery] = useState('');
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    api.leaderboards.getGlobal()
      .then((data) => {
        if (data.leaderboard && Array.isArray(data.leaderboard)) {
          const mapped: FriendItem[] = data.leaderboard.map((item: any, idx: number) => {
            const username = item.username || `Player_${(item.userId || '').slice(0, 6)}`;
            const rawXp = item.xp || 100;
            const level = Math.max(1, Math.floor(rawXp / 100) + 1);
            const isRecent = item.lastActive 
              ? (Date.now() - new Date(item.lastActive).getTime() < 15 * 60 * 1000) 
              : item.updatedAt 
                ? (Date.now() - new Date(item.updatedAt).getTime() < 15 * 60 * 1000) 
                : false;
            const status: 'in_game' | 'online' | 'offline' = item.activeMatch 
              ? 'in_game' 
              : isRecent 
                ? 'online' 
                : 'offline';

            return {
              id: item.userId || `user_${idx}`,
              username,
              handle: `@${username.toLowerCase()}`,
              level,
              rating: item.elo || item.rating || 1200,
              status,
              gameActivity: item.activeMatch ? `Playing ${item.activeMatch}` : undefined,
              avatar: item.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${username}`,
            };
          });
          setFriends(mapped);
        }
      })
      .catch((err) => {
        console.warn('Leaderboard social fetch warning:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleChallenge = (friend: FriendItem, e: React.MouseEvent) => {
    e.stopPropagation();
    playSound('button');
    toast.success(`⚔️ Direct 1v1 challenge sent to @${friend.username}!`, { icon: '⚔️' });
    router.push(`/game/chess/matchmaking?opponent=${encodeURIComponent(friend.username)}`);
  };

  const filteredFriends = friends.filter((f) => 
    f.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.handle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>NexPlay | Social & Friends</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 pb-3 pt-safe-top select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                playSound('button');
                router.push('/profile');
              }}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              SOCIAL & FRIENDS
            </h1>
          </div>

          <button
            onClick={() => {
              playSound('button');
              toast('Type any username in search bar to challenge them to 1v1!', { icon: '🔍' });
            }}
            className="p-2 rounded-xl bg-[#2F69FF] text-white text-xs font-semibold flex items-center gap-1 shadow-sm"
          >
            <UserPlus className="w-4 h-4" /> Challenge
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
          <input
            type="text"
            placeholder="Search players by @username or address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl pl-10 pr-4 py-2.5 text-xs outline-none transition-colors"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'friends', label: `Online Players (${friends.length})` },
            { id: 'following', label: 'Following' },
            { id: 'followers', label: 'Followers' },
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

        {/* Friends & Opponents List */}
        <div className="space-y-2.5">
          {loading ? (
            <div className="p-8 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex flex-col items-center justify-center space-y-3">
              <div className="w-6 h-6 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-[#94A3B8]">Loading community challengers...</p>
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-center space-y-2">
              <Users className="w-8 h-8 text-[#6B7280] mx-auto" />
              <p className="text-xs text-[#94A3B8]">No players found matching your query</p>
            </div>
          ) : (
            filteredFriends.map((friend) => (
              <div
                key={friend.id}
                className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 flex items-center justify-between gap-3 transition-all shadow-sm group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-11 h-11 rounded-2xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                    <img src={friend.avatar} alt={friend.username} className="w-full h-full object-cover" />
                    <span className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0E1424] ${
                      friend.status === 'in_game'
                        ? 'bg-[#FACC15]'
                        : friend.status === 'online'
                        ? 'bg-[#22C55E]'
                        : 'bg-[#6B7280]'
                    }`} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-white truncate">{friend.username}</h4>
                      <span className="px-1.5 py-0.2 rounded bg-[#2F69FF]/20 text-[9px] font-mono font-bold text-[#40A2FF]">
                        LV{friend.level}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#A0AEC0] font-mono">
                      {friend.rating} Elo • {friend.status === 'in_game' ? '⚡ In Match' : friend.status === 'online' ? '🟢 Online' : 'Offline'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={(e) => handleChallenge(friend, e)}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] hover:opacity-90 text-white text-xs font-bold flex items-center gap-1 shadow-sm active:scale-95 transition-transform"
                  >
                    <Swords className="w-3.5 h-3.5" /> 1v1
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

      </main>
    </div>
  );
}
