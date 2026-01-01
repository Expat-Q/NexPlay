// src/store/squadStore.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { UNAVATAR_API_KEY } from "../lib/env";
import { fetchXProfile } from "../lib/fetchXProfile";
import { generateXAvatar } from "../lib/generateXAvatar";
import { saveSquad, publishSquad } from "../lib/backendApi";

export type SportKey = "football" | "basketball" | "volleyball" | "futsal" | "american-football" | "rugby";

export type Player = {
  id: string;
  username: string;
  avatar: string;
  score?: number;
  position?: string | null;
  displayName?: string;
  bio?: string;
  followers?: number;
};

export type PositionsMap = Record<string, string>; // posKey -> playerId or ""

export type SquadState = {
  sport: SportKey | null;

  // rosters are stored per sport
  rosters: Record<string, Player[]>;

  // assigned positions per sport
  assignedBySport: Record<string, PositionsMap>;

  // current formation + positionsList (for current sport)
  formation: string | null;
  positionsList: string[];

  // metadata
  squadName: string;

  // backend integration
  teamId: string | null;
  isPublished: boolean;

  // actions
  setSport: (s: SportKey) => void;
  setFormation: (formation: string, positions: string[]) => void;

  addPlayerToRoster: (p: Player, sport?: SportKey) => void;
  removePlayerFromRoster: (id: string, sport?: SportKey) => void;

  assignPlayerToPosition: (posKey: string, playerId: string, sport?: SportKey) => void;
  assignByUsername: (posKey: string, username: string, sport?: SportKey, avatarUrl?: string) => Promise<Player | null>;

  setSquadName: (name: string) => void;
  resetForSport: (sport?: SportKey) => void;
  resetAll: () => void;

  // backend integration actions
  setTeamId: (id: string) => void;
  setIsPublished: (published: boolean) => void;
  saveToBackend: (ownerWallet: string) => Promise<void>;
  publishToBackend: (txHash: string, blockNumber: number, paymentMethod?: 'ETH' | 'USDC') => Promise<void>;
};

function newId() {
  return Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
}

export const useSquadStore = create<SquadState>()(
  persist(
    (set, get) => ({
      sport: null,
      rosters: {
        football: [],
        basketball: [],
        volleyball: [],
        futsal: [],
        "american-football": [],
        rugby: []
      },
      assignedBySport: {
        football: {},
        basketball: {},
        volleyball: {},
        futsal: {},
        "american-football": {},
        rugby: {}
      },
      formation: null,
      positionsList: [],
      squadName: "",
      teamId: null,
      isPublished: false,

      setSport: (s) =>
        set((state) => {
          // ensure keys exist
          const rosters = { ...state.rosters };
          if (!rosters[s]) rosters[s] = [];
          const assignedBySport = { ...state.assignedBySport };
          if (!assignedBySport[s]) assignedBySport[s] = {};
          return { sport: s, rosters, assignedBySport, formation: null, positionsList: [] };
        }),

      setFormation: (formation, positions) =>
        set((state) => {
          const sport = state.sport;
          const assignedBySport = { ...state.assignedBySport };
          const map: PositionsMap = {};
          positions.forEach((k) => (map[k] = ""));
          if (sport) assignedBySport[sport] = map;
          return { formation, positionsList: positions, assignedBySport };
        }),

      addPlayerToRoster: (p, sportArg) =>
        set((state) => {
          const sport = sportArg ?? (state.sport ?? "football");
          const rosters = { ...state.rosters };
          const list = rosters[sport] ? [...rosters[sport]] : [];
          // avoid duplicates by username
          if (!list.find((x) => x.username.toLowerCase() === p.username.toLowerCase())) {
            list.push({ ...p, id: String(p.id) });
          }
          rosters[sport] = list;
          return { rosters };
        }),

      removePlayerFromRoster: (id, sportArg) =>
        set((state) => {
          const sport = sportArg ?? (state.sport ?? "football");
          const rosters = { ...state.rosters };
          rosters[sport] = (rosters[sport] || []).filter((r) => String(r.id) !== String(id));
          // also remove from assignments
          const assignedBySport = { ...state.assignedBySport };
          const assigned = { ...(assignedBySport[sport] || {}) };
          for (const k of Object.keys(assigned)) {
            if (assigned[k] === String(id)) assigned[k] = "";
          }
          assignedBySport[sport] = assigned;
          return { rosters, assignedBySport };
        }),

      assignPlayerToPosition: (posKey, playerId, sportArg) =>
        set((state) => {
          const sport = sportArg ?? (state.sport ?? "football");
          const assignedBySport = { ...state.assignedBySport };
          const next = { ...(assignedBySport[sport] || {}) };

          // remove player from other positions
          for (const k of Object.keys(next)) {
            if (String(next[k]) === String(playerId)) next[k] = "";
          }
          next[posKey] = String(playerId);
          assignedBySport[sport] = next;

          // update roster position
          const rosters = { ...state.rosters };
          rosters[sport] = (rosters[sport] || []).map((r) =>
            String(r.id) === String(playerId) ? { ...r, position: posKey } : r
          );

          return { assignedBySport, rosters };
        }),

      assignByUsername: async (posKey, username, sportArg, avatarUrl) => {
        const clean = username.replace(/^@+/, "").trim();
        if (!clean) return null;

        const state = get();
        const sport = sportArg ?? (state.sport ?? "football");
        const roster = state.rosters[sport] || [];
        const existing = roster.find((r) => r.username.toLowerCase() === clean.toLowerCase());
        if (existing) {
          get().assignPlayerToPosition(posKey, existing.id, sport);
          return existing;
        }

        // Use provided avatar if available, otherwise default to unavatar (X fallback)
        let avatar = avatarUrl || `https://unavatar.io/twitter/${clean}`;
        let displayName = clean;
        let bio = "";
        let followers = 0;
        let score = Math.floor(60 + Math.random() * 30);

        // Only try to fetch X profile if we don't have an avatar (or if we want more metadata)
        // But since this is likely a Farcaster user, we might want to skip X fetch if avatarUrl is present
        if (!avatarUrl) {
          try {
            const profile = await fetchXProfile(clean);
            if (profile) {
              avatar = profile.avatar || avatar;
              displayName = profile.name || displayName;
            }
          } catch (error) {
            console.log("Using generated avatar for", clean);
          }
        }

        const p: Player = {
          id: newId(),
          username: clean,
          avatar: avatar,
          displayName: displayName,
          bio: bio,
          followers: followers,
          score: score,
          position: posKey,
        };

        // add and assign
        get().addPlayerToRoster(p, sport);
        get().assignPlayerToPosition(posKey, p.id, sport);
        return p;
      },

      setSquadName: (name) => set({ squadName: name }),

      resetForSport: (sportArg) =>
        set((state) => {
          const sport = sportArg ?? (state.sport ?? "football");
          const assignedBySport = { ...state.assignedBySport };
          const positionsList = state.positionsList || [];
          const map: PositionsMap = {};
          positionsList.forEach((k) => (map[k] = ""));
          assignedBySport[sport] = map;
          return { assignedBySport };
        }),

      resetAll: () =>
        set({
          sport: null,
          rosters: {
            football: [],
            basketball: [],
            volleyball: [],
            futsal: [],
            "american-football": [],
            rugby: []
          },
          assignedBySport: {
            football: {},
            basketball: {},
            volleyball: {},
            futsal: {},
            "american-football": {},
            rugby: {}
          },
          formation: null,
          positionsList: [],
          squadName: "",
          teamId: null,
          isPublished: false,
        }),

      setTeamId: (id) => set({ teamId: id }),
      setIsPublished: (published) => set({ isPublished: published }),

      saveToBackend: async (ownerWallet: string) => {
        const state = get();
        if (!state.sport || !state.teamId) return;

        try {
          const squadData = {
            team_id: state.teamId,
            owner_wallet: ownerWallet,
            team_name: state.squadName,
            sport: state.sport,
            formation: state.formation,
            players: state.rosters[state.sport],
            team_strength: state.rosters[state.sport].reduce((sum, p) => sum + (p.score || 0), 0) / (state.rosters[state.sport].length || 1),
            // We'll need to implement IPFS integration for metadata storage
            metadata_cid: null
          };

          await saveSquad(squadData);
          console.log("Squad saved to backend successfully");
        } catch (error) {
          console.error("Error saving squad to backend:", error);
          throw error;
        }
      },

      publishToBackend: async (txHash: string, blockNumber: number, paymentMethod: 'ETH' | 'USDC' = 'ETH') => {
        const state = get();
        if (!state.teamId) return;

        try {
          await publishSquad(state.teamId, txHash, blockNumber, paymentMethod);
          set({ isPublished: true });
          console.log("Squad published to backend successfully");
        } catch (error) {
          console.error("Error publishing squad to backend:", error);
          throw error;
        }
      }
    }),
    {
      name: "squad-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sport: state.sport,
        rosters: state.rosters,
        assignedBySport: state.assignedBySport,
        formation: state.formation,
        positionsList: state.positionsList,
        squadName: state.squadName,
        teamId: state.teamId,
      }),
    }
  )
);