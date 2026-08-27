import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Check, 
  ShieldCheck, 
  Clock, 
  Sparkles,
  ExternalLink,
  MessageSquare,
  Repeat
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { getCustomOnboardingUsername, resolveAppAvatar, resolveEffectiveWalletAddress } from '@/utils/user';
import { playSound } from '@/utils/sound';

export default function TournamentTasksPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  const { address } = useAccount();
  const { user: privyUser } = useUser();

  const [tournament, setTournament] = useState<any>(null);
  const [completedTasks, setCompletedTasks] = useState<number[]>([1]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [nftHoldingCount, setNftHoldingCount] = useState<number | null>(null);
  const [isCheckingNft, setIsCheckingNft] = useState(false);

  useEffect(() => {
    if (!tournamentId) return;
    fetch(`/api/tournaments/${tournamentId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.tournament) setTournament(data.tournament);
      })
      .catch(console.warn);
  }, [tournamentId]);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  // Onchain NFT Check
  useEffect(() => {
    if (!tournament?.isNftGated || !tournament?.contractAddress || !effectiveAddress) {
      if (tournament && !tournament.isNftGated) setNftHoldingCount(1);
      return;
    }

    setIsCheckingNft(true);
    const minAbi = ['function balanceOf(address owner) view returns (uint256)'];
    const rpcs = ['https://mainnet.base.org', 'https://sepolia.base.org', 'https://eth.llamarpc.com'];

    (async () => {
      let found = 0;
      for (const rpc of rpcs) {
        try {
          const { ethers } = await import('ethers');
          const provider = new ethers.JsonRpcProvider(rpc);
          const contract = new ethers.Contract(tournament.contractAddress, minAbi, provider);
          const bal = await contract.balanceOf(effectiveAddress);
          found = Number(bal);
          if (found > 0) break;
        } catch (e) {
          // try next rpc
        }
      }
      setNftHoldingCount(found);
      setIsCheckingNft(false);
    })();
  }, [tournament?.isNftGated, tournament?.contractAddress, effectiveAddress]);

  const tasks = [
    {
      id: 1,
      title: 'Follow Tournament Host on X',
      desc: 'Live match alerts and championship announcements',
      icon: '🐦',
      url: 'https://twitter.com/BaseSportFantasy',
    },
    {
      id: 2,
      title: 'Repost Tournament Announcement',
      desc: 'Broadcast your entry to the Base community',
      icon: '🔁',
      url: 'https://twitter.com',
    },
    {
      id: 3,
      title: 'Join Referee Discord Lounge',
      desc: 'Check in with live match referees & bracket channels',
      icon: '💬',
      url: 'https://discord.com',
    },
  ];

  const handleToggleTask = (taskId: number) => {
    playSound('button');
    if (completedTasks.includes(taskId)) {
      setCompletedTasks(completedTasks.filter((t) => t !== taskId));
    } else {
      setCompletedTasks([...completedTasks, taskId]);
      toast.success("Task completed!", { icon: '✅' });
    }
  };

  const handleVerify = async () => {
    playSound('button');
    if (!effectiveAddress) {
      toast.error('Please connect your wallet or sign in first');
      return;
    }

    if (tournament?.isNftGated && nftHoldingCount === 0) {
      toast.error(`NFT Gated: You do not own any NFTs from ${tournament.organizerName || 'this collection'}.`);
      return;
    }

    setIsVerifying(true);
    const username = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${effectiveAddress.slice(2, 8)}`;
    const avatarUrl = resolveAppAvatar({ privyUser, address: effectiveAddress });

    try {
      const res = await fetch('/api/tournaments/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId,
          id: tournamentId,
          userWallet: effectiveAddress,
          userId: effectiveAddress,
          username,
          avatar: avatarUrl,
          avatarUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to join tournament');
      }

      toast.success("🎉 Seat claimed! Entering tournament lobby...", { icon: '🏆' });
      router.push(`/tournaments/${tournamentId}/lobby`);
    } catch (err: any) {
      toast.error(err.message || "Registration failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const tournamentTitle = tournament?.name || tournament?.title || 'Tournament Verification';

  return (
    <div className="min-h-screen bg-[#070D1B] text-white pb-28 font-sans selection:bg-[#2F69FF]/30 select-none relative overflow-x-hidden">
      <Head>
        <title>{tournamentTitle} | Task Check-in</title>
      </Head>

      {/* Top Ambient Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[260px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />

      <main className="relative max-w-md mx-auto px-4 pt-3 space-y-4 z-10">
        
        {/* Header with 3D Back Sprite */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId}`)} />
            <div>
              <h1 className="text-base font-black text-white tracking-tight uppercase">
                Player Check-in
              </h1>
              <p className="text-[10px] text-[#38BDF8] font-mono">Community & Holder Verification</p>
            </div>
          </div>

          <div className="w-8 h-8 rounded-xl bg-[#0E1626] border border-[#1E293B] flex items-center justify-center shadow-md">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
          </div>
        </div>

        {/* Verification Requirements Card */}
        <div className="p-4 rounded-3xl bg-[#0E1626]/95 border border-[#1E293B] shadow-xl space-y-3">
          <div className="flex items-center gap-2 border-b border-[#1E293B] pb-2">
            <Sparkles className="w-4 h-4 text-[#FACC15]" />
            <h2 className="text-xs font-black text-white uppercase tracking-wider">
              {tournamentTitle}
            </h2>
          </div>

          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            Complete the host community check-in tasks to claim your seed and enter the match lobby.
          </p>

          {/* NFT Gating Status Box */}
          {tournament?.isNftGated && (
            <div className={`p-3.5 rounded-2xl border space-y-2 ${
              nftHoldingCount && nftHoldingCount > 0
                ? 'bg-[#052E16]/80 border-[#22C55E]/50'
                : 'bg-[#450A0A]/80 border-[#EF4444]/50'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-4 h-4 ${nftHoldingCount && nftHoldingCount > 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`} />
                  <span className="text-xs font-black uppercase text-white">
                    NFT Gated: {tournament?.organizerName || 'Community'}
                  </span>
                </div>
                {isCheckingNft ? (
                  <span className="text-[10px] text-[#38BDF8] animate-pulse font-mono">Verifying...</span>
                ) : nftHoldingCount && nftHoldingCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/20 text-[#86EFAC] text-[9px] font-bold">
                    ✅ Verified Holder ({nftHoldingCount})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#EF4444]/20 text-[#FCA5A5] text-[9px] font-bold">
                    ❌ Not Owned in Wallet
                  </span>
                )}
              </div>

              {(!nftHoldingCount || nftHoldingCount === 0) && !isCheckingNft && (
                <div className="pt-1 flex items-center justify-between text-[11px]">
                  <span className="text-[#CBD5E1]">You must hold this NFT to enter</span>
                  <a
                    href={tournament?.openSeaUrl || `https://opensea.io/assets/base/${tournament?.contractAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[10px] font-bold flex items-center gap-1 shadow-md active:scale-95"
                  >
                    <span>Buy on OpenSea</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Task Items */}
          <div className="space-y-2 pt-1">
            {tasks.map((task) => {
              const isDone = completedTasks.includes(task.id);
              return (
                <div
                  key={task.id}
                  onClick={() => handleToggleTask(task.id)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    isDone
                      ? 'bg-[#070D1B] border-[#22C55E]/40'
                      : 'bg-[#070D1B] border-[#1E293B] hover:border-[#38BDF8]/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{task.icon}</span>
                    <div>
                      <h4 className="text-xs font-bold text-white">{task.title}</h4>
                      <p className="text-[10px] text-[#94A3B8]">{task.desc}</p>
                    </div>
                  </div>

                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                    isDone ? 'bg-[#22C55E] border-[#22C55E] text-black' : 'border-[#334155]'
                  }`}>
                    {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Submit & Enter Lobby Button */}
        <button
          onClick={handleVerify}
          disabled={isVerifying}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#00E5FF] text-white font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_4px_18px_rgba(37,99,235,0.6)] border-t border-t-[#93C5FD] border-b-2 border-b-[#0F172A] active:scale-95 transition-all disabled:opacity-50"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{isVerifying ? 'Verifying onchain seat...' : 'Confirm & Enter Lobby'}</span>
        </button>

      </main>

      <BottomNav />
    </div>
  );
}
