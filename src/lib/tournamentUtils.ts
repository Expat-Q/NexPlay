/**
 * Formats tournament prize strings cleanly so tournament cards and headers
 * never overflow or wrap awkwardly with long composite strings like
 * "0.00167 ETH (Testnet) + 1x NEX XP + NexPlay Checkers championship"
 */
export function formatPrizeBadge(prize?: string | number | null): string {
  if (!prize && prize !== 0) return 'Sponsored Prize';
  const str = String(prize).trim();
  if (!str) return 'Sponsored Prize';

  // Split by ' + ' or ' & ' or ' and '
  const parts = str.split(/\s*(?:\+|\band\b|&)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return 'Sponsored Prize';

  // Clean the primary reward: remove network suffixes like (Testnet), (OP Sepolia), (Sepolia), (Mainnet)
  const cleanMain = parts[0].replace(/\s*\([^)]*\)/g, '').trim();

  // If there's only 1 part
  if (parts.length === 1) {
    return cleanMain || 'Sponsored Prize';
  }

  // If multiple parts:
  // Check if second part is an NFT (e.g. "1x NFT", "Pudgy #123")
  const secondPartLower = parts[1].toLowerCase();
  const isSecondPartAsset = secondPartLower.includes('nft') || parts[1].includes('#') || /^[0-9.]+\s+[A-Za-z]+/.test(parts[1]);

  if (parts.length === 2 && isSecondPartAsset) {
    const cleanSecond = parts[1].replace(/\s*\([^)]*\)/g, '').trim();
    return `${cleanMain} + ${cleanSecond}`;
  }

  // If there are additional non-token perks (e.g., XP, trophies, badges)
  return `${cleanMain} + Perks`;
}
