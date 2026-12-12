// lantern-fog.js — darkness, memory and light in LANTERNFALL.
// The lantern throws a warm flickering radius; corridors you have walked
// stay dimly remembered, the rest is near-black. As oil runs low the
// radius shrinks and the dark visibly closes in. Torches, flare bursts
// and the golden gate punch their own pools of light through the fog.

import { TILE, PLAY } from './depth-themes.js';
import { tileKey } from './maze-generator.js';

/** Lantern radius in px for the current oil level, with flame flicker. */
export function lanternRadiusFor(game, time) {
  const oilFrac = Math.max(0, Math.min(1, game.oil / 100));
  const base = TILE * (1.7 + oilFrac * 3.1); // 68px dying .. 192px full
  const flicker = 1 + Math.sin(time * 9.3) * 0.022 + Math.sin(time * 23.7) * 0.014;
  const gutter = oilFrac < 0.18 ? 1 + Math.sin(time * 31) * 0.07 * (0.18 - oilFrac) * 5 : 1;
  return base * flicker * gutter;
}

/** Mark every tile within radiusPx of a world point as explored. */
export function revealAround(game, wx, wy, radiusPx) {
  const r = Math.ceil(radiusPx / TILE);
  const cx = Math.floor(wx / TILE), cy = Math.floor(wy / TILE);
  for (let ty = cy - r; ty <= cy + r; ty++) {
    for (let tx = cx - r; tx <= cx + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= game.maze.tw || ty >= game.maze.th) continue;
      const dx = (tx + 0.5) * TILE - wx, dy = (ty + 0.5) * TILE - wy;
      if (dx * dx + dy * dy <= radiusPx * radiusPx) game.explored.add(tileKey(tx, ty));
    }
  }
}

/** Light sources that cut the fog: bearer, torches, flares, gate. */
function lightSources(game, time) {
  const sources = [{ x: game.player.x, y: game.player.y, r: game.lanternRadius, warm: true }];
  for (const t of game.torches) {
    sources.push({
      x: (t.tx + 0.5) * TILE, y: (t.ty + 0.5) * TILE,
      r: TILE * 2.1 + Math.sin(time * 10 + t.phase) * 5, warm: true,
    });
  }
  for (const b of game.flareBursts) {
    const fade = b.t < 0.25 ? b.t / 0.25 : 1 - Math.max(0, (b.t - b.life + 1.2) / 1.2);
    sources.push({ x: b.x, y: b.y, r: b.radius * Math.max(0.15, fade), warm: true });
  }
  for (const f of game.flareShots) sources.push({ x: f.x, y: f.y, r: TILE * 2.4, warm: true });
  sources.push({
    x: (game.maze.gate.tx + 0.5) * TILE, y: (game.maze.gate.ty + 0.5) * TILE,
    r: TILE * (game.gateOpen ? 4.4 : 2.9), warm: true,
  });
  return sources;
}

/**
 * Paint darkness over the playfield: unexplored tiles near-black,
 * explored tiles dimmed, then radial cut-outs + warm glow per light.
 * The cut-outs use an offscreen mask so overlapping lights compose.
 */
export function drawLanternFog(ctx, game, time) {
  const theme = game.cfg.theme;
  const sources = lightSources(game, time);
  ctx.save();
  ctx.beginPath();
  ctx.rect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  ctx.clip();

  const tx0 = Math.max(0, Math.floor(game.cam.x / TILE) - 1);
  const ty0 = Math.max(0, Math.floor(game.cam.y / TILE) - 1);
  const tx1 = Math.min(game.maze.tw - 1, tx0 + Math.ceil(PLAY.w / TILE) + 2);
  const ty1 = Math.min(game.maze.th - 1, ty0 + Math.ceil(PLAY.h / TILE) + 2);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
      let lit = 0;
      for (const s of sources) {
        const d = Math.hypot(cx - s.x, cy - s.y);
        if (d < s.r) lit = Math.max(lit, 1 - d / s.r);
      }
      const explored = game.explored.has(tileKey(tx, ty));
      const baseAlpha = explored ? 0.52 : 0.93;
      const alpha = baseAlpha * (1 - Math.min(1, lit * 1.25));
      if (alpha <= 0.02) continue;
      ctx.fillStyle = `rgba(${theme.fog},${alpha.toFixed(3)})`;
      ctx.fillRect(PLAY.x + tx * TILE - game.cam.x - 0.5, PLAY.y + ty * TILE - game.cam.y - 0.5, TILE + 1, TILE + 1);
    }
  }

  // Warm glow pools (additive) so light feels like light, not a hole.
  ctx.globalCompositeOperation = 'lighter';
  for (const s of sources) {
    const x = PLAY.x + s.x - game.cam.x, y = PLAY.y + s.y - game.cam.y;
    if (x < PLAY.x - s.r || x > PLAY.x + PLAY.w + s.r || y < PLAY.y - s.r || y > PLAY.y + PLAY.h + s.r) continue;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, s.r);
    grad.addColorStop(0, 'rgba(255,196,96,0.30)');
    grad.addColorStop(0.55, 'rgba(255,160,70,0.13)');
    grad.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Low-oil warning: the edges of vision pulse dark red.
  if (game.oil < 22 && game.mode === 'play') {
    const pulse = 0.16 + Math.sin(time * 4.5) * 0.07;
    const grad = ctx.createRadialGradient(
      PLAY.x + PLAY.w / 2, PLAY.y + PLAY.h / 2, PLAY.h * 0.32,
      PLAY.x + PLAY.w / 2, PLAY.y + PLAY.h / 2, PLAY.h * 0.78,
    );
    grad.addColorStop(0, 'rgba(120,10,10,0)');
    grad.addColorStop(1, `rgba(120,10,10,${pulse.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  }
  ctx.restore();
}
