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
import { getCustomOnboardingUsername, resolveAppAvatar } from '@/utils/user';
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

  useEffect(() => {
    if (!tournamentId) return;
    fetch(`/api/tournaments/${tournamentId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.tournament) setTournament(data.tournament);
      })
      .catch(console.warn);
  }, [tournamentId]);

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
    if (!address) {
      toast.error('Please connect your wallet first');
      return;
    }

    setIsVerifying(true);
    const username = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${address.slice(2, 8)}`;
    const avatarUrl = resolveAppAvatar({ privyUser, address });

    try {
      const res = await fetch('/api/tournaments/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId,
          id: tournamentId,
          userWallet: address,
          userId: address,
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
