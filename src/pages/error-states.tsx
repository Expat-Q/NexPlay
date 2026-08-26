import React, { useState } from 'react';
import { NETWORK_NAME } from '@/lib/env';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  WifiOff, 
  AlertTriangle, 
  ShieldAlert, 
  RotateCcw, 
  Bot, 
  HelpCircle,
  Check
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export default function ErrorStatesPage() {
  const router = useRouter();
  const [activeError, setActiveError] = useState<'network' | 'matchmaking' | 'tx'>('network');

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 35 Error States</title>
      </Head>

      {/* Frame 35: Top Bar */}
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
              ERROR STATES (FRAME 35)
            </h1>
          </div>

          <span className="text-xs font-bold text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/30 px-2.5 py-1 rounded-lg">
            Fallbacks
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Error Switcher Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'network', label: 'Connection Lost' },
            { id: 'matchmaking', label: 'Match Timeout' },
            { id: 'tx', label: 'Tx Failed' },
          ].map((tab) => {
            const isActive = activeError === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveError(tab.id as any)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? 'bg-[#EF4444] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 1. ERROR STATE: CONNECTION LOST */}
        {activeError === 'network' && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#EF4444]/30 text-center space-y-5 shadow-2xl animate-in fade-in duration-150">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#EF4444]/10 border border-[#EF4444]/40 flex items-center justify-center text-[#EF4444] shadow-[0_0_25px_rgba(239,68,68,0.3)]">
              <WifiOff className="w-10 h-10 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">
                Connection Lost
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-[260px] mx-auto leading-relaxed">
                Lost connection to the game server. Attempting automatic reconnection in <strong>00:04</strong>...
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => toast.success('Reconnected to game room!')}
                icon={<RotateCcw className="w-4 h-4" />}
              >
                Reconnect Now
              </Button>

              <button
                onClick={() => router.push('/')}
                className="w-full py-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs font-semibold text-[#A0AEC0] hover:text-white"
              >
                Return to Home
              </button>
            </div>
          </div>
        )}

        {/* 2. ERROR STATE: MATCHMAKING TIMEOUT */}
        {activeError === 'matchmaking' && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#FB923C]/30 text-center space-y-5 shadow-2xl animate-in fade-in duration-150">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#FB923C]/10 border border-[#FB923C]/40 flex items-center justify-center text-[#FB923C] shadow-[0_0_25px_rgba(251,146,60,0.3)]">
              <AlertTriangle className="w-10 h-10" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">
                Matchmaking Timeout
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-[260px] mx-auto leading-relaxed">
                No matching player found with similar Elo in your region. Would you like to retry or practice vs AI?
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => router.push('/game/chess/matchmaking?mode=ranked')}
                icon={<RotateCcw className="w-4 h-4" />}
              >
                Retry Matchmaking (Frame 06)
              </Button>

              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => router.push('/game/chess/play?mode=practice')}
                icon={<Bot className="w-4 h-4 text-[#40A2FF]" />}
              >
                Play Practice Match vs Bot
              </Button>
            </div>
          </div>
        )}

        {/* 3. ERROR STATE: TRANSACTION FAILED */}
        {activeError === 'tx' && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#EF4444]/30 text-center space-y-5 shadow-2xl animate-in fade-in duration-150">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#EF4444]/10 border border-[#EF4444]/40 flex items-center justify-center text-[#EF4444] shadow-[0_0_25px_rgba(239,68,68,0.3)]">
              <ShieldAlert className="w-10 h-10" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-white uppercase tracking-wide">
                Transaction Rejected
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-[260px] mx-auto leading-relaxed">
                The smart contract transaction was rejected by your wallet or failed on {NETWORK_NAME}.
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => toast.success('Retrying onchain transaction...')}
              >
                Try Transaction Again
              </Button>

              <button
                onClick={() => router.push('/wallet')}
                className="w-full py-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs font-semibold text-[#A0AEC0] hover:text-white"
              >
                Check Wallet Gas & Balance (Frame 31)
              </button>
            </div>
          </div>
        )}

      </main>

      {/* Frame 35: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
