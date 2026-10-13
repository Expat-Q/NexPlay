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
import { clearAppAuthSession } from '@/lib/authToken';

import { resolveAppUsername } from '@/utils/user';
import { audioManager } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export default function SettingsPage() {
  const router = useRouter();
  const { address } = useAccount();
  const { logout, user } = usePrivy();
  const { disconnect } = useDisconnect();
  const { theme, toggleTheme, isLush } = useTheme();

  const [mounted, setMounted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [allowChallenges, setAllowChallenges] = useState(true);

  useEffect(() => {
    setMounted(true);
    setSoundEnabled(audioManager.isSoundEnabled());
    setHapticsEnabled(audioManager.isHapticsEnabled());
  }, []);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    audioManager.setSoundEnabled(next);
    toast.success(next ? 'Sound FX Enabled' : 'Sound FX Muted');
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    audioManager.setHapticsEnabled(next);
    toast.success(next ? 'Haptics Enabled' : 'Haptics Disabled');
  };

  const displayName = resolveAppUsername({ privyUser: user, address, fallback: 'Guest' });

  const handleLogout = async () => {
    try {
      await logout();
      if (disconnect) disconnect();
      clearAppAuthSession();
      toast.success('Logged out successfully');
      router.push('/onboarding');
    } catch (e) {
      clearAppAuthSession();
      router.push('/onboarding');
    }
  };

  return (
    <div className={`min-h-screen font-sans ${isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'}`}>
      <Head>
        <title>NexPlay | Settings</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none border-b ${
        isLush ? 'bg-[#F0FDF4]/90 backdrop-blur-md border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className={`p-2 rounded-xl transition-colors ${
                isLush ? 'bg-white border border-[#BBF7D0] text-[#15803D]' : 'bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className={`text-base font-bold tracking-wide uppercase ${isLush ? 'text-[#15803D]' : 'text-white'}`}>
              SETTINGS
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] space-y-4">
        
        {/* Account Summary Card */}
        <div className={`p-4 rounded-2xl border flex items-center justify-between shadow-sm ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center text-xs font-bold ${
              isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#131C31] border-[#2F69FF] text-white'
            }`}>
              YOU
            </div>
            <div>
              <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{mounted ? displayName : 'Loading...'}</h4>
              <span className={`text-[10px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#A0AEC0]'}`}>
                {mounted ? (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Connected Wallet') : '...'}
              </span>
            </div>
          </div>

          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
            isLush ? 'text-[#16A34A] bg-[#DCFCE7] border-[#86EFAC]' : 'text-[#22C55E] bg-[#22C55E]/15 border-[#22C55E]/30'
          }`}>
            Active
          </span>
        </div>

        {/* Audio & Sound Settings */}
        <div className={`p-4 rounded-2xl border space-y-3 ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <h3 className={`text-xs font-bold uppercase tracking-wider ${isLush ? 'text-[#15803D]' : 'text-[#A0AEC0]'}`}>
            Audio & Sound FX
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className={`text-xs font-bold block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Game Sound Effects</span>
                <span className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#6B7280]'}`}>Piece moves, capture sounds, timer alerts</span>
              </div>
              <button
                onClick={handleToggleSound}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  soundEnabled ? (isLush ? 'bg-[#22C55E]' : 'bg-[#2F69FF]') : (isLush ? 'bg-[#E2E8F0]' : 'bg-[#1E293B]')
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <div className={`flex items-center justify-between pt-2 border-t ${isLush ? 'border-[#F1F5F9]' : 'border-[#1E293B]'}`}>
              <div>
                <span className={`text-xs font-bold block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Haptic Vibration</span>
                <span className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#6B7280]'}`}>Tactile vibration feedback on turns</span>
              </div>
              <button
                onClick={handleToggleHaptics}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  hapticsEnabled ? (isLush ? 'bg-[#22C55E]' : 'bg-[#2F69FF]') : (isLush ? 'bg-[#E2E8F0]' : 'bg-[#1E293B]')
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>
          </div>
        </div>

        {/* Visual Appearance & Theme */}
        <div className={`p-4 rounded-2xl border space-y-3 ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <h3 className={`text-xs font-bold uppercase tracking-wider ${isLush ? 'text-[#15803D]' : 'text-[#A0AEC0]'}`}>
            Visual Appearance
          </h3>

          <div className="flex items-center justify-between">
            <div>
              <span className={`text-xs font-bold block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Theme Mode</span>
              <span className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#6B7280]'}`}>
                {isLush ? 'Lush Green Theme Active' : 'Cyber Dark Theme Active'}
              </span>
            </div>
            <button
              onClick={toggleTheme}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                isLush
                  ? 'bg-[#16A34A] text-white shadow-sm'
                  : 'bg-[#2F69FF] text-white shadow-[0_0_12px_rgba(47,105,255,0.4)]'
              }`}
            >
              {isLush ? 'LUSH' : 'DARK'}
            </button>
          </div>
        </div>

        {/* Privacy & Social */}
        <div className={`p-4 rounded-2xl border space-y-3 ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <h3 className={`text-xs font-bold uppercase tracking-wider ${isLush ? 'text-[#15803D]' : 'text-[#A0AEC0]'}`}>
            Privacy & Social
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className={`text-xs font-bold block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Show Online Status</span>
                <span className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#6B7280]'}`}>Allow friends to see when you are playing</span>
              </div>
              <button
                onClick={() => setShowOnlineStatus(!showOnlineStatus)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  showOnlineStatus ? (isLush ? 'bg-[#22C55E]' : 'bg-[#2F69FF]') : (isLush ? 'bg-[#E2E8F0]' : 'bg-[#1E293B]')
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  showOnlineStatus ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <div className={`flex items-center justify-between pt-2 border-t ${isLush ? 'border-[#F1F5F9]' : 'border-[#1E293B]'}`}>
              <div>
                <span className={`text-xs font-bold block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Allow Direct 1v1 Challenges</span>
                <span className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#6B7280]'}`}>Receive incoming match requests</span>
              </div>
              <button
                onClick={() => setAllowChallenges(!allowChallenges)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  allowChallenges ? (isLush ? 'bg-[#22C55E]' : 'bg-[#2F69FF]') : (isLush ? 'bg-[#E2E8F0]' : 'bg-[#1E293B]')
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
        <div className={`p-4 rounded-2xl border space-y-3 shadow-sm ${
          isLush 
            ? 'bg-gradient-to-r from-[#F0FDF4] to-[#DCFCE7] border-[#86EFAC]' 
            : 'bg-gradient-to-r from-[#131C31] to-[#0E1424] border-[#6B5BFF]/30'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isLush ? 'bg-[#16A34A] text-white' : 'bg-gradient-to-br from-[#6B5BFF] to-[#00E5FF] text-white'
              }`}>
                <Crown className="w-4 h-4" />
              </div>
              <div>
                <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Founder Studio (GaaS)</h4>
                <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#A0AEC0]'}`}>Deploy branded games & NFT realms</p>
              </div>
            </div>
            <button
              onClick={() => router.push('/studio')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 ${
                isLush ? 'bg-[#16A34A] text-white hover:bg-[#15803D]' : 'bg-[#6B5BFF] hover:bg-[#5848EE] text-white'
              }`}
            >
              Open <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Network & Info */}
        <div className={`p-4 rounded-2xl border space-y-2 text-xs ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <div className={`flex items-center justify-between ${isLush ? 'text-[#64748B]' : 'text-[#A0AEC0]'}`}>
            <span>Active Network</span>
            <span className={`font-mono font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{NETWORK_LABEL}</span>
          </div>
          <div className={`flex items-center justify-between ${isLush ? 'text-[#64748B]' : 'text-[#A0AEC0]'}`}>
            <span>App Version</span>
            <span className={`font-mono ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>v2.4.0 (Build 36)</span>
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
      <BottomNav />
    </div>
  );
}
