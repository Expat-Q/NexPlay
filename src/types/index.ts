// src/types/index.ts

export interface Player {
  id: string;
  name: string;
  avatar: string;
  rating: number;
  role: string; // e.g. GK, DEF, MID, FW
}

export interface Squad {
  teamName: string;
  description?: string;

  selectedPlayers: Player[];

  positions: Record<string, string>;  
  // example: { ST: "player_12", GK: "player_05" }

  imageUrl?: string; // after rendering the final squad image
}
