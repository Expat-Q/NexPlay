import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { toast, Toaster } from 'react-hot-toast';
import { getAppConfig, updateAppConfig, resetLeaderboard, getGameQuestions, manageQuestion } from '@/lib/backendApi';
import { useAccount } from 'wagmi';
import { useEthersSigner } from '@/lib/ethers-adapter';
import { getLeagueManagerContract } from '@/contracts/squadNFT';
import { ethers } from 'ethers';
import {
    Shield, Trophy, Users, Banknote, ScrollText, Settings,
    AlertTriangle, RefreshCw, PlusCircle, Play, Trash2, Bot, Wrench
} from 'lucide-react';
import CreateTournamentForm from '@/components/admin/CreateTournamentForm';

export default function UnifiedAdminDashboard() {
    // Auth & State
    const { address, isConnected } = useAccount();
    const signer = useEthersSigner();
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [pin, setPin] = useState("");
    const [activeTab, setActiveTab] = useState<'overview' | 'finance' | 'content' | 'influencers' | 'system'>('overview');
    const [loading, setLoading] = useState(false);

    // --- OVERVIEW / TOURNAMENTS STATE ---
    const [tournaments, setTournaments] = useState<any[]>([]);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [seasonInfo, setSeasonInfo] = useState<any>(null);

    // --- FINANCE / CONTRACT STATE ---
    const [balance, setBalance] = useState("0");
    const [treasuryBalance, setTreasuryBalance] = useState("0");
    const [season1Pool, setSeason1Pool] = useState("0");
    const [depositAmount, setDepositAmount] = useState("0.1");

    // --- CONTENT / CONFIG STATE ---
    const [config, setConfig] = useState<any>(null);
    const [questions, setQuestions] = useState<any[]>([]);
    const [prizePool, setPrizePool] = useState({ total: '', first: '', second: '', third: '', others: '' });
    const [newQuestion, setNewQuestion] = useState({ id: '', type: 'fill-box', question: '', answer: '', difficulty: 'easy' });

    // --- INFLUENCERS STATE ---
    const [influencers, setInfluencers] = useState<any[]>([]);
    const [isInfModalOpen, setIsInfModalOpen] = useState(false);
    const [editingInf, setEditingInf] = useState<any>(null);
    const [infForm, setInfForm] = useState({
        handle: '', name: '', platform: 'twitter', followers: 0, price: 0, boost: 0, tier: 'Common'
    });

    // --- SYSTEM / LOGS STATE ---
    const [auditLogs, setAuditLogs] = useState<any[]>([]);


    // =========================================
    // INITIALIZATION & AUTH
    // =========================================
    useEffect(() => {
        if (isAuthenticated) {
            loadAllData();
        }
    }, [isAuthenticated, activeTab]);

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        if (pin === '1234') {
            setIsAuthenticated(true);
            toast.success("Access Granted");
        } else {
            toast.error("Access Denied");
            setPin('');
        }
    };

    const loadAllData = async () => {
        setLoading(true);
        try {
            if (activeTab === 'overview') {
                await Promise.all([fetchTournaments(), fetchSeason()]);
            } else if (activeTab === 'finance') {
                await loadContractData();
            } else if (activeTab === 'content') {
                await loadContentData();
            } else if (activeTab === 'influencers') {
                await fetchInfluencers();
            } else if (activeTab === 'system') {
                await fetchLogs();
            }
        } catch (e) {
            console.error("Load Error", e);
        } finally {
            setLoading(false);
        }
    };

    // =========================================
    // 1. OVERVIEW & TOURNAMENTS
    // =========================================
    const fetchTournaments = async () => {
        try {
            const res = await fetch('/api/tournaments/list?status=');
            const data = await res.json();
            if (data.success) setTournaments(data.tournaments);
        } catch (e) { console.error(e); }
    };

    const fetchSeason = async () => {
        try {
            const res = await fetch('/api/admin/season');
            setSeasonInfo(await res.json());
        } catch (e) { console.error(e); }
    };

    const runAction = async (name: string, url: string, confirmMsg?: string) => {
        if (confirmMsg && !confirm(confirmMsg)) return;
        setLoading(true);
        try {
            const res = await fetch(url, { method: 'POST' });
            const data = await res.json();
            if (res.ok) {
                toast.success(data.message || "Success");
                fetchTournaments();
            } else {
                toast.error(data.error || "Failed");
            }
        } catch (e: any) { toast.error(e.message); }
        finally { setLoading(false); }
    };

    // =========================================
    // 2. FINANCE (SMART CONTRACT)
    // =========================================
    const loadContractData = async () => {
        if (!signer) return;
        try {
            const contract = getLeagueManagerContract(signer);
            setBalance(ethers.formatEther(await contract.getContractBalance()));
            setTreasuryBalance(ethers.formatEther(await contract.treasuryBalance()));
            setSeason1Pool(ethers.formatEther(await contract.seasonPrizePools(1)));
        } catch (e) {
            console.error("Contract Load Error", e);
            // Don't toast error on load to avoid spam if wallet not connected
        }
    };

    const handleContractAction = async (action: 'deposit' | 'withdraw') => {
        if (!signer) return toast.error("Connect Wallet");
        setLoading(true);
        try {
            const contract = getLeagueManagerContract(signer);
            let tx;
            if (action === 'deposit') {
                tx = await contract.depositSeasonReward(1, { value: ethers.parseEther(depositAmount) });
            } else {
                const treasury = await contract.treasuryBalance();
                tx = await contract.withdrawTreasury(address, treasury);
            }
            await tx.wait();
            toast.success(`${action} Successful!`);
            loadContractData();
        } catch (e: any) {
            console.error(e);
            toast.error(`${action} Failed`);
        } finally { setLoading(false); }
    };

    // --- PRIZE DISTRIBUTION ---
    const [payoutForm, setPayoutForm] = useState({ addresses: '', amounts: '' });

    const handleDistributePrizes = async () => {
        if (!signer) return toast.error("Connect Wallet");

        const addrList = payoutForm.addresses.split(',').map(a => a.trim()).filter(a => a);
        const amtList = payoutForm.amounts.split(',').map(a => a.trim()).filter(a => a);

        if (addrList.length === 0 || addrList.length !== amtList.length) {
            return toast.error("Invalid input: Mismatch between addresses and amounts");
        }

        setLoading(true);
        try {
            const contract = getLeagueManagerContract(signer);
            const parsedAmounts = amtList.map(a => ethers.parseEther(a));

            // Distribute for Season 1 (Hardcoded for now, can be dynamic)
            const tx = await contract.distributePrizes(1, addrList, parsedAmounts);
            await tx.wait();

            toast.success("Prizes Distributed! 🏆");
            setPayoutForm({ addresses: '', amounts: '' });
            loadContractData();
        } catch (e: any) {
            console.error(e);
            toast.error("Distribution Failed: " + (e.reason || e.message));
        } finally {
            setLoading(false);
        }
    };

    // =========================================
    // 3. CONTENT & CONFIG
    // =========================================
    const loadContentData = async () => {
        const cfg = await getAppConfig();
        setConfig(cfg);
        if (cfg?.prizePool) setPrizePool(cfg.prizePool);
        const qs = await getGameQuestions();
        setQuestions(qs || []);
    };

    const handleUpdateConfig = async () => {
        await updateAppConfig({ prizePool });
        toast.success("Config Updated");
        loadContentData();
    };

    const handleQuestionAction = async (action: 'add' | 'delete', data?: any) => {
        try {
            if (action === 'add') {
                await manageQuestion('add', { ...newQuestion, id: `q_${Date.now()}` });
                setNewQuestion({ ...newQuestion, question: '', answer: '' });
            } else {
                if (!confirm("Delete?")) return;
                await manageQuestion('delete', { id: data });
            }
            toast.success("Success");
            loadContentData();
        } catch (e) { toast.error("Failed"); }
    };

    // =========================================
    // 4. INFLUENCERS
    // =========================================
    const fetchInfluencers = async () => {
        const res = await fetch('/api/league/influencers');
        const data = await res.json();
        setInfluencers(data.influencers || []);
    };

    const handleSaveInfluencer = async () => {
        const method = editingInf ? 'PUT' : 'POST';
        const body = editingInf ? { ...infForm, id: editingInf.id } : infForm;
        const res = await fetch('/api/league/influencers', {
            method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        if (res.ok) {
            toast.success("Saved");
            setIsInfModalOpen(false);
            fetchInfluencers();
        } else toast.error("Failed");
    };

    const handleDeleteInfluencer = async (handle: string) => {
        if (!confirm("Delete?")) return;
        await fetch(`/api/league/influencers?handle=${handle}`, { method: 'DELETE' });
        toast.success("Deleted");
        fetchInfluencers();
    };

    // =========================================
    // 5. SYSTEM (LOGS & DANGER)
    // =========================================
    const fetchLogs = async () => {
        const res = await fetch('/api/admin/audit_logs');
        const data = await res.json();
        setAuditLogs(data.logs || []);
    };

    const handleResetLeague = async () => {
        if (!confirm("WARNING: WIPE ALL LEAGUE DATA?")) return;
        const res = await fetch('/api/admin/seed_league', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'reset_and_seed', currentUserWallet: address })
        });
        if (res.ok) window.location.reload();
        else toast.error("Reset Failed");
    };


    // =========================================
    // RENDER
    // =========================================
    if (!isAuthenticated) {
        return (
            <div className="min-h-screen bg-[#0a0b1e] text-white flex flex-col items-center justify-center p-4">
                <div className="w-full max-w-md bg-white/5 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl">
                    <h1 className="text-3xl font-black mb-6 text-center tracking-tighter">COMMAND CENTER</h1>
                    <form onSubmit={handleLogin} className="space-y-4">
                        <input
                            type="password" value={pin} onChange={(e) => setPin(e.target.value)}
                            placeholder="SECURITY CODE"
                            className="w-full bg-black/50 border border-white/20 rounded-xl p-4 text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:border-blue-500"
                            autoFocus
                        />
                        <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-xl uppercase tracking-widest">
                            ACCESS TERMINAL
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0f1021] text-gray-100 font-sans">
            <Head><title>Admin Command Center</title></Head>
            <Toaster position="bottom-right" />

            {/* NAV BAR */}
            <div className="bg-[#1a1c2e] border-b border-white/5 sticky top-0 z-50 backdrop-blur-md bg-opacity-90">
                <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Shield className="text-blue-500" />
                        <span className="font-black text-lg tracking-tight">COMMAND CENTER</span>
                    </div>

                    <div className="flex bg-black/20 p-1 rounded-lg overflow-x-auto no-scrollbar">
                        {[
                            { id: 'overview', icon: Trophy, label: 'Overview' },
                            { id: 'finance', icon: Banknote, label: 'Finance' },
                            { id: 'content', icon: ScrollText, label: 'Content' },
                            { id: 'influencers', icon: Users, label: 'Influencers' },
                            { id: 'system', icon: Settings, label: 'System' },
                        ].map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all text-sm font-bold whitespace-nowrap
                                    ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'}
                                `}
                            >
                                <tab.icon size={16} />
                                <span className="hidden md:inline">{tab.label}</span>
                            </button>
                        ))}
                    </div>

                    <button onClick={() => setIsAuthenticated(false)} className="text-gray-500 hover:text-white text-xs uppercase font-bold">
                        Lock
                    </button>
                </div>
            </div>

            <main className="max-w-7xl mx-auto p-6 md:p-8 animate-fadeIn">

                {/* 1. OVERVIEW TAB */}
                {activeTab === 'overview' && (
                    <div className="space-y-8">
                        {/* Quick Stats / Actions */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                                <h3 className="text-gray-400 text-xs font-bold uppercase mb-2">Season Status</h3>
                                <div className="text-2xl font-black text-white">{seasonInfo?.phase || "Loading..."}</div>
                                <div className="text-xs text-gray-500 mt-1">ID: {seasonInfo?.seasonId}</div>
                            </div>
                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                                <h3 className="text-gray-400 text-xs font-bold uppercase mb-2">Active Tournaments</h3>
                                <div className="text-2xl font-black text-green-400">{tournaments.length}</div>
                            </div>
                            <button
                                onClick={() => setShowCreateForm(true)}
                                className="bg-blue-600 hover:bg-blue-500 p-6 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all hover:scale-[1.02]"
                            >
                                <PlusCircle className="w-8 h-8" />
                                <span className="font-bold">New Tournament</span>
                            </button>
                            <button
                                onClick={() => runAction("Simulate League", "/api/league/admin/seed?play=true")}
                                className="bg-purple-600 hover:bg-purple-500 p-6 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all hover:scale-[1.02]"
                            >
                                <Play className="w-8 h-8" />
                                <span className="font-bold">Simulate Week</span>
                            </button>
                        </div>

                        {/* Tournament List */}
                        <div className="bg-[#1e2030] rounded-2xl border border-white/5 overflow-hidden">
                            <div className="p-6 border-b border-white/5 font-bold">Active Tournaments</div>
                            {tournaments.length === 0 ? (
                                <div className="p-8 text-center text-gray-500">No active tournaments</div>
                            ) : (
                                <div className="divide-y divide-white/5">
                                    {tournaments.map(t => (
                                        <div key={t.id} className="p-4 flex justify-between items-center hover:bg-white/5">
                                            <div>
                                                <div className="font-bold text-white">{t.name}</div>
                                                <div className="text-xs text-gray-500">{t.status} • {t.players?.length || 0}/{t.maxPlayers || 2} Players</div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-mono text-green-400">${t.entryFee}</div>
                                                <div className="text-xs text-gray-600">{t.gameType}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {showCreateForm && (
                            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                                <CreateTournamentForm onSuccess={() => { setShowCreateForm(false); fetchTournaments(); }} onCancel={() => setShowCreateForm(false)} />
                            </div>
                        )}
                    </div>
                )}


                {/* 2. FINANCE TAB */}
                {activeTab === 'finance' && (
                    <div className="space-y-6">
                        {!signer && <div className="bg-red-500/10 text-red-400 p-4 rounded-xl border border-red-500/20 text-center font-bold">⚠ Wallet Not Connected</div>}

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Contract Balance */}
                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5 relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-3 opacity-10"><Banknote size={64} /></div>
                                <h3 className="text-gray-400 text-xs font-bold uppercase mb-2">Total Contract Balance</h3>
                                <div className="text-3xl font-mono text-white mb-2">{balance} ETH</div>
                                <div className="text-xs text-gray-500">Funds held in LeagueManager</div>
                            </div>

                            {/* Treasury */}
                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                                <h3 className="text-gray-400 text-xs font-bold uppercase mb-2">Accumulated Revenue</h3>
                                <div className="text-3xl font-mono text-green-400 mb-4">{treasuryBalance} ETH</div>
                                <button
                                    onClick={() => handleContractAction('withdraw')}
                                    disabled={loading || treasuryBalance === "0.0"}
                                    className="w-full bg-green-600 hover:bg-green-500 py-3 rounded-lg font-bold text-sm disabled:opacity-50"
                                >
                                    Withdraw to Wallet
                                </button>
                            </div>

                            {/* Prize Pools */}
                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                                <h3 className="text-gray-400 text-xs font-bold uppercase mb-2">Season 1 Reward Pool</h3>
                                <div className="text-3xl font-mono text-yellow-400 mb-4">{season1Pool} ETH</div>
                                <div className="flex gap-2">
                                    <input
                                        type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)}
                                        className="bg-black/30 border border-white/10 rounded px-3 w-24 text-center font-mono text-white"
                                    />
                                    <button
                                        onClick={() => handleContractAction('deposit')}
                                        disabled={loading}
                                        className="flex-1 bg-yellow-600 hover:bg-yellow-500 py-2 rounded-lg font-bold text-sm"
                                    >
                                        Deposit Rewards
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Distribute Prizes Section */}
                        <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                            <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Trophy size={18} /> Distribute Prizes (Season 1)</h3>
                            <div className="p-4 bg-black/20 rounded-xl space-y-4">
                                <div className="text-sm text-gray-400">
                                    Enter winner addresses and amounts to distribute from the Season Prize Pool.
                                    <br />
                                    <span className="text-xs text-gray-500">* Separate multiple entries with commas or new lines if expanding this UI later. For now, let&apos;s process one batch.</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-bold text-gray-500 uppercase">Winner Addresses (comma separated)</label>
                                        <input
                                            placeholder="0x123..., 0x456..."
                                            value={payoutForm.addresses}
                                            onChange={e => setPayoutForm({ ...payoutForm, addresses: e.target.value })}
                                            className="w-full mt-2 bg-black/30 p-3 rounded-lg border border-white/5 text-sm font-mono text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-gray-500 uppercase">Amounts (ETH, comma separated)</label>
                                        <input
                                            placeholder="0.5, 0.2"
                                            value={payoutForm.amounts}
                                            onChange={e => setPayoutForm({ ...payoutForm, amounts: e.target.value })}
                                            className="w-full mt-2 bg-black/30 p-3 rounded-lg border border-white/5 text-sm font-mono text-white"
                                        />
                                    </div>
                                </div>

                                <button
                                    onClick={handleDistributePrizes}
                                    disabled={loading}
                                    className="w-full py-3 bg-gradient-to-r from-yellow-600 to-yellow-500 text-white font-bold rounded-xl hover:from-yellow-500 hover:to-yellow-400 disabled:opacity-50"
                                >
                                    Distribute Prizes
                                </button>
                            </div>
                        </div>
                    </div>
                )}


                {/* 3. CONTENT TAB */}
                {activeTab === 'content' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Config */}
                        <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                            <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Settings size={18} /> App Config</h3>
                            <div className="space-y-4">
                                <div className="p-4 bg-black/20 rounded-xl">
                                    <label className="text-xs font-bold text-gray-500 uppercase">Prize Pool (Display Only)</label>
                                    <div className="grid grid-cols-2 gap-3 mt-2">
                                        <input placeholder="Total" value={prizePool.total} onChange={e => setPrizePool({ ...prizePool, total: e.target.value })} className="bg-black/30 p-2 rounded border border-white/5 text-sm" />
                                        <input placeholder="1st" value={prizePool.first} onChange={e => setPrizePool({ ...prizePool, first: e.target.value })} className="bg-black/30 p-2 rounded border border-white/5 text-sm" />
                                        <input placeholder="2nd" value={prizePool.second} onChange={e => setPrizePool({ ...prizePool, second: e.target.value })} className="bg-black/30 p-2 rounded border border-white/5 text-sm" />
                                        <input placeholder="3rd" value={prizePool.third} onChange={e => setPrizePool({ ...prizePool, third: e.target.value })} className="bg-black/30 p-2 rounded border border-white/5 text-sm" />
                                    </div>
                                    <button onClick={handleUpdateConfig} className="mt-4 w-full bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 py-2 rounded font-bold text-sm">Save Config</button>
                                </div>
                            </div>
                        </div>

                        {/* Questions */}
                        <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                            <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><ScrollText size={18} /> Game Questions</h3>

                            {/* Add New */}
                            <div className="mb-6 p-4 bg-black/20 rounded-xl space-y-3">
                                <div className="grid grid-cols-2 gap-3">
                                    <select value={newQuestion.type} onChange={e => setNewQuestion({ ...newQuestion, type: e.target.value })} className="bg-black/30 p-2 rounded text-sm text-gray-300">
                                        <option value="fill-box">Fill Box</option>
                                        <option value="word-connect">Word Connect</option>
                                    </select>
                                    <select value={newQuestion.difficulty} onChange={e => setNewQuestion({ ...newQuestion, difficulty: e.target.value })} className="bg-black/30 p-2 rounded text-sm text-gray-300">
                                        <option value="easy">Easy</option>
                                        <option value="medium">Medium</option>
                                        <option value="hard">Hard</option>
                                    </select>
                                </div>
                                <input placeholder="Question" value={newQuestion.question} onChange={e => setNewQuestion({ ...newQuestion, question: e.target.value })} className="w-full bg-black/30 p-2 rounded text-sm" />
                                <input placeholder="Answer" value={newQuestion.answer} onChange={e => setNewQuestion({ ...newQuestion, answer: e.target.value })} className="w-full bg-black/30 p-2 rounded text-sm" />
                                <button onClick={() => handleQuestionAction('add')} className="w-full bg-green-600 hover:bg-green-500 py-2 rounded font-bold text-sm">Add Question</button>
                            </div>

                            {/* List */}
                            <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                {questions.map((q) => (
                                    <div key={q.id} className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/5">
                                        <div className="text-sm">
                                            <div className="font-bold text-white max-w-[200px] truncate">{q.question}</div>
                                            <div className="text-xs text-gray-500">{q.answer} • {q.type}</div>
                                        </div>
                                        <button onClick={() => handleQuestionAction('delete', q.id)} className="text-red-500 hover:bg-red-500/20 p-2 rounded"><Trash2 size={16} /></button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* 4. INFLUENCERS TAB */}
                {activeTab === 'influencers' && (
                    <div className="bg-[#1e2030] rounded-2xl border border-white/5 overflow-hidden">
                        <div className="p-6 border-b border-white/5 flex justify-between items-center">
                            <h3 className="font-bold text-lg">Influencer Database</h3>
                            <button onClick={() => { setEditingInf(null); setIsInfModalOpen(true); }} className="bg-purple-600 hover:bg-purple-500 px-4 py-2 rounded-lg font-bold text-sm">+ Add New</button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="text-gray-500 bg-black/20 font-bold uppercase text-xs">
                                    <tr>
                                        <th className="p-4">Profile</th>
                                        <th className="p-4">Platform</th>
                                        <th className="p-4">Followers</th>
                                        <th className="p-4">Price</th>
                                        <th className="p-4">Boost</th>
                                        <th className="p-4">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {influencers.map(inf => (
                                        <tr key={inf.id || inf.handle} className="hover:bg-white/5">
                                            <td className="p-4 flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center font-bold overflow-hidden">
                                                    {inf.image ? <img src={inf.image} className="w-full h-full object-cover" /> : inf.handle[0]}
                                                </div>
                                                <div>
                                                    <div className="font-bold">{inf.name}</div>
                                                    <div className="text-xs text-gray-500">@{inf.handle}</div>
                                                </div>
                                            </td>
                                            <td className="p-4 text-gray-400 capitalize">{inf.platform}</td>
                                            <td className="p-4 font-mono">{(inf.followers / 1000).toFixed(1)}k</td>
                                            <td className="p-4 text-green-400 font-bold">${inf.price}</td>
                                            <td className="p-4 text-purple-400 font-bold">+{inf.boost}%</td>
                                            <td className="p-4">
                                                <button onClick={() => { setEditingInf(inf); setInfForm(inf); setIsInfModalOpen(true); }} className="text-blue-400 hover:underline mr-4">Edit</button>
                                                <button onClick={() => handleDeleteInfluencer(inf.handle)} className="text-red-400 hover:underline">Delete</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {isInfModalOpen && (
                            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                                <div className="bg-[#1e2030] w-full max-w-md p-6 rounded-2xl border border-white/10 space-y-4">
                                    <h3 className="font-bold text-white">{editingInf ? 'Edit' : 'Add'} Influencer</h3>
                                    <div className="space-y-2">
                                        <input placeholder="@handle" value={infForm.handle} onChange={e => setInfForm({ ...infForm, handle: e.target.value })} className="w-full bg-black/30 p-2 rounded text-sm text-white border border-white/10" />
                                        <input placeholder="Name" value={infForm.name} onChange={e => setInfForm({ ...infForm, name: e.target.value })} className="w-full bg-black/30 p-2 rounded text-sm text-white border border-white/10" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <input type="number" placeholder="Price $" value={infForm.price} onChange={e => setInfForm({ ...infForm, price: parseFloat(e.target.value) })} className="w-full bg-black/30 p-2 rounded text-sm text-white border border-white/10" />
                                        <input type="number" placeholder="Boost %" value={infForm.boost} onChange={e => setInfForm({ ...infForm, boost: parseInt(e.target.value) })} className="w-full bg-black/30 p-2 rounded text-sm text-white border border-white/10" />
                                    </div>
                                    <div className="flex gap-2 pt-2">
                                        <button onClick={() => setIsInfModalOpen(false)} className="flex-1 bg-white/5 hover:bg-white/10 py-2 rounded text-sm font-bold text-gray-300">Cancel</button>
                                        <button onClick={handleSaveInfluencer} className="flex-1 bg-purple-600 hover:bg-purple-500 py-2 rounded font-bold text-sm text-white">Save</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* 5. SYSTEM TAB */}
                {activeTab === 'system' && (
                    <div className="space-y-8">
                        {/* Repairs */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-white/5">
                                <h3 className="font-bold mb-4 flex items-center gap-2 text-white"><Wrench size={18} /> Auto-Repairs</h3>
                                <div className="space-y-3">
                                    <button onClick={() => runAction("Fix Bracket", "/api/admin/fix_bracket")} className="w-full py-3 bg-yellow-600/20 text-yellow-500 rounded-xl font-bold hover:bg-yellow-600/30">
                                        Fix Bracket Inconsistencies
                                    </button>
                                    <button onClick={() => runAction("Advance Bots", "/api/admin/advance_bots")} className="w-full py-3 bg-green-600/20 text-green-500 rounded-xl font-bold hover:bg-green-600/30">
                                        Force Advance Bots
                                    </button>
                                </div>
                            </div>

                            <div className="bg-[#1e2030] p-6 rounded-2xl border border-red-500/20">
                                <h3 className="font-bold mb-4 flex items-center gap-2 text-red-500"><AlertTriangle size={18} /> Danger Zone</h3>
                                <div className="space-y-3">
                                    <button onClick={handleResetLeague} className="w-full py-3 bg-red-500/10 text-red-500 rounded-xl font-bold hover:bg-red-500/20">
                                        RESET & SEED ENTIRE LEAGUE
                                    </button>
                                    <button onClick={resetLeaderboard} className="w-full py-3 bg-orange-500/10 text-orange-500 rounded-xl font-bold hover:bg-orange-500/20">
                                        Wipe Leaderboard Scores
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Logs */}
                        <div className="bg-black/20 p-4 rounded-xl font-mono text-xs max-h-[400px] overflow-y-auto border border-white/5">
                            {auditLogs.length === 0 && <div className="text-gray-500 text-center py-4">No logs found</div>}
                            {auditLogs.map((log, i) => (
                                <div key={i} className="mb-2 p-2 border-b border-white/5 pb-2">
                                    <span className="text-gray-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                                    <span className={`mx-2 font-bold ${log.action.includes('RESET') ? 'text-red-400' : 'text-blue-400'}`}>{log.action}</span>
                                    <span className="text-gray-300 break-all">{JSON.stringify(log.details)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

            </main>
        </div>
    );
}
