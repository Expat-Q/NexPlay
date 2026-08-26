import React, { useState, useEffect } from 'react';
import { NETWORK_LABEL } from '@/lib/env';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Settings, 
  Volume2, 
  VolumeX, 
  Bell, 
  ShieldCheck, 
  Smartphone, 
  Globe, 
  LogOut, 
  ChevronRight,
  Check,
  User,
  Wallet,
  Crown,
  Layers
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount, useDisconnect } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';

import { resolveAppUsername } from '@/utils/user';

export default function SettingsPage() {
  const router = useRouter();
  const { address } = useAccount();
  const { logout, user } = usePrivy();
  const { disconnect } = useDisconnect();

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [allowChallenges, setAllowChallenges] = useState(true);

  const displayName = resolveAppUsername({ privyUser: user, address, fallback: 'Guest' });

  const handleLogout = async () => {
    try {
      await logout();
      if (disconnect) disconnect();
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('bsf_onboarding_done');
        localStorage.removeItem('bsf_custom_username');
        localStorage.removeItem('bsf_user_profile');
      }
      toast.success('Logged out successfully');
      router.push('/onboarding');
    } catch (e) {
      router.push('/onboarding');
    }
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 32 Settings</title>
      </Head>

      {/* Frame 32: Top Bar */}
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
              SETTINGS
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Account Summary Card */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#131C31] border border-[#2F69FF] flex items-center justify-center text-xs font-bold text-white">
              YOU
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">{mounted ? displayName : 'Loading...'}</h4>
              <span className="text-[10px] text-[#A0AEC0] font-mono">
                {mounted ? (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Connected Wallet') : '...'}
              </span>
            </div>
          </div>

          <span className="text-[10px] font-bold text-[#22C55E] bg-[#22C55E]/15 px-2 py-0.5 rounded border border-[#22C55E]/30">
            Active
          </span>
        </div>

        {/* Audio & Sound Settings */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
          <h3 className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">
            Audio & Sound FX
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">Game Sound Effects</span>
                <span className="text-[10px] text-[#6B7280]">Piece moves, capture sounds, timer alerts</span>
              </div>
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  soundEnabled ? 'bg-[#2F69FF]' : 'bg-[#1E293B]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
              <div>
                <span className="text-xs font-bold text-white block">Haptic Vibration</span>
                <span className="text-[10px] text-[#6B7280]">Tactile vibration feedback on turns</span>
              </div>
              <button
                onClick={() => setHapticsEnabled(!hapticsEnabled)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  hapticsEnabled ? 'bg-[#2F69FF]' : 'bg-[#1E293B]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>
          </div>
        </div>

        {/* Privacy & Social */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
          <h3 className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">
            Privacy & Social
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-white block">Show Online Status</span>
                <span className="text-[10px] text-[#6B7280]">Allow friends to see when you are playing</span>
              </div>
              <button
                onClick={() => setShowOnlineStatus(!showOnlineStatus)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  showOnlineStatus ? 'bg-[#2F69FF]' : 'bg-[#1E293B]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  showOnlineStatus ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
              <div>
                <span className="text-xs font-bold text-white block">Allow Direct 1v1 Challenges</span>
                <span className="text-[10px] text-[#6B7280]">Receive incoming match requests</span>
              </div>
              <button
                onClick={() => setAllowChallenges(!allowChallenges)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  allowChallenges ? 'bg-[#2F69FF]' : 'bg-[#1E293B]'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  allowChallenges ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>
          </div>
        </div>

        {/* Founder & Developer Tools */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#131C31] to-[#0E1424] border border-[#6B5BFF]/30 space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6B5BFF] to-[#00E5FF] flex items-center justify-center">
                <Crown className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Founder Studio (GaaS)</h4>
                <p className="text-[10px] text-[#A0AEC0]">Deploy branded games & NFT realms</p>
              </div>
            </div>
            <button
              onClick={() => router.push('/studio')}
              className="px-3 py-1.5 rounded-xl bg-[#6B5BFF] hover:bg-[#5848EE] text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-[0_0_10px_rgba(107,91,255,0.4)]"
            >
              Open <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Network & Info */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2 text-xs">
          <div className="flex items-center justify-between text-[#A0AEC0]">
            <span>Active Network</span>
            <span className="text-white font-mono font-bold">{NETWORK_LABEL}</span>
          </div>
          <div className="flex items-center justify-between text-[#A0AEC0]">
            <span>App Version</span>
            <span className="text-white font-mono">v2.4.0 (Build 36)</span>
          </div>
        </div>

        {/* Log Out Button */}
        <div className="pt-2">
          <button
            onClick={handleLogout}
            className="w-full py-3.5 rounded-2xl bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 text-xs font-bold text-[#EF4444] flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Disconnect & Log Out
          </button>
        </div>

      </main>

      {/* Frame 32: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
