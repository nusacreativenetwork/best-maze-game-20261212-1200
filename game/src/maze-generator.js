// maze-generator.js — procedural stone mazes for LANTERNFALL.
// Recursive-backtracker carving on a cell grid, expanded to a tile grid
// (wall tiles between floor tiles), then braided: some dead-end walls are
// knocked through so loops exist and route tools can change the way.
// Also home of the BFS helpers the wraith, placement and tests share.

export const WALL = 1;
export const FLOOR = 0;

export const tileKey = (tx, ty) => tx + ',' + ty;
export const cellToTile = (cx, cy) => ({ tx: cx * 2 + 1, ty: cy * 2 + 1 });

/**
 * Generate one depth's maze.
 * Returns { cols, rows, tw, th, tiles, start, gate, deadEnds } where
 * tiles is a Uint8Array (WALL/FLOOR), start/gate are tile coords and
 * deadEnds lists floor tiles with exactly one floor neighbour.
 */
export function generateMaze(cols, rows, braidChance, rng) {
  const tw = cols * 2 + 1;
  const th = rows * 2 + 1;
  const tiles = new Uint8Array(tw * th).fill(WALL);
  const at = (tx, ty) => tiles[ty * tw + tx];
  const carve = (tx, ty) => { tiles[ty * tw + tx] = FLOOR; };

  // Recursive backtracker (iterative) over cells.
  const visited = new Uint8Array(cols * rows);
  const stack = [{ cx: 0, cy: rows - 1 }];
  visited[(rows - 1) * cols] = 1;
  carve(1, rows * 2 - 1);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => ({ cx: cur.cx + dx, cy: cur.cy + dy, dx, dy }))
      .filter((n) => n.cx >= 0 && n.cy >= 0 && n.cx < cols && n.cy < rows && !visited[n.cy * cols + n.cx]);
    if (!options.length) { stack.pop(); continue; }
    const next = rng.pick(options);
    visited[next.cy * cols + next.cx] = 1;
    carve(cur.cx * 2 + 1 + next.dx, cur.cy * 2 + 1 + next.dy); // wall between
    carve(next.cx * 2 + 1, next.cy * 2 + 1);
    stack.push(next);
  }

  const floorNeighbours = (tx, ty) =>
    dirs.filter(([dx, dy]) => at(tx + dx, ty + dy) === FLOOR).length;

  // Braiding: knock through a wall at some dead ends to create loops.
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const { tx, ty } = cellToTile(cx, cy);
      if (floorNeighbours(tx, ty) !== 1 || !rng.chance(braidChance)) continue;
      const walls = dirs
        .map(([dx, dy]) => ({ wx: tx + dx, wy: ty + dy, bx: tx + dx * 2, by: ty + dy * 2 }))
        .filter((w) => w.bx > 0 && w.by > 0 && w.bx < tw - 1 && w.by < th - 1 && at(w.bx, w.by) === FLOOR && at(w.wx, w.wy) === WALL);
      if (walls.length) { const w = rng.pick(walls); carve(w.wx, w.wy); }
    }
  }

  const deadEnds = [];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const { tx, ty } = cellToTile(cx, cy);
      if (floorNeighbours(tx, ty) === 1) deadEnds.push({ tx, ty });
    }
  }

  return {
    cols, rows, tw, th, tiles, deadEnds,
    start: cellToTile(0, rows - 1),
    gate: cellToTile(cols - 1, 0),
  };
}

export function isWall(maze, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= maze.tw || ty >= maze.th) return true;
  return maze.tiles[ty * maze.tw + tx] === WALL;
}

/** BFS distance field over floor tiles from (sx, sy); -1 = unreachable. */
export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.tw * maze.th).fill(-1);
  const queue = [sx, sy];
  dist[sy * maze.tw + sx] = 0;
  for (let head = 0; head < queue.length; head += 2) {
    const x = queue[head], y = queue[head + 1];
    const d = dist[y * maze.tw + x] + 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isWall(maze, nx, ny) || dist[ny * maze.tw + nx] !== -1) continue;
      dist[ny * maze.tw + nx] = d;
      queue.push(nx, ny);
    }
  }
  return dist;
}

/** Shortest floor-tile path from (sx,sy) to (tx,ty), inclusive, or null. */
export function bfsPath(maze, sx, sy, tx, ty) {
  if (isWall(maze, sx, sy) || isWall(maze, tx, ty)) return null;
  const dist = bfsDistances(maze, tx, ty);
  if (dist[sy * maze.tw + sx] < 0) return null;
  const path = [{ tx: sx, ty: sy }];
  let x = sx, y = sy;
  while (x !== tx || y !== ty) {
    const d = dist[y * maze.tw + x];
    let moved = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!isWall(maze, nx, ny) && dist[ny * maze.tw + nx] === d - 1) {
        x = nx; y = ny; moved = true; break;
      }
    }
    if (!moved) return null;
    path.push({ tx: x, ty: y });
  }
  return path;
}
