import { create } from "zustand";

interface Player {
  id: string;
  username: string;
  position: string;
  avatar: string;
}

interface RosterState {
  selectedSport: string;
  rosters: {
    football: Player[];
    basketball: Player[];
    rugby: Player[];
  };
  setSport: (sport: string) => void;
  updateRoster: (sport: string, players: Player[]) => void;
}

export const useRosterStore = create<RosterState>((set) => ({
  selectedSport: "football",

  rosters: {
    football: [],
    basketball: [],
    rugby: [],
  },

  setSport: (sport) => set({ selectedSport: sport }),

  updateRoster: (sport, players) =>
    set((state) => ({
      rosters: {
        ...state.rosters,
        [sport]: players,
      },
    })),
}));
