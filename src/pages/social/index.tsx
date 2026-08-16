import React, { useState } from 'react';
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
  ChevronRight
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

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
  const [activeTab, setActiveTab] = useState<'friends' | 'following' | 'followers'>('friends');
  const [searchQuery, setSearchQuery] = useState('');

  const friends: FriendItem[] = [];

  const handleChallenge = (friend: FriendItem, e: React.MouseEvent) => {
    e.stopPropagation();
    toast.success(`Direct 1v1 challenge sent to @${friend.username}!`, { icon: '⚔️' });
    router.push(`/game/chess/matchmaking?opponent=${friend.id}`);
  };

  const filteredFriends = friends.filter((f) => 
    f.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.handle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 29 Social & Friends</title>
      </Head>

      {/* Frame 29: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              SOCIAL & FRIENDS
            </h1>
          </div>

          <button
            onClick={() => toast('Search for player username to send friend request', { icon: '🔍' })}
            className="p-2 rounded-xl bg-[#2F69FF] text-white text-xs font-semibold flex items-center gap-1 shadow-sm"
          >
            <UserPlus className="w-4 h-4" /> Add
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
          <input
            type="text"
            placeholder="Search friends by @username or ENS..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl pl-10 pr-4 py-2.5 text-xs outline-none transition-colors"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'friends', label: 'Friends (24)' },
            { id: 'following', label: 'Following (18)' },
            { id: 'followers', label: 'Followers (42)' },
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

        {/* Friends List (Frame 29) */}
        <div className="space-y-2.5">
          {filteredFriends.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex flex-col items-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#131C31] flex items-center justify-center">
                <Users className="w-5 h-5 text-[#A0AEC0]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">No friends added yet</h4>
                <p className="text-xs text-[#A0AEC0] mt-1 max-w-[200px] mx-auto">Share your invite link to challenge friends!</p>
              </div>
              <Button variant="primary" size="sm" onClick={() => toast.success('Invite link copied!')}>
                Share Invite Link
              </Button>
            </div>
          ) : (
            filteredFriends.map((f) => (
              <div
                key={f.id}
                onClick={() => router.push(`/user/${f.id}`)}
                className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-all flex items-center justify-between gap-3 cursor-pointer shadow-sm group"
              >
                {/* Left Avatar & Status */}
                <div className="flex items-center gap-3">
                  <div className="relative w-11 h-11 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                    {f.avatar}
                    <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#0E1424] ${
                      f.status === 'online' || f.status === 'in_game' ? 'bg-[#22C55E]' : 'bg-[#6B7280]'
                    }`} />
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-white group-hover:text-[#40A2FF] transition-colors">
                        {f.username}
                      </h4>
                      <span className="text-[10px] text-[#FACC15] font-mono">L{f.level}</span>
                    </div>
                    <p className={`text-[10px] ${f.status === 'in_game' ? 'text-[#40A2FF] font-semibold' : 'text-[#A0AEC0]'}`}>
                      {f.gameActivity}
                    </p>
                  </div>
                </div>

                {/* Right Challenge Button */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={(e) => handleChallenge(f, e)}
                    icon={<Swords className="w-3.5 h-3.5" />}
                  >
                    Challenge
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

      </main>

      {/* Frame 29: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
