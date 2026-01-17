import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { UNAVATAR_API_KEY } from "../lib/env";
import { fetchXProfile } from "../lib/fetchXProfile";
import { generateXAvatar } from "../lib/generateXAvatar";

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

export type Influencer = {
  handle: string;
  name?: string;
  followers: number;
  price: number;
  boost: number;
  tier?: string;
  image?: string;
  available: boolean;
};

export type PositionsMap = Record<string, string>; // posKey -> playerId or ""

export type SquadState = {
  sport: SportKey | null;

  // rosters are stored per sport (This is the DRAFTED pool)
  rosters: Record<string, Player[]>;

  // influencers stored per sport
  influencers: Record<string, Influencer[]>;

  // assigned positions per sport (This is the STARTING LINEUP)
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

  addInfluencer: (inf: Influencer, sport?: SportKey) => void;
  removeInfluencer: (handle: string, sport?: SportKey) => void;

  assignPlayerToPosition: (posKey: string, playerId: string, sport?: SportKey) => void;
  assignByUsername: (posKey: string, username: string, sport?: SportKey, avatarUrl?: string) => Promise<Player | null>;

  setSquadName: (name: string) => void;
  resetForSport: (sport?: SportKey) => void;
  resetAll: () => void;

  // backend integration actions
  setTeamId: (id: string) => void;
  setIsPublished: (published: boolean) => void;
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
      influencers: {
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

          const influencers = { ...state.influencers };
          if (!influencers[s]) influencers[s] = [];

          const assignedBySport = { ...state.assignedBySport };
          if (!assignedBySport[s]) assignedBySport[s] = {};
          return { sport: s, rosters, influencers, assignedBySport, formation: null, positionsList: [] };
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

      addInfluencer: (inf, sportArg) =>
        set((state) => {
          const sport = sportArg ?? (state.sport ?? "football");
          const influencers = { ...state.influencers };
          const list = influencers[sport] ? [...influencers[sport]] : [];

          // Max 2 constraint check should ideally be in UI to show toast, but we can enforce here too
          if (list.length >= 2) return { influencers };
          if (list.find(i => i.handle === inf.handle)) return { influencers };

          list.push(inf);
          influencers[sport] = list;
          return { influencers };
        }),

      removeInfluencer: (handle, sportArg) =>
        set((state) => {
          const sport = sportArg ?? (state.sport ?? "football");
          const influencers = { ...state.influencers };
          influencers[sport] = (influencers[sport] || []).filter(i => i.handle !== handle);
          return { influencers };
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

        // In "League Mode", we prioritize finding in the existing roster
        const existing = roster.find((r) => r.username.toLowerCase() === clean.toLowerCase());
        if (existing) {
          get().assignPlayerToPosition(posKey, existing.id, sport);
          return existing;
        }

        // If not in roster, should we auto-add? 
        // For now, let's keep old behavior but maybe key it off a flag or just allow it 
        // because `assignByUsername` is used by the search-in-position-modal.
        // It's convenient.

        // Use provided avatar if available, otherwise default to unavatar (X fallback)
        let avatar = avatarUrl || `https://unavatar.io/twitter/${clean}`;
        let displayName = clean;
        let bio = "";
        let followers = 0;
        let score = Math.floor(60 + Math.random() * 30);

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
          influencers: {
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
    }),
    {
      name: "squad-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sport: state.sport,
        rosters: state.rosters,
        influencers: state.influencers,
        assignedBySport: state.assignedBySport,
        formation: state.formation,
        positionsList: state.positionsList,
        squadName: state.squadName,
        teamId: state.teamId,
      }),
    }
  )
);