// CHAINSTRIKE — teams, squads, tactics and the one rule.
// The hook, in one sentence: PASS TO CHARGE — every completed pass adds +1
// shot power (max x5), and a first-time shot doubles it. Build the chain,
// then strike. The numbers below are the game's countable scale: 22 named
// players, 4 tactics, 12 signature skills, a 90-minute match in 2 halves.

export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_Y0 = 280;
export const GOAL_Y1 = 400;
export const GOAL_DEPTH = 44;
export const MATCH_SECONDS = 90; // 1 real second = 1 match minute
export const CHAIN_MAX = 5;

export const HOOK = 'PASS TO CHARGE — every pass +1 shot power, first-time shot x2';

// Formation spots as fractions of the pitch (Falcons attack +x in half 1).
const FORMATION = [
  { n: 1, pos: 'GK', x: 0.05, y: 0.50, skill: 'Safe Hands' },
  { n: 2, pos: 'RB', x: 0.22, y: 0.18, skill: 'Overlap' },
  { n: 3, pos: 'CB', x: 0.20, y: 0.38, skill: 'Last-Ditch' },
  { n: 4, pos: 'CB', x: 0.20, y: 0.62, skill: 'Aerial Wall' },
  { n: 5, pos: 'LB', x: 0.22, y: 0.82, skill: 'Overlap' },
  { n: 6, pos: 'DM', x: 0.42, y: 0.50, skill: 'Anchor' },
  { n: 7, pos: 'RM', x: 0.46, y: 0.24, skill: 'Playmaker' },
  { n: 8, pos: 'LM', x: 0.46, y: 0.76, skill: 'Playmaker' },
  { n: 9, pos: 'RW', x: 0.68, y: 0.28, skill: 'Cut Inside' },
  { n: 10, pos: 'ST', x: 0.74, y: 0.50, skill: 'Finisher' },
  { n: 11, pos: 'LW', x: 0.68, y: 0.72, skill: 'Cut Inside' },
];

const FALCONS = [
  'Rook Halloway', 'Bram Kettle', 'Ivo Marsh', 'Dara Flint', 'Sable Quinn',
  'Pip Alder', 'Mara Voss', 'Theo Lark', 'Juno Reyes', 'Kit Ashford', 'Noor Hale',
];
const SHARKS = [
  'Finn Tallow', 'Cole Brine', 'Ash Mercer', 'Rhea Gull', 'Sol Pace',
  'Wren Dock', 'Kai Morrow', 'Liv Sorrel', 'Dex Harlow', 'Mina Frost', 'Ezra Wynn',
];

function buildSquad(names, color, dark, short, home) {
  return {
    name: home ? 'Ember Falcons' : 'Harbour Sharks',
    short, color, dark,
    players: FORMATION.map((f, i) => ({
      name: names[i], number: f.n, pos: f.pos, skill: f.skill,
      fx: f.x, fy: f.y, rating: 78 + ((i * 7 + (home ? 3 : 5)) % 15),
    })),
  };
}

export const TEAMS = [
  buildSquad(FALCONS, '#e8442e', '#8f1d10', 'FAL', true),
  buildSquad(SHARKS, '#1f9db4', '#0b5a6b', 'SHK', false),
];

// 4 tactics, selectable with keys 1-4. Each changes how the AI shapes a move.
export const TACTICS = [
  { key: '1', name: 'TIKI-TAKA', line: 'short passes, chain grows fast, shots from the edge' },
  { key: '2', name: 'COUNTER', line: 'sit deep, win it, one long ball over the top' },
  { key: '3', name: 'HIGH PRESS', line: 'hunt in packs, win it high, shoot first-time' },
  { key: '4', name: 'LONG BALL', line: 'skip the middle, feed the strikers early' },
];

// 12 signature skills, one per outfield role family, shown in the codex.
export const SKILLS = [
  'Safe Hands', 'Overlap', 'Last-Ditch', 'Aerial Wall', 'Anchor',
  'Playmaker', 'Cut Inside', 'Finisher', 'Poacher', 'Sweeper',
  'Dead Ball', 'Engine Room',
];

export const BADGES = [
  '22 PLAYERS', '4 TACTICS', '12 SKILLS', '90 MINUTES', '2 HALVES', '5X CHAIN',
];
