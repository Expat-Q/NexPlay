import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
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
  X,
  CheckCircle2,
  ArrowRight,
  Database,
  Lock,
  Share2,
  Download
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

  // Navigation Group Categories
  const navGroups = [
    {
      id: 'quickstart',
      title: 'Quickstart & Basics',
      icon: Compass,
      items: [
        { id: 'intro', label: 'What is NexPlay Protocol?' },
        { id: 'wallet-setup', label: 'Wallet & Account Connection' },
        { id: 'gas-and-base', label: 'Gas & Transactions on Base' },
        { id: 'first-match', label: 'Playing Your First Match' }
      ]
    },
    {
      id: 'arcade-games',
      title: 'Arcade Arena & Games',
      icon: Gamepad2,
      items: [
        { id: 'chess-guide', label: 'Chess 3D (Rules & Clocks)' },
        { id: 'checkers-guide', label: 'Checkers 3D (Speed Jump)' },
        { id: 'ludo-guide', label: 'Ludo 3D (Token Racing)' },
        { id: 'bot-arena', label: 'Bot Practice vs Live Ranked' }
      ]
    },
    {
      id: 'tournaments-escrow',
      title: 'Tournaments & Escrow',
      icon: Trophy,
      items: [
        { id: 'bracket-tournaments', label: 'Single Elimination (0 BYEs)' },
        { id: 'leaderboard-leagues', label: 'Leaderboard & League Format' },
        { id: 'checkin-forfeit-rules', label: 'Check-In & Auto-Forfeit' },
        { id: 'escrow-distribution', label: 'Smart Escrow Prize Settlement' }
      ]
    },
    {
      id: 'nft-gating',
      title: 'NFT Realms & Gating',
      icon: Sparkles,
      items: [
        { id: 'continuous-gating', label: 'Continuous 4-Stage Gating' },
        { id: 'genesis-collection', label: 'Genesis NFT Collection' },
        { id: 'skins-multipliers', label: 'In-Game Skins & Hash Boosts' }
      ]
    },
    {
      id: 'tokenomics',
      title: 'Tokenomics & $NEX',
      icon: Coins,
      items: [
        { id: 'token-utilities', label: '$NEX Token Architecture' },
        { id: 'burn-staking', label: 'Deflationary Burn & Staking' },
        { id: 'pog-mining', label: 'Proof-of-Gameplay (PoG) Mining' }
      ]
    },
    {
      id: 'roadmap-tiers',
      title: 'Protocol Roadmap (2026–2027)',
      icon: Layers,
      items: [
        { id: 'roadmap-matrix', label: 'Roadmap Complexity Matrix' },
        { id: 'tier-1-token', label: 'Tier 1: $NEX Token Deployment' },
        { id: 'tier-2-nft', label: 'Tier 2: Genesis NFT Collection' },
        { id: 'tier-3-leagues', label: 'Tier 3: Seasonal Esports Leagues' },
        { id: 'tier-4-games', label: 'Tier 4: Next-Gen Game Suite' },
        { id: 'tier-5-mining', label: 'Tier 5: PoG In-Game Move Mining' },
        { id: 'tier-6-zk', label: 'Tier 6: ZK Compute & Block Solving' }
      ]
    },
    {
      id: 'dev-contracts',
      title: 'Smart Contracts & Specs',
      icon: Code2,
      items: [
        { id: 'contracts-network', label: 'Base L2 Network Parameters' },
        { id: 'escrow-contract-abi', label: 'TournamentPrizeEscrow.sol' },
        { id: 'download-apk-guide', label: 'Android APK Distribution' }
      ]
    }
  ];

  // Comprehensive Document Content Sections
  const docSections: DocSection[] = useMemo(() => [
    // ----------------------------------------------------
    // QUICKSTART SECTIONS
    // ----------------------------------------------------
    {
      id: 'intro',
      category: 'quickstart',
      categoryTitle: 'Quickstart & Basics',
      title: 'What is NexPlay Protocol?',
      summary: 'The competitive, provably fair skill-gaming and esports layer built natively on Base L2.',
      breadcrumbs: ['Quickstart', 'What is NexPlay?'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p className="text-base font-normal text-[#0F172A] leading-relaxed">
            <strong>NexPlay</strong> is a decentralized, server-authoritative skill-gaming infrastructure protocol deployed natively on <strong>Base L2</strong>. It unites classic competitive tabletop and strategy games (Chess, Checkers, Ludo, Poker, and 3D Racing) with on-chain automated prize escrows, cryptographic anti-cheat validation, and multi-stage NFT gating.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Sub-Second Finality on Base L2</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Transactions settle in under 1 second with sub-cent gas costs on Base Mainnet (Chain ID 8453), making real-time tournament buy-ins and instant prize payouts seamless for everyday gamers.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Server-Authoritative Anti-Cheat</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Every move, dice roll, and turn timer is deterministically certified by backend validation engines, preventing client-side injection, bot manipulation, and desynchronization exploits.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Audited Smart Escrows</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Prize pools are secured inside the <code className="text-[#15803D] bg-[#F0FDF4] px-1.5 py-0.5 rounded border border-[#BBF7D0]">TournamentPrizeEscrow.sol</code> smart contract. Funds cannot be intercepted and are automatically released to the champion's connected Base wallet.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#86EFAC] transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold mb-3 shadow-inner">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base text-[#0F172A] mb-1.5">Continuous NFT Holding Verification</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Players in gated cups must hold the verified collection asset throughout all 4 stages of competition: Join, Match Check-In, Match Launch, and Score Settlement.
              </p>
            </div>
          </div>

          <h2 className="text-xl font-black text-[#0F172A] pt-4 border-t border-[#E2E8F0]">Architecture at a Glance</h2>
          <p>
            NexPlay functions as a three-tier Web3 gaming infrastructure:
          </p>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span><strong>Client Layer:</strong> Next.js 14 WebApp + Native Capacitor Android runtime with WebGL/Three.js 120 FPS rendering.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span><strong>Real-Time Game Gateway:</strong> High-throughput Socket.io cluster managing matchmaking, move validation, and WebRTC audio rooms.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span><strong>Settlement Layer:</strong> Solidity smart contracts deployed on Base L2 securing wagers, prize pools, and NFT verification.</span>
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'wallet-setup',
      category: 'quickstart',
      categoryTitle: 'Quickstart & Basics',
      title: 'Wallet & Account Connection',
      summary: 'How authentication, embedded smart wallets, and Privy social logins function in NexPlay.',
      breadcrumbs: ['Quickstart', 'Wallet Connection'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay supports seamless Web3 and Web2 onboarding through <strong>Privy</strong> and <strong>Coinbase Smart Wallet</strong>, allowing players to connect with existing self-custody wallets or sign in via email/socials with automated embedded wallets.
          </p>

          <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs space-y-2">
            <strong className="text-[#14532D] font-bold block flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-[#16A34A]" />
              Supported Wallet Providers
            </strong>
            <ul className="list-disc list-inside space-y-1 text-[#166534]">
              <li><strong>Coinbase Smart Wallet:</strong> Zero-install passkey biometrics on Base.</li>
              <li><strong>EVM Wallets:</strong> MetaMask, Rainbow, Rabby, Trust Wallet.</li>
              <li><strong>Social & Web2:</strong> Email OTP, Google, Twitter/X, Farcaster Frame Auth.</li>
              <li><strong>Embedded Wallets:</strong> Generated automatically with gasless account abstraction.</li>
            </ul>
          </div>

          <h2 className="text-xl font-black text-[#0F172A] pt-4 border-t border-[#E2E8F0]">Step-by-Step Connection Guide</h2>
          <ol className="space-y-4 text-xs">
            <li className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-[#0F172A] block text-sm mb-1">Step 1: Click "Connect Wallet"</strong>
              <span>Tap the connection button in the top navigation or lobby. Select your preferred login method.</span>
            </li>
            <li className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-[#0F172A] block text-sm mb-1">Step 2: Sign Authentication Challenge (SIWE)</strong>
              <span>Your wallet will request a gasless cryptographic signature validating wallet ownership. No transaction fee is incurred.</span>
            </li>
            <li className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-[#0F172A] block text-sm mb-1">Step 3: Profile Initialization & Daily Streak</strong>
              <span>Once connected, your username and avatar are generated. Claim your Day 1 login bonus from the flame icon in the top header.</span>
            </li>
          </ol>
        </div>
      )
    },
    {
      id: 'gas-and-base',
      category: 'quickstart',
      categoryTitle: 'Quickstart & Basics',
      title: 'Gas & Transactions on Base L2',
      summary: 'Understanding network fees, USDC payments, and sub-cent transaction execution on Base.',
      breadcrumbs: ['Quickstart', 'Gas & Base L2'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay operates natively on <strong>Base L2</strong>, the Ethereum Layer 2 built on the OP Stack by Coinbase. Base provides institutional-grade security with near-zero transaction costs.
          </p>

          <div className="overflow-x-auto my-4">
            <table className="w-full text-xs text-left border border-[#E2E8F0] rounded-xl overflow-hidden">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#0F172A]">
                <tr>
                  <th className="p-3 font-black">Operation</th>
                  <th className="p-3 font-black">Currency</th>
                  <th className="p-3 font-black">Average Gas Cost</th>
                  <th className="p-3 font-black">Settlement Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <td className="p-3 font-semibold">Tournament Buy-in</td>
                  <td className="p-3">USDC / $NEX</td>
                  <td className="p-3 font-mono text-[#16A34A]">&lt; $0.005</td>
                  <td className="p-3">~800 ms</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">In-Game Move Execution</td>
                  <td className="p-3">Off-chain / PoG</td>
                  <td className="p-3 font-mono text-[#16A34A]">$0.00 (Gasless)</td>
                  <td className="p-3">Instant (&lt; 30 ms)</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Championship Payout Claim</td>
                  <td className="p-3">USDC</td>
                  <td className="p-3 font-mono text-[#16A34A]">&lt; $0.008</td>
                  <td className="p-3">1 block (~2s)</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">NFT Avatar Mint / Equip</td>
                  <td className="p-3">ETH / Gasless</td>
                  <td className="p-3 font-mono text-[#16A34A]">&lt; $0.01</td>
                  <td className="p-3">~1.2 s</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )
    },
    {
      id: 'first-match',
      category: 'quickstart',
      categoryTitle: 'Quickstart & Basics',
      title: 'Playing Your First Match',
      summary: 'A step-by-step walkthrough for launching practice matches, 1v1 battles, and tournament brackets.',
      breadcrumbs: ['Quickstart', 'First Match'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay provides two distinct competitive modes: <strong>Casual Practice (Single Player / Bot)</strong> and <strong>Ranked Multiplayer & Tournaments</strong>.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold">
                1
              </div>
              <h4 className="font-bold text-sm text-[#0F172A]">Bot Practice Arena</h4>
              <p className="text-xs text-[#64748B]">
                Ideal for learning game rules and testing opening theory. Features adaptive AI bots with sub-second moves and zero risk to rating.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
              <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center font-bold">
                2
              </div>
              <h4 className="font-bold text-sm text-[#0F172A]">Live Match (Ranked)</h4>
              <p className="text-xs text-[#64748B]">
                Matchmaking automatically pairs players in real-time by rating. Winners earn ELO rating points, climb seasonal leaderboards, and accumulate $NEX.
              </p>
            </div>
          </div>
        </div>
      )
    },

    // ----------------------------------------------------
    // ARCADE ARENA & GAMES
    // ----------------------------------------------------
    {
      id: 'chess-guide',
      category: 'arcade-games',
      categoryTitle: 'Arcade Arena & Games',
      title: 'Chess 3D (Rules & Rapid Clocks)',
      summary: 'FIDE standard chess rules, 5-minute rapid blitz clocks, disconnection grace, and engine detection.',
      breadcrumbs: ['Arcade Arena', 'Chess 3D'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Chess 3D on NexPlay is played according to standard <strong>FIDE International Chess rules</strong> on an interactive 3D board rendered via Three.js with server-authoritative move validation.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
            <h3 className="font-black text-sm text-[#0F172A]">Match Clock & Timing Specifications:</h3>
            <ul className="space-y-1.5 text-xs text-[#475569]">
              <li>• <strong>Clock Time:</strong> 5 minutes (300 seconds) per player (Rapid Blitz).</li>
              <li>• <strong>Turn Timeout:</strong> Running out of time results in an immediate loss by timeout (Flag fall).</li>
              <li>• <strong>Disconnection Grace Period:</strong> If a player disconnects, a <strong>30-second grace timer</strong> activates to allow reconnecting before an automatic forfeiture is certified.</li>
              <li>• <strong>Legal Moves:</strong> Castling (kingside & queenside), en passant captures, and pawn promotions are fully supported and validated on the backend.</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'checkers-guide',
      category: 'arcade-games',
      categoryTitle: 'Arcade Arena & Games',
      title: 'Checkers 3D (Multi-Jump Mechanics)',
      summary: 'American standard checkers rules, mandatory jump chains, and King piece crowning.',
      breadcrumbs: ['Arcade Arena', 'Checkers 3D'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Checkers 3D is played on an 8x8 checkerboard with 12 pieces per player. Forward diagonal moves, multi-jump captures, and king promotions are fully automated.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2 text-xs">
            <h3 className="font-black text-sm text-[#0F172A]">Core Rules:</h3>
            <ul className="list-disc list-inside space-y-1 text-[#475569]">
              <li><strong>Mandatory Jumps:</strong> If a jump capture is available, the game engine enforces capture priority.</li>
              <li><strong>Multi-Jump Chains:</strong> If a piece lands on a square where another jump is possible, the turn continues until all valid jumps are executed.</li>
              <li><strong>King Crowning:</strong> Pieces reaching the opponent's back rank are crowned Kings and can move backwards and forwards diagonally.</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'ludo-guide',
      category: 'arcade-games',
      categoryTitle: 'Arcade Arena & Games',
      title: 'Ludo 3D (Token Racing & Dice Math)',
      summary: 'Multiplayer token racing, cryptographic dice entropy, knockout rules, and bonus turns.',
      breadcrumbs: ['Arcade Arena', 'Ludo 3D'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Ludo 3D supports 2 to 4 player token races. Players roll a 6-sided die to advance their 4 tokens from the yard to the home triangle.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-[#0F172A] block mb-1">Rolling a 6</strong>
              <p className="text-[#64748B]">
                Grants permission to release a token from the yard onto the track and awards an extra bonus dice roll.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
              <strong className="text-[#0F172A] block mb-1">Knockout Capture</strong>
              <p className="text-[#64748B]">
                Landing on an opponent's token sends it back to their yard and awards an additional bonus roll.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'bot-arena',
      category: 'arcade-games',
      categoryTitle: 'Arcade Arena & Games',
      title: 'Bot Practice vs Live Ranked',
      summary: 'Differences between local AI practice sessions and on-chain certified multiplayer rooms.',
      breadcrumbs: ['Arcade Arena', 'Bot Practice'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay distinguishes between client-side practice matches and server-certified multiplayer arena rooms:
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-[#E2E8F0] rounded-xl overflow-hidden">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#0F172A]">
                <tr>
                  <th className="p-3 font-black">Feature</th>
                  <th className="p-3 font-black">Bot Practice</th>
                  <th className="p-3 font-black">Live Ranked Arena</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <td className="p-3 font-semibold">Opponent Type</td>
                  <td className="p-3">Local AI Engine</td>
                  <td className="p-3">Verified Real Player</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Rating Impact</td>
                  <td className="p-3">None</td>
                  <td className="p-3">Elo rating updates (+25 Win / -10 Loss)</td>
                </tr>
                <tr>
                  <td className="p-3 font-semibold">Prize Eligibility</td>
                  <td className="p-3">None</td>
                  <td className="p-3">USDC & $NEX Prize Pool Claims</td>
                </tr>
              </tbody>
            </table>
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
      categoryTitle: 'Tournaments & Escrow',
      title: 'Single Elimination Knockouts (0 BYEs)',
      summary: '100% Fill-to-Start tournament design, binary tree advancement, and championship matchmaking.',
      breadcrumbs: ['Tournaments & Escrow', 'Bracket Tournaments'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay tournaments feature a strict <strong>100% Fill-to-Start</strong> policy. To preserve competitive integrity and prevent synthetic exploits, bracket tournaments launch exclusively when every seed slot is occupied by a genuine registered player.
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
      categoryTitle: 'Tournaments & Escrow',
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
      categoryTitle: 'Tournaments & Escrow',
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
      categoryTitle: 'Tournaments & Escrow',
      title: 'Smart Escrow Prize Settlement',
      summary: 'Mathematical breakdown of prize distribution tiers and on-chain release mechanisms.',
      breadcrumbs: ['Tournaments & Escrow', 'Escrow Settlement'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Prize pools are locked on Base in <code className="text-[#15803D] bg-[#F0FDF4] px-1 rounded border border-[#BBF7D0]">TournamentPrizeEscrow.sol</code>. Upon certification of the final match, prizes are distributed programmatically.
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
    // NFT REALMS & GATING
    // ----------------------------------------------------
    {
      id: 'continuous-gating',
      category: 'nft-gating',
      categoryTitle: 'NFT Realms & Gating',
      title: 'Continuous 4-Stage Holding Verification',
      summary: 'Multi-RPC fallback engine verifying on-chain NFT holding throughout the entire tournament.',
      breadcrumbs: ['NFT Realms', 'Continuous Gating'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay solves the flash-loan / quick-dump vulnerability in Web3 gaming tournaments by executing <strong>Continuous Holding Verification</strong> across 4 discrete gates:
          </p>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 1: Entry Registration</strong>
                <span className="text-[#64748B]">Checks on-chain balanceOf(player) before reserving a bracket slot.</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Active</span>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 2: Match Check-In</strong>
                <span className="text-[#64748B]">Blocks check-in with 403 error if the NFT was sold or transferred.</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Active</span>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 3: Match Launch</strong>
                <span className="text-[#64748B]">Verifies both participants before game clock launch.</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Active</span>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <strong className="text-[#0F172A] block">Gate 4: Score Settlement</strong>
                <span className="text-[#64748B]">Verifies winner still holds the NFT before certifying bracket progression.</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-mono font-bold">Active</span>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'genesis-collection',
      category: 'nft-gating',
      categoryTitle: 'NFT Realms & Gating',
      title: 'Genesis NFT Collection',
      summary: '10,000 cyberpunk utility assets delivering VIP access, cosmetics, and hash multipliers.',
      breadcrumbs: ['NFT Realms', 'Genesis NFT Collection'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            The NexPlay Genesis Collection comprises 10,000 algorithmic cyberpunk digital assets minted via the gas-optimized <strong>ERC-721A standard</strong> on Base L2.
          </p>

          <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs space-y-2 text-[#166534]">
            <strong className="font-bold text-[#14532D] block">Holder Benefits:</strong>
            <ul className="list-disc list-inside space-y-1">
              <li>Exclusive entry into Sponsored High-Roller tournaments.</li>
              <li>Equippable 3D custom board skins and animated piece sets.</li>
              <li>1.5x to 3.0x Proof-of-Gameplay move mining multiplier.</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'skins-multipliers',
      category: 'nft-gating',
      categoryTitle: 'NFT Realms & Gating',
      title: 'In-Game Skins & Hash Boosts',
      summary: 'How holding Genesis NFTs elevates player $NEX, cosmetic customizers, and token yields.',
      breadcrumbs: ['NFT Realms', 'Skins & Multipliers'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay allows players to equip their verified Base NFTs directly as 3D avatars and custom board skins.
          </p>
        </div>
      )
    },

    // ----------------------------------------------------
    // TOKENOMICS & $NEX
    // ----------------------------------------------------
    {
      id: 'token-utilities',
      category: 'tokenomics',
      categoryTitle: 'Tokenomics & $NEX',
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
              <strong className="text-base text-[#2563EB] font-mono">Base L2 (8453)</strong>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'burn-staking',
      category: 'tokenomics',
      categoryTitle: 'Tokenomics & $NEX',
      title: 'Deflationary Burn & Staking',
      summary: '15% automated tournament rake buyback and burn mechanics.',
      breadcrumbs: ['Tokenomics', 'Burn & Staking'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            NexPlay implements programmatic token deflation: <strong>15% of all tournament host rake</strong> is automatically routed to an on-chain burn address.
          </p>
        </div>
      )
    },
    {
      id: 'pog-mining',
      category: 'tokenomics',
      categoryTitle: 'Tokenomics & $NEX',
      title: 'Proof-of-Gameplay (PoG) Mining',
      summary: 'How competitive moves generate cryptographic Merkle vouchers for gasless $NEX claims.',
      breadcrumbs: ['Tokenomics', 'PoG Move Mining'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Every legal move in certified ranked matches hashes:
          </p>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#0F172A]">
            MoveHash = keccak256(MatchID, MoveNumber, StateHash, Timestamp, PlayerWallet)
          </div>
          <p className="text-xs text-[#64748B]">
            Aggregated into episodic Merkle trees for gasless EIP-712 reward vouchers claimable against the $NEX Vault.
          </p>
        </div>
      )
    },

    // ----------------------------------------------------
    // STRATEGIC ROADMAP (ORDERED BY COMPLEXITY)
    // ----------------------------------------------------
    {
      id: 'roadmap-matrix',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Roadmap Complexity Matrix',
      summary: 'Strategic milestones arranged strictly from simplest baseline contracts to hardest edge compute.',
      breadcrumbs: ['Roadmap', 'Complexity Matrix'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            Our strategic milestones are categorized into <strong>6 progressive complexity tiers</strong>:
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-[#E2E8F0] rounded-xl overflow-hidden">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#0F172A]">
                <tr>
                  <th className="p-3 font-black">Tier</th>
                  <th className="p-3 font-black">Feature Milestone</th>
                  <th className="p-3 font-black">Complexity</th>
                  <th className="p-3 font-black">Target Horizon</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <td className="p-3 font-bold text-[#16A34A]">Tier 1</td>
                  <td className="p-3 font-semibold">$NEX Token Deployment on Base</td>
                  <td className="p-3 font-mono text-[#16A34A]">⭐ Low</td>
                  <td className="p-3">Phase 1: Q3 2026</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-[#16A34A]">Tier 2</td>
                  <td className="p-3 font-semibold">Genesis NFT Collection on Base</td>
                  <td className="p-3 font-mono text-[#16A34A]">⭐⭐ Low-Med</td>
                  <td className="p-3">Phase 1: Q3 2026</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-[#2563EB]">Tier 3</td>
                  <td className="p-3 font-semibold">Automated Seasonal Esports Leagues</td>
                  <td className="p-3 font-mono text-[#2563EB]">⭐⭐⭐ Med</td>
                  <td className="p-3">Phase 2: Q4 2026</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-[#D97706]">Tier 4</td>
                  <td className="p-3 font-semibold">Next-Gen Games (Poker, 3D Racing, Fighting)</td>
                  <td className="p-3 font-mono text-[#D97706]">⭐⭐⭐⭐ High</td>
                  <td className="p-3">Phase 3: Q1 2027</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-[#D97706]">Tier 5</td>
                  <td className="p-3 font-semibold">Proof-of-Gameplay (PoG) Move Mining</td>
                  <td className="p-3 font-mono text-[#D97706]">⭐⭐⭐⭐⭐ Adv</td>
                  <td className="p-3">Phase 4: Q2 2027</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-[#DC2626]">Tier 6</td>
                  <td className="p-3 font-semibold">Move Block Solving & Edge Compute</td>
                  <td className="p-3 font-mono text-[#DC2626]">⭐⭐⭐⭐⭐⭐ Hardest</td>
                  <td className="p-3">Phase 5: Q3+ 2027</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )
    },
    {
      id: 'tier-1-token',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Tier 1: $NEX Token Deployment on Base',
      summary: 'Baseline ERC-20 contract, ERC20Votes governance, and automated deflationary burn.',
      breadcrumbs: ['Roadmap', 'Tier 1: $NEX Token'],
      content: (
        <div className="space-y-4 text-[#334155] text-sm">
          <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-mono text-xs font-bold">Complexity: ⭐ Low (Standard EVM Contract)</span>
          <p>
            Deployment of standard OpenZeppelin ERC-20 contract on Base L2 with fixed hard cap, gasless approvals (EIP-2612), and escrow fee burning integration.
          </p>
        </div>
      )
    },
    {
      id: 'tier-2-nft',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Tier 2: Genesis NFT Collection',
      summary: '10,000 ERC-721A assets with continuous multi-RPC holding validation.',
      breadcrumbs: ['Roadmap', 'Tier 2: Genesis NFT'],
      content: (
        <div className="space-y-4 text-[#334155] text-sm">
          <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-mono text-xs font-bold">Complexity: ⭐⭐ Low-Medium (ERC-721A + IPFS Metadata)</span>
          <p>
            Batch-mint optimized collection with on-chain metadata rendering and continuous holding validation.
          </p>
        </div>
      )
    },
    {
      id: 'tier-3-leagues',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Tier 3: Seasonal Esports Leagues',
      summary: '30-day esports seasons, automated divisional promotions, and multi-sig escrow payouts.',
      breadcrumbs: ['Roadmap', 'Tier 3: Seasonal Leagues'],
      content: (
        <div className="space-y-4 text-[#334155] text-sm">
          <span className="px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E40AF] font-mono text-xs font-bold">Complexity: ⭐⭐⭐ Medium (Escrow Automation & Scheduled Crons)</span>
          <p>
            Automated divisional tiers (Bronze → NexMaster), Elo rating decay curves, and smart escrow jackpot allocations.
          </p>
        </div>
      )
    },
    {
      id: 'tier-4-games',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Tier 4: Next-Gen Game Suite Expansion',
      summary: 'Mental Poker cryptography, 3D WebGL kart racing, and GGPO frame rollback arcade fighting.',
      breadcrumbs: ['Roadmap', 'Tier 4: Next-Gen Games'],
      content: (
        <div className="space-y-4 text-[#334155] text-sm">
          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-mono text-xs font-bold">Complexity: ⭐⭐⭐⭐ High (Rollback Netcode & Cryptographic Card Shuffling)</span>
          <p>
            Expanding beyond tabletop games to SRA commutative encrypted poker, Rapier3D kart racing physics, and 2.5D combo fighters.
          </p>
        </div>
      )
    },
    {
      id: 'tier-5-mining',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Tier 5: Proof-of-Gameplay Move Mining',
      summary: 'Ephemeral move state channel hashing, Merkle tree batching, and gasless EIP-712 claims.',
      breadcrumbs: ['Roadmap', 'Tier 5: PoG Mining'],
      content: (
        <div className="space-y-4 text-[#334155] text-sm">
          <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-mono text-xs font-bold">Complexity: ⭐⭐⭐⭐⭐ Advanced (State Channel Merkle Accumulators)</span>
          <p>
            Client signed keccak256 move proofs aggregated into episodic Merkle vouchers for gasless on-chain redemption.
          </p>
        </div>
      )
    },
    {
      id: 'tier-6-zk',
      category: 'roadmap-tiers',
      categoryTitle: 'Protocol Roadmap (2026–2027)',
      title: 'Tier 6: ZK Compute & Block Solving',
      summary: 'Zero-Knowledge (ZK-STARK) proof generation in background WASM WebWorkers with Layer 3 rollups.',
      breadcrumbs: ['Roadmap', 'Tier 6: ZK Compute'],
      content: (
        <div className="space-y-4 text-[#334155] text-sm">
          <span className="px-2 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] font-mono text-xs font-bold">Complexity: ⭐⭐⭐⭐⭐⭐ Frontier (ZK Circuits & Edge Prover Nodes)</span>
          <p>
            Transforming gameplay computations into decentralized edge verification proofs posted periodically to Base L2.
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
      categoryTitle: 'Smart Contracts & Specs',
      title: 'Base L2 Network Parameters',
      summary: 'Chain IDs, RPC endpoints, and block explorer endpoints for Base Mainnet and Sepolia.',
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
              <span className="text-[#64748B]">RPC URL:</span>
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
      categoryTitle: 'Smart Contracts & Specs',
      title: 'TournamentPrizeEscrow.sol Interface',
      summary: 'Solidity interface and methods for funding, escrowing, and settling tournament prize pools.',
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
      categoryTitle: 'Smart Contracts & Specs',
      title: 'Android APK Distribution',
      summary: 'Downloading and installing the native NexPlay Android APK (v2.4.0).',
      breadcrumbs: ['Developers', 'Android APK'],
      content: (
        <div className="space-y-6 text-[#334155] leading-relaxed text-sm">
          <p>
            The native Android APK delivers 120 FPS hardware acceleration, WebRTC voice communication, and full-screen immersion.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-between">
            <div>
              <strong className="text-[#0F172A] block text-sm">NexPlay Native Android Build (v2.4.0)</strong>
              <span className="text-xs text-[#64748B]">Size: 30.2 MB • Base L2 Verified</span>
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
        <meta name="description" content="Official technical documentation, tournament rules, smart contract specifications, and roadmap for NexPlay on Base." />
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

        {/* Center: Search Trigger (Base Docs Style) */}
        <div className="hidden sm:flex flex-1 max-w-md mx-6">
          <button
            onClick={() => setIsSearchOpen(true)}
            className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#86EFAC] text-xs text-[#64748B] flex items-center justify-between transition-all"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[#94A3B8]" />
              <span>Search documentation, rules, smart contracts...</span>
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
                placeholder="Search protocol documentation, rules, tokenomics, smart contracts..."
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
