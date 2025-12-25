import { Dialog, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { X } from 'lucide-react';

type SquadData = {
    id: string;
    sport: string;
    formation: string;
    roster: any[];
    squadName: string;
    squadStrength?: number;
    votes?: number;
    owner_username?: string;
    arcade_score?: number;
    score?: number;
};

interface SquadDetailModalProps {
    isOpen: boolean;
    onClose: () => void;
    squad: SquadData | null;
}

export default function SquadDetailModal({ isOpen, onClose, squad }: SquadDetailModalProps) {
    if (!squad) return null;

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
                </Transition.Child>

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4 text-center">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-300"
                            enterFrom="opacity-0 scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="ease-in duration-200"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 scale-95"
                        >
                            <Dialog.Panel className="w-[95%] md:w-full max-w-2xl transform overflow-hidden rounded-3xl bg-white dark:bg-[#13152A] p-6 text-left align-middle shadow-xl transition-all border border-gray-200 dark:border-white/10 relative max-h-[90dvh] overflow-y-auto">

                                <button
                                    onClick={onClose}
                                    className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                                >
                                    <X className="w-6 h-6 text-gray-500 dark:text-white" />
                                </button>

                                <Dialog.Title as="h3" className="text-2xl font-black text-gray-900 dark:text-white mb-1">
                                    {squad.squadName}
                                </Dialog.Title>
                                <div className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-6 uppercase tracking-wider flex items-center gap-2">
                                    {squad.owner_username && (
                                        <>
                                            <span>Manager: @{squad.owner_username}</span>
                                            <span>•</span>
                                        </>
                                    )}
                                    <span>{squad.formation}</span>
                                </div>

                                {/* Field View (Simple Representation) */}
                                <div className="bg-green-600/20 rounded-2xl p-6 mb-6 relative overflow-hidden min-h-[300px] border border-green-500/30 flex items-center justify-center">
                                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>

                                    {/* Formation Visualization - Grid Layout */}
                                    <div className="grid grid-cols-4 gap-4 w-full relative z-10">
                                        {squad.roster.map((player) => (
                                            <div key={player.id} className="flex flex-col items-center">
                                                <div className="w-12 h-12 rounded-full border-2 border-white bg-gray-800 overflow-hidden mb-1 shadow-lg">
                                                    <img src={player.image || player.avatar || `https://unavatar.io/${player.username}`} className="w-full h-full object-cover" alt={player.name} />
                                                </div>
                                                <span className="text-[10px] font-bold text-white bg-black/50 px-2 py-0.5 rounded-full truncate max-w-[80px] text-center">{player.name || player.username}</span>
                                                <span className="text-[9px] font-bold text-yellow-400">{player.position}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Multiplier Box */}
                                <div className="bg-[#13152A] rounded-2xl p-4 mb-4 border border-pink-500/50 shadow-[0_0_15px_rgba(236,72,153,0.2)] flex justify-between items-center">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-2xl bg-pink-500/10 flex items-center justify-center border border-pink-500/20">
                                            <span className="text-2xl">🏆</span>
                                        </div>
                                        <div>
                                            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Multiplier</div>
                                            <div className="text-3xl font-black text-pink-500">
                                                {squad.arcade_score ? (1 + (squad.arcade_score / 100000)).toFixed(1) : '1.0'}x
                                            </div>
                                        </div>
                                    </div>

                                    <div className="text-right">
                                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Best Score</div>
                                        <div className="text-2xl font-black text-white">{squad.arcade_score || 0}</div>
                                    </div>
                                </div>

                                <div className="flex gap-4">
                                    <div className="flex-1 bg-gray-100 dark:bg-white/5 rounded-xl p-4 text-center">
                                        <div className="text-xs font-bold text-gray-500 uppercase">Votes</div>
                                        <div className="text-2xl font-black text-gray-900 dark:text-white">{squad.votes || 0}</div>
                                    </div>
                                    <div className="flex-1 bg-gray-100 dark:bg-white/5 rounded-xl p-4 text-center">
                                        <div className="text-xs font-bold text-gray-500 uppercase">Total Score</div>
                                        <div className="text-2xl font-black text-blue-500">{squad.score || 0}</div>
                                    </div>
                                </div>

                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    );
}
