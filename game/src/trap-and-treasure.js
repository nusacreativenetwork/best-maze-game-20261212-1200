// trap-and-treasure.js — placement of everything worth finding or fearing
// inside a generated maze: Sun Keys (far apart, so the whole map matters),
// gems and oil flasks in dead ends (a wrong turn can still pay), chalk /
// flare / pickaxe refills, spike traps on corridors, cracked walls the
// pickaxe can shortcut through, and wall torches for light pools.

import { WALL, FLOOR, tileKey, bfsDistances, isWall } from './maze-generator.js';

/**
 * Fill a maze for one depth. Mutates nothing in the maze except returning
 * sets the game keeps beside it: { items, spikes, cracked, torches }.
 * items: { type: 'key'|'gem'|'oil'|'chalk'|'flare'|'pickaxe', tx, ty, taken }
 */
export function placeContents(maze, cfg, rng) {
  const dist = bfsDistances(maze, maze.start.tx, maze.start.ty);
  const distAt = (tx, ty) => dist[ty * maze.tw + tx];
  const used = new Set([tileKey(maze.start.tx, maze.start.ty), tileKey(maze.gate.tx, maze.gate.ty)]);
  const items = [];

  const cells = [];
  for (let cy = 0; cy < maze.rows; cy++)
    for (let cx = 0; cx < maze.cols; cx++)
      cells.push({ tx: cx * 2 + 1, ty: cy * 2 + 1, d: distAt(cx * 2 + 1, cy * 2 + 1) });

  const claim = (type, spot) => {
    used.add(tileKey(spot.tx, spot.ty));
    items.push({ type, tx: spot.tx, ty: spot.ty, taken: false, phase: rng.range(0, Math.PI * 2) });
  };

  // Sun Keys: greedily far from the start AND from each other.
  const keySpots = [];
  for (let i = 0; i < cfg.keys; i++) {
    let best = null, bestScore = -1;
    for (const c of cells) {
      if (used.has(tileKey(c.tx, c.ty)) || c.d < 8) continue;
      const spread = keySpots.length
        ? Math.min(...keySpots.map((k) => Math.abs(k.tx - c.tx) + Math.abs(k.ty - c.ty)))
        : 20;
      const score = c.d + spread * 1.6 + rng.range(0, 6);
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (best) { keySpots.push(best); claim('key', best); }
  }

  // Dead ends first for treasure: exploring a wrong turn should pay a little.
  const deadEnds = rng.shuffle([...maze.deadEnds]).filter((s) => !used.has(tileKey(s.tx, s.ty)));
  const openCells = rng.shuffle(cells.filter((c) => c.d > 4 && !used.has(tileKey(c.tx, c.ty))));
  const takeSpot = () => {
    while (deadEnds.length && used.has(tileKey(deadEnds[0].tx, deadEnds[0].ty))) deadEnds.shift();
    if (deadEnds.length) return deadEnds.shift();
    while (openCells.length && used.has(tileKey(openCells[0].tx, openCells[0].ty))) openCells.shift();
    return openCells.shift() || null;
  };
  const scatter = (type, count) => {
    for (let i = 0; i < count; i++) { const s = takeSpot(); if (s) claim(type, s); }
  };
  scatter('gem', cfg.gems);
  scatter('oil', cfg.oilFlasks);
  scatter('chalk', 2);
  scatter('flare', 2);
  scatter('pickaxe', 1);

  // Spike traps: corridor tiles (not cells, not near the start).
  const spikes = new Set();
  const corridors = [];
  for (let ty = 1; ty < maze.th - 1; ty++)
    for (let tx = 1; tx < maze.tw - 1; tx++)
      if (!isWall(maze, tx, ty) && distAt(tx, ty) > 14 && !used.has(tileKey(tx, ty)))
        corridors.push({ tx, ty });
  rng.shuffle(corridors);
  for (const c of corridors.slice(0, cfg.spikes)) spikes.add(tileKey(c.tx, c.ty));

  // Cracked walls: interior wall tiles with floor on two opposite sides,
  // so breaking one truly opens a shortcut.
  const cracked = new Set();
  const candidates = [];
  for (let ty = 1; ty < maze.th - 1; ty++) {
    for (let tx = 1; tx < maze.tw - 1; tx++) {
      if (maze.tiles[ty * maze.tw + tx] !== WALL) continue;
      const horiz = !isWall(maze, tx - 1, ty) && !isWall(maze, tx + 1, ty);
      const vert = !isWall(maze, tx, ty - 1) && !isWall(maze, tx, ty + 1);
      if (horiz !== vert) candidates.push({ tx, ty });
    }
  }
  rng.shuffle(candidates);
  for (const c of candidates.slice(0, cfg.cracked)) cracked.add(tileKey(c.tx, c.ty));

  // Torches: wall tiles facing a floor tile, spaced apart.
  const torches = [];
  const torchSpots = rng.shuffle([...candidates]);
  for (const c of torchSpots) {
    if (torches.length >= 14) break;
    if (cracked.has(tileKey(c.tx, c.ty))) continue;
    if (torches.some((t) => Math.abs(t.tx - c.tx) + Math.abs(t.ty - c.ty) < 7)) continue;
    torches.push({ tx: c.tx, ty: c.ty, phase: rng.range(0, Math.PI * 2) });
  }

  return { items, spikes, cracked, torches };
}

export { FLOOR };
