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

/**
 * Universal Tournament Match Index Resolver
 * Finds the index of a match in tournament.matches whether matchId is:
 * - Direct ID / UUID match (m.id === matchId or m._id === matchId)
 * - Round-Match key formatted like 'R1-M1', 'R2-M3'
 * - Round & matchNumber fields on match
 */
export function findTournamentMatchIndex(matches: any[], matchId: string): number {
  if (!Array.isArray(matches) || !matchId) return -1;
  const targetId = String(matchId).trim();

  // 1. Exact match on id or _id
  let idx = matches.findIndex((m: any) => 
    String(m?.id || m?._id || '') === targetId ||
    String(m?.id || '').toLowerCase() === targetId.toLowerCase()
  );
  if (idx !== -1) return idx;

  // 2. Parse R<round>-M<matchNumber> (e.g., R1-M1, R2-M3)
  const roundMatchRegex = /^R(\d+)-M(\d+)$/i;
  const match = targetId.match(roundMatchRegex);
  if (match) {
    const roundNum = parseInt(match[1], 10);
    const matchNum = parseInt(match[2], 10);
    idx = matches.findIndex((m: any) => 
      Number(m?.round) === roundNum && Number(m?.matchNumber) === matchNum
    );
    if (idx !== -1) return idx;
  }

  // 3. Match against composite key generated from m.round and m.matchNumber
  idx = matches.findIndex((m: any) => {
    if (m?.round !== undefined && m?.matchNumber !== undefined) {
      const key = `R${m.round}-M${m.matchNumber}`;
      return key.toLowerCase() === targetId.toLowerCase();
    }
    return false;
  });
  if (idx !== -1) return idx;

  return -1;
}

export function findTournamentMatch(matches: any[], matchId: string): any | null {
  const idx = findTournamentMatchIndex(matches, matchId);
  return idx !== -1 ? matches[idx] : null;
}

export function resolveMatchRound(match: any): number {
  if (match?.round !== undefined && match?.round !== null) {
    const r = Number(match.round);
    if (!isNaN(r) && r > 0) return r;
  }
  const matchIdStr = String(match?.id || match?.matchId || '');
  const rMatch = matchIdStr.match(/R(\d+)/i);
  if (rMatch) return parseInt(rMatch[1], 10);
  return 1;
}

export function resolveMatchNumber(match: any): number {
  if (match?.matchNumber !== undefined && match?.matchNumber !== null) {
    const m = Number(match.matchNumber);
    if (!isNaN(m) && m > 0) return m;
  }
  const matchIdStr = String(match?.id || match?.matchId || '');
  const mMatch = matchIdStr.match(/M(\d+)/i);
  if (mMatch) return parseInt(mMatch[1], 10);
  return 1;
}
