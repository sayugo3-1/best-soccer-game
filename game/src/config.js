// Liga Kampung: all the numbers that define the match.
// The pitch is a fixed world of 1040 x 600 units; the canvas draws it 1:1 with
// a crowd ring and a scoreboard strip around it. Nothing here reaches the network.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

// Pitch rectangle on the canvas (world coordinates == pitch coordinates).
export const PITCH = { x: 120, y: 100, width: 1040, height: 600 };
export const GOAL_MOUTH = { top: 230, bottom: 370, depth: 26 };
export const GOAL_HEIGHT = 34; // a shot higher than this at the line flies over the bar

export const MATCH_SECONDS = 120;
export const TEAM_SIZE = 5;

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 13;

// Two original neighbourhood clubs. Red attacks to the right, blue to the left.
export const TEAMS = [
  {
    id: 0,
    name: 'GARUDA MERAH',
    short: 'GRM',
    colour: '#e23b3b',
    dark: '#8f1d1d',
    light: '#ff8a7a',
    attack: 1,
  },
  {
    id: 1,
    name: 'ELANG BIRU',
    short: 'ELB',
    colour: '#2f7fe0',
    dark: '#174a8f',
    light: '#7db8ff',
    attack: -1,
  },
];

// Home spots for a 5-a-side team, given in its own half (x measured from its own
// goal line, so the same table works for both sides when mirrored).
export const FORMATION = [
  { role: 'GK', x: 46, y: 300 },
  { role: 'DF', x: 270, y: 150 },
  { role: 'DF', x: 270, y: 450 },
  { role: 'FW', x: 590, y: 205 },
  { role: 'FW', x: 590, y: 395 },
];

export const PHYSICS = {
  playerBaseSpeed: 218,
  sprintMultiplier: 1.45,
  tiredMultiplier: 0.72,
  sprintDrainPerSecond: 30,
  staminaRegenPerSecond: 15,
  minStaminaToSprint: 14,
  ballFrictionPerSecond: 0.55,
  ballMaxSpeed: 780,
  ballBounceRestitution: 0.62,
  passSpeed: 440,
  shootSpeed: 660,
  shotRiseSpeed: 170,
  shotGravity: 950,
  dribbleRadius: 20,
  tackleRadius: 22,
  tackleCooldownSeconds: 0.9,
};

export const CROWD_COUNT = 640;

// Semangat: the momentum system that makes Liga Kampung more than kick-and-chase.
// Complete a pass (+8), win a tackle (+12), test the keeper (+5) and the crowd
// lifts your team; concede (-15) and it drains. At 100 the team plays 12 seconds
// of Semangat Penuh: faster, harder shots, stamina drains half as fast.
export const MOMENTUM = {
  pass: 8,
  tackle: 12,
  shotOnTarget: 5,
  conceded: -15,
  decayPerSecond: 0.8,
  full: 100,
  boostSeconds: 12,
  boostSpeed: 1.12,
  boostShot: 1.15,
  afterBoost: 60,
};

// The last 30 seconds are the golden minute: every goal counts double, and the
// scoreboard says so. It turns a quiet ending into a frantic one.
export const GOLDEN_MINUTE_SECONDS = 30;
export const GOLDEN_MINUTE_MULTIPLIER = 2;

// Original hoardings around the pitch: warungs and workshops, never real brands.
export const AD_BOARDS = [
  'ES TEH MANIS',
  'WARUNG BU HAJI',
  'BENGKEL JAYA',
  'LIGA KAMPUNG',
  'KAMPUNG CUP',
  'SATE AYAM PAK DE',
  'TOKO KELONTONG',
  'GORENGAN MAS BRO',
];

// Night-match palette: floodlit pitch under a dark sky, warm crowd colours.
export const NIGHT = {
  skyTop: '#0b1030',
  skyBottom: '#1d2b52',
  stand: '#101b2e',
  standEdge: '#233453',
  floodlight: '#fff6cf',
  adBoard: '#f4ead2',
  adInk: '#22304a',
};

export const CROWD_SHIRT_COLOURS = [
  '#e23b3b',
  '#2f7fe0',
  '#f2c14e',
  '#f5f0e6',
  '#57b26a',
  '#ef8354',
  '#c86dd7',
  '#e8e8e8',
];

// First names for the ten players, shown for whoever you control.
export const PLAYER_NAMES = [
  ['Rian', 'Budi', 'Agus', 'Slamet', 'Joko'],
  ['Fajar', 'Dedi', 'Rizky', 'Andi', 'Bambang'],
];

/** Deterministic random source (mulberry32) so a seed always replays one match. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a value into a range. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
