import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Trophy, 
  Users, 
  Wallet, 
  Sparkles, 
  Search, 
  UserPlus, 
  ChevronRight
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';

export default function EmptyStatesPage() {
  const router = useRouter();
  const [activePreview, setActivePreview] = useState<'tournaments' | 'friends' | 'nfts'>('tournaments');

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 34 Empty States</title>
      </Head>

      {/* Frame 34: Top Bar */}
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
              EMPTY STATES (FRAME 34)
            </h1>
          </div>

          <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
            Previews
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* State Switcher Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'tournaments', label: 'No Tournaments' },
            { id: 'friends', label: 'No Friends' },
            { id: 'nfts', label: 'No NFTs' },
          ].map((tab) => {
            const isActive = activePreview === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActivePreview(tab.id as any)}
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

        {/* 1. EMPTY STATE: NO TOURNAMENTS */}
        {activePreview === 'tournaments' && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#1E293B] text-center space-y-5 shadow-xl animate-in fade-in duration-150">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-3xl shadow-lg">
              🏆
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">
                No Tournaments Active
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-[260px] mx-auto leading-relaxed">
                Check back soon for the next Base Community Cup or explore casual arcade matches.
              </p>
            </div>

            <div className="pt-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => router.push('/game')}
              >
                Explore Arcade Games (Frame 04)
              </Button>
            </div>
          </div>
        )}

        {/* 2. EMPTY STATE: NO FRIENDS ONLINE */}
        {activePreview === 'friends' && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#1E293B] text-center space-y-5 shadow-xl animate-in fade-in duration-150">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-3xl shadow-lg">
              👥
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">
                No Friends Online
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-[260px] mx-auto leading-relaxed">
                None of your friends are currently in-game. Search for players or share your invite link.
              </p>
            </div>

            <div className="pt-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => router.push('/social')}
                icon={<UserPlus className="w-4 h-4" />}
              >
                Find & Add Players (Frame 29)
              </Button>
            </div>
          </div>
        )}

        {/* 3. EMPTY STATE: NO NFTS IN WALLET */}
        {activePreview === 'nfts' && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#1E293B] text-center space-y-5 shadow-xl animate-in fade-in duration-150">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-3xl shadow-lg">
              💎
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">
                No NFTs in Wallet
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-[260px] mx-auto leading-relaxed">
                Connect a wallet holding Base NFTs to unlock exclusive community game skins and tournament access.
              </p>
            </div>

            <div className="pt-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => router.push('/nft')}
                icon={<Sparkles className="w-4 h-4 text-[#FACC15]" />}
              >
                Explore NFT Hub & Realms (Frame 18)
              </Button>
            </div>
          </div>
        )}

      </main>

      {/* Frame 34: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
