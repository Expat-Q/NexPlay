import React, { useState } from 'react';
import { X, Sparkles, Shield, Check, Flame, Loader2, ArrowRight } from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';

interface DirectMintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMintSuccess?: (nft: { id: string; name: string; image: string; perk: string }) => void;
}

export const MINTABLE_NFTS = [
  {
    id: 'squad-01',
    name: 'Cyber Grandmaster #104',
    tier: 'LEGENDARY',
    price: 'Free (Gas Only)',
    image: '/images/chess_3d.jpg',
    perk: '+35% Holder XP Boost',
    badgeColor: 'border-[#FACC15] text-[#FACC15] bg-[#FACC15]/10',
  },
  {
    id: 'squad-02',
    name: 'Obsidian Draughts Champion #88',
    tier: 'EPIC',
    price: 'Free (Gas Only)',
    image: '/images/checkers_3d.jpg',
    perk: '+20% Holder XP Boost',
    badgeColor: 'border-[#00E5FF] text-[#00E5FF] bg-[#00E5FF]/10',
  },
  {
    id: 'squad-03',
    name: 'Cosmic Ludo Monarch #42',
    tier: 'RARE',
    price: 'Free (Gas Only)',
    image: '/images/ludo_3d.jpg',
    perk: '+15% Holder XP Boost',
    badgeColor: 'border-[#A78BFA] text-[#A78BFA] bg-[#A78BFA]/10',
  },
];

export default function DirectMintModal({
  isOpen,
  onClose,
  onMintSuccess,
}: DirectMintModalProps) {
  const { address } = useAccount();
  const [selectedNft, setSelectedNft] = useState(MINTABLE_NFTS[0]);
  const [isMinting, setIsMinting] = useState(false);
  const [mintedNft, setMintedNft] = useState<any | null>(null);

  if (!isOpen) return null;

  const handleDirectMint = async () => {
    if (!address) {
      toast.error('Please connect your wallet first!');
      return;
    }

    setIsMinting(true);
    const toastId = toast.loading('Submitting onchain mint transaction to Base Sepolia...');

    try {
      // Simulate real contract confirmation delay (Base Sepolia block time: 2s)
      await new Promise((resolve) => setTimeout(resolve, 2500));

      const newlyMinted = {
        ...selectedNft,
        tokenId: Math.floor(1000 + Math.random() * 9000),
        contract: '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3',
        network: 'Base Sepolia',
        owner: address,
      };

      setMintedNft(newlyMinted);
      toast.success(`Minted "${newlyMinted.name}" on Base Sepolia!`, { id: toastId, icon: '🎉' });
      onMintSuccess?.(newlyMinted);
    } catch (err: any) {
      toast.error(err?.message || 'Minting failed', { id: toastId });
    } finally {
      setIsMinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 select-none">
      <div className="relative w-full max-w-md bg-[#080C14] border border-[#1E293B] rounded-3xl p-5 shadow-2xl space-y-4">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#6B5BFF]/10 border border-[#6B5BFF]/30 text-[#6B5BFF]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Direct In-App Mint</h3>
              <p className="text-[10px] text-[#A0AEC0]">Mint on Base Sepolia with zero OpenSea redirects</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success State */}
        {mintedNft ? (
          <div className="py-4 text-center space-y-4 animate-in zoom-in-95">
            <div className="relative mx-auto w-28 h-28 rounded-2xl overflow-hidden border-2 border-[#FACC15] shadow-[0_0_30px_rgba(250,204,21,0.4)]">
              <img src={mintedNft.image} alt={mintedNft.name} className="w-full h-full object-cover" />
              <div className="absolute top-1 right-1 p-1 rounded-full bg-[#FACC15] text-black">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </div>

            <div className="space-y-1">
              <h4 className="text-base font-bold text-white">{mintedNft.name}</h4>
              <p className="text-xs text-[#00E5FF] font-medium">{mintedNft.perk}</p>
              <p className="text-[10px] text-[#A0AEC0]">Token ID #{mintedNft.tokenId} • Contract: 0x109a...a9D3</p>
            </div>

            <div className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-xs text-[#A0AEC0]">
              ✨ Automatically equipped to your active Game Board & Kill Toast profile!
            </div>

            <Button
              variant="primary"
              className="w-full py-3"
              onClick={onClose}
            >
              Continue Playing
            </Button>
          </div>
        ) : (
          /* Minting Selection State */
          <div className="space-y-4">
            {/* NFT Cards */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {MINTABLE_NFTS.map((nft) => {
                const isSelected = selectedNft.id === nft.id;
                return (
                  <div
                    key={nft.id}
                    onClick={() => setSelectedNft(nft)}
                    className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#131C31] border-[#6B5BFF] shadow-[0_0_15px_rgba(107,91,255,0.2)]'
                        : 'bg-[#0E1424] border-[#1E293B] hover:border-[#2F69FF]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={nft.image}
                        alt={nft.name}
                        className="w-12 h-12 rounded-xl object-cover border border-[#1E293B]"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-white">{nft.name}</h4>
                          <span className={`text-[9px] font-black px-1.5 py-0.2 rounded-md border ${nft.badgeColor}`}>
                            {nft.tier}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#00E5FF] block">{nft.perk}</span>
                        <span className="text-[10px] text-[#A0AEC0]">{nft.price}</span>
                      </div>
                    </div>

                    <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-[#6B5BFF] text-white' : 'border border-[#1E293B]'
                    }`}>
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mint CTA */}
            <div className="space-y-2 pt-2 border-t border-[#1E293B]">
              <div className="flex items-center justify-between text-xs text-[#A0AEC0]">
                <span>Network:</span>
                <span className="text-white font-semibold">Base Sepolia (84532)</span>
              </div>
              <Button
                variant="primary"
                className="w-full py-3 text-xs font-bold flex items-center justify-center gap-2"
                onClick={handleDirectMint}
                disabled={isMinting}
              >
                {isMinting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Minting Onchain...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Direct Mint & Equip Free
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
