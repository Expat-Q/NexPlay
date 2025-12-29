// src/lib/formations.ts

export const FORMATION_POSITIONS: Record<string, string[]> = {
  // Football formations
  "4-3-3": ["GK", "LB", "CB1", "CB2", "RB", "CM1", "CM2", "CAM", "LW", "RW", "ST"],
  "4-4-2": ["GK", "LB", "CB1", "CB2", "RB", "LM", "CM1", "CM2", "RM", "ST1", "ST2"],
  "3-5-2": ["GK", "CB1", "CB2", "CB3", "LM", "CM1", "CM2", "CM3", "RM", "ST1", "ST2"],
  "4-2-3-1": ["GK", "LB", "CB1", "CB2", "RB", "DM1", "DM2", "LW", "CAM", "RW", "ST"],
  "5-3-2": ["GK", "LB", "CB1", "CB2", "CB3", "RB", "CM1", "CM2", "CM3", "ST1", "ST2"],
  "3-4-3": ["GK", "CB1", "CB2", "CB3", "LM", "RM", "CM1", "CM2", "LW", "RW", "ST"],
  "4-1-4-1": ["GK", "LB", "CB1", "CB2", "RB", "DM", "LM", "CM1", "CM2", "RM", "ST"],
  "4-5-1": ["GK", "LB", "CB1", "CB2", "RB", "CM1", "CM2", "CM3", "CM4", "CAM", "ST"]
};

// FOOTBALL COORDS - More detailed positioning
// FOOTBALL COORDS - Professional Layout
export const FOOTBALL_COORDS: Record<string, { left: string; top: string }> = {
  // Goalkeeper
  GK: { left: "50%", top: "92%" },

  // Defenders
  LB: { left: "10%", top: "75%" },
  CB1: { left: "32%", top: "82%" },
  CB2: { left: "68%", top: "82%" },
  CB3: { left: "50%", top: "82%" }, // For 3/5 ATB
  RB: { left: "90%", top: "75%" },

  // Midfielders - Defensive
  DM: { left: "50%", top: "65%" },
  DM1: { left: "38%", top: "65%" },
  DM2: { left: "62%", top: "65%" },

  // Midfielders - Central/Wide
  LM: { left: "10%", top: "50%" },
  CM1: { left: "35%", top: "50%" },
  CM2: { left: "65%", top: "50%" },
  CM3: { left: "50%", top: "52%" }, // Center of 3
  CM4: { left: "25%", top: "45%" }, // Rare
  RM: { left: "90%", top: "50%" },

  // Attackers - Support
  CAM: { left: "50%", top: "35%" },
  LW: { left: "12%", top: "25%" },
  RW: { left: "88%", top: "25%" },

  // Strikers
  ST: { left: "50%", top: "12%" },
  ST1: { left: "35%", top: "15%" },
  ST2: { left: "65%", top: "15%" }
};

// BASKETBALL FORMATIONS
export const BASKETBALL_FORMATIONS = [
  "Standard 5",
  "Small Ball",
  "Big Lineup",
  "Defensive Set",
  "3 Guards 2 Forwards",
  "2 Point Guard System"
];

export const BASKETBALL_POSITIONS = ["PG", "SG", "SF", "PF", "C"];

// BASKETBALL COORDS - Court positioning
export const BASKETBALL_COORDS: Record<string, { left: string; top: string }> = {
  PG: { left: "50%", top: "85%" },
  SG: { left: "30%", top: "70%" },
  SF: { left: "70%", top: "70%" },
  PF: { left: "35%", top: "40%" },
  C: { left: "65%", top: "40%" },
};

// VOLLEYBALL FORMATIONS
export const VOLLEYBALL_FORMATIONS = [
  "4-2 System",
  "5-1 System",
  "6-2 System",
  "4-1-1 System",
  "3-3 System"
];

export const VOLLEYBALL_POSITIONS = ["S", "L", "OH1", "OH2", "MB1", "MB2", "OPP"];

// VOLLEYBALL COORDS - Court positioning
export const VOLLEYBALL_COORDS: Record<string, { left: string; top: string }> = {
  S: { left: "50%", top: "90%" },
  L: { left: "20%", top: "75%" },
  OH1: { left: "30%", top: "50%" },
  OH2: { left: "70%", top: "50%" },
  MB1: { left: "50%", top: "50%" },
  MB2: { left: "50%", top: "25%" },
  OPP: { left: "80%", top: "75%" },
};

// FUTSAL FORMATIONS
export const FUTSAL_FORMATIONS = [
  "2-2",
  "3-1",
  "1-3",
  "2-1-1 Press",
  "Diamond",
  "Box"
];

export const FUTSAL_POSITIONS = ["GK", "FIXO", "ALA1", "ALA2", "PIVO"];

// FUTSAL COORDS - Court positioning
export const FUTSAL_COORDS: Record<string, { left: string; top: string }> = {
  GK: { left: "50%", top: "90%" },
  FIXO: { left: "50%", top: "65%" },
  ALA1: { left: "25%", top: "50%" },
  ALA2: { left: "75%", top: "50%" },
  PIVO: { left: "50%", top: "25%" },
};

// AMERICAN FOOTBALL FORMATIONS
export const AMERICAN_FOOTBALL_FORMATIONS = [
  "I Formation",
  "Shotgun",
  "Singleback",
  "Wildcat",
  "Pistol",
  "Pro Set"
];

export const AMERICAN_FOOTBALL_OFFENSE_POSITIONS = [
  "QB", "RB", "FB", "WR1", "WR2", "TE", "C", "LG", "RG", "LT", "RT"
];

export const AMERICAN_FOOTBALL_DEFENSE_POSITIONS = [
  "DL1", "DL2", "DL3", "DL4", "LB1", "LB2", "LB3", "CB1", "CB2", "S1", "S2"
];

// AMERICAN FOOTBALL COORDS - Field positioning
export const AMERICAN_FOOTBALL_COORDS: Record<string, { left: string; top: string }> = {
  // Offense
  QB: { left: "50%", top: "80%" },
  RB: { left: "50%", top: "90%" },
  FB: { left: "45%", top: "85%" },
  WR1: { left: "20%", top: "60%" },
  WR2: { left: "80%", top: "60%" },
  TE: { left: "85%", top: "70%" },
  C: { left: "50%", top: "75%" },
  LG: { left: "40%", top: "75%" },
  RG: { left: "60%", top: "75%" },
  LT: { left: "30%", top: "75%" },
  RT: { left: "70%", top: "75%" },

  // Defense
  DL1: { left: "40%", top: "65%" },
  DL2: { left: "50%", top: "65%" },
  DL3: { left: "60%", top: "65%" },
  DL4: { left: "45%", top: "60%" },
  LB1: { left: "35%", top: "55%" },
  LB2: { left: "50%", top: "55%" },
  LB3: { left: "65%", top: "55%" },
  CB1: { left: "20%", top: "45%" },
  CB2: { left: "80%", top: "45%" },
  S1: { left: "35%", top: "35%" },
  S2: { left: "65%", top: "35%" },
};

// RUGBY FORMATIONS
export const RUGBY_FORMATIONS = [
  "15-a-side Standard",
  "15-a-side Defensive",
  "15-a-side Attacking",
  "7-a-side"
];

export const RUGBY_POSITIONS = [
  "PR1", "HKR", "PR2", "LK1", "LK2", "FL1", "FL2",
  "NO8", "SH", "FH", "CT", "WTB1", "WTB2", "FB"
];

// RUGBY COORDS - Field positioning
export const RUGBY_COORDS: Record<string, { left: string; top: string }> = {
  PR1: { left: "30%", top: "90%" },
  HKR: { left: "40%", top: "90%" },
  PR2: { left: "50%", top: "90%" },
  LK1: { left: "35%", top: "80%" },
  LK2: { left: "45%", top: "80%" },
  FL1: { left: "25%", top: "70%" },
  FL2: { left: "55%", top: "70%" },
  NO8: { left: "40%", top: "70%" },
  SH: { left: "30%", top: "60%" },
  FH: { left: "50%", top: "60%" },
  CT: { left: "40%", top: "50%" },
  WTB1: { left: "20%", top: "40%" },
  WTB2: { left: "60%", top: "40%" },
  FB: { left: "40%", top: "30%" },
};

export const FORMATIONS = {
  football: Object.keys(FORMATION_POSITIONS),
  basketball: BASKETBALL_FORMATIONS,
  volleyball: VOLLEYBALL_FORMATIONS,
  futsal: FUTSAL_FORMATIONS,
  "american-football": AMERICAN_FOOTBALL_FORMATIONS,
  rugby: RUGBY_FORMATIONS
};

export const POSITIONS_BY_SPORT = {
  football: (formation: string) => FORMATION_POSITIONS[formation] || [],
  basketball: () => BASKETBALL_POSITIONS,
  volleyball: () => VOLLEYBALL_POSITIONS,
  futsal: () => FUTSAL_POSITIONS,
  "american-football": (formation: string) =>
    formation.toLowerCase().includes("defense") ?
      AMERICAN_FOOTBALL_DEFENSE_POSITIONS :
      AMERICAN_FOOTBALL_OFFENSE_POSITIONS,
  rugby: () => RUGBY_POSITIONS
};

export const COORDS_BY_SPORT = {
  football: FOOTBALL_COORDS,
  basketball: BASKETBALL_COORDS,
  volleyball: VOLLEYBALL_COORDS,
  futsal: FUTSAL_COORDS,
  "american-football": AMERICAN_FOOTBALL_COORDS,
  rugby: RUGBY_COORDS
};