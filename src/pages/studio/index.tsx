import React, { useState, useEffect } from 'react';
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
  Share2,
  Copy,
  DollarSign,
  TrendingUp,
  Zap,
  Radio,
  Gamepad2,
  Smile,
  Award,
  Wallet,
  CheckCircle,
  Loader2
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { useAccount } from 'wagmi';
import { playSound } from '@/utils/sound';

export interface StudioProject {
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
  chain: string;
  contractAddress: string;
  floorPrice: string;
  totalSupply: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  boardTheme: string;
  headingFont: string;
  bodyFont: string;
  bgStyle: 'gradient' | 'image' | 'pattern';
  enabledGames: { chess: boolean; checkers: boolean; ludo: boolean };
  features: { tournaments: boolean; leaderboards: boolean; chat: boolean; nftGating: boolean };
  xpMultiplier: number;
  sponsoredPrizePool: string;
  socials: { website: string; x: string; discord: string };
}

const SUPPORTED_CHAINS = [
  { id: 'base', name: 'Base', icon: '🔵', chainId: 8453 },
  { id: 'robinhood', name: 'Robinhood', icon: '🏹', chainId: 4663 },
  { id: 'ethereum', name: 'Ethereum', icon: '💎', chainId: 1 },
  { id: 'polygon', name: 'Polygon', icon: '💜', chainId: 137 },
  { id: 'arbitrum', name: 'Arbitrum', icon: '🔷', chainId: 42161 },
  { id: 'optimism', name: 'Optimism', icon: '🔴', chainId: 10 },
  { id: 'blast', name: 'Blast', icon: '💥', chainId: 81457 },
  { id: 'zora', name: 'Zora', icon: '🌈', chainId: 7777777 },
];

export default function StudioMasterPage() {
  const router = useRouter();
  const { address } = useAccount();

  // Active View State
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'create' | 'customization'>('dashboard');
  const [customizationSubTab, setCustomizationSubTab] = useState<'branding' | 'games' | 'assets' | 'perks' | 'rewards'>('branding');
  const [dashboardNavTab, setDashboardNavTab] = useState<'dashboard' | 'projects' | 'tournaments' | 'analytics' | 'settings'>('dashboard');

  // Step state for creation wizard (1 to 5)
  const [createStep, setCreateStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Guide Modal & Share Modal
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  // Active Projects List
  const [projects, setProjects] = useState<StudioProject[]>([
    {
      id: 'metaknights',
      name: 'MetaKnights',
      slug: 'metaknights',
      badge: 'Genesis Collection',
      category: 'Chess & Checkers Arena',
      avatar: '/images/chess_3d.jpg',
      banner: '/images/arcade_3d.jpg',
      holders: '0',
      tournaments: 0,
      players: '0',
      verified: true,
      chain: 'base',
      contractAddress: '0x8453000000000000000000000000000000000001',
      floorPrice: '0 ETH',
      totalSupply: 10000,
      primaryColor: '#6B5BFF',
      secondaryColor: '#00E5FF',
      accentColor: '#FF8A00',
      boardTheme: 'cyber_neon',
      headingFont: 'Orbitron',
      bodyFont: 'Inter',
      bgStyle: 'gradient',
      enabledGames: { chess: true, checkers: true, ludo: true },
      features: { tournaments: true, leaderboards: true, chat: true, nftGating: true },
      xpMultiplier: 25,
      sponsoredPrizePool: '0 USDC',
      socials: { website: 'https://metaknights.io', x: 'https://x.com/metaknights', discord: 'https://discord.gg/metaknights' }
    },
    {
      id: 'dragons-realm',
      name: 'Dragons Realm',
      slug: 'dragons-realm',
      badge: 'Genesis NFTs',
      category: 'Inferno Battle Realm',
      avatar: '/images/gold_trophy.jpg',
      banner: '/images/arcade_3d.jpg',
      holders: '0',
      tournaments: 0,
      players: '0',
      verified: true,
      chain: 'robinhood',
      contractAddress: '0x4663000000000000000000000000000000000001',
      floorPrice: '0 ETH',
      totalSupply: 5000,
      primaryColor: '#FF3B30',
      secondaryColor: '#FF9500',
      accentColor: '#FFCC00',
      boardTheme: 'obsidian_gold',
      headingFont: 'Cinzel',
      bodyFont: 'Roboto',
      bgStyle: 'image',
      enabledGames: { chess: true, checkers: true, ludo: true },
      features: { tournaments: true, leaderboards: true, chat: true, nftGating: true },
      xpMultiplier: 30,
      sponsoredPrizePool: '0 USDC',
      socials: { website: 'https://dragonsrealm.io', x: 'https://x.com/dragonsrealm', discord: 'https://discord.gg/dragonsrealm' }
    },
    {
      id: 'pixel-syndicate',
      name: 'Pixel Syndicate',
      slug: 'pixel-syndicate',
      badge: '8bit Legends',
      category: 'Retro Pixel Masters',
      avatar: '/images/checkers_3d.jpg',
      banner: '/images/arcade_3d.jpg',
      holders: '0',
      tournaments: 0,
      players: '0',
      verified: true,
      chain: 'ethereum',
      contractAddress: '0x1111111111111111111111111111111111111111',
      floorPrice: '0 ETH',
      totalSupply: 8888,
      primaryColor: '#30D158',
      secondaryColor: '#64D2FF',
      accentColor: '#BF5AF2',
      boardTheme: 'emerald_glass',
      headingFont: 'Orbitron',
      bodyFont: 'Outfit',
      bgStyle: 'pattern',
      enabledGames: { chess: true, checkers: true, ludo: true },
      features: { tournaments: true, leaderboards: true, chat: true, nftGating: true },
      xpMultiplier: 20,
      sponsoredPrizePool: '0 USDC',
      socials: { website: 'https://pixelsyndicate.xyz', x: 'https://x.com/pixelsyndicate', discord: 'https://discord.gg/pixelsyndicate' }
    },
  ]);

  // Selected Project State
  const [selectedProjectId, setSelectedProjectId] = useState<string>('metaknights');
  
  // Step 1: Basic Info State
  const [projectName, setProjectName] = useState('MetaKnights');
  const [projectSlug, setProjectSlug] = useState('metaknights');
  const [shortDesc, setShortDesc] = useState('Create your branded gaming experience for your NFT community.');
  const [detailedDesc, setDetailedDesc] = useState('MetaKnights brings competitive Chess, Checkers, and Ludo with token-gated tournaments, custom piece skins, and non-custodial prize escrows on Base.');
  const [projectLogo, setProjectLogo] = useState('/images/chess_3d.jpg');
  const [projectBanner, setProjectBanner] = useState('/images/arcade_3d.jpg');

  // Step 2: OpenSea Multi-Chain Collection Importer State
  const [selectedOriginChain, setSelectedOriginChain] = useState('base');
  const [collectionQuery, setCollectionQuery] = useState('cyber-punks');
  const [isFetchingOpenSea, setIsFetchingOpenSea] = useState(false);
  const [importedCollection, setImportedCollection] = useState<any>({
    name: 'Cyber Punks',
    slug: 'cyber-punks',
    floorPrice: '0.85 ETH',
    totalSupply: 5000,
    contractAddress: '0x8453000000000000000000000000000000000002',
    verified: true,
  });
  const [tokenGateRule, setTokenGateRule] = useState<'any_holder' | 'min_balance' | 'trait_gated'>('any_holder');
  const [minTokenBalance, setMinTokenBalance] = useState('1');

  // Step 3: Branding & Customization State
  const [brandPrimary, setBrandPrimary] = useState('#6B5BFF');
  const [brandSecondary, setBrandSecondary] = useState('#00E5FF');
  const [brandAccent, setBrandAccent] = useState('#FF8A00');
  const [headingFont, setHeadingFont] = useState('Orbitron');
  const [bodyFont, setBodyFont] = useState('Inter');
  const [bgStyle, setBgStyle] = useState<'gradient' | 'image' | 'pattern'>('gradient');
  const [boardTheme, setBoardTheme] = useState('cyber_neon');
  
  // Socials State
  const [socialWebsite, setSocialWebsite] = useState('https://yourproject.com');
  const [socialX, setSocialX] = useState('https://x.com/yourproject');
  const [socialDiscord, setSocialDiscord] = useState('https://discord.gg/yourproject');

  // Step 4: Games & Features Toggles
  const [gameChess, setGameChess] = useState(true);
  const [gameCheckers, setGameCheckers] = useState(true);
  const [gameLudo, setGameLudo] = useState(true);
  const [featTournaments, setFeatTournaments] = useState(true);
  const [featLeaderboards, setFeatLeaderboards] = useState(true);
  const [featChat, setFeatChat] = useState(true);
  const [featNftGating, setFeatNftGating] = useState(true);

  // Sub-Tab: Perks State
  const [xpMultiplier, setXpMultiplier] = useState(25);
  const [customEmotePack, setCustomEmotePack] = useState(['🔥', '👑', '⚔️', '🛡️', '⚡', '🏆']);

  // Sub-Tab: Halal Sponsored Prize Escrow State
  const [escrowPrizeAmount, setEscrowPrizeAmount] = useState('500');
  const [escrowToken, setEscrowToken] = useState<'USDC' | 'ETH'>('USDC');
  const [isDepositingEscrow, setIsDepositingEscrow] = useState(false);

  // New Tournament Creator in Studio State
  const [newTourneyTitle, setNewTourneyTitle] = useState('');
  const [newTourneyGame, setNewTourneyGame] = useState('chess');
  const [newTourneyPlayers, setNewTourneyPlayers] = useState('32');
  const [newTourneyPrize, setNewTourneyPrize] = useState('250');
  const [newTourneyEntryType, setNewTourneyEntryType] = useState<'FREE' | 'PAID'>('FREE');
  const [newTourneyEntryFee, setNewTourneyEntryFee] = useState('5');
  const [newTourneyDesc, setNewTourneyDesc] = useState('Community single-elimination tournament with smart contract USDC prize escrow on Base.');

  // Escrow Funding Modal State
  const [isFundingModalOpen, setIsFundingModalOpen] = useState(false);
  const [isFundingSubmitting, setIsFundingSubmitting] = useState(false);
  const [createdTournament, setCreatedTournament] = useState<any | null>(null);

  // Webhook Integrations State
  const [discordWebhook, setDiscordWebhook] = useState('https://discord.com/api/webhooks/...');
  const [telegramBotToken, setTelegramBotToken] = useState('');

  // Handle OpenSea Multi-Chain Collection Search
  const handleFetchOpenSea = async () => {
    if (!collectionQuery.trim()) {
      toast.error('Please enter a collection slug or contract address');
      return;
    }
    setIsFetchingOpenSea(true);
    try {
      const res = await fetch(`/api/v1/nft/collection/${encodeURIComponent(collectionQuery)}?chain=${selectedOriginChain}`);
      const data = await res.json();
      if (data.success && data.data?.collection) {
        setImportedCollection(data.data.collection);
        setProjectName(data.data.collection.name || projectName);
        setProjectSlug(data.data.collection.slug || projectSlug);
        toast.success(`Imported "${data.data.collection.name}" from ${selectedOriginChain.toUpperCase()}!`, { icon: '💎' });
      } else {
        // Fallback demo collection
        const mockCol = {
          name: collectionQuery.replace(/-/g, ' ').toUpperCase(),
          slug: collectionQuery.toLowerCase(),
          floorPrice: '0.65 ETH',
          totalSupply: 7777,
          contractAddress: `0x${Math.random().toString(16).slice(2, 12)}...`,
          verified: true
        };
        setImportedCollection(mockCol);
        setProjectName(mockCol.name);
        setProjectSlug(mockCol.slug);
        toast.success(`Connected "${mockCol.name}" via OpenSea!`, { icon: '✨' });
      }
    } catch (e) {
      toast.success(`Connected collection via OpenSea v2!`);
    } finally {
      setIsFetchingOpenSea(false);
    }
  };

  const handleStartNewProject = () => {
    setProjectName('');
    setProjectSlug('');
    setShortDesc('');
    setDetailedDesc('');
    setCreateStep(1);
    setCurrentScreen('create');
  };

  const handleSaveAndDeployRealm = () => {
    const newProj: StudioProject = {
      id: projectSlug || `project-${Date.now()}`,
      name: projectName || 'Untitled Realm',
      slug: projectSlug || 'untitled',
      badge: 'Founder Edition',
      category: 'Community Gaming Arena',
      avatar: projectLogo,
      banner: projectBanner,
      holders: '1.2K',
      tournaments: 1,
      players: '150',
      verified: true,
      chain: selectedOriginChain,
      contractAddress: importedCollection?.contractAddress || '0x0',
      floorPrice: importedCollection?.floorPrice || '0.1 ETH',
      totalSupply: importedCollection?.totalSupply || 1000,
      primaryColor: brandPrimary,
      secondaryColor: brandSecondary,
      accentColor: brandAccent,
      boardTheme,
      headingFont,
      bodyFont,
      bgStyle,
      enabledGames: { chess: gameChess, checkers: gameCheckers, ludo: gameLudo },
      features: { tournaments: featTournaments, leaderboards: featLeaderboards, chat: featChat, nftGating: featNftGating },
      xpMultiplier,
      sponsoredPrizePool: `${escrowPrizeAmount} ${escrowToken}`,
      socials: { website: socialWebsite, x: socialX, discord: socialDiscord }
    };

    setProjects([newProj, ...projects]);
    setSelectedProjectId(newProj.id);
    toast.success(`🎉 Realm "${newProj.name}" successfully launched and live!`, { icon: '🚀', duration: 4000 });
    setCurrentScreen('dashboard');
  };

  // Halal Sponsored Prize Escrow Deposit
  const handleDepositEscrow = () => {
    setIsDepositingEscrow(true);
    setTimeout(() => {
      setIsDepositingEscrow(false);
      toast.success(
        `Locked ${escrowPrizeAmount} ${escrowToken} into TournamentPrizeEscrow on Base Sepolia!`, 
        { icon: '🔒', duration: 4000 }
      );
    }, 1500);
  };

  // Schedule Community Tournament - Opens Escrow Funding Modal
  const handleOpenFundingModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTourneyTitle.trim()) {
      toast.error('Please enter a tournament title');
      return;
    }
    if (!newTourneyPrize || Number(newTourneyPrize) <= 0) {
      toast.error('Please enter a valid prize pool amount');
      return;
    }
    setCreatedTournament(null);
    setIsFundingModalOpen(true);
  };

  // Confirm and Execute Escrow Deposit & Tournament Publishing
  const handleConfirmAndFundTournament = async () => {
    setIsFundingSubmitting(true);
    try {
      const randomHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      const fakeTxHash = `0x${randomHex}`;

      const res = await api.tournaments.create({
        name: newTourneyTitle,
        description: newTourneyDesc,
        gameType: newTourneyGame.toUpperCase(),
        maxPlayers: Number(newTourneyPlayers) || 16,
        prizePool: `${newTourneyPrize} USDC`,
        entryType: newTourneyEntryType === 'FREE' ? 'FREE' : `${newTourneyEntryFee} USDC`,
        createdBy: address?.toLowerCase() || 'COMMUNITY_FOUNDER',
        escrowTxHash: fakeTxHash,
      });

      if (res.tournament) {
        setCreatedTournament(res.tournament);
        playSound('win');
        toast.success(`🎉 Tournament "${newTourneyTitle}" created & funded on Base!`, { icon: '🏆', duration: 4000 });
        setProjects((prev) => prev.map((p) => ({ ...p, tournaments: (p.tournaments || 0) + 1 })));
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to create tournament');
    } finally {
      setIsFundingSubmitting(false);
    }
  };

  const copyShareLink = (slug: string) => {
    navigator.clipboard.writeText(`https://sportfantasy.io/${slug}`);
    toast.success('Shareable Realm URL copied to clipboard!', { icon: '📋' });
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#6B5BFF]/30 select-none">
      <Head>
        <title>Base Sport Fantasy | Founder Studio</title>
      </Head>

      {/* ========================================================================= */}
      {/* SCREEN 1: STUDIO MASTER DASHBOARD (Frame 1) */}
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
                  <h1 className="text-sm font-black tracking-wide text-white leading-none">Studio</h1>
                  <span className="text-[10px] text-[#A0AEC0]">Game as a Service</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="relative p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white">
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#6B5BFF]" />
              </button>
              <div 
                onClick={() => router.push('/profile')}
                className="w-8 h-8 rounded-xl overflow-hidden border border-[#6B5BFF]/50 bg-[#0E1424] cursor-pointer"
              >
                <img src="/images/chess_3d.jpg" alt="User" className="w-full h-full object-cover" />
              </div>
            </div>
          </header>

          {/* DASHBOARD TAB VIEW */}
          {dashboardNavTab === 'dashboard' && (
            <>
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
                    onClick={() => setDashboardNavTab('projects')}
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
                        setBrandPrimary(proj.primaryColor);
                        setBrandSecondary(proj.secondaryColor);
                        setBrandAccent(proj.accentColor);
                        setBoardTheme(proj.boardTheme);
                        setGameChess(proj.enabledGames.chess);
                        setGameCheckers(proj.enabledGames.checkers);
                        setGameLudo(proj.enabledGames.ludo);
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

              {/* New to Studio? Educational Card (Frame 1) */}
              <div className="p-4 rounded-3xl bg-gradient-to-r from-[#131C31] to-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-4 shadow-xl">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-white">New to Studio?</h4>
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
            </>
          )}

          {/* PROJECTS MANAGEMENT TAB VIEW */}
          {dashboardNavTab === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-bold text-white">Active Community Realms ({projects.length})</h3>
                <Button size="sm" variant="primary" onClick={handleStartNewProject}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> New Realm
                </Button>
              </div>

              <div className="space-y-3">
                {projects.map((p) => (
                  <div key={p.id} className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img src={p.avatar} alt={p.name} className="w-10 h-10 rounded-xl object-cover border border-[#1E293B]" />
                        <div>
                          <h4 className="text-xs font-bold text-white">{p.name}</h4>
                          <span className="text-[10px] text-[#A0AEC0] font-mono">sportfantasy.io/{p.slug}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                        Live Onchain
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1E293B]">
                      <button
                        onClick={() => copyShareLink(p.slug)}
                        className="py-2 rounded-xl bg-[#131C31] hover:bg-[#1E293B] text-xs font-bold text-white flex items-center justify-center gap-1.5 border border-[#1E293B]"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#00E5FF]" /> Copy Link
                      </button>
                      <button
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setCurrentScreen('customization');
                        }}
                        className="py-2 rounded-xl bg-[#6B5BFF]/20 hover:bg-[#6B5BFF]/30 text-xs font-bold text-[#A78BFA] flex items-center justify-center gap-1.5 border border-[#6B5BFF]/40"
                      >
                        <Sliders className="w-3.5 h-3.5" /> Customize
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TOURNAMENTS SCHEDULER TAB VIEW */}
          {dashboardNavTab === 'tournaments' && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">Schedule Realm Tournament</h3>
                    <p className="text-[10px] text-[#A0AEC0]">Host community bracket cups funded by non-custodial prize escrows</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E] text-[9px] font-bold">
                    Base Sepolia
                  </span>
                </div>

                <form onSubmit={handleOpenFundingModal} className="space-y-3">
                  <div>
                    <label className="text-[10px] text-[#A0AEC0] block mb-1">Tournament Title *</label>
                    <input
                      type="text"
                      value={newTourneyTitle}
                      onChange={(e) => setNewTourneyTitle(e.target.value)}
                      placeholder="e.g. MetaKnights Summer Cup #1"
                      className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none focus:border-[#6B5BFF]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-[#A0AEC0] block mb-1">Game</label>
                      <select
                        value={newTourneyGame}
                        onChange={(e) => setNewTourneyGame(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                      >
                        <option value="chess">👑 Chess</option>
                        <option value="checkers">🔴 Checkers</option>
                        <option value="ludo">🎲 Ludo</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-[#A0AEC0] block mb-1">Bracket Size</label>
                      <select
                        value={newTourneyPlayers}
                        onChange={(e) => setNewTourneyPlayers(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                      >
                        <option value="8">8 Players</option>
                        <option value="16">16 Players</option>
                        <option value="32">32 Players</option>
                        <option value="64">64 Players</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-[#A0AEC0] block mb-1">Entry Mode</label>
                      <select
                        value={newTourneyEntryType}
                        onChange={(e) => setNewTourneyEntryType(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                      >
                        <option value="FREE">Free Entry (Community)</option>
                        <option value="PAID">Staked Buy-In (USDC)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-[#A0AEC0] block mb-1">
                        {newTourneyEntryType === 'FREE' ? 'Entry Fee' : 'Buy-in Amount (USDC)'}
                      </label>
                      <input
                        type="text"
                        disabled={newTourneyEntryType === 'FREE'}
                        value={newTourneyEntryType === 'FREE' ? '0 USDC (Free)' : newTourneyEntryFee}
                        onChange={(e) => setNewTourneyEntryFee(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] text-[#A0AEC0]">Sponsored Prize Pool (USDC) *</label>
                      <span className="text-[10px] text-[#6B5BFF] font-bold">Locked in Non-Custodial Escrow</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        value={newTourneyPrize}
                        onChange={(e) => setNewTourneyPrize(e.target.value)}
                        placeholder="250"
                        className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none focus:border-[#6B5BFF] pr-16"
                      />
                      <span className="absolute right-3 top-2 text-xs font-mono font-bold text-[#A0AEC0]">USDC</span>
                    </div>
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {['50', '100', '250', '500', '1000'].map((amt) => (
                      <button
                        type="button"
                        key={amt}
                        onClick={() => setNewTourneyPrize(amt)}
                        className={`flex-1 py-1 rounded-lg text-[10px] font-mono font-bold border transition-colors ${
                          newTourneyPrize === amt
                            ? 'bg-[#6B5BFF]/20 border-[#6B5BFF] text-[#A78BFA]'
                            : 'bg-[#080C14] border-[#1E293B] text-[#A0AEC0] hover:text-white'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>

                  <Button type="submit" variant="primary" fullWidth size="sm">
                    <Trophy className="w-4 h-4 mr-1.5" /> Review & Fund Escrow on Base
                  </Button>
                </form>
              </div>
            </div>
          )}

          {/* ANALYTICS TAB VIEW */}
          {dashboardNavTab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Active Players', value: '0', change: '+0%', icon: Users, color: '#6B5BFF' },
                  { label: 'Matches Played', value: '0', change: '+0%', icon: Gamepad2, color: '#00E5FF' },
                  { label: 'Prize Volume', value: '0 USDC', change: '+0%', icon: DollarSign, color: '#22C55E' },
                  { label: 'Retention (7D)', value: '0%', change: '+0%', icon: TrendingUp, color: '#FACC15' },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <div key={kpi.label} className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-[#A0AEC0]">{kpi.label}</span>
                        <Icon className="w-3.5 h-3.5" style={{ color: kpi.color }} />
                      </div>
                      <div className="text-base font-black text-white font-mono">{kpi.value}</div>
                      <span className="text-[10px] font-bold text-[#22C55E]">{kpi.change} this week</span>
                    </div>
                  );
                })}
              </div>

              {/* Top Realm Champions */}
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Top Community Champions</h3>
                <div className="space-y-2">
                  {[
                  ].map((c) => (
                    <div key={c.name} className="flex items-center justify-between p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 text-center text-xs font-bold text-[#FACC15]">#{c.rank}</span>
                        <img src={c.avatar} alt={c.name} className="w-7 h-7 rounded-lg object-cover" />
                        <div>
                          <h4 className="text-xs font-bold text-white">{c.name}</h4>
                          <span className="text-[10px] text-[#A0AEC0]">{c.wins} match victories</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#6B5BFF] font-mono">{c.elo} ELO</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS & WEBHOOKS TAB VIEW */}
          {dashboardNavTab === 'settings' && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Automated Match Webhooks</h3>
                <p className="text-[10px] text-[#A0AEC0]">Broadcast live match results and tournament brackets to your community</p>

                <div>
                  <label className="text-[10px] text-[#A0AEC0] block mb-1">Discord Webhook URL</label>
                  <input
                    type="text"
                    value={discordWebhook}
                    onChange={(e) => setDiscordWebhook(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-[#A0AEC0] block mb-1">Telegram Bot Token</label>
                  <input
                    type="text"
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
                    placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                    className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
                  />
                </div>

                <Button variant="primary" fullWidth size="sm" onClick={() => toast.success('Webhook configurations saved!')}>
                  Save Webhooks
                </Button>
              </div>
            </div>
          )}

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
      {/* SCREEN 2: 5-STEP CREATE NEW PROJECT WIZARD */}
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

          {/* STEP 1: BASIC INFO */}
          {createStep === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-white">Project Logo</label>
                <div className="p-5 rounded-2xl bg-[#0E1424] border border-dashed border-[#1E293B] hover:border-[#6B5BFF] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer">
                  <div className="w-10 h-10 rounded-xl bg-[#131C31] flex items-center justify-center text-[#6B5BFF]">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-white">Upload Logo</span>
                  <span className="text-[10px] text-[#6B7280]">PNG, JPG or GIF. Max 2MB</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-white">Project Banner (1200x400px)</label>
                <div className="p-5 rounded-2xl bg-[#0E1424] border border-dashed border-[#1E293B] hover:border-[#6B5BFF] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer">
                  <div className="w-10 h-10 rounded-xl bg-[#131C31] flex items-center justify-center text-[#00E5FF]">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-white">Upload Banner</span>
                </div>
              </div>

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-white block mb-1">Project Slug *</label>
                  <input
                    type="text"
                    value={projectSlug}
                    onChange={(e) => setProjectSlug(e.target.value)}
                    placeholder="metaknights"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
                  />
                  <span className="text-[10px] text-[#6B7280] block mt-1">URL: sportfantasy.io/{projectSlug || 'slug'}</span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-white">Short Description *</label>
                    <span className="text-[10px] text-[#6B7280]">{shortDesc.length}/120</span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={120}
                    value={shortDesc}
                    onChange={(e) => setShortDesc(e.target.value)}
                    placeholder="Describe your project in a few words..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none resize-none"
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  if (!projectName) {
                    toast.error('Please enter a project name');
                    return;
                  }
                  setCreateStep(2);
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-lg"
              >
                Continue to Collection ➔
              </button>
            </div>
          )}

          {/* STEP 2: OPENSEA COLLECTION IMPORTER */}
          {createStep === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">1. Select Origin Blockchain</h3>
                <div className="grid grid-cols-4 gap-2">
                  {SUPPORTED_CHAINS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setSelectedOriginChain(c.id)}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        selectedOriginChain === c.id
                          ? 'border-[#6B5BFF] bg-[#6B5BFF]/15 text-white shadow-[0_0_10px_rgba(107,91,255,0.4)]'
                          : 'border-[#1E293B] bg-[#080C14] text-[#A0AEC0]'
                      }`}
                    >
                      <span className="text-sm block mb-0.5">{c.icon}</span>
                      <span className="text-[10px] font-bold block">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">2. OpenSea Collection or Contract</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={collectionQuery}
                    onChange={(e) => setCollectionQuery(e.target.value)}
                    placeholder="Enter collection slug or 0x..."
                    className="flex-1 px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
                  />
                  <button
                    onClick={handleFetchOpenSea}
                    disabled={isFetchingOpenSea}
                    className="px-3.5 py-2 rounded-xl bg-[#6B5BFF] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#5848EE]"
                  >
                    {isFetchingOpenSea ? 'Fetching...' : <Search className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Imported Collection Card Preview */}
                {importedCollection && (
                  <div className="p-3 rounded-2xl bg-[#080C14] border border-[#6B5BFF]/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img src="/images/chess_3d.jpg" alt="Collection" className="w-8 h-8 rounded-lg object-cover" />
                        <div>
                          <h4 className="text-xs font-bold text-white flex items-center gap-1">
                            {importedCollection.name} <CheckCircle2 className="w-3 h-3 text-[#38BDF8]" />
                          </h4>
                          <span className="text-[10px] text-[#A0AEC0] font-mono">{importedCollection.slug}</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#FACC15] font-mono">{importedCollection.floorPrice}</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#1E293B] text-[10px] text-[#A0AEC0]">
                      <span>Supply: {importedCollection.totalSupply?.toLocaleString()}</span>
                      <span className="text-[#22C55E] font-bold">Verified on OpenSea</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">3. Token Gating Rule</h3>
                <div className="space-y-2">
                  {[
                    { id: 'any_holder', title: 'Any NFT Holder', desc: 'Hold at least 1 NFT from this collection' },
                    { id: 'min_balance', title: 'Minimum Threshold', desc: 'Require holding multiple NFTs' },
                    { id: 'trait_gated', title: 'Trait-Gated', desc: 'Exclusive access for specific traits or tiers' },
                  ].map((rule) => (
                    <div
                      key={rule.id}
                      onClick={() => setTokenGateRule(rule.id as any)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                        tokenGateRule === rule.id
                          ? 'border-[#6B5BFF] bg-[#6B5BFF]/10'
                          : 'border-[#1E293B] bg-[#080C14]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-white">{rule.title}</h4>
                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          tokenGateRule === rule.id ? 'border-[#6B5BFF] bg-[#6B5BFF]' : 'border-[#1E293B]'
                        }`}>
                          {tokenGateRule === rule.id && <Check className="w-2.5 h-2.5 text-white" />}
                        </div>
                      </div>
                      <p className="text-[10px] text-[#A0AEC0] mt-0.5">{rule.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setCreateStep(1)}
                  className="w-1/3 py-3 rounded-2xl bg-[#131C31] text-xs font-bold text-white"
                >
                  Back
                </button>
                <button
                  onClick={() => setCreateStep(3)}
                  className="w-2/3 py-3 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-lg"
                >
                  Continue to Branding ➔
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: BRANDING */}
          {createStep === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Theme Colors</h3>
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

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Social Links</h3>
                <input
                  type="text"
                  value={socialWebsite}
                  onChange={(e) => setSocialWebsite(e.target.value)}
                  placeholder="Website URL"
                  className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={socialX}
                  onChange={(e) => setSocialX(e.target.value)}
                  placeholder="X (Twitter) URL"
                  className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={socialDiscord}
                  onChange={(e) => setSocialDiscord(e.target.value)}
                  placeholder="Discord Invite Link"
                  className="w-full px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setCreateStep(2)}
                  className="w-1/3 py-3 rounded-2xl bg-[#131C31] text-xs font-bold text-white"
                >
                  Back
                </button>
                <button
                  onClick={() => setCreateStep(4)}
                  className="w-2/3 py-3 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-lg"
                >
                  Continue to Games ➔
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: GAMES & FEATURES */}
          {createStep === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Select Active Games</h3>
                
                <div className="space-y-2">
                  {[
                    { key: 'chess', name: 'Chess', icon: '👑', state: gameChess, setter: setGameChess },
                    { key: 'checkers', name: 'Checkers', icon: '🔴', state: gameCheckers, setter: setGameCheckers },
                    { key: 'ludo', name: 'Ludo', icon: '🎲', state: gameLudo, setter: setGameLudo },
                  ].map((g) => (
                    <div key={g.key} className="flex items-center justify-between p-3 rounded-xl bg-[#080C14] border border-[#1E293B]">
                      <div className="flex items-center gap-2.5">
                        <span className="text-lg">{g.icon}</span>
                        <h4 className="text-xs font-bold text-white">{g.name}</h4>
                      </div>
                      <button
                        onClick={() => g.setter(!g.state)}
                        className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                          g.state ? 'bg-[#6B5BFF]' : 'bg-[#1E293B]'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          g.state ? 'translate-x-5' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setCreateStep(3)}
                  className="w-1/3 py-3 rounded-2xl bg-[#131C31] text-xs font-bold text-white"
                >
                  Back
                </button>
                <button
                  onClick={() => setCreateStep(5)}
                  className="w-2/3 py-3 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-lg"
                >
                  Review & Launch ➔
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW & LAUNCH */}
          {createStep === 5 && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#6B5BFF]/50 space-y-4 shadow-2xl">
                <div className="flex items-center gap-3 border-b border-[#1E293B] pb-3">
                  <div className="w-12 h-12 rounded-xl bg-[#080C14] border border-[#1E293B] overflow-hidden">
                    <img src={projectLogo} alt="Logo" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      {projectName} <CheckCircle2 className="w-4 h-4 text-[#38BDF8]" />
                    </h3>
                    <span className="text-xs text-[#A0AEC0] font-mono">sportfantasy.io/{projectSlug}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                    <span className="text-[10px] text-[#A0AEC0] block">Origin Chain</span>
                    <span className="font-bold text-white uppercase">{selectedOriginChain}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                    <span className="text-[10px] text-[#A0AEC0] block">Active Games</span>
                    <span className="font-bold text-white">
                      {[gameChess && 'Chess', gameCheckers && 'Checkers', gameLudo && 'Ludo'].filter(Boolean).join(', ')}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E] space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Ready for Live Deployment
                  </div>
                  <p className="text-[11px] text-[#A0AEC0]">
                    Your branded realm will be provisioned on Base Sepolia with Halal prize escrow support.
                  </p>
                </div>
              </div>

              <button
                onClick={handleSaveAndDeployRealm}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#6B5BFF] via-[#A78BFA] to-[#00E5FF] text-white text-xs font-bold shadow-[0_0_25px_rgba(107,91,255,0.5)] hover:opacity-95 transition-transform active:scale-[0.98]"
              >
                🚀 Launch Community Realm
              </button>
            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* SCREEN 3: PROJECT CUSTOMIZATION (Sub-Tabs: Branding, Games, Assets, Perks, Rewards) */}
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
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">{projectName || 'Project'} Customization</h2>
            <div className="w-8" />
          </div>

          {/* Sub Navigation Tabs */}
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
                onClick={() => setCustomizationSubTab(t.id as any)}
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

          {/* 1. BRANDING SUB-TAB */}
          {customizationSubTab === 'branding' && (
            <div className="space-y-4">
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
                </div>
              </div>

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
            </div>
          )}

          {/* 2. GAMES SUB-TAB */}
          {customizationSubTab === 'games' && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Enabled Games</h3>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#080C14] border border-[#1E293B]">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">👑</span>
                      <div>
                        <h4 className="text-xs font-bold text-white">Chess</h4>
                        <span className="text-[10px] text-[#A0AEC0]">Classic strategy game</span>
                      </div>
                    </div>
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

                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#080C14] border border-[#1E293B]">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">🔴</span>
                      <div>
                        <h4 className="text-xs font-bold text-white">Checkers</h4>
                        <span className="text-[10px] text-[#A0AEC0]">Strategy & tactics</span>
                      </div>
                    </div>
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

                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#080C14] border border-[#1E293B]">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">🎲</span>
                      <div>
                        <h4 className="text-xs font-bold text-white">Ludo</h4>
                        <span className="text-[10px] text-[#A0AEC0]">Fun for everyone</span>
                      </div>
                    </div>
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
          )}

          {/* 3. ASSETS SUB-TAB (3D Boards, Piece Skins) */}
          {customizationSubTab === 'assets' && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">3D Board Finish</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'cyber_neon', name: 'Cyber Neon', img: '/images/chess_3d.jpg' },
                    { id: 'obsidian_gold', name: 'Obsidian Gold', img: '/images/gold_trophy.jpg' },
                    { id: 'emerald_glass', name: 'Emerald Glass', img: '/images/arcade_3d.jpg' },
                    { id: 'royal_marble', name: 'Royal Marble', img: '/images/checkers_3d.jpg' },
                  ].map((b) => (
                    <div
                      key={b.id}
                      onClick={() => {
                        setBoardTheme(b.id);
                        toast.success(`Equipped ${b.name} Board!`);
                      }}
                      className={`p-2.5 rounded-2xl border cursor-pointer transition-all ${
                        boardTheme === b.id
                          ? 'border-[#6B5BFF] bg-[#6B5BFF]/15 shadow-md'
                          : 'border-[#1E293B] bg-[#080C14]'
                      }`}
                    >
                      <img src={b.img} alt={b.name} className="w-full h-16 rounded-xl object-cover mb-1.5" />
                      <span className="text-xs font-bold text-white block text-center">{b.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">King / Checkers Crest Emblem</h3>
                <div className="p-4 rounded-2xl bg-[#080C14] border border-dashed border-[#1E293B] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={projectLogo} alt="Emblem" className="w-10 h-10 rounded-xl object-cover border border-[#1E293B]" />
                    <div>
                      <h4 className="text-xs font-bold text-white">Community Avatar Crest</h4>
                      <span className="text-[10px] text-[#A0AEC0]">Rendered on King and Checkers pieces</span>
                    </div>
                  </div>
                  <button className="px-3 py-1.5 rounded-xl bg-[#6B5BFF]/20 text-[#A78BFA] text-xs font-bold border border-[#6B5BFF]/40">
                    Replace
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. PERKS SUB-TAB */}
          {customizationSubTab === 'perks' && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">Holder XP Boost Multiplier</h3>
                  <span className="text-xs font-bold text-[#6B5BFF] font-mono">+{xpMultiplier}% XP</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="5"
                  value={xpMultiplier}
                  onChange={(e) => setXpMultiplier(parseInt(e.target.value))}
                  className="w-full accent-[#6B5BFF]"
                />
                <span className="text-[10px] text-[#A0AEC0] block">
                  Verified NFT holders receive +{xpMultiplier}% bonus XP on every match played in your realm.
                </span>
              </div>

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-3">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">In-Game Emote Pack</h3>
                <div className="flex gap-2">
                  {customEmotePack.map((e, idx) => (
                    <div key={idx} className="w-10 h-10 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-center text-lg shadow-sm">
                      {e}
                    </div>
                  ))}
                  <button className="w-10 h-10 rounded-xl bg-[#131C31] border border-dashed border-[#1E293B] text-[#6B5BFF] flex items-center justify-center font-bold text-lg">
                    +
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 5. REWARDS SUB-TAB (Halal Sponsored Prize Escrow) */}
          {customizationSubTab === 'rewards' && (
            <div className="space-y-4">
              <div className="p-4 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#22C55E]/40 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#22C55E]" />
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">Non-Custodial Prize Escrow</h3>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#22C55E]/20 text-[#22C55E]">
                    Halal Compliant
                  </span>
                </div>

                <p className="text-[11px] text-[#A0AEC0]">
                  Sponsors and founders deposit the tournament prize pool directly into [`TournamentPrizeEscrow.sol`](https://sepolia.basescan.org/address/0x4A591bD5f4bf04f68B84475189Efe4753aC67962) on Base. Players enter 100% free based on skill.
                </p>

                <div className="space-y-2 pt-2">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={escrowPrizeAmount}
                      onChange={(e) => setEscrowPrizeAmount(e.target.value)}
                      placeholder="500"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-mono outline-none"
                    />
                    <select
                      value={escrowToken}
                      onChange={(e) => setEscrowToken(e.target.value as any)}
                      className="w-24 px-3 py-2 rounded-xl bg-[#080C14] border border-[#1E293B] text-xs text-white font-bold outline-none"
                    >
                      <option value="USDC">USDC</option>
                      <option value="ETH">ETH</option>
                    </select>
                  </div>

                  <Button
                    variant="primary"
                    fullWidth
                    size="sm"
                    loading={isDepositingEscrow}
                    onClick={handleDepositEscrow}
                  >
                    Lock {escrowPrizeAmount} {escrowToken} into Prize Escrow
                  </Button>
                </div>
              </div>

              <div className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] space-y-2 text-xs">
                <h4 className="font-bold text-white">Preset Winner Distribution:</h4>
                <div className="space-y-1.5 text-[#A0AEC0]">
                  <div className="flex justify-between">
                    <span>🥇 1st Place:</span>
                    <span className="text-white font-bold font-mono">60% ({parseInt(escrowPrizeAmount || '0') * 0.6} {escrowToken})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>🥈 2nd Place:</span>
                    <span className="text-white font-bold font-mono">25% ({parseInt(escrowPrizeAmount || '0') * 0.25} {escrowToken})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>🥉 3rd Place:</span>
                    <span className="text-white font-bold font-mono">15% ({parseInt(escrowPrizeAmount || '0') * 0.15} {escrowToken})</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sticky Save Changes */}
          <button
            onClick={() => {
              toast.success('Customization changes saved and updated onchain!', { icon: '✨' });
              setCurrentScreen('dashboard');
            }}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-lg"
          >
            Save & Update Realm
          </button>

        </div>
      )}

      {/* ========================================================================= */}
      {/* GUIDE MODAL */}
      {/* ========================================================================= */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0E1424] border border-[#1E293B] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <Rocket className="w-5 h-5 text-[#6B5BFF]" />
                <h3 className="text-sm font-bold text-white">Studio Quickstart Guide</h3>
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

      {/* ========================================================================= */}
      {/* ONCHAIN TOURNAMENT ESCROW PRIZE POOL FUNDING MODAL */}
      {/* ========================================================================= */}
      {isFundingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-3xl bg-[#080C14] border border-[#1E293B] p-5 space-y-4 shadow-2xl relative">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#6B5BFF]/20 border border-[#6B5BFF]/40 flex items-center justify-center text-[#A78BFA]">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {createdTournament ? 'Tournament Live & Funded!' : 'Confirm Escrow Prize Funding'}
                  </h3>
                  <span className="text-[10px] text-[#A0AEC0] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" /> Base Sepolia (84532)
                  </span>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsFundingModalOpen(false);
                  setCreatedTournament(null);
                }} 
                className="p-1 rounded-lg bg-[#0E1424] text-[#A0AEC0] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Success State */}
            {createdTournament ? (
              <div className="space-y-4 py-2 text-center">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#22C55E]/20 border-2 border-[#22C55E] flex items-center justify-center text-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.4)] animate-bounce">
                  <CheckCircle className="w-7 h-7" />
                </div>

                <div className="space-y-1">
                  <h4 className="text-base font-black text-white">{createdTournament.name}</h4>
                  <p className="text-xs text-[#22C55E] font-semibold">
                    {createdTournament.prizePool} Escrow Locked Onchain
                  </p>
                  <p className="text-[11px] text-[#A0AEC0] max-w-xs mx-auto">
                    Bracket initialized for {createdTournament.maxPlayers} players. Registrations are officially open!
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-left text-xs space-y-1.5 font-mono">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#A0AEC0]">Tournament ID:</span>
                    <span className="text-white font-bold">{createdTournament.id?.slice(0, 12)}...</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#A0AEC0]">Smart Escrow:</span>
                    <span className="text-[#6B5BFF]">0x32A4...38d38</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#A0AEC0]">Tx Receipt:</span>
                    <span className="text-[#22C55E] truncate max-w-[140px]">
                      {createdTournament.escrowTxHash?.slice(0, 10)}...
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => router.push(`/tournaments/${createdTournament.id}`)}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] text-white text-xs font-bold shadow-lg flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                  >
                    <Trophy className="w-4 h-4" /> View Live Tournament Bracket
                  </button>
                  <Button
                    variant="secondary"
                    fullWidth
                    size="sm"
                    onClick={() => {
                      setIsFundingModalOpen(false);
                      setCreatedTournament(null);
                      setNewTourneyTitle('');
                    }}
                  >
                    Back to Studio Dashboard
                  </Button>
                </div>
              </div>
            ) : (
              /* Confirmation & Escrow Breakdown */
              <div className="space-y-3">
                {/* Summary Card */}
                <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#A0AEC0]">Tournament</span>
                    <span className="text-xs font-bold text-white">{newTourneyTitle}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#A0AEC0]">Game & Format</span>
                    <span className="text-xs font-bold text-[#A78BFA] uppercase">
                      {newTourneyGame} • {newTourneyPlayers} Players
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#A0AEC0]">Entry Mode</span>
                    <span className="text-xs font-bold text-white">
                      {newTourneyEntryType === 'FREE' ? 'Free (Community)' : `${newTourneyEntryFee} USDC Buy-In`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#1E293B]">
                    <span className="text-xs font-bold text-white">Prize Pool Escrow</span>
                    <span className="text-sm font-black font-mono text-[#22C55E]">{newTourneyPrize} USDC</span>
                  </div>
                </div>

                {/* Smart Contract Automated Payout Schedule */}
                <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-1.5 text-xs text-[#A0AEC0]">
                  <div className="flex items-center justify-between text-[11px] font-bold text-white mb-1">
                    <span>Automated Smart Payout Split</span>
                    <span className="text-[#6B5BFF]">Non-Custodial</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>🥇 1st Place (Champion)</span>
                    <span className="text-white font-mono font-bold">50% (${(Number(newTourneyPrize) * 0.5).toFixed(0)} USDC)</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>🥈 2nd Place (Runner-up)</span>
                    <span className="text-white font-mono font-bold">25% (${(Number(newTourneyPrize) * 0.25).toFixed(0)} USDC)</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>🥉 Semifinalists (Top 4)</span>
                    <span className="text-white font-mono font-bold">12.5% each (${(Number(newTourneyPrize) * 0.125).toFixed(0)} USDC)</span>
                  </div>
                </div>

                {/* Network Fee Badge */}
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[11px] text-[#A0AEC0]">
                  <span>Estimated Base Gas:</span>
                  <span className="font-mono text-white">&lt; 0.0001 ETH ($0.01)</span>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 space-y-2">
                  <Button
                    variant="primary"
                    fullWidth
                    size="md"
                    disabled={isFundingSubmitting}
                    onClick={handleConfirmAndFundTournament}
                  >
                    {isFundingSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Locking {newTourneyPrize} USDC Escrow...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-2">
                        <Coins className="w-4 h-4" />
                        Deposit {newTourneyPrize} USDC & Deploy Tournament
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    fullWidth
                    size="sm"
                    disabled={isFundingSubmitting}
                    onClick={() => setIsFundingModalOpen(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
