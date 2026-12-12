// main.js — LANTERNFALL: Maze of the Nine Gates.
// Wires the modules together: run/depth state machine, the frame loop,
// item collection, oil pressure, gate unlocking, scoring and screens.
// The maze, fog, minimap, wraith, tools, art and audio each live in
// their own file; this one only orchestrates.

import { TILE, VIEW_W, VIEW_H, PLAY, depthConfig } from './depth-themes.js';
import { makeRandom, hashSeed } from './seeded-random.js';
import { generateMaze, bfsDistances, bfsPath, tileKey } from './maze-generator.js';
import { placeContents } from './trap-and-treasure.js';
import { createBearer, updateBearer, knockBack } from './lantern-bearer.js';
import { createWraith, wraithSpawnTiles, updateWraiths, nearestWraithDistance } from './shadow-wraith.js';
import { dropChalkMark, throwFlare, updateFlares, swingPickaxe } from './route-tools.js';
import { createParticles, spawnBurst, spawnDust, updateParticles, drawParticles } from './particle-effects.js';
import { drawWorld } from './stone-renderer.js';
import { lanternRadiusFor, revealAround, drawLanternFog } from './lantern-fog.js';
import { drawParchmentMinimap } from './parchment-minimap.js';
import {
  drawTopBar, drawObjectivePanel, drawFooter, drawToast, drawDepthIntro,
  drawTitleScreen, drawDepthComplete, drawVictoryScreen, drawGameOver,
  drawPaused, formatTime,
} from './hud-and-screens.js';
import { createInput } from './keyboard-mouse-input.js';
import { initAudio, setMuted, isMuted, sfx } from './audio-synth.js';
import { stageShot } from './shot-staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const statusEl = document.getElementById('status');
const input = createInput(canvas, VIEW_W, VIEW_H);

window.addEventListener('error', (event) => {
  if (statusEl) statusEl.textContent = `error: ${event.message}`;
});

function loadBestTime() {
  try {
    const value = Number(localStorage.getItem('lanternfall-best-time'));
    return value > 0 ? value : null;
  } catch { return null; }
}
function saveBestTime(seconds) {
  try { localStorage.setItem('lanternfall-best-time', String(Math.round(seconds))); } catch { /* sandbox */ }
}

const game = {
  mode: 'title',
  depth: 1,
  cfg: depthConfig(1),
  seedBase: 20261212,
  maze: null,
  items: [], spikes: new Set(), cracked: new Set(), torches: [],
  explored: new Set(), chalkMarks: [], flareShots: [], flareBursts: [],
  wraiths: [], particles: createParticles(),
  player: null,
  cam: { x: 0, y: 0 },
  keysGot: 0, keysNeed: 2, gems: 0, gemsTotal: 0,
  oil: 100, stamina: 100, chalk: 8, flares: 2, pickaxes: 1,
  timer: 0, depthTimer: 0, steps: 0, score: 0,
  gateUnlocked: false, gateOpen: false, gateOpenT: 0,
  toast: null, introT: 0, shake: 0, gutterT: 0, spikeCooldown: 0,
  lanternRadius: TILE * 4.8,
  totals: { time: 0, steps: 0, gems: 0, keys: 0, touches: 0, stars: 0 },
  lastDepth: null,
  bestTime: loadBestTime(),
  runFromDepth1: true,
  frozen: false,
  testInput: null,
  revealAt(wx, wy, radius) { revealAround(game, wx, wy, radius); },
};

function toast(text, seconds = 3.2) {
  game.toast = { text, t: seconds };
}

/** Start a fresh run at a depth (1 normally; 1-9 from the title). */
function startRun(g, fromDepth = 1, seedBase = (Date.now() % 100000000)) {
  g.seedBase = seedBase;
  g.timer = 0;
  g.steps = 0;
  g.score = 0;
  g.totals = { time: 0, steps: 0, gems: 0, keys: 0, touches: 0, stars: 0 };
  g.runFromDepth1 = fromDepth === 1;
  g.frozen = false;
  startDepth(g, fromDepth);
  g.mode = 'play';
}

/** Generate and enter one depth, keeping run totals. */
function startDepth(g, depth) {
  g.depth = depth;
  g.cfg = depthConfig(depth);
  const rng = makeRandom(hashSeed(`${g.seedBase}-depth-${depth}`));
  g.maze = generateMaze(g.cfg.cols, g.cfg.rows, g.cfg.braid, rng);
  const contents = placeContents(g.maze, g.cfg, rng);
  g.items = contents.items;
  g.spikes = contents.spikes;
  g.cracked = contents.cracked;
  g.torches = contents.torches;
  g.explored = new Set();
  g.chalkMarks = [];
  g.flareShots = [];
  g.flareBursts = [];
  g.particles = createParticles();
  g.player = createBearer(g.maze.start);
  g.keysGot = 0;
  g.keysNeed = g.cfg.keys;
  g.gems = 0;
  g.gemsTotal = g.items.filter((i) => i.type === 'gem').length;
  g.oil = 100;
  g.stamina = 100;
  g.chalk = g.cfg.chalk;
  g.flares = g.cfg.flares;
  g.pickaxes = g.cfg.pickaxes;
  g.depthTimer = 0;
  g.depthSteps = 0;
  g.gateUnlocked = false;
  g.gateOpen = false;
  g.gateOpenT = 0;
  g.gutterT = 0;
  g.spikeCooldown = 0;
  g.introT = 3.4;
  g.toast = null;
  const dist = bfsDistances(g.maze, g.maze.start.tx, g.maze.start.ty);
  g.parSeconds = (dist[g.maze.gate.ty * g.maze.tw + g.maze.gate.tx] + g.keysNeed * 46) / 4.1;
  g.wraiths = wraithSpawnTiles(g.maze, dist, g.cfg.wraiths)
    .map((tile, i) => createWraith(tile, g.cfg.wraithSpeed + i * 6, g.cfg.grace + i * 20));
  revealAround(g, g.player.x, g.player.y, TILE * 2.15);
  updateCamera(g, true);
}

function updateCamera(g, snap = false) {
  const mazeW = g.maze.tw * TILE;
  const mazeH = g.maze.th * TILE;
  const clampAxis = (target, size, view) =>
    size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, target));
  const tx = clampAxis(g.player.x - PLAY.w / 2, mazeW, PLAY.w);
  const ty = clampAxis(g.player.y - PLAY.h / 2, mazeH, PLAY.h);
  if (snap) { g.cam.x = tx; g.cam.y = ty; }
  else {
    g.cam.x += (tx - g.cam.x) * 0.16;
    g.cam.y += (ty - g.cam.y) * 0.16;
  }
}

function collectItems() {
  const p = game.player;
  for (const item of game.items) {
    if (item.taken) continue;
    const ix = (item.tx + 0.5) * TILE, iy = (item.ty + 0.5) * TILE;
    if (Math.hypot(p.x - ix, p.y - iy) > 27) continue;
    item.taken = true;
    if (item.type === 'key') {
      game.keysGot++;
      game.totals.keys++;
      game.score += 150;
      sfx.key();
      spawnBurst(game.particles, ix, iy, 34, { color: '#ffd166', speed: 110, life: 0.9, size: 3.2 });
      if (game.keysGot >= game.keysNeed) {
        game.gateUnlocked = true;
        toast('🔑 All Sun Keys! The EXIT GATE is marked on your map!', 4.5);
        sfx.gateOpen();
      } else {
        toast(`🔑 Sun Key ${game.keysGot} of ${game.keysNeed}!`, 3);
      }
    } else if (item.type === 'gem') {
      game.gems++;
      game.totals.gems++;
      game.score += 50;
      sfx.gem();
      spawnBurst(game.particles, ix, iy, 20, { color: '#8fe8ff', speed: 80, life: 0.7, size: 2.8 });
    } else if (item.type === 'oil') {
      game.oil = Math.min(100, game.oil + 32);
      game.gutterT = 0;
      sfx.oil();
      toast('🏮 Oil flask! Lantern refilled +32', 2.4);
      spawnBurst(game.particles, ix, iy, 18, { color: '#ffb347', speed: 60, life: 0.8, size: 3, rise: 30 });
    } else if (item.type === 'chalk') {
      game.chalk += 4; sfx.refill(); toast('✎ Chalk +4', 2);
    } else if (item.type === 'flare') {
      game.flares += 1; sfx.refill(); toast('🧨 Flare +1 (F throws at mouse)', 2.4);
    } else if (item.type === 'pickaxe') {
      game.pickaxes += 1; sfx.refill(); toast('⛏ Pickaxe +1 (Q breaks cracked walls)', 2.6);
    }
  }
}

function completeDepth() {
  const exploredPct = Math.round((game.explored.size / (game.maze.tw * game.maze.th)) * 100);
  let stars = 1;
  if (game.gems >= Math.ceil(game.gemsTotal / 2)) stars++;
  if (game.depthTimer <= game.parSeconds) stars++;
  const timeBonus = Math.max(0, Math.round((game.parSeconds - game.depthTimer) * 4));
  game.score += 500 + timeBonus + Math.round(game.oil) * 2;
  game.lastDepth = {
    depth: game.depth, title: game.cfg.title, time: game.depthTimer,
    steps: game.depthSteps, gems: game.gems, gemsTotal: game.gemsTotal,
    exploredPct, stars,
  };
  if (game.depth >= 9) {
    game.totals.stars = stars;
    if (game.runFromDepth1 && (!game.bestTime || game.timer < game.bestTime)) {
      game.bestTime = game.timer;
      saveBestTime(game.timer);
    }
    game.mode = 'victory';
    sfx.victory();
  } else {
    game.mode = 'depthComplete';
    sfx.depthComplete();
  }
  spawnBurst(game.particles, game.player.x, game.player.y, 70,
    { color: '#ffd166', speed: 170, life: 1.3, size: 3.6, gravity: 130 });
}

function updatePlay(dt, time) {
  game.timer += dt;
  game.depthTimer += dt;
  game.totals.time += dt;
  if (game.introT > 0) game.introT -= dt;
  if (game.toast && game.toast.t > 0) game.toast.t -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.4);
  if (game.spikeCooldown > 0) game.spikeCooldown -= dt;

  // Tools (edge-triggered).
  if (input.consumeAny([' ', 'e'])) {
    if (dropChalkMark(game)) { sfx.chalk(); toast(`✎ Chalk mark dropped (${game.chalk} left)`, 1.6); }
    else { sfx.denied(); toast('✎ No chalk left — find a refill!', 2.2); }
  }
  const mouseWorld = {
    x: game.cam.x + (input.mouse.x - PLAY.x),
    y: game.cam.y + (input.mouse.y - PLAY.y),
  };
  if (input.consume('f') || input.consumeClick()) {
    if (throwFlare(game, mouseWorld.x, mouseWorld.y)) sfx.flareThrow();
    else if (input.mouse.x > PLAY.x && input.mouse.x < PLAY.x + PLAY.w) {
      sfx.denied();
      toast('🧨 No flares left!', 2);
    }
  }
  if (input.consume('q')) {
    const broken = swingPickaxe(game);
    if (broken) {
      sfx.pickaxe();
      game.shake = 0.5;
      spawnBurst(game.particles, broken.x, broken.y, 42,
        { color: '#b8a888', speed: 140, life: 0.9, size: 3.6, gravity: 220 });
      toast('⛏ Cracked wall broken — shortcut open!', 2.8);
    } else {
      sfx.denied();
      toast(game.pickaxes > 0 ? '⛏ No cracked wall in reach' : '⛏ No pickaxe charges left!', 2.2);
    }
  }

  // Movement + counting.
  const move = game.testInput || input.moveVector();
  const result = updateBearer(game, move, dt);
  game.steps += result.steps;
  game.depthSteps += result.steps;
  game.totals.steps += result.steps;
  if (result.footstep && result.moved > 0) sfx.footstep(game.player.sprinting);

  // Oil: time and sprinting both burn it. Wrong turns cost light.
  game.oil -= game.cfg.oilDrain * dt * (game.player.sprinting ? 1.65 : 1);
  if (game.oil <= 0) {
    game.oil = 0;
    game.gutterT += dt;
    if (game.gutterT > 6) {
      game.mode = 'gameover';
      sfx.lanternOut();
      return;
    }
    if (Math.floor(game.gutterT * 2) !== Math.floor((game.gutterT - dt) * 2)) {
      toast('🏮 The lantern is guttering — find oil NOW!', 1.4);
    }
  }

  game.lanternRadius = lanternRadiusFor(game, time);
  revealAround(game, game.player.x, game.player.y, Math.max(TILE * 1.3, game.lanternRadius * 0.5));
  spawnDust(game.particles, game.player.x, game.player.y, game.lanternRadius * 0.85);
  collectItems();

  // Spikes sting and slow.
  const ptx = Math.floor(game.player.x / TILE), pty = Math.floor(game.player.y / TILE);
  if (game.spikes.has(tileKey(ptx, pty)) && game.spikeCooldown <= 0) {
    game.spikeCooldown = 1.1;
    game.oil = Math.max(0, game.oil - 9);
    knockBack(game, (ptx + 0.5) * TILE, (pty + 0.5) * TILE, 120);
    sfx.spike();
    toast('⚠ Spikes! Oil −9', 1.8);
    spawnBurst(game.particles, game.player.x, game.player.y, 16, { color: '#ff8a76', speed: 90, life: 0.5, size: 2.6 });
  }

  if (updateFlares(game, dt)) sfx.flareBurst();

  // Wraith pressure.
  const wraithEvents = updateWraiths(game, dt);
  if (wraithEvents.woke) {
    sfx.wraithWake();
    toast('☠ The Shadow Wraith wakes — it hunts your light!', 4);
  }
  if (wraithEvents.touched) {
    const w = wraithEvents.touched;
    game.oil = Math.max(0, game.oil - 18);
    game.totals.touches++;
    knockBack(game, w.x, w.y, 230);
    game.shake = 0.9;
    sfx.wraithTouch();
    toast('☠ The wraith drinks your oil! −18', 2.6);
    spawnBurst(game.particles, game.player.x, game.player.y, 30,
      { color: '#8a6cff', speed: 120, life: 0.8, size: 3.4 });
  }

  // Gate: swings open as you approach with every key; locked otherwise.
  const gate = game.maze.gate;
  const gateDist = Math.hypot(game.player.x - (gate.tx + 0.5) * TILE, game.player.y - (gate.ty + 0.5) * TILE);
  if (game.gateUnlocked && !game.gateOpen && gateDist < TILE * 4) {
    game.gateOpen = true;
    sfx.gateOpen();
    toast('✦ The Golden Gate swings open! ✦', 3.5);
    game.shake = Math.max(game.shake, 0.35);
  }
  if (game.gateOpen && game.gateOpenT < 1) game.gateOpenT = Math.min(1, game.gateOpenT + dt * 0.8);
  if (!game.gateUnlocked && gateDist < TILE * 1.5 && game.spikeCooldown <= 0) {
    game.spikeCooldown = 1.4;
    sfx.gateLocked();
    toast(`🔒 Locked — ${game.keysNeed - game.keysGot} more Sun Key${game.keysNeed - game.keysGot > 1 ? 's' : ''} needed`, 2.6);
  }
  if (game.gateOpen && ptx === gate.tx && pty === gate.ty) {
    completeDepth();
    return;
  }

  updateParticles(game.particles, dt);
  updateCamera(game);
  if (statusEl && Math.floor(time * 2) !== Math.floor((time - dt) * 2)) {
    statusEl.textContent = `Depth ${game.depth}, ${formatTime(game.timer)}, ${game.steps} steps, keys ${game.keysGot}/${game.keysNeed}`;
  }
}

function handleModeInput() {
  if (input.consume('m')) {
    initAudio();
    toast(setMuted(!isMuted()) ? '🔇 Sound off' : '🔊 Sound on', 1.6);
  }
  if (game.mode === 'title') {
    for (let d = 1; d <= 9; d++) {
      if (input.consume(String(d))) { initAudio(); startRun(game, d); return; }
    }
    if (input.consumeAny(['enter', ' ']) || input.consumeClick()) {
      initAudio();
      startRun(game, 1);
    }
  } else if (game.mode === 'play') {
    if (input.consume('p') || input.consume('escape')) game.mode = 'paused';
  } else if (game.mode === 'paused') {
    if (input.consumeAny(['p', 'escape', 'enter'])) game.mode = 'play';
  } else if (game.mode === 'depthComplete') {
    if (input.consumeAny(['enter', ' ']) || input.consumeClick()) {
      startDepth(game, game.depth + 1);
      game.mode = 'play';
    }
  } else if (game.mode === 'victory') {
    if (input.consumeAny(['enter', ' ']) || input.consumeClick()) startRun(game, 1);
  } else if (game.mode === 'gameover') {
    if (input.consume('r')) { startDepth(game, game.depth); game.mode = 'play'; }
    else if (input.consume('enter')) startRun(game, 1);
  }
}

function render(time) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#10122e');
  bg.addColorStop(1, '#07081a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake * 9, (Math.random() - 0.5) * game.shake * 9);
  }
  drawWorld(ctx, game, time);
  drawLanternFog(ctx, game, time);
  ctx.save();
  ctx.beginPath();
  ctx.rect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  ctx.clip();
  drawParticles(ctx, game.particles, game.cam.x - PLAY.x, game.cam.y - PLAY.y);
  ctx.restore();
  // Playfield frame
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h, 12);
  ctx.stroke();
  ctx.restore();

  drawTopBar(ctx, game);
  drawParchmentMinimap(ctx, game, time);
  drawObjectivePanel(ctx, game, time);
  drawFooter(ctx, game);
  if (game.mode !== 'title') {
    drawToast(ctx, game);
    drawDepthIntro(ctx, game);
  }
  if (game.mode === 'title') drawTitleScreen(ctx, game, time);
  else if (game.mode === 'depthComplete') drawDepthComplete(ctx, game);
  else if (game.mode === 'victory') drawVictoryScreen(ctx, game, time);
  else if (game.mode === 'gameover') drawGameOver(ctx, game);
  else if (game.mode === 'paused') drawPaused(ctx);
}

// --- boot: title over a live Depth 1, or a staged screenshot state ---------
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed')) || 20261212;
startRun(game, 1, seedParam);
game.mode = 'title';
input.flush();

const shot = params.get('shot');
if (shot) {
  stageShot(game, { startRun, startDepth, updateCamera }, shot, seedParam);
  input.flush();
}

if (params.get('autotest')) runSelfTest();

/** Headless self-check: walk the bearer along BFS routes via real updates. */
function runSelfTest() {
  startRun(game, 1, 424242);
  const key = game.items.find((i) => i.type === 'key');
  let frames = 0;
  let reachedKey = false;
  const stepToward = (tile) => {
    const path = bfsPath(game.maze, Math.floor(game.player.x / TILE), Math.floor(game.player.y / TILE), tile.tx, tile.ty);
    const next = path && path[1] ? path[1] : tile;
    const dx = (next.tx + 0.5) * TILE - game.player.x;
    const dy = (next.ty + 0.5) * TILE - game.player.y;
    const len = Math.hypot(dx, dy) || 1;
    game.testInput = { x: dx / len, y: dy / len, sprint: frames % 300 < 120 };
    updatePlay(1 / 60, frames / 60);
    frames++;
  };
  while (frames < 60 * 90 && game.keysGot === 0 && game.mode === 'play') stepToward(key);
  reachedKey = game.keysGot > 0;
  const exploredBefore = game.explored.size;
  const gateFrames = frames + 60 * 25;
  while (frames < gateFrames && game.mode === 'play') stepToward(game.maze.gate);
  game.testInput = null;
  const report = {
    reachedKey,
    steps: game.steps,
    explored: game.explored.size,
    exploredGrew: game.explored.size >= exploredBefore,
    oil: Math.round(game.oil),
    mode: game.mode,
    pos: [Math.round(game.player.x), Math.round(game.player.y)],
    keyTile: [key.tx, key.ty],
    frames,
    finite: [game.player.x, game.player.y, game.timer].every(Number.isFinite),
  };
  if (statusEl) statusEl.textContent = `autotest ${JSON.stringify(report)}`;
  document.title = `autotest ${JSON.stringify(report)}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const time = game.frozen ? 11.6 : now / 1000;
  if (!game.frozen) {
    handleModeInput();
    if (game.mode === 'play') updatePlay(dt, time);
    else {
      if (game.toast && game.toast.t > 0) game.toast.t -= dt;
      updateParticles(game.particles, dt);
      game.lanternRadius = lanternRadiusFor(game, time);
    }
  }
  render(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the headless self-test (no gameplay effect).
window.__lanternfallTestHooks = { bfsPath, game };
