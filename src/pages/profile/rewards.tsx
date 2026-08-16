import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Gift, 
  Check, 
  Sparkles, 
  Trophy, 
  Zap, 
  Wallet,
  Clock,
  ExternalLink
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export default function RewardsCenterPage() {
  const router = useRouter();

  const [claimableUSDC, setClaimableUSDC] = useState<number>(50.00);
  const [hasClaimedAll, setHasClaimedAll] = useState(false);

  const [rewardsList, setRewardsList] = useState([
    { id: 1, title: 'Base Community Cup Winner', prize: '50.00 USDC', type: 'crypto', status: 'claimable', date: 'Today' },
    { id: 2, title: 'Tier II Competitor Milestone', prize: '+200 XP', type: 'xp', status: 'claimable', date: 'Yesterday' },
    { id: 3, title: 'First Victory Bonus', prize: '+50 XP', type: 'xp', status: 'claimed', date: '3d ago' },
    { id: 4, title: 'Weekly Leaderboard Top 25', prize: '10.00 USDC', type: 'crypto', status: 'claimed', date: 'Last Week' },
  ]);

  const handleClaimSingle = (id: number, prize: string) => {
    setRewardsList((prev) => 
      prev.map((r) => r.id === id ? { ...r, status: 'claimed' } : r)
    );
    if (prize.includes('USDC')) {
      setClaimableUSDC((prev) => Math.max(0, prev - parseFloat(prize)));
    }
    toast.success(`Claimed ${prize} to connected wallet!`, { icon: '💰' });
  };

  const handleClaimAll = () => {
    setRewardsList((prev) => prev.map((r) => ({ ...r, status: 'claimed' })));
    setClaimableUSDC(0);
    setHasClaimedAll(true);
    toast.success('All rewards successfully transferred to your Base wallet!', { icon: '🎉' });
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 26 Rewards Center</title>
      </Head>

      {/* Frame 26: Top Bar */}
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
              REWARDS CENTER
            </h1>
          </div>

          <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
            Earnings
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 26: Hero Claim Card */}
        <div className="p-5 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#FACC15]/40 space-y-4 shadow-xl text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15]/10 border border-[#FACC15]/30 text-xs font-bold text-[#FACC15]">
            <Gift className="w-3.5 h-3.5" /> CLAIMABLE ONCHAIN REWARDS
          </div>

          <div className="space-y-0.5">
            <span className="text-[11px] text-[#A0AEC0] uppercase tracking-wider block">
              Available to Withdraw
            </span>
            <div className="text-3xl font-black text-white font-mono tracking-tight">
              {claimableUSDC.toFixed(2)} USDC
            </div>
            <p className="text-[10px] text-[#22C55E]">Instant payout to Base Sepolia wallet</p>
          </div>

          <Button
            variant={claimableUSDC > 0 ? 'primary' : 'secondary'}
            size="lg"
            fullWidth
            onClick={handleClaimAll}
            disabled={claimableUSDC === 0}
            icon={claimableUSDC > 0 ? <Wallet className="w-4 h-4" /> : <Check className="w-4 h-4" />}
          >
            {claimableUSDC > 0 ? 'Claim All Earnings to Wallet' : 'All Rewards Claimed ✓'}
          </Button>
        </div>

        {/* Pending & Historical Rewards List (Frame 26) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">
            Reward Activity
          </h3>

          <div className="space-y-2">
            {rewardsList.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm flex-shrink-0 ${
                    r.type === 'crypto' 
                      ? 'bg-[#FACC15]/10 border border-[#FACC15]/30 text-[#FACC15]' 
                      : 'bg-[#2F69FF]/10 border border-[#2F69FF]/30 text-[#2F69FF]'
                  }`}>
                    {r.type === 'crypto' ? '💰' : '⚡'}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">{r.title}</h4>
                    <span className="text-[10px] text-[#6B7280]">{r.date} • Prize: <strong className="text-white">{r.prize}</strong></span>
                  </div>
                </div>

                <div>
                  {r.status === 'claimable' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleClaimSingle(r.id, r.prize)}
                    >
                      Claim
                    </Button>
                  ) : (
                    <div className="px-2.5 py-1 rounded-lg bg-[#22C55E]/10 text-[#22C55E] text-[10px] font-bold border border-[#22C55E]/20 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Claimed
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Action Button: Check Wallet */}
        <div className="pt-2">
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => router.push('/wallet')}
            icon={<Wallet className="w-4 h-4 text-[#40A2FF]" />}
          >
            Manage Onchain Balances (Frame 31)
          </Button>
        </div>

      </main>

      {/* Frame 26: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
