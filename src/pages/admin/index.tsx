import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  BarChart3, 
  Users, 
  Trophy, 
  Sparkles, 
  Plus, 
  SlidersHorizontal, 
  TrendingUp, 
  Layers, 
  Check, 
  ShieldCheck,
  Zap,
  Globe,
  Settings,
  DollarSign
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export default function ProjectFounderDashboardPage() {
  const router = useRouter();

  const [selectedProject, setSelectedProject] = useState('base-legends');
  const [activeTab, setActiveTab] = useState<'overview' | 'tournaments' | 'skins' | 'analytics'>('overview');

  // Tournament Creator Form State
  const [tourneyTitle, setTourneyTitle] = useState('');
  const [tourneyGame, setTourneyGame] = useState('chess');
  const [tourneyFormat, setTourneyFormat] = useState('single-elim');
  const [tourneyPlayers, setTourneyPlayers] = useState('32');
  const [tourneyPrize, setTourneyPrize] = useState('500');
  const [tourneyFee, setTourneyFee] = useState('0');
  const [isCreatingTourney, setIsCreatingTourney] = useState(false);

  const kpis = [
    { label: 'Active Players', value: '2,421', change: '+12%', color: '#2F69FF', icon: <Users className="w-4 h-4 text-[#40A2FF]" /> },
    { label: 'Matches Played', value: '8,421', change: '+24%', color: '#22C55E', icon: <Trophy className="w-4 h-4 text-[#22C55E]" /> },
    { label: 'Total Volume', value: '12,042 USDC', change: '+38%', color: '#FACC15', icon: <DollarSign className="w-4 h-4 text-[#FACC15]" /> },
    { label: 'Retention (7D)', value: '42%', change: '+5%', color: '#8A43FF', icon: <TrendingUp className="w-4 h-4 text-[#8A43FF]" /> },
  ];

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tourneyTitle.trim()) {
      toast.error('Please enter a tournament title');
      return;
    }
    setIsCreatingTourney(true);
    setTimeout(() => {
      setIsCreatingTourney(false);
      toast.success(`Published "${tourneyTitle}" (${tourneyPrize} USDC) to Base!`, { icon: '🚀' });
      setTourneyTitle('');
      router.push('/tournaments');
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 36 GaaS Founder Dashboard</title>
      </Head>

      {/* Frame 36: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                GAAS DASHBOARD
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">Project Founder Command Center</p>
            </div>
          </div>

          {/* Project Selector Dropdown */}
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="bg-[#0E1424] border border-[#1E293B] text-xs font-semibold text-[#40A2FF] rounded-xl px-3 py-1.5 outline-none cursor-pointer"
          >
            <option value="base-legends">Base Legends</option>
            <option value="cyber-punks">Cyber Punks</option>
            <option value="ape-warriors">Ape Warriors</option>
          </select>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 36: KPI Metrics Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {kpis.map((kpi, i) => (
            <div key={i} className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-1 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">{kpi.label}</span>
                {kpi.icon}
              </div>
              <div className="text-base font-black text-white font-mono">{kpi.value}</div>
              <span className="text-[10px] text-[#22C55E] font-semibold">{kpi.change} this week</span>
            </div>
          ))}
        </div>

        {/* Live Sparkline Visual Activity Card */}
        <div className="p-4 rounded-2xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#2F69FF]" /> 7-Day Match Activity
            </h3>
            <span className="text-[10px] text-[#22C55E] font-mono">Live Sync</span>
          </div>

          {/* SVG Glow Wave Graphic */}
          <div className="w-full h-16 relative flex items-end">
            <svg className="w-full h-full" viewBox="0 0 300 60" preserveAspectRatio="none">
              <path
                d="M0 45 Q 40 20, 80 35 T 160 15 T 240 28 T 300 8"
                fill="none"
                stroke="#2F69FF"
                strokeWidth="3"
              />
              <path
                d="M0 45 Q 40 20, 80 35 T 160 15 T 240 28 T 300 8 L 300 60 L 0 60 Z"
                fill="url(#grad)"
                opacity="0.25"
              />
              <defs>
                <linearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#2F69FF" />
                  <stop offset="100%" stopColor="#0E1424" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>

        {/* Frame 36: Sub-Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'overview', label: 'Create Cup' },
            { id: 'tournaments', label: 'Live Cups' },
            { id: 'skins', label: 'Skins' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? 'bg-[#2F69FF] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 1. TOURNAMENT CREATOR STUDIO (Frame 36) */}
        {activeTab === 'overview' && (
          <form onSubmit={handleCreateTournament} className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#FACC15]" /> Launch Custom Tournament
              </h3>
              <span className="text-[10px] text-[#40A2FF]">Onchain Smart Contract</span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#A0AEC0]">Tournament Title</label>
              <input
                type="text"
                placeholder="e.g. Base Legends 500 USDC Blitz"
                value={tourneyTitle}
                onChange={(e) => setTourneyTitle(e.target.value)}
                className="w-full bg-[#080C14] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl px-3.5 py-2.5 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#A0AEC0]">Game</label>
                <select
                  value={tourneyGame}
                  onChange={(e) => setTourneyGame(e.target.value)}
                  className="w-full bg-[#080C14] border border-[#1E293B] text-white rounded-xl px-3 py-2 text-xs outline-none"
                >
                  <option value="chess">Chess</option>
                  <option value="ludo">Ludo</option>
                  <option value="checkers">Checkers</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#A0AEC0]">Capacity</label>
                <select
                  value={tourneyPlayers}
                  onChange={(e) => setTourneyPlayers(e.target.value)}
                  className="w-full bg-[#080C14] border border-[#1E293B] text-white rounded-xl px-3 py-2 text-xs outline-none"
                >
                  <option value="16">16 Players</option>
                  <option value="32">32 Players</option>
                  <option value="64">64 Players</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#A0AEC0]">Prize Pool (USDC)</label>
                <input
                  type="number"
                  value={tourneyPrize}
                  onChange={(e) => setTourneyPrize(e.target.value)}
                  className="w-full bg-[#080C14] border border-[#1E293B] text-white rounded-xl px-3.5 py-2 text-xs outline-none font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#A0AEC0]">Entry Fee (USDC)</label>
                <input
                  type="number"
                  value={tourneyFee}
                  onChange={(e) => setTourneyFee(e.target.value)}
                  className="w-full bg-[#080C14] border border-[#1E293B] text-white rounded-xl px-3.5 py-2 text-xs outline-none font-mono"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={isCreatingTourney}
                icon={<Trophy className="w-4 h-4" />}
              >
                Publish Tournament to Base
              </Button>
            </div>
          </form>
        )}

        {/* 2. LIVE COMMUNITY CUPS TAB */}
        {activeTab === 'tournaments' && (
          <div className="space-y-2.5 animate-in fade-in duration-150">
            <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-center text-[#A0AEC0] text-xs">
              No tournaments created yet
            </div>
          </div>
        )}

        {/* 3. COMMUNITY SKINS TAB */}
        {activeTab === 'skins' && (
          <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-center space-y-3 animate-in fade-in duration-150">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#131C31] border border-[#2F69FF] flex items-center justify-center text-2xl">
              🎨
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Community 3D Skin Pack</h4>
              <p className="text-[10px] text-[#A0AEC0] mt-0.5">Upload custom board skins for Base Legends holders</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => toast.success('Skin pack saved!')}>
              Update Active Skins
            </Button>
          </div>
        )}

      </main>

      {/* Frame 36: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
