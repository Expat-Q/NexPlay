import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Swords, 
  UserPlus, 
  Check, 
  Trophy, 
  Award, 
  Crown, 
  Flame, 
  Share2, 
  MessageSquare,
  Sparkles
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export default function UserPublicProfilePage() {
  const router = useRouter();
  const { username } = router.query;
  const userKey = typeof username === 'string' ? username : 'user';

  const [isFollowing, setIsFollowing] = useState(false);

  const profile = {
    username: userKey.charAt(0).toUpperCase() + userKey.slice(1),
    handle: `@${userKey}`,
    level: 0,
    rank: 'Unranked',
    globalRank: '--',
    rating: 0,
    wins: 0,
    games: 0,
    winRate: '0%',
    avatar: '/images/chess_3d.jpg',
    equippedNft: 'None',
    bio: '',
  };

  const badges: { title: string; icon: string }[] = [];

  const handleChallenge = () => {
    toast.success(`Direct 1v1 challenge sent to @${profile.username}!`, { icon: '⚔️' });
    router.push(`/game/chess/matchmaking?opponent=${userKey}`);
  };

  const handleToggleFollow = () => {
    setIsFollowing(!isFollowing);
    toast.success(isFollowing ? `Unfollowed @${profile.username}` : `Following @${profile.username}!`);
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 30 Player Profile @{userKey}</title>
      </Head>

      {/* Frame 30: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/social')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              PLAYER PROFILE
            </h1>
          </div>

          <button
            onClick={() => toast.success('Profile URL copied!')}
            className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 30: Public Profile Hero Card */}
        <div className="rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] p-5 space-y-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#080C14] border-2 border-[#2F69FF] shadow-lg">
              <img
                src={profile.avatar}
                alt={profile.username}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-1 right-1 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-[#0E1424]" />
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold text-white">{profile.username}</h2>
                <span className="w-4 h-4 rounded-full bg-[#2F69FF] text-white flex items-center justify-center text-[10px] font-bold">
                  ✓
                </span>
              </div>
              <p className="text-xs text-[#A0AEC0] font-mono">{profile.handle}</p>
              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FACC15] bg-[#131C31] px-2 py-0.5 rounded border border-[#1E293B]">
                <Crown className="w-3 h-3" /> Level {profile.level} • {profile.rank}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#A0AEC0] leading-relaxed">
            {profile.bio}
          </p>

          {/* Stats Matrix Strip */}
          <div className="grid grid-cols-4 gap-1.5 pt-3 border-t border-[#1E293B]/80 text-center">
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block uppercase">Wins</span>
              <span className="text-xs font-bold text-white font-mono">{profile.wins}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block uppercase">Games</span>
              <span className="text-xs font-bold text-white font-mono">{profile.games}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block uppercase">Win Rate</span>
              <span className="text-xs font-bold text-[#22C55E] font-mono">{profile.winRate}</span>
            </div>
            <div className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B]/60">
              <span className="text-[9px] text-[#6B7280] block uppercase">Rating</span>
              <span className="text-xs font-bold text-[#40A2FF] font-mono">{profile.rating}</span>
            </div>
          </div>
        </div>

        {/* Badges Strip */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">
              Earned Badges
            </h3>
            <span className="text-[10px] text-[#22C55E]">4 Showcased</span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {badges.map((b, i) => (
              <div key={i} className="p-2 rounded-xl bg-[#080C14] border border-[#1E293B] flex flex-col items-center space-y-1 text-center">
                <span className="text-lg">{b.icon}</span>
                <span className="text-[9px] text-[#A0AEC0] truncate w-full">{b.title}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Buttons: 1v1 Challenge & Follow (Frame 30) */}
        <div className="pt-2 space-y-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleChallenge}
            icon={<Swords className="w-4 h-4" />}
          >
            Direct 1v1 Challenge @{profile.username}
          </Button>

          <Button
            variant={isFollowing ? 'secondary' : 'secondary'}
            size="md"
            fullWidth
            onClick={handleToggleFollow}
            icon={isFollowing ? <Check className="w-4 h-4 text-[#22C55E]" /> : <UserPlus className="w-4 h-4" />}
          >
            {isFollowing ? 'Following ✓' : `Follow @${profile.username}`}
          </Button>
        </div>

      </main>

    </div>
  );
}
