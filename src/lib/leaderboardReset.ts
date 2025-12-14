// src/lib/leaderboardReset.ts
// Utility functions for leaderboard reset and reward distribution

export type SquadData = {
  id: string;
  sport: string;
  formation: string;
  positionsList: string[];
  assigned: Record<string, string>;
  roster: any[];
  squadName: string;
  timestamp: string;
  votes?: number;
  squadStrength?: number;
};

/**
 * Check if it's time for a weekly reset
 */
export function shouldResetLeaderboard(): boolean {
  // In a real implementation, this would check against the last reset time
  // For now, we'll just return false to prevent accidental resets
  return false;
}

/**
 * Get the top 5 squads from the leaderboard
 */
export function getTopSquads(squads: SquadData[]): SquadData[] {
  // Sort squads by ranking (votes * squadStrength)
  const sortedSquads = [...squads].sort((a, b) => {
    const rankA = (a.votes || 0) * (a.squadStrength || 0);
    const rankB = (b.votes || 0) * (b.squadStrength || 0);
    return rankB - rankA;
  });
  
  return sortedSquads.slice(0, 5);
}

/**
 * Distribute rewards to the top squads
 * In a real implementation, this would interact with a smart contract
 */
export function distributeRewards(topSquads: SquadData[]): void {
  console.log("Distributing rewards to top 5 squads:");
  topSquads.forEach((squad, index) => {
    const ranking = (squad.votes || 0) * (squad.squadStrength || 0);
    console.log(`${index + 1}. ${squad.squadName}: ${ranking} points`);
  });
  
  // In a real app, this would:
  // 1. Connect to a smart contract
  // 2. Distribute ETH rewards based on ranking
  // 3. Emit events for the distribution
}

/**
 * Reset the leaderboard by clearing votes
 * In a real implementation, this would be called weekly
 */
export function resetLeaderboard(squads: SquadData[]): SquadData[] {
  return squads.map(squad => ({
    ...squad,
    votes: 0
  }));
}

/**
 * Format the prize pool distribution
 */
export function getPrizeDistribution(): { first: string; second: string; third: string; others: string; total: string } {
  return {
    first: "0.1 ETH",
    second: "0.05 ETH", 
    third: "0.03 ETH",
    others: "0.02 ETH each",
    total: "0.25 ETH"
  };
}