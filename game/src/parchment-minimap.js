// parchment-minimap.js — the map that fills as you go. Explored
// corridors are inked onto parchment in the side panel; unexplored maze
// stays blank paper. The bearer is a pulsing red dot, chalk marks are
// white ticks, Sun Keys and the exit gate appear once seen — and once
// every key is held, the gate is marked for good so the way out is
// always findable.

import { TILE, PANEL } from './depth-themes.js';
import { WALL, tileKey } from './maze-generator.js';

export const MAP_BOX = { x: PANEL.x + 14, y: PANEL.y + 52, w: PANEL.w - 28, h: 256 };

export function drawParchmentMinimap(ctx, game, time) {
  const { x, y, w, h } = MAP_BOX;
  ctx.save();
  // Panel + parchment
  ctx.fillStyle = 'rgba(16,14,34,0.92)';
  ctx.beginPath();
  ctx.roundRect(PANEL.x, PANEL.y, PANEL.w, 392, 12);
  ctx.fill();
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f3e2b8';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('🗺  MAP', PANEL.x + PANEL.w / 2, PANEL.y + 28);
  ctx.fillStyle = '#cbb98a';
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillText('fills in as you explore', PANEL.x + PANEL.w / 2, PANEL.y + 48);

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#efdcb2');
  grad.addColorStop(1, '#e2c892');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#a8843f';
  ctx.lineWidth = 2;
  ctx.stroke();

  const maze = game.maze;
  const cell = Math.min(w / maze.tw, h / maze.th);
  const ox = x + (w - cell * maze.tw) / 2;
  const oy = y + (h - cell * maze.th) / 2;
  const px = (tx) => ox + tx * cell;
  const py = (ty) => oy + ty * cell;

  // Explored ink: walls dark brown, floors pale, unexplored stays blank.
  for (let ty = 0; ty < maze.th; ty++) {
    for (let tx = 0; tx < maze.tw; tx++) {
      if (!game.explored.has(tileKey(tx, ty))) continue;
      ctx.fillStyle = maze.tiles[ty * maze.tw + tx] === WALL ? '#6d5433' : '#fbf0cd';
      ctx.fillRect(px(tx), py(ty), Math.ceil(cell), Math.ceil(cell));
    }
  }
  // Chalk ticks
  ctx.fillStyle = '#ffffff';
  for (const mark of game.chalkMarks) ctx.fillRect(px(mark.tx) + cell * 0.25, py(mark.ty) + cell * 0.25, Math.max(2, cell * 0.5), Math.max(2, cell * 0.5));
  // Entrance
  ctx.fillStyle = '#2e7fb8';
  ctx.beginPath();
  ctx.arc(px(maze.start.tx + 0.5), py(maze.start.ty + 0.5), Math.max(3, cell * 0.45), 0, Math.PI * 2);
  ctx.fill();
  // Sun Keys once seen
  for (const item of game.items) {
    if (item.type !== 'key' || item.taken) continue;
    if (!game.explored.has(tileKey(item.tx, item.ty))) continue;
    ctx.fillStyle = '#e8a812';
    ctx.strokeStyle = '#7a5205';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px(item.tx + 0.5), py(item.ty + 0.5), Math.max(3.4, cell * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Exit gate: once seen, or always once every key is held.
  const gateSeen = game.explored.has(tileKey(maze.gate.tx, maze.gate.ty)) || game.keysGot >= game.keysNeed;
  if (gateSeen) {
    const gx = px(maze.gate.tx + 0.5), gy = py(maze.gate.ty + 0.5);
    const pulse = 1 + Math.sin(time * 4) * 0.18;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#8a5a05';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(5, cell * 0.75) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a3c05';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    const labelY = gy - Math.max(9, cell) < y + 12 ? gy + Math.max(16, cell + 6) : gy - Math.max(9, cell);
    ctx.fillText('EXIT', Math.max(x + 18, Math.min(x + w - 18, gx)), labelY);
  }
  // Wraiths that have entered explored ground
  for (const wraith of game.wraiths) {
    if (!wraith.awake) continue;
    const wtx = Math.floor(wraith.x / TILE), wty = Math.floor(wraith.y / TILE);
    if (!game.explored.has(tileKey(wtx, wty))) continue;
    ctx.fillStyle = '#5b3df0';
    ctx.beginPath();
    ctx.arc(px(wtx + 0.5), py(wty + 0.5), Math.max(3.4, cell * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // The bearer: pulsing red dot with a white ring.
  const bx = px(game.player.x / TILE), by = py(game.player.y / TILE);
  ctx.fillStyle = '#e63b2e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by, 5.5 + Math.sin(time * 5) * 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Explored percentage + legend under the parchment.
  const total = maze.tw * maze.th;
  const pct = Math.round((game.explored.size / total) * 100);
  ctx.fillStyle = '#f3e2b8';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Explored ${pct}% of this depth`, PANEL.x + PANEL.w / 2, y + h + 24);
  // Legend: every mark on the parchment, named.
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#cbb98a';
  ctx.fillText('● you    ● EXIT gate    ● Sun Key', PANEL.x + PANEL.w / 2, y + h + 48);
  ctx.fillText('● entrance    ☠ wraith    ✎ chalk', PANEL.x + PANEL.w / 2, y + h + 69);
  ctx.restore();
}
