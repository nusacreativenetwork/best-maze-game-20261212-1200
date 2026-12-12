// lantern-bearer.js — the player: smooth continuous movement with wall
// sliding, sprint stamina, lantern oil, and the step counter. Movement
// answers at once (short acceleration ramp), corners forgive, and the
// lantern swing + walk bob are derived from real velocity.

import { TILE } from './depth-themes.js';
import { isWall } from './maze-generator.js';

export const PLAYER_RADIUS = 13;
const WALK_SPEED = 178;   // px/s
const SPRINT_SPEED = 268;

export function createBearer(startTile) {
  return {
    x: (startTile.tx + 0.5) * TILE,
    y: (startTile.ty + 0.5) * TILE,
    vx: 0, vy: 0,
    face: -Math.PI / 2,      // facing angle, for chalk arrows / pickaxe
    walkPhase: 0,
    moving: false,
    sprinting: false,
    hurtT: 0,                // red flash / knockback timer
    stepAcc: 0,              // px travelled since the last counted step
    footstepAcc: 0,
  };
}

/** Circle-vs-tile collision test at a candidate centre. */
export function collides(maze, x, y, r = PLAYER_RADIUS) {
  const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!isWall(maze, tx, ty)) continue;
      const nx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
      const ny = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
  }
  return false;
}

/**
 * Advance the bearer one tick. input: {x, y} unit-ish direction, sprint bool.
 * Returns { steps, footstep } — steps counted this tick (one per tile of
 * travel) and whether a footstep sound is due.
 */
export function updateBearer(game, input, dt) {
  const p = game.player;
  const wantSprint = input.sprint && game.stamina > 1 && (input.x || input.y);
  p.sprinting = !!wantSprint;
  if (p.sprinting) game.stamina = Math.max(0, game.stamina - 26 * dt);
  else game.stamina = Math.min(100, game.stamina + (input.x || input.y ? 13 : 20) * dt);

  const speed = (p.sprinting ? SPRINT_SPEED : WALK_SPEED) * (game.oil <= 0 ? 0.55 : 1);
  const len = Math.hypot(input.x, input.y) || 1;
  const tx = (input.x / len) * speed * (input.x || input.y ? 1 : 0);
  const ty = (input.y / len) * speed * (input.x || input.y ? 1 : 0);
  const blend = Math.min(1, dt * 14); // snappy but not teleporty
  p.vx += (tx - p.vx) * blend;
  p.vy += (ty - p.vy) * blend;

  // Axis-separated moves give wall sliding for free.
  const beforeX = p.x, beforeY = p.y;
  if (!collides(game.maze, p.x + p.vx * dt, p.y)) p.x += p.vx * dt;
  else p.vx *= 0.25;
  if (!collides(game.maze, p.x, p.y + p.vy * dt)) p.y += p.vy * dt;
  else p.vy *= 0.25;

  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  p.moving = moved > 0.4;
  if (p.moving) {
    p.face = Math.atan2(p.vy, p.vx);
    p.walkPhase += moved * 0.055;
  }
  if (p.hurtT > 0) p.hurtT -= dt;

  p.stepAcc += moved;
  p.footstepAcc += moved;
  let steps = 0;
  while (p.stepAcc >= TILE) { p.stepAcc -= TILE; steps++; }
  const footstep = p.footstepAcc >= 30;
  if (footstep) p.footstepAcc = 0;
  return { steps, footstep, moved };
}

/** Knock the bearer away from a point (wraith touch, spike sting). */
export function knockBack(game, fromX, fromY, force = 150) {
  const p = game.player;
  const dx = p.x - fromX, dy = p.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  p.vx = (dx / len) * force;
  p.vy = (dy / len) * force;
  p.hurtT = 0.45;
}
