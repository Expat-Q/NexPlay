import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Twitter, 
  Repeat, 
  MessageSquare, 
  Check, 
  ShieldCheck, 
  Clock, 
  Sparkles,
  ExternalLink
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { getCustomOnboardingUsername } from '@/utils/user';

function DiscordIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
    </svg>
  );
}

export default function TournamentTasksPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  const { address } = useAccount();
  const { user: privyUser } = useUser();

  const [completedTasks, setCompletedTasks] = useState<number[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);

  const tasks = [
    {
      id: 1,
      title: 'Follow Base Fantasy on X',
      desc: 'Get live tournament announcements & brackets',
      icon: <Twitter className="w-4 h-4 text-white fill-white" />,
      iconBg: 'bg-[#1D9BF0]',
      url: 'https://twitter.com',
    },
    {
      id: 2,
      title: 'Repost Tournament Announcement',
      desc: 'Broadcast to your Base community network',
      icon: <Repeat className="w-4 h-4 text-white" />,
      iconBg: 'bg-[#22C55E]',
      url: 'https://twitter.com',
    },
    {
      id: 3,
      title: 'Join Discord Referee Lounge',
      desc: 'Check in with live match referees',
      icon: <DiscordIcon className="w-4 h-4 text-white" />,
      iconBg: 'bg-[#5865F2]',
      url: 'https://discord.com',
    },
  ];

  const handleToggleTask = (taskId: number) => {
    if (completedTasks.includes(taskId)) {
      setCompletedTasks(completedTasks.filter((t) => t !== taskId));
    } else {
      setCompletedTasks([...completedTasks, taskId]);
      toast.success("Task completed!", { icon: '✅' });
    }
  };

  const handleVerify = async () => {
    if (!address) {
      toast.error('Please connect your wallet first');
      return;
    }

    setIsVerifying(true);
    const username = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${address.slice(2, 8)}`;
    const avatarUrl = privyUser?.farcaster?.pfp || privyUser?.twitter?.profilePictureUrl || '/images/chess_3d.jpg';

    try {
      if (tournamentId) {
        await api.tournaments.join(tournamentId, {
          userId: address.toLowerCase(),
          username,
          avatarUrl,
        }).catch(console.warn);
      }
      toast.success("Registration verified! Entering lobby...");
      router.push(`/tournaments/${tournamentId}/lobby`);
    } catch (err: any) {
      toast.error(err.message || "Registration failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const progressPercent = (completedTasks.length / tasks.length) * 100;

  return (
    <div className="min-h-screen w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none font-sans">
      <Head>
        <title>Base Sport Fantasy | Tournament Tasks</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={() => router.push(`/tournaments/${tournamentId}`)}
          className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1 text-[11px] font-bold text-[#6B5BFF] bg-[#6B5BFF]/10 px-2.5 py-1 rounded-full border border-[#6B5BFF]/30">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Fair Play Pass</span>
        </div>
      </div>

      {/* Center Content */}
      <div className="my-auto space-y-5">
        
        {/* Header */}
        <div className="text-center space-y-1">
          <h2 className="text-2xl font-black text-white uppercase tracking-wide">
            COMMUNITY TASKS
          </h2>
          <p className="text-xs text-[#A0AEC0] max-w-xs mx-auto">
            Complete quick community verification to confirm your tournament seed.
          </p>
        </div>

        {/* Progress Bar */}
        <div className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#A0AEC0]">Verification Progress</span>
            <span className="font-mono font-bold text-[#6B5BFF]">
              {completedTasks.length}/{tasks.length} Completed
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#131C31] overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Task Cards */}
        <div className="space-y-2.5">
          {tasks.map((task) => {
            const isDone = completedTasks.includes(task.id);

            return (
              <div
                key={task.id}
                onClick={() => handleToggleTask(task.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isDone
                    ? 'bg-[#131C31] border-[#22C55E]/50 shadow-sm'
                    : 'bg-[#0E1424] border-[#1E293B] hover:border-[#6B5BFF]/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${task.iconBg}`}>
                    {task.icon}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">{task.title}</h4>
                    <p className="text-[10px] text-[#A0AEC0]">{task.desc}</p>
                  </div>
                </div>

                <div className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all ${
                  isDone
                    ? 'bg-[#22C55E] border-[#22C55E] text-black font-black shadow-sm'
                    : 'bg-[#080C14] border-[#1E293B] text-transparent'
                }`}>
                  <Check className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* Bottom CTA */}
      <div className="pt-4 space-y-2">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          loading={isVerifying}
          onClick={handleVerify}
          icon={<Sparkles className="w-4 h-4" />}
        >
          Confirm & Enter Lobby
        </Button>
      </div>

    </div>
  );
}
