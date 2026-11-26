import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ThemeToggle';
import { 
  ArrowLeft, 
  Bot, 
  Sparkles, 
  ShieldCheck, 
  Swords, 
  Trophy, 
  Users, 
  Settings, 
  ExternalLink,
  Copy,
  Check,
  Zap,
  Gamepad2,
  Crown,
  Flame,
  MessageSquare
} from 'lucide-react';
import toast from 'react-hot-toast';

const DISCORD_BOT_INVITE_URL = 'https://discord.com/oauth2/authorize?client_id=1551541622599196753&permissions=277025507392&scope=bot%20applications.commands';
const NEXPLAY_DISCORD_COMMUNITY_URL = 'https://discord.gg/zp5wWyRzr';

const COMMAND_GROUPS = [
  {
    category: '🎮 Gameplay & Duels',
    color: 'from-cyan-500/20 to-blue-500/5 border-cyan-500/30',
    commands: [
      {
        name: '/nexplay',
        desc: 'Launch the NexPlay interactive gaming portal directly in your chat.',
        badge: 'PORTAL'
      },
      {
        name: '/play',
        desc: 'Solo practice against tactical AI bots across Chess, Checkers & Ludo.',
        badge: 'SOLO / AI'
      },
      {
        name: '/live [game]',
        desc: 'Queue for real-time live multiplayer matchmaking with verified Skill Rating (SR).',
        badge: 'RANKED'
      },
      {
        name: '/challenge @user [game]',
        desc: 'Challenge any server member to an instant 1v1 live duel with custom time controls.',
        badge: '1v1 DUEL'
      },
      {
        name: '/daily',
        desc: 'Claim daily login streak & XP rewards (synced with the web roulette).',
        badge: 'REWARDS'
      }
    ]
  },
  {
    category: '🏆 Community Tournaments',
    color: 'from-amber-500/20 to-yellow-500/5 border-amber-500/30',
    commands: [
      {
        name: '/tournaments',
        desc: 'View active community brackets, check-ins, and live match progressions.',
        badge: 'BRACKETS'
      },
      {
        name: '/host-tournaments',
        desc: 'Host 4, 8, 16, or 32-player single-elimination cups (Host role required).',
        badge: 'ADMIN / HOST'
      }
    ]
  },
  {
    category: '📊 Rankings & Profile',
    color: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30',
    commands: [
      {
        name: '/leaderboards [game]',
        desc: 'View your server-isolated power rankings or toggle the global Base leaderboard.',
        badge: 'LEADERBOARD'
      },
      {
        name: '/stats',
        desc: 'View your verified combat record, winrate, level, and linked Base wallet.',
        badge: 'PROFILE'
      },
      {
        name: '/register',
        desc: 'Link your Web3 wallet and profile to sync XP and NFT skins with Discord.',
        badge: 'WALLET SYNC'
      }
    ]
  },
  {
    category: '⚙️ Server Administration',
    color: 'from-purple-500/20 to-pink-500/5 border-purple-500/30',
    commands: [
      {
        name: '/setup',
        desc: 'Configure game arena channels, tournament host roles, and auto-milestone roles.',
        badge: 'ADMIN ONLY'
      },
      {
        name: '/help',
        desc: 'Interactive tutorial and guide on NexPlay Bot features and command syntax.',
        badge: 'GUIDE'
      }
    ]
  }
];

export default function DiscordGuidePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    toast.success(`Copied "${text}" to clipboard!`, { icon: '📋' });
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  return (
    <div className={`min-h-screen pb-16 font-sans select-none relative overflow-x-hidden ${
      isLush 
        ? 'bg-gradient-to-b from-[#F0FDF4] via-[#F8FAFC] to-[#F1F5F9] text-[#0F172A]' 
        : 'bg-[#050811] text-slate-100'
    }`}>
      <Head>
        <title>NexPlay Discord Bot | Setup Guide & Commands</title>
        <meta name="description" content="Official setup guide, command reference, and invite link for the NexPlay Web3 Discord Gaming Bot." />
      </Head>

      {/* Subtle Game Grid Texture */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden opacity-25">
        <div 
          className="absolute inset-0" 
          style={{
            backgroundImage: isLush
              ? `linear-gradient(to right, rgba(34,197,94,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,197,94,0.12) 1px, transparent 1px)`
              : `linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }} 
        />
      </div>

      {/* Top Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl px-4 sm:px-8 py-3.5 flex items-center justify-between transition-colors ${
        isLush 
          ? 'bg-white/90 border-[#BBF7D0] shadow-sm' 
          : 'bg-[#0B1120]/90 border-white/10'
      }`}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className={`p-2 rounded-2xl border transition-all active:scale-95 ${
              isLush 
                ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D] shadow-sm' 
                : 'bg-white/5 hover:bg-white/10 border-white/15 text-white'
            }`}
            title="Back to NexPlay Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#5865F2] to-[#4752C4] flex items-center justify-center text-white shadow-md flex-shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className={`font-black font-game text-base sm:text-lg tracking-tight flex items-center gap-2 ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                NexPlay Discord Hub
                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider ${
                  isLush 
                    ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' 
                    : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}>
                  BOT V2.0
                </span>
              </h1>
              <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Setup Guide, Command List & Community Access
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <a
            href={NEXPLAY_DISCORD_COMMUNITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl font-game text-xs font-bold transition-all shadow-md active:scale-95 bg-[#5865F2] hover:bg-[#4752C4] text-white"
          >
            <span>Join Discord</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 relative z-10">
        
        {/* Hero Banner */}
        <div className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 space-y-6 shadow-xl transition-all ${
          isLush 
            ? 'bg-gradient-to-br from-white via-[#F0FDF4] to-[#ECFDF5] border-[#86EFAC] shadow-[0_12px_36px_rgba(34,197,94,0.12)] text-[#0F172A]' 
            : 'bg-gradient-to-br from-[#5865F2]/20 via-black/60 to-emerald-950/30 border-white/15 backdrop-blur-2xl text-white'
        }`}>
          {/* Subtle Ambient Orb */}
          <div className="absolute -top-24 -right-24 w-60 h-60 rounded-full blur-[70px] pointer-events-none opacity-40 bg-gradient-to-br from-[#5865F2] to-[#22C55E]" />

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left relative z-10">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#22C55E] via-[#5865F2] to-[#00E5FF] p-1 shadow-lg flex-shrink-0">
              <div className="w-full h-full rounded-[14px] bg-[#0A0F1D] flex items-center justify-center p-2">
                <img 
                  src="/NEXPLAY_logo.jpg" 
                  alt="NexPlay Logo" 
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1.5 flex-1">
              <h2 className={`text-3xl sm:text-4xl font-black uppercase tracking-tight font-game italic ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                NexPlay for Discord
              </h2>
              <p className="text-sm sm:text-base font-bold text-[#16A34A]">
                The gaming layer for NFT & Discord communities.
              </p>
              <p className={`text-xs sm:text-sm leading-relaxed max-w-xl ${
                isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
              }`}>
                Bring multiplayer Chess, Checkers & Ludo tournaments directly into your server with automated Skill Rating (SR) tracking, milestone roles, and verified NFT champion skins.
              </p>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center gap-3.5 pt-2 relative z-10">
            <a
              href={DISCORD_BOT_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl font-game font-black text-sm text-white bg-gradient-to-b from-[#5865F2] to-[#434DBF] hover:brightness-105 flex items-center justify-center gap-2.5 border-t-2 border-t-[#858EFA] border-x border-[#363E9B] shadow-[0_4px_0_#2B3280,0_8px_16px_rgba(88,101,242,0.35)] transition-all active:translate-y-1 active:shadow-none"
            >
              <Bot className="w-5 h-5" />
              <span>Invite Bot to Your Server</span>
              <ExternalLink className="w-4 h-4 opacity-90" />
            </a>

            <a
              href={NEXPLAY_DISCORD_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`w-full sm:w-auto px-6 py-3.5 rounded-2xl font-game font-bold text-sm flex items-center justify-center gap-2.5 transition-all active:scale-95 ${
                isLush 
                  ? 'bg-white hover:bg-[#F0FDF4] text-[#15803D] border-2 border-[#86EFAC] shadow-[0_3px_0_#86EFAC]' 
                  : 'bg-white/5 hover:bg-white/10 text-white border border-white/15'
              }`}
            >
              <Users className="w-5 h-5 text-[#16A34A]" />
              <span>Join Official NexPlay Discord</span>
            </a>
          </div>
        </div>

        {/* 3-Step Setup Guide */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#16A34A]" />
            <h3 className={`text-xl font-black font-game uppercase tracking-tight ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              Quick 3-Step Server Setup
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Step 1 */}
            <div className={`rounded-3xl p-5 border space-y-2.5 shadow-sm transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0]' 
                : 'bg-white/[0.03] border-white/10 backdrop-blur-md'
            }`}>
              <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#858EFA] to-[#5865F2] text-white flex items-center justify-center font-game font-bold text-xs shadow-sm">
                01
              </div>
              <h4 className={`text-sm font-black font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Invite the Bot
              </h4>
              <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Click <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>Invite Bot</strong> and authorize NexPlay with slash commands & role permissions.
              </p>
            </div>

            {/* Step 2 */}
            <div className={`rounded-3xl p-5 border space-y-2.5 shadow-sm transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0]' 
                : 'bg-white/[0.03] border-white/10 backdrop-blur-md'
            }`}>
              <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#86EFAC] to-[#15803D] text-white flex items-center justify-center font-game font-bold text-xs shadow-sm">
                02
              </div>
              <h4 className={`text-sm font-black font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Run /setup
              </h4>
              <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                As an Admin, run <code className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                  isLush ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-black/40 text-emerald-300'
                }`}>/setup</code> to designate your arena channel, host role & milestones.
              </p>
            </div>

            {/* Step 3 */}
            <div className={`rounded-3xl p-5 border space-y-2.5 shadow-sm transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0]' 
                : 'bg-white/[0.03] border-white/10 backdrop-blur-md'
            }`}>
              <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#78350F] flex items-center justify-center font-game font-bold text-xs shadow-sm">
                03
              </div>
              <h4 className={`text-sm font-black font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Challenge & Play
              </h4>
              <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Members type <code className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                  isLush ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-black/40 text-amber-300'
                }`}>/challenge @user</code> or <code className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                  isLush ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-black/40 text-amber-300'
                }`}>/play</code> to duel with live SR.
              </p>
            </div>
          </div>
        </section>

        {/* /setup Command Reference Box */}
        <section className={`rounded-3xl p-6 border space-y-4 shadow-md transition-all ${
          isLush 
            ? 'bg-gradient-to-b from-white to-[#F0FDF4] border-2 border-[#86EFAC]' 
            : 'bg-black/40 border-emerald-500/30 shadow-lg'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              <span className={`text-xs font-mono font-bold uppercase tracking-wider ${
                isLush ? 'text-[#15803D]' : 'text-emerald-400'
              }`}>
                Admin Setup Syntax Example
              </span>
            </div>
            <button
              onClick={() => handleCopy('/setup game_channel:#arena announcement_channel:#results host_role:@TournamentHost gladiator_role:@Gladiator centurion_role:@Centurion', 'setup_cmd')}
              className={`flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-xl border transition-all active:scale-95 ${
                isLush 
                  ? 'bg-white hover:bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' 
                  : 'bg-white/5 hover:bg-white/10 border-white/15 text-[#94A3B8] hover:text-white'
              }`}
            >
              {copiedCmd === 'setup_cmd' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCmd === 'setup_cmd' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#0F172A] border border-[#334155] font-mono text-xs text-[#4ADE80] overflow-x-auto whitespace-pre shadow-inner">
/setup game_channel:#arena announcement_channel:#results host_role:@Host gladiator_role:@Gladiator centurion_role:@Centurion
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs ${
            isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
          }`}>
            <div className={`p-2.5 rounded-xl border ${isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/5'}`}>
              • <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>Gladiator Role:</strong> Auto-awarded upon 1st victory in server.
            </div>
            <div className={`p-2.5 rounded-xl border ${isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/5'}`}>
              • <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>Centurion Role:</strong> Auto-awarded upon 10th victory in server.
            </div>
          </div>
        </section>

        {/* Complete Slash Command Directory */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Swords className="w-5 h-5 text-[#16A34A]" />
            <h3 className={`text-xl font-black font-game uppercase tracking-tight ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              Slash Command Reference
            </h3>
          </div>

          <div className="space-y-6">
            {COMMAND_GROUPS.map((group, gIdx) => (
              <div key={gIdx} className="space-y-3">
                <h4 className={`text-xs font-mono font-bold uppercase tracking-wider ${
                  isLush ? 'text-[#15803D]' : 'text-[#CBD5E1]'
                }`}>
                  {group.category}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {group.commands.map((cmd, cIdx) => (
                    <div
                      key={cIdx}
                      className={`p-4 rounded-3xl border transition-all flex flex-col justify-between space-y-2 shadow-xs ${
                        isLush 
                          ? 'bg-white hover:bg-[#F0FDF4] border-2 border-[#BBF7D0]' 
                          : 'bg-white/[0.03] hover:bg-white/[0.05] border-white/10 backdrop-blur-md'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code className={`text-xs sm:text-sm font-mono font-black px-2.5 py-1 rounded-xl border ${
                          isLush 
                            ? 'bg-[#0F172A] text-white border-[#1E293B]' 
                            : 'bg-black/40 text-white border-white/10'
                        }`}>
                          {cmd.name}
                        </code>
                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                          isLush 
                            ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' 
                            : 'text-emerald-400 bg-emerald-500/15 border-emerald-500/20'
                        }`}>
                          {cmd.badge}
                        </span>
                      </div>
                      <p className={`text-xs leading-snug ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                        {cmd.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Community CTA Card */}
        <div className={`rounded-3xl p-6 sm:p-8 border text-center space-y-4 shadow-xl transition-all ${
          isLush 
            ? 'bg-gradient-to-br from-white via-[#F0FDF4] to-[#DCFCE7] border-2 border-[#86EFAC] text-[#0F172A]' 
            : 'bg-gradient-to-r from-emerald-950/40 via-black to-[#5865F2]/20 border-white/15 backdrop-blur-xl text-white'
        }`}>
          <h3 className={`text-2xl font-black uppercase tracking-tight font-game italic ${
            isLush ? 'text-[#0F172A]' : 'text-white'
          }`}>
            Ready to Play or Integrate?
          </h3>
          <p className={`text-xs sm:text-sm max-w-md mx-auto ${
            isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
          }`}>
            Join thousands of players and Web3 communities playing Chess, Checkers & Ludo with verified on-chain Skill Rating (SR).
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href={DISCORD_BOT_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-2xl font-game font-bold text-sm bg-[#5865F2] hover:bg-[#4752C4] text-white transition-all shadow-md active:scale-95 flex items-center gap-2"
            >
              <Bot className="w-4 h-4" />
              <span>Add to Discord</span>
            </a>

            <a
              href={NEXPLAY_DISCORD_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`px-6 py-3 rounded-2xl font-game font-bold text-sm transition-all active:scale-95 flex items-center gap-2 ${
                isLush 
                  ? 'bg-white hover:bg-[#F0FDF4] text-[#15803D] border-2 border-[#86EFAC] shadow-xs' 
                  : 'bg-white/10 hover:bg-white/15 border border-white/15 text-white'
              }`}
            >
              <Users className="w-4 h-4 text-[#16A34A]" />
              <span>Join Community</span>
            </a>

            <button
              onClick={() => router.push('/')}
              className="px-6 py-3 rounded-2xl font-game font-bold text-sm bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white hover:brightness-105 border-t-2 border-t-[#BBF7D0] border-x border-[#166534] shadow-[0_4px_0_#14532D,0_8px_16px_rgba(20,83,45,0.3)] transition-all active:translate-y-1 active:shadow-none flex items-center gap-2"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Play Web Arena</span>
            </button>
          </div>
        </div>

      </main>
    </div>
  );
}
