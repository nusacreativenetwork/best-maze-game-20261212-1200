// shadow-wraith.js — the thing that hunts the lantern. After a grace
// period each depth's wraiths wake at the far side of the maze and
// pathfind (BFS over floor tiles) toward the bearer, repathing as the
// bearer moves. A touch drinks lantern oil and knocks the bearer back;
// sprinting and shortcut loops are how you shake it.

import { TILE } from './depth-themes.js';
import { bfsPath } from './maze-generator.js';

export function createWraith(tile, speed, wakeAt) {
  return {
    x: (tile.tx + 0.5) * TILE,
    y: (tile.ty + 0.5) * TILE,
    speed,
    wakeAt,          // depth-timer second when it starts hunting
    awake: false,
    path: [],
    repathT: 0,
    phase: Math.random() * Math.PI * 2,
    touchCooldown: 0,
    warned: false,
  };
}

/** Farthest floor tiles from the start: wraith spawn points. */
export function wraithSpawnTiles(maze, distField, count) {
  const spots = [];
  for (let ty = 1; ty < maze.th - 1; ty += 2)
    for (let tx = 1; tx < maze.tw - 1; tx += 2)
      spots.push({ tx, ty, d: distField[ty * maze.tw + tx] });
  spots.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const s of spots) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => Math.abs(c.tx - s.tx) + Math.abs(c.ty - s.ty) < 10)) continue;
    chosen.push(s);
  }
  return chosen;
}

/**
 * Advance all wraiths. Returns events: { woke, touched } so main can play
 * sounds, drain oil and shake the screen.
 */
export function updateWraiths(game, dt) {
  const events = { woke: false, touched: null };
  const p = game.player;
  const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
  for (const w of game.wraiths) {
    w.phase += dt * 2.2;
    if (w.touchCooldown > 0) w.touchCooldown -= dt;
    if (!w.awake) {
      if (game.depthTimer >= w.wakeAt) { w.awake = true; events.woke = true; }
      else continue;
    }
    w.repathT -= dt;
    if (w.repathT <= 0) {
      w.repathT = 0.45;
      const path = bfsPath(game.maze, Math.floor(w.x / TILE), Math.floor(w.y / TILE), ptx, pty);
      if (path) w.path = path.slice(1);
    }
    // Follow tile centres; the last leg homes straight onto the bearer.
    let tx = p.x, ty = p.y;
    if (w.path.length > 1) {
      tx = (w.path[0].tx + 0.5) * TILE;
      ty = (w.path[0].ty + 0.5) * TILE;
      if (Math.hypot(tx - w.x, ty - w.y) < 6) w.path.shift();
    }
    const dx = tx - w.x, dy = ty - w.y;
    const len = Math.hypot(dx, dy) || 1;
    // It slows a touch in bright lantern light: nerve, not mercy.
    const inLight = Math.hypot(p.x - w.x, p.y - w.y) < game.lanternRadius * 0.8;
    const speed = w.speed * (inLight ? 0.82 : 1);
    w.x += (dx / len) * speed * dt;
    w.y += (dy / len) * speed * dt;

    if (Math.hypot(p.x - w.x, p.y - w.y) < 26 && w.touchCooldown <= 0) {
      w.touchCooldown = 1.6;
      events.touched = w;
    }
  }
  return events;
}

/** Nearest awake wraith distance in px (Infinity when none hunt yet). */
export function nearestWraithDistance(game) {
  let best = Infinity;
  for (const w of game.wraiths) {
    if (!w.awake) continue;
    best = Math.min(best, Math.hypot(game.player.x - w.x, game.player.y - w.y));
  }
  return best;
}
