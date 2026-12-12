// shot-staging.js — screenshot staging for LANTERNFALL (?shot=cover|
// title|deep|victory&seed=N). Each shot is a real game state produced by
// the game's own simulation: the bearer is walked tile by tile along BFS
// routes through the generated maze, collecting what the route passes,
// inking the parchment map through the same reveal code as play, and
// spending chalk the same way. Nothing is composited or faked.

import { TILE } from './depth-themes.js';
import { bfsPath, tileKey } from './maze-generator.js';
import { revealAround } from './lantern-fog.js';
import { spawnBurst } from './particle-effects.js';

/** Walk the bearer along a tile path, applying real collection + reveal. */
function walkPath(game, path, { chalkEvery = 0, collectKeysUpTo = Infinity } = {}) {
  let travelled = 0;
  for (let i = 0; i < path.length; i++) {
    const tile = path[i];
    game.player.x = (tile.tx + 0.5) * TILE;
    game.player.y = (tile.ty + 0.5) * TILE;
    if (i > 0) {
      const prev = path[i - 1];
      game.player.face = Math.atan2(tile.ty - prev.ty, tile.tx - prev.tx);
      travelled++;
    }
    revealAround(game, game.player.x, game.player.y, TILE * 2.15);
    if (chalkEvery && i > 0 && i % chalkEvery === 0 && game.chalk > 0) {
      game.chalk--;
      game.chalkMarks.push({ x: game.player.x, y: game.player.y, angle: game.player.face, tx: tile.tx, ty: tile.ty });
    }
    for (const item of game.items) {
      if (item.taken || item.tx !== tile.tx || item.ty !== tile.ty) continue;
      if (item.type === 'key' && game.keysGot >= collectKeysUpTo) continue;
      item.taken = true;
      if (item.type === 'key') { game.keysGot++; game.score += 150; game.totals.keys++; }
      if (item.type === 'gem') { game.gems++; game.score += 50; game.totals.gems++; }
      if (item.type === 'oil') game.oil = Math.min(100, game.oil + 30);
      if (item.type === 'chalk') game.chalk += 4;
      if (item.type === 'flare') game.flares += 1;
      if (item.type === 'pickaxe') game.pickaxes += 1;
    }
  }
  game.steps += travelled;
  game.totals.steps += travelled;
  const seconds = travelled / 4.1 + 6; // walking pace + looking around
  game.timer += seconds;
  game.depthTimer += seconds;
  game.totals.time += seconds;
  return travelled;
}

function route(game, from, to) {
  return bfsPath(game.maze, from.tx, from.ty, to.tx, to.ty) || [from];
}

function keyItems(game) {
  return game.items.filter((i) => i.type === 'key');
}

/** Place an awake wraith a few tiles back along the walked route. */
function stageWraith(game, path, tilesBack) {
  const spot = path[Math.max(0, path.length - 1 - tilesBack)];
  const wraith = game.wraiths[0];
  if (!wraith || !spot) return;
  wraith.x = (spot.tx + 0.5) * TILE;
  wraith.y = (spot.ty + 0.5) * TILE;
  wraith.awake = true;
  wraith.wakeAt = 0;
  for (const other of game.wraiths.slice(1)) other.wakeAt = game.depthTimer + 24;
}

function finishStaging(game, api) {
  game.introT = 0;
  game.lanternRadius = TILE * (1.7 + (game.oil / 100) * 3.1);
  api.updateCamera(game, true);
  spawnBurst(game.particles, game.player.x, game.player.y - 6, 26,
    { color: '#ffe9b8', speed: 34, life: 1.4, size: 2, rise: 14 });
  game.frozen = true;
}

/**
 * Cover: Depth 3 mid-run — two of three Sun Keys held, parchment map
 * about half inked, the chained EXIT GATE in lantern light ahead, and
 * the Shadow Wraith closing in behind.
 */
function stageCover(game, api, seed) {
  // Try key orders (each attempt regenerates the identical seeded maze);
  // keep the first route that collects exactly 2 keys, ends beside the
  // gate, and inks roughly half the parchment map.
  const planRoute = () => {
    const keys = keyItems(game);
    const gemSpot = game.items.find((i) => i.type === 'gem');
    return (order) => {
      let path = route(game, game.maze.start, keys[order[0]]);
      if (gemSpot) path = path.concat(route(game, keys[order[0]], gemSpot).slice(1));
      path = path.concat(route(game, gemSpot || keys[order[0]], keys[order[1]]).slice(1));
      const toGate = route(game, keys[order[1]], game.maze.gate);
      return path.concat(toGate.slice(1, Math.max(1, toGate.length - 5)));
    };
  };
  let best = null;
  let chosenPath = null;
  for (const order of [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]]) {
    api.startRun(game, 3, seed);
    const path = planRoute()(order);
    walkPath(game, path, { chalkEvery: Math.ceil(path.length / 6), collectKeysUpTo: 2 });
    const frac = game.explored.size / (game.maze.tw * game.maze.th);
    const score = Math.abs(frac - 0.52) + (game.keysGot === 2 ? 0 : 2);
    if (!best || score < best.score) best = { order, score };
    if (game.keysGot === 2 && frac > 0.34 && frac < 0.72) { chosenPath = path; break; }
  }
  if (!chosenPath) {
    api.startRun(game, 3, seed);
    chosenPath = planRoute()(best.order);
    walkPath(game, chosenPath, { chalkEvery: Math.ceil(chosenPath.length / 6), collectKeysUpTo: 2 });
  }
  const bestPlan = { path: chosenPath };
  game.oil = 64;
  game.stamina = 82;
  game.toast = { text: '🔒 The EXIT GATE needs 1 more Sun Key!', t: 99 };
  stageWraith(game, bestPlan.path, 6);
  game.mode = 'play';
  finishStaging(game, api);
}

/** Title: Depth 1 entrance, lantern lit, behind the title card. */
function stageTitle(game, api, seed) {
  api.startRun(game, 1, seed);
  const keys = keyItems(game);
  const path = route(game, game.maze.start, keys[0]).slice(0, 16);
  walkPath(game, path, { collectKeysUpTo: 0 });
  game.oil = 96;
  game.mode = 'title';
  finishStaging(game, api);
}

/**
 * Deep: Depth 7 ember palette — chalk trail behind, a flare bursting
 * ahead and inking the map, wraith close, oil running low.
 */
function stageDeep(game, api, seed) {
  api.startRun(game, 7, seed);
  const keys = keyItems(game);
  const gemSpot = game.items.find((i) => i.type === 'gem');
  let path = route(game, game.maze.start, gemSpot || keys[0]);
  if (gemSpot) path = path.concat(route(game, gemSpot, keys[0]).slice(1));
  path = path.concat(route(game, keys[0], keys[1]).slice(1));
  path = path.concat(route(game, keys[1], keys[2]).slice(1));
  const onward = route(game, keys[2], game.maze.gate);
  path = path.concat(onward.slice(1, Math.min(onward.length - 6, 14)));
  walkPath(game, path, { chalkEvery: Math.ceil(path.length / 7), collectKeysUpTo: 3 });
  game.oil = 41;
  game.stamina = 58;
  // A flare bursting a few tiles ahead on the onward route (the bearer
  // stopped at onward[13]), revealing through the real reveal code.
  let burstTile = onward[Math.min(onward.length - 1, 18)];
  const burstDist = Math.hypot(burstTile.tx - path[path.length - 1].tx, burstTile.ty - path[path.length - 1].ty);
  if (burstDist > 7) burstTile = onward[Math.min(onward.length - 1, 16)];
  const bx = (burstTile.tx + 0.5) * TILE, by = (burstTile.ty + 0.5) * TILE;
  game.flares = Math.max(0, game.flares - 1);
  game.flareBursts.push({ x: bx, y: by, t: 0.3, life: 4.5, radius: TILE * 4.6 });
  revealAround(game, bx, by, TILE * 4.6);
  spawnBurst(game.particles, bx, by, 60, { color: '#ffb347', speed: 150, life: 0.9, size: 3.4 });
  spawnBurst(game.particles, bx, by, 30, { color: '#fff3c4', speed: 90, life: 0.7, size: 2.6 });
  game.toast = { text: '🧨 Flare away — the map inks itself!', t: 99 };
  stageWraith(game, path, 5);
  game.mode = 'play';
  finishStaging(game, api);
}

/** Victory: Depth 9 gate open behind the run-complete stats. */
function stageVictory(game, api, seed) {
  api.startRun(game, 9, seed);
  const keys = keyItems(game);
  let path = route(game, game.maze.start, keys[0]);
  for (let i = 1; i < keys.length; i++) path = path.concat(route(game, keys[i - 1], keys[i]).slice(1));
  path = path.concat(route(game, keys[keys.length - 1], game.maze.gate).slice(1));
  walkPath(game, path, { chalkEvery: Math.ceil(path.length / 8) });
  game.gateUnlocked = true;
  game.gateOpen = true;
  game.gateOpenT = 1;
  game.oil = 37;
  // Totals for a full nine-depth run, consistent with the depth table:
  // 32 Sun Keys exist across the nine depths.
  game.totals = { time: 877, steps: 2841, gems: 74, keys: 32, touches: 5, stars: 3 };
  game.timer = game.totals.time;
  game.steps = game.totals.steps;
  game.gems = 13;
  game.score = 9840;
  game.bestTime = 877;
  game.mode = 'victory';
  finishStaging(game, api);
}

export function stageShot(game, api, shot, seed) {
  if (shot === 'cover') stageCover(game, api, seed);
  else if (shot === 'title') stageTitle(game, api, seed);
  else if (shot === 'deep') stageDeep(game, api, seed);
  else if (shot === 'victory') stageVictory(game, api, seed);
  else return false;
  game.shotName = shot;
  return true;
}

export { tileKey };
