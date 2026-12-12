// LANTERNFALL — Maze of the Nine Gates: make.fun hand-in program.
// Copies game/ and screenshots/ from beside this file to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json with
// the vendored make.fun library, under the scorer's caps. If the
// library refuses, every refusal reason this program can find is
// printed with the path and the cap it breaks, then it exits 1.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of at
// most 256 KiB each, and game/ file-count / total-bytes / path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('main.ts: dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const reasons = findRefusals(out, caps);
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${reasons.length} reason${reasons.length === 1 ? '' : 's'}):`);
  for (const reason of reasons) console.error(`  ${reason}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

/** Every cap violation in the copied output, one line each. */
function findRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];

  // game/: file count, total bytes, longest path.
  let fileCount = 0;
  let totalBytes = 0;
  const walk = (rel: string) => {
    for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const childRel = `${rel}/${entry.name}`;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? Infinity)) {
        found.push(`dossier cap: ${childRel} path is over ${caps.game_path_max_bytes} bytes`);
      }
      if (entry.isDirectory()) walk(childRel);
      else if (entry.isFile()) {
        fileCount++;
        totalBytes += statSync(join(dir, childRel)).size;
      } else {
        found.push(`dossier: ${childRel} is not a plain file or directory`);
      }
    }
  };
  if (existsSync(join(dir, 'game'))) walk('game');
  else found.push('dossier: game/ is missing');
  if (fileCount > (caps.game_max_files ?? Infinity)) {
    found.push(`dossier cap: game/ holds ${fileCount} files, over the cap of ${caps.game_max_files}`);
  }
  if (totalBytes > (caps.game_max_bytes ?? Infinity)) {
    found.push(`dossier cap: game/ is ${totalBytes} bytes, over the cap of ${caps.game_max_bytes}`);
  }
  if (!existsSync(join(dir, 'game', 'index.html'))) {
    found.push('dossier: game/index.html is missing');
  }

  // screenshots/: count, per-file bytes, PNG/JPEG magic.
  const shotsDir = join(dir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (shots.length === 0) found.push('dossier: screenshots/ holds no screenshots');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ holds ${shots.length} images, over the cap of ${maxShots}`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    const size = statSync(path).size;
    if (size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${size} bytes, over the cap of ${maxShotBytes}`);
    }
    const head = readFileSync(path).subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}
