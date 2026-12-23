// Storm Surge GP — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output directory
// and writes /output/dossier.json with the vendored make.fun library, so the
// sealed scorer can check the entry and the judge can read it.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Clear the entries inside the output directory, never the directory itself:
// copied files may keep read-only modes, so make everything writable first,
// walking bottom-up so a read-only directory never blocks its own children.
function clearOutput(dir: string): void {
  if (!existsSync(dir)) return;
  const stack: string[] = [dir];
  const order: string[] = [];
  while (stack.length > 0) {
    const current = stack.pop()!;
    order.push(current);
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) stack.push(join(current, entry.name));
    }
  }
  for (const path of order.reverse()) {
    try {
      chmodSync(path, 0o700);
    } catch {
      // A path that went away mid-walk: the copy below reports it.
    }
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

// A short report of what buildDossier would refuse, for a local run: the
// grader keeps a run's output, so this is where the maker reads the reasons.
function refusalLines(dir: string): string[] {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(gameDir)) lines.push('dossier: game/ is missing');
  else {
    let files = 0;
    let bytes = 0;
    const walk = (path: string): void => {
      for (const entry of readdirSync(path, { withFileTypes: true })) {
        const full = join(path, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) {
          files += 1;
          bytes += statSync(full).size;
          if (Buffer.byteLength(entry.name) > GAME_PATH_MAX_BYTES) lines.push(`dossier cap: game/${entry.name} is over ${GAME_PATH_MAX_BYTES} bytes of path`);
        } else {
          lines.push(`dossier: game/${entry.name} is not a plain file`);
        }
      }
    };
    walk(gameDir);
    if (files > 993) lines.push(`dossier cap: game/ has ${files} files (max 993)`);
    if (bytes > 50331648) lines.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) lines.push('dossier: game/index.html is missing');
    else if (statSync(index).size > INDEX_HTML_MAX_BYTES) lines.push('dossier cap: game/index.html is over 1 MiB');
  }
  if (!existsSync(shotsDir)) lines.push('dossier: screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) lines.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!lstatSync(full).isFile()) {
        lines.push(`dossier: screenshots/${name} is not a plain file`);
        continue;
      }
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) lines.push(`dossier: screenshots/${name} has a bad name`);
      if (statSync(full).size > DOSSIER_MAX_BYTES) lines.push(`dossier cap: screenshots/${name} is over 256 KiB`);
    }
  }
  return lines;
}

mkdirSync(out, { recursive: true });
clearOutput(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = refusalLines(out);
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry${found.length > 0 ? ` (${found.length} reason${found.length === 1 ? '' : 's'}):` : ':'}`);
  for (const line of found) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
