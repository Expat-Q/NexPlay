import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Search, 
  Sparkles, 
  Coins, 
  Gamepad2, 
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
  Globe,
  Wallet,
  Menu,
  X,
  CheckCircle2,
  ArrowRight,
  Lock,
  Download,
  Users,
  Building2,
  Palette,
  Flame,
  Bot,
  Activity,
  Shield,
  Gift,
  Tv
} from 'lucide-react';

interface DocSection {
  id: string;
  category: string;
  categoryTitle: string;
  title: string;
  summary: string;
  breadcrumbs: string[];
  content: React.ReactNode;
}

export default function DocsPage() {
  const router = useRouter();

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

  // Keyboard shortcut Ctrl+K / Cmd+K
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

  // Standard Web3 Navigation Group Categories
  const navGroups = [
    {
      id: 'overview',
      title: 'Protocol Overview',
      icon: Globe,
      items: [
        { id: 'intro', label: 'What is NexPlay?' },
        { id: 'why-base', label: 'Why Web3 Gaming on Base L2?' },
        { id: 'architecture', label: 'System Architecture' }
      ]
    },
    {
      id: 'getting-started',
      title: 'Getting Started & Play',
      icon: BookOpen,
      items: [
        { id: 'wallet-setup', label: 'Connecting Your Wallet' },
        { id: 'gas-and-base', label: 'Gas & Transactions on Base' },
        { id: 'player-journey', label: 'Player Journey & Modes' }
      ]
    },
    {
      id: 'game-rules',
      title: 'Game Rulebooks & Safeguards',
      icon: Gamepad2,
      items: [
        { id: 'chess-guide', label: 'Chess 3D (Blitz & Clocks)' },
        { id: 'checkers-guide', label: 'Checkers 3D (Speed Jump)' },
        { id: 'ludo-guide', label: 'Ludo 3D (2P & 4P Racing)' },
        { id: 'match-safeguards', label: 'Anti-Forfeit & Safe Exit' }
      ]
    },
    {
      id: 'nft-communities',
      title: 'NFT Projects & Communities',
      icon: Users,
      items: [
        { id: 'nft-utility-overview', label: 'Why NFT Projects Choose NexPlay' },
        { id: 'tournament-studio', label: 'Creator & Tournament Studio' },
        { id: 'continuous-gating', label: 'Continuous 4-Stage Gating' },
        { id: 'nft-skins-avatars', label: 'Playable NFT Avatars & Cosmetics' },
        { id: 'guild-wars-revenue', label: 'Guild Battles & Community Rake' }
      ]
    },
    {
      id: 'tournaments-escrow',
      title: 'Tournaments & Smart Escrow',
      icon: Trophy,
      items: [
        { id: 'bracket-tournaments', label: 'Single Elimination (0 BYEs)' },
        { id: 'leaderboard-leagues', label: 'Leaderboard & League Format' },
        { id: 'checkin-forfeit-rules', label: 'Check-In & Auto-Forfeit' },
        { id: 'escrow-distribution', label: 'Smart Escrow Prize Settlement' }
      ]
    },
    {
      id: 'tokenomics',
      title: 'Tokenomics & Rewards',
      icon: Coins,
      items: [
        { id: 'token-utilities', label: '$NEX Token Architecture' },
        { id: 'burn-staking', label: 'Deflationary Burn & Staking' },
        { id: 'pog-mining', label: 'Proof-of-Gameplay (PoG) Mining' }
      ]
    },
    {
      id: 'dev-contracts',
      title: 'Developers & Contracts',
      icon: Code2,
      items: [
        { id: 'contracts-network', label: 'Base Network Parameters' },
        { id: 'escrow-contract-abi', label: 'TournamentPrizeEscrow.sol' },
        { id: 'download-apk-guide', label: 'Native Android APK' }
      ]
    }
  ];

  // Comprehensive Document Content Sections
  const docSections: DocSection[] = useMemo(() => [
    // ----------------------------------------------------
    // PROTOCOL OVERVIEW
    // ----------------------------------------------------
    {
      id: 'intro',
      category: 'overview',
      categoryTitle: 'Protocol Overview',
      title: 'What is NexPlay?',
      summary: 'The decentralized competitive gaming protocol and Web3 esports arcade built natively on Base L2.',
      breadcrumbs: ['Overview', 'What is NexPlay?'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p className="text-base font-normal text-[#0F172A] leading-relaxed">
            <strong>NexPlay</strong> is a decentralized, server-authoritative skill-gaming and esports protocol built natively on <strong>Base Layer 2</strong>. It bridges timeless competitive tabletop classics (such as <strong>Chess 3D</strong>, <strong>Checkers 3D</strong>, and <strong>Ludo 3D</strong>) with on-chain automated prize escrows, cryptographic anti-cheat validation, and native Web3 community integrations.
          </p>

          <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] flex items-start gap-3">
            <Zap className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#14532D] font-bold block mb-1">Pure Skill & Zero Counterparty Risk</strong>
              <span className="text-xs text-[#166534]">
                Unlike traditional online gaming platforms that hold player funds in centralized databases or require manual payouts, NexPlay locks tournament prize pools directly into audited on-chain smart contracts. Winners receive automated, instant payouts straight to their self-custody wallets upon certified match completion.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Universal Tabletop Classics</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Play Chess, Checkers, and Ludo in rich 3D environments rendered in WebGL at up to 120 FPS. Enjoy casual practice with intelligent bots, jump into 1v1 ranked Elo matchmaking, or compete in multi-round tournaments.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Audited Smart Escrows</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Prize pools are securely locked inside <code className="text-[#15803D] bg-[#F0FDF4] px-1.5 py-0.5 rounded border border-[#BBF7D0]">TournamentPrizeEscrow.sol</code>. Payouts execute programmatically with zero middleman interference.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Community & NFT Supercharger</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                NFT projects and DAOs can launch custom-branded, token-gated tournaments in 2 minutes, turning static digital assets into playable avatars, custom board skins, and competitive community game nights.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Server-Authoritative Anti-Cheat</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Every move, dice roll, timer tick, and board transition is deterministically validated by backend game engines, preventing client injection, modified physics, and state manipulation.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'why-base',
      category: 'overview',
      categoryTitle: 'Protocol Overview',
      title: 'Why Web3 Gaming on Base L2?',
      summary: 'The technical and economic advantages of deploying NexPlay natively on Base Layer 2.',
      breadcrumbs: ['Overview', 'Why Base L2'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Traditional on-chain games struggle with slow transaction confirmation times and prohibitive gas fees. NexPlay is built natively on <strong>Base L2</strong> (the Ethereum Layer 2 incubated by Coinbase) to deliver a frictionless, console-grade experience for web and mobile players.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs my-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#16A34A]" />
                Sub-Second Speed
              </strong>
              <p className="text-[#64748B]">
                Transactions confirm in under ~800ms, making tournament entry, deposit settlement, and score certification virtually instantaneous.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[#16A34A]" />
                Sub-Cent Gas Fees
              </strong>
              <p className="text-[#64748B]">
                Leveraging EIP-4844 blob data, smart contract interactions cost less than $0.005 on average, allowing micro-wagers and free community events.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#16A34A]" />
                Coinbase Ecosystem
              </strong>
              <p className="text-[#64748B]">
                Direct integration with Coinbase Smart Wallet enables one-click passkey biometrics with zero browser extensions required.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'architecture',
      category: 'overview',
      categoryTitle: 'Protocol Overview',
      title: 'System Architecture',
      summary: 'A three-tier hybrid architecture combining real-time edge sockets with smart contract settlement.',
      breadcrumbs: ['Overview', 'Architecture'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay uses a <strong>hybrid on-chain / off-chain architecture</strong> that optimizes for speed, fair gameplay, and non-custodial cryptographic security:
          </p>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold text-xs">1</span>
                <strong className="text-sm text-[#0F172A]">Client & Rendering Layer (Next.js & Capacitor)</strong>
              </div>
              <p className="text-xs text-[#64748B] pl-8">
                Renders 3D game boards via Three.js with hardware-accelerated shaders. Supports both responsive web browsers and native Android APK packaging with WebRTC voice communication.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold text-xs">2</span>
                <strong className="text-sm text-[#0F172A]">Real-Time Game Gateway (Authoritative Engine)</strong>
              </div>
              <p className="text-xs text-[#64748B] pl-8">
                High-frequency Socket.io gateway running authoritative state machines for Chess, Checkers, and Ludo. Validates all player actions, enforces match clocks, and manages 45-second reconnect grace periods.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold text-xs">3</span>
                <strong className="text-sm text-[#0F172A]">On-Chain Settlement Layer (Base L2 Smart Contracts)</strong>
              </div>
              <p className="text-xs text-[#64748B] pl-8">
                Secures tournament buy-ins, prize deposits, NFT gate checks, and automated payout execution in <code className="text-[#15803D] bg-[#F0FDF4] px-1 rounded border border-[#BBF7D0]">TournamentPrizeEscrow.sol</code> on Base Mainnet.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // GETTING STARTED & HOW TO PLAY
    // ----------------------------------------------------
    {
      id: 'wallet-setup',
      category: 'getting-started',
      categoryTitle: 'Getting Started & Play',
      title: 'Connecting Your Wallet',
      summary: 'Effortless onboarding with self-custody EVM wallets, passkeys, and social logins.',
      breadcrumbs: ['Getting Started', 'Wallet Setup'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay supports both seasoned crypto natives and mainstream web2 players through seamless wallet integrations:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
                Self-Custody Web3 Wallets
              </strong>
              <p className="text-xs text-[#64748B]">
                Connect with <strong>Coinbase Smart Wallet</strong> (Passkey/FaceID), <strong>MetaMask</strong>, <strong>Rainbow</strong>, <strong>Rabby</strong>, or <strong>Trust Wallet</strong> on Base.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#16A34A]" />
                Social & Embedded Logins
              </strong>
              <p className="text-xs text-[#64748B]">
                Sign in with <strong>Google</strong>, <strong>Twitter/X</strong>, <strong>Email OTP</strong>, or <strong>Farcaster</strong>. An embedded Base wallet is created automatically with zero setup friction.
              </p>
            </div>
          </div>

          <h3 className="font-black text-base text-[#0F172A] pt-4 border-t border-[#E2E8F0]">Connecting in 3 Steps:</h3>
          <ol className="space-y-3 text-xs">
            <li className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
              <strong>1. Tap "Connect"</strong> in the top-right header or match lobby.
            </li>
            <li className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
              <strong>2. Sign the Gasless SIWE Message</strong> (Sign-In With Ethereum) to cryptographically verify wallet ownership.
            </li>
            <li className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
              <strong>3. Claim Daily Streak Rewards</strong> and enter the game lobby to start playing!
            </li>
          </ol>
        </div>
      )
    },
    {
      id: 'gas-and-base',
      category: 'getting-started',
      categoryTitle: 'Getting Started & Play',
      title: 'Gas & Transactions on Base L2',
      summary: 'How currency, low network fees, and gasless moves work across the platform.',
      breadcrumbs: ['Getting Started', 'Gas & Fees'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Every match in NexPlay is designed to be as cost-effective as possible. In-game moves are completely gasless, while tournament prize interactions execute on Base with sub-cent network fees.
          </p>

          <div className="overflow-x-auto my-4">
            <table className="w-full text-xs text-left border border-[#E2E8F0] rounded-xl overflow-hidden">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#0F172A]">
                <tr>
                  <th className="p-3 font-black">Platform Action</th>
                  <th className="p-3 font-black">Fee Type</th>
                  <th className="p-3 font-black">Typical Cost</th>
                  <th className="p-3 font-black">Settlement Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <td className="p-3 font-semibold">In-Game Move / Dice Roll</td>
                  <td className="p-3 text-[#16A34A] font-bold">Gasless (Off-Chain Engine)</td>
                  <td className="p-3 font-mono text-[#16A34A]">$0.00</td>
                  <td className="p-3">Instant (&lt; 25 ms)</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Tournament Buy-In Entry</td>
                  <td className="p-3">Base L2 Gas (USDC / ETH)</td>
                  <td className="p-3 font-mono text-[#16A34A]">&lt; $0.005</td>
                  <td className="p-3">~800 ms</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Championship Prize Distribution</td>
                  <td className="p-3">Smart Escrow Payout</td>
                  <td className="p-3 font-mono text-[#16A34A]">&lt; $0.008</td>
                  <td className="p-3">Automated on Final</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Avatar / Board Skin Equipping</td>
                  <td className="p-3">Local Storage Signature</td>
                  <td className="p-3 font-mono text-[#16A34A]">$0.00</td>
                  <td className="p-3">Instant</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )
    },
    {
      id: 'player-journey',
      category: 'getting-started',
      categoryTitle: 'Getting Started & Play',
      title: 'Player Journey & Modes',
      summary: 'Explore Bot Practice, Live Ranked Matchmaking, and Tournaments.',
      breadcrumbs: ['Getting Started', 'Player Journey'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay is structured to support players at every skill tier, from complete beginners practicing strategies to esports professionals competing in sponsored tournaments.
          </p>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex items-start gap-4">
              <div className="p-3 rounded-xl bg-[#DCFCE7] text-[#16A34A] font-bold shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="text-sm font-black text-[#0F172A] block">1. Bot Practice Arena</strong>
                <p className="text-xs text-[#64748B]">
                  Sharpen your chess openings, checkers jumping strategies, or ludo racing without any risk to your Elo rating or wallet balance. Features fast, responsive AI engines.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex items-start gap-4">
              <div className="p-3 rounded-xl bg-[#DCFCE7] text-[#16A34A] font-bold shrink-0">
                <Swords className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="text-sm font-black text-[#0F172A] block">2. 1v1 Ranked Matchmaking</strong>
                <p className="text-xs text-[#64748B]">
                  Real-time matchmaking finds an opponent near your skill level. Ranked victories award Elo rating points (+25 Win / -10 Loss) and propel you up the Global Leaderboard.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex items-start gap-4">
              <div className="p-3 rounded-xl bg-[#DCFCE7] text-[#16A34A] font-bold shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="text-sm font-black text-[#0F172A] block">3. Multi-Player Tournaments</strong>
                <p className="text-xs text-[#64748B]">
                  Compete in structured Single-Elimination Knockout brackets (8, 16, 32, or 64 players) or 72-hour Leaderboard Leagues for USDC, ETH, and NFT prize pools.
                </p>
              </div>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // GAME RULEBOOKS & SAFEGUARDS
    // ----------------------------------------------------
    {
      id: 'chess-guide',
      category: 'game-rules',
      categoryTitle: 'Game Rulebooks & Safeguards',
      title: 'Chess 3D (Blitz & Clocks)',
      summary: 'Standard FIDE chess rules, 5-minute rapid blitz clocks, promotion, and anti-cheat validation.',
      breadcrumbs: ['Game Rulebooks', 'Chess 3D'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            <strong>Chess 3D</strong> delivers standard FIDE international chess in a 3D board environment with server-authoritative move validation.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3 text-xs">
            <h4 className="font-black text-sm text-[#0F172A]">Core Match Rules & Clocks:</h4>
            <ul className="space-y-2 text-[#475569]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Clock Duration:</strong> 5 minutes (300 seconds) per player in rapid blitz format. Clocks count down only during your turn.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Special Moves:</strong> Castling (Kingside & Queenside), En Passant, and Pawn Promotion are fully supported and verified by the backend engine.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Victory Conditions:</strong> Checkmate, Opponent Resignation, or Opponent Flag Fall (running out of time).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Draw Conditions:</strong> Stalemate, Insufficient Material, 3-Fold Repetition, or Mutual Draw Agreement.</span>
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'checkers-guide',
      category: 'game-rules',
      categoryTitle: 'Game Rulebooks & Safeguards',
      title: 'Checkers 3D (Speed Jump)',
      summary: 'American standard checkers rules, mandatory captures, multi-jump sequences, and King crowning.',
      breadcrumbs: ['Game Rulebooks', 'Checkers 3D'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            <strong>Checkers 3D</strong> is played on an 8x8 board with 12 pieces per side. The game combines strategic positional play with fast-paced jumping tactics.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3 text-xs">
            <h4 className="font-black text-sm text-[#0F172A]">Essential Checkers Rules:</h4>
            <ul className="space-y-2 text-[#475569]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Mandatory Jumps:</strong> If a jump capture is available on the board, the player MUST execute a capture.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Multi-Jump Chains:</strong> If landing on a square presents another valid jump, the turn continues until all consecutive captures are completed.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>King Crowning:</strong> Reaching the opponent's back rank crowns a piece as a King, unlocking backward diagonal movement and captures.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span><strong>Win Condition:</strong> Capturing all opponent pieces or blocking all available legal moves.</span>
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'ludo-guide',
      category: 'game-rules',
      categoryTitle: 'Game Rulebooks & Safeguards',
      title: 'Ludo 3D (2P & 4P Racing)',
      summary: 'Cryptographic dice entropy, knockout capture mechanics, bonus rolls, and token racing.',
      breadcrumbs: ['Game Rulebooks', 'Ludo 3D'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            <strong>Ludo 3D</strong> supports 2-player and 4-player token races. Players roll a virtual die to navigate 4 tokens around the cross-shaped track and into the home sanctuary.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#16A34A]" />
                Rolling a 6
              </strong>
              <p className="text-[#64748B]">
                Rolling a 6 allows you to release a token from your yard onto the start tile, and grants an immediate bonus roll.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Swords className="w-4 h-4 text-[#16A34A]" />
                Knockout Captures
              </strong>
              <p className="text-[#64748B]">
                Landing directly on an opponent's token sends it back to their yard and awards you an additional bonus turn.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#16A34A]" />
                Safe Zones (Globe / Star)
              </strong>
              <p className="text-[#64748B]">
                Tokens positioned on designated safe tiles cannot be captured by opposing players.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#16A34A]" />
                Home Triangle Finish
              </strong>
              <p className="text-[#64748B]">
                The first player to successfully navigate all 4 tokens into the center home triangle wins the match.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'match-safeguards',
      category: 'game-rules',
      categoryTitle: 'Game Rulebooks & Safeguards',
      title: 'Anti-Forfeit & Match Safeguards',
      summary: 'In-game protections against accidental refreshes, device sleep, and temporary network disconnects.',
      breadcrumbs: ['Game Rulebooks', 'Match Safeguards'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            To protect players against accidental losses from network interruptions or device behavior, NexPlay includes <strong>4 automated in-game safeguards</strong>:
          </p>

          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#16A34A]" />
                1. Browser Tab & Refresh Lock (`beforeunload`)
              </strong>
              <p className="text-[#64748B]">
                Accidentally swiping back or refreshing during an active game triggers a confirmation prompt (<em>"Match in progress! Are you sure you want to leave?"</em>), preventing accidental match abandonment.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#16A34A]" />
                2. Screen Wake Lock API
              </strong>
              <p className="text-[#64748B]">
                Automatically keeps your mobile or desktop screen awake during matches so your device doesn't sleep while you calculate your next move.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#16A34A]" />
                3. 45-Second Reconnect Grace Period
              </strong>
              <p className="text-[#64748B]">
                If a player temporarily loses WiFi or switches apps, the match is NOT immediately forfeited. A 45-second reconnection countdown banner appears, allowing the player to return seamlessly.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#16A34A]" />
                4. Resign Confirmation Modal
              </strong>
              <p className="text-[#64748B]">
                Tapping the resign button requires explicit confirmation, preventing costly misclicks during intense moments.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // NFT PROJECTS & COMMUNITIES (CORE VALUE PROPOSITION)
    // ----------------------------------------------------
    {
      id: 'nft-utility-overview',
      category: 'nft-communities',
      categoryTitle: 'NFT Projects & Communities',
      title: 'Why NFT Projects Choose NexPlay',
      summary: 'How NFT collections and Web3 communities transform dormant assets into active, competitive ecosystems.',
      breadcrumbs: ['NFT Communities', 'Overview'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p className="text-base font-normal text-[#0F172A] leading-relaxed">
            Most NFT collections suffer from a lack of post-mint utility and fading community engagement. <strong>NexPlay provides an out-of-the-box esports infrastructure</strong> that empowers any NFT project, DAO, or meme token community on Base to activate their holders with zero custom smart contract development.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold">
                <Trophy className="w-5 h-5" />
              </div>
              <strong className="text-sm font-bold text-[#0F172A] block">Instant Community Utility</strong>
              <p className="text-xs text-[#64748B]">
                Holders use their NFTs as 3D in-game avatars and unlock token-gated tournaments exclusively for verified collection holders.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold">
                <Building2 className="w-5 h-5" />
              </div>
              <strong className="text-sm font-bold text-[#0F172A] block">Branded Tournaments in 2 Mins</strong>
              <p className="text-xs text-[#64748B]">
                Using the <strong>Tournament Studio</strong>, project founders can spin up custom tournaments with their own banner, rules, and sponsored prize pools.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold">
                <Coins className="w-4 h-4" />
              </div>
              <strong className="text-sm font-bold text-[#0F172A] block">Sustainable Treasury Revenue</strong>
              <p className="text-xs text-[#64748B]">
                Tournament organizers earn host rake fees from paid tournament entries, creating sustainable treasury revenue for the community.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'tournament-studio',
      category: 'nft-communities',
      categoryTitle: 'NFT Projects & Communities',
      title: 'Creator & Tournament Studio',
      summary: 'Launch customized, branded, and token-gated tournaments in under 2 minutes.',
      breadcrumbs: ['NFT Communities', 'Tournament Studio'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            The <strong>NexPlay Tournament Studio</strong> (accessible via the <code className="text-[#15803D] bg-[#F0FDF4] px-1 rounded border border-[#BBF7D0]">/studio</code> dashboard) is a self-serve portal for community managers, influencers, and DAOs to create custom gaming events.
          </p>

          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <h4 className="font-black text-sm text-[#0F172A]">Customization Parameters:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
                <strong className="text-[#0F172A] block mb-0.5">🎮 Game Selection</strong>
                <span className="text-[#64748B]">Choose from Chess 3D, Checkers 3D, or Ludo 3D.</span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
                <strong className="text-[#0F172A] block mb-0.5">🏆 Tournament Format</strong>
                <span className="text-[#64748B]">Single-Elimination Knockout (8–64 players) or Leaderboard League.</span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
                <strong className="text-[#0F172A] block mb-0.5">🔒 Token / NFT Gating</strong>
                <span className="text-[#64748B]">Restrict entry to holders of any ERC-721 or ERC-1155 contract address on Base.</span>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
                <strong className="text-[#0F172A] block mb-0.5">💰 Custom Prize Escrow</strong>
                <span className="text-[#64748B]">Fund prize pools with USDC, ETH, $NEX, or sponsored NFT assets.</span>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'continuous-gating',
      category: 'nft-communities',
      categoryTitle: 'NFT Projects & Communities',
      title: 'Continuous 4-Stage Holding Verification',
      summary: 'Cryptographic multi-RPC holding checks that prevent flash loans and mid-tournament selling.',
      breadcrumbs: ['NFT Communities', 'Continuous Gating'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Standard Web3 gaming platforms only check token ownership upon registration. This creates a critical exploit: players can borrow an NFT, join the tournament, and immediately dump or return the NFT while continuing to play for real prizes.
          </p>
          <p>
            NexPlay solves this with <strong>Continuous 4-Stage Holding Verification</strong>:
          </p>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 1: Entry Registration</strong>
                <span className="text-[#64748B]">Verifies on-chain <code className="font-mono">balanceOf(player) &gt; 0</code> before allocating a tournament bracket slot.</span>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Gate 1</span>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 2: Match Check-In</strong>
                <span className="text-[#64748B]">Re-checks holding when the player checks in for their round. Blocks disqualified wallets.</span>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Gate 2</span>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 3: Match Launch</strong>
                <span className="text-[#64748B]">Verifies both competitors right as the server initiates the 3D game board.</span>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Gate 3</span>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 4: Prize Settlement</strong>
                <span className="text-[#64748B]">Final verification before smart escrow releases payout to the winner's wallet.</span>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Gate 4</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'nft-skins-avatars',
      category: 'nft-communities',
      categoryTitle: 'NFT Projects & Communities',
      title: 'Playable NFT Avatars & Cosmetics',
      summary: 'Equip your connected Base NFTs as 3D avatars, custom board materials, and game pieces.',
      breadcrumbs: ['NFT Communities', 'Skins & Avatars'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay turns static 2D profile pictures and 3D NFT assets into equippable in-game items:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-2">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#16A34A]" />
                In-Game 3D Avatars
              </strong>
              <p className="text-[#64748B]">
                Your equipped NFT is displayed alongside your player tag during matches, on kill toasts, and on the global leaderboard.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-2">
              <strong className="text-sm font-bold text-[#0F172A] block flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#16A34A]" />
                Custom Board Themes
              </strong>
              <p className="text-[#64748B]">
                Partner NFT communities can commission custom board skins (Cyberpunk, Obsidian Neon, Marble Classic) exclusive to verified holders.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'guild-wars-revenue',
      category: 'nft-communities',
      categoryTitle: 'NFT Projects & Communities',
      title: 'Guild Battles & Community Rake',
      summary: 'Organize inter-community tournaments and earn automated revenue for your DAO treasury.',
      breadcrumbs: ['NFT Communities', 'Guild Battles & Rake'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay provides built-in mechanisms for communities to compete against rival DAOs while generating sustainable income:
          </p>

          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block">Cross-Community Guild Battles</strong>
              <p className="text-[#64748B]">
                Host multi-community showdowns (e.g. 16 players from Community A vs. 16 players from Community B) with live spectating and multi-asset prize pots.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
              <strong className="text-sm font-bold text-[#0F172A] block">Automated Community Host Rake</strong>
              <p className="text-[#64748B]">
                When hosting paid buy-in tournaments, organizers configure a host rake fee (up to 10%) that routes automatically to the project's treasury wallet upon tournament conclusion.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // TOURNAMENTS & SMART ESCROW
    // ----------------------------------------------------
    {
      id: 'bracket-tournaments',
      category: 'tournaments-escrow',
      categoryTitle: 'Tournaments & Smart Escrow',
      title: 'Single Elimination Knockouts (0 BYEs)',
      summary: '100% Fill-to-Start tournament design, binary tree advancement, and championship matchmaking.',
      breadcrumbs: ['Tournaments & Escrow', 'Bracket Tournaments'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay tournaments enforce a strict <strong>100% Fill-to-Start</strong> policy. To preserve competitive integrity and prevent synthetic exploits, bracket tournaments launch exclusively when every seed slot is occupied by a genuine registered player.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
            <h3 className="font-black text-sm text-[#0F172A]">Bracket Progression Mathematics:</h3>
            <p className="text-xs text-[#475569]">
              Match IDs are calculated deterministically across rounds. For any match <code className="text-[#15803D] bg-[#F0FDF4] px-1 rounded border border-[#BBF7D0]">Round N - Match M</code>, the winner advances to:
            </p>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#0F172A]">
              Next Match ID = Round (N + 1) — Match ceil(M / 2)
            </div>
            <p className="text-xs text-[#475569]">
              Odd match numbers advance to the top slot of the next match, while even match numbers advance to the bottom slot.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'leaderboard-leagues',
      category: 'tournaments-escrow',
      categoryTitle: 'Tournaments & Smart Escrow',
      title: 'Leaderboard & League Format',
      summary: 'Points-based open competition format, minimum player thresholds, and duration clocks.',
      breadcrumbs: ['Tournaments & Escrow', 'Leaderboard Format'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            In Leaderboard Tournaments, players compete in an open ladder format over a fixed duration (e.g. 72 hours).
          </p>

          <div className="grid grid-cols-3 gap-3 text-center text-xs my-4">
            <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-base text-[#16A34A] block mb-0.5">+3 PTS</strong>
              <span className="text-[#64748B]">Match Victory</span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-base text-[#2563EB] block mb-0.5">+1 PT</strong>
              <span className="text-[#64748B]">Match Draw</span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-base text-[#64748B] block mb-0.5">0 PTS</strong>
              <span className="text-[#64748B]">Match Loss</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'checkin-forfeit-rules',
      category: 'tournaments-escrow',
      categoryTitle: 'Tournaments & Smart Escrow',
      title: 'Check-In Windows & Auto-Forfeits',
      summary: 'Strict 5-minute pre-match check-in countdowns and immediate no-show forfeit claiming.',
      breadcrumbs: ['Tournaments & Escrow', 'Check-In Rules'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            To prevent stalled tournaments and unresponsive opponents, every round features an automated <strong>5-Minute Check-In Window</strong>.
          </p>

          <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-xs space-y-2 text-[#78350F]">
            <strong className="font-bold block flex items-center gap-1.5 text-[#92400E]">
              <Clock className="w-4 h-4 text-[#D97706]" />
              Check-In Lifecycle Rules
            </strong>
            <ul className="list-disc list-inside space-y-1">
              <li>When a match round becomes ready, both competitors receive an in-app check-in prompt.</li>
              <li>Both players must tap <strong>"Check In"</strong> within 5 minutes.</li>
              <li>If your opponent fails to check in after 5 minutes, you can tap <strong>"Claim Instant Forfeit Win"</strong> to advance immediately.</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'escrow-distribution',
      category: 'tournaments-escrow',
      categoryTitle: 'Tournaments & Smart Escrow',
      title: 'Smart Escrow Prize Settlement',
      summary: 'Mathematical breakdown of prize distribution tiers and on-chain release mechanisms.',
      breadcrumbs: ['Tournaments & Escrow', 'Escrow Settlement'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Prize pools are locked on Base in <code className="text-[#15803D] bg-[#F0FDF4] px-1 rounded border border-[#BBF7D0]">TournamentPrizeEscrow.sol</code>. Upon certification of the final match, prizes are distributed programmatically to the winners.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs my-4">
            <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-xl block mb-1">🥇</span>
              <strong className="text-sm text-[#0F172A] block">1st Place</strong>
              <span className="text-[#16A34A] font-bold">50% Prize Pool</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-xl block mb-1">🥈</span>
              <strong className="text-sm text-[#0F172A] block">2nd Place</strong>
              <span className="text-[#2563EB] font-bold">25% Prize Pool</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-xl block mb-1">🥉</span>
              <strong className="text-sm text-[#0F172A] block">3rd & 4th</strong>
              <span className="text-[#D97706] font-bold">7.5% Each</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-xl block mb-1">🎖️</span>
              <strong className="text-sm text-[#0F172A] block">5th – 8th</strong>
              <span className="text-[#7C3AED] font-bold">2.5% Each</span>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // TOKENOMICS & $NEX
    // ----------------------------------------------------
    {
      id: 'token-utilities',
      category: 'tokenomics',
      categoryTitle: 'Tokenomics & Rewards',
      title: '$NEX Token Architecture',
      summary: 'Hard-capped utility, staking, and governance token powering the NexPlay ecosystem.',
      breadcrumbs: ['Tokenomics', '$NEX Token'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            <code>$NEX</code> is the native utility, staking, and governance token powering the NexPlay competitive layer on Base L2.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs my-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-[#64748B] block mb-1">Fixed Hard Cap</span>
              <strong className="text-base text-[#0F172A] font-mono">1,000,000,000 $NEX</strong>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-[#64748B] block mb-1">Network Standard</span>
              <strong className="text-base text-[#16A34A] font-mono">ERC-20 + Votes + Permit</strong>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
              <span className="text-[#64748B] block mb-1">Blockchain Layer</span>
              <strong className="text-base text-[#2563EB] font-mono">Base L2 (Chain ID 8453)</strong>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'burn-staking',
      category: 'tokenomics',
      categoryTitle: 'Tokenomics & Rewards',
      title: 'Deflationary Burn & Staking',
      summary: '15% automated tournament rake buyback and burn mechanics.',
      breadcrumbs: ['Tokenomics', 'Burn & Staking'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay implements programmatic token deflation: <strong>15% of all tournament host rake</strong> is automatically routed to an on-chain dead address to permanently reduce total token circulating supply over time.
          </p>
        </div>
      )
    },
    {
      id: 'pog-mining',
      category: 'tokenomics',
      categoryTitle: 'Tokenomics & Rewards',
      title: 'Proof-of-Gameplay (PoG) Mining',
      summary: 'How competitive moves generate cryptographic Merkle vouchers for gasless $NEX claims.',
      breadcrumbs: ['Tokenomics', 'PoG Move Mining'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Every legal move executed during certified ranked matches produces a cryptographic state hash:
          </p>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#0F172A]">
            MoveHash = keccak256(MatchID, MoveNumber, StateHash, Timestamp, PlayerWallet)
          </div>
          <p className="text-xs text-[#64748B]">
            These hashes are batched into periodic Merkle trees that players can redeem gaslessly via EIP-712 signatures for $NEX reward distribution.
          </p>
        </div>
      )
    },

    // ----------------------------------------------------
    // DEVELOPERS & SMART CONTRACTS
    // ----------------------------------------------------
    {
      id: 'contracts-network',
      category: 'dev-contracts',
      categoryTitle: 'Developers & Contracts',
      title: 'Base Network Parameters',
      summary: 'Public network parameters, RPC endpoints, and verified contract addresses on Base.',
      breadcrumbs: ['Developers', 'Network Parameters'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs space-y-2">
            <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Network:</span>
              <span className="font-bold text-[#0F172A]">Base Mainnet</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Chain ID:</span>
              <span className="font-bold text-[#0F172A]">8453</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Public RPC URL:</span>
              <span className="text-[#16A34A] font-bold">https://mainnet.base.org</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">USDC Address:</span>
              <span className="text-[#0F172A]">0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#64748B]">Escrow Contract:</span>
              <span className="text-[#0F172A]">0x5287BCD4a35F3E174E2c91A151a74BfD9Ef95C4F</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'escrow-contract-abi',
      category: 'dev-contracts',
      categoryTitle: 'Developers & Contracts',
      title: 'TournamentPrizeEscrow.sol',
      summary: 'Solidity interface for funding, locking, and settling tournament prize pools.',
      breadcrumbs: ['Developers', 'Escrow Contract'],
      content: (
        <div className="space-y-4 text-[#334155] leading-relaxed text-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-[#0F172A]">Solidity Contract Interface:</h4>
            <button
              onClick={() => copyToClipboard(`// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ITournamentPrizeEscrow {
    function fundTournament(string calldata tournamentId, address tokenAddress, uint256 amount) external payable;
    function settleTournament(string calldata tournamentId, address[] calldata winners, uint256[] calldata amounts) external;
    function emergencyCancelTournament(string calldata tournamentId) external;
    function getTournamentPrize(string calldata tournamentId) external view returns (uint256, address, bool);
}`, 'solidity-code')}
              className="text-xs text-[#16A34A] hover:underline flex items-center gap-1 font-bold"
            >
              {copiedCode === 'solidity-code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode === 'solidity-code' ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
          <pre className="p-4 rounded-2xl bg-[#0F172A] text-white text-xs font-mono overflow-x-auto leading-relaxed">
{`// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ITournamentPrizeEscrow {
    function fundTournament(string calldata tournamentId, address tokenAddress, uint256 amount) external payable;
    function settleTournament(string calldata tournamentId, address[] calldata winners, uint256[] calldata amounts) external;
    function emergencyCancelTournament(string calldata tournamentId) external;
    function getTournamentPrize(string calldata tournamentId) external view returns (uint256, address, bool);
}`}
          </pre>
        </div>
      )
    },
    {
      id: 'download-apk-guide',
      category: 'dev-contracts',
      categoryTitle: 'Developers & Contracts',
      title: 'Native Android APK Distribution',
      summary: 'Direct installation guide for the NexPlay Android APK with 120 FPS hardware acceleration.',
      breadcrumbs: ['Developers', 'Android APK'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            The native Android APK delivers 120 FPS hardware acceleration, WebRTC voice communication, and full-screen immersion on Android mobile devices.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-between">
            <div>
              <strong className="text-[#0F172A] block text-sm">NexPlay Native Android Build (v2.4.0)</strong>
              <span className="text-xs text-[#64748B]">Size: 30.2 MB • Base L2 Optimized</span>
            </div>
            <a
              href="/downloads/nexplay.apk"
              download="NexPlay.apk"
              className="px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md"
            >
              <Download className="w-4 h-4" />
              <span>Download .APK</span>
            </a>
          </div>
        </div>
      )
    }
  ], [copiedCode]);

  // Current Active Section
  const currentSection = docSections.find((s) => s.id === activeSectionId) || docSections[0];

  // Search Results
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return docSections.filter(
      (s) => s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
    );
  }, [searchQuery, docSections]);

  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col font-sans selection:bg-[#DCFCE7] selection:text-[#15803D]">
      <Head>
        <title>{currentSection.title} | NexPlay Documentation</title>
        <meta name="description" content="Official technical documentation, game rulebooks, NFT community utilities, tournament escrow, and smart contract specs for NexPlay on Base." />
      </Head>

      {/* ======================================================== */}
      {/* TOP HEADER (Solid White + Lemon Green Accents)           */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8F0] px-4 sm:px-8 py-3 flex items-center justify-between">
        {/* Left: Mobile Toggle & Brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 rounded-xl border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div 
            onClick={() => router.push('/')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#22C55E] to-[#16A34A] p-0.5 shadow-sm flex-shrink-0">
              <img
                src="/NEXPLAY_logo.jpg"
                alt="NexPlay Logo"
                className="w-full h-full object-cover rounded-[10px]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-lg tracking-tight text-[#0F172A] group-hover:text-[#16A34A] transition-colors">
                nexplay
              </span>
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold border border-[#BBF7D0]">
                docs
              </span>
            </div>
          </div>
        </div>

        {/* Center: Search Trigger */}
        <div className="hidden sm:flex flex-1 max-w-md mx-6">
          <button
            onClick={() => setIsSearchOpen(true)}
            className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#86EFAC] text-xs text-[#64748B] flex items-center justify-between transition-all"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[#94A3B8]" />
              <span>Search documentation, game rules, NFT utility...</span>
            </div>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white text-[#475569] border border-[#CBD5E1] shadow-sm">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => router.push('/download')}
            className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-[#16A34A] bg-[#DCFCE7]/70 hover:bg-[#DCFCE7] border border-[#BBF7D0] px-3 py-1.5 rounded-xl transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download APK</span>
          </button>

          <a
            href="https://github.com/Expat-Q/base-miniapp-v2"
            target="_blank"
            rel="noreferrer"
            className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded-lg hover:bg-[#F1F5F9] transition-colors"
          >
            <Code2 className="w-4 h-4" />
            <span>GitHub</span>
          </a>

          <button
            onClick={() => router.push('/')}
            className="px-4 py-2 rounded-xl text-xs font-black font-game uppercase tracking-wider bg-[#22C55E] hover:bg-[#16A34A] text-white shadow-md active:scale-95 transition-all flex items-center gap-1.5"
          >
            <span>Enter App</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN LAYOUT (LEFT FIXED SIDEBAR + RIGHT CONTENT)         */}
      {/* ======================================================== */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        
        {/* LEFT SIDEBAR NAVIGATION */}
        <aside className={`w-72 border-r border-[#E2E8F0] bg-[#FAFAF9] p-4 flex-shrink-0 flex flex-col justify-between overflow-y-auto ${
          isMobileMenuOpen 
            ? 'fixed inset-y-0 left-0 z-50 w-72 shadow-2xl bg-white block' 
            : 'hidden md:flex'
        }`}>
          <div className="space-y-6">
            {navGroups.map((group) => {
              const Icon = group.icon;
              return (
                <div key={group.id} className="space-y-1.5">
                  <div className="flex items-center gap-2 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#64748B]">
                    <Icon className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>{group.title}</span>
                  </div>

                  <nav className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = activeSectionId === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveSectionId(item.id);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-between ${
                            isActive
                              ? 'bg-[#DCFCE7] text-[#15803D] font-bold border-l-4 border-[#16A34A] shadow-sm'
                              : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          {isActive && <ChevronRight className="w-3.5 h-3.5 text-[#16A34A]" />}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              );
            })}
          </div>

          {/* Sidebar Footer Link */}
          <div className="pt-6 border-t border-[#E2E8F0] mt-6">
            <a
              href="https://basescan.org"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-[#64748B] hover:text-[#16A34A] flex items-center justify-between font-mono"
            >
              <span>Base Mainnet (8453)</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </aside>

        {/* RIGHT ARTICLE CONTENT */}
        <main className="flex-1 p-6 sm:p-10 max-w-4xl overflow-y-auto">
          {/* Breadcrumb & Copy Header */}
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4 mb-6">
            <div className="flex items-center gap-1.5 text-xs text-[#64748B] font-mono">
              {currentSection.breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />}
                  <span className={idx === currentSection.breadcrumbs.length - 1 ? 'text-[#16A34A] font-bold' : ''}>
                    {crumb}
                  </span>
                </React.Fragment>
              ))}
            </div>

            <button
              onClick={() => copyToClipboard(window.location.href, 'page-url')}
              className="text-xs text-[#475569] hover:text-[#0F172A] flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white transition-all shadow-sm"
            >
              {copiedCode === 'page-url' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode === 'page-url' ? 'Link Copied' : 'Copy page'}</span>
            </button>
          </div>

          {/* Article Title & Summary */}
          <div className="space-y-2 mb-8">
            <span className="text-xs font-mono font-bold uppercase text-[#16A34A] tracking-wider">
              {currentSection.categoryTitle}
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-tight">
              {currentSection.title}
            </h1>
            <p className="text-base text-[#64748B] leading-relaxed">
              {currentSection.summary}
            </p>
          </div>

          {/* Main Article Body */}
          <div className="space-y-6">
            {currentSection.content}
          </div>

          {/* Bottom Pagination */}
          <div className="border-t border-[#E2E8F0] pt-8 mt-12 flex items-center justify-between">
            <button
              onClick={() => {
                const currentIndex = docSections.findIndex((s) => s.id === activeSectionId);
                if (currentIndex > 0) {
                  setActiveSectionId(docSections[currentIndex - 1].id);
                }
              }}
              className="text-xs font-bold text-[#475569] hover:text-[#0F172A] flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous Article</span>
            </button>

            <button
              onClick={() => {
                const currentIndex = docSections.findIndex((s) => s.id === activeSectionId);
                if (currentIndex < docSections.length - 1) {
                  setActiveSectionId(docSections[currentIndex + 1].id);
                }
              }}
              className="text-xs font-bold text-white bg-[#16A34A] hover:bg-[#15803D] flex items-center gap-1.5 px-4 py-2 rounded-xl shadow-md transition-colors"
            >
              <span>Next Article</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </main>
      </div>

      {/* ======================================================== */}
      {/* INSTANT SEARCH MODAL (Ctrl + K)                          */}
      {/* ======================================================== */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-[#BBF7D0] shadow-2xl overflow-hidden">
            {/* Search Input */}
            <div className="p-4 border-b border-[#E2E8F0] flex items-center gap-2 bg-[#F8FAFC]">
              <Search className="w-4 h-4 text-[#16A34A]" />
              <input
                type="text"
                autoFocus
                placeholder="Search protocol documentation, game rules, NFT utility..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-[#0F172A] placeholder-[#94A3B8] focus:outline-none"
              />
              <button
                onClick={() => setIsSearchOpen(false)}
                className="text-xs text-[#64748B] hover:text-[#0F172A] px-2 py-1 rounded bg-[#E2E8F0]"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {searchQuery.trim() === '' ? (
                <div className="py-8 text-center text-xs text-[#94A3B8]">
                  Type to search across all technical protocol sections...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#94A3B8]">
                  No matching documentation articles found.
                </div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    onClick={() => {
                      setActiveSectionId(res.id);
                      setIsSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left p-3 rounded-xl hover:bg-[#F0FDF4] transition-colors flex items-start justify-between group"
                  >
                    <div>
                      <h5 className="text-xs font-bold text-[#0F172A] group-hover:text-[#16A34A]">
                        {res.title}
                      </h5>
                      <p className="text-[11px] text-[#64748B] line-clamp-1">
                        {res.summary}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-[#16A34A] uppercase px-2 py-0.5 rounded bg-[#DCFCE7] border border-[#BBF7D0]">
                      {res.categoryTitle}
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
