
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Swords, Link as LinkIcon, Share2, LogIn } from 'lucide-react';
import { toast } from 'react-hot-toast';
import Navbar from '@/components/Navbar';
import { usePrivy } from '@privy-io/react-auth';
import { getUserProfile } from '@/lib/backendApi';

const CreateBattle = () => {
    const router = useRouter();
    const { address } = useAccount();
    const { user, linkTwitter, login, ready } = usePrivy();

    const [selectedSport, setSelectedSport] = useState<string | null>('chess');
    const [isLoading, setIsLoading] = useState(false);
    const [createdBattleId, setCreatedBattleId] = useState<string | null>(null);
    const [dbUser, setDbUser] = useState<any>(null);
    const [mounted, setMounted] = useState(false);

    React.useEffect(() => {
        setMounted(true);
    }, []);

    // Fetch Backend User Profile
    React.useEffect(() => {
        if (router.query.game) {
            setSelectedSport(router.query.game as string);
        }
        if (router.query.opponent) {
            setOpponent(router.query.opponent as string);
        }

        if (address && ready) {
            getUserProfile(address).then(profile => {
                if (profile && profile.user) {
                    setDbUser(profile.user);
                } else {
                    setDbUser(null);
                }
            }).catch(console.error);
        }
    }, [address, ready, user, router.query]); // Re-fetch if Privy user updates (e.g. after linking)

    // Derived Identity State
    const hasTwitter = !!(dbUser?.x_handle || dbUser?.farcaster_id || user?.twitter?.username); // Allow Privy fallthrough if backend sync is pending
    const myUsername = dbUser?.username || dbUser?.x_handle || dbUser?.farcaster_id || user?.twitter?.username || 'Unknown';
    // Prioritize backend data but allow fallback to Privy PFP logic
    const myAvatar = user?.twitter?.profilePictureUrl || (dbUser?.x_handle ? `https://unavatar.io/twitter/${dbUser.x_handle}` : null) || '';

    // Opponent State
    const [opponent, setOpponent] = useState('');
    const [opponentAvatar, setOpponentAvatar] = useState(''); // Store selected opponent avatar

    const GAMES = [
        { key: "chess", name: "Chess", emoji: "♟️" },
        { key: "ludo", name: "Ludo", emoji: "🎲" },
        { key: "checkers", name: "Checkers", emoji: "🏁" },
    ];

    // Loading State caused by Auth
    if (!ready) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    // Use unavatar.io to fetch profile pictures (generic)
    const getPfp = (username: string, avatar?: string) => {
        if (avatar && avatar.length > 0) return avatar;
        // Clean username for manual entry (remove @)
        const clean = username ? username.replace(/^@+/, '').trim() : '';
        if (!clean) return 'https://unavatar.io/placeholder';
        return `https://unavatar.io/twitter/${clean}`;
    };

    const handleCreate = async () => {
        if (!address) {
            toast.error("Please connect wallet first");
            return;
        }

        // Strict X Check
        // Strict X Check
        if (!hasTwitter) {
            toast.error("Please link your X account to create battles");
            return;
        }

        // Use robust values derived from DB or Privy
        const creatorUsername = myUsername;
        const creatorAvatar = myAvatar || getPfp(myUsername);

        setIsLoading(true);
        try {
            // Import dynamically to avoid SSR issues or just use standard import if safe
            const { createBattle } = await import('@/lib/backendApi');

            const data = await createBattle({
                creator_wallet: address,
                creator_username: creatorUsername,
                opponent_username: opponent ? opponent.replace('@', '').trim() : undefined,
                game_type: selectedSport || 'chess',
                creator_avatar: creatorAvatar,
                opponent_avatar: opponent ? getPfp(opponent, opponentAvatar) : undefined
            });

            if (data.error) throw new Error(data.error);

            console.log("Create Battle Response Data:", data); // DEBUG

            const battleId = data.battle?.id || data.id || data._id || data.battle_id;

            if (!battleId) {
                console.error("Missing ID in response:", data);
                throw new Error("Invalid response from server: " + JSON.stringify(data));
            }

            setCreatedBattleId(battleId);
            toast.success("Battle Created! Share the link or play now.");

        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Failed to create battle");
        } finally {
            setIsLoading(false);
        }
    };

    const copyLink = () => {
        if (createdBattleId) {
            const url = `${window.location.origin}/battle/${createdBattleId}`;
            navigator.clipboard.writeText(url);
            toast.success("Link Copied!");
        }
    };

    const shareOnX = () => {
        if (createdBattleId && opponent) {
            const url = `${window.location.origin}/battle/${createdBattleId}`;
            const text = `I challenge @${opponent.replace('@', '')} to a 1v1 battle on Base Sport Fantasy! 🏟️⚔️ \n\nAccept now: ${url}`;
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
        }
    };

    // -- UI STATES --

    // 1. Not Connected
    if (!address) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white flex flex-col items-center justify-center p-6">
                <Navbar />
                <div className="text-center bg-white dark:bg-[#13152A] p-10 rounded-3xl border border-gray-200 dark:border-white/10 shadow-2xl max-w-md w-full">
                    <div className="w-20 h-20 bg-blue-600/10 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
                        <LogIn size={40} />
                    </div>
                    <h2 className="text-2xl font-black mb-4">Connect Wallet</h2>
                    <p className="text-gray-500 mb-8">You need to connect your wallet to enter the arena.</p>
                    <button onClick={() => login()} className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500 transition-colors">
                        Connect Now
                    </button>
                </div>
            </div>
        )
    }

    // 2. Connected but No X (Twitter)
    // Logic moved to top derived state 'hasTwitter'



    // Connected & Verified - Use derived state from top

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-200">
            <Head>
                <title>Create Battle | Base Sport Fantasy</title>
            </Head>
            <Navbar />

            <main className="container mx-auto px-4 py-8 max-w-2xl">
                <div className="flex items-center gap-4 mb-8">
                    <button onClick={() => router.push('/battle')} className="p-2 bg-gray-200 dark:bg-white/10 rounded-full hover:bg-gray-300 dark:hover:bg-white/20 transition-colors">
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black flex items-center gap-2 uppercase italic tracking-tighter">
                            <Swords className="text-red-500" /> Create Challenge
                        </h1>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">or <Link href="/tournaments" className="text-blue-500 hover:underline">join tournaments</Link></p>
                    </div>
                </div>

                {!createdBattleId ? (
                    <div className="space-y-8 animate-fadeIn">

                        {/* 1. User Inputs */}
                        <div className="flex justify-between items-center gap-4">
                            {/* You (Locked) */}
                            {hasTwitter ? (
                                <div className="flex-1 flex flex-col items-center opacity-80 cursor-not-allowed" title="Your Identity (Locked)">
                                    <div className="w-20 h-20 bg-blue-600 rounded-full mb-3 overflow-hidden border-4 border-blue-400 shadow-lg relative">
                                        <img
                                            src={myAvatar}
                                            alt="You"
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).src = 'https://unavatar.io/placeholder';
                                            }}
                                        />
                                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                                            <div className="bg-white/20 backdrop-blur p-1 rounded-full">
                                                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="w-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-3 text-center text-sm font-bold text-gray-500">
                                        @{myUsername}
                                    </div>
                                </div>
                            ) : (
                                <button
                                    onClick={linkTwitter}
                                    className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-900/10 rounded-2xl p-4 h-full min-h-[160px] cursor-pointer hover:bg-red-100 dark:hover:bg-red-900/20 transition-all group w-full"
                                >
                                    <div className="w-12 h-12 bg-white dark:bg-white/10 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-sm">
                                        <LinkIcon size={20} className="text-red-500" />
                                    </div>
                                    <div className="text-xs font-black text-gray-700 dark:text-gray-200 uppercase tracking-wider mb-1">Connect Identity</div>
                                    <div className="text-[10px] text-red-500 font-bold bg-white/50 dark:bg-black/20 px-2 py-1 rounded-full">REQUIRED TO BATTLE</div>
                                    <div className="mt-2 text-[10px] text-gray-400 max-w-[120px] leading-tight">
                                        {mounted && user?.twitter ? 'Twitter Detected (Click to refresh)' : 'Linked Twitter/X Account needed'}
                                    </div>
                                </button>
                            )}

                            <div className="text-3xl font-black text-red-500 italic pb-8">VS</div>

                            {/* Opponent */}
                            <div className="flex-1 flex flex-col items-center relative">
                                <div className="w-20 h-20 bg-red-600 rounded-full mb-3 overflow-hidden border-4 border-red-400 shadow-lg relative">
                                    <img
                                        src={getPfp(opponent, opponentAvatar)}
                                        alt="Opponent"
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            (e.target as HTMLImageElement).src = 'https://unavatar.io/placeholder';
                                        }}
                                    />
                                </div>
                                <input
                                    type="text"
                                    value={opponent}
                                    onChange={(e) => {
                                        setOpponent(e.target.value);
                                        setOpponentAvatar(''); // Reset on manual type
                                    }}
                                    placeholder="Opponent Handle (Optional)"
                                    className="w-full bg-white dark:bg-black/30 border border-gray-300 dark:border-white/10 rounded-xl p-3 text-center text-sm font-bold focus:border-red-500 outline-none transition-colors text-gray-900 dark:text-white"
                                />
                            </div>
                        </div>

                        {/* 2. Game Selection */}
                        <div className="bg-white dark:bg-[#13152A] p-6 rounded-3xl border border-gray-200 dark:border-white/10 shadow-xl dark:shadow-none">
                            <label className="block text-gray-500 dark:text-gray-400 text-sm font-bold mb-4 uppercase tracking-wider">Select Game</label>
                            <div className="grid grid-cols-3 gap-3">
                                {GAMES.map(game => (
                                    <button
                                        key={game.key}
                                        onClick={() => setSelectedSport(game.key)}
                                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${selectedSport === game.key
                                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 transform scale-105'
                                            : 'border-transparent bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-400'
                                            }`}
                                    >
                                        <span className="text-2xl">{game.emoji}</span>
                                        <span className="font-bold text-[10px] uppercase text-center">{game.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Action */}
                        <button
                            onClick={handleCreate}
                            disabled={isLoading}
                            className="w-full py-4 bg-gradient-to-r from-red-600 to-orange-600 rounded-2xl font-black text-xl text-white shadow-lg hover:shadow-orange-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-2"
                        >
                            {isLoading ? 'INITIATING...' : <>CREATE BATTLE (5 XP) <Swords size={20} /></>}
                        </button>
                    </div>
                ) : (
                    <div className="text-center py-10 animate-fadeIn bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 p-8 shadow-2xl">
                        <div className="w-24 h-24 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-green-500/20">
                            <LinkIcon className="w-10 h-10 text-green-500" />
                        </div>
                        <h2 className="text-3xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-green-600 to-emerald-600 dark:from-green-400 dark:to-emerald-500">CHALLENGE READY</h2>
                        <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-xs mx-auto">
                            Send this link to <span className="font-bold text-gray-900 dark:text-white">{opponent || 'your opponent'}</span> to start the battle.
                        </p>

                        <div className="bg-gray-100 dark:bg-black/50 p-4 rounded-xl border border-gray-200 dark:border-white/10 flex items-center justify-between gap-4 mb-6 group hover:border-blue-500/50 transition-colors">
                            <code className="text-sm text-blue-600 dark:text-blue-400 truncate flex-1 font-mono">
                                {`${window.location.origin}/battle/${createdBattleId}`}
                            </code>
                            <button
                                onClick={copyLink}
                                className="px-4 py-2 bg-blue-600 rounded-lg font-bold text-xs hover:bg-blue-500 shadow-lg text-white transition-colors"
                            >
                                COPY
                            </button>
                        </div>

                        {opponent && (
                            <button
                                onClick={shareOnX}
                                className="w-full py-3 bg-black text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-gray-900 transition-colors mb-4"
                            >
                                <Share2 size={18} /> Challenge on X
                            </button>
                        )}

                        <div className="flex gap-4">
                            <button
                                onClick={() => router.push(`/battle/${createdBattleId}`)}
                                className="flex-1 py-3 text-gray-900 dark:text-white border border-gray-200 dark:border-white/20 rounded-xl font-bold hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                            >
                                Go to Lobby
                            </button>
                            <button
                                onClick={() => router.push(`/game/${selectedSport}?battleId=${createdBattleId}&mode=pvp`)}
                                className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500 shadow-lg transition-colors animate-pulse"
                            >
                                Play Now 🚀
                            </button>
                        </div>
                        <div className="mt-4">
                            <button
                                onClick={() => { setCreatedBattleId(null); setOpponent(''); setOpponentAvatar(''); }}
                                className="w-full py-3 text-gray-500 hover:text-gray-900 dark:hover:text-white text-sm font-bold transition-colors"
                            >
                                Create Another Battle
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

export default CreateBattle;
