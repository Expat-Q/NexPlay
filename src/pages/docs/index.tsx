import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
import { 
  ArrowLeft, 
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
  Award
} from 'lucide-react';

export default function DocsPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLush = theme === 'lush';
  const [activeTab, setActiveTab] = useState<'roadmap' | 'rules'>('roadmap');

  const roadmapItems = [
    {
      id: 'token',
      tier: 'Tier 1 • Simplest',
      icon: Coins,
      title: '$NEX Token Deployment on Base',
      badge: 'Base L2 Native',
      phase: 'Phase 1: Q3 2026',
      complexity: '⭐ Low Complexity (Standard ERC-20)',
      color: 'from-amber-500 to-yellow-500',
      description: 'The foundational utility, staking, and governance token powering the entire NexPlay gaming layer.',
      details: [
        'Tournament Staking & Entry Fees: Discounted buy-ins when paid in $NEX.',
        'Wager Liquidity Pools: Yield farming opportunities for platform liquidity providers.',
        'Prize Pool Multipliers: Holding or staking $NEX boosts tournament payout percentages.',
        'DAO Governance: Community voting on new game integrations and platform fee distributions.',
        'Smart Contract Architecture: OpenZeppelin ERC20Votes & ERC20Permit with deflationary fee burn mechanics.'
      ]
    },
    {
      id: 'nft',
      tier: 'Tier 2 • Simple',
      icon: Sparkles,
      title: 'Genesis NFT Collection on Base',
      badge: '10,000 Cyberpunk Assets',
      phase: 'Phase 1: Q3 2026',
      complexity: '⭐⭐ Low-Medium Complexity (ERC-721A)',
      color: 'from-purple-500 to-indigo-500',
      description: 'Exclusive utility NFTs unlocking VIP tournaments, continuous gating, cosmetic customizations, and hash multipliers.',
      details: [
        'Continuous Tournament Gating: Strict on-chain holding verification enforced at join, check-in, match start, and score submission.',
        'Dynamic In-Game Avatars & Skins: 3D character models and premium board cosmetics.',
        'Move Mining Multiplier: Tiered hash multipliers (1.2x – 3.0x) for in-game move mining rewards.',
        'Marketplace Integration: Real-time floor pricing and embedded trading on Base L2.'
      ]
    },
    {
      id: 'leagues',
      tier: 'Tier 3 • Moderate',
      icon: Trophy,
      title: 'Automated Seasonal & League Competitions',
      badge: 'Divisions & Dynamic Prizes',
      phase: 'Phase 2: Q4 2026',
      complexity: '⭐⭐⭐ Medium Complexity (Automated Smart Escrows)',
      color: 'from-orange-500 to-amber-600',
      description: 'Structured 30-day esports seasons with tiered divisions, dynamic prize pools, and automated on-chain payouts.',
      details: [
        'Divisions: Bronze → Silver → Gold → Platinum → Diamond → NexMaster.',
        'Automated Smart Escrow Distribution: End-of-season payouts triggered automatically via multi-sig prize contracts.',
        'ELO Rating Decay: Automated seasonal decay curve preventing leaderboard stagnation.',
        'Guild & Clan Wars: Team score aggregations competing for seasonal protocol jackpot vaults.'
      ]
    },
    {
      id: 'games',
      tier: 'Tier 4 • Complex',
      icon: Gamepad2,
      title: 'Next-Gen Game Suite Expansion',
      badge: 'Poker, Racing & Fighting',
      phase: 'Phase 3: Q1 2027',
      complexity: '⭐⭐⭐⭐ High Complexity (Netcode & Cryptography)',
      color: 'from-emerald-500 to-teal-500',
      description: 'Expanding NexPlay beyond board games to high-stakes provably fair poker, 3D WebGL / WebGPU racing, and arcade fighting.',
      details: [
        'Provably Fair Texas Holdem: Cryptographic mental poker (SRA/Shamir commutative encryption) with real-time multi-table tournaments.',
        '3D WebGL/WebGPU Racing: High-speed arcade kart racing with server-authoritative Rapier3D physics and rollback netcode.',
        'Arcade Fighting Video Games: Real-time 2.5D combo fighters featuring GGPO frame state synchronization over WebRTC.'
      ]
    },
    {
      id: 'mining',
      tier: 'Tier 5 • Advanced',
      icon: Pickaxe,
      title: 'Proof-of-Gameplay (PoG) Move Mining',
      badge: 'Mine $NEX While Playing',
      phase: 'Phase 4: Q2 2027',
      complexity: '⭐⭐⭐⭐⭐ Advanced (State Channel Merkle Accumulators)',
      color: 'from-blue-500 to-cyan-500',
      description: 'Every valid competitive move executed in games mines $NEX tokens through cryptographic state channel proofs.',
      details: [
        'Move-Level Proofs: Client engine signs keccak256 hashes of match ID, move sequence, and game state.',
        'Merkle Voucher Aggregation: Game server aggregates episodic moves into gasless EIP-712 reward vouchers.',
        'Gasless Claims: Redeem vouchers against the $NEX Rewards Vault on Base via Account Abstraction.',
        'Anti-Cheat Neural Guard: Behavioral biometric heuristic analysis filtering out automated bot scripts.'
      ]
    },
    {
      id: 'compute',
      tier: 'Tier 6 • Hardest / Frontier',
      icon: Cpu,
      title: 'Move Block Solving & Edge Compute Routing',
      badge: 'Decentralized Edge Validation',
      phase: 'Phase 5: Q3+ 2027',
      complexity: '⭐⭐⭐⭐⭐⭐ Hardest (ZK-STARK Provers & Edge Compute)',
      color: 'from-pink-500 to-rose-500',
      description: 'Complex gameplay moves double as verification proofs for decentralized compute, puzzle solving, and mini-state rollups.',
      details: [
        'Gamified ZK-Proof Generation: Puzzles and endgame positions mapped to Zero-Knowledge (ZK-STARK) verification steps.',
        'Edge Validation: Client nodes cooperatively validate state transitions of concurrent tournament matches.',
        'Layer 3 Settlement Blocks: Aggregated match rollups posted periodically to Base L2.',
        'WASM Background Workers: Client Edge nodes executing compute tasks during opponent think time.'
      ]
    }
  ];

  return (
    <div className={'min-h-screen pb-20 ' + (isLush ? 'bg-gradient-to-b from-[#0a1811] via-[#050f0a] to-[#020704] text-emerald-100' : 'bg-gradient-to-b from-slate-950 via-slate-900 to-black text-slate-100')}>
      <Head>
        <title>Protocol Documentation & Roadmap | NexPlay</title>
        <meta name="description" content="Comprehensive protocol docs, tournament rulebook, architecture, and strategic roadmap for NexPlay on Base." />
      </Head>

      {/* Header */}
      <header className={'sticky top-0 z-30 border-b backdrop-blur-xl px-4 py-3.5 flex items-center justify-between ' + (isLush ? 'bg-[#0a1811]/90 border-emerald-800/40' : 'bg-slate-950/90 border-slate-800/60')}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className={'p-2 rounded-xl border transition-all active:scale-95 ' + (isLush ? 'bg-emerald-950/60 border-emerald-700/50 hover:bg-emerald-900/60 text-emerald-300' : 'bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300')}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className={'w-5 h-5 ' + (isLush ? 'text-emerald-400' : 'text-cyan-400')} />
              <h1 className="font-black text-lg tracking-tight">NexPlay Protocol Docs</h1>
            </div>
            <p className="text-xs text-slate-400">Official Tournament Rules & Strategic Roadmap</p>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Hero Banner */}
        <div className={'relative overflow-hidden rounded-3xl border p-6 ' + (isLush ? 'bg-gradient-to-br from-emerald-950/70 via-emerald-900/30 to-slate-950 border-emerald-700/40' : 'bg-gradient-to-br from-cyan-950/60 via-slate-900/70 to-purple-950/40 border-slate-800')}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Base L2 Native Gaming Protocol</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black mb-2">
            Competitive Web3 Skill Gaming Layer
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            NexPlay combines server-authoritative matchmaking with Base L2 smart contracts, multi-stage continuous NFT verification, automated smart escrows, and Proof-of-Gameplay move mining.
          </p>

          {/* Section Switcher Tabs */}
          <div className="flex items-center gap-2 mt-5">
            <button
              onClick={() => setActiveTab('roadmap')}
              className={'px-4 py-2 rounded-xl text-xs font-bold transition-all ' + (activeTab === 'roadmap' ? (isLush ? 'bg-emerald-500 text-black shadow-lg' : 'bg-cyan-500 text-black shadow-lg') : 'bg-black/40 border border-white/10 text-slate-300 hover:text-white')}
            >
              🗺️ Roadmap (Simplest → Hardest)
            </button>
            <button
              onClick={() => setActiveTab('rules')}
              className={'px-4 py-2 rounded-xl text-xs font-bold transition-all ' + (activeTab === 'rules' ? (isLush ? 'bg-emerald-500 text-black shadow-lg' : 'bg-cyan-500 text-black shadow-lg') : 'bg-black/40 border border-white/10 text-slate-300 hover:text-white')}
            >
              📜 Tournament Rulebook & Gating
            </button>
          </div>
        </div>

        {/* TAB 1: ROADMAP (SIMPLEST TO HARDEST) */}
        {activeTab === 'roadmap' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-400" />
                Strategic Roadmap Milestones (Ordered by Complexity)
              </h3>
              <span className="text-xs text-slate-400 font-mono">6 Progressive Tiers</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roadmapItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className={'rounded-3xl border p-5 transition-all hover:border-slate-600 ' + (isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800/80')}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className={'w-10 h-10 rounded-2xl bg-gradient-to-tr ' + item.color + ' flex items-center justify-center text-white shadow-lg'}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-slate-800/80 text-cyan-300 border border-slate-700/60 block mb-1">
                          {item.tier}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400 block">
                          {item.phase}
                        </span>
                      </div>
                    </div>

                    <h4 className="font-bold text-base text-slate-100 mb-1">{item.title}</h4>
                    <span className="text-[11px] font-mono text-emerald-400 block mb-2">{item.complexity}</span>
                    <p className="text-xs text-slate-300 mb-4 leading-relaxed">{item.description}</p>

                    <div className="space-y-2 border-t border-slate-800/80 pt-3">
                      {item.details.map((detail, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs text-slate-400 leading-snug">
                          <ChevronRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{detail}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: TOURNAMENT RULEBOOK & PROTOCOL SPECIFICATION */}
        {activeTab === 'rules' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                Official Tournament Rulebook & Gating Specification
              </h3>
              <span className="text-xs text-slate-400 font-mono">Enforced by Smart Contracts</span>
            </div>

            {/* Rule 1: Continuous NFT Gating */}
            <div className={'rounded-3xl border p-5 space-y-3 ' + (isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800/80')}>
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <Sparkles className="w-4 h-4" />
                <h4>1. Continuous NFT Holding Verification Policy</h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                To prevent flash-loan exploits and quick-flip registration dumping, players in NFT-gated tournaments must maintain verifiable on-chain ownership of the required collection asset throughout the <strong>entire competition period</strong>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                  <span className="font-bold text-emerald-300 block">Gate 1: Entry Registration</span>
                  <span className="text-slate-400">On-chain `balanceOf` check validates holding before reserving a tournament seed.</span>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                  <span className="font-bold text-emerald-300 block">Gate 2: Match Check-In</span>
                  <span className="text-slate-400">Verified during the 5-minute pre-match window. Blocked if transferred.</span>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                  <span className="font-bold text-emerald-300 block">Gate 3: Match Launch</span>
                  <span className="text-slate-400">Both competitors verified before socket room handshake and game clock launch.</span>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                  <span className="font-bold text-emerald-300 block">Gate 4: Score Settlement</span>
                  <span className="text-slate-400">Verified before certifying match victory and advancing seeds in the bracket tree.</span>
                </div>
              </div>
            </div>

            {/* Rule 2: Single Elimination Bracket Rules */}
            <div className={'rounded-3xl border p-5 space-y-3 ' + (isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800/80')}>
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                <Swords className="w-4 h-4" />
                <h4>2. Single-Elimination Bracket System (100% Real Players)</h4>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span><strong>Zero Synthetic BYEs:</strong> Bracket matches launch only when 100% of seed slots are filled by authentic players.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span><strong>Binary Advancement:</strong> Winners immediately advance to the next round slot (Round N Match M → Round N+1 Match ceil(M/2)).</span>
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span><strong>Knockout Elimination:</strong> A single match loss eliminates a participant from championship contention.</span>
                </li>
              </ul>
            </div>

            {/* Rule 3: Check-in, Timer & Auto-Forfeiture */}
            <div className={'rounded-3xl border p-5 space-y-3 ' + (isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800/80')}>
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <Clock className="w-4 h-4" />
                <h4>3. Match Check-In Windows & No-Show Forfeiture</h4>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span><strong>5-Minute Check-In Window:</strong> Both participants must check in within 5 minutes of a round becoming ready.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span><strong>Instant No-Show Claim:</strong> If an opponent fails to check in after 5 minutes, the checked-in player can claim an instant forfeit win.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span><strong>30-Second Disconnect Grace:</strong> If a player disconnects during active gameplay, a 30-second reconnection grace period is granted before clock-out forfeiture.</span>
                </li>
              </ul>
            </div>

            {/* Rule 4: Prize Pool Distribution */}
            <div className={'rounded-3xl border p-5 space-y-3 ' + (isLush ? 'bg-[#0d2319]/80 border-emerald-800/40' : 'bg-slate-900/80 border-slate-800/80')}>
              <div className="flex items-center gap-2 text-yellow-400 font-bold text-sm">
                <Award className="w-4 h-4" />
                <h4>4. Prize Distribution & Smart Escrow Settlement</h4>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                  <span className="text-base block mb-0.5">🥇</span>
                  <span className="font-bold text-amber-300 block">1st Place</span>
                  <span className="font-mono text-slate-300 font-black">50% Prize</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-500/10 border border-slate-500/30">
                  <span className="text-base block mb-0.5">🥈</span>
                  <span className="font-bold text-slate-300 block">2nd Place</span>
                  <span className="font-mono text-slate-300 font-black">25% Prize</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-orange-500/10 border border-orange-500/30">
                  <span className="text-base block mb-0.5">🥉</span>
                  <span className="font-bold text-orange-300 block">3rd & 4th</span>
                  <span className="font-mono text-slate-300 font-black">7.5% Each</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30">
                  <span className="text-base block mb-0.5">🎖️</span>
                  <span className="font-bold text-indigo-300 block">5th – 8th</span>
                  <span className="font-mono text-slate-300 font-black">2.5% Each</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Prizes are automatically disbursed from the on-chain smart escrow contract (`TournamentPrizeEscrow.sol`) directly to winners' registered Base wallets upon finals conclusion.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
