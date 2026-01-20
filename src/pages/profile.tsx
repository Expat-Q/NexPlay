// src/pages/profile.tsx
import Link from "next/link";
import { toast } from "react-hot-toast";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getUserProfile, registerUser, checkInUser, updateUserProfile, getBattles, getBattleLeaderboard } from "@/lib/backendApi";
import { usePrivy } from "@privy-io/react-auth";
import IdentityCard from "@/components/profile/IdentityCard";
import StatsGrid from "@/components/profile/StatsGrid";
import { ArrowLeft, LayoutGrid, Clock, Award } from "lucide-react";

type SquadData = {
  id: string;
  sport: string;
  formation: string;
  positionsList: string[];
  assigned: Record<string, string>;
  roster: any[];
  squadName: string;
  timestamp: string;
  votes?: number;
  squadStrength?: number;
  team_id?: string;
  owner_wallet?: string;
  score?: number;
  rank?: number;
};

type UserStats = {
  totalVotes: number;
  votesReceived: number;
  matchesPlayed: number;
  winRate: number;
  goals: number;
  streak: number;
  rank: number;
  earnings: number;
};

export default function Profile() {
  const { isConnected, address } = useAccount();
  const [userSquads, setUserSquads] = useState<SquadData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<UserStats>({
    totalVotes: 0,
    votesReceived: 0,
    matchesPlayed: 0,
    winRate: 0,
    goals: 0,
    streak: 0,
    rank: 0,
    earnings: 0
  });
  const [streak, setStreak] = useState<number>(0);
  const [badges, setBadges] = useState<string[]>([]);
  const [socials, setSocials] = useState({ x_handle: '', farcaster_id: '', base_app_link: '' });

  // Tabs: 'overview', 'squads', 'history'
  const [activeTab, setActiveTab] = useState<'overview' | 'squads' | 'history'>('overview');

  const { user, linkFarcaster, linkTwitter, unlinkTwitter, unlinkFarcaster, authenticated, ready } = usePrivy();
  const [mounted, setMounted] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [baseAppLinkInput, setBaseAppLinkInput] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  // --- Data Loading Logic (unchanged mostly) ---
  useEffect(() => {
    if (address && mounted) {
      loadUserProfile();
      checkInUser(address).then(res => {
        if (res?.success && !res.alreadyCheckedIn) toast.success("Daily Check-in Complete!", { icon: "🔥" });
      }).catch(err => console.error(err));
    }
  }, [address, mounted]);

  const loadUserProfile = async () => {
    if (!address) return;
    try {
      setLoading(true);
      let profileData = await getUserProfile(address);

      if (!profileData) {
        try {
          await registerUser(address);
          profileData = await getUserProfile(address);
        } catch (regError) {
          console.error("Error registering user:", regError);
          setLoading(false);
          return;
        }
      }

      if (!profileData) throw new Error("Failed to load profile");

      const transformedSquads: SquadData[] = profileData.squads.map((squad: any) => ({
        id: `squad_${squad.team_id}`,
        team_id: squad.team_id,
        sport: squad.sport,
        formation: "Unknown",
        positionsList: [],
        assigned: {},
        roster: squad.players || [],
        squadName: squad.team_name,
        timestamp: squad.created_at,
        votes: squad.vote_count || squad.votes_count || 0,
        squadStrength: squad.team_strength || squad.squadStrength || 0,
        owner_wallet: squad.owner_wallet,
        isMinted: true
      }));


      // Fetch Real Stats in parallel
      const [allBattles, leaderboardData] = await Promise.all([
        getBattles(),
        getBattleLeaderboard()
      ]);

      // Calculate Matches & Win Rate
      const myBattles = allBattles.filter((b: any) =>
        (b.player1_wallet === address || b.player2_wallet === address) && b.status === 'completed'
      );
      const wins = myBattles.filter((b: any) => b.winner_wallet === address).length;
      const matchesPlayed = myBattles.length;
      const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;

      // Calculate Rank
      let myRank = 0;
      if (leaderboardData && leaderboardData.leaderboard) { // Backend returns { leaderboard: [] }
        const rankIdx = leaderboardData.leaderboard.findIndex((u: any) => u.wallet === address);
        if (rankIdx !== -1) myRank = rankIdx + 1;
      } else if (Array.isArray(leaderboardData)) { // Fallback if returns array directly
        const rankIdx = leaderboardData.findIndex((u: any) => u.wallet === address);
        if (rankIdx !== -1) myRank = rankIdx + 1;
      }

      setUserSquads(transformedSquads);
      setStats({
        totalVotes: profileData.stats.totalVotes,
        votesReceived: profileData.stats.votesReceived,
        matchesPlayed: matchesPlayed,
        winRate: winRate,
        goals: transformedSquads.length, // Squads count
        streak: profileData.user.streak || 0,
        rank: myRank,
        earnings: wins * 10 // Mock earnings: $10 per win? Or just keep 0 for now. Using 0 for safety.
      });
      setStreak(profileData.user.streak || 0);
      setBadges(profileData.user.badges || []);
      setSocials({
        x_handle: profileData.user.x_handle || '',
        farcaster_id: profileData.user.farcaster_id || '',
        base_app_link: profileData.user.base_app_link || ''
      });
      setBaseAppLinkInput(profileData.user.base_app_link || '');
      setLoading(false);
    } catch (error) {
      console.error("Error loading user profile:", error);
      setLoading(false);
    }
  };

  const handleUpdateBaseApp = async () => {
    if (!address) return;
    if (!baseAppLinkInput.trim()) {
      toast.error("Please enter a valid URL");
      return;
    }
    try {
      await updateUserProfile(address, { base_app_link: baseAppLinkInput });
      setSocials(prev => ({ ...prev, base_app_link: baseAppLinkInput }));
      toast.success("Base App Link Updated!");
    } catch (error) {
      console.error("Failed to update base app link:", error);
      toast.error("Failed to update link");
    }
  };

  const handleEdit = () => {
    setIsEditModalOpen(true);
  };

  const handleLinkTwitter = async () => {
    try {
      await linkTwitter();
      // After linking, we might want to refresh profile or just rely on Privy's state update
    } catch (e) {
      console.error("Twitter link failed", e);
    }
  };

  const handleUnlinkTwitter = async () => {
    try {
      if ((user?.twitter as any)?.subject) {
        await unlinkTwitter((user.twitter as any).subject);
        toast.success("Twitter disconnected");
      }
    } catch (e) {
      console.error("Twitter unlink failed", e);
      toast.error("Failed to disconnect Twitter");
    }
  };

  const handleLinkFarcaster = async () => {
    try {
      await linkFarcaster();
    } catch (e) {
      console.error("Farcaster link failed", e);
    }
  };

  const handleUnlinkFarcaster = async () => {
    try {
      if ((user?.farcaster as any)?.subject) {
        await unlinkFarcaster((user.farcaster as any).subject);
        toast.success("Farcaster disconnected");
      }
    } catch (e) {
      console.error("Farcaster unlink failed", e);
      toast.error("Failed to disconnect Farcaster");
    }
  };

  if (!mounted) return null;

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white pb-24 transition-colors duration-300 relative">
      <div className="max-w-5xl mx-auto p-4 md:p-6">

        {/* Header Navigation */}
        <div className="flex items-center gap-3 mb-6">
          <Link href="/">
            <button className="p-2 rounded-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <h1 className="text-xl font-bold uppercase tracking-wider text-gray-500">Player Career</h1>
        </div>

        {/* Identity Card */}
        <div className="mb-8">
          <IdentityCard
            address={address || ''}
            username={user?.twitter?.username || socials.x_handle || `User ${address?.slice(0, 4)}`}
            avatar={user?.twitter?.profilePictureUrl}
            x_handle={user?.twitter?.username || socials.x_handle}
            stats={{
              rank: stats.rank,
              earnings: stats.earnings,
              xp: (streak * 100) + (badges.length * 500)
            }}
            onEdit={handleEdit}
          />
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
          {[
            { id: 'overview', label: 'Overview', icon: <Award size={18} /> },
            { id: 'squads', label: 'My Squads', icon: <LayoutGrid size={18} /> },
            { id: 'history', label: 'History', icon: <Clock size={18} /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`
                        flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm whitespace-nowrap transition-all border-2
                        ${activeTab === tab.id
                  ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-white dark:bg-white/5 border-transparent text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10'}
                    `}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="animate-fadeIn">

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <StatsGrid stats={{
                matchesPlayed: stats.matchesPlayed,
                winRate: stats.winRate,
                goals: userSquads.length,
                streak: streak
              }} />

              {/* Badges Section */}
              <div className="bg-white dark:bg-[#13152A] rounded-3xl p-6 border border-gray-200 dark:border-white/10">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Award className="text-yellow-500" /> Achievements
                </h3>
                {badges.length === 0 ? (
                  <div className="text-center py-8 opacity-60">
                    <p className="text-gray-400">Log in daily to earn badges!</p>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {badges.map(b => (
                      <div key={b} className="bg-gray-100 dark:bg-white/5 rounded-xl px-4 py-2 border border-gray-200 dark:border-white/5 flex items-center gap-2">
                        <span className="text-xl">{b.includes("STREAK") ? "🔥" : "🏆"}</span>
                        <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{b.replace(/_/g, " ")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SQUADS TAB */}
          {activeTab === 'squads' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userSquads.length === 0 ? (
                <div className="col-span-full text-center py-12 text-gray-400">
                  No squads created yet. Go to the Arena to create one!
                </div>
              ) : (
                userSquads.map(squad => (
                  <Link href={`/share/${squad.id}`} key={squad.id}>
                    <div className="bg-white dark:bg-[#13152A] p-4 rounded-2xl border border-gray-200 dark:border-white/10 hover:border-blue-500 transition-colors group cursor-pointer">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-bold text-lg group-hover:text-blue-500 transition-colors">{squad.squadName}</h3>
                        <span className="bg-blue-500/10 text-blue-500 text-xs px-2 py-1 rounded-full font-bold">
                          {squad.squadStrength} OVR
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 flex gap-2">
                        <span>{new Date(squad.timestamp).toLocaleDateString()}</span>
                        <span>•</span>
                        <span>{squad.votes} Votes</span>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="bg-white dark:bg-[#13152A] rounded-2xl p-8 text-center border border-gray-200 dark:border-white/10 text-gray-500">
              Match history coming soon!
            </div>
          )}

        </div>

      </div>



      {/* EDIT PROFILE MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#13152A] w-full max-w-md rounded-3xl p-6 border border-white/10 shadow-2xl space-y-6 relative overflow-y-auto max-h-[90vh]">
            <button
              onClick={() => setIsEditModalOpen(false)}
              className="absolute top-4 right-4 p-2 bg-white/5 rounded-full hover:bg-white/10 transition-colors"
            >
              ✕
            </button>

            <div className="text-center">
              <h2 className="text-2xl font-black text-white mb-1">Edit Profile</h2>
              <p className="text-gray-400 text-sm">Manage your connected social accounts</p>
            </div>

            <div className="space-y-4">
              {/* Twitter / X */}
              <div className="flex items-center justify-between p-4 bg-black/20 rounded-2xl border border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center text-white font-bold text-xl border border-white/10">𝕏</div>
                  <div>
                    <div className="font-bold text-white">X (Twitter)</div>
                    <div className="text-xs text-gray-400">
                      {user?.twitter?.username ? `@${user.twitter.username}` : 'Not connected'}
                    </div>
                  </div>
                </div>
                {user?.twitter ? (
                  <button
                    onClick={handleUnlinkTwitter}
                    className="px-3 py-1.5 bg-red-500/10 text-red-500 text-xs font-bold rounded-lg hover:bg-red-500/20 transition-colors"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    onClick={handleLinkTwitter}
                    className="px-3 py-1.5 bg-white text-black text-xs font-bold rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Connect
                  </button>
                )}
              </div>

              {/* Farcaster */}
              <div className="flex items-center justify-between p-4 bg-[#855DCD]/10 rounded-2xl border border-[#855DCD]/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#855DCD] rounded-lg flex items-center justify-center text-white font-bold text-xl">F</div>
                  <div>
                    <div className="font-bold text-white">Farcaster</div>
                    <div className="text-xs text-gray-400">
                      {user?.farcaster?.username ? `@${user.farcaster.username}` : 'Not connected'}
                    </div>
                  </div>
                </div>
                {user?.farcaster ? (
                  <button
                    onClick={handleUnlinkFarcaster}
                    className="px-3 py-1.5 bg-red-500/10 text-red-500 text-xs font-bold rounded-lg hover:bg-red-500/20 transition-colors"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    onClick={handleLinkFarcaster}
                    className="px-3 py-1.5 bg-[#855DCD] text-white text-xs font-bold rounded-lg hover:bg-[#855DCD]/80 transition-colors"
                  >
                    Connect
                  </button>
                )}
              </div>

              {/* Base App Connection */}
              <div className="p-4 bg-blue-600/10 rounded-2xl border border-blue-500/20 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
                    <div className="w-6 h-6 rounded-full border-4 border-white"></div>
                  </div>
                  <div>
                    <div className="font-bold text-white">Base App Profile</div>
                    <div className="text-xs text-gray-400">
                      Connect your Base profile URL
                    </div>
                  </div>
                </div>

                <div className="bg-black/40 p-2 rounded-xl flex items-center gap-2 border border-white/5">
                  <input
                    type="text"
                    placeholder="https://base.org/profile/..."
                    value={baseAppLinkInput}
                    onChange={(e) => setBaseAppLinkInput(e.target.value)}
                    className="bg-transparent w-full text-sm text-white px-2 focus:outline-none placeholder:text-gray-600"
                  />
                  <button
                    onClick={handleUpdateBaseApp}
                    className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-500 transition-colors whitespace-nowrap"
                  >
                    Save
                  </button>
                </div>
                {socials.base_app_link && (
                  <div className="text-xs text-green-400 flex items-center gap-1">
                    ✓ Connected: <a href={socials.base_app_link} target="_blank" rel="noopener noreferrer" className="underline truncate max-w-[200px]">{socials.base_app_link}</a>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

    </main>
  );
}