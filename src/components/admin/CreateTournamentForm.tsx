import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Calendar, Users, Trophy, Image as ImageIcon, AlignLeft, Trash2, PlusCircle } from 'lucide-react';

interface CreateTournamentFormProps {
    onSuccess: () => void;
    onCancel: () => void;
}

import { useUIStore } from '@/store/uiStore';

// ... imports

export default function CreateTournamentForm({ onSuccess, onCancel }: CreateTournamentFormProps) {
    const { setBottomNavVisible } = useUIStore();

    React.useEffect(() => {
        setBottomNavVisible(false);
        return () => setBottomNavVisible(true);
    }, [setBottomNavVisible]);

    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        bannerImage: 'https://i.imgur.com/7J6f3jD.jpeg',
        gameType: 'word-connect',
        maxPlayers: 8,
        entryFee: 0,
        prizePool: '100 USDC',
        startTime: '',
        socialTasks: [] as any[] // Add type safety here for better TS support in future
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const res = await fetch('/api/tournaments/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await res.json();

            if (data.success) {
                toast.success("Tournament Created! 🎉");
                onSuccess();
            } else {
                toast.error(data.error || "Failed to create tournament");
            }
        } catch (err) {
            console.error(err);
            toast.error("Network error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/10 w-full max-w-2xl mx-auto max-h-[85vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-white mb-6">Create New Tournament</h2>
            <form onSubmit={handleSubmit} className="space-y-6">

                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Tournament Name</label>
                        <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                            placeholder="e.g. Weekly Showdown"
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Game Type</label>
                        <select
                            name="gameType"
                            value={formData.gameType}
                            onChange={handleChange}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors appearance-none"
                        >
                            <option value="word-connect">Word Connect</option>
                            <option value="fill-box">Fill the Box</option>
                            <option value="obstacle">Obstacle Avoid</option>
                            <option value="chess">Chess</option>
                            <option value="checkers">Checkers</option>
                            <option value="ludo">Ludo</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Description</label>
                    <textarea
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        placeholder="Brief description of the event..."
                        rows={3}
                        className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors resize-none"
                    />
                </div>

                {/* Settings */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2"><Users size={14} className="inline mr-1" /> Max Players</label>
                        <select
                            name="maxPlayers"
                            value={formData.maxPlayers}
                            onChange={handleChange}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                        >
                            <option value={4}>4 Players (2 Rounds)</option>
                            <option value={8}>8 Players (3 Rounds)</option>
                            <option value={16}>16 Players (4 Rounds)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2"><Calendar size={14} className="inline mr-1" /> Start Time</label>
                        <input
                            type="datetime-local"
                            name="startTime"
                            value={formData.startTime}
                            onChange={handleChange}
                            required
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]"
                        />
                    </div>
                </div>

                {/* Rewards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2"><Trophy size={14} className="inline mr-1" /> Prize Pool</label>
                        <input
                            type="text"
                            name="prizePool"
                            value={formData.prizePool}
                            onChange={handleChange}
                            placeholder="e.g. 500 USDC"
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2"><ImageIcon size={14} className="inline mr-1" /> Banner Image URL</label>
                        <input
                            type="text"
                            name="bannerImage"
                            value={formData.bannerImage}
                            onChange={handleChange}
                            placeholder="https://..."
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors text-xs"
                        />
                    </div>
                </div>

                {/* Actions */}
                <div className="border-t border-white/10 pt-6">
                    <h3 className="text-sm font-bold text-gray-400 uppercase mb-4 flex items-center gap-2">
                        <Users size={16} /> Social Requirements
                    </h3>

                    {/* Task List */}
                    <div className="space-y-3 mb-4">
                        {formData.socialTasks.map((task: any, idx: number) => (
                            <div key={idx} className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/5">
                                <span className="text-xl">
                                    {task.type.includes('twitter') ? '🐦' : '🟣'}
                                </span>
                                <div className="flex-1">
                                    <div className="text-xs font-bold text-white uppercase">{task.type.replace('_', ' ')}</div>
                                    <div className="text-xs text-gray-400 truncate">{task.targetId}</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const newTasks = [...formData.socialTasks];
                                        newTasks.splice(idx, 1);
                                        setFormData(prev => ({ ...prev, socialTasks: newTasks }));
                                    }}
                                    className="p-2 hover:bg-red-500/20 text-gray-500 hover:text-red-500 rounded-lg transition-colors"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ))}
                        {formData.socialTasks.length === 0 && (
                            <div className="text-center py-4 text-xs text-gray-600 italic border border-white/5 border-dashed rounded-xl">
                                No social requirements added.
                            </div>
                        )}
                    </div>

                    {/* Add Task Control */}
                    <div className="grid grid-cols-1 gap-3">
                        <input
                            id="newTaskUrl"
                            type="text"
                            placeholder="Target URL (e.g. twitter.com/user, warpcast.com/user)"
                            className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-xs w-full"
                        />
                        <input
                            id="newTaskDesc"
                            type="text"
                            placeholder="Task Description (e.g. 'Follow us regarding updates')"
                            className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-xs w-full"
                        />
                        <button
                            type="button"
                            onClick={() => {
                                const urlInput = document.getElementById('newTaskUrl') as HTMLInputElement;
                                const descInput = document.getElementById('newTaskDesc') as HTMLInputElement;

                                if (urlInput.value && descInput.value) {
                                    const url = urlInput.value;
                                    let type = 'LINK';
                                    if (url.includes('twitter.com') || url.includes('x.com')) type = 'FOLLOW_X'; // Simplified
                                    if (url.includes('warpcast.com')) type = 'FOLLOW_FC';

                                    setFormData(prev => ({
                                        ...prev,
                                        socialTasks: [
                                            ...prev.socialTasks,
                                            {
                                                id: `task-${Date.now()}`,
                                                type: type,
                                                targetId: url, // Storing URL as ID for simplicity in new schema
                                                targetUrl: url,
                                                description: descInput.value,
                                                isRequired: true
                                            }
                                        ]
                                    }));
                                    urlInput.value = '';
                                    descInput.value = '';
                                } else {
                                    toast.error("Please enter both URL and Description");
                                }
                            }}
                            className="w-full py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-2"
                        >
                            <PlusCircle size={14} /> Add Requirement
                        </button>
                    </div>
                </div>

                {/* Submit Actions */}
                <div className="flex items-center gap-4 pt-4 border-t border-white/10">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-xl font-bold transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20"
                    >
                        {loading ? 'Creating...' : 'Create Tournament'}
                    </button>
                </div>

            </form>
        </div>
    );
}
