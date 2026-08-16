import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Sparkles, 
  Search, 
  Layers, 
  ShieldCheck, 
  Trophy, 
  ArrowLeft, 
  ArrowRight, 
  Check, 
  Plus, 
  Flame, 
  ExternalLink,
  Crown,
  Palette,
  Coins,
  Settings,
  Users,
  Eye,
  Sliders,
  Bell,
  Menu,
  Upload,
  Image as ImageIcon,
  Type,
  Globe,
  Lock,
  MessageSquare,
  BarChart2,
  ChevronRight,
  Rocket,
  SlidersHorizontal,
  CheckCircle2,
  HelpCircle,
  X,
  Share2
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export interface GaaSProject {
  id: string;
  name: string;
  slug: string;
  badge: string;
  category: string;
  avatar: string;
  banner: string;
  holders: string;
  tournaments: number;
  players: string;
  verified: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  enabledGames: { chess: boolean; checkers: boolean; ludo: boolean };
  features: { tournaments: boolean; leaderboards: boolean; chat: boolean; nftGating: boolean };
}

export default function GaaSMasterHubPage() {
  const router = useRouter();

  // Active Screen View
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'create' | 'customization' | 'games' | 'assets' | 'perks' | 'rewards'>('dashboard');
  const [customizationSubTab, setCustomizationSubTab] = useState<'branding' | 'games' | 'assets' | 'perks' | 'rewards'>('branding');
  const [dashboardNavTab, setDashboardNavTab] = useState<'dashboard' | 'projects' | 'tournaments' | 'analytics' | 'settings'>('dashboard');

  // Step state for creation wizard (1 to 5)
  const [createStep, setCreateStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Guide Modal
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Active Projects List
  const [projects, setProjects] = useState<GaaSProject[]>([
    {
      id: 'metaknights',
      name: 'MetaKnights',
      slug: 'metaknights',
      badge: 'Genesis Collection',
      category: 'Chess & Checkers Arena',
      avatar: '/images/chess_3d.jpg',
      banner: '/images/arcade_3d.jpg',
      holders: '12.4K',
      tournaments: 8,
      players: '3.2K',
      verified: true,
      primaryColor: '#6B5BFF',
      secondaryColor: '#00E5FF',
      accentColor: '#FF8A00',
      enabledGames: { chess: true, checkers: true, ludo: true },
      features: { tournaments: true, leaderboards: true, chat: true, nftGating: true },
    },
    {
      id: 'dragons-realm',
      name: 'Dragons Realm',
      slug: 'dragons-realm',
      badge: 'Genesis NFTs',
      category: 'Inferno Battle Realm',
      avatar: '/images/gold_trophy.jpg',
      banner: '/images/arcade_3d.jpg',
      holders: '9.8K',
      tournaments: 6,
      players: '2.7K',
      verified: true,
      primaryColor: '#FF3B30',
      secondaryColor: '#FF9500',
      accentColor: '#FFCC00',
      enabledGames: { chess: true, checkers: true, ludo: true },
      features: { tournaments: true, leaderboards: true, chat: true, nftGating: true },
    },
    {
      id: 'pixel-syndicate',
      name: 'Pixel Syndicate',
      slug: 'pixel-syndicate',
      badge: '8bit Legends',
      category: 'Retro Pixel Masters',
      avatar: '/images/checkers_3d.jpg',
      banner: '/images/arcade_3d.jpg',
      holders: '15.6K',
      tournaments: 10,
      players: '4.1K',
      verified: true,
      primaryColor: '#30D158',
      secondaryColor: '#64D2FF',
      accentColor: '#BF5AF2',
      enabledGames: { chess: true, checkers: true, ludo: true },
      features: { tournaments: true, leaderboards: true, chat: true, nftGating: true },
    },
  ]);

  // Form State for Creating / Editing Project
  const [selectedProjectId, setSelectedProjectId] = useState<string>('metaknights');
  const [projectName, setProjectName] = useState('MetaKnights');
  const [projectSlug, setProjectSlug] = useState('metaknights');
  const [shortDesc, setShortDesc] = useState('Create your branded gaming experience for your NFT community.');
  const [detailedDesc, setDetailedDesc] = useState('MetaKnights brings competitive Chess, Checkers, and Ludo to the community with token-gated tournaments, custom piece skins, and non-custodial prize escrows on Base.');
  
  // Branding State
  const [brandPrimary, setBrandPrimary] = useState('#6B5BFF');
  const [brandSecondary, setBrandSecondary] = useState('#00E5FF');
  const [brandAccent, setBrandAccent] = useState('#FF8A00');
  const [headingFont, setHeadingFont] = useState('Orbitron');
  const [bodyFont, setBodyFont] = useState('Inter');
  const [bgStyle, setBgStyle] = useState<'gradient' | 'image' | 'pattern'>('gradient');
  
  // Socials State
  const [socialWebsite, setSocialWebsite] = useState('https://yourproject.com');
  const [socialX, setSocialX] = useState('https://x.com/yourproject');
  const [socialDiscord, setSocialDiscord] = useState('https://discord.gg/yourproject');

  // Games Toggles
  const [gameChess, setGameChess] = useState(true);
  const [gameCheckers, setGameCheckers] = useState(true);
  const [gameLudo, setGameLudo] = useState(true);

  // Advanced Features Toggles
  const [featTournaments, setFeatTournaments] = useState(true);
  const [featLeaderboards, setFeatLeaderboards] = useState(true);
  const [featChat, setFeatChat] = useState(true);
  const [featNftGating, setFeatNftGating] = useState(true);

  // Perks & Rewards State
  const [xpBoostMultiplier, setXpBoostMultiplier] = useState(25);
  const [sponsoredPrizePool, setSponsoredPrizePool] = useState('');

  const activeProject = projects.find(p => p.id === selectedProjectId) || projects[0];

  const handleStartNewProject = () => {
    setProjectName('');
    setProjectSlug('');
    setShortDesc('');
    setDetailedDesc('');
    setCreateStep(1);
    setCurrentScreen('create');
  };

  const handleSaveProject = () => {
    toast.success(`Project "${projectName || 'MetaKnights'}" saved & updated!`, { icon: '✨' });
    setCurrentScreen('dashboard');
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#6B5BFF]/30 select-none">
      <Head>
        <title>Base Sport Fantasy | GaaS - Game as a Service</title>
      </Head>

      {/* ========================================================================= */}
      {/* SCREEN 1: GaaS MASTER DASHBOARD (Frame 1) */}
      {/* ========================================================================= */}
      {currentScreen === 'dashboard' && (
        <div className="max-w-md mx-auto px-4 pt-3 space-y-4">
          
          {/* Top Bar (Frame 1) */}
          <header className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => router.push('/')}
                className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6B5BFF] to-[#00E5FF] flex items-center justify-center shadow-[0_0_15px_rgba(107,91,255,0.5)]">
                  <Layers className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h1 className="text-sm font-black tracking-wide text-white leading-none">GaaS</h1>
                  <span className="text-[10px] text-[#A0AEC0]">Game as a Service</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="relative p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white">
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#6B5BFF]" />
              </button>
              <div className="w-8 h-8 rounded-xl overflow-hidden border border-[#6B5BFF]/50 bg-[#0E1424]">
                <img src="/images/chess_3d.jpg" alt="User" className="w-full h-full object-cover" />
              </div>
            </div>
          </header>

          {/* Hero Banner (Frame 1) */}
          <div className="p-5 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] space-y-3 shadow-2xl relative overflow-hidden">
            <div className="absolute -right-8 -top-8 w-32 h-32 bg-[#6B5BFF]/15 rounded-full blur-2xl pointer-events-none" />
            
            <div className="space-y-1 relative z-10">
              <h2 className="text-xl font-black text-white leading-tight">
                Build. Customize.<br />
                <span className="bg-gradient-to-r from-[#6B5BFF] via-[#A78BFA] to-[#00E5FF] bg-clip-text text-transparent">
                  Engage. Reward.
                </span>
              </h2>
              <p className="text-xs text-[#A0AEC0] leading-relaxed pt-1">
                Create your branded gaming experience for your NFT community. Power engagement with custom games, tournaments & rewards.
              </p>
            </div>

            <button
              onClick={handleStartNewProject}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#407BFF] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(107,91,255,0.4)] transition-transform active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" /> Create New Project
            </button>
          </div>

          {/* Your Projects Section (Frame 1) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Your Projects</h3>
              <button 
                onClick={() => toast('All projects loaded', { icon: '📂' })}
                className="text-xs text-[#6B5BFF] hover:underline font-semibold"
              >
                View All
              </button>
            </div>

            <div className="space-y-2.5">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => {
                    setSelectedProjectId(proj.id);
                    setProjectName(proj.name);
                    setProjectSlug(proj.slug);
                    setCurrentScreen('customization');
                  }}
                  className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#6B5BFF]/50 transition-all cursor-pointer space-y-3 relative overflow-hidden group shadow-lg"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                        <img src={proj.avatar} alt={proj.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-white group-hover:text-[#6B5BFF] transition-colors">
                            {proj.name}
                          </h4>
                          {proj.verified && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8] fill-[#38BDF8]/20" />
                          )}
                        </div>
                        <span className="text-[11px] text-[#A0AEC0] block">{proj.badge}</span>
                      </div>
                    </div>

                    <div className="w-16 h-12 rounded-xl overflow-hidden border border-[#1E293B] opacity-80 group-hover:opacity-100 transition-opacity">
                      <img src={proj.banner} alt="Banner" className="w-full h-full object-cover" />
                    </div>
                  </div>

                  {/* Metrics Row (Holders, Tournaments, Players) */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E293B]/70 text-center text-xs">
                    <div className="flex items-center justify-center gap-1.5 text-[#A0AEC0]">
                      <Users className="w-3.5 h-3.5 text-[#6B5BFF]" />
                      <span className="font-bold text-white font-mono">{proj.holders}</span>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-[#A0AEC0]">
                      <Trophy className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span className="font-bold text-white font-mono">{proj.tournaments}</span>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-[#A0AEC0]">
                      <Crown className="w-3.5 h-3.5 text-[#00E5FF]" />
                      <span className="font-bold text-white font-mono">{proj.players}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* New to GaaS? Educational Card (Frame 1) */}
          <div className="p-4 rounded-3xl bg-gradient-to-r from-[#131C31] to-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-4 shadow-xl">
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-white">New to GaaS?</h4>
              <p className="text-[11px] text-[#A0AEC0] leading-snug">
                Learn how to launch your gaming platform in minutes.
              </p>
              <button
                onClick={() => setShowGuideModal(true)}
                className="px-3 py-1.5 rounded-xl bg-[#6B5BFF]/20 hover:bg-[#6B5BFF]/30 text-[#A78BFA] text-xs font-bold border border-[#6B5BFF]/40 transition-colors"
              >
                View Guide
              </button>
            </div>
            
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#6B5BFF]/20 to-[#00E5FF]/20 border border-[#6B5BFF]/30 flex items-center justify-center flex-shrink-0">
              <Rocket className="w-8 h-8 text-[#A78BFA] animate-pulse" />
            </div>
          </div>

          {/* Frame 1: Bottom Navigation Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#080C14]/95 backdrop-blur-md border-t border-[#1E293B] py-2 px-4">
            <div className="max-w-md mx-auto flex items-center justify-around">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: Layers },
                { id: 'projects', label: 'Projects', icon: Crown },
                { id: 'tournaments', label: 'Tournaments', icon: Trophy },
                { id: 'analytics', label: 'Analytics', icon: BarChart2 },
                { id: 'settings', label: 'Settings', icon: Settings },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = dashboardNavTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setDashboardNavTab(tab.id as any)}
                    className={`flex flex-col items-center gap-1 transition-colors ${
                      active ? 'text-[#6B5BFF]' : 'text-[#6B7280] hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-semibold">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SCREEN 2: CREATE NEW PROJECT (Frame 2) */}
      {/* ========================================================================= */}
      {currentScreen === 'create' && (
        <div className="max-w-md mx-auto px-4 pt-3 space-y-4">
          
          {/* Header */}
          <div className="flex items-center justify-between py-1">
            <button
              onClick={() => setCurrentScreen('dashboard')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Create New Project</h2>
            <div className="w-8" />
          </div>

          {/* 5-Step Stepper (Frame 2) */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B]">
            {[
              { num: 1, label: 'Basic Info' },
              { num: 2, label: 'Collection' },
              { num: 3, label: 'Branding' },
              { num: 4, label: 'Games' },
              { num: 5, label: 'Review' },
            ].map((s) => (
              <button
                key={s.num}
                onClick={() => setCreateStep(s.num as any)}
                className="flex flex-col items-center gap-1 text-[10px] font-bold"
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                  createStep === s.num
                    ? 'border-[#6B5BFF] bg-[#6B5BFF] text-white shadow-[0_0_10px_rgba(107,91,255,0.5)]'
                    : createStep > s.num
                    ? 'border-[#22C55E] bg-[#22C55E]/20 text-[#22C55E]'
                    : 'border-[#1E293B] bg-[#080C14] text-[#6B7280]'
                }`}>
                  {createStep > s.num ? '✓' : s.num}
                </span>
                <span className={createStep === s.num ? 'text-[#6B5BFF]' : 'text-[#6B7280]'}>
                  {s.label}
                </span>
              </button>
            ))}
          </div>

          {/* Form Content (Frame 2) */}
          <div className="space-y-4">
            
            {/* Logo Upload Box */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-white">Project Logo</label>
              <p className="text-[10px] text-[#A0AEC0]">This will represent your project on the platform</p>
              <div className="p-6 rounded-2xl bg-[#0E1424] border border-dashed border-[#1E293B] hover:border-[#6B5BFF] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer">
                <div className="w-10 h-10 rounded-xl bg-[#131C31] flex items-center justify-center text-[#6B5BFF]">
                  <Upload className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-white">Upload Logo</span>
                <span className="text-[10px] text-[#6B7280]">PNG, JPG or GIF. Max 2MB</span>
              </div>
            </div>

            {/* Banner Upload Box */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-white">Project Banner</label>
              <p className="text-[10px] text-[#A0AEC0]">Recommended size: 1200x400px</p>
              <div className="p-6 rounded-2xl bg-[#0E1424] border border-dashed border-[#1E293B] hover:border-[#6B5BFF] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer">
                <div className="w-10 h-10 rounded-xl bg-[#131C31] flex items-center justify-center text-[#00E5FF]">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-white">Upload Banner</span>
                <span className="text-[10px] text-[#6B7280]">PNG, JPG or GIF. Max 5MB</span>
              </div>
            </div>

            {/* Details Form Fields */}
            <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Project Details</h3>
              
              <div>
                <label className="text-xs font-semibold text-white block mb-1">Project Name *</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value);
                    setProjectSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'));
                  }}
                  placeholder="Enter your project name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white placeholder:text-[#6B7280] focus:border-[#6B5BFF] outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-white block mb-1">Project Slug *</label>
                <input
                  type="text"
                  value={projectSlug}
                  onChange={(e) => setProjectSlug(e.target.value)}
                  placeholder="metaknights"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white placeholder:text-[#6B7280] focus:border-[#6B5BFF] outline-none font-mono"
                />
                <span className="text-[10px] text-[#6B7280] block mt-1">
                  This will be your project URL on the platform: sportfantasy.io/{projectSlug || 'slug'}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-white">Short Description *</label>
                  <span className="text-[10px] text-[#6B7280] font-mono">{shortDesc.length}/120</span>
                </div>
                <textarea
                  rows={2}
                  maxLength={120}
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  placeholder="Describe your project in a few words..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white placeholder:text-[#6B7280] focus:border-[#6B5BFF] outline-none resize-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-white">Detailed Description</label>
                  <span className="text-[10px] text-[#6B7280] font-mono">{detailedDesc.length}/1000</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={detailedDesc}
                  onChange={(e) => setDetailedDesc(e.target.value)}
                  placeholder="Tell your community about your project..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white placeholder:text-[#6B7280] focus:border-[#6B5BFF] outline-none resize-none"
                />
              </div>
            </div>

            {/* Sticky Action Button */}
            <button
              onClick={() => {
                if (!projectName) {
                  toast.error('Please enter a project name');
                  return;
                }
                setCurrentScreen('customization');
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-[0_0_20px_rgba(107,91,255,0.4)] hover:opacity-95 transition-transform active:scale-[0.98]"
            >
              Continue
            </button>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SCREEN 3: PROJECT CUSTOMIZATION (Frame 3) */}
      {/* ========================================================================= */}
      {currentScreen === 'customization' && (
        <div className="max-w-md mx-auto px-4 pt-3 space-y-4">
          
          {/* Header */}
          <div className="flex items-center justify-between py-1">
            <button
              onClick={() => setCurrentScreen('dashboard')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Project Customization</h2>
            <button 
              onClick={() => setCurrentScreen('games')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#6B5BFF] hover:text-white"
            >
              <Sliders className="w-4 h-4" />
            </button>
          </div>

          {/* Sub Navigation Tabs (Frame 3) */}
          <div className="flex rounded-2xl bg-[#0E1424] p-1 border border-[#1E293B] overflow-x-auto no-scrollbar">
            {[
              { id: 'branding', label: 'Branding' },
              { id: 'games', label: 'Games' },
              { id: 'assets', label: 'Assets' },
              { id: 'perks', label: 'Perks' },
              { id: 'rewards', label: 'Rewards' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setCustomizationSubTab(t.id as any);
                  if (t.id === 'games') setCurrentScreen('games');
                }}
                className={`flex-1 min-w-[70px] py-2 rounded-xl text-xs font-bold transition-all ${
                  customizationSubTab === t.id
                    ? 'bg-[#6B5BFF] text-white shadow-md'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Theme Preview Card (Frame 3) */}
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">Theme Preview</span>
            <div className="p-4 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] relative overflow-hidden shadow-2xl space-y-3">
              <div className="relative h-36 rounded-2xl overflow-hidden border border-[#1E293B]">
                <img src="/images/chess_3d.jpg" alt="Theme scene" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-3 flex flex-col justify-between">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-black text-white">{projectName || 'MetaKnights Arena'}</h3>
                    <span className="text-[10px] text-[#A0AEC0]">Powered by Base Sport Fantasy</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => toast.success('Custom Theme Editor opened')}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-md hover:opacity-95"
              >
                Customize Theme
              </button>
            </div>
          </div>

          {/* Brand Colors (Frame 3) */}
          <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Brand Colors</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] text-[#A0AEC0] block mb-1">Primary</span>
                <div 
                  onClick={() => setBrandPrimary('#6B5BFF')}
                  className="h-10 rounded-xl flex items-center justify-center text-[10px] font-mono font-bold text-white cursor-pointer shadow-md"
                  style={{ backgroundColor: brandPrimary }}
                >
                  {brandPrimary}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#A0AEC0] block mb-1">Secondary</span>
                <div 
                  onClick={() => setBrandSecondary('#00E5FF')}
                  className="h-10 rounded-xl flex items-center justify-center text-[10px] font-mono font-bold text-black cursor-pointer shadow-md"
                  style={{ backgroundColor: brandSecondary }}
                >
                  {brandSecondary}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#A0AEC0] block mb-1">Accent</span>
                <div 
                  onClick={() => setBrandAccent('#FF8A00')}
                  className="h-10 rounded-xl flex items-center justify-center text-[10px] font-mono font-bold text-white cursor-pointer shadow-md"
                  style={{ backgroundColor: brandAccent }}
                >
                  {brandAccent}
                </div>
              </div>
            </div>
          </div>

          {/* Typography (Frame 3) */}
          <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Typography</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-[#A0AEC0] block mb-1">Heading Font</label>
                <select
                  value={headingFont}
                  onChange={(e) => setHeadingFont(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                >
                  <option value="Orbitron">Orbitron</option>
                  <option value="Inter">Inter</option>
                  <option value="Cinzel">Cinzel</option>
                  <option value="Outfit">Outfit</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#A0AEC0] block mb-1">Body Font</label>
                <select
                  value={bodyFont}
                  onChange={(e) => setBodyFont(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                >
                  <option value="Inter">Inter</option>
                  <option value="Roboto">Roboto</option>
                  <option value="Outfit">Outfit</option>
                </select>
              </div>
            </div>
          </div>

          {/* Background Visual Style (Frame 3) */}
          <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Background</h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'gradient', label: 'Gradient', preview: 'from-purple-900 via-indigo-950 to-black' },
                { id: 'image', label: 'Image', preview: 'from-blue-900 to-black' },
                { id: 'pattern', label: 'Pattern', preview: 'from-emerald-900 to-black' },
              ].map((bg) => (
                <button
                  key={bg.id}
                  onClick={() => setBgStyle(bg.id as any)}
                  className={`p-3 rounded-2xl border text-center space-y-2 transition-all ${
                    bgStyle === bg.id
                      ? 'border-[#6B5BFF] bg-[#6B5BFF]/10 shadow-[0_0_12px_rgba(107,91,255,0.4)]'
                      : 'border-[#1E293B] bg-[#080C14]'
                  }`}
                >
                  <div className={`w-full h-8 rounded-lg bg-gradient-to-r ${bg.preview}`} />
                  <span className="text-xs font-bold text-white block">{bg.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Project Socials (Frame 3) */}
          <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Project Socials</h3>
            
            <div>
              <label className="text-[10px] text-[#A0AEC0] block mb-1">Website URL</label>
              <input
                type="text"
                value={socialWebsite}
                onChange={(e) => setSocialWebsite(e.target.value)}
                placeholder="https://yourproject.com"
                className="w-full px-3.5 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] text-[#A0AEC0] block mb-1">X (Twitter) URL</label>
              <input
                type="text"
                value={socialX}
                onChange={(e) => setSocialX(e.target.value)}
                placeholder="https://x.com/yourproject"
                className="w-full px-3.5 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] text-[#A0AEC0] block mb-1">Discord Invite Link</label>
              <input
                type="text"
                value={socialDiscord}
                onChange={(e) => setSocialDiscord(e.target.value)}
                placeholder="https://discord.gg/yourproject"
                className="w-full px-3.5 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
              />
            </div>
          </div>

          {/* Sticky Save & Continue */}
          <button
            onClick={() => setCurrentScreen('games')}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-[0_0_20px_rgba(107,91,255,0.4)] hover:opacity-95 transition-transform active:scale-[0.98]"
          >
            Save & Continue
          </button>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SCREEN 4: GAMES & FEATURES (Frame 4) */}
      {/* ========================================================================= */}
      {currentScreen === 'games' && (
        <div className="max-w-md mx-auto px-4 pt-3 space-y-4">
          
          {/* Header */}
          <div className="flex items-center justify-between py-1">
            <button
              onClick={() => setCurrentScreen('customization')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Games & Features</h2>
            <div className="w-8" />
          </div>

          {/* Sub Navigation Tabs (Frame 4) */}
          <div className="flex rounded-2xl bg-[#0E1424] p-1 border border-[#1E293B] overflow-x-auto no-scrollbar">
            {[
              { id: 'games', label: 'Games' },
              { id: 'assets', label: 'Assets' },
              { id: 'perks', label: 'Perks' },
              { id: 'rewards', label: 'Rewards' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setCustomizationSubTab(t.id as any);
                  if (t.id === 'assets' || t.id === 'perks' || t.id === 'rewards') setCurrentScreen(t.id as any);
                }}
                className={`flex-1 min-w-[75px] py-2 rounded-xl text-xs font-bold transition-all ${
                  customizationSubTab === t.id
                    ? 'bg-[#6B5BFF] text-white shadow-md'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Select Games Section (Frame 4) */}
          <div className="space-y-2">
            <div className="px-1">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Select Games</h3>
              <p className="text-[10px] text-[#A0AEC0]">Choose the games you want to enable for your community</p>
            </div>

            <div className="space-y-2.5">
              
              {/* Game 1: Chess */}
              <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-lg flex-shrink-0">
                    👑
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-white">Chess</h4>
                      <CheckCircle2 className="w-3 h-3 text-[#38BDF8]" />
                    </div>
                    <span className="text-[10px] text-[#A0AEC0]">Classic strategy game</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => router.push('/customization')}
                    className="px-2.5 py-1 rounded-lg bg-[#131C31] hover:bg-[#1E293B] text-[10px] font-bold text-white border border-[#1E293B]"
                  >
                    Customize
                  </button>
                  <button 
                    onClick={() => setGameChess(!gameChess)}
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      gameChess ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      gameChess ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              </div>

              {/* Game 2: Checkers */}
              <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-lg flex-shrink-0">
                    🔴
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Checkers</h4>
                    <span className="text-[10px] text-[#A0AEC0]">Strategy and tactics</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => router.push('/customization')}
                    className="px-2.5 py-1 rounded-lg bg-[#131C31] hover:bg-[#1E293B] text-[10px] font-bold text-white border border-[#1E293B]"
                  >
                    Customize
                  </button>
                  <button 
                    onClick={() => setGameCheckers(!gameCheckers)}
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      gameCheckers ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      gameCheckers ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              </div>

              {/* Game 3: Ludo */}
              <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-lg flex-shrink-0">
                    🎲
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Ludo</h4>
                    <span className="text-[10px] text-[#A0AEC0]">Fun for everyone</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => router.push('/customization')}
                    className="px-2.5 py-1 rounded-lg bg-[#131C31] hover:bg-[#1E293B] text-[10px] font-bold text-white border border-[#1E293B]"
                  >
                    Customize
                  </button>
                  <button 
                    onClick={() => setGameLudo(!gameLudo)}
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      gameLudo ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      gameLudo ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              </div>

            </div>
          </div>

          {/* Coming Soon Games (Frame 4) */}
          <div className="space-y-2">
            <div className="px-1">
              <h3 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider">Coming Soon Games</h3>
              <p className="text-[10px] text-[#6B7280]">More games will be available soon</p>
            </div>

            <div className="space-y-2 opacity-60">
              {[
                { name: 'Connect Four', desc: 'Classic strategy game', icon: '🔵' },
                { name: 'Tic Tac Toe', desc: 'Quick and fun', icon: '❌' },
                { name: 'Card Battle', desc: 'Strategy card game', icon: '🃏' },
              ].map((g) => (
                <div
                  key={g.name}
                  className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-base">{g.icon}</span>
                    <div>
                      <h4 className="text-xs font-bold text-white">{g.name}</h4>
                      <span className="text-[10px] text-[#A0AEC0]">{g.desc}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#6B7280]" />
                    <div className="w-10 h-5 rounded-full bg-[#1E293B] p-0.5">
                      <div className="w-4 h-4 rounded-full bg-[#6B7280]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Advanced Features (Frame 4) */}
          <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Advanced Features</h3>

            <div className="space-y-2.5">
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#6B5BFF]" /> Live Tournaments
                  </h4>
                  <p className="text-[10px] text-[#A0AEC0]">Run tournaments for your community</p>
                </div>
                <button 
                  onClick={() => setFeatTournaments(!featTournaments)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    featTournaments ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    featTournaments ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <BarChart2 className="w-3.5 h-3.5 text-[#00E5FF]" /> Leaderboards
                  </h4>
                  <p className="text-[10px] text-[#A0AEC0]">Custom leaderboards & rankings</p>
                </div>
                <button 
                  onClick={() => setFeatLeaderboards(!featLeaderboards)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    featLeaderboards ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    featLeaderboards ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#22C55E]" /> Community Chat
                  </h4>
                  <p className="text-[10px] text-[#A0AEC0]">In-game chat for your players</p>
                </div>
                <button 
                  onClick={() => setFeatChat(!featChat)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    featChat ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    featChat ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#FACC15]" /> NFT Gating
                  </h4>
                  <p className="text-[10px] text-[#A0AEC0]">Restrict access to verified NFT holders</p>
                </div>
                <button 
                  onClick={() => setFeatNftGating(!featNftGating)}
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    featNftGating ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    featNftGating ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

            </div>
          </div>

          {/* Sticky Save & Continue */}
          <button
            onClick={handleSaveProject}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-[0_0_20px_rgba(107,91,255,0.4)] hover:opacity-95 transition-transform active:scale-[0.98]"
          >
            Save & Continue
          </button>

        </div>
      )}

      {/* ========================================================================= */}
      {/* GUIDE MODAL: "How to launch your gaming platform in minutes" */}
      {/* ========================================================================= */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0E1424] border border-[#1E293B] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <Rocket className="w-5 h-5 text-[#6B5BFF]" />
                <h3 className="text-sm font-bold text-white">GaaS Quickstart Guide</h3>
              </div>
              <button onClick={() => setShowGuideModal(false)} className="p-1 text-[#A0AEC0] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#A0AEC0]">
              <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-1">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#6B5BFF]/20 text-[#6B5BFF] flex items-center justify-center text-[10px]">1</span>
                  Connect NFT Collection
                </h4>
                <p className="text-[11px]">Import your collection from OpenSea on Base, Ethereum, Polygon, or Robinhood.</p>
              </div>

              <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-1">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#00E5FF]/20 text-[#00E5FF] flex items-center justify-center text-[10px]">2</span>
                  Brand Your 3D Games
                </h4>
                <p className="text-[11px]">Choose custom colors, 3D chess pieces, checkers crowns, and board finishes.</p>
              </div>

              <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-1">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center text-[10px]">3</span>
                  Launch Sponsored Leagues
                </h4>
                <p className="text-[11px]">Deposit Halal-compliant non-custodial prize escrows and invite your community to compete!</p>
              </div>
            </div>

            <Button variant="primary" fullWidth size="sm" onClick={() => setShowGuideModal(false)}>
              Got It, Let&apos;s Build!
            </Button>
          </div>
        </div>
      )}

    </div>
  );
}
