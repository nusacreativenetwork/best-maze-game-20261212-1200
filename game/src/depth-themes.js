// depth-themes.js — the nine depths of LANTERNFALL: size, difficulty,
// tool allowances and the three palette bands (indigo night, flooded
// teal, ember deep). One table drives generation, HUD and rendering.

export const TILE = 40; // world pixels per maze tile
export const VIEW_W = 1280;
export const VIEW_H = 720;
// Playfield (the maze camera) and the parchment panel beside it.
export const PLAY = { x: 16, y: 78, w: 936, h: 552 };
export const PANEL = { x: 964, y: 78, w: 300, h: 552 };

const INDIGO = {
  name: 'Indigo Night',
  floorA: '#2b3358', floorB: '#252c4e', floorLine: '#1a2040',
  wallTop: '#5a6396', wallFace: '#454e7d', wallDark: '#313a63', mortar: '#232a4e',
  moss: '#3f7d5a', accent: '#ffd166', fog: '5,7,24',
};
const TEAL = {
  name: 'Flooded Teal',
  floorA: '#173f45', floorB: '#14363d', floorLine: '#0d2a30',
  wallTop: '#3d7a80', wallFace: '#2f6168', wallDark: '#21484f', mortar: '#17363c',
  moss: '#4fae7d', accent: '#ffe08a', fog: '3,18,22',
};
const EMBER = {
  name: 'Ember Deep',
  floorA: '#452a33', floorB: '#3c242d', floorLine: '#2a181f',
  wallTop: '#8a5a52', wallFace: '#6e453f', wallDark: '#4f302c', mortar: '#38211e',
  moss: '#b06a3b', accent: '#ffcf5c', fog: '20,6,8',
};

// cols/rows are maze cells; the tile grid is (2*cols+1) x (2*rows+1).
export const DEPTHS = [
  { cols: 11, rows: 8,  keys: 2, braid: 0.10, gems: 6,  oilFlasks: 3, spikes: 0,  cracked: 2, wraiths: 1, wraithSpeed: 62,  grace: 55, oilDrain: 0.55, chalk: 8,  flares: 2, pickaxes: 1, theme: INDIGO, title: 'The Sunken Stair' },
  { cols: 13, rows: 9,  keys: 3, braid: 0.14, gems: 8,  oilFlasks: 3, spikes: 4,  cracked: 3, wraiths: 1, wraithSpeed: 70,  grace: 45, oilDrain: 0.60, chalk: 8,  flares: 3, pickaxes: 1, theme: INDIGO, title: 'Hall of Cold Bells' },
  { cols: 14, rows: 10, keys: 3, braid: 0.16, gems: 9,  oilFlasks: 4, spikes: 6,  cracked: 4, wraiths: 1, wraithSpeed: 78,  grace: 40, oilDrain: 0.65, chalk: 10, flares: 3, pickaxes: 2, theme: INDIGO, title: 'The Moth Gallery' },
  { cols: 16, rows: 11, keys: 3, braid: 0.18, gems: 10, oilFlasks: 4, spikes: 8,  cracked: 4, wraiths: 1, wraithSpeed: 86,  grace: 36, oilDrain: 0.70, chalk: 10, flares: 4, pickaxes: 2, theme: TEAL,   title: 'Flooded Cloister' },
  { cols: 17, rows: 12, keys: 4, braid: 0.20, gems: 11, oilFlasks: 5, spikes: 10, cracked: 5, wraiths: 1, wraithSpeed: 94,  grace: 32, oilDrain: 0.75, chalk: 12, flares: 4, pickaxes: 2, theme: TEAL,   title: 'The Drowned Library' },
  { cols: 19, rows: 13, keys: 4, braid: 0.22, gems: 12, oilFlasks: 5, spikes: 12, cracked: 6, wraiths: 2, wraithSpeed: 96,  grace: 30, oilDrain: 0.80, chalk: 12, flares: 5, pickaxes: 3, theme: TEAL,   title: 'Cistern of Echoes' },
  { cols: 20, rows: 14, keys: 4, braid: 0.24, gems: 13, oilFlasks: 6, spikes: 14, cracked: 6, wraiths: 2, wraithSpeed: 104, grace: 26, oilDrain: 0.85, chalk: 14, flares: 5, pickaxes: 3, theme: EMBER,  title: 'The Ember Vaults' },
  { cols: 22, rows: 15, keys: 4, braid: 0.26, gems: 14, oilFlasks: 6, spikes: 16, cracked: 7, wraiths: 2, wraithSpeed: 112, grace: 22, oilDrain: 0.90, chalk: 14, flares: 6, pickaxes: 3, theme: EMBER,  title: 'Forge of the Ninth Bell' },
  { cols: 24, rows: 16, keys: 5, braid: 0.28, gems: 16, oilFlasks: 7, spikes: 18, cracked: 8, wraiths: 2, wraithSpeed: 120, grace: 18, oilDrain: 0.95, chalk: 16, flares: 6, pickaxes: 4, theme: EMBER,  title: 'Gate of the Last Lantern' },
];

export function depthConfig(depth) {
  return DEPTHS[Math.min(DEPTHS.length, Math.max(1, depth)) - 1];
}
