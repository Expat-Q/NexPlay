import { COORDS_BY_SPORT, POSITIONS_BY_SPORT } from "@/lib/formations";
import { Player } from "@/store/squadStore";

interface PitchViewProps {
    sport: string;
    formation: string;
    assigned: Record<string, string>; // posKey -> playerId
    roster: Player[];
    onPositionClick: (posKey: string) => void;
}

export default function PitchView({ sport, formation, assigned, roster, onPositionClick }: PitchViewProps) {
    const normalizedSport = sport?.toLowerCase() || 'football';

    // Fallback for "Unknown" or invalid formations
    let safeFormation = formation;
    if (!formation || formation.toLowerCase() === 'unknown') {
        if (normalizedSport === 'basketball') safeFormation = '5-Out'; // Or basketball default
        else safeFormation = '4-4-2'; // Football default
    }

    const positions = POSITIONS_BY_SPORT[normalizedSport as keyof typeof POSITIONS_BY_SPORT]?.(safeFormation) ||
        POSITIONS_BY_SPORT[normalizedSport as keyof typeof POSITIONS_BY_SPORT]?.('4-4-2') || [];

    const coordsMap = COORDS_BY_SPORT[normalizedSport as keyof typeof COORDS_BY_SPORT] || {};

    const getPlayer = (id: string) => roster.find((r) => String(r.id) === String(id));

    // Dynamic Backgrounds per Sport
    const getBackgroundStyle = () => {
        switch (normalizedSport) {
            case 'basketball':
                return "bg-[#e8b582] border-2 border-black/20"; // Wood floor color
            case 'volleyball':
                return "bg-blue-500 border-2 border-white/20"; // Blue court
            case 'american-football':
            case 'rugby':
                return "bg-green-800 border-2 border-white/20"; // Darker grass
            case 'futsal':
                return "bg-blue-700 border-2 border-white/20"; // Hard court
            case 'football':
            default:
                return "bg-gradient-to-b from-green-700 to-green-600 border-2 border-white/10";
        }
    };

    // Render Lines based on Sport?
    const renderLines = () => {
        if (normalizedSport === 'basketball') {
            return (
                <>
                    {/* Center Circle */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 border-2 border-white/40 rounded-full pointer-events-none"></div>
                    <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-white/40 pointer-events-none"></div>
                    {/* Keys/Paint */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-40 border-b-2 border-x-2 border-white/40 pointer-events-none"></div>
                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-40 border-t-2 border-x-2 border-white/40 pointer-events-none"></div>
                </>
            );
        }
        // Default Football Lines
        return (
            <>
                <div className="absolute inset-4 border-2 border-white/40 rounded-lg pointer-events-none"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 border-2 border-white/40 rounded-full pointer-events-none"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-white/60 rounded-full pointer-events-none"></div>
                <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-white/40 pointer-events-none"></div>
                <div className="absolute top-4 left-1/2 -translate-x-1/2 w-48 h-24 border-b-2 border-x-2 border-white/40 rounded-b-lg pointer-events-none"></div>
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-48 h-24 border-t-2 border-x-2 border-white/40 rounded-t-lg pointer-events-none"></div>
            </>
        );
    };

    return (
        <div className="relative w-full aspect-[3/4] max-w-md mx-auto my-6 select-none animate-fadeIn">
            {/* PITCH BACKGROUND */}
            <div className={`absolute inset-0 rounded-2xl overflow-hidden shadow-2xl ${getBackgroundStyle()}`}>
                {/* Texture */}
                <div className="absolute inset-0 opacity-10" style={{
                    backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 20px, #000 20px, #000 40px)"
                }}></div>

                {renderLines()}
            </div>

            {/* PLAYERS */}
            <div className="absolute inset-0">
                {positions.map((posKey) => {
                    const coord = coordsMap[posKey];
                    if (!coord) return null;

                    // INVERT TOP logic to match FPL style (GK at Top)
                    // Original: GK top 90%. We want GK top 10%.
                    const invertedTop = 100 - parseInt(coord.top);

                    const playerId = assigned[posKey];
                    const player = getPlayer(playerId || "");

                    return (
                        <div
                            key={posKey}
                            className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer group transition-all duration-300 hover:scale-105"
                            style={{ left: coord.left, top: `${invertedTop}%` }}
                            onClick={() => onPositionClick(posKey)}
                        >
                            <div className="flex flex-col items-center">
                                {/* Jersey / Shirt / Avatar */}
                                <div className={`relative w-12 h-12 md:w-14 md:h-14 transition-transform
                                  ${player ? 'drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]' : 'opacity-80'}`}
                                >
                                    {player ? (
                                        <>
                                            {/* Shirt Shape Background */}
                                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full drop-shadow-lg">
                                                <path d="M20,20 L30,10 L70,10 L80,20 L80,40 L90,40 L90,50 L80,60 L80,90 L20,90 L20,60 L10,50 L10,40 L20,40 Z"
                                                    fill={(posKey === 'GK' || posKey === 'PG' || posKey === 'S') ? '#fbbf24' : '#ef4444'}
                                                    stroke="white" strokeWidth="2" />
                                            </svg>

                                            <div className="w-full h-full flex items-center justify-center relative z-20">
                                                <img
                                                    src={(player as any).image || player.avatar || `https://unavatar.io/${player.username || (player as any).handle}`}
                                                    className="w-10 h-10 rounded-full border-2 border-white shadow-sm bg-gray-800 object-cover"
                                                    alt={player.username || (player as any).handle}
                                                    crossOrigin="anonymous" // CRITICAL: Allows html2canvas to capture this image
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        /* Empty State - Ghost Shirt */
                                        <div className="w-full h-full flex items-center justify-center bg-white/20 rounded-full border-2 border-white/30 border-dashed backdrop-blur-sm">
                                            <span className="text-white font-bold text-xs shadow-custom">{posKey}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Player Name / Info Card */}
                                {player && (
                                    <div className="mt-1 flex flex-col items-center">
                                        <div className="bg-black/60 backdrop-blur-md px-2 py-0.5 rounded text-[10px] font-bold text-white max-w-[80px] truncate border border-white/10">
                                            {player.displayName?.split(' ')[1] || player.username || (player as any).name || (player as any).handle}
                                        </div>
                                        <div className="bg-green-500/90 px-1.5 py-0.5 rounded text-[9px] font-black text-white mt-0.5 shadow-sm">
                                            {player.score || 0}
                                        </div>
                                    </div>
                                )}

                                {!player && (
                                    <div className="mt-1 bg-black/40 px-2 py-0.5 rounded text-[9px] font-bold text-white/50">
                                        Empty
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
