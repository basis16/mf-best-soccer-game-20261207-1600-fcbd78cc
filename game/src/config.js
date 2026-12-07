// Greenfield Derby — pitch, teams and tuning constants.
// All dimensions are in pitch units (1 unit = 1 pixel at the base scale).

export const PITCH = {
  width: 960,
  height: 600,
  margin: 46,          // grass apron around the touchlines (crowd sits beyond it)
  goalDepth: 26,
  goalWidth: 170,
  centreSpot: { x: 480, y: 300 },
};

export const MATCH = {
  durationSeconds: 120,   // one half, 2:00 on the clock
  goalPauseSeconds: 2.6,  // celebration freeze after a goal
  kickoffPauseSeconds: 1.2,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Herons',
    short: 'HER',
    kit: '#0fb5a6',        // teal shirts
    kitDark: '#0a7d74',
    shorts: '#ffffff',
    socks: '#0fb5a6',
    attackX: 1,            // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#f2542d',        // ember orange shirts
    kitDark: '#b23a1d',
    shorts: '#1c2733',
    socks: '#f2542d',
    attackX: -1,           // attacks the left-hand goal
  },
};

// Formation slots (x, y) as fractions of the pitch, for the team
// attacking to the right; the away team mirrors them.
export const FORMATION = [
  { role: 'GK', x: 0.06, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.22 },
  { role: 'DF', x: 0.24, y: 0.78 },
  { role: 'MF', x: 0.46, y: 0.38 },
  { role: 'FW', x: 0.62, y: 0.62 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 238,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26,      // stamina per second while sprinting
  staminaRegen: 13,      // per second while not sprinting
  tiredBelow: 25,        // below this, sprint is refused
  tackleRadius: 30,
  tackleCooldown: 0.9,
};

export const BALL = {
  radius: 7,
  friction: 0.92,        // velocity kept per second (rolling)
  airFriction: 0.55,
  maxShotSpeed: 640,
  passSpeed: 380,
  dribbleSpeed: 210,
  gravity: 900,          // pulls a lofted ball back down (z axis)
};

// Seeded random so screenshot presets are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
