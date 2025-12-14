import { useSquadStore } from "@/store/squadStore";

export default function useSquadBuilder() {
  const sport = useSquadStore((s) => s.sport);
  const formation = useSquadStore((s) => s.formation);
  const positionsList = useSquadStore((s) => s.positionsList);
  const assignedBySport = useSquadStore((s) => s.assignedBySport);
  const rosters = useSquadStore((s) => s.rosters);
  const setSport = useSquadStore((s) => s.setSport);
  const setFormation = useSquadStore((s) => s.setFormation);
  const assignByUsername = useSquadStore((s) => s.assignByUsername);
  const addPlayerToRoster = useSquadStore((s) => s.addPlayerToRoster);
  const resetAll = useSquadStore((s) => s.resetAll);

  // Computed values
  const roster = sport ? rosters[sport] || [] : [];
  const assigned = sport ? assignedBySport[sport] || {} : {};

  return {
    sport,
    formation,
    positionsList,
    assigned,
    roster,
    setSport,
    setFormation,
    assignPlayer: assignByUsername,
    addToRoster: addPlayerToRoster,
    reset: resetAll,
  };
}