
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { useSquadStore, SportKey, Influencer } from "@/store/squadStore";
import UserSearchInput from "@/components/UserSearchInput";
import { getInfluencers } from "@/lib/leagueApi";
import { toast } from "react-hot-toast";
import { Zap, Search, Users, Shield, Trophy } from "lucide-react";

// Configuration for Roster Sizes (League Rules)
const ROSTER_CONFIG: Record<string, { size: number, name: string }> = {
    football: { size: 18, name: "Football" },
    basketball: { size: 10, name: "Basketball" },
    volleyball: { size: 8, name: "Volleyball" },
    futsal: { size: 12, name: "Futsal" },
    "american-football": { size: 22, name: "American Football" },
    rugby: { size: 23, name: "Rugby" }
};

export default function RosterPage() {
    const router = useRouter();
    const sport = useSquadStore((s) => s.sport);
    const rosters = useSquadStore((s) => s.rosters);
    const influencers = useSquadStore((s) => s.influencers);
    const addPlayer = useSquadStore((s) => s.addPlayerToRoster);
    const removePlayer = useSquadStore((s) => s.removePlayerFromRoster);
    const addInfluencer = useSquadStore((s) => s.addInfluencer);
    const removeInfluencer = useSquadStore((s) => s.removeInfluencer);

    // Store state
    const currentSport = sport;

    const [activeTab, setActiveTab] = useState<'search' | 'influencers'>('search');
    const [searchVal, setSearchVal] = useState("");
    const [marketInfluencers, setMarketInfluencers] = useState<Influencer[]>([]);
    const [loadingInfluencers, setLoadingInfluencers] = useState(false);

    // Load Influencers
    useEffect(() => {
        const load = async () => {
            setLoadingInfluencers(true);
            try {
                const data = await getInfluencers();
                setMarketInfluencers(data);
            } catch (e) {
                console.error("Failed to load influencers", e);
                // Fallback or toast
            } finally {
                setLoadingInfluencers(false);
            }
        };
        load();
    }, []);

    if (!currentSport) {
        if (typeof window !== 'undefined') router.push("/create");
        return null;
    }

    const config = ROSTER_CONFIG[currentSport] || { size: 99, name: currentSport };
    const currentRoster = rosters[currentSport] || [];
    const currentInfluencers = influencers[currentSport] || [];

    const squadSize = currentRoster.length;
    const maxSize = config.size;
    const isFull = squadSize >= maxSize;

    const handleAddPlayer = (user: any) => {
        if (isFull) {
            toast.error(`Roster full! Max ${maxSize} players.`);
            return;
        }
        // Check duplication handled in store, but good to check here for toast
        if (currentRoster.find(p => p.username.toLowerCase() === user.username.toLowerCase())) {
            toast.error("Player already in roster");
            return;
        }

        addPlayer({
            id: String(user.fid || user.username), // Ensure string ID
            username: user.username,
            avatar: user.pfp?.url || user.avatar,
            displayName: user.displayName,
            score: Math.floor(60 + Math.random() * 30), // Random score for draft preview
        }, currentSport);

        setSearchVal("");
        toast.success("Player drafted!");
    };

    const handleToggleInfluencer = (inf: Influencer) => {
        const exists = currentInfluencers.find(i => i.handle === inf.handle);
        if (exists) {
            removeInfluencer(inf.handle, currentSport);
            // Also remove from roster if we want them to count towards the player count? 
            // Register logic treated them as separate or part of roster?
            // Register.tsx: "players" payload included influencers.
            // So we should ADD them to the roster list as well when selecting!
            removePlayer(inf.handle, currentSport); // Assuming handle is ID for influencers
            toast.success("Influencer removed");
        } else {
            if (currentInfluencers.length >= 2) {
                toast.error("Max 2 influencers allowed");
                return;
            }
            if (isFull) {
                toast.error("Roster full! Remove a player first.");
                return;
            }
            if (!inf.available) {
                toast.error("Influencer not available");
                return;
            }

            addInfluencer(inf, currentSport);
            // Add to roster too so they can be placed on field
            addPlayer({
                id: inf.handle,
                username: inf.handle,
                avatar: `https://unavatar.io/twitter/${inf.handle}`,
                displayName: `@${inf.handle}`,
                score: 90 + (inf.boost || 0), // Higher score for influencers
                // Add minimal fields
            } as any, currentSport);

            toast.success("Influencer drafted!");
        }
    };

    return (
        <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-32 transition-colors duration-300">
            <div className="max-w-6xl mx-auto">

                {/* Header */}
                <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
                    <Link href="/create">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
                            <span className="text-xl text-gray-900 dark:text-white">←</span>
                        </div>
                    </Link>
                    <div className="flex flex-col">
                        <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Draft Roster</h1>
                        <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">{config.name} • {squadSize}/{maxSize} Players</span>
                    </div>
                </div>

                {/* Progress Indicator */}
                <div className="flex items-center mb-8">
                    <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-1/4 animate-width"></div>
                    </div>
                    <div className="ml-3 text-sm font-bold text-gray-400">Step 2 of 4</div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">

                    {/* Left Panel: Search & Market */}
                    <div className="lg:col-span-2 bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl">
                        {/* Tabs */}
                        <div className="flex border-b border-gray-200 dark:border-white/10">
                            <button
                                onClick={() => setActiveTab('search')}
                                className={`flex-1 py-4 font-black transition-all ${activeTab === 'search' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-b-2 border-blue-500' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                            >
                                <div className="flex items-center justify-center gap-2">
                                    <Search className="w-4 h-4" />
                                    Player Search
                                </div>
                            </button>
                            <button
                                onClick={() => setActiveTab('influencers')}
                                className={`flex-1 py-4 font-black transition-all ${activeTab === 'influencers' ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-b-2 border-purple-500' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                            >
                                <div className="flex items-center justify-center gap-2">
                                    <Zap className="w-4 h-4" />
                                    Influencer Market
                                </div>
                            </button>
                        </div>

                        <div className="p-6 min-h-[400px]">
                            {activeTab === 'search' && (
                                <div className="animate-fadeIn">
                                    <div className="mb-6">
                                        <p className="text-gray-500 mb-4 text-sm">Search for Farcaster users to add to your squad.</p>
                                        <UserSearchInput
                                            value={searchVal}
                                            onChange={setSearchVal}
                                            onSelect={(u) => handleAddPlayer(u)}
                                            placeholder="Search username (e.g. dwr.eth)..."
                                            className="w-full bg-gray-100 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-4 text-lg font-bold focus:outline-none focus:border-blue-500 transition-all"
                                            autoFocus
                                        />
                                    </div>

                                    {/* Empty State / Tips */}
                                    {!searchVal && (
                                        <div className="text-center py-12 opacity-50">
                                            <Users className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                                            <p className="font-bold text-gray-400">Search above to recruit players</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {activeTab === 'influencers' && (
                                <div className="animate-fadeIn">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {loadingInfluencers ? (
                                            <div className="col-span-2 text-center py-12 text-gray-500">Loading Market...</div>
                                        ) : marketInfluencers.map((inf) => {
                                            const isSelected = !!currentInfluencers.find(i => i.handle === inf.handle);
                                            return (
                                                <div
                                                    key={inf.handle}
                                                    onClick={() => handleToggleInfluencer(inf)}
                                                    className={`relative p-4 rounded-2xl border-2 transition-all cursor-pointer group
                                        ${isSelected
                                                            ? 'bg-purple-500/10 border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.2)]'
                                                            : 'bg-gray-50 dark:bg-white/5 border-transparent hover:border-purple-500/50'
                                                        }
                                        ${!inf.available && !isSelected ? 'opacity-50 grayscale cursor-not-allowed' : ''}
                                    `}
                                                >
                                                    <div className="flex justify-between items-start mb-2">
                                                        <div className="font-black text-lg">@{inf.handle}</div>
                                                        <div className="bg-green-500 text-white text-xs font-bold px-2 py-1 rounded-full shadow-sm">
                                                            ${inf.price}
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 dark:text-gray-400">
                                                        <div className="bg-gray-200 dark:bg-white/5 p-2 rounded-lg text-center">
                                                            <div className="font-bold text-gray-900 dark:text-white">{(inf.followers / 1000).toFixed(1)}k</div>
                                                            <div>Followers</div>
                                                        </div>
                                                        <div className="bg-purple-100 dark:bg-purple-500/10 p-2 rounded-lg text-center">
                                                            <div className="font-bold text-purple-600 dark:text-purple-400">+{inf.boost || 0}%</div>
                                                            <div>Boost</div>
                                                        </div>
                                                    </div>

                                                    {!inf.available && !isSelected && (
                                                        <div className="absolute inset-0 bg-gray-100/10 dark:bg-black/50 backdrop-blur-[1px] rounded-2xl flex items-center justify-center">
                                                            <div className="bg-black text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-widest">Sold Out</div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Panel: Roster Summary */}
                    <div className="lg:col-span-1">
                        <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl sticky top-24">
                            <div className="p-6 border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5">
                                <h3 className="font-black text-xl flex justify-between items-center">
                                    <span>Squad Roster</span>
                                    <span className={`text-sm px-3 py-1 rounded-full ${isFull ? 'bg-green-500 text-white' : 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400'}`}>
                                        {squadSize}/{maxSize}
                                    </span>
                                </h3>
                            </div>

                            <div className="p-4 max-h-[500px] overflow-y-auto custom-scrollbar space-y-2">
                                {currentRoster.length === 0 && (
                                    <div className="text-center py-8 text-gray-400 text-sm">
                                        No players drafted yet.
                                    </div>
                                )}

                                {currentRoster.map((p) => {
                                    const isInfluencer = currentInfluencers.some(i => i.handle === p.username);
                                    return (
                                        <div key={p.id} className="group flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition-colors border border-transparent hover:border-gray-200 dark:hover:border-white/10">
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-white/10 shrink-0 overflow-hidden ring-2 ring-white/10">
                                                    <img src={p.avatar} className="w-full h-full object-cover" alt="" />
                                                </div>
                                                <div className="truncate">
                                                    <div className="font-bold text-sm truncate flex items-center gap-1">
                                                        {p.username}
                                                        {isInfluencer && <Zap className="w-3 h-3 text-purple-500 fill-purple-500" />}
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    removePlayer(p.id, currentSport);
                                                    if (isInfluencer) removeInfluencer(p.username, currentSport);
                                                }}
                                                className="w-6 h-6 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 hover:bg-red-500 hover:text-white transition-all transform hover:scale-110"
                                            >
                                                <span className="text-xs">✕</span>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="p-6 border-t border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5">
                                {/* Cost Summary */}
                                <div className="space-y-2 mb-4 text-sm">
                                    <div className="flex justify-between text-gray-500">
                                        <span>Registration Fee</span>
                                        <span>$1.00</span>
                                    </div>
                                    <div className="flex justify-between text-gray-500">
                                        <span>Influencers ({currentInfluencers.length})</span>
                                        <span>${currentInfluencers.reduce((s, i) => s + i.price, 0).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between font-black text-lg pt-2 border-t border-gray-200 dark:border-white/10">
                                        <span>Total</span>
                                        <span>${(1.0 + currentInfluencers.reduce((s, i) => s + i.price, 0)).toFixed(2)}</span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => {
                                        if (!isFull) {
                                            toast.error(`You need ${maxSize - squadSize} more players!`);
                                            return;
                                        }
                                        router.push("/create/formation");
                                    }}
                                    disabled={!isFull}
                                    className={`w-full py-4 rounded-xl font-black shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]
                            ${isFull
                                            ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-blue-500/30'
                                            : 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
                                        }
                        `}
                                >
                                    {isFull ? "Confirm Roster & Continue" : `Draft ${maxSize - squadSize} More`}
                                </button>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </main>
    );
}
