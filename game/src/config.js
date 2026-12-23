// Storm Surge GP — game constants: world size, track shape, karts, items.
// Everything the other modules need to agree on lives here and nowhere else.

export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 1280, height: 800 };
export const TRACK_HALF_WIDTH = 62;
export const TOTAL_LAPS = 3;
export const KART_COUNT = 8;
export const ITEM_BOX_COUNT = 12;
export const ITEM_KINDS = ['BOOST', 'SHELL', 'OIL', 'SHIELD'];
export const STEP = 1 / 60;

// The track's control points, clockwise from the start straight (bottom).
// A closed Catmull-Rom spline through these makes the racing line.
export const TRACK_POINTS = [
  [500, 1250], [900, 1300], [1400, 1300], [1900, 1280],
  [2150, 1150], [2220, 900], [2150, 650],
  [2050, 420], [1750, 300], [1400, 260],
  [1100, 300], [850, 420], [600, 380],
  [380, 600], [330, 900], [420, 1150],
];

// Flood shortcut: a causeway across the infield lake. Entry and exit are
// fractions of a lap along the main line; the gate opens only at full storm.
export const SHORTCUT = {
  entryProgress: 0.30,
  exitProgress: 0.52,
  openSeconds: 20,
};

// Boost pads: fractions of a lap. A pad only fires while the kart drifts over it.
export const BOOST_PADS = [0.08, 0.22, 0.44, 0.68, 0.86];

// Item boxes: fractions of a lap, spread around the track.
export const ITEM_BOX_SPOTS = [0.05, 0.14, 0.21, 0.28, 0.36, 0.43, 0.50, 0.58, 0.65, 0.73, 0.81, 0.93];

// The eight drivers. The player is JUNO KESTREL, kart 0, orange.
export const DRIVERS = [
  { name: 'JUNO KESTREL', kart: 'EMBER FOX', color: '#ff7a1a', dark: '#b34d00', skill: 1.0 },
  { name: 'PAK KARSO', kart: 'MONSOON OX', color: '#2fb3ff', dark: '#0d6fb0', skill: 0.97 },
  { name: 'MARA VOSS', kart: 'NIGHT HERON', color: '#e33e6e', dark: '#a11e46', skill: 0.96 },
  { name: 'DEX ARRIAGA', kart: 'DUST COMET', color: '#ffd23e', dark: '#b89300', skill: 0.95 },
  { name: 'SABLE ROOK', kart: 'THUNDER MOTH', color: '#9b6bff', dark: '#5f2fd1', skill: 0.94 },
  { name: 'IVY QUILL', kart: 'RAIN LARK', color: '#37d67a', dark: '#147a3c', skill: 0.93 },
  { name: 'BARNABY FOGG', kart: 'MUD BADGER', color: '#ff5a4e', dark: '#b01f14', skill: 0.92 },
  { name: 'LUMEN OKAFOR', kart: 'STORM WREN', color: '#3ee6d8', dark: '#0f8f86', skill: 0.91 },
];

// Juno's one line, shown on the left panel during the race.
export const JUNO_LINE = 'Rain makes the shortcut mine — drift, don\u2019t brake!';

// Scoring: what each feat is worth, shown on the checklist.
export const SCORE = {
  passRival: 100,
  itemPickup: 50,
  driftSecond: 40,
  shortcut: 500,
  lapComplete: 200,
  win: 1000,
  second: 600,
  third: 400,
};

// Deterministic random numbers: every seeded run of the game looks the same.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function distance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}
