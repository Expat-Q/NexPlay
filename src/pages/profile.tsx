// src/pages/profile.tsx
import Link from "next/link";
import { toast } from "react-hot-toast";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getUserProfile, registerUser, checkInUser, updateUserProfile } from "@/lib/backendApi";
import { usePrivy } from "@privy-io/react-auth";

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

export default function Profile() {
  const { isConnected, address } = useAccount();
  const [userSquads, setUserSquads] = useState<SquadData[]>([]);
  const [userVotes, setUserVotes] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<{ totalVotes: number, votesReceived: number }>({ totalVotes: 0, votesReceived: 0 });
  const [streak, setStreak] = useState<number>(0);
  const [badges, setBadges] = useState<string[]>([]);
  const [socials, setSocials] = useState({ x_handle: '', farcaster_id: '', base_app_link: '' });
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const { user, linkFarcaster, linkTwitter, unlinkFarcaster, unlinkTwitter, authenticated, login } = usePrivy();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLinkFarcaster = () => {
    console.log("[Profile] linkFarcaster clicked. Authenticated:", authenticated, "User:", user);
    if (!authenticated) {
      toast("Please sign in to link accounts", { icon: "🔒" });
      setPendingAction('farcaster');
      login({ loginMethods: ['wallet'] });
      return;
    }
    linkFarcaster();
  };

  const handleLinkTwitter = () => {
    if (!authenticated) {
      toast("Please sign in to link accounts", { icon: "🔒" });
      setPendingAction('twitter');
      login({ loginMethods: ['wallet'] });
      return;
    }
    linkTwitter();
  };

  const [pendingAction, setPendingAction] = useState<'farcaster' | 'twitter' | null>(null);

  // Auto-trigger pending actions after authentication
  useEffect(() => {
    if (authenticated && pendingAction) {
      if (pendingAction === 'farcaster') {
        linkFarcaster();
      } else if (pendingAction === 'twitter') {
        linkTwitter();
      }
      setPendingAction(null);
    }
  }, [authenticated, pendingAction]);

  // Sync Privy state to local state AND Backend if missing
  useEffect(() => {
    if (user && !loading && mounted) {
      const privyX = user.twitter?.username;
      const privyFC = (user.farcaster?.fid || user.farcaster?.username)?.toString();

      let needsUpdate = false;
      const updates: any = {};

      if (privyX && socials.x_handle !== privyX) {
        setSocials(prev => ({ ...prev, x_handle: privyX }));
        updates.x_handle = privyX;
        needsUpdate = true;
      }

      if (privyFC && socials.farcaster_id !== privyFC) {
        setSocials(prev => ({ ...prev, farcaster_id: privyFC }));
        updates.farcaster_id = privyFC;
        needsUpdate = true;
      }

      if (needsUpdate && address) {
        console.log("Auto-syncing socials to backend...", updates);
        updateUserProfile(address, {
          ...socials, // keep existing base_app_link
          ...updates
        }).catch(err => console.error("Auto-sync failed:", err));
      }
    }
  }, [user, loading, mounted, address]); // dependent on loading finishing so we know what current backend state is

  const handleSaveSocials = async () => {
    if (!address) return;
    setSaving(true);
    try {
      // Use values from Privy user object if available, otherwise fallback to manual (though UI prevents manual for X/FC now)
      const payload = {
        ...socials,
        x_handle: user?.twitter?.username || socials.x_handle,
        farcaster_id: (user?.farcaster?.fid || user?.farcaster?.username)?.toString() || socials.farcaster_id
      };

      await updateUserProfile(address, payload);
      toast.success("Identity Updated!");
      setIsEditing(false);
      // Optionally reload profile to ensure sync
      loadUserProfile();
    }, [address]);

    const performCheckIn = async () => {
      if (!address) return;
      const result = await checkInUser(address);
      if (result && result.success) {
        if (result.message && !result.alreadyCheckedIn) {
          toast.success(result.message, { icon: '🔥' });
        }
        setStreak(result.streak);
        // Update local badges if new ones awarded
        if (result.newBadges && result.newBadges.length > 0) {
          toast.success(`New Badge Unlocked!`, { icon: '🏅' });
          // Badges state will be updated by loadUserProfile usually, but we can optimistically add?
          // Actually loadUserProfile runs parallel, so it might race. 
          // Let's rely on loadUserProfile for initial state, and this for updates.
        }
      }
    };

    const loadUserProfile = async () => {
      if (!address) return;

      try {
        setLoading(true);
        let profileData = await getUserProfile(address);

        if (!profileData) {
          try {
            await registerUser(address);
            // Fetch again after registration
            profileData = await getUserProfile(address);
          } catch (regError) {
            console.error("Error registering user:", regError);
            toast.error("Failed to create user profile");
            setLoading(false);
            return;
          }
        }

        if (!profileData) {
          throw new Error("Failed to load profile after registration");
        }

        // Transform backend data to match our existing structure
        const transformedSquads: SquadData[] = profileData.squads.map((squad: any) => ({
          id: `squad_${squad.team_id}`,
          team_id: squad.team_id,
          sport: squad.sport,
          formation: "Unknown",
          positionsList: [],
          assigned: {},
          roster: [],
          squadName: squad.team_name,
          timestamp: squad.created_at,
          votes: squad.vote_count || squad.votes_count || 0,
          squadStrength: squad.team_strength || squad.squadStrength || 0,
          owner_wallet: squad.owner_wallet,
          isMinted: true
        }));

        // If we successfully loaded from backend, clear conflicting local storage to prevent confusion
        // specially after a DB reset where local storage might still have "old" squads
        if (transformedSquads.length === 0) {
          try {
            // Optional: Be selective or aggressive. 
            // For now, let's just NOT load from local storage if we have a valid profile.
          } catch (e) { }
        }

        setUserSquads(transformedSquads);
        setStats(profileData.stats);
        setStreak(profileData.user.streak || 0);
        setBadges(profileData.user.badges || []);
        setSocials({
          x_handle: profileData.user.x_handle || '',
          farcaster_id: profileData.user.farcaster_id || '',
          base_app_link: profileData.user.base_app_link || ''
        });
        setLoading(false);
      } catch (error) {
        console.error("Error loading user profile:", error);
        // Only fall back to local storage if it's a genuine error (e.g. network), 
        // NOT if we just successfully registered a new user (which shouldn't throw).
        loadFromLocalStorage();
      }
    };

    const loadFromLocalStorage = () => {
      // Load user's squads from localStorage as fallback
      const squadList = JSON.parse(localStorage.getItem('squad_list') || '[]');
      const loadedSquads: SquadData[] = [];

      squadList.forEach((id: string) => {
        const squadData = localStorage.getItem(id);
        if (squadData) {
          try {
            const parsedSquad = JSON.parse(squadData);
            // Check if this squad belongs to the current user (based on address in the ID or other criteria)
            // For now, we'll show all squads as an example
            loadedSquads.push({
              ...parsedSquad,
              votes: parsedSquad.votes || 0,
              squadStrength: parsedSquad.squadStrength || 0
            });
          } catch (e) {
            console.error("Error parsing squad data", e);
          }
        }
      });

      setUserSquads(loadedSquads);

      // Load user votes from localStorage
      const votes = JSON.parse(localStorage.getItem(`user_votes_${address}`) || '{}');
      setUserVotes(votes);
      setLoading(false);
    };

    const sportEmojis: Record<string, string> = {
      football: "⚽",
      basketball: "🏀",
      "american-football": "🏈",
      rugby: "🏉",
      volleyball: "🏐",
      futsal: " Futbol"
    };

    if (!mounted || !isConnected) {
      return (
        <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 flex flex-col items-center justify-center relative overflow-hidden transition-colors duration-300">
          {/* Background Ambience */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none"></div>

          <div className="max-w-md w-full relative z-10 text-center">
            <div className="mb-8">
              <div className="w-20 h-20 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl mx-auto mb-6 flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)]">
                <span className="text-white text-3xl font-black">BS</span>
              </div>
              <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight mb-2">My Profile</h1>
              <p className="text-gray-600 dark:text-gray-400">Connect to view your career stats</p>
            </div>

            <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 shadow-2xl dark:shadow-none transition-colors duration-300">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Connect Your Wallet</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed">Please connect your wallet to access your profile settings, published squads, and battle history.</p>
              <Link href="/">
                <button className="w-full py-4 bg-gray-100 dark:bg-white/5 text-gray-900 dark:text-white font-bold rounded-xl hover:bg-gray-200 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 transition-all">
                  Go Home
                </button>
              </Link>
            </div>
          </div>
        </main>
      );
    }

    return (
      <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 pb-24 transition-colors duration-300">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <Link href="/">
              <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
                <span className="text-xl text-gray-900 dark:text-white">←</span>
              </div>
            </Link>
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Profile</h1>
          </div>

          {/* User Info Card */}
          <div className="relative overflow-hidden bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 shadow-2xl dark:shadow-none mb-8 transition-colors duration-300">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
              <div className="flex flex-col items-center md:items-start gap-4 flex-1">
                <div className="flex items-center gap-6">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 p-0.5 shadow-lg shadow-blue-500/20">
                    <div className="w-full h-full rounded-full bg-white dark:bg-[#13152A] flex items-center justify-center">
                      <span className="text-3xl text-gray-400">👤</span>
                    </div>
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                      {address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : "Wallet not connected"}
                    </h2>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-2 h-2 rounded-full bg-green-500"></span>
                      <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Active Member</p>
                    </div>
                    {/* Engagement Stats */}
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-1 bg-orange-500/10 px-3 py-1 rounded-full border border-orange-500/20">
                        <span className="text-lg">🔥</span>
                        <span className="text-sm font-bold text-orange-400">{streak} Day Streak</span>
                      </div>
                      <div className="flex items-center gap-1 bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
                        <span className="text-lg">🏅</span>
                        <span className="text-sm font-bold text-purple-400">{badges.length} Badges</span>
                      </div>

                      {/* Socials Display - Clickable Badges (Logos Only) */}
                      {socials.x_handle && (
                        <a
                          href={`https://x.com/${socials.x_handle.replace('@', '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center bg-black/5 dark:bg-black/40 hover:bg-black/10 dark:hover:bg-black/60 rounded-full border border-gray-200 dark:border-white/10 transition-all hover:scale-105 group"
                          title={`@${socials.x_handle.replace('@', '')}`}
                        >
                          {/* X Logo SVG */}
                          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current text-gray-700 dark:text-gray-300 group-hover:text-blue-400">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                          </svg>
                        </a>
                      )}

                      {socials.farcaster_id && (
                        <a
                          href={`https://warpcast.com/${socials.farcaster_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center bg-[#855DCD]/10 hover:bg-[#855DCD]/20 rounded-full border border-[#855DCD]/20 transition-all hover:scale-105 group"
                          title="Farcaster"
                        >
                          <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 text-[#855DCD] group-hover:text-[#a07ce9]">
                            <path d="M12 24C18.6274 24 24 18.6274 24 12C24 5.37258 18.6274 0 12 0C5.37258 0 0 5.37258 0 12C0 18.6274 5.37258 24 12 24Z" fillOpacity="0.2" />
                            <path d="M16.8 13.2C16.8 13.9732 16.1732 14.6 15.4 14.6H13.6C12.8268 14.6 12.2 13.9732 12.2 13.2C12.2 12.4268 12.8268 11.8 13.6 11.8H15.4C16.1732 11.8 16.8 12.4268 16.8 13.2Z" fill="currentColor" />
                            <path d="M11.8 13.2C11.8 13.9732 11.1732 14.6 10.4 14.6H8.6C7.8268 14.6 7.2 13.9732 7.2 13.2C7.2 12.4268 7.8268 11.8 8.6 11.8H10.4C11.1732 11.8 11.8 12.4268 11.8 13.2Z" fill="currentColor" />
                          </svg>
                        </a>
                      )}

                      {socials.base_app_link && (
                        <a
                          href={socials.base_app_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 flex items-center justify-center bg-blue-600/10 hover:bg-blue-600/20 rounded-full border border-blue-600/20 transition-all hover:scale-105 group"
                          title="Base Profile"
                        >
                          <div className="w-4 h-4 rounded-full bg-blue-600 flex items-center justify-center text-[8px] text-white font-black group-hover:bg-blue-500">B</div>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="hidden md:block w-px h-24 bg-gradient-to-b from-transparent via-gray-300 dark:via-white/10 to-transparent"></div>

              <div className="grid grid-cols-3 gap-8 md:gap-12 w-full md:w-auto">
                <div className="text-center">
                  <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">{userSquads.length}</div>
                  <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">Squads</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-300">{stats.totalVotes}</div>
                  <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">Votes Cast</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-300">{stats.votesReceived}</div>
                  <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">Received</div>
                </div>
              </div>
            </div>
          </div>

          {/* Connect Accounts - Minimalist Rebrand */}
          <div className="flex justify-center mb-8">
            <div className="inline-flex items-center gap-1 p-2 bg-white dark:bg-[#13152A] rounded-full border border-gray-200 dark:border-white/10 shadow-sm">

              {/* X (Twitter) */}
              <button
                onClick={async () => {
                  if (user?.twitter) {
                    if (confirm("Disconnect X (Twitter)?")) {
                      try {
                        const subject = (user.linkedAccounts.find(a => a.type === 'twitter_oauth') as any)?.subject;
                        if (subject) {
                          await unlinkTwitter(subject);
                          toast.success("Disconnected X");
                          setSocials(prev => ({ ...prev, x_handle: '' }));
                        } else {
                          toast.error("Account ID not found");
                        }
                      } catch (e) {
                        console.error(e);
                        toast.error("Failed to disconnect X");
                      }
                    }
                  } else {
                    handleLinkTwitter();
                  }
                }}
                className={`relative w-12 h-12 flex items-center justify-center rounded-full transition-all ${user?.twitter
                  ? 'bg-black text-white hover:bg-gray-800'
                  : 'bg-gray-100 dark:bg-white/5 text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                title={user?.twitter ? `Disconnect @${user.twitter.username}` : "Connect X"}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                </svg>
                {user?.twitter && (
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-[#13152A] flex items-center justify-center text-[8px] text-white">✓</div>
                )}
                {!user?.twitter && (
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-gray-400 rounded-full border-2 border-white dark:border-[#13152A] flex items-center justify-center text-[10px] text-white">+</div>
                )}
              </button>

              <div className="w-px h-6 bg-gray-200 dark:bg-white/10 mx-2"></div>

              {/* Farcaster */}
              <button
                onClick={async () => {
                  if (user?.farcaster) {
                    if (confirm("Disconnect Farcaster?")) {
                      try {
                        const subject = (user.linkedAccounts.find(a => a.type === 'farcaster') as any)?.subject;
                        if (subject) {
                          await unlinkFarcaster(subject);
                          toast.success("Disconnected Farcaster");
                          setSocials(prev => ({ ...prev, farcaster_id: '' }));
                        } else {
                          toast.error("Account ID not found");
                        }
                      } catch (e) {
                        console.error(e);
                        toast.error("Failed to disconnect Farcaster");
                      }
                    }
                  } else {
                    handleLinkFarcaster();
                  }
                }}
                className={`relative w-12 h-12 flex items-center justify-center rounded-full transition-all ${user?.farcaster
                  ? 'bg-[#855DCD] text-white hover:bg-[#7048b0]'
                  : 'bg-gray-100 dark:bg-white/5 text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                title={user?.farcaster ? "Disconnect Farcaster" : "Connect Farcaster"}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                  <path d="M12 24C18.6274 24 24 18.6274 24 12C24 5.37258 18.6274 0 12 0C5.37258 0 0 5.37258 0 12C0 18.6274 5.37258 24 12 24Z" fillOpacity="0.2" />
                  <path d="M16.8 13.2C16.8 13.9732 16.1732 14.6 15.4 14.6H13.6C12.8268 14.6 12.2 13.9732 12.2 13.2C12.2 12.4268 12.8268 11.8 13.6 11.8H15.4C16.1732 11.8 16.8 12.4268 16.8 13.2Z" fill="currentColor" />
                  <path d="M11.8 13.2C11.8 13.9732 11.1732 14.6 10.4 14.6H8.6C7.8268 14.6 7.2 13.9732 7.2 13.2C7.2 12.4268 7.8268 11.8 8.6 11.8H10.4C11.1732 11.8 11.8 12.4268 11.8 13.2Z" fill="currentColor" />
                </svg>
                {user?.farcaster && (
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-[#13152A] flex items-center justify-center text-[8px] text-white">✓</div>
                )}
                {!user?.farcaster && (
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-gray-400 rounded-full border-2 border-white dark:border-[#13152A] flex items-center justify-center text-[10px] text-white">+</div>
                )}
              </button>

              <div className="w-px h-6 bg-gray-200 dark:bg-white/10 mx-2"></div>

              {/* Base App Link (Manual) */}
              <div className="relative group">
                <div className={`w-12 h-12 flex items-center justify-center rounded-full transition-all ${socials.base_app_link ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-white/5 text-gray-400'
                  }`}>
                  <span className="font-black text-lg">B</span>
                </div>
                {/* Popover Input */}
                <div className="absolute top-14 left-1/2 -translate-x-1/2 w-64 p-2 bg-white dark:bg-[#1E2030] rounded-xl shadow-xl border border-gray-200 dark:border-white/10 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-opacity z-20">
                  <input
                    type="text"
                    value={socials.base_app_link}
                    onChange={(e) => setSocials({ ...socials, base_app_link: e.target.value })}
                    onBlur={handleSaveSocials}
                    placeholder="Base Profile URL..."
                    className="w-full text-xs p-2 rounded-lg bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 outline-none text-gray-900 dark:text-white"
                  />
                </div>
              </div>

            </div>
          </div>


          {/* Wall of Legends - Top Contributions */}
          <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-yellow-500/20 shadow-lg dark:shadow-none mb-8 relative overflow-hidden group transition-colors duration-300">
            <div className="absolute inset-0 bg-yellow-500/5 transition-opacity group-hover:bg-yellow-500/10"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">🏅</span>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Badge Collection</h2>
                </div>
              </div>

              {badges.length === 0 ? (
                <div className="text-center py-8 opacity-60">
                  <div className="text-4xl mb-2 grayscale">🏆</div>
                  <p className="text-gray-400">Log in daily to earn badges!</p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-4">
                  {badges.map(b => (
                    <div key={b} className="bg-gray-100 dark:bg-white/5 rounded-2xl p-4 border border-gray-200 dark:border-white/5 flex items-center gap-3 shadow-sm dark:shadow-none">
                      <div className="text-2xl">
                        {b.includes("STREAK") ? "🔥" : "🏆"}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-900 dark:text-white">{b.replace(/_/g, " ")}</div>
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider">Unlocked</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* User Squads */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">My Squads</h2>

            {loading ? (
              <div className="py-12 text-center bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 transition-colors">
                <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-gray-600 dark:text-gray-400">Loading your legacy...</p>
              </div>
            ) : userSquads.length === 0 ? (
              <div className="py-20 text-center bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 transition-colors">
                <div className="text-6xl mb-4 grayscale opacity-50">🏟️</div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No active squads</h2>
                <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-sm mx-auto">You haven't published any squads yet. Create your first legacy team now.</p>
                <Link href="/create/landing">
                  <button className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-bold hover:shadow-lg hover:shadow-blue-500/40 transition-all transform hover:-translate-y-1">
                    Create First Squad
                  </button>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {userSquads.map((squad) => {
                  const ranking = (squad.score !== undefined ? squad.score : (squad.votes || 0) * (squad.squadStrength || 0)).toFixed(2);

                  return (
                    <div
                      key={squad.id}
                      className="group bg-white dark:bg-[#13152A] rounded-3xl p-6 border border-gray-200 dark:border-white/10 hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.1)] transition-all duration-300 shadow-xl dark:shadow-none"
                    >
                      <div className="flex justify-between items-start mb-6">
                        <div>
                          <h3 className="text-xl font-bold text-gray-900 dark:text-white group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors">{squad.squadName || "Untitled Squad"}</h3>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-white/5 rounded-lg border border-white/5 text-xs font-bold text-gray-400 uppercase tracking-wide">
                              <span>{sportEmojis[squad.sport] || "⚽"}</span>
                              <span>{squad.sport}</span>
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Score</div>
                          <div className="text-2xl font-black text-gray-900 dark:text-white">
                            {ranking}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 py-4 border-t border-gray-200 dark:border-white/5 mb-4">
                        <div className="flex flex-col">
                          <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Players</span>
                          <span className="text-lg font-bold text-gray-900 dark:text-white">{squad.roster?.length || 0}</span>
                        </div>
                        <div className="w-px h-8 bg-gray-200 dark:bg-white/10"></div>
                        <div className="flex flex-col">
                          <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Votes</span>
                          <span className="text-lg font-bold text-gray-900 dark:text-white">{squad.votes || 0}</span>
                        </div>
                        <div className="w-px h-8 bg-gray-200 dark:bg-white/10"></div>
                        <div className="flex flex-col">
                          <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Date</span>
                          <span className="text-sm font-bold text-gray-500 dark:text-gray-400 mt-1">{new Date(squad.timestamp).toLocaleDateString()}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {squad.roster?.slice(0, 4).map((player: any) => (
                          <div key={player.id} className="w-8 h-8 rounded-full border border-gray-100 dark:border-white/10 bg-gray-200 dark:bg-gray-800 overflow-hidden" title={player.username}>
                            <img src={player.avatar || `https://unavatar.io/${player.username}`} className="w-full h-full object-cover" alt="" />
                          </div>
                        ))}
                        {squad.roster?.length > 4 && (
                          <div className="w-8 h-8 rounded-full border border-gray-100 dark:border-white/10 bg-gray-100 dark:bg-white/5 flex items-center justify-center text-[10px] font-bold text-gray-600 dark:text-white">
                            +{squad.roster.length - 4}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }