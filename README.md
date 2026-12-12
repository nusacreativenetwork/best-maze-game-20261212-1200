[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/nusacreativenetwork/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/nusacreativenetwork/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# 🏮 LANTERNFALL — Maze of the Nine Gates

Nine stone mazes. One lantern. A shadow that hunts the light.

You are the lantern-bearer, descending through nine procedurally
generated mazes — indigo night, flooded teal, then the ember deep.
Each depth hides **Sun Keys**; only with every key held will the
chained **Golden EXIT GATE** swing open. Your parchment **map fills
in as you explore**, your run is **timed and counted** (timer, steps,
gems, score), and every wrong turn burns the one thing keeping the
dark — and the **Shadow Wraith** — at bay: lantern oil.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no libraries — vanilla
JavaScript ES modules and canvas, all art and sound synthesized in code.

| Key | Action |
| --- | --- |
| **WASD / Arrows** | Move (smooth, wall-sliding) |
| **SHIFT** | Sprint (stamina; burns oil faster) |
| **SPACE** | Drop a chalk arrow — mark your route |
| **F** or **click** | Throw a flare at the mouse — bursts light, inks the map |
| **Q** | Pickaxe — break a cracked wall, open a shortcut |
| **P** | Pause |
| **M** | Mute |
| **ENTER** | Start / descend |
| **1–9** | On the title screen, start at that depth |

## The tools change the route

- **✎ Chalk** — your own breadcrumb trail of arrows, drawn on the
  floor and ticked onto the parchment map. Limited; refills hide in
  the maze.
- **🧨 Flares** — thrown toward the mouse, they burst into light that
  reveals a whole area on the map at once. Scout a fork without
  walking it.
- **⛏ Pickaxe** — cracked walls (gold badge) break open into
  shortcuts that were not there a second ago — an escape route when
  the wraith is close, or a straight line to the gate.
- **⚡ Sprint** — outrun the wraith, at the cost of stamina and oil.

## A wrong turn costs something

- **Lantern oil drains** with time, faster while sprinting. As it
  falls, your light radius shrinks and the dark closes in. Oil flasks
  hide in dead ends — worth checking, but the detour costs oil.
- **Spike traps** sting oil away. **Gems** in dead ends pay score for
  the same detour: every fork is a wager.
- After a grace period the **Shadow Wraith** wakes and pathfinds
  through the maze toward your light. Its touch drinks 18 oil and
  knocks you back. Deeper depths wake it sooner, move it faster — and
  eventually send two.

## The nine depths

Mazes grow from 11×8 to 24×16 cells, braid into more loops, and gain
keys (2→5), spikes, cracked walls and wraiths as the palette shifts:
*The Sunken Stair → Hall of Cold Bells → The Moth Gallery → Flooded
Cloister → The Drowned Library → Cistern of Echoes → The Ember Vaults
→ Forge of the Ninth Bell → Gate of the Last Lantern.* Clear a depth
for a star rating (gems + par time); clear all nine for the dawn —
total time, steps, gems, keys and score, with a best-run time saved
locally.

Every maze is generated from a deterministic seed (recursive
backtracker + braiding), so depths are reproducible. Screenshot
states can be staged with `?shot=cover|title|deep|victory&seed=N`,
which walks the bearer through the real simulation to that moment.

## Source layout

One clear job per file under `game/src/`:

- `seeded-random.js` — deterministic RNG + per-tile hash
- `depth-themes.js` — the nine depths: size, difficulty, palettes
- `maze-generator.js` — carving, braiding, BFS pathfinding
- `trap-and-treasure.js` — keys, gems, oil, spikes, cracked walls, torches
- `lantern-bearer.js` — movement, wall sliding, stamina, step counting
- `shadow-wraith.js` — the BFS hunter
- `route-tools.js` — chalk, flares, pickaxe
- `stone-renderer.js` — all world art, drawn in code
- `lantern-fog.js` — darkness, remembered corridors, light pools
- `parchment-minimap.js` — the map that fills as you go
- `hud-and-screens.js` — timed-and-counted HUD, title/complete/victory screens
- `audio-synth.js` — WebAudio footsteps, chimes, gate rumble, ambient pad
- `particle-effects.js` — dust, embers, sparkles, rubble
- `keyboard-mouse-input.js` — held/pressed keys, mouse aim
- `shot-staging.js` — screenshot states via real simulated walks
- `main.js` — state machine, frame loop, scoring

## Hand-in

`main.ts` copies `game/` + `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
