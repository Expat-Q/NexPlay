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
import { useUser, usePrivy } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { getCustomOnboardingUsername, resolveAppAvatar, resolveEffectiveWalletAddress } from '@/utils/user';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';

export default function TournamentTasksPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const { login } = usePrivy();
  const { isLush } = useTheme();

  const [tournament, setTournament] = useState<any>(null);
  const [completedTasks, setCompletedTasks] = useState<number[]>([1]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [nftHoldingCount, setNftHoldingCount] = useState<number | null>(null);
  const [isCheckingNft, setIsCheckingNft] = useState(false);

  useEffect(() => {
    if (!tournamentId) return;
    fetch(`/api/tournaments/${tournamentId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.tournament) setTournament(data.tournament);
      })
      .catch(console.warn);
  }, [tournamentId]);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  // Auto-detect if user is already registered and bypass registration
  useEffect(() => {
    if (!tournament || !effectiveAddress) return;
    const isRegistered = (tournament.participants || []).some(
      (p: any) => p.wallet?.toLowerCase() === effectiveAddress.toLowerCase() || p.userId?.toLowerCase() === effectiveAddress.toLowerCase() || p.address?.toLowerCase() === effectiveAddress.toLowerCase()
    ) || (typeof window !== 'undefined' && JSON.parse(localStorage.getItem('bsf_user_registered_tournaments') || '[]').includes(tournamentId));

    if (isRegistered) {
      toast.success('You are already registered! Entering match lobby...', { icon: '⚔️' });
      router.replace(`/tournaments/${tournamentId}/lobby`);
    }
  }, [tournament, effectiveAddress, tournamentId]);

  // Onchain NFT Check
  useEffect(() => {
    if (!tournament?.isNftGated || !tournament?.contractAddress || !effectiveAddress) {
      if (tournament && !tournament.isNftGated) setNftHoldingCount(1);
      return;
    }

    setIsCheckingNft(true);
    const minAbi = ['function balanceOf(address owner) view returns (uint256)'];
    const rpcs = [
      'https://mainnet.base.org',
      'https://cloudflare-eth.com',
      'https://rpc.ankr.com/eth',
      'https://base-rpc.publicnode.com',
      'https://sepolia.base.org',
    ];

    (async () => {
      let found = 0;
      for (const rpc of rpcs) {
        try {
          const { ethers } = await import('ethers');
          const provider = new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true });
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
      toast.error('Please connect your wallet or sign in to register');
      if (login) login();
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
      const data = await fetch('/api/tournaments/join', {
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
      }).then(r => r.json());

      if (!data?.success && !data?.participant) {
        throw new Error(data?.error || 'Failed to join tournament');
      }

      try {
        const stored = JSON.parse(localStorage.getItem('bsf_user_registered_tournaments') || '[]');
        if (!stored.includes(tournamentId)) {
          localStorage.setItem('bsf_user_registered_tournaments', JSON.stringify([...stored, tournamentId]));
        }
      } catch (e) {}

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
    <div className={`min-h-screen pb-28 font-sans select-none relative overflow-x-hidden ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>{tournamentTitle} | Task Check-in</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[260px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      <main className="relative w-full max-w-md md:max-w-4xl lg:max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 md:pt-6 space-y-6 z-10">
        
        {/* Header with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId}`)} />
            <div>
              <h1 className={`text-base font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Player Check-in
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>Community & Holder Verification</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>

        {/* Verification Requirements Card */}
        <div className={`p-4 rounded-3xl border shadow-xl space-y-3 ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626]/95 border-[#1E293B]'
        }`}>
          <div className={`flex items-center gap-2 border-b pb-2 ${isLush ? 'border-[#E2E8F0]' : 'border-[#1E293B]'}`}>
            <Sparkles className={`w-4 h-4 ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`} />
            <h2 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              {tournamentTitle}
            </h2>
          </div>

          <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#CBD5E1]'}`}>
            Complete the host community check-in tasks to claim your seed and enter the match lobby.
          </p>

          {/* NFT Gating Status Box */}
          {tournament?.isNftGated && (
            <div className={`p-3.5 rounded-2xl border space-y-2 ${
              nftHoldingCount && nftHoldingCount > 0
                ? isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#052E16]/80 border-[#22C55E]/50'
                : isLush ? 'bg-[#FEE2E2] border-[#EF4444]' : 'bg-[#450A0A]/80 border-[#EF4444]/50'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-4 h-4 ${nftHoldingCount && nftHoldingCount > 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`} />
                  <span className={`text-xs font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    NFT Gated: {tournament?.organizerName || 'Community'}
                  </span>
                </div>
                {isCheckingNft ? (
                  <span className={`text-[10px] font-mono animate-pulse ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>Verifying...</span>
                ) : nftHoldingCount && nftHoldingCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/20 text-[#16A34A] text-[9px] font-bold">
                    ✅ Verified Holder ({nftHoldingCount})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#EF4444]/20 text-[#DC2626] text-[9px] font-bold">
                    ❌ Not Owned in Wallet
                  </span>
                )}
              </div>

              {(!nftHoldingCount || nftHoldingCount === 0) && !isCheckingNft && (
                <div className="pt-1 flex items-center justify-between text-[11px]">
                  <span className={isLush ? 'text-[#64748B]' : 'text-[#CBD5E1]'}>You must hold this NFT to enter</span>
                  <a
                    href={(() => {
                      let raw = tournament?.openSeaUrl || (tournament?.contractAddress ? `https://opensea.io/assets/base/${tournament.contractAddress}` : '');
                      raw = raw.replace(/contract\/base%20sepolia\//gi, 'assets/base/');
                      raw = raw.replace(/contract\/base\//gi, 'assets/base/');
                      raw = raw.replace(/base%20sepolia/gi, 'base');
                      if (raw.includes('0x9615b40941ebccd5d4f8f03941c85a2fb03e7160') || raw.toLowerCase().includes('0x9615b40941ebccd5d4f8f03941c85a2fb03e7160')) {
                        return 'https://opensea.io/collection/starlight-by-nygilia';
                      }
                      if (raw.includes('0x387c41b0b2f1128de44db1bcf8baad085f26392c') || raw.toLowerCase().includes('0x387c41b0b2f1128de44db1bcf8baad085f26392c')) {
                        return 'https://opensea.io/collection/argonauts';
                      }
                      if (raw.includes('0x86ffb7988913e85a5a07d459a5165ab1273cfe62') || raw.toLowerCase().includes('0x86ffb7988913e85a5a07d459a5165ab1273cfe62')) {
                        return 'https://opensea.io/collection/blokyz';
                      }
                      if (raw.includes('0x524cAB2ec69124574082676e6F654a18df49A048') || raw.toLowerCase().includes('0x524cab2ec69124574082676e6f654a18df49a048')) {
                        return 'https://opensea.io/collection/lilpudgys';
                      }
                      return raw;
                    })()}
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
                      ? isLush ? 'bg-[#F0FDF4] border-[#22C55E]' : 'bg-[#070D1B] border-[#22C55E]/40'
                      : isLush ? 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#22C55E]' : 'bg-[#070D1B] border-[#1E293B] hover:border-[#38BDF8]/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{task.icon}</span>
                    <div>
                      <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{task.title}</h4>
                      <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>{task.desc}</p>
                    </div>
                  </div>

                  <div className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                    isDone ? 'bg-[#22C55E] border-[#22C55E] text-black' : isLush ? 'border-[#CBD5E1]' : 'border-[#334155]'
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
          className="w-full py-3.5 game-pill-btn game-pill-blue text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all disabled:opacity-50"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{isVerifying ? 'Verifying onchain seat...' : 'Confirm & Enter Lobby'}</span>
        </button>

      </main>
    </div>
  );
}
