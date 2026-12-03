// Sunset Ridge Grand Prix — a best-racing-game entry for make.fun.
// The game is plain static files under game/ (index.html plus ES modules,
// no libraries, no network). This program hands it in: it copies game/
// and screenshots/ from beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Node 22, standard library only. It runs twice in the grader and both
// runs must write the same bytes; buildDossier is deterministic, and the
// copies below are plain file copies, so they are.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps the gate enforces: the dossier text cap, at most 4 screenshots
// of 256 KiB each, and game/ within 993 entries / 48 MiB / 1000-byte paths.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusals(outDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal report: every reason buildDossier would refuse, in full ----

function countEntries(dir: string): { files: string[]; dirs: string[] } {
  const files: string[] = [];
  const dirs: string[] = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const abs = rel === '' ? dir : join(dir, rel);
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        dirs.push(path);
        stack.push(path);
      } else if (entry.isFile()) {
        files.push(path);
      }
    }
  }
  return { files, dirs };
}

function describeRefusals(outDir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');

  // game/: plain files only, within the file/byte/path caps, index.html present.
  const gameDir = join(outDir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    lines.push('dossier: game/ is missing or not a directory');
  } else {
    const { files, dirs } = countEntries(gameDir);
    const entries = files.length + dirs.length;
    if (entries > caps.game_max_files) {
      lines.push(`dossier cap: game/ has ${num(entries)} files and directories (max ${num(caps.game_max_files)})`);
    }
    let totalBytes = 0;
    let indexBytes = -1;
    for (const file of files) {
      const size = lstatSync(join(gameDir, file)).size;
      totalBytes += size;
      if (file === 'index.html') indexBytes = size;
      if (Buffer.byteLength(file) > caps.game_path_max_bytes) {
        lines.push(`dossier cap: game/${file} is a path of ${num(Buffer.byteLength(file))} bytes (max ${num(caps.game_path_max_bytes)})`);
      }
    }
    if (totalBytes > caps.game_max_bytes) {
      lines.push(`dossier cap: game/ files come to ${num(totalBytes)} bytes (max ${num(caps.game_max_bytes)})`);
    }
    if (indexBytes === -1) lines.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      lines.push(`dossier cap: game/index.html is ${num(indexBytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);
    }
    // Symlinks and special files are not plain files.
    const walk = (dir: string, rel: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (!entry.isFile() && !entry.isDirectory()) {
          lines.push(`dossier: game/${path} is a symbolic link or special file`);
        }
        if (entry.isDirectory()) walk(join(dir, entry.name), path);
      }
    };
    walk(gameDir, '');
  }

  // screenshots/: 1-4 PNG or JPEG files, each within 256 KiB, sane names.
  const shotsDir = join(outDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    lines.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) {
      lines.push(`dossier cap: screenshots/ has ${num(shots.length)} files (max ${num(maxShots)})`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        lines.push(`dossier: screenshots/${name} has a name outside letters, digits and . _ -`);
      }
      const path = join(shotsDir, name);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        lines.push(`dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  if (lines.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length} ${lines.length === 1 ? 'reason' : 'reasons'}):`,
    ...lines.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
