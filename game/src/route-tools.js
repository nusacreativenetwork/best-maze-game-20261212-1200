// route-tools.js — the tools that change the route: chalk marks (a
// breadcrumb trail you draw yourself), flares (thrown toward the mouse,
// bursting light that inks a whole area onto the map), and pickaxe
// charges (break a cracked wall, open a shortcut that was not there).

import { TILE } from './depth-themes.js';
import { FLOOR, tileKey, isWall } from './maze-generator.js';

/** Drop a chalk arrow at the bearer's feet, pointing the way they face. */
export function dropChalkMark(game) {
  if (game.chalk <= 0) return false;
  game.chalk--;
  game.chalkMarks.push({
    x: game.player.x, y: game.player.y, angle: game.player.face,
    tx: Math.floor(game.player.x / TILE), ty: Math.floor(game.player.y / TILE),
  });
  return true;
}

/** Throw a flare toward a world point (the mouse). It arcs, then bursts. */
export function throwFlare(game, targetX, targetY) {
  if (game.flares <= 0) return false;
  game.flares--;
  const p = game.player;
  const dx = targetX - p.x, dy = targetY - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const reach = Math.min(len, TILE * 6.5);
  game.flareShots.push({
    x: p.x, y: p.y,
    vx: (dx / len) * 430, vy: (dy / len) * 430,
    travel: reach, flown: 0, t: 0,
  });
  return true;
}

/**
 * Advance flare projectiles and bursts. A burst reveals its radius on the
 * parchment map (via game.revealAt) and lingers as a light source.
 * Returns true on the tick a flare bursts (for the whoosh-pop sound).
 */
export function updateFlares(game, dt) {
  let burst = false;
  for (const f of game.flareShots) {
    const step = Math.hypot(f.vx, f.vy) * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.flown += step;
    f.t += dt;
    const hitWall = isWall(game.maze, Math.floor(f.x / TILE), Math.floor(f.y / TILE));
    if (hitWall || f.flown >= f.travel) {
      f.done = true;
      burst = true;
      game.flareBursts.push({ x: f.x, y: f.y, t: 0, life: 4.5, radius: TILE * 4.6 });
      game.revealAt(f.x, f.y, TILE * 4.6);
      game.score += 15;
    }
  }
  game.flareShots = game.flareShots.filter((f) => !f.done);
  for (const b of game.flareBursts) b.t += dt;
  game.flareBursts = game.flareBursts.filter((b) => b.t < b.life);
  return burst;
}

/**
 * Swing the pickaxe: break the nearest cracked wall within reach in the
 * facing half-plane. Returns the broken tile or null (no charge spent).
 */
export function swingPickaxe(game) {
  if (game.pickaxes <= 0) return null;
  const p = game.player;
  const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
  let best = null, bestScore = Infinity;
  for (let ty = pty - 1; ty <= pty + 1; ty++) {
    for (let tx = ptx - 1; tx <= ptx + 1; tx++) {
      if (!game.cracked.has(tileKey(tx, ty))) continue;
      const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
      const dist = Math.hypot(cx - p.x, cy - p.y);
      if (dist > TILE * 1.35) continue;
      const facingDot = Math.cos(Math.atan2(cy - p.y, cx - p.x) - p.face);
      const score = dist - facingDot * 18;
      if (score < bestScore) { bestScore = score; best = { tx, ty, x: cx, y: cy }; }
    }
  }
  if (!best) return null;
  game.pickaxes--;
  game.cracked.delete(tileKey(best.tx, best.ty));
  game.maze.tiles[best.ty * game.maze.tw + best.tx] = FLOOR;
  game.explored.add(tileKey(best.tx, best.ty));
  game.score += 40;
  return best;
}
