import React, { useState } from 'react';
import { X, Check, Sparkles, SlidersHorizontal, Volume2, Mic, Crown } from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

interface InGameCustomizationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  gameKey: 'chess' | 'checkers' | 'ludo';
  currentTheme?: string;
  onSelectTheme?: (theme: string) => void;
  onOpenDirectMint?: () => void;
}

export default function InGameCustomizationDrawer({
  isOpen,
  onClose,
  gameKey,
  currentTheme = 'nft-cyber',
  onSelectTheme,
  onOpenDirectMint,
}: InGameCustomizationDrawerProps) {
  const [activeTab, setActiveTab] = useState<'theme' | 'pieces' | 'sound' | 'voice' | 'perks'>('theme');
  
  // Customization Toggles
  const [selectedTheme, setSelectedTheme] = useState(currentTheme);
  const [useNftBoard, setUseNftBoard] = useState(true);
  const [useNftPieces, setUseNftPieces] = useState(true);
  const [pieceStyle, setPieceStyle] = useState('3D Premium');
  const [bgMusicVolume, setBgMusicVolume] = useState(70);
  const [sfxVolume, setSfxVolume] = useState(80);
  const [isVoiceChatEnabled, setIsVoiceChatEnabled] = useState(true);
  const [voiceVolume, setVoiceVolume] = useState(60);

  if (!isOpen) return null;

  const themes = [
    { id: 'default', name: 'Obsidian Dark', desc: 'Classic sleek tournament obsidian & purple' },
    { id: 'wood', name: 'Grandmaster Wood', desc: 'Polished warm walnut & maple' },
    { id: 'marble', name: 'Royal Emerald', desc: 'Deep emerald & mint tournament cloth' },
    { id: 'neon', name: 'Cyber Neon', desc: 'Glowing electric cyan & neon blue' },
    { id: 'nft-cyber', name: 'Solar Gold', desc: 'Amber gold & bronze champion finish' },
  ];

  const handleApplyTheme = () => {
    onSelectTheme?.(selectedTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_active_theme', selectedTheme);
    }
    toast.success('Custom in-game styling applied!', { icon: '✨' });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md h-full bg-[#080C14] border-l border-[#1E293B] flex flex-col justify-between p-4 overflow-y-auto select-none shadow-2xl">
        
        {/* Top Header */}
        <div className="space-y-2 border-b border-[#1E293B] pb-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#2F69FF]" />
              Game Settings & Customization
            </h2>
            <button
              onClick={onClose}
              className="p-1 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-[#A0AEC0]">
            Make the game your own with your wallet NFTs and preferences.
          </p>
        </div>

        {/* Direct In-App Mint Banner */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-[#6B5BFF]/20 to-[#00E5FF]/20 border border-[#6B5BFF]/40 flex items-center justify-between my-2">
          <div className="space-y-0.5">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" /> Mint Exclusive NFT Skin
            </h4>
            <p className="text-[10px] text-[#A0AEC0]">Direct on Base Sepolia • 0 OpenSea redirect</p>
          </div>
          <button
            onClick={() => {
              onClose();
              onOpenDirectMint?.();
            }}
            className="px-3 py-1.5 rounded-xl bg-[#6B5BFF] hover:bg-[#5B4BEA] text-white text-xs font-bold transition-all shadow-md active:scale-95"
          >
            ⚡ Mint Free
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1 my-2">
          {[
            { id: 'theme', label: 'Theme' },
            { id: 'pieces', label: 'Pieces' },
            { id: 'sound', label: 'Audio' },
            { id: 'voice', label: 'Voice' },
            { id: 'perks', label: 'Perks' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all text-center ${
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

        {/* Tab 1: Theme & Preview */}
        {activeTab === 'theme' && (
          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            {/* Live 3D Board Preview */}
            <div className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-2 text-center">
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-[#080C14] border border-[#2F69FF] relative shadow-lg">
                <img
                  src={gameKey === 'ludo' ? '/images/ludo_3d.jpg' : gameKey === 'checkers' ? '/images/checkers_3d.jpg' : '/images/chess_3d.jpg'}
                  alt="Board Theme Preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[#FACC15] text-[9px] font-bold flex items-center gap-1 border border-[#FACC15]/40">
                  <Sparkles className="w-3 h-3" /> NFT Equipped
                </div>
              </div>
              <h4 className="text-xs font-bold text-white">Cyber Knights Cosmic Nebula Skin</h4>
            </div>

            {/* Themes Selection List */}
            <div className="space-y-1.5">
              {themes.map((th) => {
                const isSelected = selectedTheme === th.id;
                return (
                  <div
                    key={th.id}
                    onClick={() => setSelectedTheme(th.id)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#131C31] border-[#2F69FF] shadow-sm'
                        : 'bg-[#0E1424] border-[#1E293B]'
                    }`}
                  >
                    <div>
                      <h5 className="text-xs font-bold text-white">{th.name}</h5>
                      <p className="text-[10px] text-[#A0AEC0]">{th.desc}</p>
                    </div>
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#2F69FF] text-white' : 'border border-[#1E293B]'
                    }`}>
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Pieces Style */}
        {activeTab === 'pieces' && (
          <div className="space-y-3 flex-1">
            <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">Use NFT as Pieces</span>
                  <span className="text-[10px] text-[#A0AEC0]">Deploy wallet-held token skins</span>
                </div>
                <button
                  onClick={() => setUseNftPieces(!useNftPieces)}
                  className={`w-10 h-5 rounded-full transition-colors relative p-0.5 ${
                    useNftPieces ? 'bg-[#2F69FF]' : 'bg-[#1E293B]'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    useNftPieces ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
                <div>
                  <span className="text-xs font-bold text-white block">Piece Rendering</span>
                  <span className="text-[10px] text-[#A0AEC0]">3D Premium shaders & lighting</span>
                </div>
                <span className="text-xs font-bold text-[#40A2FF] bg-[#131C31] px-2 py-1 rounded-lg border border-[#1E293B]">
                  {pieceStyle}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Sound & Audio */}
        {activeTab === 'sound' && (
          <div className="space-y-3 flex-1">
            <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Background Music</span>
                  <span className="font-mono text-[#40A2FF]">{bgMusicVolume}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={bgMusicVolume}
                  onChange={(e) => setBgMusicVolume(Number(e.target.value))}
                  className="w-full accent-[#2F69FF] h-1.5 bg-[#080C14] rounded-lg"
                />
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#1E293B]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Sound Effects (SFX)</span>
                  <span className="font-mono text-[#22C55E]">{sfxVolume}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sfxVolume}
                  onChange={(e) => setSfxVolume(Number(e.target.value))}
                  className="w-full accent-[#22C55E] h-1.5 bg-[#080C14] rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Voice Chat Settings */}
        {activeTab === 'voice' && (
          <div className="space-y-3 flex-1">
            <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">Voice Chat</span>
                  <span className="text-[10px] text-[#A0AEC0]">Real-time microphone chat</span>
                </div>
                <button
                  onClick={() => setIsVoiceChatEnabled(!isVoiceChatEnabled)}
                  className={`w-10 h-5 rounded-full transition-colors relative p-0.5 ${
                    isVoiceChatEnabled ? 'bg-[#22C55E]' : 'bg-[#1E293B]'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    isVoiceChatEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#1E293B]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Opponent Volume</span>
                  <span className="font-mono text-[#FACC15]">{voiceVolume}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={voiceVolume}
                  onChange={(e) => setVoiceVolume(Number(e.target.value))}
                  className="w-full accent-[#FACC15] h-1.5 bg-[#080C14] rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Exclusive NFT Perks */}
        {activeTab === 'perks' && (
          <div className="space-y-2 flex-1">
            {[
              'Gold Particle Trail on Piece Captures',
              'Custom Victory Horn Audio SFX',
              'VIP Animated Holographic Border Frame',
              '+25% Onchain Match XP Multiplier',
            ].map((p, i) => (
              <div key={i} className="p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] flex items-center gap-2 text-xs text-[#A0AEC0]">
                <Crown className="w-3.5 h-3.5 text-[#FACC15] flex-shrink-0" />
                <span>{p}</span>
              </div>
            ))}
          </div>
        )}

        {/* Bottom Apply Action */}
        <div className="pt-3 border-t border-[#1E293B]">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleApplyTheme}
            icon={<Check className="w-4 h-4" />}
          >
            Apply Theme & Settings
          </Button>
        </div>

      </div>
    </div>
  );
}
