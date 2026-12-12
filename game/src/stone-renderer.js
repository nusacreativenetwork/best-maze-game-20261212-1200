// stone-renderer.js — draws the maze world of LANTERNFALL on canvas:
// brick walls with moss and mortar, cracked flagstone floors, the golden
// exit gate, pickups, spikes, torches, chalk arrows, the lantern-bearer
// and the shadow wraith. Everything is drawn in code; no image files.
// Darkness itself lives in lantern-fog.js and is painted over this.

import { TILE, PLAY } from './depth-themes.js';
import { WALL, tileKey } from './maze-generator.js';
import { tileHash } from './seeded-random.js';

const sx = (game, wx) => PLAY.x + (wx - game.cam.x);
const sy = (game, wy) => PLAY.y + (wy - game.cam.y);

export function drawWorld(ctx, game, time) {
  const { maze, cfg } = game;
  const theme = cfg.theme;
  ctx.save();
  ctx.beginPath();
  ctx.rect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  ctx.clip();
  ctx.fillStyle = '#07081a';
  ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);

  const tx0 = Math.max(0, Math.floor(game.cam.x / TILE) - 1);
  const ty0 = Math.max(0, Math.floor(game.cam.y / TILE) - 1);
  const tx1 = Math.min(maze.tw - 1, tx0 + Math.ceil(PLAY.w / TILE) + 2);
  const ty1 = Math.min(maze.th - 1, ty0 + Math.ceil(PLAY.h / TILE) + 2);

  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++)
      if (maze.tiles[ty * maze.tw + tx] !== WALL) drawFloorTile(ctx, game, tx, ty, theme);

  drawStartRune(ctx, game, time);
  for (const key of game.spikes) {
    const [tx, ty] = key.split(',').map(Number);
    if (tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1) drawSpikes(ctx, game, tx, ty, time);
  }
  for (const mark of game.chalkMarks) drawChalkMark(ctx, game, mark);
  for (const item of game.items) if (!item.taken) drawItem(ctx, game, item, time);

  // Walls after floors/items so south walls overlap feet: depth cue.
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++)
      if (maze.tiles[ty * maze.tw + tx] === WALL) drawWallTile(ctx, game, tx, ty, theme);

  // Gate last among statics: its arch and name plate sit over the wall row.
  drawGate(ctx, game, time);

  for (const torch of game.torches) drawTorch(ctx, game, torch, time);
  for (const flare of game.flareShots) drawFlareShot(ctx, game, flare);
  for (const burst of game.flareBursts) drawFlareBurst(ctx, game, burst, time);
  for (const wraith of game.wraiths) if (wraith.awake) drawWraith(ctx, game, wraith, time);
  drawBearer(ctx, game, time);
  ctx.restore();
}

function drawFloorTile(ctx, game, tx, ty, theme) {
  const x = sx(game, tx * TILE), y = sy(game, ty * TILE);
  ctx.fillStyle = (tx + ty) % 2 === 0 ? theme.floorA : theme.floorB;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = theme.floorLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  const h = tileHash(tx, ty, game.depth);
  if (h > 0.72) { // crack
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 6 + h * 20, y + 4);
    ctx.lineTo(x + 14 + h * 12, y + 18);
    ctx.lineTo(x + 8 + h * 22, y + 34);
    ctx.stroke();
  } else if (h < 0.1) { // worn speckle / puddle sheen
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.ellipse(x + 12 + h * 160, y + 24, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft shadow cast by a wall directly north.
  if (ty > 0 && game.maze.tiles[(ty - 1) * game.maze.tw + tx] === WALL) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 14);
    grad.addColorStop(0, 'rgba(0,0,0,0.42)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, TILE, 14);
  }
}

function drawWallTile(ctx, game, tx, ty, theme) {
  const x = sx(game, tx * TILE), y = sy(game, ty * TILE);
  const southOpen = ty + 1 < game.maze.th && game.maze.tiles[(ty + 1) * game.maze.tw + tx] !== WALL;
  ctx.fillStyle = theme.wallFace;
  ctx.fillRect(x, y, TILE, TILE);
  // Brick courses, offset per row, shaded by a stable hash.
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const by = y + (r * TILE) / rows;
    const offset = ((ty * rows + r) % 2) * TILE * 0.5;
    ctx.strokeStyle = theme.mortar;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, by + 0.5);
    ctx.lineTo(x + TILE, by + 0.5);
    ctx.stroke();
    for (let bx = -1; bx < 2; bx++) {
      const jointX = x + offset + bx * TILE;
      if (jointX > x && jointX < x + TILE) {
        ctx.beginPath();
        ctx.moveTo(jointX, by);
        ctx.lineTo(jointX, by + TILE / rows);
        ctx.stroke();
      }
    }
    const shade = tileHash(tx, ty * 3 + r, 7);
    if (shade > 0.6) {
      ctx.fillStyle = `rgba(255,255,255,${(shade - 0.6) * 0.14})`;
      ctx.fillRect(x + 2, by + 2, TILE - 4, TILE / rows - 4);
    }
  }
  // Lit top edge + dark base where the wall meets open floor.
  ctx.fillStyle = theme.wallTop;
  ctx.fillRect(x, y, TILE, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, TILE, 2);
  if (southOpen) {
    ctx.fillStyle = theme.wallDark;
    ctx.fillRect(x, y + TILE - 7, TILE, 7);
  }
  // Moss creeping over some blocks.
  const moss = tileHash(tx, ty, 31);
  if (moss > 0.68) {
    ctx.fillStyle = theme.moss;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(x + 8 + moss * 24, y + 6 + moss * 10, 9, 4.5, 0.4, 0, Math.PI * 2);
    ctx.ellipse(x + 26 - moss * 10, y + TILE - 8, 7, 3.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (game.cracked.has(tileKey(tx, ty))) drawCrackedWall(ctx, x, y);
}

function drawCrackedWall(ctx, x, y) {
  ctx.strokeStyle = 'rgba(20,10,5,0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 3);
  ctx.lineTo(x + 17, y + 15);
  ctx.lineTo(x + 12, y + 26);
  ctx.lineTo(x + 21, y + 38);
  ctx.moveTo(x + 17, y + 15);
  ctx.lineTo(x + 31, y + 20);
  ctx.moveTo(x + 12, y + 26);
  ctx.lineTo(x + 3, y + 33);
  ctx.stroke();
  // Gold pickaxe badge: this wall can be broken with Q.
  ctx.fillStyle = 'rgba(24,16,4,0.9)';
  ctx.beginPath();
  ctx.arc(x + TILE - 10, y + 10, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x + TILE - 10, y + 12, 5.5, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = '#c98a4b';
  ctx.beginPath();
  ctx.moveTo(x + TILE - 10, y + 6);
  ctx.lineTo(x + TILE - 8.5, y + 15);
  ctx.stroke();
}

function drawStartRune(ctx, game, time) {
  const x = sx(game, (game.maze.start.tx + 0.5) * TILE);
  const y = sy(game, (game.maze.start.ty + 0.5) * TILE);
  ctx.save();
  ctx.strokeStyle = 'rgba(140,220,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 15 + Math.sin(time * 2) * 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(190,235,255,0.9)';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTRANCE', x, y + 27);
  ctx.restore();
}

function drawSpikes(ctx, game, tx, ty, time) {
  const x = sx(game, tx * TILE), y = sy(game, ty * TILE);
  ctx.fillStyle = '#3a3f52';
  ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
  ctx.strokeStyle = '#14172a';
  ctx.strokeRect(x + 3.5, y + 3.5, TILE - 7, TILE - 7);
  const glint = 0.65 + Math.sin(time * 3 + tx) * 0.2;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const cx = x + 10 + i * 10, cy = y + 12 + j * 10;
      ctx.fillStyle = `rgba(205,215,235,${glint})`;
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy + 5);
      ctx.lineTo(cx, cy - 6);
      ctx.lineTo(cx + 4, cy + 5);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawChalkMark(ctx, game, mark) {
  const x = sx(game, mark.x), y = sy(game, mark.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(mark.angle);
  ctx.strokeStyle = 'rgba(255,252,240,0.92)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(9, 0);
  ctx.moveTo(2, -7);
  ctx.lineTo(11, 0);
  ctx.lineTo(2, 7);
  ctx.stroke();
  ctx.restore();
}

const GEM_COLORS = ['#5ee7ff', '#ff7ad9', '#8dff6a', '#ffd166'];

function drawItem(ctx, game, item, time) {
  const x = sx(game, (item.tx + 0.5) * TILE);
  const y = sy(game, (item.ty + 0.5) * TILE) + Math.sin(time * 2.6 + item.phase) * 2.5;
  if (x < PLAY.x - 30 || x > PLAY.x + PLAY.w + 30 || y < PLAY.y - 30 || y > PLAY.y + PLAY.h + 30) return;
  ctx.save();
  // Halo so treasure reads even at thumbnail size.
  const halo = ctx.createRadialGradient(x, y, 2, x, y, 21);
  halo.addColorStop(0, item.type === 'key' ? 'rgba(255,209,102,0.55)' : 'rgba(255,255,255,0.22)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 21, 0, Math.PI * 2);
  ctx.fill();

  if (item.type === 'key') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(x - 6, y - 4, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 1, y + 1);
    ctx.lineTo(x + 12, y + 12);
    ctx.moveTo(x + 7, y + 7);
    ctx.lineTo(x + 12, y + 3);
    ctx.moveTo(x + 11, y + 11);
    ctx.lineTo(x + 16, y + 7);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUN KEY', x, y + 27);
  } else if (item.type === 'gem') {
    const color = GEM_COLORS[Math.floor(item.phase) % GEM_COLORS.length];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x + 9, y - 2);
    ctx.lineTo(x, y + 13);
    ctx.lineTo(x - 9, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x + 9, y - 2);
    ctx.lineTo(x - 9, y - 2);
    ctx.closePath();
    ctx.fill();
  } else if (item.type === 'oil') {
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.roundRect(x - 7, y - 4, 14, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(x - 3, y - 11, 6, 8);
    ctx.fillStyle = '#ffe1a8';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('OIL', x, y + 8);
  } else if (item.type === 'chalk') {
    ctx.fillStyle = '#fffdf2';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    ctx.fillRect(-11, -3.5, 22, 7);
    ctx.restore();
  } else if (item.type === 'flare') {
    ctx.fillStyle = '#d63c2f';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.7);
    ctx.fillRect(-4, -12, 8, 24);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-4, -12, 8, 6);
    ctx.restore();
  } else if (item.type === 'pickaxe') {
    ctx.strokeStyle = '#c9d4e8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y + 4, 13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 3, y + 14);
    ctx.stroke();
  }
  ctx.restore();
}

/** The golden exit gate: chained shut until every Sun Key is found. */
export function drawGate(ctx, game, time) {
  const gate = game.maze.gate;
  const x = sx(game, gate.tx * TILE), y = sy(game, gate.ty * TILE);
  const cx = x + TILE / 2;
  const open = game.gateOpen;
  ctx.save();
  // Radiant glow + light rays, stronger once open.
  const glowR = open ? 120 : 78;
  const glow = ctx.createRadialGradient(cx, y + 20, 4, cx, y + 20, glowR);
  glow.addColorStop(0, open ? 'rgba(255,225,150,0.75)' : 'rgba(255,200,90,0.42)');
  glow.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - glowR, y + 20 - glowR, glowR * 2, glowR * 2);
  if (open) {
    ctx.fillStyle = 'rgba(255,236,180,0.20)';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.15 + i * 0.175) + Math.sin(time * 1.4) * 0.03;
      ctx.beginPath();
      ctx.moveTo(cx, y + 18);
      ctx.lineTo(cx + Math.cos(a) * 130, y + 18 + Math.sin(a) * 130);
      ctx.lineTo(cx + Math.cos(a + 0.07) * 130, y + 18 + Math.sin(a + 0.07) * 130);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Stone arch + golden doors (they swing apart as gateOpenT rises).
  ctx.fillStyle = '#6b5a3e';
  ctx.fillRect(x - 4, y - 8, TILE + 8, TILE + 8);
  ctx.fillStyle = '#2a1e10';
  ctx.fillRect(x + 1, y - 3, TILE - 2, TILE + 3);
  const swing = game.gateOpenT * (TILE / 2 - 2);
  for (const side of [-1, 1]) {
    const dx = side < 0 ? x + 2 - swing : cx + swing;
    const grad = ctx.createLinearGradient(dx, y, dx + TILE / 2, y);
    grad.addColorStop(0, '#8a5f14');
    grad.addColorStop(0.5, '#e8b84b');
    grad.addColorStop(1, '#96690f');
    ctx.fillStyle = grad;
    ctx.fillRect(dx, y - 1, TILE / 2 - 2, TILE + 1);
    ctx.strokeStyle = 'rgba(90,55,5,0.7)';
    ctx.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(dx + 2, y + i * 10);
      ctx.lineTo(dx + TILE / 2 - 4, y + i * 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(side < 0 ? cx - 4 - swing : cx + 4 + swing, y + 21, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (open) { // bright doorway beyond
    ctx.fillStyle = 'rgba(255,248,214,0.92)';
    ctx.fillRect(cx - swing, y - 1, swing * 2, TILE + 1);
  } else { // chains + padlock
    ctx.strokeStyle = '#9aa4ba';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 8);
    ctx.lineTo(x + TILE - 2, y + 30);
    ctx.moveTo(x + TILE - 2, y + 8);
    ctx.lineTo(x + 2, y + 30);
    ctx.stroke();
    ctx.fillStyle = '#e8edf7';
    ctx.beginPath();
    ctx.roundRect(cx - 7, y + 15, 14, 13, 3);
    ctx.fill();
    ctx.strokeStyle = '#e8edf7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, y + 15, 6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#333a4d';
    ctx.beginPath();
    ctx.arc(cx, y + 21, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Name plate: the way out is never ambiguous. Near the top of the
  // playfield it hangs below the gate instead of under the HUD bar.
  ctx.font = 'bold 15px Georgia, serif';
  const label = open ? '✦ EXIT GATE — OPEN ✦' : 'EXIT GATE';
  const w = ctx.measureText(label).width + 18;
  const plateY = y - 34 < PLAY.y + 4 ? y + TILE + 8 : y - 34;
  ctx.fillStyle = 'rgba(24,16,4,0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, plateY, w, 22, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, plateY + 16);
  ctx.restore();
}

function drawTorch(ctx, game, torch, time) {
  const x = sx(game, (torch.tx + 0.5) * TILE);
  const y = sy(game, (torch.ty + 0.5) * TILE);
  if (x < PLAY.x - 20 || x > PLAY.x + PLAY.w + 20 || y < PLAY.y - 20 || y > PLAY.y + PLAY.h + 20) return;
  const flick = Math.sin(time * 11 + torch.phase) * 1.6 + Math.sin(time * 23 + torch.phase * 2) * 0.8;
  ctx.save();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + 12);
  ctx.lineTo(x, y - 2);
  ctx.stroke();
  const flame = ctx.createRadialGradient(x, y - 8 + flick * 0.4, 1, x, y - 8, 13 + flick);
  flame.addColorStop(0, 'rgba(255,246,200,0.95)');
  flame.addColorStop(0.45, 'rgba(255,170,60,0.85)');
  flame.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(x, y - 21 - flick);
  ctx.quadraticCurveTo(x + 7, y - 10, x + 4.5, y - 2);
  ctx.quadraticCurveTo(x, y + 2, x - 4.5, y - 2);
  ctx.quadraticCurveTo(x - 7, y - 10, x, y - 21 - flick);
  ctx.fill();
  ctx.restore();
}

function drawFlareShot(ctx, game, flare) {
  const x = sx(game, flare.x), y = sy(game, flare.y);
  const lift = Math.sin(Math.min(1, flare.flown / flare.travel) * Math.PI) * 26;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y - lift, 1, x, y - lift, 34);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)');
  glow.addColorStop(0.4, 'rgba(255,120,60,0.6)');
  glow.addColorStop(1, 'rgba(255,80,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - lift, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A landed flare: blinding core, sparks, and a ring of revealed ground. */
function drawFlareBurst(ctx, game, burst, time) {
  const x = sx(game, burst.x), y = sy(game, burst.y);
  if (x < PLAY.x - 60 || x > PLAY.x + PLAY.w + 60 || y < PLAY.y - 60 || y > PLAY.y + PLAY.h + 60) return;
  const fade = burst.t > burst.life - 1.2 ? Math.max(0, (burst.life - burst.t) / 1.2) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.globalCompositeOperation = 'lighter';
  const core = ctx.createRadialGradient(x, y, 1, x, y, 46);
  core.addColorStop(0, 'rgba(255,252,230,0.98)');
  core.addColorStop(0.35, 'rgba(255,190,90,0.75)');
  core.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,0.8)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 0.7;
    const r1 = 16 + Math.sin(time * 9 + i * 2.1) * 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.lineTo(x + Math.cos(a) * (r1 + 15), y + Math.sin(a) * (r1 + 15));
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = 'rgba(24,16,4,0.88)';
  const w = ctx.measureText('🧨 FLARE').width + 16;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 52, w, 20, 5);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText('🧨 FLARE', x, y - 38);
  ctx.restore();
}

/** The hooded lantern-bearer, legs and lantern swing from real motion. */
export function drawBearer(ctx, game, time) {
  const p = game.player;
  const x = sx(game, p.x), y = sy(game, p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 2.4 : Math.sin(time * 2) * 0.7;
  const flip = Math.cos(p.face) < -0.15 ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.14, 1.14);
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(flip, 1);
  // Boots, alternating with the walk cycle
  const stride = p.moving ? Math.sin(p.walkPhase) * 7 : 0;
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.roundRect(-8 + stride, 9 - bob * 0.4, 7, 8, 3);
  ctx.roundRect(2 - stride, 9 - bob * 0.4, 7, 8, 3);
  ctx.fill();
  // Cloak
  const cloakGrad = ctx.createLinearGradient(0, -18, 0, 14);
  cloakGrad.addColorStop(0, '#b23a48');
  cloakGrad.addColorStop(1, '#6e1f2c');
  ctx.fillStyle = p.hurtT > 0 ? '#ff5a5a' : cloakGrad;
  ctx.beginPath();
  ctx.moveTo(0, -19 - bob);
  ctx.quadraticCurveTo(13, -12 - bob, 12, 4);
  ctx.quadraticCurveTo(11, 13, 6, 13);
  ctx.lineTo(-7, 13);
  ctx.quadraticCurveTo(-12, 12, -11, 2);
  ctx.quadraticCurveTo(-12, -12 - bob, 0, -19 - bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,8,14,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Belt + satchel
  ctx.fillStyle = '#4a2f1a';
  ctx.fillRect(-10, 2 - bob * 0.5, 21, 4);
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.roundRect(-13, 4 - bob * 0.5, 8, 9, 2);
  ctx.fill();
  // Hood and shadowed face
  ctx.fillStyle = '#8e2b3a';
  ctx.beginPath();
  ctx.arc(1, -14 - bob, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1420';
  ctx.beginPath();
  ctx.ellipse(3.5, -13 - bob, 6, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath();
  ctx.arc(5.5, -14 - bob, 1.5, 0, Math.PI * 2);
  ctx.arc(1.5, -14 - bob, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Scarf
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.roundRect(-6, -7 - bob, 14, 4.5, 2);
  ctx.fill();
  // Arm + swinging lantern (the light source itself is in lantern-fog)
  const swing = Math.sin(p.walkPhase * 0.9) * (p.moving ? 4 : 1.2);
  const lx = 17 + swing, ly = 2 - bob + Math.abs(Math.cos(p.walkPhase)) * 1.5;
  ctx.strokeStyle = '#8e2b3a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -4 - bob);
  ctx.lineTo(lx - 2, ly - 8);
  ctx.stroke();
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx - 2, ly - 8);
  ctx.lineTo(lx, ly - 4);
  ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly + 2, 1, lx, ly + 2, 17);
  lampGlow.addColorStop(0, 'rgba(255,244,190,0.95)');
  lampGlow.addColorStop(0.5, 'rgba(255,180,80,0.55)');
  lampGlow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lx, ly + 2, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(lx - 4.5, ly - 4, 9, 3);
  ctx.fillRect(lx - 4.5, ly + 7, 9, 3);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(lx - 3.5, ly - 1, 7, 8);
  ctx.restore();
}

/** The shadow wraith: layered smoke, tattered hem, burning eyes. */
export function drawWraith(ctx, game, wraith, time) {
  const x = sx(game, wraith.x), y = sy(game, wraith.y) + Math.sin(wraith.phase) * 3;
  if (x < PLAY.x - 60 || x > PLAY.x + PLAY.w + 60 || y < PLAY.y - 60 || y > PLAY.y + PLAY.h + 60) return;
  ctx.save();
  ctx.translate(x, y);
  // Cold aura
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
  aura.addColorStop(0, 'rgba(120,85,230,0.55)');
  aura.addColorStop(1, 'rgba(60,30,140,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();
  // Smoke body with a tattered, waving hem
  for (const [scale, alpha] of [[1.12, 0.35], [1, 0.78], [0.82, 0.95]]) {
    ctx.fillStyle = `rgba(16,12,34,${alpha})`;
    ctx.beginPath();
    ctx.moveTo(-15 * scale, 16 * scale);
    ctx.quadraticCurveTo(-19 * scale, -12 * scale, 0, -22 * scale);
    ctx.quadraticCurveTo(19 * scale, -12 * scale, 15 * scale, 16 * scale);
    for (let i = 4; i >= 0; i--) {
      const hx = -15 * scale + i * 7.5 * scale;
      const wave = Math.sin(time * 6 + i * 1.7 + wraith.phase) * 4;
      ctx.lineTo(hx + 3.7 * scale, (10 + wave) * scale);
      ctx.lineTo(hx, (17 + wave) * scale);
    }
    ctx.closePath();
    ctx.fill();
    if (scale === 1) {
      ctx.strokeStyle = 'rgba(150,120,255,0.55)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }
  // Wispy arms reaching for the lantern
  const reach = Math.atan2(game.player.y - wraith.y, game.player.x - wraith.x);
  ctx.strokeStyle = 'rgba(30,22,58,0.85)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const side of [-0.55, 0.55]) {
    const a = reach + side + Math.sin(time * 4 + side * 5) * 0.14;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10 - 2);
    ctx.quadraticCurveTo(Math.cos(a) * 22, Math.sin(a) * 22, Math.cos(a) * 30, Math.sin(a) * 30 + 4);
    ctx.stroke();
  }
  // Eyes
  ctx.fillStyle = '#aef4ff';
  ctx.shadowColor = '#5ee7ff';
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.ellipse(-5.5, -11, 2.6, 3.6, 0.25, 0, Math.PI * 2);
  ctx.ellipse(5.5, -11, 2.6, 3.6, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Name tag when close: the threat is labelled, never a mystery blob.
  const dist = Math.hypot(game.player.x - wraith.x, game.player.y - wraith.y);
  if (dist < TILE * 7) {
    ctx.font = 'bold 12px Georgia, serif';
    const label = '☠ SHADOW WRAITH';
    const w = ctx.measureText(label).width + 14;
    const labelX = Math.max(PLAY.x + w / 2 + 4 - x, Math.min(PLAY.x + PLAY.w - w / 2 - 4 - x, 0));
    ctx.fillStyle = 'rgba(10,6,26,0.85)';
    ctx.beginPath();
    ctx.roundRect(labelX - w / 2, -46, w, 19, 5);
    ctx.fill();
    ctx.strokeStyle = '#7a5cff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#cfc2ff';
    ctx.textAlign = 'center';
    ctx.fillText(label, labelX, -32);
  }
  ctx.restore();
}
