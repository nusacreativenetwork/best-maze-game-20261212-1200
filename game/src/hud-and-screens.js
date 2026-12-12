// hud-and-screens.js — everything the player reads in LANTERNFALL:
// the timed-and-counted top bar (depth, run timer, steps, Sun Keys,
// gems, score), lantern-oil and stamina bars, the objective + tool
// panel, control footer, toasts, and the title / depth-complete /
// victory / game-over / pause screens. Labels are deliberately large:
// the state of the run must read at a glance.

import { VIEW_W, VIEW_H, PLAY, PANEL } from './depth-themes.js';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function panelBox(ctx, x, y, w, h, fill = 'rgba(14,13,34,0.92)', stroke = '#8a6d3b') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function statBlock(ctx, x, label, value, color = '#fff6dd') {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a99b78';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(label, x, 26);
  ctx.fillStyle = color;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(value, x, 58);
  return ctx.measureText(value).width;
}

/** Top bar: the run, timed and counted. */
export function drawTopBar(ctx, game) {
  ctx.save();
  panelBox(ctx, 16, 10, VIEW_W - 32, 58);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('🏮 LANTERNFALL', 32, 48);
  let x = 300;
  x += Math.max(118, statBlock(ctx, x, `DEPTH ${game.depth} OF 9`, game.cfg.title.length > 18 ? `Depth ${game.depth}` : game.cfg.title, '#ffe9a8') + 26);
  x += Math.max(104, statBlock(ctx, x, '⏱ RUN TIME', formatTime(game.timer)) + 26);
  x += Math.max(96, statBlock(ctx, x, '👣 STEPS', String(game.steps)) + 26);
  // Sun Keys as drawn icons: filled = held, hollow = still hidden.
  ctx.fillStyle = '#a99b78';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('🔑 SUN KEYS', x, 26);
  for (let i = 0; i < game.keysNeed; i++) {
    drawKeyIcon(ctx, x + 16 + i * 34, 46, i < game.keysGot);
  }
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(`${game.keysGot}/${game.keysNeed}`, x + 14 + game.keysNeed * 34, 55);
  x += 90 + game.keysNeed * 34;
  x += Math.max(82, statBlock(ctx, x, '◆ GEMS', String(game.gems), '#8fe8ff') + 22);
  statBlock(ctx, Math.min(x, VIEW_W - 170), '★ SCORE', String(game.score), '#ffd166');
  ctx.restore();
}

export function drawKeyIcon(ctx, x, y, filled) {
  ctx.save();
  ctx.strokeStyle = filled ? '#ffd166' : 'rgba(200,190,160,0.4)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(x - 5, y - 4, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + 1);
  ctx.lineTo(x + 11, y + 11);
  ctx.moveTo(x + 7, y + 7);
  ctx.lineTo(x + 12, y + 3);
  ctx.stroke();
  ctx.restore();
}

/** Right panel under the map: objective, wraith warning, tools. */
export function drawObjectivePanel(ctx, game, time) {
  const y = PANEL.y + 402;
  ctx.save();
  panelBox(ctx, PANEL.x, y, PANEL.w, 150);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('🎯 OBJECTIVE', PANEL.x + 16, y + 27);
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'bold 18.5px Georgia, serif';
  const lines = game.gateOpen
    ? ['The Golden Gate is OPEN!', 'Step through to descend.']
    : [`Find ${game.keysNeed} Sun Keys`, `(${game.keysGot} held) → open the`, 'Golden EXIT GATE.'];
  lines.forEach((line, i) => ctx.fillText(line, PANEL.x + 16, y + 54 + i * 23));

  const wraithNear = game.wraiths.some(
    (w) => w.awake && Math.hypot(w.x - game.player.x, w.y - game.player.y) < 340,
  );
  const wraithAwake = game.wraiths.some((w) => w.awake);
  ctx.font = 'bold 16.5px Georgia, serif';
  if (game.mode === 'victory') {
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('☀ Dawn breaks — you are free!', PANEL.x + 16, y + 138);
  } else if (wraithNear) {
    ctx.fillStyle = Math.sin(time * 7) > 0 ? '#ff7a6a' : '#ffb3a6';
    ctx.fillText('☠ WRAITH IS CLOSE — RUN!', PANEL.x + 16, y + 138);
  } else if (wraithAwake) {
    ctx.fillStyle = '#b7a6ff';
    ctx.fillText('☠ The Shadow Wraith hunts…', PANEL.x + 16, y + 138);
  } else {
    const wakeIn = Math.max(0, Math.ceil(Math.min(...game.wraiths.map((w) => w.wakeAt)) - game.depthTimer));
    ctx.fillStyle = '#9d94c4';
    ctx.fillText(`☠ Wraith wakes in ${wakeIn}s`, PANEL.x + 16, y + 138);
  }
  ctx.restore();
}

/** Bottom footer: oil + stamina bars, tool counts, control hints. */
export function drawFooter(ctx, game) {
  const y = 642;
  ctx.save();
  panelBox(ctx, 16, y, VIEW_W - 32, 68);
  // Lantern oil — the cost of every wrong turn.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a99b78';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('🏮 LANTERN OIL', 32, y + 22);
  bar(ctx, 32, y + 28, 240, 20, game.oil / 100, game.oil < 22 ? '#ff5a3c' : '#ffb347', `${Math.ceil(game.oil)}%`);
  ctx.fillStyle = '#a99b78';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('⚡ STAMINA (SHIFT)', 292, y + 22);
  bar(ctx, 292, y + 28, 170, 20, game.stamina / 100, '#7dd87d', '');
  // Tools with key hints.
  const tools = [
    ['SPACE', '✎ Chalk', game.chalk],
    ['F', '🧨 Flare→mouse', game.flares],
    ['Q', '⛏ Pickaxe', game.pickaxes],
  ];
  let x = 486;
  for (const [key, label, count] of tools) {
    ctx.fillStyle = count > 0 ? '#fff6dd' : '#6d6785';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(`${label} ×${count}`, x, y + 30);
    ctx.fillStyle = '#a99b78';
    ctx.font = 'bold 13.5px Georgia, serif';
    ctx.fillText(`press ${key}`, x, y + 52);
    x += 176;
  }
  ctx.fillStyle = '#cfc4a4';
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · P pause · M mute', VIEW_W - 32, y + 42);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, (w - 4) * Math.min(1, frac), h - 4, 5);
    ctx.fill();
  }
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.stroke();
  if (label) {
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(20,12,4,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(label, x + w / 2, y + h - 5);
    ctx.fillStyle = '#fff6dd';
    ctx.fillText(label, x + w / 2, y + h - 5);
    ctx.textAlign = 'left';
  }
}

/** Transient banner across the top of the playfield. */
export function drawToast(ctx, game) {
  if (!game.toast || game.toast.t <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.toast.t);
  ctx.font = 'bold 23px Georgia, serif';
  const w = ctx.measureText(game.toast.text).width + 44;
  const x = PLAY.x + (PLAY.w - w) / 2;
  panelBox(ctx, x, PLAY.y + 14, w, 44, 'rgba(24,16,4,0.92)', '#ffd166');
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(game.toast.text, PLAY.x + PLAY.w / 2, PLAY.y + 44);
  ctx.restore();
}

/** "DEPTH 2 — Hall of Cold Bells" intro card, fading. */
export function drawDepthIntro(ctx, game) {
  if (game.introT <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.introT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillText(`DEPTH ${game.depth} — ${game.cfg.title}`, PLAY.x + PLAY.w / 2, PLAY.y + 120);
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(`${game.cfg.theme.name} · find ${game.keysNeed} Sun Keys · the wraith wakes in ${game.cfg.grace}s`,
    PLAY.x + PLAY.w / 2, PLAY.y + 152);
  ctx.restore();
}

// --- full screens -----------------------------------------------------------

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(5,6,20,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitleScreen(ctx, game, time) {
  const cx = PLAY.x + PLAY.w / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(5,6,20,0.58)';
  ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255,170,60,0.55)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('LANTERNFALL', cx, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'italic 32px Georgia, serif';
  ctx.fillText('— Maze of the Nine Gates —', cx, 234);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#d8cfae';
  ctx.fillText('Nine stone mazes. One lantern. A shadow that hunts the light.', cx, 268);
  ctx.fillText('Find the Sun Keys, open each Golden Gate, and do not let the oil run dry.', cx, 296);

  panelBox(ctx, cx - 400, 322, 800, 224, 'rgba(14,13,34,0.94)');
  ctx.textAlign = 'left';
  const rows = [
    ['WASD / Arrows', 'move (SHIFT = sprint)'],
    ['SPACE', 'drop a chalk arrow — mark your route'],
    ['F', 'throw a flare at the mouse — inks the map'],
    ['Q', 'pickaxe — break a cracked wall, shortcut!'],
    ['P / M', 'pause / mute'],
  ];
  rows.forEach(([key, what], i) => {
    const y = 360 + i * 37;
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(key, cx - 362, y);
    ctx.fillStyle = '#fff6dd';
    ctx.font = '21px Georgia, serif';
    ctx.fillText(what, cx - 130, y);
  });
  ctx.textAlign = 'center';
  const blink = Math.sin(time * 3.4) > -0.25;
  if (blink) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 31px Georgia, serif';
    ctx.fillText('▶  Press ENTER to descend  ◀', cx, 592);
  }
  ctx.fillStyle = '#a99b78';
  ctx.font = '16.5px Georgia, serif';
  ctx.fillText(game.bestTime ? `Best full run: ${formatTime(game.bestTime)} · keys 1–9 start at that depth` : 'Keys 1–9 start at that depth · every maze is generated fresh from its seed',
    cx, 620);
  ctx.restore();
}

function statsTable(ctx, rows, cx, y) {
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = '#a99b78';
    ctx.font = '21px Georgia, serif';
    ctx.fillText(label, cx - 210, y + i * 36);
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, cx + 210, y + i * 36);
    ctx.textAlign = 'left';
  });
}

export function drawDepthComplete(ctx, game) {
  const s = game.lastDepth;
  ctx.save();
  dimScreen(ctx, 0.58);
  panelBox(ctx, VIEW_W / 2 - 330, 120, 660, 470, 'rgba(16,14,38,0.96)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText(`✦ DEPTH ${s.depth} CLEAR ✦`, VIEW_W / 2, 192);
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText(s.title, VIEW_W / 2, 228);
  ctx.font = '44px Georgia, serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('★★★'.slice(0, s.stars) + '☆☆☆'.slice(0, 3 - s.stars), VIEW_W / 2, 282);
  statsTable(ctx, [
    ['⏱ Depth time', formatTime(s.time)],
    ['👣 Steps', String(s.steps)],
    ['◆ Gems found', `${s.gems} / ${s.gemsTotal}`],
    ['🗺 Map explored', `${s.exploredPct}%`],
    ['★ Score', String(game.score)],
  ], VIEW_W / 2, 332);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(`Press ENTER — descend to Depth ${s.depth + 1}`, VIEW_W / 2, 548);
  ctx.restore();
}

export function drawVictoryScreen(ctx, game, time) {
  const t = game.totals;
  ctx.save();
  dimScreen(ctx, 0.5);
  panelBox(ctx, VIEW_W / 2 - 370, 78, 740, 560, 'rgba(18,14,40,0.96)', '#ffd166');
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255,190,80,0.6)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 53px Georgia, serif';
  ctx.fillText('☀ ALL NINE GATES OPEN ☀', VIEW_W / 2, 158);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillText('The lantern-bearer walks out into the dawn.', VIEW_W / 2, 198);
  ctx.font = '46px Georgia, serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('★★★'.slice(0, t.stars) + '☆☆☆'.slice(0, 3 - t.stars), VIEW_W / 2, 254);
  statsTable(ctx, [
    ['⏱ Total run time', formatTime(t.time)],
    ['👣 Total steps', String(t.steps)],
    ['◆ Gems gathered', String(t.gems)],
    ['🔑 Sun Keys found', String(t.keys)],
    ['☠ Wraith touches survived', String(t.touches)],
    ['★ Final score', String(game.score)],
  ], VIEW_W / 2, 308);
  if (game.bestTime) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a99b78';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(`Best full run: ${formatTime(game.bestTime)}`, VIEW_W / 2, 540);
  }
  if (Math.sin(time * 3.4) > -0.25) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('Press ENTER to run the nine gates again', VIEW_W / 2, 592);
  }
  ctx.restore();
}

export function drawGameOver(ctx, game) {
  ctx.save();
  dimScreen(ctx, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a76';
  ctx.font = 'bold 66px Georgia, serif';
  ctx.fillText('THE LANTERN DIES', VIEW_W / 2, 268);
  ctx.fillStyle = '#fff6dd';
  ctx.font = '24px Georgia, serif';
  ctx.fillText(`Depth ${game.depth} · ${formatTime(game.timer)} · ${game.steps} steps · score ${game.score}`, VIEW_W / 2, 322);
  ctx.fillStyle = '#d8cfae';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Oil flasks hide in dead ends. The wraith drinks what is left.', VIEW_W / 2, 360);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 29px Georgia, serif';
  ctx.fillText(`Press R to retry Depth ${game.depth} · ENTER for a new run`, VIEW_W / 2, 440);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('❚❚ PAUSED', VIEW_W / 2, 330);
  ctx.fillStyle = '#fff6dd';
  ctx.font = '23px Georgia, serif';
  ctx.fillText('Press P to keep walking', VIEW_W / 2, 382);
  ctx.restore();
}
