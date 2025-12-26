import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { getAppConfig, updateAppConfig, resetLeaderboard, getGameQuestions, manageQuestion } from '@/lib/backendApi';
import Link from 'next/link';

export default function AdminPage() {
    const [activeTab, setActiveTab] = useState<'config' | 'leaderboard' | 'content'>('config');
    const [config, setConfig] = useState<any>(null);
    const [questions, setQuestions] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // Form States
    const [prizePool, setPrizePool] = useState({ total: '', first: '', second: '', third: '', others: '' });
    const [newQuestion, setNewQuestion] = useState({ id: '', type: 'fill-box', question: '', answer: '', difficulty: 'easy' });

    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [pin, setPin] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const cfg = await getAppConfig();
            setConfig(cfg);
            if (cfg?.prizePool) setPrizePool(cfg.prizePool);

            const qs = await getGameQuestions();
            setQuestions(qs || []);
        } catch (error) {
            console.error("Failed to load admin data", error);
            toast.error("Failed to load admin data");
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateConfig = async () => {
        try {
            await updateAppConfig({ prizePool });
            toast.success("Prize Pool updated!");
            loadData();
        } catch (e) {
            toast.error("Failed to update config");
        }
    };

    const handleResetLeaderboard = async () => {
        const { toastConfirm } = require('@/utils/toastConfirm');
        toastConfirm("Are you SURE? This will wipe all scores.", async () => {
            try {
                await resetLeaderboard();
                toast.success("Leaderboard has been reset.");
            } catch (e) {
                toast.error("Failed to reset leaderboard");
            }
        });
    };

    const handleAddQuestion = async () => {
        try {
            const id = `q_${Date.now()}`;
            await manageQuestion('add', { ...newQuestion, id });
            toast.success("Question added!");
            setNewQuestion({ id: '', type: 'fill-box', question: '', answer: '', difficulty: 'easy' });
            loadData();
        } catch (e) {
            toast.error("Failed to add question");
        }
    };

    const handleDeleteQuestion = async (id: string) => {
        const { toastConfirm } = require('@/utils/toastConfirm');
        toastConfirm("Delete this question?", async () => {
            try {
                await manageQuestion('delete', { id });
                toast.success("Question deleted");
                loadData();
            } catch (e) {
                toast.error("Failed to delete question");
            }
        });
    };

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        // MVP: Simple PIN protection
        if (pin === '1234') { // Change this in production or use an env var
            setIsAuthenticated(true);
            toast.success("Welcome back, Commander");
            loadData();
        } else {
            toast.error("Access Denied");
            setPin('');
        }
    };

    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-[#0a0b1e] text-white flex flex-col items-center justify-center p-4">
                <div className="w-full max-w-md bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl">
                    <h1 className="text-3xl font-black mb-6 text-center tracking-tighter">RESTRICTED AREA</h1>
                    <form onSubmit={handleLogin} className="space-y-4">
                        <input
                            type="password"
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            placeholder="Enter Security Code"
                            className="w-full bg-black/50 border border-white/20 rounded-xl p-4 text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:border-blue-500 transition-colors"
                            autoFocus
                        />
                        <button
                            type="submit"
                            className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-4 rounded-xl uppercase tracking-widest transition-all"
                        >
                            Authorize
                        </button>
                        <Link href="/">
                            <button type="button" className="w-full mt-4 text-gray-500 hover:text-white text-sm uppercase tracking-wide">
                                Return to Base
                            </button>
                        </Link>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white p-6 md:p-12">
            <div className="max-w-4xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-3xl font-black">Admin Dashboard</h1>
                    <button
                        onClick={() => setIsAuthenticated(false)}
                        className="text-sm px-4 py-2 bg-gray-200 dark:bg-white/10 rounded-lg hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
                    >
                        Lock Terminal
                    </button>
                </div>

                <div className="flex gap-4 mb-8 border-b border-gray-200 dark:border-white/10 pb-4">
                    <button
                        onClick={() => setActiveTab('config')}
                        className={`px-4 py-2 rounded-lg font-bold ${activeTab === 'config' ? 'bg-blue-600 text-white' : 'text-gray-500'}`}
                    >
                        Prize Pool
                    </button>
                    <button
                        onClick={() => setActiveTab('leaderboard')}
                        className={`px-4 py-2 rounded-lg font-bold ${activeTab === 'leaderboard' ? 'bg-blue-600 text-white' : 'text-gray-500'}`}
                    >
                        Leaderboard
                    </button>
                    <button
                        onClick={() => setActiveTab('content')}
                        className={`px-4 py-2 rounded-lg font-bold ${activeTab === 'content' ? 'bg-blue-600 text-white' : 'text-gray-500'}`}
                    >
                        Game Content
                    </button>
                </div>

                {loading ? (
                    <div className="text-center py-20">Loading...</div>
                ) : (
                    <div className="bg-white dark:bg-white/5 rounded-2xl p-6 md:p-8 border border-gray-200 dark:border-white/10">

                        {/* CONFIG TAB */}
                        {activeTab === 'config' && (
                            <div className="space-y-6">
                                <h2 className="text-xl font-bold">Update Prize Pool</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1">Total Pool</label>
                                        <input
                                            value={prizePool.total} onChange={e => setPrizePool({ ...prizePool, total: e.target.value })}
                                            className="w-full bg-gray-100 dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1">1st Place</label>
                                        <input
                                            value={prizePool.first} onChange={e => setPrizePool({ ...prizePool, first: e.target.value })}
                                            className="w-full bg-gray-100 dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1">2nd Place</label>
                                        <input
                                            value={prizePool.second} onChange={e => setPrizePool({ ...prizePool, second: e.target.value })}
                                            className="w-full bg-gray-100 dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1">3rd Place</label>
                                        <input
                                            value={prizePool.third} onChange={e => setPrizePool({ ...prizePool, third: e.target.value })}
                                            className="w-full bg-gray-100 dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase mb-1">Others</label>
                                        <input
                                            value={prizePool.others} onChange={e => setPrizePool({ ...prizePool, others: e.target.value })}
                                            className="w-full bg-gray-100 dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                    </div>
                                </div>
                                <button
                                    onClick={handleUpdateConfig}
                                    className="bg-green-600 hover:bg-green-500 text-white px-6 py-2 rounded-lg font-bold"
                                >
                                    Save Changes
                                </button>
                            </div>
                        )}

                        {/* LEADERBOARD TAB */}
                        {activeTab === 'leaderboard' && (
                            <div className="space-y-6">
                                <h2 className="text-xl font-bold">Leaderboard Actions</h2>
                                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                                    <h3 className="font-bold text-red-500 mb-2">Danger Zone</h3>
                                    <p className="text-sm mb-4">Resetting the leaderboard will set all squad scores and votes to zero. This happens automatically every week, but you can force it here.</p>
                                    <button
                                        onClick={handleResetLeaderboard}
                                        className="bg-red-600 hover:bg-red-500 text-white px-6 py-2 rounded-lg font-bold"
                                    >
                                        ⚠️ Reset Leaderboard
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* CONTENT TAB */}
                        {activeTab === 'content' && (
                            <div className="space-y-8">
                                <div>
                                    <h2 className="text-xl font-bold mb-4">Add New Question</h2>
                                    <div className="grid gap-4 p-4 bg-gray-100 dark:bg-white/5 rounded-xl">
                                        <div className="grid grid-cols-2 gap-4">
                                            <select
                                                value={newQuestion.type}
                                                onChange={e => setNewQuestion({ ...newQuestion, type: e.target.value as any })}
                                                className="bg-white dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                            >
                                                <option value="fill-box">Fill the Box</option>
                                                <option value="word-connect">Word Connect</option>
                                            </select>
                                            <select
                                                value={newQuestion.difficulty}
                                                onChange={e => setNewQuestion({ ...newQuestion, difficulty: e.target.value as any })}
                                                className="bg-white dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                            >
                                                <option value="easy">Easy</option>
                                                <option value="medium">Medium</option>
                                                <option value="hard">Hard</option>
                                            </select>
                                        </div>
                                        <input
                                            placeholder="Question Text"
                                            value={newQuestion.question}
                                            onChange={e => setNewQuestion({ ...newQuestion, question: e.target.value })}
                                            className="w-full bg-white dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                        <input
                                            placeholder="Answer (e.g. COINBASE)"
                                            value={newQuestion.answer}
                                            onChange={e => setNewQuestion({ ...newQuestion, answer: e.target.value })}
                                            className="w-full bg-white dark:bg-black/30 p-2 rounded border border-gray-300 dark:border-white/10"
                                        />
                                        <button
                                            onClick={handleAddQuestion}
                                            className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-bold"
                                        >
                                            Add Question
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <h2 className="text-xl font-bold mb-4">Existing Questions</h2>
                                    <div className="space-y-3">
                                        {questions.map((q: any) => (
                                            <div key={q.id} className="flex justify-between items-center p-3 border border-gray-200 dark:border-white/10 rounded-lg">
                                                <div>
                                                    <div className="font-bold">{q.question}</div>
                                                    <div className="text-xs text-gray-500 uppercase">{q.type} • {q.difficulty} • ans: {q.answer}</div>
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteQuestion(q.id)}
                                                    className="text-red-500 hover:bg-red-500/10 p-2 rounded"
                                                >
                                                    Bin
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                    </div>
                )}
            </div>
        </main>
    );
}
