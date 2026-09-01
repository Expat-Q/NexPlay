import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import SocialTaskRow from './SocialTaskRow';
import { useAccount } from 'wagmi';
import PlayerGrid from './PlayerGrid';
import TournamentBracket from './TournamentBracket';

type Tournament = {
    _id: string;
    name: string;
    description: string;
    socialTasks: any[];
    status: string;
    currentPlayers: number;
    maxPlayers: number;
    participants?: any[];
    matches?: any[];
    winner_wallet?: string;
};

interface TournamentModalProps {
    tournament: Tournament;
    isOpen: boolean;
    onClose: () => void;
    onJoinSuccess: () => void;
}

import { usePrivy } from '@privy-io/react-auth';
import { fetchJson } from '@/lib/api';

export default function TournamentModal({ tournament, isOpen, onClose, onJoinSuccess }: TournamentModalProps) {
    const { address } = useAccount();
    const { user, linkTwitter, linkFarcaster } = usePrivy();
    const [verifiedTasks, setVerifiedTasks] = useState<Record<string, boolean>>({});
    const [joining, setJoining] = useState(false);

    // Social Identity Logic
    const twitter = user?.twitter;
    const farcaster = user?.farcaster;

    // Prefer Farcaster, fallback to Twitter
    const socialHandle = farcaster?.username || twitter?.username || farcaster?.fid || twitter?.subject;
    const socialPfp = farcaster?.pfp || twitter?.profilePictureUrl || "https://abs.twimg.com/sticky/default_profile_images/default_profile_400x400.png";
    const hasSocial = !!socialHandle;

    // Check if user is already a participant
    const isParticipant = tournament.participants?.some(
        (p: any) => p.wallet?.toLowerCase() === address?.toLowerCase()
    );

    // Reset when modal opens
    useEffect(() => {
        if (isOpen) {
            setVerifiedTasks({});
            setJoining(false);
        }
    }, [isOpen, tournament]);

    if (!isOpen) return null;

    const handleVerify = async (taskId: string) => {
        // Optimistic Verify API Call
        try {
            await fetchJson('/api/tournaments/verify_task', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tournamentId: tournament._id,
                    taskId,
                    userWallet: address
                })
            });

            setVerifiedTasks(prev => ({ ...prev, [taskId]: true }));
        } catch (e) {
            console.error(e);
        }
    };

    // Tasks are complete if all required are verified
    // AND Social Identity is linked
    const allTasksCompleted = hasSocial && (tournament.socialTasks || []).every(t => !t.isRequired || verifiedTasks[t.id]);

    const handleJoin = async () => {
        if (!address) {
            toast.error("Connect wallet to join!");
            return;
        }
        if (!socialHandle) {
            toast.error("Link social account to join!");
            return;
        }
        if (!allTasksCompleted) {
            toast.error("Complete required tasks first!");
            return;
        }

        setJoining(true);
        try {
            const data = await fetchJson<any>('/api/tournaments/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tournamentId: tournament._id,
                    userWallet: address,
                    username: socialHandle, // STRICT IDENTITY
                    avatar: socialPfp       // STRICT AVATAR
                })
            });

            if (data?.success || data?.participant) {
                toast.success("Joined Tournament! 🏆");
                onJoinSuccess();
                onClose();
            } else {
                toast.error(data?.error || "Failed to join");
            }
        } catch (e: any) {
            toast.error(e?.message || "Failed to join tournament");
            console.error(e);
        } finally {
            setJoining(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
            <div className={`bg-[#13152A] w-full ${tournament.status === 'LIVE' || tournament.status === 'COMPLETED' ? 'max-w-4xl' : 'max-w-lg'} rounded-3xl border border-white/10 shadow-2xl overflow-hidden relative max-h-[90vh] overflow-y-auto transition-all`}>
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white z-10 bg-black/50 rounded-full p-2"
                >
                    ✕
                </button>

                {/* Header */}
                <div className="p-8 pb-4 relative">
                    <h2 className="text-3xl font-black text-white mb-2">{tournament.name}</h2>
                    <p className="text-gray-400 text-sm leading-relaxed">{tournament.description || "Join the arena and compete for glory."}</p>
                </div>

                <div className="px-8 py-4">
                    {/* View Switcher: Live Bracket vs Lobby vs Tasks */}
                    {tournament.status === 'LIVE' || tournament.status === 'COMPLETED' ? (
                        <div className="mb-6">

                            {/* Winner Card Overlay */}
                            {tournament.status === 'COMPLETED' && (
                                <div className="mb-8 p-6 bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden group">
                                    <div className="absolute inset-0 bg-yellow-500/5 group-hover:bg-yellow-500/10 transition-colors"></div>
                                    <div className="relative z-10 animate-bounce mb-2 text-4xl">👑</div>
                                    <h3 className="relative z-10 text-yellow-400 font-bold uppercase tracking-[0.3em] text-xs mb-2">Tournament Champion</h3>
                                    {(() => {
                                        const winner = tournament.participants?.find((p: any) => p.wallet === tournament.winner_wallet);
                                        return (
                                            <>
                                                <div className="relative z-10 text-3xl md:text-4xl font-black text-white mb-2 filter drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]">
                                                    {winner?.username || "Unknown Winner"}
                                                </div>
                                                <div className="relative z-10 flex items-center gap-2 text-yellow-200/60 text-xs font-mono">
                                                    <span>{tournament.winner_wallet?.slice(0, 6)}...{tournament.winner_wallet?.slice(-4)}</span>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            )}

                            <div>
                                <h3 className="text-xs font-bold text-green-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <span className={`w-2 h-2 bg-green-500 rounded-full ${tournament.status === 'LIVE' ? 'animate-pulse' : ''}`}></span>
                                    {tournament.status === 'LIVE' ? 'Live Bracket' : 'Final Results'}
                                </h3>
                                {/* Bracket handles its own scrolling now */}
                                <TournamentBracket matches={tournament.matches || []} />
                            </div>
                        </div>
                    ) : isParticipant || tournament.status === 'LOCKED' ? (
                        <div className="mb-6">
                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Lobby</h3>
                            <PlayerGrid
                                participants={tournament.participants || []}
                                maxPlayers={tournament.maxPlayers}
                            />
                            {tournament.status === 'LOCKED' && !isParticipant && (
                                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-200 text-center rounded-xl text-sm font-bold">
                                    ⛔ Tournament is Locked / Full
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="mb-4">
                            {!hasSocial ? (
                                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-center">
                                    <h3 className="text-red-400 font-bold mb-2">⚠️ Identity Verification Required</h3>
                                    <p className="text-xs text-gray-400 mb-4">You must link a social account to verify your identity. Your username and avatar will be pulled from this account.</p>
                                    <div className="flex gap-2 justify-center">
                                        <button
                                            onClick={linkTwitter}
                                            className="px-4 py-2 bg-[#1DA1F2]/20 text-[#1DA1F2] border border-[#1DA1F2]/50 hover:bg-[#1DA1F2]/30 rounded-lg font-bold text-xs flex items-center gap-2"
                                        >
                                            Link Twitter / X
                                        </button>
                                        <button
                                            onClick={linkFarcaster}
                                            className="px-4 py-2 bg-[#855DCD]/20 text-[#855DCD] border border-[#855DCD]/50 hover:bg-[#855DCD]/30 rounded-lg font-bold text-xs flex items-center gap-2"
                                        >
                                            Link Farcaster
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Entry Tasks</h3>
                                    <div className="space-y-3">
                                        {tournament.socialTasks && tournament.socialTasks.length > 0 ? (
                                            tournament.socialTasks.map((task) => (
                                                <SocialTaskRow
                                                    key={task.id}
                                                    task={task}
                                                    isVerified={!!verifiedTasks[task.id]}
                                                    onVerify={handleVerify}
                                                />
                                            ))
                                        ) : (
                                            <div className="text-gray-500 text-sm italic">No tasks required. Free entry.</div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-white/5 rounded-xl p-3 text-center border border-white/5">
                            <div className="text-xs text-gray-500 uppercase font-bold">Status</div>
                            <div className="text-white font-bold">{tournament.status}</div>
                        </div>
                        <div className="bg-white/5 rounded-xl p-3 text-center border border-white/5">
                            <div className="text-xs text-gray-500 uppercase font-bold">Spots</div>
                            <div className={`font-bold ${tournament.currentPlayers >= tournament.maxPlayers ? 'text-red-500' : 'text-green-500'}`}>
                                {tournament.currentPlayers} / {tournament.maxPlayers}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Action Bar */}
                <div className="p-8 pt-0">
                    {(() => {
                        const isLive = tournament.status === 'LIVE';

                        // Check for User's Match
                        const userMatch = isLive && tournament.matches?.find(m =>
                            (m.player1?.wallet?.toLowerCase() === address?.toLowerCase() ||
                                m.player2?.wallet?.toLowerCase() === address?.toLowerCase()) &&
                            !m.winner_wallet
                        );

                        const isPlayer1 = userMatch?.player1?.wallet?.toLowerCase() === address?.toLowerCase();
                        const myScore = isPlayer1 ? userMatch?.player1?.score : userMatch?.player2?.score;
                        const hasPlayed = (myScore || 0) > 0;

                        if (isLive && userMatch) {
                            if (hasPlayed) {
                                return (
                                    <div className="w-full py-4 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 font-bold text-lg rounded-xl flex flex-col items-center justify-center gap-1">
                                        <div className="flex items-center gap-2"><span>⏳</span> Waiting for Opponent</div>
                                        <div className="text-xs font-normal opacity-70">You scored {myScore}. Winner decided soon.</div>
                                    </div>
                                );
                            } else {
                                const opponent = isPlayer1 ? userMatch.player2 : userMatch.player1;
                                return (
                                    <button
                                        onClick={() => {
                                            if (!confirm("Start your official tournament match? You only get one attempt.")) return;
                                            // Redirect to Generic Game with params. Assuming 'word-connect' for MVP.
                                            window.location.href = `/game/chess/play?mode=tournament&tournamentId=${tournament._id}&matchId=${userMatch.id}`;
                                        }}
                                        className="w-full py-4 rounded-xl font-black text-xl uppercase tracking-widest bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:scale-[1.02] shadow-[0_0_20px_rgba(16,185,129,0.4)] animate-pulse"
                                    >
                                        PLAY MATCH vs {opponent.username || 'Opponent'} ⚔️
                                    </button>
                                );
                            }
                        }

                        if (isParticipant) {
                            return (
                                <div className="w-full py-4 bg-green-500/10 border border-green-500/20 text-green-400 font-bold text-lg rounded-xl flex items-center justify-center gap-2">
                                    <span>✓</span> {tournament.status === 'LOCKED' ? 'Waiting for Start' : 'You are in the lobby'}
                                </div>
                            );
                        }

                        return (
                            <button
                                onClick={handleJoin}
                                disabled={joining || !allTasksCompleted || tournament.status !== 'UPCOMING' || tournament.currentPlayers >= tournament.maxPlayers}
                                className={`w-full py-4 rounded-xl font-black text-lg transition-all ${joining
                                    ? 'bg-gray-600 cursor-wait'
                                    : !allTasksCompleted
                                        ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:scale-[1.02] shadow-lg shadow-blue-600/30'
                                    }`}
                            >
                                {joining ? "Joining..." :
                                    tournament.status === 'LOCKED' || tournament.currentPlayers >= tournament.maxPlayers ? "TOURNAMENT FULL" :
                                        !hasSocial ? "Link Identity to Join" :
                                            !allTasksCompleted ? "Complete Tasks to Join" :
                                                "JOIN TOURNAMENT"}
                            </button>
                        );
                    })()}
                    <div className="text-center mt-3 flex items-center justify-center gap-4">
                        <button
                            onClick={() => window.location.href = '/game/chess/play?mode=practice'}
                            className="text-xs text-blue-400 hover:text-blue-300 underline"
                        >
                            Enter Practice Mode 🎯
                        </button>
                        <span className="text-[10px] text-gray-500">|</span>
                        <p className="text-[10px] text-gray-500">By joining, you agree to the rules and conditions.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
