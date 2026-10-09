import React, { useState } from 'react';
import { Sparkles, Check, Gift } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

interface DirectMintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMintSuccess?: (nft: MintableNFT) => void;
}

export interface MintableNFT {
  id: string;
  name: string;
  image: string;
  price: string;
  tier: string;
  badgeColor: string;
  perk: string;
}

const MINTABLE_NFTS: MintableNFT[] = [
  {
    id: 'cyber_glitch_01',
    name: 'Cyber Void Board',
    image: '/images/chess_3d.jpg',
    price: 'Free Unlock',
    tier: 'EXCLUSIVE',
    badgeColor: 'text-[#00E5FF] bg-[#00E5FF]/10 border-[#00E5FF]/30',
    perk: '+10% $NEX & Neon Cyber Board Skin',
  },
  {
    id: 'gold_royale_02',
    name: 'Golden Royale Set',
    image: '/images/gold_trophy.jpg',
    price: 'Free Unlock',
    tier: 'LEGENDARY',
    badgeColor: 'text-[#FACC15] bg-[#FACC15]/10 border-[#FACC15]/30',
    perk: 'Gilded Pieces + Victory Fanfare Effect',
  },
  {
    id: 'arcade_retro_03',
    name: '8-Bit Arcade Deck',
    image: '/images/checkers_3d.jpg',
    price: 'Free Unlock',
    tier: 'RARE',
    badgeColor: 'text-[#22C55E] bg-[#22C55E]/10 border-[#22C55E]/30',
    perk: 'Retro Pixel Pieces & Custom Sound FX',
  },
];

export default function DirectMintModal({
  isOpen,
  onClose,
  onMintSuccess,
}: DirectMintModalProps) {
  const { address } = useAccount();
  const { isLush } = useTheme();
  const [selectedNft, setSelectedNft] = useState<MintableNFT>(MINTABLE_NFTS[0]);
  const [isMinting, setIsMinting] = useState(false);
  const [mintedNft, setMintedNft] = useState<MintableNFT | null>(null);

  if (!isOpen) return null;

  const handleClaim = async () => {
    playSound('button');
    setIsMinting(true);
    const toastId = toast.loading(`Unlocking ${selectedNft.name}...`);

    try {
      await new Promise((r) => setTimeout(r, 600));

      const claimed: MintableNFT = {
        ...selectedNft,
        id: `${selectedNft.id}_${Date.now()}`,
      };

      try {
        const stored = localStorage.getItem('unlocked_skins') || '[]';
        const parsed = JSON.parse(stored);
        if (!parsed.includes(selectedNft.id)) {
          parsed.push(selectedNft.id);
          localStorage.setItem('unlocked_skins', JSON.stringify(parsed));
        }
      } catch (e) {
        // ignore localStorage errors in private browsing
      }

      setMintedNft(claimed);
      toast.success(`${selectedNft.name} unlocked & equipped!`, { id: toastId, icon: '🎉' });
      onMintSuccess?.(claimed);
    } catch (err: any) {
      toast.error(err?.message || 'Unlock failed', { id: toastId });
    } finally {
      setIsMinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 select-none transition-opacity">
      <div className={`relative w-full max-w-md rounded-[32px] p-5 shadow-2xl space-y-4 border-4 transform-gpu ${
        isLush 
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] text-[#0F172A]' 
          : 'bg-[#080C14] border-[#1E293B] text-white'
      }`}>

        {/* Header */}
        <div className={`flex items-center justify-between pb-3 border-b ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-2xl border ${
              isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#6B5BFF]/10 border-[#6B5BFF]/30 text-[#6B5BFF]'
            }`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`text-sm font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Free Game Skins</h3>
              <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>Unlock a board skin instantly</p>
            </div>
          </div>
          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
          >
            <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/red/close.png"} alt="Close" className="w-6 h-6 object-contain filter drop-shadow" />
          </button>
        </div>

        {/* Success State */}
        {mintedNft ? (
          <div className="py-4 text-center space-y-4">
            <div className="relative mx-auto w-28 h-28 rounded-2xl overflow-hidden border-2 border-[#FACC15] shadow-[0_0_30px_rgba(250,204,21,0.4)]">
              <img src={mintedNft.image} alt={mintedNft.name} className="w-full h-full object-cover" />
              <div className="absolute top-1 right-1 p-1 rounded-full bg-[#FACC15] text-black">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </div>

            <div className="space-y-1">
              <h4 className={`text-base font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{mintedNft.name}</h4>
              <p className="text-xs text-[#059669] font-medium">{mintedNft.perk}</p>
              <p className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#A0AEC0]'}`}>In-app cosmetic • not an onchain token</p>
            </div>

            <div className={`p-3 rounded-2xl border text-xs ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0]'
            }`}>
              ✨ Automatically equipped to your active Game Board profile!
            </div>

            <button
              className="w-full py-3.5 game-pill-btn game-pill-green text-xs shadow-lg"
              onClick={() => {
                playSound('button');
                onClose();
              }}
            >
              CONTINUE PLAYING
            </button>
          </div>
        ) : (
          /* Selection State */
          <div className="space-y-4">
            {/* NFT Cards */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {MINTABLE_NFTS.map((nft) => {
                const isSelected = selectedNft.id === nft.id;
                return (
                  <div
                    key={nft.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedNft(nft);
                    }}
                    className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? isLush
                          ? 'bg-white border-2 border-[#22C55E] shadow-[0_0_15px_rgba(34,197,94,0.3)] scale-[1.02]'
                          : 'bg-[#131C31] border-[#6B5BFF] shadow-[0_0_15px_rgba(107,91,255,0.2)]'
                        : isLush
                        ? 'bg-white/80 border-[#BBF7D0] hover:border-[#86EFAC]'
                        : 'bg-[#0E1424] border-[#1E293B] hover:border-[#2F69FF]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={nft.image}
                        alt={nft.name}
                        className="w-12 h-12 rounded-xl object-cover border border-black/10 shadow-sm"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className={`text-xs font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{nft.name}</h4>
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border ${nft.badgeColor}`}>
                            {nft.tier}
                          </span>
                        </div>
                        <span className={`text-[11px] block ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`}>{nft.perk}</span>
                        <span className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#A0AEC0]'}`}>{nft.price}</span>
                      </div>
                    </div>

                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected ? '' : 'border border-gray-300'
                    }`}>
                      {isSelected && (
                        <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-5 h-5 object-contain" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-1">
              <button
                disabled={isMinting}
                onClick={handleClaim}
                className="w-full py-4 game-pill-btn game-pill-green text-sm shadow-xl flex items-center justify-center gap-2"
              >
                <Gift className="w-4 h-4" />
                <span>{isMinting ? 'Unlocking Skin...' : `Claim ${selectedNft.name} (Free)`}</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
