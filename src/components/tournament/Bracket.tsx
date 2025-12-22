import { TournamentMatch, TournamentRound } from "@/types/tournament";
import Link from "next/link";

interface BracketProps {
    rounds: TournamentRound[];
    onStartMatch: (matchId: string) => void;
    onCheckWinner?: (matchId: string) => void;
    currentUserId?: string;
}

export default function Bracket({ rounds, onStartMatch, onCheckWinner, currentUserId }: BracketProps) {
    return (
        <div className="flex overflow-x-auto space-x-12 p-8 min-h-[400px]">
            {rounds.map((round, rIndex) => (
                <div key={round.id} className="flex flex-col justify-around min-w-[250px]">
                    <h3 className="text-center font-bold text-gray-500 dark:text-gray-400 mb-6 uppercase tracking-wider text-sm">
                        {round.name}
                    </h3>
                    <div className="flex flex-col justify-around flex-grow space-y-8">
                        {round.matches.map((match) => (
                            <div key={match.id} className="relative">
                                {/* Match Card */}
                                <div className={`
                                    p-4 rounded-xl border transition-all
                                    ${match.status === 'IN_PROGRESS'
                                        ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-500 shadow-blue-500/20 shadow-lg'
                                        : 'bg-white dark:bg-[#13152A] border-gray-200 dark:border-white/5'}
                                `}>
                                    {/* Player 1 */}
                                    <div className={`flex justify-between items-center mb-2 pb-2 border-b border-gray-100 dark:border-white/5 ${match.winner === match.player1?.address ? 'text-green-500 font-bold' : ''
                                        }`}>
                                        <span className="truncate max-w-[120px] text-sm">
                                            {match.player1?.twitterHandle || match.player1?.address.slice(0, 6) || 'TBD'}
                                        </span>
                                        {match.winner === match.player1?.address && <span>👑</span>}
                                    </div>

                                    {/* Player 2 */}
                                    <div className={`flex justify-between items-center ${match.winner === match.player2?.address ? 'text-green-500 font-bold' : ''
                                        }`}>
                                        <span className="truncate max-w-[120px] text-sm">
                                            {match.player2?.twitterHandle || match.player2?.address.slice(0, 6) || 'TBD'}
                                        </span>
                                        {match.winner === match.player2?.address && <span>👑</span>}
                                    </div>

                                    {/* Actions */}
                                    <div className="mt-3 pt-2 border-t border-gray-100 dark:border-white/5 text-center space-y-2">
                                        {match.status === 'PENDING' && match.player1 && match.player2 && (
                                            <button
                                                onClick={() => onStartMatch(match.id)}
                                                className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-full w-full"
                                            >
                                                Start Match
                                            </button>
                                        )}
                                        {match.status === 'IN_PROGRESS' && match.battleId && (
                                            <>
                                                <Link href={`/battle/${match.battleId}`}>
                                                    <button className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded-full w-full mb-1">
                                                        View Battle
                                                    </button>
                                                </Link>
                                                {onCheckWinner && (
                                                    <button
                                                        onClick={() => onCheckWinner(match.id)}
                                                        className="text-xs bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 text-gray-700 dark:text-gray-300 px-3 py-1 rounded-full w-full"
                                                    >
                                                        Check Result
                                                    </button>
                                                )}
                                            </>
                                        )}
                                        {match.status === 'COMPLETED' && (
                                            <span className="text-xs text-green-500 font-medium">Completed</span>
                                        )}
                                        {(match.status === 'PENDING' || match.status === 'SCHEDULED') && (!match.player1 || !match.player2) && (
                                            <span className="text-xs text-gray-400">Waiting for opponents...</span>
                                        )}
                                    </div>
                                </div>

                                {/* Connector Lines (Visual Only - simplified) */}
                                {rIndex < rounds.length - 1 && (
                                    <div className="absolute top-1/2 right-[-24px] w-6 h-[1px] bg-gray-300 dark:bg-white/10" />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
