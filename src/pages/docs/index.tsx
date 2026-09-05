import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
import { 
  ArrowLeft, 
  Search, 
  Sparkles, 
  Coins, 
  Gamepad2, 
  Pickaxe, 
  Cpu, 
  Trophy, 
  ShieldCheck, 
  Layers, 
  ChevronRight, 
  BookOpen,
  Clock,
  Swords,
  AlertTriangle,
  Award,
  ExternalLink,
  Copy,
  Check,
  Code2,
  HelpCircle,
  Zap,
  Terminal,
  Compass,
  FileText,
  Smartphone,
  Flame,
  Globe,
  Wallet,
  Menu,
  X
} from 'lucide-react';

interface DocSection {
  id: string;
  category: string;
  title: string;
  summary: string;
  breadcrumbs: string[];
  content: React.ReactNode;
}

export default function DocsPage() {
  const router = useRouter();
  const { theme, toggleTheme, isLush } = useTheme();

  const [activeCategory, setActiveCategory] = useState<string>('get-started');
  const [activeSectionId, setActiveSectionId] = useState<string>('intro');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Keyboard shortcut Ctrl+K / Cmd+K for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Top Nav Categories
  const categories = [
    { id: 'get-started', label: 'Get Started' },
    { id: 'games', label: 'Arcade Arena' },
    { id: 'tournaments', label: 'Tournaments & Escrow' },
    { id: 'nft-gating', label: 'NFT & Continuous Gating' },
    { id: 'tokenomics', label: 'Tokenomics' },
    { id: 'roadmap', label: 'Protocol Roadmap' },
    { id: 'contracts', label: 'Smart Contracts & Specs' }
  ];

  // All Documentation Sections
  const docSections: DocSection[] = useMemo(() => [
    // ----------------------------------------------------
    // CATEGORY: GET STARTED
    // ----------------------------------------------------
    {
      id: 'intro',
      category: 'get-started',
      title: 'What is NexPlay?',
      summary: 'The competitive skill-gaming and on-chain esports protocol built natively on Base L2.',
      breadcrumbs: ['Get Started', 'Introduction'],
      content: (
        <div className="space-y-6">
          <p className="text-sm sm:text-base leading-relaxed text-slate-300">
            <strong>NexPlay</strong> is a decentralized, skill-based Web3 gaming platform built natively on <strong>Base L2</strong>. We bridge classic competitive board and arcade games (Chess, Checkers, Ludo, Poker, and Racing) with transparent on-chain smart contract escrows, verifiable player rankings, and automated tournament prize settlements.
          </p>

          {/* Value Props Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-3">
                <Zap className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-100 mb-1">Sub-Second Finality on Base</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Transactions settle on Base L2 in under a second with sub-cent gas fees, enabling real-time wagering, gasless approvals, and instant payouts.
              </p>
            </div>

            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-100 mb-1">Server-Authoritative Anti-Cheat</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Deterministic game engines validate every move on the server and smart contracts, completely preventing client-side state manipulation and bot injection.
              </p>
            </div>

            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-3">
                <Trophy className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-100 mb-1">Trustless Prize Escrow</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Prize pools are locked in audited smart contracts (<code className="text-amber-300">TournamentPrizeEscrow.sol</code>) and automatically released directly to winners upon match certification.
              </p>
            </div>

            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-100 mb-1">Continuous NFT Gating</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Multi-stage cryptographic holding validation ensures exclusive tournaments remain gated to genuine collectors across the entire competition duration.
              </p>
            </div>
          </div>

          <div className={`p-4 rounded-2xl border flex items-start gap-3.5 ${isLush ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200' : 'bg-blue-950/30 border-blue-800/40 text-blue-200'}`}>
            <Compass className="w-5 h-5 shrink-0 mt-0.5 text-cyan-400" />
            <div className="space-y-1 text-xs">
              <strong className="text-slate-100 block">Quick Navigation Tip</strong>
              <p className="text-slate-300">
                Explore the sidebar tabs to learn how to connect your wallet, participate in bracket tournaments, or read the progressive protocol roadmap.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'quickstart-guide',
      category: 'get-started',
      title: 'Quickstart: Connect & Play',
      summary: 'A step-by-step guide to connecting your wallet, acquiring test funds, and joining your first match.',
      breadcrumbs: ['Get Started', 'Quickstart Guide'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            Getting started on NexPlay takes less than 30 seconds. Follow the three steps below to enter the live arena.
          </p>

          <div className="space-y-4">
            {/* Step 1 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/20 border-emerald-800/40' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="flex items-center gap-3 mb-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold font-mono">01</span>
                <h4 className="font-bold text-sm text-slate-100">Connect Connected Wallet / Social Login</h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed ml-10">
                Click <strong>Connect Wallet</strong> on the home screen. NexPlay supports Coinbase Smart Wallet, MetaMask, Rainbow, Farcaster Frame login, and email/social auth via Privy. An embedded Base wallet is generated automatically for non-crypto native players.
              </p>
            </div>

            {/* Step 2 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/20 border-emerald-800/40' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="flex items-center gap-3 mb-2">
                <span className="w-7 h-7 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-xs font-bold font-mono">02</span>
                <h4 className="font-bold text-sm text-slate-100">Claim Daily Streak & Practice in Bot Arena</h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed ml-10">
                Claim your daily XP bonus from the top navbar streak icon. Warm up your tactics in single-player Bot Practice mode without risking tokens or rating points.
              </p>
            </div>

            {/* Step 3 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/20 border-emerald-800/40' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="flex items-center gap-3 mb-2">
                <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-bold font-mono">03</span>
                <h4 className="font-bold text-sm text-slate-100">Enter Ranked 1v1 Battle or Tournament Cup</h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed ml-10">
                Navigate to <strong>Tournament</strong> or <strong>1v1 Battle</strong>. Choose from Chess 3D, Checkers 3D, or Ludo 3D. When your match is ready, check in within 5 minutes and battle for on-chain USDC prize pools.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // CATEGORY: ARCADE ARENA
    // ----------------------------------------------------
    {
      id: 'games-overview',
      category: 'games',
      title: 'Arcade Arena Games',
      summary: 'Detailed rules, timers, and mechanics for Chess 3D, Checkers 3D, and Ludo 3D.',
      breadcrumbs: ['Arcade Arena', 'Game Suite'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            Every game in NexPlay runs on high-performance deterministic client engines with real-time WebSocket state synchronization.
          </p>

          <div className="space-y-4">
            {/* Chess */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-emerald-400" />
                  <h4 className="font-bold text-sm text-slate-100">Chess 3D (Tactical Arena)</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">FIDE Standard</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Full standard international chess rules with castling, en passant, and pawn promotion. 5-minute rapid blitz clocks per player with instant forfeit on timeout. Real-time board evaluation and engine anti-cheat monitoring.
              </p>
            </div>

            {/* Checkers */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-cyan-400" />
                  <h4 className="font-bold text-sm text-slate-100">Checkers 3D (Multi-Jump Speed)</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">American Standard</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                8x8 board with mandatory capture sequences and crowning mechanics for King pieces. Fast 45-second turn timers designed for high-intensity quick-thinking matches.
              </p>
            </div>

            {/* Ludo */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-amber-400" />
                  <h4 className="font-bold text-sm text-slate-100">Ludo 3D (Multiplayer Token Race)</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30">2 to 4 Players</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Server-validated cryptographic random dice rolls (`keccak256` entropy seeds). Rolling a 6 grants a bonus turn. Knocking opponent tokens sends them back to the yard. First player to navigate all 4 tokens to the home triangle wins.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // CATEGORY: TOURNAMENTS & ESCROW
    // ----------------------------------------------------
    {
      id: 'tournaments-rules',
      category: 'tournaments',
      title: 'Tournament Formats & Smart Escrow',
      summary: 'Complete rules for Single Elimination Knockouts, Leaderboard Leagues, Check-in Windows, and Prize Settlement.',
      breadcrumbs: ['Tournaments & Escrow', 'Rulebook & Settlement'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            Tournaments on NexPlay are fully automated. Brackets advance programmatically and prizes are released on-chain via smart contracts.
          </p>

          <div className="space-y-4">
            {/* Single Elimination */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm mb-2">
                <Swords className="w-4 h-4" />
                <h4>1. Single-Elimination Knockout (100% Real Players)</h4>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li>• <strong>Zero Synthetic BYEs:</strong> Tournaments launch only when 100% of seed slots are filled by authentic participants.</li>
                <li>• <strong>Binary Bracket Advancement:</strong> Winners advance to the next round slot (<code className="text-cyan-300">R[N+1]-M[ceil(M/2)]</code>).</li>
                <li>• <strong>Sudden Death:</strong> A single match loss eliminates a participant from championship contention.</li>
              </ul>
            </div>

            {/* Check-In & Forfeit */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-2">
                <Clock className="w-4 h-4" />
                <h4>2. 5-Minute Check-In & No-Show Forfeit Policy</h4>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li>• <strong>Check-In Countdown:</strong> When a match round is ready, both competitors have a strict <strong>5-minute check-in window</strong>.</li>
                <li>• <strong>Auto-Forfeit Claim:</strong> If an opponent fails to check in after 5 minutes, the checked-in player can immediately claim an instant forfeit victory.</li>
                <li>• <strong>Disconnection Grace:</strong> In active gameplay, a 30-second reconnection window prevents accidental drop forfeitures.</li>
              </ul>
            </div>

            {/* Prize Payouts */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm mb-2">
                <Award className="w-4 h-4" />
                <h4>3. Prize Pool Distribution Tiers</h4>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs mb-3">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-xs block font-bold text-amber-300">🥇 1st Place</span>
                  <span className="font-mono font-bold text-slate-100">50% Pool</span>
                </div>
                <div className="p-2 rounded-xl bg-slate-500/10 border border-slate-500/20">
                  <span className="text-xs block font-bold text-slate-300">🥈 2nd Place</span>
                  <span className="font-mono font-bold text-slate-100">25% Pool</span>
                </div>
                <div className="p-2 rounded-xl bg-orange-500/10 border border-orange-500/20">
                  <span className="text-xs block font-bold text-orange-300">🥉 3rd & 4th</span>
                  <span className="font-mono font-bold text-slate-100">7.5% Each</span>
                </div>
                <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                  <span className="text-xs block font-bold text-indigo-300">🎖️ 5th – 8th</span>
                  <span className="font-mono font-bold text-slate-100">2.5% Each</span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Settled automatically from <code className="text-emerald-300">TournamentPrizeEscrow.sol</code> upon championship conclusion.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // CATEGORY: NFT & CONTINUOUS GATING
    // ----------------------------------------------------
    {
      id: 'nft-holding-spec',
      category: 'nft-gating',
      title: 'Continuous NFT Holding Policy',
      summary: 'Multi-stage on-chain verification preventing flash-loan dumping during active tournaments.',
      breadcrumbs: ['NFT & Gating', 'Continuous Verification'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            Unlike legacy platforms that only check token ownership during entry registration, NexPlay enforces <strong>Continuous 4-Stage On-Chain Verification</strong>. If a player transfers or sells the required NFT at any point during the tournament, they are disqualified at the next gate.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 font-bold text-xs text-emerald-400 mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Gate 1: Entry Registration</span>
              </div>
              <p className="text-xs text-slate-400">
                Multi-RPC fallback query confirms <code className="text-emerald-300">balanceOf(wallet) &gt; 0</code> before reserving a tournament seed.
              </p>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 font-bold text-xs text-cyan-400 mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Gate 2: Match Check-In</span>
              </div>
              <p className="text-xs text-slate-400">
                Validated during the 5-minute pre-match window. Rejects check-in with <code className="text-rose-400">403 NFT_HOLDING_REQUIRED</code> if sold.
              </p>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 font-bold text-xs text-amber-400 mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Gate 3: Match Launch</span>
              </div>
              <p className="text-xs text-slate-400">
                Both competitors are re-verified prior to game socket handshake and clock start.
              </p>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-center gap-2 font-bold text-xs text-purple-400 mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Gate 4: Score Settlement</span>
              </div>
              <p className="text-xs text-slate-400">
                Winner must still hold the token before the server certifies the score and advances the seed.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // CATEGORY: TOKENOMICS
    // ----------------------------------------------------
    {
      id: 'tokenomics-overview',
      category: 'tokenomics',
      title: '$NEX Token Economy',
      summary: 'Utility, deflationary fee burn, staking discounts, and Proof-of-Gameplay mining emission schedule.',
      breadcrumbs: ['Tokenomics', '$NEX Token'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            <code>$NEX</code> is the native utility, staking, and governance token powering the NexPlay ecosystem on Base L2.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <span className="text-slate-400 block mb-1 font-mono">Total Hard Cap</span>
              <strong className="text-base text-amber-300 font-mono">1,000,000,000 $NEX</strong>
            </div>
            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <span className="text-slate-400 block mb-1 font-mono">Network Layer</span>
              <strong className="text-base text-cyan-300 font-mono">Base L2 (8453)</strong>
            </div>
            <div className={`p-3.5 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <span className="text-slate-400 block mb-1 font-mono">Token Standard</span>
              <strong className="text-base text-emerald-300 font-mono">ERC-20 + Votes + Permit</strong>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <h4 className="font-bold text-sm text-slate-100">Core Utilities:</h4>
            <ul className="space-y-2 text-slate-300">
              <li className="flex items-start gap-2">
                <Coins className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Buy-in Discounts:</strong> 25% discount on tournament entry fees and wager rake when paid in $NEX.</span>
              </li>
              <li className="flex items-start gap-2">
                <Flame className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span><strong>Deflationary Burn:</strong> 15% of all platform tournament rake is automatically bought back and burned on-chain.</span>
              </li>
              <li className="flex items-start gap-2">
                <Pickaxe className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span><strong>Proof-of-Gameplay Emissions:</strong> Emitted programmatically to active players completing verified competitive matches.</span>
              </li>
            </ul>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // CATEGORY: PROTOCOL ROADMAP (ORDERED BY COMPLEXITY)
    // ----------------------------------------------------
    {
      id: 'roadmap-tiers',
      category: 'roadmap',
      title: 'Strategic Protocol Roadmap (2026 – 2027)',
      summary: 'Ordered strictly by architectural complexity: from fundamental tokenomics to decentralized edge compute.',
      breadcrumbs: ['Protocol Roadmap', 'Complexity Matrix'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            Our strategic milestones are arranged progressively from baseline token contracts to cutting-edge Zero-Knowledge edge provers.
          </p>

          <div className="space-y-4">
            {/* Tier 1 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono text-amber-400 font-bold uppercase tracking-wider block">Tier 1 • Simplest</span>
                  <h4 className="font-bold text-sm text-slate-100">$NEX Token Deployment on Base L2</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">Phase 1: Q3 2026</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                Standard ERC-20 token deployment with OpenZeppelin <code>ERC20Votes</code>, gasless approvals (<code>ERC20Permit</code>), and automated fee burn integration.
              </p>
              <span className="text-[11px] font-mono text-emerald-400">Complexity: ⭐ Low (Standard EVM Contract)</span>
            </div>

            {/* Tier 2 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono text-purple-400 font-bold uppercase tracking-wider block">Tier 2 • Simple</span>
                  <h4 className="font-bold text-sm text-slate-100">Genesis NFT Collection on Base L2</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">Phase 1: Q3 2026</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                10,000 cyberpunk utility assets minted via ERC-721A. Unlocks VIP tournaments, continuous 4-stage gating, 3D character avatars, and move-mining multipliers.
              </p>
              <span className="text-[11px] font-mono text-emerald-400">Complexity: ⭐⭐ Low-Medium (ERC-721A + Metadata)</span>
            </div>

            {/* Tier 3 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono text-orange-400 font-bold uppercase tracking-wider block">Tier 3 • Moderate</span>
                  <h4 className="font-bold text-sm text-slate-100">Automated Seasonal & League Competitions</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">Phase 2: Q4 2026</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                30-day esports seasons with automated divisional promotions (Bronze → NexMaster), ELO rating decay curves, and smart contract escrow payouts.
              </p>
              <span className="text-[11px] font-mono text-emerald-400">Complexity: ⭐⭐⭐ Medium (Escrow Automation & Scheduled Crons)</span>
            </div>

            {/* Tier 4 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">Tier 4 • Complex</span>
                  <h4 className="font-bold text-sm text-slate-100">Next-Gen Game Suite Expansion</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">Phase 3: Q1 2027</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                Provably fair Texas Hold'em (SRA/Shamir commutative cryptography), 3D WebGL kart racing with Rapier3D physics, and 2.5D arcade fighting with GGPO frame rollback netcode.
              </p>
              <span className="text-[11px] font-mono text-emerald-400">Complexity: ⭐⭐⭐⭐ High (Rollback Netcode & Mental Poker)</span>
            </div>

            {/* Tier 5 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono text-blue-400 font-bold uppercase tracking-wider block">Tier 5 • Advanced</span>
                  <h4 className="font-bold text-sm text-slate-100">Proof-of-Gameplay (PoG) In-Game Move Mining</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">Phase 4: Q2 2027</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                Every competitive move calculates a cryptographic state hash. Batched into episodic Merkle trees for gasless EIP-712 reward vouchers claimable against the $NEX Vault.
              </p>
              <span className="text-[11px] font-mono text-emerald-400">Complexity: ⭐⭐⭐⭐⭐ Advanced (State Channels & Merkle Proofs)</span>
            </div>

            {/* Tier 6 */}
            <div className={`p-4 rounded-2xl border ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800'}`}>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono text-pink-400 font-bold uppercase tracking-wider block">Tier 6 • Hardest / Frontier</span>
                  <h4 className="font-bold text-sm text-slate-100">Move Block Solving & Edge Compute Routing</h4>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">Phase 5: Q3+ 2027</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                Complex gameplay moves double as verification proofs for Zero-Knowledge (ZK-STARK) computations. Client nodes validate concurrent matches via background WASM WebWorkers.
              </p>
              <span className="text-[11px] font-mono text-emerald-400">Complexity: ⭐⭐⭐⭐⭐⭐ Frontier (ZK Circuits & Edge Provers)</span>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // CATEGORY: SMART CONTRACTS & SPECS
    // ----------------------------------------------------
    {
      id: 'contracts-spec',
      category: 'contracts',
      title: 'Smart Contracts & Network Specs',
      summary: 'Base L2 contract addresses, ABIs, RPC endpoints, and architectural parameters.',
      breadcrumbs: ['Smart Contracts', 'Base L2 Specs'],
      content: (
        <div className="space-y-6">
          <p className="text-sm leading-relaxed text-slate-300">
            NexPlay contracts are deployed on <strong>Base Mainnet</strong> (Chain ID: 8453) and <strong>Base Sepolia</strong> testnet.
          </p>

          <div className="space-y-3">
            <h4 className="font-bold text-sm text-slate-100">Network Parameters:</h4>
            <div className={`p-3.5 rounded-2xl border font-mono text-xs space-y-1.5 ${isLush ? 'bg-emerald-950/40 border-emerald-800/50' : 'bg-black/60 border-slate-800'}`}>
              <div className="flex justify-between">
                <span className="text-slate-400">Network Name:</span>
                <span className="text-cyan-300 font-bold">Base Mainnet</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Chain ID:</span>
                <span className="text-cyan-300">8453</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Currency Symbol:</span>
                <span className="text-cyan-300">ETH</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Block Explorer:</span>
                <a href="https://basescan.org" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline flex items-center gap-1">
                  <span>basescan.org</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-100">Escrow Contract Interface:</h4>
              <button
                onClick={() => copyToClipboard('0x5287BCD4a35F3E174E2c91A151a74BfD9Ef95C4F', 'contract-addr')}
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
              >
                {copiedCode === 'contract-addr' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode === 'contract-addr' ? 'Copied' : 'Copy Address'}</span>
              </button>
            </div>
            <pre className="p-3.5 rounded-2xl bg-black/80 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
{`// TournamentPrizeEscrow Interface
function fundTournament(string memory tournamentId, address tokenAddress, uint256 amount) external payable;
function settleTournament(string memory tournamentId, address[] memory winners, uint256[] memory amounts) external;
function verifyContinuousHolding(address player, address collection) external view returns (bool);`}
            </pre>
          </div>
        </div>
      )
    }
  ], [isLush, copiedCode]);

  // Current Active Section
  const currentSection = docSections.find((s) => s.id === activeSectionId) || docSections[0];

  // Filtered Sections for Left Navigation
  const filteredNavSections = docSections.filter((s) => s.category === activeCategory);

  // Search Results Filter
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return docSections.filter(
      (s) => s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [searchQuery, docSections]);

  return (
    <div className={`min-h-screen font-sans ${isLush ? 'bg-[#06110a] text-slate-100' : 'bg-[#07090e] text-slate-100'}`}>
      <Head>
        <title>{currentSection.title} | NexPlay Documentation</title>
        <meta name="description" content="Comprehensive protocol documentation, developer guides, tournament rules, and strategic roadmap for NexPlay on Base." />
      </Head>

      {/* ======================================================== */}
      {/* 1. TOP GLOBAL NAVBAR (Base Docs Style)                   */}
      {/* ======================================================== */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-xl px-4 sm:px-6 py-3 flex items-center justify-between ${
        isLush ? 'bg-[#0a1811]/95 border-emerald-800/40' : 'bg-[#0a0d14]/95 border-slate-800/80'
      }`}>
        {/* Left: Brand Logo & Title */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div 
            onClick={() => router.push('/')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-md flex-shrink-0">
              <img
                src="/NEXPLAY_logo.jpg"
                alt="NexPlay Logo"
                className="w-full h-full object-cover rounded-[10px]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-base tracking-tight text-white group-hover:text-cyan-400 transition-colors">
                nexplay
              </span>
              <span className="text-[11px] font-mono uppercase px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                docs
              </span>
            </div>
          </div>
        </div>

        {/* Center: Search Bar (Base Docs style) */}
        <div className="hidden sm:flex flex-1 max-w-md mx-6">
          <button
            onClick={() => setIsSearchOpen(true)}
            className={`w-full px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs transition-all ${
              isLush 
                ? 'bg-emerald-950/40 border-emerald-800/50 text-slate-400 hover:border-emerald-600' 
                : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Search protocol docs, rules, APIs...</span>
            </div>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Right: Actions & Return to App */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => router.push('/download')}
            className="hidden sm:flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
            <span>Download APK</span>
          </button>

          <button
            onClick={() => router.push('/tournaments')}
            className="hidden lg:flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Tournaments</span>
          </button>

          <a
            href="https://github.com/Expat-Q/base-miniapp-v2"
            target="_blank"
            rel="noreferrer"
            className="hidden md:flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>GitHub</span>
          </a>

          <button
            onClick={() => router.push('/')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-game flex items-center gap-1.5 transition-all shadow-md active:scale-95 ${
              isLush 
                ? 'bg-gradient-to-r from-emerald-500 to-green-600 text-black hover:brightness-110' 
                : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:brightness-110'
            }`}
          >
            <span>Enter App</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. SUB-HEADER CATEGORY TABS (Base Docs Style)            */}
      {/* ======================================================== */}
      <div className={`border-b overflow-x-auto no-scrollbar px-4 sm:px-6 py-2 flex items-center gap-1.5 ${
        isLush ? 'bg-[#08150d] border-emerald-800/30' : 'bg-[#080b11] border-slate-800/60'
      }`}>
        {categories.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => {
                setActiveCategory(cat.id);
                const first = docSections.find((s) => s.category === cat.id);
                if (first) setActiveSectionId(first.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? isLush
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold'
                    : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* ======================================================== */}
      {/* 3. MAIN DOCUMENTATION LAYOUT (Sidebar + Center Content)   */}
      {/* ======================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 md:grid-cols-12 gap-8">
        
        {/* Left Navigation Sidebar */}
        <aside className={`md:col-span-3 space-y-6 ${isMobileMenuOpen ? 'block' : 'hidden md:block'}`}>
          <div className="space-y-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block px-2">
              {categories.find((c) => c.id === activeCategory)?.label}
            </span>

            <nav className="space-y-1">
              {filteredNavSections.map((sec) => {
                const isSelected = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    onClick={() => {
                      setActiveSectionId(sec.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all flex items-center justify-between ${
                      isSelected
                        ? isLush
                          ? 'bg-emerald-500/20 text-emerald-200 font-bold border-l-2 border-emerald-400 shadow-sm'
                          : 'bg-cyan-500/20 text-cyan-200 font-bold border-l-2 border-cyan-400 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                    }`}
                  >
                    <span className="truncate">{sec.title}</span>
                    {isSelected && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-80" />}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Support Card */}
          <div className={`p-4 rounded-2xl border space-y-2 ${isLush ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-slate-900/60 border-slate-800'}`}>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <HelpCircle className="w-4 h-4 text-cyan-400" />
              <span>Need Assistance?</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Join the official community Discord or open a GitHub issue for protocol integrations.
            </p>
            <a
              href="https://github.com/Expat-Q/base-miniapp-v2/issues"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1 font-bold pt-1"
            >
              <span>Developer Support</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </aside>

        {/* Center Main Content Article */}
        <article className="md:col-span-9 space-y-6">
          {/* Breadcrumbs & Copy Header */}
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
              {currentSection.breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-600" />}
                  <span className={idx === currentSection.breadcrumbs.length - 1 ? 'text-cyan-400 font-semibold' : ''}>
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </div>

            <button
              onClick={() => copyToClipboard(window.location.href, 'page-url')}
              className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-slate-800 transition-colors"
            >
              {copiedCode === 'page-url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode === 'page-url' ? 'Link Copied' : 'Copy page'}</span>
            </button>
          </div>

          {/* Section Title & Summary */}
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {currentSection.title}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {currentSection.summary}
            </p>
          </div>

          {/* Section Dynamic Body */}
          <div className="pt-2">
            {currentSection.content}
          </div>

          {/* Bottom Pagination */}
          <div className="border-t border-slate-800/80 pt-6 flex items-center justify-between">
            <button
              onClick={() => {
                const currentIndex = docSections.findIndex((s) => s.id === activeSectionId);
                if (currentIndex > 0) {
                  const prev = docSections[currentIndex - 1];
                  setActiveCategory(prev.category);
                  setActiveSectionId(prev.id);
                }
              }}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 p-2 rounded-xl hover:bg-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous Article</span>
            </button>

            <button
              onClick={() => {
                const currentIndex = docSections.findIndex((s) => s.id === activeSectionId);
                if (currentIndex < docSections.length - 1) {
                  const next = docSections[currentIndex + 1];
                  setActiveCategory(next.category);
                  setActiveSectionId(next.id);
                }
              }}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1.5 p-2 rounded-xl hover:bg-slate-900 transition-colors"
            >
              <span>Next Article</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </article>
      </div>

      {/* ======================================================== */}
      {/* 4. INSTANT SEARCH MODAL (Ctrl+K)                         */}
      {/* ======================================================== */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden ${
            isLush ? 'bg-[#0d2319] border-emerald-800' : 'bg-[#0d121c] border-slate-800'
          }`}>
            {/* Search Input */}
            <div className="p-3 border-b border-slate-800 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                placeholder="Search protocol documentation, rules, tokenomics, smart contracts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                onClick={() => setIsSearchOpen(false)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800/80"
              >
                ESC
              </button>
            </div>

            {/* Search Results */}
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {searchQuery.trim() === '' ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Type to search across all 7 protocol categories...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No matching documentation articles found.
                </div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    onClick={() => {
                      setActiveCategory(res.category);
                      setActiveSectionId(res.id);
                      setIsSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800/60 transition-colors flex items-start justify-between group"
                  >
                    <div>
                      <h5 className="text-xs font-bold text-white group-hover:text-cyan-400">
                        {res.title}
                      </h5>
                      <p className="text-[11px] text-slate-400 line-clamp-1">
                        {res.summary}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 uppercase px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                      {res.category}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
