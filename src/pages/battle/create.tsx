import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Swords, Link as LinkIcon, AlertCircle } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { createBattle } from '@/lib/backendApi';

const CreateBattle = () => {
    const router = useRouter();
    const { address } = useAccount();

    const [myUsername, setMyUsername] = useState(''); // User A
    const [opponent, setOpponent] = useState(''); // User B
    const [selectedGame, setSelectedGame] = useState('word_connect');
    const [isLoading, setIsLoading] = useState(false);
    const [createdBattle, setCreatedBattle] = useState<{ invite_link: string } | null>(null);

    const GAMES = [
        { id: 'word-connect', name: 'Word Connect', desc: 'Connect letters, form words.' },
        { id: 'fill-box', name: 'Fill the Box', desc: 'Sports trivia speed run.' },
        { id: 'obstacle', name: 'Obstacles', desc: 'Survival reaction test.' },
    ];

    // Use unavatar.io to fetch Twitter/X profile pictures
    const getPfp = (username: string) => `https://unavatar.io/twitter/${username || 'placeholder'}`;

    const handleCreate = async () => {
        if (!address) {
            toast.error("Please connect wallet first");
            return;
        }
        if (!myUsername) {
            toast.error("Please enter your username");
            return;
        }
        if (!opponent) {
            toast.error("Please enter opponent username or wallet");
            return;
        }

        setIsLoading(true);
        try {
            const isWallet = /^0x[a-fA-F0-9]{40}$/.test(opponent);

            const result = await createBattle({
                creator_wallet: address,
                // Pass usernames explicitly for display
                creator_username: myUsername,
                opponent_username: opponent,
                // Only lock the battle to a wallet if a valid address was entered
                opponent_wallet: isWallet ? opponent : undefined,
                game_type: selectedGame
            });
            setCreatedBattle(result);
            toast.success(isWallet ? "Battle Locked to Opponent!" : "Battle Created (Open Invite)!");

            // Delay redirect so user can copy link
            toast("Redirecting to game in 6 seconds...", { icon: '⏳', duration: 6000 });
            setTimeout(() => {
                router.push(`/game/${selectedGame}?battleId=${result.battle_id}&mode=pvp`);
            }, 6000);

        } catch (error) {
            console.error(error);
            toast.error("Failed to create battle");
        } finally {
            setIsLoading(false);
        }
    };

    const copyLink = () => {
        if (createdBattle) {
            const url = window.location.origin + createdBattle.invite_link;
            navigator.clipboard.writeText(url);
            toast.success("Link Copied!");
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 text-white p-6 font-sans">
            <Head>
                <title>Battle Royale | Arcade</title>
            </Head>
            <Toaster />

            <div className="max-w-md mx-auto">
                <div className="flex items-center gap-4 mb-8">
                    <button onClick={() => router.push('/game')} className="p-2 bg-white/10 rounded-full hover:bg-white/20">
                        <ArrowLeft />
                    </button>
                    <h1 className="text-2xl font-black flex items-center gap-2">
                        <Swords className="text-red-500" /> BATTLE ROYALE
                    </h1>
                </div>

                {!createdBattle ? (
                    <div className="space-y-8 animate-fade-in">

                        {/* 1. User Profile Inputs */}
                        <div className="flex justify-between items-center gap-4">
                            {/* You */}
                            <div className="flex-1 flex flex-col items-center">
                                <div className="w-20 h-20 bg-blue-600 rounded-full mb-3 overflow-hidden border-2 border-blue-400 shadow-lg">
                                    <img src={getPfp(myUsername || address || 'me')} alt="You" />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Your X Handle"
                                    value={myUsername}
                                    onChange={(e) => setMyUsername(e.target.value)}
                                    className="w-full bg-black/30 border border-white/10 rounded-lg p-2 text-center text-sm focus:border-blue-500 outline-none"
                                />
                            </div>

                            <div className="text-2xl font-black text-red-500 italic">VS</div>

                            {/* Opponent */}
                            <div className="flex-1 flex flex-col items-center">
                                <div className="w-20 h-20 bg-red-600 rounded-full mb-3 overflow-hidden border-2 border-red-400 shadow-lg">
                                    <img src={getPfp(opponent)} alt="Opponent" />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Opponent Handle"
                                    value={opponent}
                                    onChange={(e) => setOpponent(e.target.value)}
                                    className="w-full bg-black/30 border border-white/10 rounded-lg p-2 text-center text-sm focus:border-red-500 outline-none"
                                />
                            </div>
                        </div>

                        {/* 2. Game Selection */}
                        <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
                            <label className="block text-gray-400 text-sm font-bold mb-4 uppercase tracking-wider">Select Arena</label>
                            <div className="space-y-3">
                                {GAMES.map(game => (
                                    <div
                                        key={game.id}
                                        onClick={() => setSelectedGame(game.id)}
                                        className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${selectedGame === game.id ? 'bg-gradient-to-r from-blue-900/50 to-purple-900/50 border-blue-500 shadow-lg scale-[1.02]' : 'bg-black/20 border-white/5 hover:bg-white/5'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-lg ${selectedGame === game.id ? 'bg-blue-500 text-white' : 'bg-white/10 text-gray-400'}`}>
                                                {game.id === 'word_connect' ? '🔤' : game.id === 'fill_box' ? '⌨️' : '🏃'}
                                            </div>
                                            <div>
                                                <div className="font-bold">{game.name}</div>
                                                <div className="text-xs text-gray-400">{game.desc}</div>
                                            </div>
                                        </div>
                                        {selectedGame === game.id && <div className="w-3 h-3 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]"></div>}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Action */}
                        <button
                            onClick={handleCreate}
                            disabled={isLoading}
                            className="w-full py-4 bg-gradient-to-r from-red-600 to-orange-600 rounded-2xl font-black text-xl shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isLoading ? 'INITIATING...' : <>FIGHT! <Swords size={20} /></>}
                        </button>
                    </div>
                ) : (
                    <div className="text-center py-10 animate-fade-in bg-white/5 rounded-3xl border border-white/10 p-8">
                        <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-green-500/30">
                            <LinkIcon className="w-10 h-10 text-green-400" />
                        </div>
                        <h2 className="text-3xl font-black mb-2 bg-clip-text text-transparent bg-gradient-to-r from-green-400 to-emerald-600">CHALLENGE READY</h2>
                        <p className="text-gray-400 mb-8 max-w-xs mx-auto">Send this link to <span className="text-white font-bold">{opponent}</span> to start the battle.</p>

                        <div className="bg-black/50 p-4 rounded-xl border border-white/10 flex items-center justify-between gap-4 mb-8 group hover:border-blue-500/50 transition-colors">
                            <code className="text-sm text-blue-400 truncate flex-1 font-mono">
                                {window.location.origin + createdBattle.invite_link}
                            </code>
                            <button
                                onClick={copyLink}
                                className="px-4 py-2 bg-blue-600 rounded-lg font-bold text-xs hover:bg-blue-500 shadow-lg text-white"
                            >
                                COPY
                            </button>
                        </div>

                        <button
                            onClick={() => { setCreatedBattle(null); setOpponent(''); }}
                            className="text-gray-500 hover:text-white text-sm font-bold tracking-wide"
                        >
                            CREATE NEW BATTLE
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CreateBattle;
