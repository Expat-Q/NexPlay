const { ethers } = require('ethers');

/**
 * Payout Calculator for NexPlay Tournaments
 * 
 * Rules:
 * - 5% Platform Revenue Fee sent directly to the contract deployer / treasury wallet.
 * - 95% Distributable Player Prize Pool.
 * 
 * Distribution of the 95% player pool:
 * - 2 to 4 Players (maxPlayers <= 4):
 *     - 1st Place: 70% of player pool (66.5% of total lock)
 *     - 2nd Place: 30% of player pool (28.5% of total lock)
 * - 8 Players (maxPlayers === 8):
 *     - 1st Place: 50% of player pool (47.5% of total lock)
 *     - 2nd Place: 25% of player pool (23.75% of total lock)
 *     - 3rd Place (Semifinalist 1): 12.5% of player pool (11.875% of total lock)
 *     - 4th Place (Semifinalist 2): 12.5% of player pool (11.875% of total lock)
 * - 16 Players (maxPlayers >= 16):
 *     - 1st Place: 50% of player pool (47.5% of total lock)
 *     - 2nd Place: 25% of player pool (23.75% of total lock)
 *     - 3rd & 4th Places (Semifinalists, 2 players): 10% each of player pool (9.5% each)
 *     - 5th–8th Places (Quarterfinalists, 4 players): 1.25% each of player pool (1.1875% each)
 * 
 * Fallbacks:
 * - If fewer winners are confirmed than the tier allows (e.g. forfeit, dropout),
 *   payouts are dynamically normalized to distribute 100% of the 95% player pool among active winners,
 *   guaranteeing 0% unclaimed dust.
 */

const DEFAULT_DEPLOYER_WALLET = '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e';

/**
 * Safely parse and checksum an EVM address
 */
function normalizeAddress(addr) {
  if (!addr || typeof addr !== 'string') return null;
  const clean = addr.trim();
  if (ethers.isAddress(clean.toLowerCase())) {
    try {
      return ethers.getAddress(clean.toLowerCase());
    } catch {
      return clean.toLowerCase();
    }
  }
  return null;
}

/**
 * Resolve ranked player addresses from tournament object
 */
function resolveRankedPlayers(tournament) {
  const rawWinner = tournament.champion?.userId || tournament.champion?.wallet || tournament.championId || tournament.winner_wallet;
  const winnerAddress = normalizeAddress(rawWinner);
  if (!winnerAddress) {
    return [];
  }

  const ranked = [winnerAddress];
  const maxPlayers = Number(tournament.maxPlayers || 16);
  const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));

  const isAlreadyIncluded = (addr) => {
    const norm = normalizeAddress(addr);
    return !norm || ranked.some(w => w.toLowerCase() === norm.toLowerCase());
  };

  // 1. Leaderboard / Round Robin tournaments
  if (tournament.tournamentType === 'LEADERBOARD' && Array.isArray(tournament.participants) && tournament.participants.length > 1) {
    const sorted = [...tournament.participants].sort((a, b) => {
      const ptsA = (a.points !== undefined) ? Number(a.points) : ((a.wins || 0) * 3 + (a.draws || 0));
      const ptsB = (b.points !== undefined) ? Number(b.points) : ((b.wins || 0) * 3 + (b.draws || 0));
      return ptsB - ptsA || (b.wins || 0) - (a.wins || 0);
    });

    const targetCount = maxPlayers <= 4 ? 2 : (maxPlayers === 8 ? 4 : 8);
    for (let i = 0; i < sorted.length && ranked.length < targetCount; i++) {
      const addr = normalizeAddress(sorted[i]?.wallet || sorted[i]?.userId);
      if (addr && !isAlreadyIncluded(addr)) {
        ranked.push(addr);
      }
    }
    return ranked;
  }

  // 2. Bracket matches
  if (Array.isArray(tournament.matches) && tournament.matches.length > 0) {
    // Finals -> 2nd Place
    const finalMatch = tournament.matches.find(m => Number(m.round) === totalRounds || m.id === `R${totalRounds}-M1`) || tournament.matches[tournament.matches.length - 1];
    if (finalMatch) {
      const p1 = normalizeAddress(finalMatch.player1?.wallet || finalMatch.player1?.userId);
      const p2 = normalizeAddress(finalMatch.player2?.wallet || finalMatch.player2?.userId);
      const runnerUp = (p1 && p1.toLowerCase() !== winnerAddress.toLowerCase()) ? p1 : p2;
      if (runnerUp && !isAlreadyIncluded(runnerUp)) {
        ranked.push(runnerUp);
      }
    }

    // Semifinals (for 8+ players) -> 3rd & 4th Place
    if (maxPlayers > 4) {
      const semiRound = totalRounds - 1;
      if (semiRound >= 1) {
        const semiMatches = tournament.matches.filter(m => Number(m.round) === semiRound);
        for (const sm of semiMatches) {
          const smP1 = normalizeAddress(sm.player1?.wallet || sm.player1?.userId);
          const smP2 = normalizeAddress(sm.player2?.wallet || sm.player2?.userId);
          const loser = (sm.winner_wallet && normalizeAddress(sm.winner_wallet)?.toLowerCase() === smP1?.toLowerCase()) ? smP2 : smP1;
          if (loser && !isAlreadyIncluded(loser)) {
            ranked.push(loser);
          }
        }
      }
    }

    // Quarterfinals (for 16+ players) -> 5th to 8th Place
    if (maxPlayers >= 16) {
      const qRound = totalRounds - 2;
      if (qRound >= 1) {
        const qMatches = tournament.matches.filter(m => Number(m.round) === qRound);
        for (const qm of qMatches) {
          const qP1 = normalizeAddress(qm.player1?.wallet || qm.player1?.userId);
          const qP2 = normalizeAddress(qm.player2?.wallet || qm.player2?.userId);
          const loser = (qm.winner_wallet && normalizeAddress(qm.winner_wallet)?.toLowerCase() === qP1?.toLowerCase()) ? qP2 : qP1;
          if (loser && !isAlreadyIncluded(loser)) {
            ranked.push(loser);
          }
        }
      }
    }
  }

  // Fallback to participants array if slots are missing
  if (Array.isArray(tournament.participants)) {
    const targetCount = maxPlayers <= 4 ? 2 : (maxPlayers === 8 ? 4 : 8);
    for (const p of tournament.participants) {
      if (ranked.length >= targetCount) break;
      const addr = normalizeAddress(p?.wallet || p?.userId);
      if (addr && !isAlreadyIncluded(addr)) {
        ranked.push(addr);
      }
    }
  }

  return ranked;
}

/**
 * Calculate multi-recipient payouts including 5% platform deployer revenue fee
 * 
 * @param {bigint|string} totalPrizeUnits BigInt or numeric string representing total escrowed units (wei / token decimals)
 * @param {Array<string>} rankedPlayers Ordered array of player addresses [1st, 2nd, 3rd, 4th, ...]
 * @param {number} maxPlayers Tournament player capacity (e.g. 4, 8, 16)
 * @param {string} deployerAddress Contract deployer / fee recipient wallet
 * @returns {{ winners: string[], payouts: bigint[], feeAmount: bigint, distributablePrize: bigint }}
 */
function calculateTournamentPayouts(totalPrizeUnits, rankedPlayers, maxPlayers = 16, deployerAddress = null) {
  const totalPrize = BigInt(totalPrizeUnits);
  if (totalPrize <= 0n || !Array.isArray(rankedPlayers) || rankedPlayers.length === 0) {
    return { winners: [], payouts: [], feeAmount: 0n, distributablePrize: 0n };
  }

  const rawDeployer = deployerAddress || process.env.CONTRACT_DEPLOYER_WALLET || process.env.FEE_RECIPIENT_WALLET || DEFAULT_DEPLOYER_WALLET;
  const deployer = normalizeAddress(rawDeployer) || DEFAULT_DEPLOYER_WALLET;

  // 1. Calculate 5% Deployer Platform Revenue Fee
  const feeAmount = (totalPrize * 5n) / 100n;
  const distributablePrize = totalPrize - feeAmount;

  const winners = [];
  const payouts = [];

  // Filter and normalize valid player addresses
  const validPlayers = rankedPlayers
    .map(addr => normalizeAddress(addr))
    .filter(addr => Boolean(addr));

  if (validPlayers.length === 0) {
    // If no valid players, refund 100% to deployer
    return {
      winners: [deployer],
      payouts: [totalPrize],
      feeAmount: totalPrize,
      distributablePrize: 0n
    };
  }

  // Single Winner (Solo or uncontested)
  if (validPlayers.length === 1) {
    winners.push(validPlayers[0]);
    payouts.push(distributablePrize);
  }
  // 2 to 4 Players (or fallback 2 players) -> 70% / 30%
  else if (maxPlayers <= 4 || validPlayers.length === 2) {
    const p1 = (distributablePrize * 70n) / 100n;
    const p2 = distributablePrize - p1; // Ensures 100% of distributable pool is accounted for
    winners.push(validPlayers[0], validPlayers[1]);
    payouts.push(p1, p2);
  }
  // 8 Players -> 50% 1st, 25% 2nd, 12.5% 3rd, 12.5% 4th
  else if (maxPlayers <= 8 || validPlayers.length <= 4) {
    if (validPlayers.length === 3) {
      // 3 players fallback: 50% / 25% / 25%
      const p1 = (distributablePrize * 50n) / 100n;
      const p2 = (distributablePrize * 25n) / 100n;
      const p3 = distributablePrize - (p1 + p2);
      winners.push(validPlayers[0], validPlayers[1], validPlayers[2]);
      payouts.push(p1, p2, p3);
    } else {
      // 4+ players
      const p1 = (distributablePrize * 50n) / 100n;
      const p2 = (distributablePrize * 25n) / 100n;
      const p3 = (distributablePrize * 125n) / 1000n; // 12.5%
      const p4 = distributablePrize - (p1 + p2 + p3); // Remainder = 12.5%
      winners.push(validPlayers[0], validPlayers[1], validPlayers[2], validPlayers[3]);
      payouts.push(p1, p2, p3, p4);
    }
  }
  // 16+ Players -> 50% 1st, 25% 2nd, 10% each 3rd & 4th, 1.25% each 5th to 8th
  else {
    const p1 = (distributablePrize * 50n) / 100n;
    const p2 = (distributablePrize * 25n) / 100n;
    const p3 = (distributablePrize * 10n) / 100n;
    const p4 = (distributablePrize * 10n) / 100n;

    const count = Math.min(validPlayers.length, 8);
    const assignedWinners = validPlayers.slice(0, count);

    if (count <= 4) {
      const p4Remainder = distributablePrize - (p1 + p2 + p3);
      winners.push(assignedWinners[0], assignedWinners[1], assignedWinners[2], assignedWinners[3]);
      payouts.push(p1, p2, p3, p4Remainder);
    } else {
      winners.push(assignedWinners[0], assignedWinners[1], assignedWinners[2], assignedWinners[3]);
      payouts.push(p1, p2, p3, p4);

      let allocatedSoFar = p1 + p2 + p3 + p4;
      const qShare = (distributablePrize * 125n) / 10000n; // 1.25%

      for (let i = 4; i < count; i++) {
        winners.push(assignedWinners[i]);
        if (i === count - 1) {
          // Last quarterfinalist gets exact remaining balance to guarantee 0 wei dust
          const remainder = distributablePrize - allocatedSoFar;
          payouts.push(remainder);
        } else {
          payouts.push(qShare);
          allocatedSoFar += qShare;
        }
      }
    }
  }

  // 2. Append 5% Platform Revenue Fee Recipient (Deployer)
  if (feeAmount > 0n && deployer) {
    // If deployer is already in winners (e.g. deployer won the tournament), credit them additional fee
    const deployerIdx = winners.findIndex(w => w.toLowerCase() === deployer.toLowerCase());
    if (deployerIdx !== -1) {
      payouts[deployerIdx] = payouts[deployerIdx] + feeAmount;
    } else {
      winners.push(deployer);
      payouts.push(feeAmount);
    }
  }

  return {
    winners,
    payouts,
    feeAmount,
    distributablePrize,
  };
}

module.exports = {
  DEFAULT_DEPLOYER_WALLET,
  normalizeAddress,
  resolveRankedPlayers,
  calculateTournamentPayouts,
};
